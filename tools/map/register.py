"""The evidence side of the map: the source register, the origin, the cross-sections and the survey file.

  python tools/map/register.py                 check and merge data/register/*.csv, then write everything below
  python tools/map/register.py --check DIR     only check the CSV files in DIR; writes nothing

Writes data/source-register.csv, the list of what is still estimated in docs/verification.md (between its two markers),
data/origin.json, data/road-sections.csv and data/survey.gpkg. Run it again after build_map.py: all but the register follow
from src/config/route.json, src/config/track.json, data/osm and data/facts. Exit code 1 when a register file breaks a rule.
"""
import csv
import json
import math
import re
import sqlite3
import struct
import sys
from collections import Counter
from pathlib import Path

import numpy as np

from osm import LAT0, LON0, M_LAT, M_LON, ROOT, load, nearest, xz

sys.stdout.reconfigure(encoding="utf8")
HEADER = "id,source,capture_date,rights,level,direction,station_m,feature,value,unit,confidence,note".split(",")
CONFIDENCE = {"measured": "đo được", "observed": "quan sát thấy", "estimated": "suy đoán", "unknown": "chưa rõ"}
LEVELS, DIRECTIONS = {"deck", "ground", "building"}, {"north", "south", "both"}
MARKS = "<!-- uoc-luong: bat dau, do register.py ghi -->", "<!-- uoc-luong: ket thuc -->"
# The two carriageways of Mễ Trì - Dương Đình Nghệ under the deck; station 0 of the plan lies midway between them.
STATION0_WAYS = 592761913, 592761909
SECTION, SURVEY_REACH = 20, 60


# --- the register ---------------------------------------------------------------------------------------------
def read_register(folder):
    """Rows of every CSV in the folder, what breaks a rule and what is only worth a look."""
    rows, errors, notes, owner = [], [], [], {}
    for path in sorted(folder.glob("*.csv")):
        with path.open(encoding="utf-8-sig", newline="") as f:
            lines = csv.reader(f)
            if next(lines, None) != HEADER: errors.append(f"{path.name}: dòng đầu phải đúng là {','.join(HEADER)}"); continue
            for fields in lines:
                at = f"{path.name} dòng {lines.line_num}"
                if not any(v.strip() for v in fields): continue
                if len(fields) != len(HEADER): errors.append(f"{at}: có {len(fields)} cột, cần {len(HEADER)} (giá trị có dấu phẩy phải nằm trong ngoặc kép)"); continue
                row = {k: re.sub(r"\s+", " ", v).strip() for k, v in zip(HEADER, fields)}
                if not row["id"]: errors.append(f"{at}: thiếu id")
                elif row["id"] in owner: errors.append(f"{at}: id {row['id']} đã có ở {owner[row['id']]}")
                owner.setdefault(row["id"], at)
                if not row["source"]: errors.append(f"{at}: thiếu nguồn")
                if row["confidence"] not in CONFIDENCE: errors.append(f"{at}: confidence là '{row['confidence']}', chỉ nhận {', '.join(CONFIDENCE)}")
                for key, allowed in (("level", LEVELS), ("direction", DIRECTIONS)):
                    if row[key] and row[key] not in allowed: notes.append(f"{at}: {key} là '{row[key]}'")
                if row["station_m"] and number(row["station_m"]) is None: notes.append(f"{at}: station_m '{row['station_m']}' không phải một số")
                if row["capture_date"] and not re.fullmatch(r"\d{4}(-\d\d){0,2}", row["capture_date"]): notes.append(f"{at}: capture_date '{row['capture_date']}' không theo năm-tháng-ngày")
                rows.append(row | {"file": path.stem})
    return sorted(rows, key=lambda r: (number(r["station_m"]) is None, number(r["station_m"]) or 0, r["id"])), errors, notes


def number(text):
    try: return float(text)
    except ValueError: return None


def write_csv(path, header, rows):
    with path.open("w", encoding="utf8", newline="") as f:
        out = csv.writer(f, lineterminator="\n"); out.writerow(header); out.writerows(rows)


