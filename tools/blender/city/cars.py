"""City cars of the traffic: a saloon, an SUV and a 16-seat van. No maker's model: shapes and sizes of the class only.

  blender --background --factory-startup --python-exit-code 1 --python tools/blender/city/cars.py -- <out folder> [sedan|suv|van ...]
"""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Euler, Vector

import kit
from kit import Hull, blob, box, curve, lathe, mirrored, move, outline, prism, ribbon, rings, rounded, tube

out, *only = sys.argv[sys.argv.index("--") + 1:]

CARS = {
    "xe-sedan": dict(
        length=4.475, y=(-2.255, 2.22), half=0.88, plan=(5.4, 5.8), wheels=(1.38, -1.32), radius=0.32, tyre=0.205, arch=1.14, mirror=(0.80, 0.94, 1.08),
        sill=[(-2.26, 0.3), (-1.8, 0.21), (1.8, 0.19), (2.22, 0.21)],
        shoulder=[(-2.26, 1.03), (-1.9, 1.05), (-1.1, 1.0), (0, 0.965), (0.9, 0.945), (1.6, 0.89), (2.0, 0.82), (2.22, 0.745)],
        crown=[(-2.26, 0.03), (0, 0.03), (1.2, 0.055), (2.22, 0.03)],
        side=[(0, 0.085), (0.1, 0.035), (0.28, 0.014), (0.5, 0.011), (0.66, 0.0), (0.72, 0.005), (0.85, 0.013), (1, 0.05)],
        front=[(0, 0.13), (0.15, 0.03), (0.35, 0.0), (0.62, 0.012), (0.85, 0.045), (1, 0.12)], rear=[(0, 0.16), (0.2, 0.04), (0.42, 0.0), (0.52, 0.02), (0.6, 0.045), (0.9, 0.035), (1, 0.05)],
        cabin=dict(base=0.84, front=[(0, 1.22), (0.22, 1.02), (0.6, 0.655), (1, 0.27)], back=[(0, -1.95), (0.2, -1.82), (0.6, -1.4), (1, -0.92)], half=[(0, 0.845), (0.22, 0.815), (0.6, 0.735), (1, 0.625)], plan=(5.0, 4.6),
                   roof=[(-1.9, 1.30), (-1.2, 1.385), (-0.8, 1.44), (-0.25, 1.472), (0.15, 1.45), (0.5, 1.38)], edge=0.075),
        glass=[[(0.60, 0.995), (0.15, 1.315, 0.06), (0.02, 1.34), (0.02, 0.995)], [(-0.05, 0.995), (-0.05, 1.345), (-0.5, 1.335), (-0.83, 1.265, 0.08), (-0.98, 1.07, 0.05), (-0.95, 1.01)], [(-1.03, 1.06, 0.01), (-0.9, 1.24, 0.03), (-1.22, 1.095, 0.03)]],
        surround=[(0.68, 0.978, 0.02), (0.17, 1.335, 0.08), (0.02, 1.362), (-0.52, 1.357), (-0.86, 1.285, 0.1), (-1.33, 1.065, 0.05), (-1.27, 0.995, 0.03)],
        screen=dict(low=1.0, high=1.385, wide=(0.64, 0.475)), rearglass=dict(low=1.115, high=1.35, wide=(0.58, 0.47)),
        doors=[[(0.93, 0.955), (0.98, 0.78), (0.93, 0.42), (0.80, 0.285), (0.0, 0.28), (-0.015, 0.95)], [(-0.015, 0.28), (-0.72, 0.285), (-0.86, 0.45), (-1.02, 0.72), (-1.12, 0.97)]],
        handles=[(0.12, 0.845), (-0.87, 0.865)], hood=[(-0.72, 0.98), (-0.66, 1.75), (-0.5, 2.02), (0.5, 2.02), (0.66, 1.75), (0.72, 0.98)], boot=dict(line=[(-0.62, 1.2), (-0.62, 0.8), (-0.5, 0.64), (0.5, 0.64), (0.62, 0.8), (0.62, 1.2)], plate=0.76),
        lamps=[(0.46, 0.665), (0.5, 0.755), (0.9, 0.82), (0.9, 0.7), (0.62, 0.64)], lampend=[(9, 0.4), (9, 1.2), (1.72, 0.86), (1.98, 0.66)], drl=[(0.48, 0.722), (0.5, 0.75), (0.80, 0.798), (0.80, 0.778)], eye=(0.6, 0.698, 0.034),
        grille=[(-0.45, 0.745), (0.45, 0.745), (0.38, 0.625), (-0.38, 0.625)], bars=2, intake=[(-0.56, 0.47), (0.56, 0.47), (0.48, 0.29), (-0.48, 0.29)], fog=[(0.64, 0.46), (0.79, 0.5), (0.79, 0.37), (0.67, 0.33)], plate=0.545,
        tail=[(0.42, 0.955), (0.9, 0.985), (0.9, 0.83), (0.62, 0.8), (0.47, 0.86)], tailend=[(-9, 0.4), (-9, 1.3), (-1.82, 0.99), (-2.02, 0.8)], tailbar=[(0.47, 0.935), (0.79, 0.955), (0.79, 0.932), (0.5, 0.912)], reverse=[(0.5, 0.888), (0.61, 0.894), (0.62, 0.838), (0.53, 0.852)],
        valance=0.33, rim="ten", exhaust=(0.52, 0.27), rails=False, cladding=0.0),
    "xe-suv": dict(
        length=4.395, y=(-2.215, 2.18), half=0.925, plan=(5.8, 6.6), wheels=(1.36, -1.34), radius=0.36, tyre=0.235, arch=1.15, mirror=(0.80, 1.09, 1.13),
        sill=[(-2.22, 0.4), (-1.8, 0.29), (1.7, 0.27), (2.18, 0.33)],
        shoulder=[(-2.22, 1.1), (-1.6, 1.12), (0, 1.075), (0.9, 1.06), (1.5, 1.04), (1.95, 1.0), (2.18, 0.93)],
        crown=[(-2.22, 0.02), (0, 0.03), (1.2, 0.06), (2.18, 0.03)],
        side=[(0, 0.075), (0.1, 0.03), (0.28, 0.014), (0.5, 0.012), (0.7, 0.0), (0.76, 0.006), (0.88, 0.016), (1, 0.05)],
        front=[(0, 0.15), (0.15, 0.05), (0.33, 0.0), (0.7, 0.01), (0.88, 0.03), (1, 0.09)], rear=[(0, 0.16), (0.2, 0.03), (0.38, 0.0), (0.5, 0.03), (0.9, 0.04), (1, 0.06)],
        cabin=dict(base=0.95, front=[(0, 1.33), (0.18, 1.12), (0.6, 0.75), (1, 0.43)], back=[(0, -2.16), (0.18, -2.13), (0.6, -1.99), (1, -1.76)], half=[(0, 0.885), (0.18, 0.865), (0.6, 0.795), (1, 0.7)], plan=(5.4, 6.4),
                   roof=[(-2.1, 1.62), (-1.5, 1.695), (-0.8, 1.72), (-0.1, 1.722), (0.3, 1.695), (0.62, 1.62)], edge=0.08),
        glass=[[(0.71, 1.115), (0.3, 1.535, 0.06), (0.12, 1.575), (0.12, 1.115)], [(0.05, 1.115), (0.05, 1.58), (-0.82, 1.575), (-0.87, 1.125)], [(-0.95, 1.135), (-0.9, 1.57), (-1.38, 1.54, 0.08), (-1.62, 1.26, 0.06), (-1.56, 1.16)]],
        surround=[(0.79, 1.095, 0.02), (0.32, 1.56, 0.08), (0.1, 1.6), (-0.92, 1.597), (-1.42, 1.563, 0.1), (-1.7, 1.24, 0.08), (-1.61, 1.125)],
        screen=dict(low=1.14, high=1.605, wide=(0.69, 0.55)), rearglass=dict(low=1.18, high=1.54, wide=(0.68, 0.57)),
        doors=[[(1.0, 1.07), (1.03, 0.85), (0.96, 0.5), (0.84, 0.38), (0.07, 0.375), (0.06, 1.075)], [(0.07, 0.375), (-0.72, 0.38), (-0.84, 0.55), (-0.96, 0.78), (-1.0, 1.09)]],
        handles=[(0.2, 0.955), (-0.8, 0.97)], hood=[(-0.76, 1.06), (-0.72, 1.7), (-0.6, 1.97), (0.6, 1.97), (0.72, 1.7), (0.76, 1.06)], boot=dict(line=[(-0.76, 1.12), (-0.755, 1.0), (-0.72, 0.68), (0.72, 0.68), (0.755, 1.0), (0.76, 1.12)], plate=0.86),
        lamps=[(0.48, 0.835), (0.5, 0.925), (0.94, 0.985), (0.94, 0.87), (0.66, 0.815)], lampend=[(9, 0.4), (9, 1.4), (1.72, 1.02), (1.92, 0.82)], drl=[(0.5, 0.895), (0.51, 0.92), (0.84, 0.965), (0.84, 0.942)], eye=(0.61, 0.863, 0.036),
        grille=[(-0.45, 0.925), (0.45, 0.925), (0.4, 0.66), (0.3, 0.6), (-0.3, 0.6), (-0.4, 0.66)], bars=4, intake=[(-0.55, 0.53), (0.55, 0.53), (0.46, 0.42), (-0.46, 0.42)], fog=[(0.62, 0.66), (0.83, 0.71), (0.82, 0.54), (0.64, 0.5)], plate=0.565,
        tail=[(0.5, 1.04), (0.95, 1.065), (0.95, 0.88), (0.72, 0.86), (0.56, 0.92)], tailend=[(-9, 0.4), (-9, 1.4), (-1.8, 1.08), (-2.0, 0.86)], tailbar=[(0.54, 1.015), (0.83, 1.033), (0.83, 1.01), (0.57, 0.99)], reverse=[(0.6, 0.965), (0.74, 0.97), (0.75, 0.89), (0.64, 0.905)],
        valance=0.5, rim="six", exhaust=(0.55, 0.34), rails=True, cladding=0.055),
    "xe-16-cho": dict(
        length=5.635, y=(-2.795, 2.84), half=0.995, plan=(5.2, 6.4), wheels=(1.75, -1.6), radius=0.35, tyre=0.215, arch=1.14, mirror=(1.66, 1.3, 1.19),
        sill=[(-2.8, 0.42), (-2.3, 0.3), (2.3, 0.27), (2.84, 0.33)],
        shoulder=[(-2.8, 1.24), (0.9, 1.22), (1.6, 1.2), (2.15, 1.12), (2.55, 1.0), (2.84, 0.88)],
        crown=[(-2.8, 0.02), (0.9, 0.03), (1.9, 0.07), (2.84, 0.03)],
        side=[(0, 0.06), (0.1, 0.02), (0.3, 0.006), (0.42, 0.0), (0.45, 0.012), (0.5, 0.012), (0.53, 0.002), (0.85, 0.004), (1, 0.02)],
        front=[(0, 0.16), (0.15, 0.05), (0.33, 0.0), (0.6, 0.02), (1, 0.14)], rear=[(0, 0.1), (0.18, 0.0), (0.3, 0.0), (0.36, 0.03), (1, 0.035)],
        cabin=dict(base=1.08, front=[(0, 2.33), (0.12, 2.18), (0.55, 1.72), (1, 1.27)], back=[(0, -2.735), (0.12, -2.73), (0.6, -2.71), (1, -2.66)], half=[(0, 0.955), (0.12, 0.952), (0.55, 0.92), (0.85, 0.865), (1, 0.825)], plan=(5.0, 6.4),
                   roof=[(-2.8, 2.27), (-2.4, 2.31), (-1, 2.332), (0.6, 2.33), (1.2, 2.285), (1.5, 2.2)], edge=0.1),
        glass=[[(1.8, 1.3), (1.44, 1.72, 0.05), (1.24, 1.89, 0.05), (1.02, 1.92), (1.02, 1.3)], [(0.93, 1.33), (0.93, 1.92), (-0.16, 1.92), (-0.16, 1.33)], [(-0.25, 1.33), (-0.25, 1.92), (-1.34, 1.92), (-1.34, 1.33)], [(-1.43, 1.33), (-1.43, 1.92), (-2.5, 1.92), (-2.5, 1.33)]],
        surround=[(1.9, 1.27, 0.02), (1.47, 1.76, 0.08), (1.26, 1.935, 0.05), (-2.56, 1.955, 0.06), (-2.56, 1.295, 0.06)],
        screen=dict(low=1.34, high=2.05, wide=(0.76, 0.6)), rearglass=dict(low=1.36, high=1.93, wide=(0.7, 0.68)),
        doors=[[(1.3, 0.62), (1.24, 0.4), (0.96, 0.395), (0.965, 1.97)], [(0.965, 0.395), (-0.2, 0.395), (-0.205, 1.97)]],
        handles=[(1.1, 1.08), (0.8, 1.08)], hood=[(-0.72, 2.12), (-0.7, 2.4), (-0.6, 2.62), (0.6, 2.62), (0.7, 2.4), (0.72, 2.12)], boot=dict(line=[(0, 2.12), (0, 0.55)], plate=0.95, line2=[(-0.8, 2.0), (-0.8, 0.55), (0.8, 0.55), (0.8, 2.0)]),
        lamps=[(0.54, 0.84), (0.6, 0.95), (0.98, 1.08), (0.98, 0.88), (0.72, 0.79)], lampend=[(9, 0.4), (9, 1.6), (2.28, 1.12), (2.5, 0.84)], drl=[(0.57, 0.845), (0.72, 0.81), (0.89, 0.858), (0.89, 0.884), (0.72, 0.836)], eye=(0.74, 0.905, 0.042),
        grille=[(-0.5, 0.955), (0.5, 0.955), (0.45, 0.76), (-0.45, 0.76)], bars=3, intake=[(-0.62, 0.55), (0.62, 0.55), (0.56, 0.42), (-0.56, 0.42)], fog=[(0.7, 0.6), (0.87, 0.62), (0.86, 0.5), (0.72, 0.48)], plate=0.655,
        tail=[(0.845, 1.3), (0.97, 1.3), (0.97, 0.86), (0.845, 0.86)], tailend=[(-9, 0), (-9, 3), (-2.45, 3), (-2.45, 0)], tailbar=[(0.855, 1.2), (0.9, 1.2), (0.9, 1.06), (0.855, 1.06)], reverse=[(0.855, 0.96), (0.9, 0.96), (0.9, 0.88), (0.855, 0.88)],
        valance=0.42, rim="steel", exhaust=None, rails=False, cladding=0.0, sidestep=True),
}


