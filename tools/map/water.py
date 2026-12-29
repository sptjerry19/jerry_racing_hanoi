"""Water areas of the map as polygons with holes: lakes, ponds and river beds from data/osm/places.json,
and from data/osm/water.json the few relations that places.json names without their outlines (same Overpass source)."""
import numpy as np

from osm import ROOT, load, xz


def _rings(ways):
    """Closed rings from the ways of a multipolygon, turning ways round where needed."""
    ways = [w for w in ways if len(w) > 1]
    out = []
    while ways:
        line = ways.pop()
        while np.hypot(*(line[0] - line[-1])) > 0.1:
            for i, w in enumerate(ways):
                if np.hypot(*(w[0] - line[-1])) < 0.1: line = np.vstack([line, w[1:]])
                elif np.hypot(*(w[-1] - line[-1])) < 0.1: line = np.vstack([line, w[::-1][1:]])
                else: continue
                ways.pop(i); break
            else: break
        if len(line) > 3 and np.hypot(*(line[0] - line[-1])) <= 0.1: out.append(line[:-1])
    return out


def inside(points, ring):
    """Even-odd test of many points against a ring."""
    a, b = ring, np.roll(ring, -1, axis=0)
    hit = np.zeros(len(points), bool)
    for (ax, az), (bx, bz) in zip(a, b):
        if az == bz: continue
        cross = ((az > points[:, 1]) != (bz > points[:, 1])) & (points[:, 0] < (bx - ax) * (points[:, 1] - az) / (bz - az) + ax)
        hit ^= cross
    return hit


def areas():
    """[{name, ring, holes}] of every water area, rings as (n, 2) arrays."""
    out = []
    extra = load("water") if (ROOT / "data/osm/water.json").exists() else []
    have = {(p["type"], p["id"]) for p in extra}
    for p in extra + [p for p in load("places") if (p["type"], p["id"]) not in have]:
        t = p.get("tags", {})
        if t.get("natural") != "water" and t.get("waterway") != "riverbank": continue
        if p["type"] == "way" and "geometry" in p:
            out += [{"name": t.get("name", ""), "ring": r, "holes": []} for r in _rings([xz(p["geometry"])])]
        elif p["type"] == "relation" and "members" in p:
            part = lambda role: _rings([xz(m["geometry"]) for m in p["members"] if m.get("role") == role and m.get("geometry")])
            holes = part("inner")
            out += [{"name": t.get("name", ""), "ring": r, "holes": [h for h in holes if inside(h[:1], r)[0]]} for r in part("outer")]
    return out


def wet(points, shapes):
    """Which of the points lie in water."""
    found = np.zeros(len(points), bool)
    for a in shapes:
        near = np.flatnonzero(((points >= a["ring"].min(0)) & (points <= a["ring"].max(0))).all(1))
        if not len(near): continue
        hit = inside(points[near], a["ring"])
        for h in a["holes"]: hit &= ~inside(points[near], h)
        found[near[hit]] = True
    return found