def estimated_list(rows):
    """Markdown of every value that is not measured or observed, by the file it came from."""
    counts = Counter(r["confidence"] for r in rows)
    text = [f"Sổ nguồn có {len(rows)} dòng: " + ", ".join(f"{counts[k]} {CONFIDENCE[k]}" for k in CONFIDENCE) + ".", ""]
    cell = lambda v: v.replace("|", "/")
    for file in sorted({r["file"] for r in rows}):
        mine = [r for r in rows if r["file"] == file]; open_ = [r for r in mine if r["confidence"] in ("estimated", "unknown")]
        text += [f"**{file}.csv**: {len(open_)} trong {len(mine)} dòng còn suy đoán hoặc chưa rõ.", ""]
        if open_:
            text += ["| s | Hạng mục | Giá trị | Mức | Ghi chú |", "|---:|---|---|---|---|"]
            text += [f"| {cell(r['station_m'])} | {cell(r['feature'])} | {cell((r['value'] + ' ' + r['unit']).strip())} | {CONFIDENCE[r['confidence']]} | {cell(r['note'])} |" for r in open_] + [""]
    return "\n".join(text)


def put_between_marks(path, text):
    doc = path.read_text(encoding="utf8"); a, b = (doc.find(m) for m in MARKS)
    if not 0 <= a < b: sys.exit(f"{path.name}: thiếu hai dòng đánh dấu {MARKS[0]} và {MARKS[1]}")
    path.write_text(doc[:a + len(MARKS[0])] + "\n\n" + text.strip() + "\n\n" + doc[b:], encoding="utf8", newline="\n")


# --- coordinates ----------------------------------------------------------------------------------------------
def utm48(lat, lon):
    """EPSG:32648 east and north in metres, by the Krueger series (well under a millimetre here)."""
    a, f = 6378137.0, 1 / 298.257223563; n = f / (2 - f)
    A = a / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64)
    alpha = n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240
    lat, lon = np.radians(lat), np.radians(np.asarray(lon) - 105)
    e = 2 * math.sqrt(n) / (1 + n)
    t = np.sinh(np.arctanh(np.sin(lat)) - e * np.arctanh(e * np.sin(lat)))
    xi, eta = np.arctan2(t, np.cos(lon)), np.arctanh(np.sin(lon) / np.sqrt(1 + t ** 2))
    east = eta + sum(c * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j, c in enumerate(alpha, 1))
    north = xi + sum(c * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j, c in enumerate(alpha, 1))
    return np.column_stack([500000 + 0.9996 * A * east, 0.9996 * A * north])


def degrees(p):
    """Latitude and longitude of the game's (x, z)."""
    p = np.atleast_2d(p); return LAT0 - p[:, 1] / M_LAT, LON0 + p[:, 0] / M_LON


def utm(p): return utm48(*degrees(p))


def centre_line(route, fine=4):
    """The game's own line: a point every route step / fine, with headings."""
    x, z, h = (route["start"][k] for k in ("x", "z", "heading")); t = route["step"] / fine
    out = [(x, z, h)]
    for k in route["curvature"]:
        for _ in range(fine):
            x, z, h = x + math.sin(h - k * t / 2) * t, z + math.cos(h - k * t / 2) * t, h - k * t; out.append((x, z, h))
    return np.array(out), t