def lower(c):
    """Body up to the bonnet, the belt line and the boot."""
    y0, y1 = c["y"]
    middle, half = (y0 + y1) / 2, (y1 - y0) / 2
    sill, shoulder, crown, side, front, rear = (curve(c[k]) for k in ("sill", "shoulder", "crown", "side", "front", "rear"))
    places = outline(92, *c["plan"])
    heights = [0, 0.05, 0.1, 0.18, 0.28, 0.4, 0.5, 0.6, 0.66, 0.7, 0.78, 0.88, 0.95, 1]
    inward = [0.012, 0.03, 0.06, 0.12, 0.22, 0.36, 0.55, 0.78]

    def flare(y):
        return sum(0.014 * math.exp(-((y - w) / 0.42) ** 4) for w in c["wheels"])

    def solid(inset, mat):
        loops = []
        for h in heights:
            loop = []
            for X, Y, nx, ny in places:
                y = middle + Y * half - ny * (front if ny > 0 else rear)(h)
                x = X * (c["half"] - 0.014 + flare(y)) - nx * side(h)
                low, high = sill(y), shoulder(y) - 0.03
                loop.append((x, y, low + (high - low) * h))
            loops.append(loop)
        edge = loops[-1]
        for q in inward:
            loop = []
            for x, y, _ in edge:
                px, py = x * (1 - q), middle + (y - middle) * (1 - q * 0.86)
                round_off = 0.03 * max(0, 1 - q / 0.06) ** 2
                loop.append((px, py, shoulder(py) + crown(py) * (1 - (px / c["half"]) ** 2) - round_off))
            loops.append(loop)
        return rings("lower", loops, mat, inset)
    return solid


