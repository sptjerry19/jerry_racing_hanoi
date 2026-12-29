"""OpenStreetMap extracts -> the game's route and city.

  python tools/map/build_map.py

Reads data/osm/*.json. Writes src/config/route.json (centre line, ramps, junctions, underpasses, street names) and
public/map/city.json (buildings, side streets, water, parks, signs). Same input, same output.
Every value that is not in OpenStreetMap is an estimate and is counted in the report at the end.
"""
import json
import math
import re
import sys
from collections import Counter, defaultdict

import numpy as np

import line as centreline
import water as lakes
from osm import ROOT, length, load, nearest, resample, stitch, xz

sys.stdout.reconfigure(encoding="utf8")
STEP = centreline.STEP         # metres per arc of the centre line
KEPT = 6180                    # stations 0..KEPT are the road as first built: their entries are taken from core.json unchanged
CORRIDOR = 35.5                # the game's own road fills this much on both sides
NEAR, FAR, FAR_HEIGHT = 420, 1500, 50   # all buildings up to NEAR; up to FAR only those this tall
FLYOVER = 100                  # metres of bridge from which a road is raised
FLOOR = 3.4
TRACK = json.loads((ROOT / "src/config/track.json").read_text(encoding="utf8"))
CORE = centreline.core
CLEARANCE = 4.5                # room for a lorry under the road: the strip is open to cross traffic only where there is this much
ALONG_STRIP = 40               # a way that stays this long in the strip runs along it and is not a crossing
_ramp = TRACK["ramp"]
HIGH_ENOUGH = CLEARANCE + TRACK["deck"]["thickness"]      # height of the road surface that leaves CLEARANCE under the girders
RAMP_WIDTH = {1: _ramp["width"], 2: _ramp["wide"]}      # between the walls, by lanes on the map

roads, buildings, places, parts = load("roads"), load("buildings"), load("places"), load("parts")
# Everyday names that differ from the map's: on the wall and on the label, or on the label only.
KNOWN_AS, LABEL_AS = {"Landmark72": "Keangnam Landmark 72"}, {"GO! Thăng Long": "GO! Thăng Long (Big C)"}
# Marked as being built, but the frame already stands at its full height (data/facts/status.csv): Vicem, Apex, The Summit.
STANDING = {850152411, 845002117, 906732057}
# Heights published elsewhere where the map has only floors (data/facts/heights.csv): Dreamland Bonanza.
PUBLISHED = {852052702: 120.1}
report = Counter()

# --- centre line -------------------------------------------------------------------------------------------
start, FIRST, curvature, raw_middle, curve = centreline.build()
LAST = FIRST + len(curvature) * STEP
n = len(curvature)
gap = nearest(curve, raw_middle)[:, 0]
print(f"centre line {FIRST}..{LAST}, off the map's middle: median {np.median(gap):.2f} m, worst {gap.max():.2f} m, tightest radius {1 / np.abs(curvature).max():.0f} m")
fine = curve
heights = np.array(TRACK["deck"]["heights"], float)


def deck_y(at):
    """Height of the main road, as Track.deckY."""
    i = int(np.clip(np.searchsorted(heights[:, 0], at, "right") - 1, 0, len(heights) - 2))
    (a, ya), (b, yb) = heights[i], heights[i + 1]
    t = min(1, max(0, (at - a) / (b - a)))
    return float(ya + (yb - ya) * t * t * (3 - 2 * t))


def ground_road(at):
    return any(a <= at <= b for a, b in TRACK["roads"])


def fresh(a, b=None):
    """Whether a station, or a stretch a..b, lies wholly outside what core.json already describes."""
    return a > KEPT or (a if b is None else b) < 0


def station(points):
    """(s, d) of world points; s runs past the ends along the end tangents."""
    q = nearest(points, fine)
    out = np.column_stack([q[:, 1], q[:, 2]])
    total = n * STEP
    for end, base, sign in ((0, fine[0], -1), (-1, fine[-1], 1)):
        t = (fine[1] - fine[0]) if end == 0 else (fine[-1] - fine[-2])
        t = t / np.hypot(*t)
        over = ((points - base) * t).sum(1) * sign
        mask = (over > 0) & ((q[:, 1] <= 0.01) if end == 0 else (q[:, 1] >= total - 0.01))
        out[mask, 0] = (0 if end == 0 else total) + sign * over[mask]
        v = points[mask] - base
        out[mask, 1] = -t[1] * v[:, 0] + t[0] * v[:, 1]
    out[:, 0] += FIRST
    return out


# --- ramps -------------------------------------------------------------------------------------------------
# The motorway links outside the first stretch that lead between the main road and the ground road, by way id.
# Where the main road lies flat (Mai Dich, Tam Trinh, Linh Nam) they are slip roads, drawn as ramps of height 0.
SLIPS = [(935868525,), (858799180,), (873057527,), (873057528, 1562133922), (553766029, 213157322), (213157321, 553766028), (553766033,), (553766035,)]
BRIDGES = [(857991665, 1127416957), (857991664, 1127416956), (857991660, 1127416958), (857991661, 1127416959), (857991662, 1211523099), (857991663, 1211523100),
           (1171519314, 840413519), (840413518, 1171519315)]
