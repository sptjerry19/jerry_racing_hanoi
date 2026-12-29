"""Independent check of the game's map against the saved OpenStreetMap extract. Runs in seconds.

  python tools/map/verify.py            what is wrong, with places; exit code 1 when a rule is broken
  python tools/map/verify.py -v         also the full lists behind the counts

Reads data/osm, data/facts, data/origin.json, src/config/route.json, src/config/track.json and public/map/city.json, and
does not use build_map.py or register.py, so that a mistake there is not repeated here. SAI breaks a rule; XEM is something a person should look at.
It cannot see src/world: hand-made landmarks, street furniture and the picture itself are checked by eye.
"""
import csv
import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict

import numpy as np
from scipy.spatial import cKDTree

from osm import LAT0, LON0, M_LAT, M_LON, ROOT, load, xz

sys.stdout.reconfigure(encoding="utf8")
VERBOSE = "-v" in sys.argv
# Limits, metres.
LINE_OFF, RAMP_OFF, CROSS_OFF, CORNER_OFF = 3, 25, 12, 25
CORRIDOR, WALL_OFF, LABEL_OFF, OVERLAP = 35, 0.7, 30, 15
TALL_LEVELS, TALL_HEIGHT, TALL_REACH = 15, 50, 500
HEIGHT_OFF = 0.05
STREETS = {"trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street"}

route = json.loads((ROOT / "src/config/route.json").read_text(encoding="utf8"))
track = json.loads((ROOT / "src/config/track.json").read_text(encoding="utf8"))
city = json.loads((ROOT / "public/map/city.json").read_text(encoding="utf8"))
broken, notes = Counter(), Counter()


def say(rule, text, bad=True, s=None, d=None, at=None):
    (broken if bad else notes)[rule] += 1
    if at is None and s is not None: at = world(s, d or 0)
    place = "" if at is None else f"  [x {at[0]:.0f}, z {at[1]:.0f}]"
    where = "" if s is None else f"s {s:.0f}" + ("" if d is None else f" d {d:+.0f}") + ": "
    print(f"  {'SAI' if bad else 'XEM'} {where}{text}{place}")


def head(text): print(f"\n== {text}")


# --- the game's centre line, with straight ends so that places past them keep a true (s, d) --------------------
def centre_line(fine=5):
    x, z, h = (route["start"][k] for k in ("x", "z", "heading"))
    pts, parts = [(x, z, h)], round(route["step"] / fine)
    for k in route["curvature"]:
        for _ in range(parts):
            t = route["step"] / parts
            x, z, h = x + math.sin(h - k * t / 2) * t, z + math.cos(h - k * t / 2) * t, h - k * t
            pts.append((x, z, h))
    return np.array(pts), route["step"] / parts


LINE, FINE = centre_line()
FIRST = route["from"]                                        # station of the frame `start`
LAST = FIRST + (len(LINE) - 1) * FINE
CORE = json.loads((ROOT / "tools/map/core.json").read_text(encoding="utf8"))
KEPT = len(CORE["curvature"]) * CORE["step"]                 # stations 0..KEPT are the road as first built
CLEARANCE, SLOPE = 4.5, 0.05                                  # metres under the girders over every opening; steepest grade
LONGEST_SPAN = 60
LEFT_OUT = {1183444673, 1459747357}                          # the slip roads of the Linh Nam junction that leave past the end of the ground road


def deck_y(s):
    """Track.deckY: eased between the points of track.json."""
    x, y = np.array(track["deck"]["heights"], float).T
    i = np.clip(np.searchsorted(x, s, "right") - 1, 0, len(x) - 2)
    t = np.clip((np.asarray(s, float) - x[i]) / (x[i + 1] - x[i]), 0, 1)
    return y[i] + (y[i + 1] - y[i]) * t * t * (3 - 2 * t)


def ground_road(s): return any(a <= s <= b for a, b in track["roads"])


def old(s): return 0 <= s <= KEPT
_a, _b = LINE[0], LINE[-1]
_far = np.vstack([[_a[0] - math.sin(_a[2]) * 3000, _a[1] - math.cos(_a[2]) * 3000], LINE[:, :2], [_b[0] + math.sin(_b[2]) * 3000, _b[1] + math.cos(_b[2]) * 3000]])


def to_segments(points, a, b):
    """For each point the nearest segment a-b: distance, its number, how far along, signed side (positive right)."""
    d = b - a; size2 = np.maximum((d ** 2).sum(1), 1e-9)
    out = np.empty((len(points), 4))
    for at in range(0, len(points), 400):
        p = points[at:at + 400, None]
        t = np.clip(((p - a) * d).sum(2) / size2, 0, 1)
        v = p - (a + d * t[..., None])
        dist = np.hypot(v[..., 0], v[..., 1])
        k = dist.argmin(1); i = np.arange(len(k))
        side = -d[k, 1] * v[i, k, 0] + d[k, 0] * v[i, k, 1]
        out[at:at + 400] = np.column_stack([dist[i, k], k, t[i, k], np.where(side < 0, -1, 1)])
    return out


_tree = cKDTree(LINE[:, :2])


def station(points):
    """(s, d) of world points, on the segment before or after the nearest vertex of the line."""
    p = np.asarray(points, float); k = _tree.query(p)[1]; best = None
    for i in (k, k + 1):
        a, d = _far[i], _far[i + 1] - _far[i]
        t = np.clip(((p - a) * d).sum(1) / (d ** 2).sum(1), 0, 1); v = p - a - d * t[:, None]
        q = np.column_stack([np.hypot(*v.T), i, t, np.where(d[:, 0] * v[:, 1] - d[:, 1] * v[:, 0] < 0, -1, 1)])
        best = q if best is None else np.where((q[:, 0] < best[:, 0])[:, None], q, best)
    q = best; k, t = q[:, 1], q[:, 2]
    s = FIRST + np.where(k == 0, (t - 1) * 3000, np.where(k == len(_far) - 2, LAST - FIRST + t * 3000, (k - 1 + t) * FINE))
    return np.column_stack([s, q[:, 0] * q[:, 3]])