def cabin(c):
    """Pillars, windows and roof, on the lower body."""
    g = c["cabin"]
    front, back, half, roof = (curve(g[k]) for k in ("front", "back", "half", "roof"))
    places, heights = outline(76, *g["plan"]), [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.93, 1]
    r = g["edge"]

    def solid(inset, mat):
        loops = []
        for h in heights:
            f, b, w = front(h), back(h), half(h)
            # The edge of the roof is round along the sides and nearly flush over the screens.
            loops.append([(X * w, y := (f + b) / 2 + Y * (f - b) / 2, g["base"] + (roof(y) - (r * nx * nx + 0.022 * ny * ny) - g["base"]) * h) for X, Y, nx, ny in places])
        edge, m = loops[-1], (front(1) + back(1)) / 2
        for k, q in enumerate([0.03, 0.075, 0.13, 0.2, 0.32, 0.5, 0.72]):
            rise = [0.42, 0.68, 0.83, 0.915, 0.965, 0.99, 1][k]
            loop = []
            for x, y, z in edge:
                px, py = x * (1 - q), m + (y - m) * (1 - q)
                loop.append((px, py, z + (roof(py) - z) * rise))
            loops.append(loop)
        return rings("cabin", loops, mat, inset)
    return solid


def both(make):
    """The cutter of one side, and of the other."""
    o = make()
    return [o, mirrored(o)]