SLIP = 150, 220                # shortest and longest slip road: the opening in the barrier is 90 m
by_id = {w["id"]: w for w in roads}
mainline = {(round(float(x), 1), round(float(z), 1)) for w in roads if w["tags"]["highway"] == "motorway" for x, z in xz(w["geometry"])}
new_ramps = []
for ids in SLIPS + BRIDGES:
    chain = stitch([by_id[i] for i in ids])
    assert len(chain) == 1, ids
    chain = chain[0]
    q = station(chain[[0, -1]])
    side = 1 if q[1, 0] > q[0, 0] else -1
    leaving = (round(float(chain[0, 0]), 1), round(float(chain[0, 1]), 1)) in mainline
    top, way = q[0 if leaving else 1, 0], side if leaving else -side
    long = abs(float(q[1, 0] - q[0, 0]))
    if ids in SLIPS: long = min(SLIP[1], max(SLIP[0], long))
    names = [t for i in ids for t in [by_id[i]["tags"].get("destination")] if t]
    lanes = max([int(by_id[i]["tags"]["lanes"]) for i in ids if by_id[i]["tags"].get("lanes", "").isdigit()], default=1)
    new_ramps.append({"side": side, "start": round(float(top)), "dir": int(way), "length": round(long), "width": RAMP_WIDTH[min(lanes, 2)],
                      "to": [v.strip() for v in names[0].split(";")] if leaving and names else []})
ramps = sorted(CORE["ramps"] + new_ramps, key=lambda r: (r["side"], r["start"]))
print("new ramps", sorted(new_ramps, key=lambda r: r["start"]))

# --- streets ------------------------------------------------------------------------------------------------
WIDTH = {"motorway": 15, "trunk": 14, "primary": 13, "secondary": 11, "tertiary": 8, "residential": 5, "unclassified": 5.5, "living_street": 4.5}
OWN = {"Đường Phạm Hùng", "Đường Khuất Duy Tiến", "Đường Nguyễn Xiển",     # the ring road's own names
       "Đường Phạm Văn Đồng", "Đường Nghiêm Xuân Yêm", "Đường Đỗ Mười", "Phố Hoàng Liệt", "Cầu Linh Đàm", "Cầu Thăng Long"}
NOT_ALONG = {"Cầu vượt Mai Dịch"}                                           # a bridge, not the name of the road beside
MEDIAN, EDGE = 12, 34                                                   # half the strip under the viaduct; the edge of the game's road
streets, along, corners, gates, mouths, turns, tubes, reach = [], defaultdict(Counter), {}, [], [], [], defaultdict(list), Counter()
flyovers = []                                                           # long road bridges beside the ring road: drawn raised, not as streets


THIN = 1.2                     # metres a thinned line may leave the drawn one


def thin(p, off):
    """Douglas-Peucker."""
    if len(p) < 3: return p
    a, d = p[0], p[-1] - p[0]
    t = np.clip(((p - a) @ d) / max(float(d @ d), 1e-9), 0, 1)
    away = np.hypot(*(p - a - d * t[:, None]).T)
    k = int(away.argmax())
    return p[[0, -1]] if away[k] <= off else np.vstack([thin(p[:k + 1], off)[:-1], thin(p[k:], off)])


def at_offset(q, d):
    """Stations where a line in road coordinates passes offset d, each with the way it runs (1: towards larger offsets) and its metres along per metre across."""
    found = []
    for a, b in zip(q, q[1:]):
        if (a[1] - d) * (b[1] - d) < 0 and FIRST < min(a[0], b[0]) and max(a[0], b[0]) < LAST:
            f = (d - a[1]) / (b[1] - a[1])
            found.append((float(a[0] + f * (b[0] - a[0])), int(np.sign(b[1] - a[1])), float(abs((b[0] - a[0]) / (b[1] - a[1])))))
    return found