def world(s, d):
    i = int(np.clip((s - FIRST) // FINE, 0, len(LINE) - 1)); x, z, h = LINE[i]; t = s - FIRST - i * FINE
    return x + math.sin(h) * t - math.cos(h) * d, z + math.cos(h) * t + math.sin(h) * d


def number(text):
    m = re.match(r"\s*(\d+(?:\.\d+)?)", str(text or "")); return float(m[1]) if m else 0


def plain(name): return re.sub(r"\s+", " ", unicodedata.normalize("NFC", name)).strip().lower()


def at_offset(q, d=0):
    """Stations where a polyline in (s, d) passes offset d."""
    return [a[0] + (d - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(q, q[1:]) if (a[1] - d) * (b[1] - d) < 0]


# --- the road network of OpenStreetMap ------------------------------------------------------------------------
class Way:
    def __init__(self, w, g, q):
        self.id, self.tags, self.g, self.q = w["id"], w["tags"], g, q
        self.ends = [tuple(np.round(self.g[i], 1)) for i in (0, -1)]
        self.nodes = {tuple(p) for p in np.round(self.g, 1)}
        self.kind, self.name = self.tags["highway"], self.tags.get("name", "")
        self.oneway = self.tags.get("oneway") == "yes"
        self.level = -1 if self.tags.get("tunnel") or number(str(self.tags.get("layer", 0)).replace("-", "")) and str(self.tags.get("layer")).startswith("-") else int(number(self.tags.get("layer")))


def stations(shapes):
    """station() of many point lists in one go."""
    return np.split(station(np.vstack(shapes)), np.cumsum([len(g) for g in shapes])[:-1])


_all = load("roads"); _shapes = [xz(w["geometry"]) for w in _all]
ways = [Way(*w) for w in zip(_all, _shapes, stations(_shapes))]
near = [w for w in ways if np.abs(w.q[:, 1]).min() < 750 and w.q[:, 0].max() > FIRST - 300 and w.q[:, 0].min() < LAST + 300]
deck = [w for w in near if w.kind == "motorway" and "Vành đai 3" in w.name]
links = [w for w in near if w.kind == "motorway_link"]
ground = [w for w in near if not w.kind.startswith("motorway") and w.level >= 0]
by_node = defaultdict(list)
for w in near:
    for p in w.nodes: by_node[p].append(w)
own = {a["name"] for a in route["along"]}

head("Tim đường so với hai chiều của cầu cạn trong OpenStreetMap")
off, half = [], []
for s in np.arange(FIRST + 40, LAST - 20, 20):
    d = {}
    for w in deck:
        if w.q[:, 0].min() - 1 <= s <= w.q[:, 0].max() + 1:
            for a, b in zip(w.q, w.q[1:]):
                if min(a[0], b[0]) <= s <= max(a[0], b[0]) and a[0] != b[0]:
                    e = a[1] + (s - a[0]) / (b[0] - a[0]) * (b[1] - a[1])
                    if abs(e) < 25: d[1 if b[0] > a[0] else -1] = e
    if len(d) == 2: off.append((s, (d[1] + d[-1]) / 2)); half.append((d[1] - d[-1]) / 2)
off = np.array(off); worst = off[np.abs(off[:, 1]).argmax()]
print(f"  {len(off)} mặt cắt: lệch trung vị {np.median(np.abs(off[:, 1])):.2f} m, 95% dưới {np.percentile(np.abs(off[:, 1]), 95):.2f} m, lớn nhất {abs(worst[1]):.2f} m ở s {worst[0]:.0f}")
print(f"  tim mỗi chiều cách tim đường {np.median(half):.1f} m trong OpenStreetMap; giữa hai làn của game là {np.mean(track['deck']['laneOffsets']):.1f} m")
for s, d in off:
    if abs(d) > LINE_OFF: say("tim đường", f"tim lệch {d:+.1f} m", s=s, d=0)
if min(half) < 0: say("tim đường", "chiều tăng lý trình không nằm bên phải", s=worst[0])

# --- ramps ----------------------------------------------------------------------------------------------------
head("Đường dẫn lên xuống")
chains, left = [], list(links)
while left:
    chain = [left.pop()]
    grown = True
    while grown:
        grown = False
        for w in left:
            if w.ends[0] == chain[-1].ends[1]: chain.append(w)
            elif w.ends[1] == chain[0].ends[0]: chain.insert(0, w)
            else: continue
            left.remove(w); grown = True; break
    chains.append(chain)
deck_nodes = set().union(*(w.nodes for w in deck))
real = []
for chain in chains:
    first, last = chain[0].ends[0], chain[-1].ends[1]
    q = np.vstack([w.q for w in chain])
    leaving, joining = first in deck_nodes, last in deck_nodes
    if leaving == joining or q[:, 0].min() < FIRST + 60 or q[:, 0].max() > LAST - 60: continue
    top, foot = (q[0], q[-1]) if leaving else (q[-1], q[0])
    far = last if leaving else first
    joined = sorted({f"{w.name or w.kind} ({w.id})" for w in by_node[far] if w not in chain})
    to = next((w.tags["destination"] for w in chain if w.tags.get("destination")), "")
    real.append({"side": 1 if top[1] > 0 else -1, "top": top[0], "foot": foot[0], "footd": foot[1], "exit": leaving, "to": to, "joined": joined,
                 "lanes": max(int(number(w.tags.get("lanes")) or 1) for w in chain), "flow": 1 if q[-1, 0] > q[0, 0] else -1,
                 "ids": [w.id for w in chain], "ground": any(w.level >= 0 and not w.kind.startswith("motorway") for w in by_node[far])})
left = list(route["ramps"])
for r in sorted(real, key=lambda r: r["top"]):
    what = f"{'ra' if r['exit'] else 'vào'} bên {'phải' if r['side'] > 0 else 'trái'}, {r['top']:.0f} → {r['foot']:.0f} ({abs(r['foot'] - r['top']):.0f} m), {r['lanes']} làn, chân nối {', '.join(r['joined']) or '?'}"
    print(f"  - {what}{', đi ' + r['to'] if r['to'] else ''}")
    dir = 1 if r["foot"] > r["top"] else -1
    if r["flow"] != r["side"]: say("đường dẫn", "xe chạy ngược với chiều của phía đường này", s=r["top"], d=r["footd"])
    if not old(r["top"]) and (10600 < r["top"] < 11700):
        print("    (nút giao Pháp Vân: chỉ vẽ làm cảnh, không lái lên được)"); continue
    if any(i in r["ids"] for i in LEFT_OUT):
        say("đường dẫn", f"cố ý bỏ (chân đường nằm ngoài đoạn có đường dưới): {what}", False, s=r["top"]); continue
    if not r["ground"] and old(r["top"]): say("đường dẫn", "chân dốc không nối vào đường mặt đất nào", s=r["foot"], d=r["footd"])
    match = next((g for g in left if g["side"] == r["side"] and abs(g["start"] - r["top"]) < RAMP_OFF and g["dir"] == dir), None)
    if not match: say("đường dẫn", f"game thiếu: {what}", s=r["top"], d=r["side"] * 8); continue
    left.remove(match)
    if r["exit"] != bool(match["dir"] == r["side"]): say("đường dẫn", "vai trò ra/vào ngược", s=r["top"])
    if r["exit"] and r["to"] and not match["to"]: say("đường dẫn", f"biển của lối ra trống, bản đồ ghi {r['to']}", s=r["top"], d=r["side"] * 8)
    length = match["length"]
    if abs(abs(r["foot"] - r["top"]) - length) > 40: say("đường dẫn", f"dài {abs(r['foot'] - r['top']):.0f} m trên bản đồ, {length:.0f} m trong game", False, s=r["foot"], d=r["footd"])
    if r["lanes"] > 1 and match.get("width", track["ramp"]["width"]) < 7.5: say("đường dẫn", f"{r['lanes']} làn trên bản đồ, game rộng {match.get('width', track['ramp']['width'])} m", False, s=r["top"], d=r["side"] * 8)
for g in left: say("đường dẫn", f"game có dốc phía {g['side']} mà bản đồ không có", s=g["start"], d=g["side"] * 12)

# --- crossings and side streets -------------------------------------------------------------------------------
head("Chỗ cắt ngang ở mặt đất")


def street_beyond(way):
    """Names of the streets an unnamed crossing runs into on each side, not counting the ring road's own."""
    found = {}
    for end in way.ends:
        for w in by_node[end]:
            if w.name and w.name not in own and w is not way and w.level >= 0: found[1 if station([end])[0, 1] > 0 else -1] = w.name
    return found


real = []
for w in near:
    if w.kind.startswith("motorway"): continue
    for s in at_offset(w.q):
        strip = w.q[np.abs(w.q[:, 1]) < 12, 0]
        if not old(s) and len(strip) and np.ptp(strip) > 40: continue            # runs along the strip under the road: not a crossing
        if not FIRST + 5 < s < LAST - 5 or not old(s) and not (ground_road(s) and deck_y(s) - track["deck"]["thickness"] >= CLEARANCE): continue
        beyond = street_beyond(w)
        names = {w.name} if w.name and w.name not in own else set(beyond.values())
        street = bool(names) and (bool(w.name and w.name not in own) or len(beyond) == 2)
        real.append({"s": s, "w": w, "names": names, "kind": "hầm" if w.level < 0 else "phố" if street else "quay đầu"})
real.sort(key=lambda c: c["s"])
used = set()
for c in real:
    w = c["w"]
    hit = next((g for g in route["crossings"] if abs(g["s"] - c["s"]) <= g["width"] / 2 + CROSS_OFF), None)
    lanes = f", {w.tags['lanes']} làn" if w.tags.get("lanes") else ""
    print(f"  - s {c['s']:.0f} {c['kind']}: {' / '.join(sorted(c['names'])) or '(không tên)'}{', một chiều sang ' + ('phải' if w.q[-1, 1] > w.q[0, 1] else 'trái') if w.oneway else ', hai chiều'}{lanes} ({w.id})")
    if c["kind"] == "hầm":
        if hit and plain(hit["name"]) == plain(w.name): say("chỗ cắt ngang", f"{w.name} chạy dưới hầm nhưng game vẽ ở mặt đất", s=c["s"])
        continue
    if hit: used.add(id(hit))
    # A gap in the strip for turning back has no name: route.json lists it under `openings`, not under `crossings`.
    gap = next((o for o in route["openings"] if o["s0"] - CROSS_OFF <= c["s"] <= o["s1"] + CROSS_OFF), None)
    if c["kind"] == "phố":
        if not hit: say("chỗ cắt ngang", f"game thiếu {' / '.join(sorted(c['names']))}", s=c["s"])
        elif not any(plain(n) in plain(hit["name"]) or plain(hit["name"]) in plain(n) for n in c["names"]) : say("chỗ cắt ngang", f"tên trong game là {hit['name']}, bản đồ ghi {' / '.join(sorted(c['names']))}", False, s=c["s"])
    elif not (hit or gap): say("chỗ quay đầu", f"game không có chỗ quay đầu dưới cầu ({w.id})", False, s=c["s"])
for g in route["crossings"]:
    if id(g) not in used and old(g["s"]): say("chỗ cắt ngang", f"{g['name']} có trong game nhưng bản đồ không có chỗ cắt ngang", s=g["s"])

head("Phố nối vào đường")
mouths = {}
for w in ground:
    if not w.name or w.name in own or re.match("Hầm|Cầu vượt", w.name) or w.kind.split("_")[0] not in STREETS or "link" in w.kind: continue
    for side in (1, -1):
        d = w.q[:, 1] * side; i = int(np.where(d > 0, d, 1e9).argmin())
        if 0 < d[i] < 46 and FIRST < w.q[i, 0] < LAST and (old(w.q[i, 0]) or ground_road(w.q[i, 0])):
            reach = max((v.q[:, 1] * side).max() for v in ground if v.name == w.name and np.abs(v.q[:, 0] - w.q[i, 0]).min() < 400)
            if reach < 60: continue
            way = "hai chiều" if not w.oneway else "chỉ đi ra khỏi vành đai" if i < len(d) / 2 else "chỉ đi vào vành đai"
            mouths.setdefault((w.name, side), []).append((w.q[i, 0], d[i], way, w.id))
corners = {(c["name"], c["side"]): c["s"] for c in route["corners"]}
for (name, side), found in sorted(mouths.items(), key=lambda m: m[1][0][0]):
    text = "; ".join(f"s {s:.0f} {way}" for s, _, way, _ in sorted(found))
    if VERBOSE: print(f"  - {name}, bên {'phải' if side > 0 else 'trái'}: {text}")
    got = corners.get((name, side))
    if got is None: say("phố nối vào", f"game thiếu {name} ({text})", s=found[0][0], d=side * found[0][1])
    elif min(abs(got - s) for s, *_ in found) > CORNER_OFF and not min(found)[0] <= got <= max(found)[0]: say("phố nối vào", f"{name} ở s {got} trong game, bản đồ: {text}", s=found[0][0], d=side * 35)
for (name, side), s in corners.items():
    if (name, side) in mouths: continue
    why = "là chính đường vành đai, không phải phố nhánh" if name in own else "nằm ngoài hai đầu tuyến" if not FIRST < s < LAST else "không thấy trên bản đồ ở phía này"
    say("phố nối vào", f"{name}: {why}", s=s, d=side * 35)
print(f"  {len(mouths)} miệng phố trên bản đồ, {len(corners)} trong game; {sum(any('chỉ' in f[2] for f in m) for m in mouths.values())} phố có đoạn một chiều" + ("" if any("oneway" in c for c in route["corners"]) else " (route.json chưa ghi chiều)"))

head("Tên đường chạy dọc")
for a, b in zip(route["along"], route["along"][1:] + [{"s": LAST}]):
    for s in range(int(a["s"]) + 25, int(b["s"]), 50):
        names = {w.name for w in ground if w.name and w.kind in ("primary", "trunk") and np.abs(w.q[:, 1]).max() < 45 and w.q[:, 0].min() <= s <= w.q[:, 0].max()}
        if names and a["name"] not in names: say("tên đường", f"game ghi {a['name']}, bản đồ ghi {', '.join(names)}", False, s=s)

head("Liên kết xuyên tầng")
for w in deck:
    for p in w.nodes:
        s, d = station([p])[0]
        if not FIRST + 100 < s < LAST: continue
        for v in by_node[p]:
            if not old(s) and deck_y(s) == 0: continue                  # the road lies on the ground there
            if not v.kind.startswith("motorway"): say("xuyên tầng", f"{v.name or v.kind} ({v.id}) nối thẳng vào cầu cạn", s=s, d=d)
flat = [(np.array(st["p"]).reshape(-1, 2), st) for st in city["streets"]]
sa, sb = np.vstack([p[:-1] for p, _ in flat]), np.vstack([p[1:] for p, _ in flat])
sw = np.concatenate([[st["w"]] * (len(p) - 1) for p, st in flat])


def samples(g, step):
    out = [np.linspace(a, b, max(2, int(np.hypot(*(b - a)) / step) + 1))[:-1] for a, b in zip(g, g[1:])]
    return np.vstack(out + [g[-1:]])


def drawn(w):
    """Points of a way outside the corridor, and which of them have a street of the game right on them."""
    p = samples(w.g, 6); q = station(p)
    p = p[(np.abs(q[:, 1]) > 42) & (np.abs(q[:, 1]) < 680) & (q[:, 0] > FIRST) & (q[:, 0] < LAST)]
    if not len(p): return p, np.zeros(0, bool)
    by = (np.minimum(sa, sb) < p.max(0) + 1).all(1) & (np.maximum(sa, sb) > p.min(0) - 1).all(1)
    # Streets of the new stretches are thinned to 3 m.
    return p, to_segments(p, sa[by], sb[by])[:, 0] < np.where([old(v) for v in station(p)[:, 0]], 0.6, 3.1) if by.any() else np.zeros(len(p), bool)


for w in near:
    if w.kind.startswith("motorway"): continue
    high = w.level > 0 and w.tags.get("bridge")
    if w.level >= 0 and not high: continue
    p, hit = drawn(w)
    if len(p) > 3 and hit.mean() > 0.8:
        s, d = station(p[len(p) // 2][None])[0]
        say("xuyên tầng", f"{w.name or w.kind} ({w.id}) là {'cầu' if high else 'hầm'}, game vẽ thành đường mặt đất", not high, s=s, d=d)
missing = [(w, p[~hit]) for w in ground if w.kind.split("_")[0] in STREETS for p, hit in [drawn(w)] if len(p) and (~hit).sum() > 3]
print(f"  đường trên bản đồ mà game không vẽ: {len(missing)} đoạn, khoảng {sum(len(p) for _, p in missing) * 6} m")
for w, p in missing:
    s, d = station(p[len(p) // 2][None])[0]
    if abs(d) < 200 or VERBOSE: say("đường thiếu", f"{w.name or w.kind} ({w.id}) thiếu khoảng {len(p) * 6} m", False, s=s, d=d)

head("Trụ cầu và chỗ cắt ngang")
piers = track["piers"]


def pier_stations():
    """Where the game stands its piers: equal spans both ways from the anchor, moved or cut short at the openings of route.json.
    Worked out again here, so that they can be held against the streets of OpenStreetMap."""
    zones = []
    for o in route["openings"]:
        if zones and o["s0"] - zones[-1][1] < 12: zones[-1][1] = o["s1"] + piers["clear"]
        else: zones.append([o["s0"] - piers["clear"], o["s1"] + piers["clear"]])
    anchor = min(max(piers["anchor"], FIRST), LAST); found = [anchor]
    for way in (1, -1):
        s = anchor
        while True:
            before = s; s += way * piers["spacing"]
            zone = next((z for z in zones if z[0] < s < z[1]), None)
            if zone:
                near_, far_ = zone if way > 0 else zone[::-1]
                s = far_ if abs(far_ - before) <= piers["longest"] or abs(near_ - before) < 8 else near_
            if not FIRST <= s <= LAST: break
            found.append(s)
    return sorted(s for s in found if deck_y(s) >= track["deck"]["fill"])


stood = pier_stations()
spans = np.diff(stood)
print(f"  {len(stood)} trụ từ s {stood[0]:.0f} đến {stood[-1]:.0f}, nhịp {spans.min():.1f} - {spans.max():.1f} m")
for s in stood:
    for c in real:
        w = c["w"]
        if c["kind"] == "hầm": continue
        lanes = number(w.tags.get("lanes")) or 1
        at = at_offset(w.q, 0)
        if at and abs(at[0] - s) < lanes * 1.7 + piers["radius"]:
            say("trụ cắt làn", f"trụ của game đứng trong {' / '.join(sorted(c['names'])) or 'chỗ quay đầu'} ({w.id}, tim ở s {at[0]:.0f}, {lanes:.0f} làn)", s=s, d=0)

# --- buildings ------------------------------------------------------------------------------------------------
rings = [np.array(b[4:], float).reshape(-1, 2) for b in city["buildings"]]
base, top = (np.array([b[i] for b in city["buildings"]], float) for i in (1, 2))
low, high = np.array([r.min(0) for r in rings]), np.array([r.max(0) for r in rings])


def inside(points, ring):
    a, b = ring, np.roll(ring, -1, 0); x, z = points[:, :1], points[:, 1:]
    with np.errstate(divide="ignore", invalid="ignore"):
        return (((a[:, 1] > z) != (b[:, 1] > z)) & (x < (b[:, 0] - a[:, 0]) * (z - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0])).sum(1) % 2 == 1


def walls(ring): return ring, np.roll(ring, -1, 0)


def building_at(p, slack=0):
    """Buildings whose outline holds the point, or lies within `slack` of it, nearest first."""
    out = []
    for i in np.flatnonzero((low <= p + slack).all(1) & (high >= p - slack).all(1)):
        gap = 0 if inside(p[None], rings[i])[0] else to_segments(p[None], *walls(rings[i]))[0, 0]
        if gap <= slack: out.append((gap, i))
    return [i for _, i in sorted(out)]


names_at = {}
for l in city["labels"]:
    for i in building_at(np.array([l["x"], l["z"]], float), 2): names_at[i] = l["t"]
called = lambda i: names_at.get(i, f"nhà số {i}")

head("Nhà lấn đường")
close = [i for i, q in enumerate(stations(rings)) if np.abs(q[:, 1]).min() < CORRIDOR + 80]
for i, q in zip(close, stations([samples(np.vstack([rings[i], rings[i][:1]]), 4) for i in close])):
    q = q[(q[:, 0] > FIRST) & (q[:, 0] < LAST)]
    if len(q) and np.abs(q[:, 1]).min() < CORRIDOR:
        k = np.abs(q[:, 1]).argmin(); say("nhà trong hành lang", f"{called(i)} cách tim {abs(q[k, 1]):.1f} m, cao {top[i]:.0f} m", s=q[k, 0], d=q[k, 1])
on = []
points = np.vstack([samples(p, 2) for p, _ in flat]); owner = np.concatenate([[n] * len(samples(p, 2)) for n, (p, _) in enumerate(flat)])
order = np.argsort(points[:, 0]); points, owner = points[order], owner[order]
for i, ring in enumerate(rings):
    if base[i] > 4: continue
    a, b = np.searchsorted(points[:, 0], (low[i, 0], high[i, 0]))
    p = points[a:b]; keep = (p[:, 1] > low[i, 1]) & (p[:, 1] < high[i, 1]); p, w = p[keep], owner[a:b][keep]
    if not len(p): continue
    hit = inside(p, ring)
    if hit.sum() > 3: on.append((int(hit.sum()) * 2, i, p[hit].mean(0), flat[Counter(w[hit]).most_common(1)[0][0]][1]))
on.sort(key=lambda o: -o[0])
print(f"  {len(on)} nhà có tim phố chạy xuyên qua hơn 6 m")
for length, i, at, st in on:
    s, d = station(at[None])[0]
    if abs(d) < 150 or VERBOSE: say("nhà trên phố", f"{called(i)} cao {top[i]:.0f} m, phố rộng {st['w']} m xuyên qua {length} m", s=s, d=d, at=at)
    else: broken["nhà trên phố"] += 1

head("Nhà chồng lên nhau")
pairs = []
for i, ring in enumerate(rings):
    for j in np.flatnonzero((low < high[i]).all(1) & (high > low[i]).all(1)):
        if j <= i or min(top[i], top[j]) - max(base[i], base[j]) < 1: continue
        a, b = np.maximum(low[i], low[j]), np.minimum(high[i], high[j])
        n = np.clip(np.ceil((b - a) / 0.8), 2, 60).astype(int); cell = (b - a) / n
        grid = np.stack(np.meshgrid(a[0] + (np.arange(n[0]) + 0.5) * cell[0], a[1] + (np.arange(n[1]) + 0.5) * cell[1]), -1).reshape(-1, 2)
        both = inside(grid, ring) & inside(grid, rings[j])
        if both.sum() * cell.prod() > OVERLAP: pairs.append((both.sum() * cell.prod(), i, j, grid[both].mean(0)))
pairs.sort(key=lambda p: -p[0])
print(f"  {len(pairs)} cặp chung hơn {OVERLAP} m2 ở cùng độ cao")
for size2, i, j, at in pairs:
    s, d = station(at[None])[0]
    if abs(d) < 250 or VERBOSE: say("nhà chồng nhau", f"{called(i)} ({base[i]:.0f}-{top[i]:.0f} m) và {called(j)} ({base[j]:.0f}-{top[j]:.0f} m) chung {size2:.0f} m2", s=s, d=d, at=at)
    else: broken["nhà chồng nhau"] += 1

head("Tháp cao trên bản đồ mà game bỏ mất")
seen = set()
for source in ("buildings", "parts"):
    for b in load(source):
        t = b["tags"]; levels, height = number(t.get("building:levels")), number(t.get("height"))
        if max(levels / TALL_LEVELS, height / TALL_HEIGHT) < 1 or (b["type"], b["id"]) in seen: continue
        seen.add((b["type"], b["id"]))
        outline = [b["geometry"]] if "geometry" in b else [m["geometry"] for m in b.get("members", []) if m.get("role") == "outer" and m.get("geometry")]
        for g in outline[:1]:
            ring = xz(g); c = ring[:-1].mean(0); s, d = station(c[None])[0]
            if not FIRST - 300 < s < LAST + 300 or abs(d) > TALL_REACH: continue
            here = building_at(c, 12)
            want = height or levels * 3.4
            if not here or max(top[i] for i in here) < want * 0.6:
                say("tháp thiếu", f"{t.get('name') or b['type'] + '/' + str(b['id'])} ({t.get('building') or 'part'}, {levels:.0f} tầng{f', {height:.0f} m' if height else ''}; {b['type']}/{b['id']})" + ("" if not here else f": game chỉ cao {max(top[i] for i in here):.0f} m"), s=s, d=d, at=c)

# --- names ----------------------------------------------------------------------------------------------------
head("Tên địa danh")
seen = {}
for l in city["labels"]:
    p = np.array([l["x"], l["z"]], float); s, d = station(p[None])[0]
    key = plain(l["t"])
    if key in seen: say("tên trùng", f"{l['t']} có hai nhãn", s=s, d=d, at=p)
    seen[key] = l
    here = building_at(p, LABEL_OFF)
    if not here:
        gap = min(to_segments(p[None], *walls(rings[i]))[0, 0] for i in np.argsort(np.hypot(*((low + high) / 2 - p).T))[:20])
        say("nhãn không có nhà", f"{l['t']}: nhà gần nhất cách {gap:.0f} m", s=s, d=d, at=p); continue
    tallest = max(top[i] for i in here)
    if l["h"] - tallest > 3: say("nhãn không có nhà", f"{l['t']}: nhãn cao {l['h']} m, nhà ở đó cao {tallest:.0f} m", s=s, d=d, at=p)
labels = list(seen.values())
for i, a in enumerate(labels):
    for b in labels[i + 1:]:
        if math.hypot(a["x"] - b["x"], a["z"] - b["z"]) < 25: say("tên trùng", f"{a['t']} và {b['t']} gần như cùng một chỗ", False, s=a["s"], d=a["d"])

head("Biển tên trên tường")
off_wall, boards = 0, defaultdict(list)
for g in city["signs"]:
    p, n = np.array([g["x"], g["z"]], float), np.array([g["nx"], g["nz"]], float)
    boards[plain(g["t"])].append(g)
    here = building_at(p, 3); s, d = station(p[None])[0]
    gap, facing, height = 1e9, False, 0
    for i in here:
        # A podium and the tower on it can share a wall: any of them may carry the board.
        a, b = walls(rings[i]); q = to_segments(p[None], a, b)[0]; e = b[int(q[1])] - a[int(q[1])]
        right = abs(e @ n) < 0.05 * np.hypot(*e) and not inside((p + n * 0.4)[None], rings[i])[0]
        if q[0] <= WALL_OFF and right and top[i] > height: gap, facing, height = q[0], True, top[i]
        elif not facing and q[0] < gap: gap = q[0]
    if gap > WALL_OFF or not facing: say("biển lệch tường", f"{g['t']}: " + ("không có tường nào trong 3 m" if gap > 1e8 else f"cách tường {gap:.1f} m" if gap > WALL_OFF else "quay mặt vào nhà hoặc xiên tường"), s=s, d=d, at=p)
    elif g["k"] == "tower" and abs(g["h"] - height) > 3: say("biển lệch tường", f"{g['t']}: biển ở độ cao {g['h']} m, tường cao {height:.0f} m", s=s, d=d, at=p)
for name, gs in boards.items():
    if len(name) < 5: continue
    spread = max(math.hypot(a["x"] - b["x"], a["z"] - b["z"]) for a in gs for b in gs)
    if spread > 120: say("tên trùng", f"{gs[0]['t']} có {len(gs)} biển cách nhau tới {spread:.0f} m", False, s=station([[gs[0]['x'], gs[0]['z']]])[0, 0])

head("Chiều cao so với số liệu đã công bố (data/facts/heights.csv)")
facts = ROOT / "data/facts/heights.csv"
if facts.exists():
    checked = 0
    for f in csv.DictReader(facts.open(encoding="utf-8-sig")):
        l = seen.get(plain(f["name"]))
        if not l or not number(f["height_m"]): continue
        checked += 1; h = number(f["height_m"])
        if abs(l["h"] - h) > HEIGHT_OFF * h: say("chiều cao", f"{f['name']}: game {l['h']} m, công bố {h:g} m ({f['confidence']})", f["confidence"] == "measured", s=l["s"], d=l["d"])
    print(f"  {checked} địa danh có số mét để so")

head("Tuyến kéo dài: khớp với đoạn đã dựng, mặt cắt dọc, đoạn đường, mặt nước")
step, curve = route["step"], route["curvature"]
at = -FIRST // step
if FIRST % step or route["to"] != LAST: say("tuyến", "from, to không khớp bội của step hoặc số cung")
if curve[at:at + len(CORE["curvature"])] != CORE["curvature"]: say("tuyến", "các cung của đoạn 0..6180 đã đổi", s=0)
x, z, h = (CORE["start"][k] for k in ("x", "z", "heading"))
for s, name in ((0, "lý trình 0"), (KEPT, f"lý trình {KEPT}")):
    if s:
        for k in CORE["curvature"]: x, z, h = x + math.sin(h - k * step / 2) * step, z + math.cos(h - k * step / 2) * step, h - k * step
    px, pz, ph = LINE[round((s - FIRST) / FINE)]
    moved, turned = math.hypot(px - x, pz - z), abs(math.remainder(ph - h, 2 * math.pi))
    print(f"  {name}: lệch {moved * 1000:.1f} mm, {math.degrees(turned):.6f} độ so với tuyến cũ")
    if moved > 0.05 or turned > 1e-5: say("tuyến", f"khung ở {name} đã đổi", s=s)
for key, items in CORE.items():
    if isinstance(items, list) and key not in ("curvature", "along"):
        for item in items:
            if item not in route[key]: say("tuyến", f"mục cũ trong {key} bị mất hoặc đổi: {item}"[:160])
for item in CORE["along"]:
    if next(a["name"] for a in reversed(route["along"]) if a["s"] <= item["s"]) != item["name"]: say("tuyến", f"tên đường cũ đã đổi: {item}")
s = np.arange(FIRST, LAST + 1, 1.0); y = deck_y(s)
slope = np.abs(np.diff(y))
print(f"  dốc lớn nhất {slope.max() * 100:.2f}% ở s {s[slope.argmax()]:.0f}; cao từ {y.min():.1f} đến {y.max():.1f} m")
if slope.max() > SLOPE: say("cao độ", f"dốc {slope.max() * 100:.1f}% hoặc nhảy bậc", s=s[slope.argmax()])
if np.any(np.diff([p[0] for p in track["deck"]["heights"]]) <= 0): say("cao độ", "các điểm cao độ không tăng dần")
if y.min() < 0 or np.any((y > 0) & (y < 1e-6)): say("cao độ", "có cao độ âm hoặc không đúng bằng 0 ở mặt đất")
sec = track["sections"]
if sec[0]["s0"] != FIRST or sec[-1]["s1"] != LAST or any(a["s1"] != b["s0"] for a, b in zip(sec, sec[1:])) or any(a["s0"] >= a["s1"] for a in sec): say("đoạn", "sections không phủ kín from..to")
for a in sec:
    if a["kind"] not in ("viaduct", "flyover", "grade", "bridge", "river"): say("đoạn", f"kind lạ: {a['kind']}", s=a["s0"])
    if a["kind"] == "grade" and deck_y(np.arange(a["s0"], a["s1"] + 1)).max() > 0: say("đoạn", f"đoạn mặt đất {a['name']} lại có cao độ", s=a["s0"])
roads = track["roads"]
if any(a >= b or a < FIRST or b > LAST for a, b in roads) or any(a[1] >= b[0] for a, b in zip(roads, roads[1:])): say("đường dưới", "roads không tăng dần hoặc chạm nhau")
for a, b in roads:
    for c in sec:
        if c["kind"] == "river" and c["s0"] < b and c["s1"] > a: say("đường dưới", f"đường dưới chạy qua đoạn sông {c['name']}", s=c["s0"])
for c in sec:
    if c["kind"] == "river" and [c["s0"], c["s1"]] not in track["water"]: say("mặt nước", "đoạn sông không có trong water", s=c["s0"])
waters = json.loads((ROOT / "public/map/water.json").read_text(encoding="utf8"))["areas"]
shapes = [(np.array(a["ring"]).reshape(-1, 2), [np.array(h).reshape(-1, 2) for h in a["holes"]]) for a in waters]


def wet(points):
    found = np.zeros(len(points), bool)
    for ring, holes in shapes:
        by = np.flatnonzero(((points >= ring.min(0)) & (points <= ring.max(0))).all(1))
        if not len(by): continue
        hit = inside(points[by], ring)
        for hole in holes: hit &= ~inside(points[by], hole)
        found[by[hit]] = True
    return found


for a, b in track["water"]:
    share = wet(np.array([world(v, 0) for v in np.arange(a + 10, b - 9, 10)])).mean()
    print(f"  water {a}..{b}: {share * 100:.0f}% tim đường nằm trong đa giác nước")
    if share < 0.9: say("mặt nước", "không khớp water.json", s=a)
dry = [i for i, r in enumerate(rings) if not old(station(r.mean(0)[None])[0, 0]) and wet(r).sum() * 2 > len(r)]
for i in dry: say("nhà dưới nước", f"{called(i)}", at=rings[i].mean(0))
for r in route["ramps"]:
    foot = r["start"] + r["dir"] * r["length"]
    if not old(r["start"]) and not ground_road(foot): say("đường dẫn", "chân dốc ở chỗ không có đường dưới", s=foot)
    for q in route["ramps"]:
        if q is not r and q["side"] == r["side"] and not old(r["start"]):
            a, b = sorted((r["start"], foot)); c, d = sorted((q["start"], q["start"] + q["dir"] * q["length"]))
            if a < d and c < b and r["start"] < q["start"]: say("đường dẫn", f"hai dốc cùng bên chồng nhau ({q['start']})", s=r["start"])
for o in route["openings"]:
    under = float(min(deck_y(np.arange(o["s0"], o["s1"] + 0.1, 1.0)))) - track["deck"]["thickness"]
    if under < CLEARANCE: say("gầm cầu", f"{o['name'] or 'chỗ quay đầu'}: gầm chỉ cao {under:.1f} m" + (" (đoạn dựng đầu tiên, giữ nguyên)" if old(o["s0"]) else ""), not old(o["s0"]), s=o["s0"])
    if old(o["s0"]): continue
    if not ground_road(o["s0"]): say("chỗ cắt ngang", "chỗ mở ở nơi không có đường dưới", s=o["s0"])
    for r in route["ramps"]:
        at = np.arange(o["s0"], o["s1"] + 0.1, 1.0); u = r["dir"] * (at - r["start"])
        t = np.clip((u - track["ramp"]["gap"]) / (r["length"] - track["ramp"]["gap"]), 0, 1)
        low = (u >= 0) & (u <= r["length"]) & (deck_y(at) * (1 - t * t * (3 - 2 * t)) - 0.6 < CLEARANCE)
        if low.any(): say("gầm cầu", f"chỗ mở nằm dưới dốc (đỉnh s {r['start']}) ở đoạn thấp hơn {CLEARANCE} m", s=float(at[low][0]), d=r["side"] * 15)
# Spans between the piers of the new stretches, along each run of raised road.
spans = [(b - a, a) for a, b in zip(stood, stood[1:]) if not (old(a) and old(b)) and deck_y(np.arange(a, b, 2.0)).min() >= track["deck"]["fill"]]
print(f"  nhịp dài nhất trên đoạn mới: {max(spans)[0]:.1f} m ở s {max(spans)[1]:.0f}")
for length, a in spans:
    if length > LONGEST_SPAN and not any(c["kind"] in ("river", "bridge") and c["s0"] <= a < c["s1"] for c in sec): say("nhịp cầu", f"nhịp {length:.0f} m", s=a)
for key, pick in (("mouths", lambda m: m["s0"]), ("corners", lambda m: m["s"]), ("arrows", lambda m: m["s"]), ("crossings", lambda m: m["s"])):
    for m in route[key]:
        if not old(pick(m)) and not ground_road(pick(m)): say("đường dưới", f"{key} nằm ngoài đoạn có đường dưới", s=pick(m))

head("Gốc tọa độ (data/origin.json)")


def utm48(lat, lon):
    """EPSG:32648 by Snyder's series: another way than register.py's, so that the two check each other."""
    a, e2 = 6378137.0, 0.0066943799901413; f, w = np.radians(lat), np.radians(np.asarray(lon) - 105)
    ep = e2 / (1 - e2); N = a / np.sqrt(1 - e2 * np.sin(f) ** 2); T, C, A = np.tan(f) ** 2, ep * np.cos(f) ** 2, w * np.cos(f)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * f - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * np.sin(2 * f) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * np.sin(4 * f) - 35 * e2 ** 3 / 3072 * np.sin(6 * f))
    east = A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep) * A ** 5 / 120
    north = M + N * np.tan(f) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep) * A ** 6 / 720)
    return 500000 + 0.9996 * N * east, 0.9996 * north


path = ROOT / "data/origin.json"
if not path.exists(): print("  chưa có, chạy python tools/map/register.py")
else:
    o = json.loads(path.read_text(encoding="utf8")); zero, grid = o["station0"], o["epsg32648"]
    if abs(math.dist(world(zero["s"], 0), (zero["x"], zero["z"]))) > 0.05: say("gốc tọa độ", "lý trình 0 không còn khớp route.json, chạy lại register.py", s=zero["s"])
    east, north = utm48(LAT0 - LINE[:, 1] / M_LAT, LON0 + LINE[:, 0] / M_LON)
    told = complex(*grid["a"]) * (LINE[:, 0] - 1j * LINE[:, 1]) + complex(*grid["b"])
    fit = np.abs(told - (east + 1j * north)); i = round((zero["s"] - FIRST) / FINE)
    here = utm48(LAT0 - zero["z"] / M_LAT, LON0 + zero["x"] / M_LON); gap = math.dist(here, (grid["E0"], grid["N0"]))
    print(f"  E0, N0 tính lại lệch {gap:.3f} m; công thức đổi sang UTM lệch nhiều nhất {fit.max():.2f} m trên cả tuyến; tỷ lệ {grid['scale']:.5f}, lệch hướng bắc {grid['rotationDeg']:.3f} độ")
    # One plane for 29 km: the game's local metres drift from the UTM grid towards the ends.
    kept = fit[(np.arange(len(fit)) * FINE + FIRST >= 0) & (np.arange(len(fit)) * FINE + FIRST <= KEPT)]
    print(f"  trong đoạn 0..{KEPT}: lệch nhiều nhất {kept.max():.2f} m")
    if gap > 0.05 or kept.max() > 0.5 or abs(fit.max() - grid["worstFitWholeRoad"]) > 0.1: say("gốc tọa độ", "E0, N0 hoặc phép đổi sang UTM sai", s=zero["s"])
    ends = [np.median([c["s"] for c in real if c["w"].id == int(w)]) for w in zero["crossings"]]
    if abs(np.mean(ends) - zero["s"]) > 1: say("gốc tọa độ", f"hai chiều Mễ Trì - Dương Đình Nghệ nay ở giữa s {np.mean(ends):.1f}", s=zero["s"])

head("Mốc có tọa độ ngoài OpenStreetMap (data/facts/coordinates.csv)")
facts = ROOT / "data/facts/coordinates.csv"
if facts.exists():
    known, able, gaps = {f"{e['type']}/{e['id']}": e for n in ("roads", "places", "parts", "buildings") for e in load(n)}, 0, []
    for f in csv.DictReader(facts.open(encoding="utf-8-sig")):
        p = xz([{"lat": float(f["lat"]), "lon": float(f["lon"])}]); step = float(f["precision_deg"]) * M_LAT; s, d = station(p)[0]
        if f["osm_id"] == "centre-line": gap, middle = abs(d), None
        else:
            e = known[f["osm_id"]]; g = xz(e.get("geometry") or next(m["geometry"] for m in e["members"] if m.get("geometry"))); closed = np.allclose(g[0], g[-1])
            gap = 0 if closed and inside(p, g[:-1])[0] else to_segments(p, g[:-1], g[1:])[0, 0]
            middle = math.dist(p[0], (g.min(0) + g.max(0)) / 2) if closed else None
        gaps.append(gap); fine = f["accuracy_documented"] == "yes" and step <= 1; able += fine
        print(f"  - s {s:.0f} d {d:+.0f} {f['name']}: cách đường bao {gap:.0f} m" + (f", cách giữa khối {middle:.0f} m" if middle is not None else "") + f"; bước số của nguồn {step:.1f} m, {'có' if f['accuracy_documented'] == 'yes' else 'không'} ghi sai số")
        if gap > max(30, step): say("mốc độc lập", f"{f['name']} lệch {gap:.0f} m", False, s=s, d=d)
        if fine and gap > 1: say("mốc độc lập", f"{f['name']} lệch {gap:.1f} m, mục tiêu 1 m", s=s, d=d)
    print(f"  {len(gaps)} mốc, {sum(g == 0 for g in gaps)} nằm trong đường bao, trung vị {np.median(gaps):.0f} m, lớn nhất {max(gaps):.0f} m; {able} mốc đủ chính xác để xét mục tiêu 1 m" + ("" if able else ": CHƯA KIỂM CHỨNG"))

head("Tổng kết")
for title, c in (("SAI", broken), ("XEM", notes)):
    print(f"  {title}: {sum(c.values())}" + "".join(f"\n    {n:4d}  {rule}" for rule, n in c.most_common()))
sys.exit(1 if broken else 0)