def wheel(c, name, at):
    """Tyre with shoulders and grooves, a dished rim with its spokes, brake disc, nuts. Turns about x; outside at +x."""
    r, w = c["radius"], c["tyre"]
    rim, half = r * (0.7 if c["rim"] != "steel" else 0.63), w / 2
    parts = [lathe([(-half * 0.8, rim), (-half, rim + (r - rim) * 0.45), (-half * 0.94, r * 0.955), (-half * 0.72, r * 0.995), (-half * 0.3, r), (-half * 0.27, r * 0.978), (-half * 0.17, r * 0.978), (-half * 0.14, r), (half * 0.14, r), (half * 0.17, r * 0.978), (half * 0.27, r * 0.978), (half * 0.3, r),
                    (half * 0.72, r * 0.995), (half * 0.94, r * 0.955), (half, rim + (r - rim) * 0.45), (half * 0.86, rim * 1.01)], "tyre_rubber", 30)]
    metal = "alloy_metal"
    parts.append(lathe([(half * 0.84, rim * 1.015), (half * 0.95, rim * 1.0), (half * 0.9, rim * 0.95), (half * 0.35, rim * 0.9), (-half * 0.8, rim * 0.93)], metal, 30))
    parts.append(lathe([(-half * 0.2, 0.001), (-half * 0.2, rim * 0.9)], "cavity", 20))
    if c["rim"] == "steel":
        parts.append(lathe([(half * 0.42, rim * 0.93), (half * 0.62, rim * 0.72), (half * 0.6, rim * 0.5), (half * 0.88, rim * 0.34), (half * 0.95, rim * 0.18), (half * 0.95, 0.001)], metal, 24))
        for k in range(8):
            a = k / 8 * 2 * math.pi
            parts.append(move(box((0.012, rim * 0.2, rim * 0.13), (half * 0.57, 0, rim * 0.72), "cavity", 0.004, steps=1), turn=Euler((a, 0, 0))))
    else:
        n = 10 if c["rim"] == "ten" else 6
        wide = 0.105 if n == 10 else 0.2
        for k in range(n):
            a = k / n * 2 * math.pi
            # A spoke bows outward and widens to the rim.
            lines = [(0.16, 0.62, wide * 0.72), (0.55, 0.78, wide * 0.8), (0.96, 0.7, wide * 1.15)]
            verts = [(half * (d - drop), s * rim * b, rim * q) for q, d, b in lines for s, drop in ((-1, 0.1), (-0.62, 0), (0.62, 0), (1, 0.1), (0.8, 0.34), (-0.8, 0.34))]
            faces = [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(2) for j in range(6)]
            spoke = kit.by_angle(kit.mesh_object("spoke", verts, faces, metal), 40)
            parts.append(move(spoke, turn=Euler((a, 0, 0))))
        parts.append(lathe([(half * 0.3, rim * 0.26), (half * 0.62, rim * 0.25), (half * 0.68, rim * 0.2), (half * 0.6, rim * 0.15), (half * 0.74, rim * 0.12), (half * 0.76, 0.001)], metal, 18))
        parts.append(lathe([(half * 0.05, rim * 0.25), (half * 0.1, rim * 0.7), (half * 0.0, rim * 0.72)], "dark_metal", 24))
    if at[0] < 0:
        for p in parts:
            p.data.transform(__import__("mathutils").Matrix.Diagonal((-1, 1, 1, 1)))
            p.data.flip_normals()
    o = kit.join(name, parts)
    o.location = at
    return o


