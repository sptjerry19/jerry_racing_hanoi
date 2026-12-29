"""The city, cut into pieces that the game loads while the car drives.

  python tools/map/tiles.py        after build_map.py

Reads public/map/city.json, src/config/route.json, track.json and view.json. Writes
  public/map/manifest.json   list of tiles with bounds, sizes and counts, places to start from, version
  public/map/base.json       what is always there: side streets, water, parks, labels, towers and their names
  public/map/roadside.json   blocks beside the road, for placing trees and street life round them; loaded last
  public/map/route.json      copy of the centre line, for players to download with city.json (ODbL)
  public/map/tiles/<s>.json  buildings, signs and shop fronts between station s and the next tile
Same input, same output.
"""
import hashlib
import json
import re
import sys
from collections import defaultdict

import numpy as np

from osm import ROOT, nearest

sys.stdout.reconfigure(encoding="utf8")
read = lambda path: json.loads((ROOT / path).read_text(encoding="utf8"))
city, route, track, view = read("public/map/city.json"), read("src/config/route.json"), read("src/config/track.json"), read("src/config/view.json")["tiles"]
LENGTH, TALL = view["length"], view["tall"]
BEFORE = 1000                                      # the centre line runs on straight past both ends, as in Route.ts
ROADSIDE = 120                                     # a block with a corner this near the centre line goes into roadside.json
APPROACH = 260                                     # a start lies this far before its place, so that it comes into view

x, z, h = (route["start"][k] for k in ("x", "z", "heading"))
FIRST = route["from"]                              # station of the frame `start`
line = [(x - np.sin(h) * BEFORE, z - np.cos(h) * BEFORE), (x, z)]
for k in route["curvature"]:                       # same arcs as src/track/Route.ts
    for _ in range(4):
        step = route["step"] / 4
        x, z, h = x + np.sin(h - k * step / 2) * step, z + np.cos(h - k * step / 2) * step, h - k * step
        line.append((x, z))
line = np.array(line + [(x + np.sin(h) * BEFORE, z + np.cos(h) * BEFORE)])
last = FIRST + len(route["curvature"]) * route["step"]


def tiles_of(points):
    """First station of the tile that each world point lies in."""
    return (np.floor((FIRST + nearest(np.array(points, float).reshape(-1, 2), line)[:, 1] - BEFORE) / LENGTH) * LENGTH).astype(int).tolist()


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


tiles = defaultdict(lambda: {"buildings": [], "signs": [], "fronts": []})
towers = defaultdict(list)
for b, s in zip(city["buildings"], tiles_of([np.array(b[4:]).reshape(-1, 2).mean(0) for b in city["buildings"]])):
    tiles[s]["buildings"].append(b)
    if b[2] > TALL: towers[s].append(b)
low = [s for s in city["signs"] if s["k"] != "tower"]
# A sign belongs to the house behind it.
for sign, s in zip(low, tiles_of([(s["x"] - s["nx"], s["z"] - s["nz"]) for s in low])): tiles[s]["signs"].append(sign)
for front, s in zip(city["fronts"], tiles_of([(f[0] - f[2], f[1] - f[3]) for f in city["fronts"]])): tiles[s]["fronts"].append(front)

# --- places to start from ----------------------------------------------------------------------------------
def find(rows, key, pattern):
    for row in rows:
        if re.search(pattern, row[key], re.I): return row["s"]
    sys.exit(f"tiles.py: nothing called '{pattern}' to start from; the names in city.json or route.json have changed")
def label(pattern): return find(city["labels"], "t", pattern)
def crossing(pattern): return find(route["crossings"], "name", pattern)


deck, road = track["deck"]["laneOffsets"][1], track["ground"]["laneOffsets"][1]
margin = 60                                        # clear of the turning circles at the ends
GENTLE, AHEAD = 1 / 700, 120                       # a start wants this much road ahead of it bent no more than this
last_station = FIRST + len(route["curvature"]) * route["step"]