for w in roads:
    t, kind = w["tags"], w["tags"]["highway"].replace("_link", "")
    if t.get("name", "").startswith("Hầm chui") and "tunnel" not in t:
        g = xz(w["geometry"]); q = station(g)
        if abs(q[0, 1]) > abs(q[-1, 1]): g, q = g[::-1], q[::-1]                       # from the portal outwards
        if abs(q[0, 1]) < 80 and length(g) > 30: tubes[t["name"]].append([round(float(v), 1) for p in g for v in p])
        continue
    if t.get("tunnel") or str(t.get("layer", "0")) not in ("0", "1") or "viaduct" in t.get("bridge", "") or kind not in WIDTH:
        continue
    g = xz(w["geometry"])
    q = station(g)
    if np.abs(q[:, 1]).min() > 700:
        continue
    lanes = int(t["lanes"]) if t.get("lanes", "").isdigit() else 0
    width = max(WIDTH[kind], lanes * 3.4)
    # A short bridge lies flat over a ditch; a long one is a flyover and would cross the streets below it at grade.
    if t.get("bridge") and length(g) > FLYOVER and np.abs(q[:, 1]).min() > CORRIDOR:
        flyovers.append({"name": t.get("name", ""), "w": width, "p": [round(float(v), 1) for p in g for v in p]})
        continue
    name = t.get("name", "")
    link, oneway = "link" in t["highway"], t.get("oneway") == "yes"
    if not t.get("bridge") and kind != "motorway":
        # Through the strip under the viaduct: cross streets and places to turn back.
        if at_offset(q, 0):
            fine_q = np.vstack([np.linspace(a, b, 40) for a, b in zip(q, q[1:])])
            within = fine_q[np.abs(fine_q[:, 1]) < MEDIAN]
            gates.append({"lo": float(within[:, 0].min()), "hi": float(within[:, 0].max()), "w": max(6 if link else WIDTH[kind], lanes * 3.4), "name": "" if name in OWN else name,
                          "from": int(np.sign(q[0, 1])) if oneway else 0, "to": int(np.sign(q[-1, 1])) if oneway else 0})
        # Out through the edge of the road.
        ends = q[[0, -1], 1]
        if name not in OWN and not (np.abs(ends).min() > EDGE and ends[0] * ends[1] > 0 and np.abs(ends).min() > 46):
            for side in (1, -1):
                through = at_offset(q, side * EDGE)
                near = int(np.abs(ends).argmin())
                if not through and not link and ends[near] * side >= EDGE and FIRST < q[-near, 0] < LAST:      # begins where a wider junction ends
                    through = [(float(q[-near, 0]), side if near == 0 else -side, 0.0)]
                for s, way, skew in through if len(through) < 2 else []:
                    out = way * side if oneway else 0
                    mouths.append({"side": side, "a": s - width / 2 * min(2.5, math.hypot(1, skew)), "b": s + width / 2 * min(2.5, math.hypot(1, skew)), "out": out, "lanes": lanes or 2})
                    if name and not link: corners.setdefault((name, side), []).append((s, out))
        if name in OWN and t.get("turn:lanes") and np.abs(q[:, 1]).max() < 36:
            side = int(np.sign(q[:, 1].mean()))
            turns.append({"side": side, "s": float(q[-1, 0]), "from": float(q[0, 0]), "lanes": t["turn:lanes"].split("|")})
    if name and not link:
        for side in (1, -1): reach[name, side] = max(reach[name, side], float((q[:, 1] * side).max()))
        for a, b in zip(q, q[1:]):
            if max(abs(a[1]), abs(b[1])) < 45 and kind in ("primary", "trunk") and name not in NOT_ALONG and (max(abs(a[1]), abs(b[1])) < 32 or fresh(float(a[0]))):
                for s in np.arange(min(a[0], b[0]) // 50 * 50, max(a[0], b[0]), 50):
                    along[int(s)][name] += 1
    # Keep what lies outside the game's own road.
    dense = np.vstack([np.linspace(a, b, max(2, int(np.hypot(*(b - a)) // 15) + 1))[:-1] for a, b in zip(g, g[1:])] + [g[-1:]])
    keep = np.abs(station(dense)[:, 1]) > CORRIDOR - 2
    keep &= np.abs(station(dense)[:, 1]) < 700
    run = []
    for i, (p, k) in enumerate(zip(dense, keep)):
        if k:
            run.append([round(float(p[0]), 1), round(float(p[1]), 1)])
        if (not k or i == len(dense) - 1) and len(run) > 1:
            # Drop points on a straight line.
            slim = [run[0]]
            for a, b, c in zip(run, run[1:], run[2:]):
                if abs((b[0] - slim[-1][0]) * (c[1] - b[1]) - (b[1] - slim[-1][1]) * (c[0] - b[0])) > 1.5:
                    slim.append(b)
            piece = slim + [run[-1]]
            if all(fresh(float(v)) for v in station(np.array([piece[0], piece[-1]]))[:, 0]):
                piece = thin(np.array(piece), THIN).tolist()
            streets.append({"w": width, "p": [v for q in piece for v in q]})
        if not k:
            run = []


def joined(items, gap, same=lambda a, b: True):
    """Merge stretches [a, b] that lie closer than `gap`."""
    out = []
    for i in sorted(items, key=lambda i: i["a"]):
        if out and i["a"] - out[-1]["b"] < gap and same(out[-1], i): out[-1] = {**out[-1], **i, "a": out[-1]["a"], "b": max(out[-1]["b"], i["b"]), "parts": out[-1]["parts"] + [i]}
        else: out.append({**i, "parts": [i]})
    return out


# `flow` of each: 1 where all its lanes lead away from the ring road, -1 where all lead into it, 0 for both.
flow, listed = {}, []
for (name, side), found in corners.items():
    found = [f for f in found if fresh(f[0]) and ground_road(f[0]) and FIRST + 5 < f[0] < LAST - 5]
    if not found: continue
    near = [(s, out) for s, out in found if s - min(found)[0] < 60]
    s = round(sum(s for s, _ in near) / len(near))
    if reach[name, side] <= 60 : continue
    listed.append((s, side, name)); flow[name, side] = near[0][1] if len({out for _, out in near}) == 1 else 0
corners = sorted(listed + [(c["s"], c["side"], c["name"]) for c in CORE["corners"]])
flow.update({(c["name"], c["side"]): c["oneway"] for c in CORE["corners"]})
mouth_list = [{"side": side, "s0": round(m["a"], 1), "s1": round(m["b"], 1), "out": m["parts"][0]["out"] if len({p["out"] for p in m["parts"]}) == 1 else 0}
              for side in (1, -1) for m in joined([m for m in mouths if m["side"] == side], 2.5)]
mouth_list = [m for m in mouth_list if fresh(m["s0"], m["s1"]) and ground_road(m["s0"]) and ground_road(m["s1"])]
# Gaps of the new stretches that join streets the rules below do not name: two alleys, and the far arm of the Mai Dich junction.
NAMED_GAPS = {-5104: "Ngõ 95 Đường Phạm Văn Đồng – Ngõ 132 Đường Phạm Văn Đồng", -561: "Đường Hồ Tùng Mậu – Xuân Thủy"}
# Openings in the strip under the viaduct, then one junction for openings that belong to the same streets.
openings, crossings = [], []
def under_ramp(a, b):
    """Whether a stretch passes where one of the new ramps is too low to drive beneath."""
    for r in new_ramps:
        for at in np.arange(a, b + 1, 2.0):
            u = r["dir"] * (at - r["start"])
            if 0 <= u <= r["length"]:
                t = min(1, max(0, (u - _ramp["gap"]) / (r["length"] - _ramp["gap"])))
                if deck_y(at) * (1 - t * t * (3 - 2 * t)) - 0.6 < CLEARANCE: return True
    return False


for g in joined([{**g, "a": g["lo"] - g["w"] / 2, "b": g["hi"] + g["w"] / 2} for g in gates if not fresh(g["lo"], g["hi"]) or g["hi"] - g["lo"] <= ALONG_STRIP], 14):
    if not (fresh(g["a"], g["b"]) and ground_road(g["a"]) and min(deck_y(g["a"]), deck_y(g["b"])) >= HIGH_ENOUGH) or under_ramp(g["a"], g["b"]): continue
    openings.append({"s0": round(g["a"], 1), "s1": round(g["b"], 1), "ways": [{"s": round((p["lo"] + p["hi"]) / 2, 1), "w": round(p["w"], 1), "from": p["from"]} for p in g["parts"]],
                     "names": sorted({p["name"] for p in g["parts"]} - {""})})
for o in openings:
    # A nameless piece under the viaduct takes the names of the streets that come out beside it.
    beside = [[name for s, side, name in corners if side == k and o["s0"] - 18 < s < o["s1"] + 18] for k in (1, -1)]
    beside = [n for n in ([m for m in near if not m.startswith("Ngõ")] for near in beside) if n]
    names = o.pop("names")
    if len({n[0] for n in beside}) == 2: names = [beside[0][0], re.sub("^(Đường|Phố) ", "", beside[1][0])]
    names = names or [n[0] for n in beside] or [v for at, v in NAMED_GAPS.items() if o["s0"] - 20 < at < o["s1"] + 20]
    o["name"] = " – ".join(names)
    if names: crossings.append({"s": round((o["s0"] + o["s1"]) / 2), "width": round(o["s1"] - o["s0"]), "name": o["name"]})
arrows = []
for t in sorted(turns, key=lambda t: (t["side"], t["s"] * t["side"])):
    if any(o["name"] and o["s0"] - 4 < t["from"] < o["s1"] + 4 for o in openings): continue             # inside a junction, not before it
    # Pieces of one approach follow each other: keep the last, where the traffic waits.
    if arrows and arrows[-1]["side"] == t["side"] and abs(t["from"] - arrows[-1]["s"]) < 25: arrows.pop()
    if fresh(t["s"]) and ground_road(t["s"]): arrows.append({"side": t["side"], "s": round(t["s"], 1), "lanes": t["lanes"]})
# The depth and width of an underpass are set by name in junctions.json: only those of the first stretch are drawn.
underpasses = CORE["underpasses"]
print("underpasses left out", sorted(set(tubes) - {u["name"] for u in underpasses}))
# A column about every 30 m of a flyover, none where one of the streets passes under it.
under = [(np.array(s["p"]).reshape(-1, 2), s["w"]) for s in streets]
# The bridges of the interchanges that leave the ring road: scenery, cut where they come over the game's road.
ramp_ways = {i for ids in SLIPS + BRIDGES for i in ids}
for chain in stitch([w for w in roads if w["tags"]["highway"] == "motorway_link" and w["tags"].get("bridge") and w["id"] not in ramp_ways]):
    dense = resample(chain, 10)
    q = station(dense)
    run = []
    for p, at, ok in zip(dense, q[:, 0], (np.abs(q[:, 1]) > CORRIDOR + 5) & (np.abs(q[:, 1]) < 450)):
        if ok and fresh(at): run.append(p)
        else:
            if len(run) * 10 > FLYOVER: flyovers.append({"name": "", "w": 8, "p": [round(float(v), 1) for p in thin(np.array(run), 1.0) for v in p]})
            run = []
    if len(run) * 10 > FLYOVER: flyovers.append({"name": "", "w": 8, "p": [round(float(v), 1) for p in thin(np.array(run), 1.0) for v in p]})
flyovers = [f for f in flyovers if fresh(*sorted(station(np.array([f["p"][:2], f["p"][-2:]]))[:, 0].tolist()))]
for f in flyovers:
    g = np.array(f["p"]).reshape(-1, 2)
    u = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(g, axis=0).T))])
    at = [np.array([np.interp(v, u, g[:, 0]), np.interp(v, u, g[:, 1])]) for v in np.arange(30, u[-1] - 25, 30)]
    f["piers"] = [round(float(v), 1) for p in at if all(nearest(p[None], line)[0, 0] > w / 2 + 3 for line, w in under if len(line) > 1 and np.abs(line - p).min() < 200) for v in p]
openings = sorted(CORE["openings"] + openings, key=lambda o: o["s0"])
crossings = sorted(CORE["crossings"] + crossings, key=lambda c: c["s"])
mouth_list = sorted(CORE["mouths"] + mouth_list, key=lambda m: (-m["side"], m["s0"]))
arrows = sorted(CORE["arrows"] + arrows, key=lambda a: (a["side"], a["s"] * a["side"]))
flyovers = CORE["flyovers"] + flyovers
print("openings", [(o["s0"], o["s1"], o["name"]) for o in openings])
print("crossings", [(c["s"], c["width"], c["name"]) for c in crossings])
print("mouths", [(m["side"], m["s0"], m["s1"]) for m in mouth_list])
print("arrows", [(a["side"], a["s"], a["lanes"]) for a in arrows])
print("underpasses", [(u["name"], len(u["arms"])) for u in underpasses])
names = []
for s in range(FIRST // 50 * 50, LAST, 50):
    if along[s] and fresh(s) and ground_road(s):
        best = along[s].most_common(1)[0][0]
        if not names or names[-1]["name"] != best:
            names.append({"s": s, "name": best})
names = [a for i, a in enumerate(names) if i + 1 == len(names) or names[i + 1]["s"] - a["s"] >= 300 or names[i + 1]["s"] > KEPT > a["s"]]
# Where there is no road beside, the name is the bridge's.
names = [{"s": FIRST, "name": "Cầu Thăng Long"}] + [a for a in names if a["s"] < 0] + CORE["along"] + [a for a in names if a["s"] > KEPT] + [{"s": TRACK["roads"][-1][1], "name": "Cầu Thanh Trì"}]
names = [a for i, a in enumerate(names) if i == 0 or names[i - 1]["name"] != a["name"]]
print("along", names)
print("corners", corners)

# --- buildings ---------------------------------------------------------------------------------------------
def area(p):
    return 0.5 * abs(np.dot(p[:, 0], np.roll(p[:, 1], 1)) - np.dot(p[:, 1], np.roll(p[:, 0], 1)))


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def outside(ring, q, side):
    """The part of a ring that lies outside the game's road, with q its corners in road coordinates."""
    gap, kept = q[:, 1] * side - CORRIDOR, []
    for i, p in enumerate(ring):
        k = (i + 1) % len(ring)
        if gap[i] >= 0: kept.append(p)
        if gap[i] * gap[k] < 0: kept.append(p + (ring[k] - p) * gap[i] / (gap[i] - gap[k]))
    return np.array(kept)


def number(text):
    m = re.match(r"\s*(\d+(?:\.\d+)?)", text or "")
    return float(m[1]) if m else 0


def rings(b):
    if "geometry" in b:
        return [xz(b["geometry"])]
    outer = [{"geometry": m["geometry"]} for m in b.get("members", []) if m.get("role") == "outer" and m.get("geometry")]
    return [c for c in stitch(outer) if np.hypot(*(c[0] - c[-1])) < 0.1]


def inside(point, ring):
    """Even-odd test of points against a ring."""
    x, z = point
    a, b = ring, np.roll(ring, 1, axis=0)
    hit = (a[:, 1] > z) != (b[:, 1] > z)
    with np.errstate(divide="ignore", invalid="ignore"):
        return bool((hit & (x < (b[:, 0] - a[:, 0]) * (z - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0])).sum() % 2)


# Towers drawn as parts of a building: (ring, base, top, centre, tags).
tall_parts = []
for b in parts:
    t = b["tags"]
    top = number(t.get("height")) or number(t.get("building:levels")) * FLOOR
    if top:
        ring = xz(b["geometry"])[:-1]
        base = number(t.get("min_height")) or number(t.get("building:min_level")) * FLOOR
        tall_parts.append((ring, base if base < top else 0, top, ring.mean(0), t))
KINDS = ["tube", "flats", "glass", "public", "block", "hall"]
shapes_of_water = lakes.areas()
out, polygons = [], []
landmarks, used_parts = [], set()
for b in buildings:
    t = b["tags"]
    for ring in rings(b):
        ring = ring[:-1] if np.hypot(*(ring[0] - ring[-1])) < 0.1 else ring
        if len(ring) < 3 or t["building"] == "roof" or t["building"] == "construction" and b["id"] not in STANDING:
            continue
        middle = ring.mean(0)
        if np.hypot(*(curve[::10] - middle).T).min() > FAR + 100:
            continue
        size = area(ring)
        levels, height = number(t.get("building:levels")), number(t.get("height"))
        chance = (b["id"] * 2654435761 % 2 ** 32) / 2 ** 32
        known = bool(height or levels)
        own = [p for p in tall_parts if inside(p[3], ring)] if size > 200 else []
        if own and not known:
            height, known = min(p[2] for p in own), True
        published = PUBLISHED.get(b["id"], height if levels and height > 2 * levels * FLOOR else 0)
        if own and published:                                                         # a low block with a tower on it: the figure is the tower's
            top = max(p[2] for p in own)
            own = [(*p[:2], published if p[2] == top else p[2], *p[3:]) for p in own]
            if levels: height = 0
        if not height:
            height = levels * FLOOR + (1.5 if levels else 0)
        if not height:
            floors = 2 + int(chance * 4) if size < 160 else 3 + int(chance * 4) if size < 700 else 3 + int(chance * 3)
            height = floors * FLOOR + 1
        q = station(ring)
        close, name = np.abs(q[:, 1]).min(), t.get("name", "")
        # (For the new stretches a tower drawn as a part counts towards the height that is seen from far off.)
        seen = max([height] + [p[2] for p in own]) if fresh(float(q[:, 0].mean())) else height
        if close > (FAR if seen >= FAR_HEIGHT else NEAR) or size < 12 or q[:, 0].max() < FIRST - 500 or q[:, 0].min() > LAST + 500:
            continue
        if fresh(float(q[:, 0].mean())) and lakes.wet(ring, shapes_of_water).sum() * 2 > len(ring):
            report["dropped: in water"] += 1
            continue
        if (q[:, 1].min() < 0 < q[:, 1].max()):
            report["dropped: across the road"] += 1
            continue
        if close < CORRIDOR:
            # The game's road is wider than the real one: cut the front off, the rest stays where it is.
            side = np.sign(q[0, 1])
            ring = outside(ring, q, side)
            own = [(cut, *p[1:]) for p in own for cut in [outside(p[0], station(p[0]), side)] if len(cut) > 2]
            if len(ring) < 3 or area(ring) < 18 or np.abs(station(ring)[:, 1]).max() < CORRIDOR + 3:
                report["dropped: inside the game's road"] += 1
                continue
            report["cut back to the edge of the game's road"] += 1
            q = station(ring)
        slim = [p for i, p in enumerate(ring) if abs(cross(p - ring[i - 1], ring[(i + 1) % len(ring)] - p)) > min(0.6, size * 0.004)]
        if len(slim) < 3:
            continue
        ring = np.array(slim)
        kind = t["building"]
        low = f"{name} {t.get('office', '')} {t.get('amenity', '')} {kind}".lower()
        if re.search("school|university|college|kindergarten|hospital|museum|government|civic|trường|bệnh viện|bảo tàng|học viện", low): style = "public"
        elif kind == "apartments" or (height > 34 and re.search("chung cư|ct\\d|residence|tòa [a-z]\\d?$|toà [a-z]\\d?$|park|home|garden", low)): style = "flats"
        elif height > 34 and re.search("tower|office|commercial|bank|hotel|plaza|tòa nhà|toà nhà|building|landmark|center", low): style = "glass"
        elif height > 34: style = "flats" if chance < 0.7 else "glass"
        elif size < 230: style = "tube"
        elif kind in ("industrial", "retail", "warehouse", "transportation", "commercial") or size > 2500: style = "hall"
        else: style = "block"
        report["height from the map" if known else "height estimated"] += 1
        index = len(out)
        put = lambda k, base, top, ring: out.append([KINDS.index(k), round(base, 1), round(top, 1), int(chance * 1000)] + [round(float(v), 1) for p in ring for v in p])
        put(style, 0, height, ring)
        polygons.append((ring, height, q))
        sign_on = index
        for part, base, top, _, tags in own:
            if top <= height + 3: continue
            look = "glass" if tags.get("building:material") == "glass" or kind in ("commercial", "office") else style if style in ("flats", "glass") else "flats"
            put(look, base, top, part)
            polygons.append((part, top, station(part)))
            if top > polygons[sign_on][1]: sign_on = len(out) - 1
            report["towers from building parts"] += 1
        used_parts.update(id(p[4]) for p in own)
        height = max([height] + [p[2] for p in own])
        name = KNOWN_AS.get(name, name)
        if name:
            landmarks.append({"name": name, "b": sign_on, "h": round(height), "known": known, "s": float(q[:, 0].mean()), "d": float(q[:, 1][np.abs(q[:, 1]).argmin()]), "size": size, "tags": t})
# Towers the map draws as parts of a building that it does not have.
for ring, base, top, centre, tags in tall_parts:
    q = station(ring)
    if id(tags) in used_parts or tags["building:part"] == "roof" or top < 34 or not CORRIDOR <= np.abs(q[:, 1]).min() < NEAR or not FIRST < q[0, 0] < LAST: continue
    if any(inside(centre, r) and roof >= top - 3 for r, roof, _ in polygons if np.hypot(*(r[0] - centre)) < 150): continue
    out.append([KINDS.index("glass" if tags.get("building:material") == "glass" else "flats"), round(base, 1), round(top, 1), 500] + [round(float(v), 1) for p in ring for v in p])
    polygons.append((ring, top, q))
    report["towers without a building"] += 1
# Blocks drawn twice, or a tower drawn from the ground up through its own podium, would share walls and flicker.
hidden = set()
low = np.array([p[0].min(0) for p in polygons]); high = np.array([p[0].max(0) for p in polygons])
for i, (ring, top, _) in enumerate(polygons):
    for j in np.flatnonzero((low <= low[i] + 1).all(1) & (high >= high[i] - 1).all(1)):
        other, roof = polygons[j][:2]
        if i == j or j in hidden or out[i][1] >= roof or out[j][1] > out[i][1]: continue
        if not all(inside(p, other) or nearest(p[None], np.vstack([other, other[:1]]))[0, 0] < 0.8 for p in ring): continue
        if top <= roof: hidden.add(i); report["hidden inside another block"] += 1; break
        out[i][1] = round(roof, 1); report["set on top of a podium"] += 1
# A block of the new stretches that a street runs through stands over it, as the metro station over Xuan Thuy does.
through = np.vstack([resample(np.array(st["p"]).reshape(-1, 2), 2) for st in streets])
for i, (ring, height, q) in enumerate(polygons):
    if i in hidden or out[i][1] > 4 or height < 10 or not fresh(float(q[:, 0].mean())): continue
    by = through[((through > ring.min(0)) & (through < ring.max(0))).all(1)]
    if len(by) and lakes.inside(by, ring).sum() > 3: out[i][1] = 6; report["raised over a street"] += 1
print(len(out) - len(hidden), "buildings", Counter(KINDS[b[0]] for b in out))

# --- names on walls ----------------------------------------------------------------------------------------
def facing_wall(index, look="road"):
    """The wall of a building that looks at the road, or at the traffic coming along it: middle, outward direction, width."""
    ring, _, q = polygons[index]
    centre, best = ring.mean(0), None
    for i, a in enumerate(ring):
        b = ring[(i + 1) % len(ring)]
        width = np.hypot(*(b - a))
        if width < 2.5:
            continue
        normal = np.array([(b - a)[1], -(b - a)[0]]) / width
        mid = (a + b) / 2
        if inside(mid + normal * 0.3, ring):
            normal = -normal
        s, d = station(mid[None])[0]
        k = min(n - 1, max(0, int((s - FIRST) // STEP)))
        e = curve[k + 1] - curve[k]; e = e / np.hypot(*e)
        toward = np.array([e[1], -e[0]]) * np.sign(d) if look == "road" else -e * np.sign(d)
        score = normal @ toward * math.sqrt(min(width, 60)) - abs(d) * 0.03
        if best is None or score > best[0]:
            best = (score, mid, normal, width, abs(d), normal @ toward)
    return best


def free_part(wall, index, bottom):
    """Narrows a wall to its widest stretch that no neighbouring block stands in front of at that height."""
    score, mid, normal, width, d, facing = wall
    along = np.array([normal[1], -normal[0]])
    near = [j for j in np.flatnonzero((low <= mid + width / 2 + 2).all(1) & (high >= mid - width / 2 - 2).all(1)) if j != index and polygons[j][1] > bottom and j not in hidden]
    steps = np.linspace(-0.5, 0.5, 41)
    free = [not any(inside(mid + along * width * t + normal * 0.5, polygons[j][0]) for j in near) for t in steps]
    best, start = (0, 0), None
    for i, ok in enumerate(free + [False]):
        if ok and start is None: start = i
        if not ok and start is not None: best = max(best, (i - 1 - start, start)); start = None
    if best[0] == 40: return wall
    size = width * best[0] / 40
    return (score, mid + along * width * (steps[best[1]] + best[0] / 80), normal, size, d, facing) if size > 2.5 else None


def tidy(name):
    return re.sub(r"\s+", " ", name).strip()


GENERIC = re.compile(r"^(tòa|toà|nhà|tháp|block|khu|ct|n|[a-z])?\s*[a-z]{0,3}[\d.\-]*[a-z]?\d*$", re.I)
signs, used = [], set()
for m in landmarks:
    if abs(m["d"]) > (260 if m["h"] < 40 else 700) or m["tags"]["building"] == "construction":
        continue
    m["h"] = round(polygons[m["b"]][1])
    for wall in [facing_wall(m["b"])] + ([facing_wall(m["b"], "traffic")] if m["h"] > 34 else []):
        wall = wall and wall[5] >= 0.4 and free_part(wall, m["b"], m["h"] - 6)
        if not wall: continue
        signs.append({"t": tidy(m["name"]), "k": "tower" if m["h"] > 34 else "house", "x": round(float(wall[1][0]), 1), "z": round(float(wall[1][1]), 1),
                      "nx": round(float(wall[2][0]), 3), "nz": round(float(wall[2][1]), 3), "w": round(float(wall[3]), 1), "h": m["h"]})
        used.add(tidy(m["name"]).lower())
towers = len(signs)
centres = np.array([p[0].mean(0) for p in polygons])
taken = Counter()
SKIP = {"parking", "bench", "atm", "toilets", "bus_stop", "platform", "stop", "fuel_pump", "pitch"}
points = []
for p in places:
    t = p["tags"]
    if p["type"] == "node": at = xz([p])[0]
    elif "bounds" in p:
        b = p["bounds"]; at = xz([{"lat": (b["minlat"] + b["maxlat"]) / 2, "lon": (b["minlon"] + b["maxlon"]) / 2}])[0]
    else: continue
    kind = next((t[k] for k in ("shop", "amenity", "tourism", "office", "leisure", "historic", "railway") if k in t), "")
    if t.get("name") and kind not in SKIP:
        points.append((at, tidy(t["name"]), kind, t))
if points:
    q = station(np.array([p[0] for p in points]))
    order = np.argsort(np.abs(q[:, 1]))
    for i in order:
        at, name, kind, t = points[i]
        if abs(q[i, 1]) > 170 or not FIRST <= q[i, 0] <= LAST or name.lower() in used:
            continue
        near = np.argsort(np.hypot(*(centres - at).T))[:12]
        best = min(near, key=lambda j: nearest(at[None], np.vstack([polygons[j][0], polygons[j][0][:1]]))[0, 0])
        if nearest(at[None], np.vstack([polygons[best][0], polygons[best][0][:1]]))[0, 0] > 15 or taken[best] >= 3:
            continue
        wall = facing_wall(int(best))
        wall = wall and wall[4] <= 190 and free_part(wall, int(best), 3)
        if not wall: continue
        signs.append({"t": name, "k": kind if kind in ("bank", "cafe", "restaurant", "fast_food", "pharmacy", "hospital", "clinic", "school", "hotel", "convenience", "supermarket", "fuel") else "shop",
                      "x": round(float(wall[1][0]), 1), "z": round(float(wall[1][1]), 1), "nx": round(float(wall[2][0]), 3), "nz": round(float(wall[2][1]), 3),
                      "w": round(float(wall[3]), 1), "h": round(polygons[best][1]), "row": taken[best]})
        taken[best] += 1; used.add(name.lower())

# --- shop fronts ------------------------------------------------------------------------------------------
# Low houses along the road get a shop front. What is written on it is made up by the game, so only the wall is saved.
fronts = []
marked = {m["b"] for m in landmarks}
for i, (ring, height, q) in enumerate(polygons):
    if height > 34 or np.abs(q[:, 1]).min() > 90 or KINDS[out[i][0]] not in ("tube", "block") or taken[i] or i in marked: continue
    wall = i not in hidden and facing_wall(i)
    wall = wall and wall[5] > 0.5 and free_part(wall, i, 0)
    if wall and wall[3] > 3:
        fronts.append([round(float(v), 2) for v in (wall[1][0], wall[1][1], wall[2][0], wall[2][1], min(wall[3], 14))])

# --- places worth a label ----------------------------------------------------------------------------------
labels = []
MINOR = re.compile(r"mart$|mark$|^Sân |^Siêu Thị K$|^Nhà [A-Z] |A14", re.I)
for m in landmarks:
    t, name = m["tags"], tidy(LABEL_AS.get(m["name"], m["name"]))
    weight = m["h"] + (60 if re.search("museum|hospital|university|bảo tàng|bệnh viện|đại học|học viện|trung tâm hội nghị|bến xe|landmark|keangnam|big c|go!|siêu thị|cung", f"{name} {t['building']}".lower()) else 0) + min(40, m["size"] / 150)
    if GENERIC.match(name) or MINOR.search(name) or weight < 75 or abs(m["d"]) > 750 or len(name) < 4: continue
    c = polygons[m["b"]][0].mean(0)
    labels.append({"t": name, "x": round(float(c[0])), "z": round(float(c[1])), "h": m["h"], "s": round(m["s"]), "d": round(m["d"]), "v": round(weight)})
for (at, name, kind, t), (s, d) in zip(points, q):
    if (kind in ("museum", "bus_station", "university", "hospital", "mall", "park", "marketplace", "conference_centre", "stadium", "station") and abs(d) < 750 and FIRST < s < LAST and not MINOR.search(name)
            and not any(l["t"].lower() == name.lower() or (abs(l["x"] - at[0]) + abs(l["z"] - at[1]) < 60 and name.lower()[:9] == l["t"].lower()[:9]) for l in labels)):
        labels.append({"t": name, "x": round(float(at[0])), "z": round(float(at[1])), "h": 14, "s": round(float(s)), "d": round(float(d)), "v": 100})
best = {}
for l in labels:
    if l["t"].lower() not in best or best[l["t"].lower()]["v"] < l["v"]: best[l["t"].lower()] = l
labels = sorted(best.values(), key=lambda l: l["s"])

# --- water and green ---------------------------------------------------------------------------------------
def ground(want, stations=(-1e9, 1e9)):
    shapes = []
    for p in places:
        if not want(p["tags"]): continue
        for ring in rings(p):
            q = station(ring)
            if (np.abs(q[:, 1]).min() < 900 and np.abs(q[:, 1]).min() > CORRIDOR - 3 and not q[:, 1].min() < 0 < q[:, 1].max() and area(ring) > 250
                    and stations[0] < q[:, 0].mean() < stations[1]):
                shapes.append([round(float(v), 1) for v in ring[:-1].ravel()])
    return shapes


water = ground(lambda t: t.get("natural") == "water", (-400, KEPT + 400))
green = ground(lambda t: t.get("leisure") == "park" or t.get("landuse") == "grass")
# public/map/water.json: every lake and river bed within WATER_REACH of the road, the big ones cut to strips along it.
WATER_REACH, BAND = 1500, 750
beside = resample(curve, 100)
strips = []
for z0 in np.arange(beside[:, 1].min() // BAND * BAND - 2 * BAND, beside[:, 1].max() + 2 * BAND, BAND):
    near = beside[(beside[:, 1] > z0 - WATER_REACH) & (beside[:, 1] < z0 + BAND + WATER_REACH)]
    spans = []
    for x in np.sort(near[:, 0]):
        if spans and x - WATER_REACH <= spans[-1][1]: spans[-1][1] = x + WATER_REACH
        else: spans.append([x - WATER_REACH, x + WATER_REACH])
    strips += [(x0, z0, x1, z0 + BAND) for x0, x1 in spans]


def clip(ring, box):
    """Sutherland-Hodgman against an axis-parallel box."""
    for axis, limit, sign in ((0, box[0], 1), (1, box[1], 1), (0, box[2], -1), (1, box[3], -1)):
        kept = []
        for i, p in enumerate(ring):
            o = ring[i - 1]
            a, b = (o[axis] - limit) * sign, (p[axis] - limit) * sign
            if (a < 0) != (b < 0): kept.append(o + (p - o) * a / (a - b))
            if b >= 0: kept.append(p)
        ring = kept
        if not ring: break
    return np.array(ring)


def tidy_ring(ring):
    closed = thin(np.vstack([ring, ring[:1]]), 2.0)[:-1]
    return [round(float(v), 1) for v in closed.ravel()] if len(closed) > 2 and area(closed) > 250 else None


waters = []
in_city = {frozenset(zip(w[::2], w[1::2])) for w in water}               # the city draws these itself: leave them out here
for a in shapes_of_water:
    if frozenset((round(float(x), 1), round(float(z), 1)) for x, z in a["ring"]) in in_city: continue
    if nearest(resample(np.vstack([a["ring"], a["ring"][:1]]), 60), beside)[:, 0].min() > WATER_REACH and not lakes.wet(beside, [a]).any(): continue
    small = np.ptp(a["ring"], axis=0).max() < WATER_REACH
    for box in [None] if small else strips:
        ring = a["ring"] if box is None else clip(a["ring"], box)
        if len(ring) < 3: continue
        outline = tidy_ring(ring)
        if not outline: continue
        inner = [h if box is None else clip(h, (box[0] + 0.5, box[1] + 0.5, box[2] - 0.5, box[3] - 0.5)) for h in a["holes"]]
        waters.append({"name": a["name"], "ring": outline, "holes": [v for h in inner if len(h) > 2 for v in [tidy_ring(h)] if v]})

source = {"source": "© OpenStreetMap contributors, ODbL 1.0", "url": "https://www.openstreetmap.org/copyright", "date": "2026-12-28"}
(ROOT / "public/map/water.json").write_text(json.dumps({**source, "areas": waters}, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
(ROOT / "src/config/route.json").write_text(json.dumps({
    **source, "corners": [{"s": s, "side": side, "name": name, "oneway": flow[name, side]} for s, side, name in corners], "start": start,
    "from": FIRST, "to": LAST, "step": STEP, "curvature": [float(k) for k in curvature], "ramps": ramps, "crossings": crossings, "along": names,
    "openings": openings, "mouths": mouth_list, "arrows": arrows, "underpasses": underpasses, "flyovers": flyovers,
}, ensure_ascii=False, indent=None, separators=(",", ":")) + "\n", encoding="utf8")
(ROOT / "public/map/city.json").write_text(json.dumps({**source, "kinds": KINDS, "buildings": [b for i, b in enumerate(out) if i not in hidden], "streets": streets, "water": water, "green": green,
                                                      "signs": signs, "fronts": fronts, "labels": labels}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
print(dict(report))
print(len(fronts), "shop fronts")
print(len(waters), "water areas")
print(len(streets), "street pieces", len(water), "water", len(green), "green", towers, "building names", len(signs) - towers, "place signs", len(labels), "labels")
if "-v" in sys.argv:
    for l in labels: print(l["s"], l["d"], l["h"], l["t"], l["v"])