def build(name, c):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    y0, y1 = c["y"]
    nose, stern = y1 + 0.3, y0 - 0.3
    hull = Hull([lower(c), cabin(c)])
    r = c["radius"]

    # Wheel houses, right through to the frame.
    for yw in c["wheels"]:
        for side in (1, -1):
            a = c["arch"] * r
            pts = [(yw + a * math.cos(k / 26 * 2 * math.pi), r + a * math.sin(k / 26 * 2 * math.pi)) for k in range(26)]
            hull.dig(prism(pts, "x", *sorted((side * (c["half"] - 0.34), side * 1.3)), "cavity"))
    side = (0.3, 1.4)
    # Windows: a black surround sunk a little, and the panes a little deeper.
    hull.cut(both(lambda: prism(rounded(c["surround"], 0.03), "x", *side)), 0.005, "gloss_black")
    for pane in c["glass"]:
        hull.cut(both(lambda: prism(rounded(pane, 0.02), "x", *side)), 0.011, "glass")
    middle = sum(c["cabin"]["front"][-1][1:] + c["cabin"]["back"][-1][1:]) / 2
    for spec, ends in ((c["screen"], (middle, nose)), (c["rearglass"], (stern, middle))):
        w0, w1 = spec["wide"]
        frame = [(-w0 - 0.03, spec["low"] - 0.018), (w0 + 0.03, spec["low"] - 0.018), (w1 + 0.03, spec["high"] + 0.015), (-w1 - 0.03, spec["high"] + 0.015)]
        hull.cut([prism(rounded(frame, 0.05), "y", *ends)], 0.004, "gloss_black")
        hull.cut([prism(rounded([(-w0, spec["low"]), (w0, spec["low"]), (w1, spec["high"]), (-w1, spec["high"])], 0.05), "y", *ends)], 0.007, "glass")
    # Lamps and openings of the face.
    front, back = (y1 - 1.0, nose), (stern, y0 + 0.75)

    def lens(shape, ends, limit):
        """Lamp drawn from ahead or behind; it reaches round the corner as far as `limit`, drawn from the side."""
        return both(lambda: kit.boolean(prism(rounded(shape, 0.025), "y", *ends, "gloss_black"), prism(limit, "x", -2, 2, "gloss_black"), "INTERSECT"))
    hull.cut(lens(c["lamps"], front, c["lampend"]), 0.014, "lamp_bowl")
    hull.cut([prism(rounded(c["grille"], 0.03), "y", *front, "gloss_black")], 0.05, "cavity", (0, -1, 0))
    hull.cut([prism(rounded(c["intake"], 0.03), "y", *front, "trim_black")], 0.06, "cavity", (0, -1, 0))
    hull.cut(both(lambda: prism(rounded(c["fog"], 0.02), "y", *front, "trim_black")), 0.022, "trim_black", (0, -1, 0))
    hull.cut(lens(c["tail"], back, c["tailend"]), 0.006, "taillight")
    hull.cut([prism(rounded([(-0.3, c["boot"]["plate"] - 0.085), (0.3, c["boot"]["plate"] - 0.085), (0.27, c["boot"]["plate"] + 0.085), (-0.27, c["boot"]["plate"] + 0.085)], 0.02), "y", *back, "car_paint")], 0.02, "car_paint", (0, 1, 0))
    # Shut lines.
    gap = 0.009
    lines = [ribbon(rounded_line(d, 0.05), gap, "x", *side) for d in c["doors"]]
    lines += [mirrored(o) for o in lines]
    lines.append(ribbon(rounded_line(c["hood"], 0.08), gap, "z", 0.5, 1.5))
    lines += [ribbon(rounded_line(c["boot"][k], 0.05), gap, "y", *back) for k in ("line", "line2") if k in c["boot"]]
    hull.cut(lines, 0.01, "cavity")
    dress(hull, c)
    hull.lighten()
    hull.smooth()

    print("PARTS skin", kit.triangles(hull.body))
    parts = [hull.body] + details(c)
    body = kit.join("Body", parts)
    half = c["half"] - c["tyre"] / 2 + 0.002
    wheels = [wheel(c, f"Wheel_{'F' if y > 0 else 'R'}{'L' if x > 0 else 'R'}", (x, y, r)) for y in c["wheels"] for x in (half, -half)]
    print("PARTS hull", kit.triangles(body) , [round(kit.triangles(w)) for w in wheels])
    kit.export(f"{out}/{name}.glb", [body, *wheels], c["length"])