def origin(line, fine, first, osm_date):
    """`first`: the station of the line's first point."""
    ways = {w["id"]: xz(w["geometry"]) for w in load("roads") if w["id"] in STATION0_WAYS}
    cross = []
    for way in STATION0_WAYS:
        q = nearest(ways[way], line[:, :2])[:, 1:]
        cross += [a[0] - a[1] / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(q, q[1:]) if a[1] * b[1] < 0][:1]
    s0 = round(float(np.mean(cross)) + first, 1); i = int((s0 - first) // fine); x, z, h = line[i]; t = s0 - first - i * fine
    zero = np.array([x + math.sin(h) * t, z + math.cos(h) * t])
    lat, lon = degrees(zero); e0, n0 = utm(zero)[0]
    here, there = line[:, 0] - 1j * line[:, 1], utm(line[:, :2]) @ [1, 1j]
    # The game's plane holds one scale east-west, so one turn and shift cannot follow 29 km: fit the stretch built first, round station 0.
    core = json.loads((ROOT / "tools/map/core.json").read_text(encoding="utf8"))
    at = first + np.arange(len(line)) * fine
    kept = (at >= 0) & (at <= len(core["curvature"]) * core["step"])
    (turn, shift), *_ = np.linalg.lstsq(np.column_stack([here[kept], np.ones(kept.sum())]), there[kept], rcond=None)
    off = np.abs(turn * here + shift - there)
    # Taking one metre of the game for one metre of the map grid, with north for north, from station 0.
    plain = np.abs((here - (zero[0] - 1j * zero[1])) + complex(e0, n0) - there)
    return {
        "note": "Mặt phẳng của game là mét địa phương, không phải lưới UTM. Z0 là mốc cục bộ, chưa nối với cao độ quốc gia.",
        "source": f"OpenStreetMap, bản {osm_date}, ODbL 1.0",
        "game": {"axes": "x đông, z nam, y lên; mét", "lat0": LAT0, "lon0": LON0, "metresPerDegreeLat": round(M_LAT, 4), "metresPerDegreeLon": round(M_LON, 4),
                 "x": "(lon - lon0) * metresPerDegreeLon", "z": "-(lat - lat0) * metresPerDegreeLat"},
        "station0": {"where": "Phạm Hùng x Mễ Trì - Dương Đình Nghệ", "s": s0, "crossings": {str(w): round(c + first, 2) for w, c in zip(STATION0_WAYS, cross)},
                     "x": round(zero[0], 2), "z": round(zero[1], 2), "lat": round(float(lat[0]), 7), "lon": round(float(lon[0]), 7),
                     "increasing": "từ Mai Dịch về Trung Hòa; lý trình của kế hoạch = s - station0.s"},
        "epsg32648": {"E0": round(e0, 2), "N0": round(n0, 2),
                      "scale": round(abs(turn), 8), "rotationDeg": round(math.degrees(np.angle(turn)), 5),
                      "a": [round(turn.real, 10), round(turn.imag, 10)], "b": [round(shift.real, 3), round(shift.imag, 3)],
                      "use": "E + iN = a * (x - i z) + b, fitted on the centre line of s 0..6180; elsewhere convert through lat, lon", "worstFit": round(float(off[kept].max()), 3),
                      "worstFitWholeRoad": round(float(off.max()), 3),
                      "worstIfIgnored": round(float(plain[kept].max()), 2)},
        "z0": {"local": True, "y": 0, "meaning": "mặt đường mặt đất của game", "nationalHeight": None, "confidence": "unknown"},
    }


# --- cross-sections -------------------------------------------------------------------------------------------
def sections(line, fine, route, track, s0):
    """One row every SECTION metres: the line, what OpenStreetMap knows there and what the game assumes."""
    header = ("s,station_m,x,z,E,N,grid_bearing_deg,radius_m,street,osm_deck_centre_left_m,osm_deck_centre_right_m,osm_deck_lanes_left,osm_deck_lanes_right,"
              "osm_ground_lanes_left,osm_ground_lanes_right,osm_ids,game_deck_half_m,game_deck_y,game_deck_thickness_m,game_ground_half_m,crossfall,line_confidence,size_confidence").split(",")
    grid = utm(line[:, :2]); near = []
    for w in load("roads"):
        tags = w["tags"]; kind = tags["highway"]
        if kind not in ("motorway", "trunk", "primary"): continue
        q = nearest(xz(w["geometry"]), line[:, :2])
        q = q[q[:, 0] < 45]
        if len(q) > 1: near.append((w["id"], kind == "motorway", tags.get("lanes", ""), q[:, 1:]))
    street = lambda s: next(a["name"] for a in reversed(route["along"]) if a["s"] <= s)
    rows = []
    for u in range(0, len(route["curvature"]) * route["step"] + 1, SECTION):       # u: metres from the first point of the line
        s = route["from"] + u; i = round(u / fine); here = {}
        for id_, deck, lanes, q in near:
            for a, b in zip(q, q[1:]):
                if a[0] != b[0] and min(a[0], b[0]) <= u < max(a[0], b[0]):
                    d = a[1] + (u - a[0]) / (b[0] - a[0]) * (b[1] - a[1])
                    here.setdefault((deck, d > 0), {})[id_] = (d, lanes)
        arc = u // route["step"]; k = float(np.mean(route["curvature"][max(0, arc - 1):arc + 1]))
        step = grid[min(i + 1, len(grid) - 1)] - grid[max(i - 1, 0)]
        side = lambda deck, right: here.get((deck, right), {})
        centre = lambda right: f"{np.mean([d for d, _ in side(True, right).values()]):.1f}" if side(True, right) else ""
        lanes = lambda deck, right: "+".join(l for _, (_, l) in sorted(side(deck, right).items()) if l)
        heights = np.array(track["deck"]["heights"], float)
        rows.append([s, f"{s - s0:.1f}", *(f"{v:.2f}" for v in (*line[i, :2], *grid[i])), f"{math.degrees(math.atan2(*step)) % 360:.2f}", round(1 / k) if abs(k) > 5e-5 else "", street(s),
                     centre(False), centre(True), lanes(True, False), lanes(True, True), lanes(False, False), lanes(False, True), " ".join(str(j) for j in sorted({j for v in here.values() for j in v})),
                     track["deck"]["halfWidth"], f"{np.interp(s, heights[:, 0], heights[:, 1]):.2f}", track["deck"]["thickness"], track["ground"]["halfWidth"], "", "observed", "estimated"])
    return header, rows


# --- the survey file ------------------------------------------------------------------------------------------
WGS = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433],AUTHORITY["EPSG","4326"]]'
UTM = f'PROJCS["WGS 84 / UTM zone 48N",{WGS},PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",105],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",500000],PARAMETER["false_northing",0],UNIT["metre",1],AXIS["Easting",EAST],AXIS["Northing",NORTH],AUTHORITY["EPSG","32648"]]'


