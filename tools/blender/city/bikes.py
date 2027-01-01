"""Scooters of the traffic: a step-through automatic with one rider, with two, and one parked on its stand.

  blender --background --factory-startup --python-exit-code 1 --python tools/blender/city/bikes.py -- <out folder> [names]
Shape of the class (about 1.85 m long, 14 inch wheels), no maker's model. Nose at +y while drawing; see kit.py.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

import kit
from kit import blob, box, by_angle, curve, lathe, mesh_object, mirrored, move, outline, tube

out, *only = sys.argv[sys.argv.index("--") + 1:]
FRONT, REAR, R = 0.655, -0.615, 0.275


def loft(sections, mat, sides=16, angle=60):
    """Smooth skin through sections (centre y, centre z, half width, half height, lean, squareness). `lean` turns the section about x."""
    loops = []
    for y, z, w, h, lean, n in sections:
        loop = []
        for k in range(sides):
            a = (k + 0.5) / sides * 2 * math.pi
            c, s = math.cos(a), math.sin(a)
            u, v = math.copysign(abs(c) ** (2 / n), c) * w, math.copysign(abs(s) ** (2 / n), s) * h
            loop.append((u, y - v * math.sin(lean), z + v * math.cos(lean)))
        loops.append(loop)
    return by_angle(kit.rings("loft", loops, mat), angle)


def wheel(name, y):
    w, rim = 0.045, R * 0.72
    parts = [lathe([(-w * 0.6, rim), (-w, rim + 0.02), (-w * 0.92, R * 0.93), (-w * 0.5, R * 0.99), (0, R), (w * 0.5, R * 0.99), (w * 0.92, R * 0.93), (w, rim + 0.02), (w * 0.6, rim)], "tyre_rubber", 26),
             lathe([(-w * 0.62, rim * 1.02), (-w * 0.7, rim * 0.93), (0, rim * 0.88), (w * 0.7, rim * 0.93), (w * 0.62, rim * 1.02)], "alloy_metal", 26),
             lathe([(-0.055, 0.001), (-0.055, 0.03), (-0.02, 0.045), (0.02, 0.045), (0.055, 0.03), (0.055, 0.001)], "dark_metal", 12)]
    for k in range(5):
        a = k / 5 * 2 * math.pi
        spoke = by_angle(mesh_object("spoke", [(x * t, d, q) for q, t, b in ((0.035, 0.018, 0.026), (rim * 0.94, 0.02, 0.019)) for x, d in ((-1, -b), (1, -b), (1, b), (-1, b))],
                                     [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (0, 3, 2, 1), (4, 5, 6, 7)], "alloy_metal"), 30)
        parts.append(move(spoke, turn=Euler((a, 0, 0))))
    if y > 0:
        parts.append(move(lathe([(0.0, 0.055), (0.003, 0.055), (0.003, 0.1), (0.0, 0.1)], "chrome", 18, closed=True), (0.05, 0, 0)))
    o = kit.join(name, parts)
    o.location = (0, y, R)
    return o


def scooter(lit):
    """Everything but the wheels."""
    p = []
    two = lambda o: p.extend([o, mirrored(o)])
    # Tail: seat box between the legs, widening over the wheel and rising to the lamp.
    p.append(loft([(0.015, 0.5, 0.1, 0.2, 0.12, 3), (-0.1, 0.53, 0.14, 0.205, 0.08, 3), (-0.28, 0.59, 0.158, 0.165, 0.0, 2.8), (-0.5, 0.645, 0.16, 0.135, -0.1, 2.6), (-0.7, 0.69, 0.13, 0.105, -0.18, 2.5), (-0.86, 0.715, 0.075, 0.055, -0.25, 2.4)], "car_paint"))
    # Seat, long enough for two, with a step.
    p.append(loft([(0.05, 0.685, 0.085, 0.02, 0.35, 2.6), (0.0, 0.725, 0.12, 0.04, 0.2, 2.6), (-0.15, 0.755, 0.145, 0.045, 0, 2.7), (-0.33, 0.765, 0.15, 0.045, -0.02, 2.7), (-0.41, 0.795, 0.14, 0.05, -0.1, 2.7), (-0.62, 0.81, 0.125, 0.045, -0.03, 2.7), (-0.76, 0.81, 0.085, 0.022, 0.1, 2.5)], "seat_black", 14))
    # Leg shield: a bowed plate from the floor to the bars, and the dark inside of it.
    def shield(depth, narrow, mat):
        rows = [(0.29, 0.28, 0.11), (0.36, 0.36, 0.165), (0.43, 0.5, 0.2), (0.44, 0.66, 0.215), (0.415, 0.8, 0.19), (0.385, 0.92, 0.12), (0.365, 0.985, 0.075)]
        n, front, back = 8, [], []
        for y, z, w in rows:
            for k in range(n + 1):
                t = -1 + 2 * k / n
                front.append((t * w * narrow, y + 0.075 * (1 - t * t) + 0.012 - depth, z))
                back.append((t * w * narrow * 0.94, y + 0.05 * (1 - t * t) - 0.02 - depth, z))
        m, v, f = len(rows), front + back, []
        o = len(front)
        for i in range(m - 1):
            for k in range(n):
                a, b = i * (n + 1) + k, (i + 1) * (n + 1) + k
                f += [(a, a + 1, b + 1, b), (o + a, o + b, o + b + 1, o + a + 1)]
            for k in (0, n):
                a, b = i * (n + 1) + k, (i + 1) * (n + 1) + k
                f.append((a, b, o + b, o + a))
        for i in (0, m - 1):
            for k in range(n):
                a = i * (n + 1) + k
                f.append((a, a + 1, o + a + 1, o + a))
        return by_angle(mesh_object("shield", v, f, mat), 50)
    p.append(shield(0, 1, "car_paint"))
    p.append(shield(0.032, 0.9, "trim_black"))
    # Centre of the shield: a dark nose panel with the indicators beside it.
    p.append(box((0.12, 0.05, 0.24), (0, 0.487, 0.62), "gloss_black", 0.022, Euler((0.05, 0, 0))))
    two(move(blob((0.1, 0.035, 0.035), (0, 0, 0), "amber", 10, 6), (0.118, 0.475, 0.75), Euler((0, 0.5, -0.35))))
    # Floor board with its rubber and the tunnel under the seat.
    p.append(box((0.31, 0.44, 0.075), (0, 0.13, 0.295), "trim_black", 0.028))
    p.append(box((0.24, 0.34, 0.012), (0, 0.14, 0.336), "seat_black", 0.004, steps=1))
    two(loft([(0.32, 0.275, 0.018, 0.04, 0, 3), (0.1, 0.262, 0.024, 0.048, 0, 3), (-0.12, 0.29, 0.024, 0.06, 0, 3), (-0.24, 0.35, 0.012, 0.03, 0, 3)], "car_paint", 10))
    for o in p[-2:]:
        o.data.transform(Matrix.Translation((0.158 if o is p[-2] else -0.158, 0, 0)))
    # Engine, belt case, exhaust, shock absorber, rear mudguard.
    p.append(box((0.17, 0.32, 0.17), (0.0, -0.27, 0.32), "dark_metal", 0.04))
    p.append(loft([(-0.2, 0.3, 0.03, 0.085, 0, 2.6), (-0.42, 0.285, 0.036, 0.075, 0, 2.6), (-0.62, 0.28, 0.03, 0.082, 0, 2.6), (-0.7, 0.28, 0.02, 0.05, 0, 2.4)], "dark_metal", 12))
    p[-1].data.transform(Matrix.Translation((-0.105, 0, 0)))
    p.append(tube([(0.05, -0.14, 0.23), (0.09, -0.26, 0.2), (0.12, -0.36, 0.22)], 0.016, "dark_metal", 7))
    p.append(tube([(0.125, -0.34, 0.22), (0.13, -0.38, 0.235), (0.135, -0.68, 0.32), (0.135, -0.76, 0.34), (0.135, -0.78, 0.345)], [0.022, 0.046, 0.05, 0.044, 0.02], "trim_black", 12))
    p.append(box((0.014, 0.26, 0.07), (0.187, -0.56, 0.295), "alloy_metal", 0.006, Euler((-0.27, 0, 0)), steps=1))
    p.append(tube([(-0.1, REAR + 0.02, 0.32), (-0.1, -0.55, 0.62)], 0.024, "chrome", 8))
    guard = [(REAR + math.cos(a) * 0.32, R + math.sin(a) * 0.32) for a in (0.9, 1.4, 1.9, 2.4, 2.9)]
    p.append(strap(guard, 0.058, "trim_black"))
    p.append(box((0.17, 0.012, 0.13), (0, -0.885, 0.52), "plate", 0.003, Euler((-0.25, 0, 0)), steps=1))
    p.append(tube([(0, -0.8, 0.66), (0, -0.88, 0.56), (0, -0.89, 0.46)], 0.012, "trim_black", 6))
    # Fork, front mudguard, steering head.
    for x in (0.066, -0.066):
        p.append(tube([(x, FRONT, R), (x, FRONT - 0.045, 0.45), (x, FRONT - 0.085, 0.58)], [0.026, 0.024, 0.017], "dark_metal", 8))
    p.append(tube([(0, FRONT - 0.09, 0.57), (0, 0.42, 0.98)], 0.03, "dark_metal", 8))
    p.append(strap([(FRONT + math.cos(a) * 0.315, R + math.sin(a) * 0.315) for a in (0.42, 0.75, 1.1, 1.45, 1.85, 2.25, 2.55)], 0.062, "car_paint"))
    # Head: cowl with lamp and dials, bars with grips and levers, mirrors on stalks.
    p.append(loft([(0.32, 1.0, 0.07, 0.035, 0.5, 2.6), (0.36, 1.015, 0.125, 0.06, 0.35, 2.6), (0.43, 1.0, 0.135, 0.07, 0.25, 2.5), (0.49, 0.975, 0.1, 0.05, 0.25, 2.4), (0.515, 0.965, 0.045, 0.024, 0.25, 2.2)], "car_paint", 16))
    p.append(move(blob((0.17, 0.05, 0.075), (0, 0, 0), "headlight" if lit else "lamp_bowl", 14, 8), (0, 0.505, 0.978), Euler((0.5, 0, 0))))
    p.append(box((0.13, 0.05, 0.012), (0, 0.345, 1.065), "gloss_black", 0.004, Euler((0.6, 0, 0)), steps=1))
    two(tube([(0.06, 0.385, 1.02), (0.2, 0.37, 1.045), (0.3, 0.335, 1.05)], 0.013, "dark_metal", 7))
    two(tube([(0.225, 0.363, 1.047), (0.345, 0.32, 1.05)], 0.02, "seat_black", 8))
    two(tube([(0.2, 0.4, 1.04), (0.33, 0.375, 1.035)], 0.007, "chrome", 5))
    two(tube([(0.19, 0.38, 1.05), (0.235, 0.385, 1.17), (0.3, 0.375, 1.245)], 0.006, "trim_black", 5))
    two(move(blob((0.125, 0.035, 0.085), (0, 0, 0), "trim_black", 12, 7), (0.342, 0.372, 1.268), Euler((0, 0.15, 0.1))))
    two(move(blob((0.105, 0.008, 0.068), (0, 0, 0), "chrome", 12, 6), (0.342, 0.353, 1.267), Euler((0, 0.15, 0.1))))
    # Tail lamp, indicators, grab rail, foot pegs.
    p.append(move(blob((0.13, 0.06, 0.075), (0, 0, 0), "taillight" if lit else "shoe_black", 12, 8), (0, -0.862, 0.715), Euler((-0.2, 0, 0))))
    two(blob((0.05, 0.035, 0.035), (0.1, -0.83, 0.7), "amber", 8, 6))
    p.append(tube([(0.125, -0.6, 0.79), (0.135, -0.78, 0.835), (0.08, -0.875, 0.85), (-0.08, -0.875, 0.85), (-0.135, -0.78, 0.835), (-0.125, -0.6, 0.79)], 0.013, "alloy_metal", 7))
    two(tube([(0.12, -0.3, 0.37), (0.225, -0.31, 0.37)], 0.013, "seat_black", 7))
    if not lit:
        two(tube([(0.08, -0.2, 0.24), (0.16, -0.27, 0.01)], 0.011, "dark_metal", 6))
    return p


def strap(line, half, mat):
    """Bent mudguard over a wheel: a shallow arch along (y, z) points."""
    verts, faces, n = [], [], 7
    for y, z in line:
        for k in range(n):
            t = -1 + 2 * k / (n - 1)
            verts.append((half * t, y, z - 0.02 * abs(t) ** 2.5))
    count = len(verts)
    c = Vector((sum(p[0] for p in line) / len(line), min(p[1] for p in line)))
    for x, y, z in list(verts):
        d = (Vector((y, z)) - c).normalized() * 0.006
        verts.append((x * 0.93, y - d.x, z - d.y))
    for i in range(len(line) - 1):
        for k in range(n - 1):
            a, b = i * n + k, (i + 1) * n + k
            faces += [(a, a + 1, b + 1, b), (count + a, count + b, count + b + 1, count + a + 1)]
        for k in (0, n - 1):
            a, b = i * n + k, (i + 1) * n + k
            faces.append((a, b, count + b, count + a))
    for i in (0, len(line) - 1):
        for k in range(n - 1):
            a = i * n + k
            faces.append((a, a + 1, count + a + 1, count + a))
    return by_angle(mesh_object("strap", verts, faces, mat), 50)


def flesh(name, balls, mat, voxel=0.013, faces=700, soften=6):
    """One soft body out of tapering limbs [(from, to, radius from, radius to, flatten x)], as cloth or skin would cover them."""
    bm = bmesh.new()
    for a, b, ra, rb in balls:
        a, b = Vector(a), Vector(b)
        steps = max(2, int((b - a).length / 0.02))
        for k in range(steps + 1):
            t = k / steps
            r = ra + (rb - ra) * t
            r = r if isinstance(r, Vector) else Vector((r, r, r))
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1, matrix=Matrix.Translation(a.lerp(b, t)) @ Matrix.Diagonal((*r, 1)))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(kit.material(mat))
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new("skin", "REMESH")
    m.mode, m.voxel_size, m.use_smooth_shade = "VOXEL", voxel, True
    s = o.modifiers.new("soft", "SMOOTH")
    s.factor, s.iterations = 0.5, soften
    bpy.context.view_layer.update()
    n = len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    d = o.modifiers.new("few", "DECIMATE")
    d.ratio = min(1, faces / (n * 2))
    bpy.context.view_layer.update()
    made = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    kit.drop(o)
    o = bpy.data.objects.new(name, made)
    bpy.context.scene.collection.objects.link(o)
    if not made.materials:
        made.materials.append(kit.material(mat))
    for f in made.polygons:
        f.use_smooth = True
    return o


V = Vector


def person(seat, z, lean, hands, feet, helmet, spread, look=0.0, woman=False):
    """Someone sitting at (seat, z): hips there, the back leaning ahead by `lean`, hands and feet where told."""
    parts, side = [], (1, -1)
    hips = V((0, seat, z + 0.09))
    up = V((0, math.sin(lean), math.cos(lean)))
    ahead = V((0, math.cos(lean), -math.sin(lean)))
    waist, chest, neck = hips + up * 0.17, hips + up * 0.36 + ahead * 0.012, hips + up * 0.5 - ahead * 0.005
    wide = 0.93 if woman else 1.0
    # Shirt: belly, ribs and shoulders, short sleeves that hang a little.
    shirt = [(hips - up * 0.012, waist, V((0.17, 0.132, 0.075)), V((0.142, 0.105, 0.09)) * wide), (waist, chest, V((0.142, 0.105, 0.09)) * wide, V((0.158, 0.108, 0.09)) * wide), (chest, neck - up * 0.03, V((0.158, 0.105, 0.08)) * wide, V((0.082, 0.07, 0.045)))]
    skin = [(neck - up * 0.05, neck + up * 0.06 + ahead * 0.02, 0.054, 0.052)]
    trousers = [(hips + up * -0.03, hips + up * 0.0, V((0.152, 0.118, 0.08)), V((0.142, 0.106, 0.07)))]
    shoes = []
    for k in side:
        shoulder = chest + up * 0.075 + V((k * 0.165 * wide, 0, 0))
        hand = V((k * hands[0], hands[1], hands[2]))
        # The elbow hangs down and out from the line between shoulder and hand.
        line = hand - shoulder
        bend = math.sqrt(max(0.0, 0.29 ** 2 - (line.length / 2) ** 2))
        drop = V((k * 0.55, -0.25, -0.8))
        drop = (drop - line.normalized() * drop.dot(line.normalized())).normalized()
        elbow = shoulder.lerp(hand, 0.5) + drop * bend
        cuff = shoulder.lerp(elbow, 0.86)
        shirt += [(chest + up * 0.06 + V((k * 0.08, 0, 0)), shoulder, 0.07, 0.062), (shoulder, cuff, 0.062, 0.054)]
        skin += [(shoulder.lerp(elbow, 0.7), elbow, 0.04, 0.037), (elbow, elbow.lerp(hand, 0.88), 0.038, 0.027)]
        wrist = elbow.lerp(hand, 0.9)
        skin += [(wrist, hand + V((0, 0.012, 0.004)), V((0.036, 0.034, 0.026)), V((0.045, 0.036, 0.03)))]
        hip, foot = hips + V((k * 0.085, 0.02, -0.02)), V((k * feet[0], feet[1], feet[2]))
        ankle = foot + V((0, -0.05, 0.075))
        line = ankle - hip
        bend = math.sqrt(max(0.0, 0.42 ** 2 - (line.length / 2) ** 2))
        out_ = V((k * spread, 0.75, 0.65))
        out_ = (out_ - line.normalized() * out_.dot(line.normalized())).normalized()
        knee = hip.lerp(ankle, 0.5) + out_ * bend
        trousers += [(hip, knee, 0.088, 0.064), (knee, knee.lerp(ankle, 0.35), 0.063, 0.06), (knee.lerp(ankle, 0.35), ankle, 0.06, 0.045)]
        shoes += [(foot + V((0, -0.075, 0.03)), foot + V((k * 0.008, 0.09, 0.012)), V((0.038, 0.045, 0.036)), V((0.042, 0.05, 0.026)))]
    parts += [flesh("shirt", shirt, "cloth", 0.014, 1250), flesh("trousers", trousers, "trousers", 0.014, 1000), flesh("skin", skin, "skin", 0.0095, 850, 3), flesh("shoes", shoes, "shoe_black", 0.009, 280, 3)]
    # Head under an open helmet: jaw and nose show, a peak shades the eyes.
    head = neck + up * 0.118 + ahead * 0.03
    face = flesh("face", [(head + V((0, 0.012, 0.0)), head + V((0, 0.022, -0.055)), V((0.071, 0.085, 0.075)), V((0.056, 0.066, 0.048))), (head + V((0, 0.098, -0.02)), head + V((0, 0.112, -0.034)), 0.011, 0.013)], "skin", 0.008, 420, 2)
    parts.append(face)
    h = Euler((look, 0, 0))
    def place(o):
        return move(o, head + V((0, 0, 0.028)), h)
    prof = [(0.122, -0.03), (0.127, 0.01), (0.123, 0.05), (0.104, 0.093), (0.068, 0.121), (0.03, 0.131), (0.0, 0.133)]
    verts, faces, n = [], [], 20
    for r, q in prof:
        verts += [(r * 0.93 * math.cos(a / n * 2 * math.pi), r * 1.1 * math.sin(a / n * 2 * math.pi) - 0.004, q - (0.022 * max(0, -math.sin(a / n * 2 * math.pi)) if q < 0.02 else 0)) for a in range(n)]
    for i in range(len(prof) - 1):
        faces += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    # Rim turned in, so that the helmet has a thickness.
    base = len(verts)
    verts += [(x * 0.88, y * 0.88, q + 0.004) for x, y, q in verts[:n]]
    faces += [(k, base + k, base + (k + 1) % n, (k + 1) % n) for k in range(n)]
    shell = mesh_object("helmet", verts, faces, helmet)
    bm = bmesh.new()
    bm.from_mesh(shell.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(shell.data)
    bm.free()
    parts.append(place(by_angle(shell, 60)))
    peak = mesh_object("peak", [(math.sin(t) * r * 0.93, math.cos(t) * r * 1.1 + 0.0, q) for r, q in ((0.12, 0.012), (0.178, -0.012), (0.176, -0.018), (0.12, 0.002)) for t in [(-1 + 2 * k / 8) * 1.0 for k in range(9)]],
                       [(i * 9 + k, i * 9 + k + 1, (i + 1) % 4 * 9 + k + 1, (i + 1) % 4 * 9 + k) for i in range(4) for k in range(8)], "trim_black")
    parts.append(place(by_angle(peak, 40)))
    parts.append(place(by_angle(mesh_object("band", [(math.cos(a / n * 2 * math.pi) * 0.93 * r, math.sin(a / n * 2 * math.pi) * 1.1 * r - 0.004, q) for r, q in ((0.1265, -0.004), (0.1295, 0.004), (0.1295, 0.014), (0.1275, 0.022)) for a in range(n)],
                                            [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(3) for k in range(n)], "trim_black"), 40)))
    for k in side:
        parts.append(tube([head + V((k * 0.103, 0.0, 0.02)), head + V((k * 0.082, 0.02, -0.055)), head + V((k * 0.03, 0.035, -0.108))], 0.005, "trim_black", 5))
    if woman:
        parts.append(flesh("hair", [(head + V((0, -0.085, 0.01)), neck + up * -0.02 - ahead * 0.08, V((0.07, 0.035, 0.05)), V((0.05, 0.026, 0.045))), (neck + up * -0.02 - ahead * 0.08, neck - up * 0.16 - ahead * 0.115, V((0.05, 0.026, 0.045)), V((0.018, 0.014, 0.03)))], "hair", 0.01, 260, 4))
    return parts


def build(name, people, lit=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts = scooter(lit)
    if people:
        parts += person(-0.13, 0.77, 0.1, (0.285, 0.345, 1.055), (0.115, 0.2, 0.345), "helmet_light", 0.12)
    if people > 1:
        parts += person(-0.47, 0.815, 0.12, (0.13, -0.06, 1.0), (0.215, -0.29, 0.385), "helmet_red", 0.55, woman=True)
    body, wheels = kit.join("Body", parts), [wheel("Wheel_F", FRONT), wheel("Wheel_R", REAR)]
    print("PARTS body", kit.triangles(body), [kit.triangles(w) for w in wheels])
    kit.export(f"{out}/{name}.glb", [body, *wheels], 1.815)


for name, args in {"xe-may": (1,), "xe-may-cho-doi": (2,), "xe-may-do": (0, False)}.items():
    if not only or name in only:
        build(name, *args)
