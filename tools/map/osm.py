"""Reading the saved OpenStreetMap extracts and turning degrees into local metres."""
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
# Origin near the Keangnam towers. x is east, z is south, in metres (transverse scale at this latitude; under 1 m of error over 6 km).
LAT0, LON0 = 21.0169, 105.7838
_r = math.radians(LAT0)
M_LAT = 111132.92 - 559.82 * math.cos(2 * _r) + 1.175 * math.cos(4 * _r)
M_LON = 111412.84 * math.cos(_r) - 93.5 * math.cos(3 * _r)


def load(name):
    return json.loads((ROOT / "data/osm" / f"{name}.json").read_text(encoding="utf8"))["elements"]


def xz(points):
    return np.array([((p["lon"] - LON0) * M_LON, -(p["lat"] - LAT0) * M_LAT) for p in points])


def stitch(ways):
    """Join one-way ways that share end nodes into chains, longest first."""
    ways = [xz(w["geometry"]) for w in ways]
    chains = []
    while ways:
        line = ways.pop()
        grown = True
        while grown:
            grown = False
            for i, w in enumerate(ways):
                if np.hypot(*(w[0] - line[-1])) < 0.05:
                    line = np.vstack([line, w[1:]]); ways.pop(i); grown = True; break
                if np.hypot(*(w[-1] - line[0])) < 0.05:
                    line = np.vstack([w[:-1], line]); ways.pop(i); grown = True; break
        chains.append(line)
    return sorted(chains, key=length, reverse=True)


def length(line):
    return float(np.hypot(*np.diff(line, axis=0).T).sum())


def resample(line, step):
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])
    t = np.arange(0, s[-1], step)
    return np.column_stack([np.interp(t, s, line[:, 0]), np.interp(t, s, line[:, 1])])


def nearest(points, line):
    """For each point: distance to the polyline, station on it, signed offset (positive right)."""
    a, b = line[:-1], line[1:]
    d = b - a
    size = np.hypot(d[:, 0], d[:, 1])
    start = np.concatenate([[0], np.cumsum(size)])[:-1]
    out = np.empty((len(points), 3))
    for i, p in enumerate(points):
        t = np.clip(((p - a) * d).sum(1) / np.maximum(size ** 2, 1e-9), 0, 1)
        v = p - (a + d * t[:, None])
        dist = np.hypot(v[:, 0], v[:, 1])
        k = int(dist.argmin())
        # Right of travel with x east, z south is (-dz, dx).
        side = (-d[k, 1] * v[k, 0] + d[k, 0] * v[k, 1]) / max(size[k], 1e-9)
        out[i] = dist[k], start[k] + t[k] * size[k], math.copysign(dist[k], side)
    return out