def straight(wish, way, lo, hi):
    """The station nearest `wish` with gentle road ahead in direction `way`, inside lo..hi; else the least bent one."""
    best, least = min(hi - margin, max(lo + margin, wish)), None
    for k in range(81):
        s = wish + (1 if k % 2 else -1) * -(-k // 2) * 20
        if not lo + margin <= s <= hi - margin: continue
        bend = max(abs(route["curvature"][min(len(route["curvature"]) - 1, max(0, int((s + way * u - FIRST) // route["step"])))]) for u in range(-10, AHEAD + 1, 5))
        if bend <= GENTLE: return s
        if least is None or bend < least: best, least = s, bend
    return best


def beside(s):
    """The stretch of ground road at a station, water cut out, or None: river bridges have no road below."""
    if any(a <= s <= b for a, b in track["water"]): return None
    for a, b in track["roads"]:
        for w0, w1 in track["water"]:
            if a < w1 and w0 < b: a, b = (a, w0) if s < w0 else (w1, b)
        if a <= s <= b: return a, b
    return None


(long0, long1), (tri0, tri1) = track["water"]      # the Red River, under Thang Long bridge and under Thanh Tri bridge
starts = []
for name, at in (("Cầu Thăng Long", (long0 + long1) // 2), ("Phạm Văn Đồng", -3500), ("Hoàng Quốc Việt", crossing("Hoàng Quốc Việt")),
                 ("Mai Dịch", 0), ("Bến xe Mỹ Đình", label("Bến xe Mỹ Đình")), ("Keangnam", label("Keangnam")), ("Trung tâm Hội nghị Quốc gia", label("Trung tâm Hội nghị Quốc gia")),
                 ("Trung Hòa", crossing("Trần Duy Hưng")), ("Khuất Duy Tiến", crossing("Tố Hữu")), ("Nguyễn Trãi", crossing("Nguyễn Trãi")),
                 ("Linh Đàm", crossing("Linh Đàm")), ("Pháp Vân", crossing("Cổ Mai")), ("Yên Sở", crossing("Yên Sở")), ("Cầu Thanh Trì", (tri0 + tri1) // 2)):
    levels = [("deck", deck, (FIRST, last_station))] + ([("ground", road, beside(at))] if beside(at) else [])
    starts.append({"name": name, "s": at, "from": [
        {"level": level, "dir": way, "s": straight(at - way * APPROACH, way, *span), "d": way * d} for level, d, span in levels for way in (1, -1)]})

# --- write ---------------------------------------------------------------------------------------------------
out = ROOT / "public/map/tiles"
out.mkdir(exist_ok=True)
source = {k: city[k] for k in ("source", "url", "date")}
files, listed = {}, []
for s in sorted(tiles):
    t = tiles[s]
    corners = np.vstack([np.array(b[4:]).reshape(-1, 2) for b in t["buildings"]] or [np.array([[f["x"], f["z"]] for f in t["signs"]] + [f[:2] for f in t["fronts"]])])
    name, text = f"tiles/{s}.json", dump(t)
    files[name] = text
    listed.append({"s": s, "file": name, "bytes": len(text.encode()), "buildings": len(t["buildings"]), "towers": len(towers[s]), "signs": len(t["signs"]), "fronts": len(t["fronts"]),
                   "bounds": [round(float(v), 1) for v in (*corners.min(0), *corners.max(0))], "top": max([b[2] for b in t["buildings"]], default=0)})
files["base.json"] = dump({**source, "streets": city["streets"], "water": city["water"], "green": city["green"], "labels": city["labels"], "fronts": city["fronts"],
                           "signs": [s for s in city["signs"] if s["k"] == "tower"], "towers": {str(s): towers[s] for s in sorted(towers) if towers[s]}})
beside = [b for b in city["buildings"] if nearest(np.array(b[4:]).reshape(-1, 2), line)[:, 0].min() <= ROADSIDE]
files["roadside.json"] = dump({"buildings": beside})
version = hashlib.sha256("".join(files[k] for k in sorted(files)).encode()).hexdigest()[:10]
files["manifest.json"] = dump({**source, "version": version, "length": LENGTH, **{k: {"file": f"{k}.json", "bytes": len(files[f"{k}.json"].encode())} for k in ("base", "roadside")}, "tiles": listed, "starts": starts})
for old in out.glob("*.json"):
    if f"tiles/{old.name}" not in files: old.unlink()
for name, text in files.items(): (ROOT / "public/map" / name).write_text(text, encoding="utf8", newline="\n")
(ROOT / "public/map/route.json").write_bytes((ROOT / "src/config/route.json").read_bytes())
sizes = [t["bytes"] for t in listed]
print(f"{len(listed)} tiles, {sum(sizes) / 1000:.0f} kB, largest {max(sizes) / 1000:.0f} kB; base {len(files['base.json'].encode()) / 1000:.0f} kB; roadside {len(beside)} blocks, {len(files['roadside.json'].encode()) / 1000:.0f} kB; version {version}")
print("starts", [(p["name"], p["s"]) for p in starts])