def rounded_line(points, radius):
    """Round the inner corners of an open line."""
    if len(points) < 3:
        return points
    inner = rounded(points, radius)
    # `rounded` closes the shape: its first and last corners are put back as they are.
    n = 4
    return [tuple(points[0])] + inner[n:-n] + [tuple(points[-1])]


def dress(hull, c):
    """Black plastic below: valances front and rear, sills and wheel arches of the SUV."""
    import bmesh
    mesh = hull.body.data
    names = [m.name for m in mesh.materials]
    if "trim_black" not in names:
        mesh.materials.append(kit.material("trim_black"))
        names.append("trim_black")
    paint, black = names.index("car_paint"), names.index("trim_black")
    y0, y1 = c["y"]
    bm = bmesh.new()
    bm.from_mesh(mesh)
    level = curve(c["sill"])
    low = min(level(y) for y in (y0, 0, y1))

    def slice_at(z, keep):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), dist=1e-5)
        for f in bm.faces:
            m = f.calc_center_median()
            if f.material_index == paint and m.z < z and keep(m, f):
                f.material_index = black
    slice_at(low + (0.14 if c["cladding"] else 0.035), lambda m, f: True)
    slice_at(c["valance"], lambda m, f: m.y < y0 + 0.55 and abs(m.x) < c["half"] * 0.93)
    if c["cladding"]:
        r = c["radius"]
        for yw in c["wheels"]:
            wide = c["arch"] * r + c["cladding"]
            for k in range(14):
                a = k / 14 * math.pi
                n = Vector((0, math.cos(a), math.sin(a)))
                near = [f for f in bm.faces if f.material_index == paint and abs(f.calc_center_median().y - yw) < wide * 1.6 and abs(f.calc_center_median().x) > 0.6]
                bmesh.ops.bisect_plane(bm, geom=near + list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts}), plane_co=Vector((0, yw, r)) + n * wide, plane_no=n, dist=1e-5)
            for f in bm.faces:
                m = f.calc_center_median()
                if f.material_index == paint and abs(m.x) > 0.6 and math.hypot(m.y - yw, m.z - r) < wide:
                    f.material_index = black
    bm.to_mesh(mesh)
    bm.free()


