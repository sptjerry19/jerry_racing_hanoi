"""What the map knows about a place, in the game's world metres.

  python tools/map/site.py "keangnam"          buildings, parts and places whose name matches (case ignored)
  python tools/map/site.py 36 11 150           everything within 150 m of world x=36, z=11

Prints outlines as [x, z] corners (x east, z south), the place on the road (s, d) and the map's tags.
"""
import json
import re
import sys

import numpy as np

from osm import ROOT, load, nearest, xz

sys.stdout.reconfigure(encoding="utf8")
route = json.loads((ROOT / "src/config/route.json").read_text(encoding="utf8"))
x, z, h = (route["start"][k] for k in ("x", "z", "heading"))
line = [(x, z)]
for k in route["curvature"]:                      # same arcs as src/track/Route.ts
    for _ in range(4):
        step = route["step"] / 4
        x, z, h = x + np.sin(h - k * step / 2) * step, z + np.cos(h - k * step / 2) * step, h - k * step
        line.append((x, z))
line = np.array(line)


def shapes(e):
    if "geometry" in e: return [xz(e["geometry"])]
    if "members" in e: return [xz(m["geometry"]) for m in e["members"] if m.get("geometry")]
    if "lat" in e: return [xz([e])]
    if "bounds" in e: b = e["bounds"]; return [xz([{"lat": (b["minlat"] + b["maxlat"]) / 2, "lon": (b["minlon"] + b["maxlon"]) / 2}])]
    return []


args = sys.argv[1:]
near = [float(v) for v in args[:3]] if len(args) >= 3 else None
seen = set()
for source in ("buildings", "parts", "places", "roads"):
    for e in load(source):
        if (e["type"], e["id"]) in seen: continue
        tags, found = e.get("tags", {}), shapes(e)
        if not found: continue
        if near:
            if min(np.hypot(*(p - near[:2]).T).min() for p in found) > near[2]: continue
        elif not re.search(args[0], f"{tags.get('name', '')} {tags.get('name:en', '')} {tags.get('alt_name', '')}", re.I): continue
        seen.add((e["type"], e["id"]))
        for p in found[:4]:
            c = p.mean(0); _, s, d = nearest(c[None], line)[0]; s += route["from"]
            print(f"{source} {e['type']}/{e['id']}  middle [{c[0]:.1f}, {c[1]:.1f}]  s {s:.0f} d {d:.0f}  {json.dumps(tags, ensure_ascii=False)}")
            if len(p) > 1: print("   ", json.dumps([[round(float(a), 1), round(float(b), 1)] for a, b in p]))