def blob(kind, p):
    """A geometry of the GeoPackage format: its short header, then well-known binary."""
    p = np.atleast_2d(p); head = b"GP\0\1" + struct.pack("<i", 32648); points = p.astype("<f8").tobytes()
    if kind == "POINT": return head + struct.pack("<BI", 1, 1) + points
    if kind == "LINESTRING": return head + struct.pack("<BII", 1, 2, len(p)) + points
    return head + struct.pack("<BIII", 1, 3, 1, len(p)) + points


def geopackage(path, layers, stamp):
    """Write layers of (name, geometry type, description, {column: type}, [(points, values)]) in EPSG:32648."""
    path.unlink(missing_ok=True)
    db = sqlite3.connect(path)
    db.executescript(f"""PRAGMA application_id={0x47504B47}; PRAGMA user_version=10300;
      CREATE TABLE gpkg_spatial_ref_sys(srs_name TEXT NOT NULL, srs_id INTEGER PRIMARY KEY, organization TEXT NOT NULL, organization_coordsys_id INTEGER NOT NULL, definition TEXT NOT NULL, description TEXT);
      CREATE TABLE gpkg_contents(table_name TEXT NOT NULL PRIMARY KEY, data_type TEXT NOT NULL, identifier TEXT UNIQUE, description TEXT DEFAULT '', last_change DATETIME NOT NULL,
        min_x DOUBLE, min_y DOUBLE, max_x DOUBLE, max_y DOUBLE, srs_id INTEGER REFERENCES gpkg_spatial_ref_sys(srs_id));
      CREATE TABLE gpkg_geometry_columns(table_name TEXT NOT NULL UNIQUE REFERENCES gpkg_contents(table_name), column_name TEXT NOT NULL, geometry_type_name TEXT NOT NULL,
        srs_id INTEGER NOT NULL REFERENCES gpkg_spatial_ref_sys(srs_id), z TINYINT NOT NULL, m TINYINT NOT NULL, PRIMARY KEY(table_name, column_name));""")
    db.executemany("INSERT INTO gpkg_spatial_ref_sys VALUES(?,?,?,?,?,?)", [
        ("Undefined cartesian", -1, "NONE", -1, "undefined", None), ("Undefined geographic", 0, "NONE", 0, "undefined", None),
        ("WGS 84", 4326, "EPSG", 4326, WGS, None), ("WGS 84 / UTM zone 48N", 32648, "EPSG", 32648, UTM, None)])
    for name, kind, about, columns, features in layers:
        every = np.vstack([np.atleast_2d(p) for p, _ in features])
        db.execute(f"CREATE TABLE {name}(fid INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, geom {kind}, {', '.join(f'{c} {t}' for c, t in columns.items())})")
        db.execute("INSERT INTO gpkg_contents VALUES(?,'features',?,?,?,?,?,?,?,32648)", (name, name, about, stamp, *every.min(0).tolist(), *every.max(0).tolist()))
        db.execute("INSERT INTO gpkg_geometry_columns VALUES(?,'geom',?,32648,0,0)", (name, kind))
        db.executemany(f"INSERT INTO {name}(geom,{','.join(columns)}) VALUES(?{',?' * len(columns)})", [(blob(kind, p), *values) for p, values in features])
    db.commit(); db.close()