def details(c):
    parts = []
    two = lambda o: parts.extend([o, mirrored(o)])
    y0, y1 = c["y"]
    skin = Skin(c)
    # Lights: the running light and the main lens lie in the bowl; bright strips in the red.
    two(skin.sheet(c["drl"], 1, 0.004, "headlight"))
    ex, ez, er = c["eye"]
    for x in (ex, ex + er * 2.9):
        at = skin.front(x, ez + (x - ex) * 0.28)
        two(move(lathe([(-0.012, er * 1.15), (0.006, er * 1.15), (0.006, er * 0.95), (0.0, er * 0.9), (0.012, er * 0.5), (0.015, 0.001)], "headlight", 16), Vector(at) - Vector((0, 0.012, 0)), Euler((0, 0, math.pi / 2))))
    two(skin.sheet(c["tailbar"], -1, 0.001, "taillight"))
    two(skin.sheet(c["reverse"], -1, 0.002, "plate"))
    # Slats of the grille, plates, badges without a name.
    g = c["grille"]
    top, low = max(p[1] for p in g), min(p[1] for p in g)
    for k in range(c["bars"]):
        z = low + (top - low) * (k + 0.5) / c["bars"]
        w = min(abs(p[0]) for p in g) + 0.02 if k == 0 else max(abs(p[0]) for p in g) - 0.03
        parts.append(skin.bar(w, z, 0.018, 0.01, "chrome" if k == c["bars"] - 1 else "dark_metal"))
    parts.append(skin.bar(max(abs(p[0]) for p in c["intake"]) - 0.08, sum(p[1] for p in c["intake"]) / 4, 0.02, 0.02, "trim_black"))
    fx, fz = [sum(p[k] for p in c["fog"]) / len(c["fog"]) for k in (0, 1)]
    two(move(lathe([(-0.02, 0.04), (0.01, 0.04), (0.01, 0.033), (0.004, 0.03), (0.008, 0.001)], "lamp_bowl", 14), Vector(skin.front(fx, fz)) - Vector((0, 0.022, 0)), Euler((0, 0, math.pi / 2))))
    fy, by = skin.front(0, c["plate"])[1], skin.back(0, c["boot"]["plate"])[1]
    parts.append(box((0.47, 0.012, 0.11), (0, fy + 0.012, c["plate"]), "plate", 0.003, steps=1))
    parts.append(box((0.49, 0.014, 0.13), (0, fy + 0.006, c["plate"]), "trim_black", 0.004, steps=1))
    parts.append(box((0.33, 0.012, 0.165) if c["rails"] else (0.47, 0.012, 0.11), (0, by + 0.012, c["boot"]["plate"]), "plate", 0.003, steps=1))
    parts.append(tube([(-0.2, by - 0.004, c["boot"]["plate"] + 0.1), (0.2, by - 0.004, c["boot"]["plate"] + 0.1)], 0.011, "chrome", 6))
    # Door handles.
    for y, z in c["handles"]:
        x = skin.side(y, z)
        two(box((0.03, 0.2, 0.026), (x + 0.012, y, z), "car_paint", 0.01, steps=2))
        two(box((0.006, 0.13, 0.05), (x + 0.001, y + 0.01, z - 0.004), "cavity", 0.002, steps=1))
    # Mirrors on a foot.
    my, mz, reach = c["mirror"]
    x = skin.side(my, mz)
    tall = 0.2 if "sidestep" in c else 0.125
    two(tube([(x - 0.03, my + 0.01, mz - 0.02), (reach - 0.12, my + 0.02, mz - tall * 0.18)], [0.045, 0.026], "trim_black", 8))
    shell = box((0.27, 0.15, tall), (reach - 0.135, my + 0.03, mz + tall * 0.2), "car_paint", min(0.052, tall * 0.4), steps=3)
    for v in shell.data.vertices:
        # Thinner and lower to the outside, round ahead.
        out = (v.co.x - reach + 0.27) / 0.27
        v.co.y -= 0.03 * max(0, out) ** 2 if v.co.y > my + 0.03 else 0
        v.co.z -= 0.014 * out if v.co.z > mz + tall * 0.2 else 0
    kit.boolean(shell, prism([(-9, -9), (9, -9), (9, 9), (-9, 9)], "y", my - 1, my - 0.03, "trim_black"))
    kit.by_angle(shell, 45)
    two(shell)
    two(box((0.2, 0.006, tall * 0.76), (reach - 0.125, my - 0.032, mz + tall * 0.19), "chrome", 0.002, steps=1))
    # Wipers, aerial, exhaust, roof rails, side step.
    s = c["screen"]
    for x0, x1 in ((0.52, 0.04), (0.02, -0.46)):
        a, b = skin.front(x0, s["low"] - 0.012, True), skin.front(x1, s["low"] + 0.045, True)
        m = skin.front((x0 + x1) / 2, s["low"] + 0.016, True)
        up = Vector((0, 0.012, 0.012))
        parts.append(tube([Vector(a) + up, Vector(m) + up, Vector(b) + up], 0.006, "trim_black", 5))
    ry = c["cabin"]["back"][-1][1] + 0.12
    top = curve(c["cabin"]["roof"])
    if not c.get("sidestep"):
        fin = kit.mesh_object("fin", [(-0.022, ry + 0.11, top(ry + 0.11) - 0.01), (0.022, ry + 0.11, top(ry + 0.11) - 0.01), (0.03, ry - 0.05, top(ry - 0.05) - 0.01), (-0.03, ry - 0.05, top(ry - 0.05) - 0.01), (0, ry - 0.045, top(ry) + 0.048), (0, ry - 0.005, top(ry) + 0.036)],
                              [(0, 1, 5), (1, 2, 4, 5), (2, 3, 4), (3, 0, 5, 4), (0, 3, 2, 1)], "car_paint")
        # Kept under the height of the class.
        fin.data.transform(__import__("mathutils").Matrix.Translation((0, 0, -0.03)))
        parts.append(kit.by_angle(fin, 40))
    if c["exhaust"]:
        ex, ez = c["exhaust"]
        two(tube([(ex, y0 + 0.4, ez), (ex, y0 + 0.13, ez)], 0.036, "chrome", 12, cap=False))
        two(tube([(ex, y0 + 0.4, ez), (ex, y0 + 0.15, ez)], 0.031, "cavity", 10))
    if c["rails"]:
        w = curve(c["cabin"]["half"])(1) * 0.93
        two(tube([(w, y, top(y) + dz) for y, dz in ((0.12, -0.05), (0.05, -0.008), (-0.7, -0.004), (-1.45, -0.01), (-1.55, -0.05))], 0.014, "dark_metal", 6))
        spoiler = c["cabin"]["back"][-1][1]
        parts.append(box((1.12, 0.22, 0.03), (0, spoiler + 0.0, top(spoiler) - 0.028), "car_paint", 0.012, Euler((0.16, 0, 0))))
        parts.append(box((0.3, 0.01, 0.014), (0, spoiler - 0.112, top(spoiler) - 0.046), "taillight"))
    else:
        yb = c["cabin"]["back"][-1][1]
        parts.append(box((0.24, 0.012, 0.014), (0, *([skin.back(0, c["rearglass"]["high"] + 0.02)[1] - 0.002, c["rearglass"]["high"] + 0.012])), "taillight"))
    if c.get("sidestep"):
        # Rail of the sliding door, gutters, and bumpers of bare plastic.
        x = skin.side(-1.2, 1.16)
        two(box((0.012, 2.1, 0.022), (x, -1.32, 1.165), "trim_black", 0.004, steps=1))
    # What shows under the car: a plain floor and the axles.
    parts.append(box((c["half"] * 1.35, (y1 - y0) * 0.86, 0.05), (0, (y0 + y1) / 2, max(p[1] for p in c["sill"][1:3]) + 0.03), "cavity"))
    for y in c["wheels"]:
        parts.append(tube([(-c["half"] + 0.2, y, c["radius"]), (c["half"] - 0.2, y, c["radius"])], 0.035, "dark_metal", 6))
    return parts


