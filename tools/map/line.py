"""The centre line of the whole road, midway between the two carriageways of the map.

The arcs of stations 0..6180 and the frame at station 0 are the ones of core.json (the route as first built): they are kept as
they are, and new arcs are fitted to the map backwards from station 0 and onwards from station 6180.
"""
import json
import math

import numpy as np
from scipy.optimize import least_squares

from osm import ROOT, length, load, nearest, resample, stitch

STEP = 20
core = json.loads((ROOT / "tools/map/core.json").read_text(encoding="utf8"))


def _chains(kind, name):
    return stitch([w for w in load("roads") if w["tags"]["highway"] == kind and name in w["tags"].get("name", "")])


# Between Linh Nam and Thanh Tri bridge the map calls the same carriageways "Quốc lộ 1".
AS_HIGHWAY_1 = {1134824196, 1180372598, 1110285338}


def carriageways():
    """(with growing station, against it): each from the north end of Thang Long bridge to the far end of Thanh Tri bridge, in driving order."""
    main = [c for c in stitch([w for w in load("roads") if w["tags"]["highway"] == "motorway" and (w["id"] in AS_HIGHWAY_1 or any(
        n in w["tags"].get("name", "") for n in ("cao tốc Vành đai 3", "Cầu Lĩnh Nam", "Cầu Thanh Trì")))]) if length(c) > 20000]
    south, north = next(c for c in main if c[-1][0] > c[0][0]), next(c for c in main if c[-1][0] < c[0][0])
    thang = _chains("trunk", "Cầu Thăng Long")[0]                       # one two-way bridge, its southern fork taken on the southbound side
    # South of the bridge the northbound side has its own short fork; past it both directions share the one way.
    fork = next(c for c in _chains("trunk", "Cầu Thăng Long") if 100 < length(c) < 200)
    bridge = thang[: int(np.hypot(*(thang - fork[-1]).T).argmin()) + 1]
    return np.vstack([thang, south]), np.vstack([north, fork, bridge[::-1]])


def middle_line():
    on, back = carriageways()
    line = resample(on, STEP)
    gap = nearest(line, back)[:, 2]
    good = np.abs(gap) < 45
    gap = np.interp(np.arange(len(gap)), np.flatnonzero(good), gap[good])
    tangent = np.gradient(line, axis=0)
    tangent /= np.hypot(*tangent.T)[:, None]
    right = np.column_stack([-tangent[:, 1], tangent[:, 0]])
    gap = np.convolve(np.pad(gap, 5, "edge"), np.ones(11) / 11, "valid")
    return line + right * (gap / 2)[:, None]


def walk(x0, z0, h0, k):
    """Nodes of a chain of arcs of STEP metres with curvature k (1/m), as src/track/Route.ts draws them; also the mid headings and the end heading."""
    turn = k * STEP
    h = h0 - np.concatenate([[0], np.cumsum(turn)[:-1]]) - turn / 2
    chord = STEP * np.sinc(turn / 2 / math.pi)
    points = np.column_stack([x0 + np.concatenate([[0], np.cumsum(chord * np.sin(h))]), z0 + np.concatenate([[0], np.cumsum(chord * np.cos(h))])])
    return points, h, h0 - turn.sum()


def fit(x0, z0, h0, target, before):
    """Curvatures (1/m) of the arcs from a given frame along `target`, a polyline that starts near the frame. `before`: the two curvatures that lead into it."""
    t = resample(target, STEP)
    t = np.vstack([t, target[-1]]) if np.hypot(*(target[-1] - t[-1])) > STEP / 2 else t
    t[0] = x0, z0
    n = len(t) - 1
    tan = np.gradient(t, axis=0)
    tan /= np.hypot(*tan.T)[:, None]
    nor = np.column_stack([-tan[:, 1], tan[:, 0]])
    lead = np.array(before) * 1000
    second = np.zeros((n, n + 2))
    for i in range(n): second[i, i: i + 3] = 1, -2, 1

    def residual(v):
        d = walk(x0, z0, h0, v / 1000)[0] - t
        return np.concatenate([(d * nor).sum(1)[1:] / 0.6, (d * tan).sum(1)[1:] / 12, second @ np.concatenate([lead, v]) * 6])

    def jacobian(v):
        k = v / 1000
        _, h, _ = walk(x0, z0, h0, k)
        chord = STEP * np.sinc(k * STEP / 2 / math.pi)
        a, b = chord * np.cos(h), -chord * np.sin(h)                    # d(step of arc j) / d(heading of arc j)
        ca, cb = np.concatenate([[0], np.cumsum(a)]), np.concatenate([[0], np.cumsum(b)])
        i = np.arange(1, n + 1)[:, None]; m = np.arange(n)[None, :]
        later = i - 1 >= m
        dx = -STEP * np.where(later, ca[i] - ca[m + 1] + a[m] / 2, 0) / 1000
        dz = -STEP * np.where(later, cb[i] - cb[m + 1] + b[m] / 2, 0) / 1000
        across = (dx * nor[1:, :1] + dz * nor[1:, 1:]) / 0.6
        along = (dx * tan[1:, :1] + dz * tan[1:, 1:]) / 12
        return np.vstack([across, along, second[:, 2:] * 6])

    heading = np.unwrap(np.arctan2(*np.diff(t, axis=0).T))
    heading += 2 * math.pi * round((h0 - heading[0]) / (2 * math.pi))
    first = -np.diff(np.concatenate([[h0], heading])) / STEP * 1000
    best = least_squares(residual, first, jac=jacobian, x_scale=1.0, max_nfev=200)
    k = best.x / 1000
    k[np.abs(k) < 2e-6] = 0
    return np.round(k, 9)


def build():
    """start (frame at `from`), from, curvature of every arc, the raw middle line, and the fine points of the fitted line."""
    target = middle_line()
    old = np.array(core["curvature"])
    x0, z0, h0 = (core["start"][k] for k in ("x", "z", "heading"))
    points, _, end_heading = walk(x0, z0, h0, old)
    cut = [int(np.hypot(*(target - p).T).argmin()) for p in (points[0], points[-1])]
    # Backwards from station 0 the road turns the other way round.
    back = fit(x0, z0, h0 + math.pi, np.vstack([points[0], target[:cut[0] - 1][::-1]]), [-old[1], -old[0]])
    on = fit(*points[-1], end_heading, np.vstack([points[-1], target[cut[1] + 2:]]), [old[-2], old[-1]])
    behind, _, h_back = walk(x0, z0, h0 + math.pi, back)
    start = {"x": round(float(behind[-1][0]), 6), "z": round(float(behind[-1][1]), 6), "heading": round(float(h_back - math.pi), 10)}
    start_s = -len(back) * STEP
    curvature = np.concatenate([-back[::-1], old, on])
    nodes = walk(start["x"], start["z"], start["heading"], curvature)[0]
    return start, start_s, curvature, target, nodes