def ring(element):
    """The outer outline of a way or multipolygon of OpenStreetMap."""
    return element.get("geometry") or next(m["geometry"] for m in element["members"] if m.get("role") == "outer" and m.get("geometry"))


def survey_layers(line, header, rows):
    column = {h: i for i, h in enumerate(header)}
    facts = lambda name: list(csv.DictReader((ROOT / f"data/facts/{name}.csv").open(encoding="utf-8-sig")))
    known = {f"{e['type']}/{e['id']}": e for source in ("parts", "buildings") for e in load(source)}
    roads = []
    for w in load("roads"):
        p = xz(w["geometry"]); q = nearest(p, line[:, :2]); t = w["tags"]
        if q[:, 0].min() < SURVEY_REACH: roads.append((utm(p), (w["id"], t["highway"], t.get("name"), t.get("lanes"), t.get("oneway"), t.get("layer"), t.get("bridge"), t.get("tunnel"))))
    sizes = lambda f: [number(f[k]) for k in ("height_m", "floors")]
    return [
        ("tim_duong", "LINESTRING", "Tim đường của game, từ cầu Thăng Long tới cầu Thanh Trì", {"length_m": "REAL"}, [(utm(line[:, :2]), (float(rows[-1][0] - rows[0][0]),))]),
        ("mat_cat", "POINT", f"Mặt cắt mỗi {SECTION} m, xem data/road-sections.csv", {"s": "REAL", "station_m": "REAL", "street": "TEXT", "deck_y": "REAL"},
         [(np.array([float(r[column["E"]]), float(r[column["N"]])]), (r[column["s"]], float(r[column["station_m"]]), r[column["street"]], float(r[column["game_deck_y"]]))) for r in rows]),
        ("duong_osm", "LINESTRING", f"Đường trong OpenStreetMap cách tim dưới {SURVEY_REACH} m", {"osm_id": "INTEGER"} | dict.fromkeys(("highway", "name", "lanes", "oneway", "layer", "bridge", "tunnel"), "TEXT"), roads),
        ("nha_cao", "POLYGON", "Nhà có số liệu công bố, xem data/facts/heights.csv", {"osm_id": "TEXT", "name": "TEXT", "height_m": "REAL", "floors": "REAL", "source": "TEXT", "confidence": "TEXT"},
         [(utm(xz(ring(known[f["osm_id"]]))), (f["osm_id"], f["name"], *sizes(f), f["source"], f["confidence"])) for f in facts("heights")]),
        ("moc_doc_lap", "POINT", "Mốc có tọa độ ngoài OpenStreetMap, xem data/facts/coordinates.csv", {"name": "TEXT", "precision_deg": "REAL", "source": "TEXT", "osm_id": "TEXT"},
         [(utm48([float(f["lat"])], [float(f["lon"])])[0], (f["name"], float(f["precision_deg"]), f["source"], f["osm_id"])) for f in facts("coordinates")]),
    ]


def main():
    only = Path(sys.argv[sys.argv.index("--check") + 1]) if "--check" in sys.argv else None
    rows, errors, notes = read_register(only or ROOT / "data/register")
    for text in errors: print("SAI", text)
    for text in notes: print("XEM", text)
    print(f"{len(rows)} dòng từ {len({r['file'] for r in rows})} tệp; {len(errors)} lỗi, {len(notes)} chỗ nên xem")
    if errors or only: sys.exit(1 if errors else 0)
    write_csv(ROOT / "data/source-register.csv", HEADER, [[r[k] for k in HEADER] for r in rows])
    put_between_marks(ROOT / "docs/verification.md", estimated_list(rows))

    route, track = (json.loads((ROOT / f"src/config/{n}.json").read_text(encoding="utf8")) for n in ("route", "track"))
    line, fine = centre_line(route)
    zero = origin(line, fine, route["from"], route["date"])
    (ROOT / "data/origin.json").write_text(json.dumps(zero, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    header, cuts = sections(line, fine, route, track, zero["station0"]["s"])
    write_csv(ROOT / "data/road-sections.csv", header, cuts)
    layers = survey_layers(line, header, cuts)
    geopackage(ROOT / "data/survey.gpkg", layers, route["date"] + "T00:00:00.000Z")
    print(f"lý trình 0 ở s {zero['station0']['s']}; {len(cuts)} mặt cắt; survey.gpkg: " + ", ".join(f"{l[0]} {len(l[4])}" for l in layers))


if __name__ == "__main__": main()