class Skin:
    """Finds the surface of the uncut body, to lay things on it."""

    def __init__(self, c):
        from mathutils.bvhtree import BVHTree
        self.trees = []
        for s in (lower(c), cabin(c)):
            o = s(0, "car_paint")
            self.trees.append(BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]))
            kit.drop(o)
        self.c = c

    def ray(self, a, d):
        hits = [h for t in self.trees if (h := t.ray_cast(Vector(a), Vector(d)))[0] is not None]
        if not hits:
            raise SystemExit(f"no body at {a}")
        return min(hits, key=lambda h: h[3])[0]

    def front(self, x, z, screen=False):
        return self.ray((x, 9, z), (0, -1, 0))

    def back(self, x, z):
        return self.ray((x, -9, z), (0, 1, 0))

    def side(self, y, z):
        return self.ray((9, y, z), (-1, 0, 0)).x

    def sheet(self, polygon, way, sink, mat):
        """Thin plate that follows the skin, `sink` metres inside it."""
        import bmesh
        pts = rounded(polygon, 0.008, 2)
        xs = [p[0] for p in pts]
        o = prism(pts, "y", 0, 1, mat)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(abs(v.co.y) > 0.5 for v in f.verts)], context="FACES")
        for k in range(1, 9):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(min(xs) + (max(xs) - min(xs)) * k / 9, 0, 0), plane_no=(1, 0, 0), dist=1e-5)
        limit = self.c["half"] - 0.012
        for v in bm.verts:
            x = min(v.co.x, limit)
            while True:
                try:
                    hit = self.front(x, v.co.z) if way > 0 else self.back(x, v.co.z)
                    break
                except SystemExit:
                    x -= 0.004
            v.co = hit
            v.co.y -= way * sink
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        want = Vector((0, way, 0))
        for f in bm.faces:
            f.normal_update()
            if f.normal.dot(want) < 0:
                f.normal_flip()
        bm.to_mesh(o.data)
        bm.free()
        return kit.by_angle(o, 60)

    def bar(self, half, z, thick, sink, mat):
        """Bar across the nose that follows its bow."""
        pts = []
        for k in range(9):
            x = -half + 2 * half * k / 8
            p = self.front(x, z)
            pts.append((x, p.y - sink, z))
        return tube(pts, thick / 2, mat, 6)


for name, spec in CARS.items():
    if not only or name in only:
        build(name, spec)
