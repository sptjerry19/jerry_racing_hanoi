"""Read a studio car file for the game. The .blend is only read, never saved.

  blender --background --factory-startup --disable-autoexec <car.blend> --python tools/blender/export_car.py -- <out folder> [traffic]

Writes every surface that can be seen, whole and with the shading of the studio, as parts.json and parts.bin;
tools/lighten-car.mjs makes the light GLB of it. With "traffic": the car that drives along in the city, without a cabin.

Nodes: Body, Wheel_FL/FR/RL/RR (origin on the axle, spins about X), Caliper_* (does not spin).
In the files as in three.js: nose +Z, left +X, up +Y, origin on the ground midway between the axles.
"""
import hashlib
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

out, *rest = sys.argv[sys.argv.index("--") + 1:]
traffic = "traffic" in rest

# Source material name (start) -> game material. Fewer materials means fewer draw calls.
GROUPS = {
    "Nero Nemesis": "paint", "Vanadium grey": "paint",
    "Nero |": "gloss", "Graphite": "gloss", "Forged": "gloss", "Carbon": "gloss",
    "Recess": "dark", "Cavity": "dark", "Lamp well": "dark", "Alcantara": "dark", "Race-Tex": "dark",
    "P Zero": "rubber",
    "Titanium": "metal", "Diamond": "metal", "Mirror": "metal", "Cluster": "metal", "Stitching": "metal",
    "Smoke glass": "glass", "DRL": "headlight", "LED": "taillight", "Ruby": "taillight",
    "Arancio": "accent", "Speed yellow": "accent", "Giallo": "accent", "Oro": "gold",
}
# colour (linear), metallic, roughness
LOOK = {
    "paint": (None, 0.55, 0.3), "gloss": ((0.012, 0.012, 0.014), 0.3, 0.25),
    "dark": ((0.008, 0.008, 0.008), 0.0, 0.9), "rubber": ((0.014, 0.014, 0.015), 0.0, 0.85),
    "metal": ((0.45, 0.45, 0.47), 0.9, 0.3), "glass": ((0.01, 0.012, 0.015), 0.0, 0.05),
    "headlight": ((0.9, 0.95, 1.0), 0.0, 0.3), "taillight": ((0.35, 0.005, 0.005), 0.0, 0.25),
    "accent": (None, 0.0, 0.4), "gold": ((0.6, 0.4, 0.1), 0.9, 0.35),
}
FALLBACK = {"Nero Nemesis": (0.02, 0.02, 0.023), "Vanadium grey": (0.13, 0.14, 0.15),
            "Arancio": (0.8, 0.14, 0.01), "Speed yellow": (0.85, 0.55, 0.01)}
# Where the driver sits, from the origin: nose is -Y here (see DriveCamera.ts).
EYE = Vector((0.36, 0.36, 1.06))


def group_of(material):
    for start, group in GROUPS.items():
        if material and material.name.startswith(start):
            return group
    raise SystemExit(f"material not mapped: {material and material.name!r}")


looks = {}


def look(group, source):
    name = f"car_{group}"
    if name in looks:
        return name
    colour, metallic, roughness = LOOK[group]
    if colour is None:
        colour = next((c for s, c in FALLBACK.items() if source.name.startswith(s)), (0.5, 0.5, 0.5))
    looks[name] = {"colour": colour, "metallic": metallic, "roughness": roughness}
    return name


scene = bpy.context.scene
wheels = {e.name: e for e in scene.objects if e.type == "EMPTY" and e.name.split()[0] in ("Front", "Rear")}
assert len(wheels) == 4, list(wheels)
front = sum((w.matrix_world.translation for n, w in wheels.items() if n.startswith("Front")), Vector()) / 2
rear = sum((w.matrix_world.translation for n, w in wheels.items() if n.startswith("Rear")), Vector()) / 2
middle = Vector(((front.x + rear.x) / 2, 0, 0))
turn = Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Translation(-middle)  # nose from -X to -Y, which glTF writes as +Z



def calm(normals, corners, loops, count, rounds=30, bend=math.radians(5)):
    """The panels of the studio wave by about a degree, which shows as dents in the highlights. So the light on them is
    evened out, not the shape: every direction moves towards those beside it, but never across a crease."""
    flat, spot = loops.reshape(-1), corners.reshape(-1)
    # Corners of one point with the same direction are one place on the surface.
    key = np.concatenate([spot[:, None], np.round(normals[flat] * 200).astype(np.int64)], 1)
    _, first, place = np.unique(key, axis=0, return_index=True, return_inverse=True)
    place = place.reshape(-1)
    n, tri = normals[flat[first]].astype(np.float64), place.reshape(-1, 3)
    a, b = np.concatenate([tri, np.roll(tri, 1, 1)]).reshape(-1), np.concatenate([np.roll(tri, 1, 1), tri]).reshape(-1)
    near = (n[a] * n[b]).sum(1) > math.cos(bend)
    a, b = a[near], b[near]
    links = np.maximum(np.bincount(a, minlength=len(n)), 1)[:, None]
    for _ in range(rounds):
        mean = np.stack([np.bincount(a, n[b, k], len(n)) for k in range(3)], 1) / links
        n = np.where(np.linalg.norm(mean, axis=1, keepdims=True) > 0.5, (n + mean) / 2, n)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    result = normals.copy()
    result[flat] = n[place]
    return result


parts = {}
for source in list(scene.objects):
    if source.type not in {"MESH", "CURVE", "FONT", "SURFACE"} or any(c.name.startswith("9") for c in source.users_collection):
        continue
    for modifier in source.modifiers:
        if modifier.type == "BEVEL":
            modifier.segments = min(modifier.segments, 1 if traffic else 2)
    if source.type != "MESH":
        source.data.bevel_resolution = min(source.data.bevel_resolution, 1)
        source.data.resolution_u = min(source.data.resolution_u, 2 if traffic else 5)
        if traffic and source.type == "FONT":
            source.data.bevel_depth = 0
bpy.context.view_layer.update()
graph = bpy.context.evaluated_depsgraph_get()

for source in list(scene.objects):
    if source.type not in {"MESH", "CURVE", "FONT", "SURFACE"} or any(c.name.startswith("9") for c in source.users_collection):
        continue
    collection = source.users_collection[0].name
    cabin = collection.startswith(("08", "09   /   Sport"))
    if cabin and (traffic or max(source.dimensions) < 0.06):
        continue  # dials and stitching: not visible from the driving cameras
    if traffic and source.type == "FONT" and len(source.data.body) > 1:
        continue  # small print: with few triangles only splinters of it are left
    mesh = bpy.data.meshes.new_from_object(source.evaluated_get(graph), depsgraph=graph)
    if not mesh.polygons:
        continue
    materials = [m for m in mesh.materials]
    wheel = source.parent.name if source.parent and source.parent.name in wheels else None
    if wheel:
        tag = wheel.split()[0][0] + wheel.split()[-1][0]  # FR, RL ...
        still = "aliper" in source.name or any(m and "aliper" in m.name for m in materials)
        node = ("Caliper_" if still else "Wheel_") + tag
        origin = wheels[wheel].matrix_world.translation
    else:
        node, origin = "Body", middle
    names = [look(group_of(m), m) for m in mesh.materials]
    # A panel and the thin edge round it are shaded apart, or the light would bend along every gap.
    if not mesh.has_custom_normals:
        mesh.set_sharp_from_angle(angle=math.radians(38))
    mesh.transform(turn @ source.matrix_world)
    if (source.matrix_world.to_3x3().determinant()) < 0:
        mesh.flip_normals()
    mesh.calc_loop_triangles()
    n = len(mesh.loop_triangles)
    take = lambda owner, what, size, kind: (lambda a: (owner.foreach_get(what, a), a.reshape(-1, size))[1])(np.empty(len(owner) * size, kind))
    points, normals = take(mesh.vertices, "co", 3, np.float32), take(mesh.corner_normals, "vector", 3, np.float32)
    corners, loops, slots = (take(mesh.loop_triangles, what, size, np.int32) for what, size in (("vertices", 3), ("loops", 3), ("material_index", 1)))
    if any(name == "car_paint" for name in names):
        normals = calm(normals, corners, loops, len(points))
    parts.setdefault(node, (turn @ origin, []))[1].append((names, points, normals, corners, loops, slots[:, 0]))


def directions(level):
    """Spread over the sphere, for looking whether anything can be seen from outside. The road is below: nobody looks up from there."""
    n = 40
    out = [Vector((math.cos(k * 2.39996) * math.sqrt(1 - z * z), math.sin(k * 2.39996) * math.sqrt(1 - z * z), z)) for k in range(n) for z in [1 - 2 * (k + 0.5) / n]]
    return [d for d in out if not level or d.z > -0.12]


def seen(places, solid, level):
    """Which triangles anyone can see: from one of their corners or the middle there is a free line out, or one to the driver's eye."""
    rays, keep = directions(level), np.zeros(len(places), bool)
    normal = np.cross(places[:, 1] - places[:, 0], places[:, 2] - places[:, 0])
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    middle = places.mean(1)
    spots = np.stack([middle, *(places[:, k] * 0.9 + middle * 0.1 for k in range(3))], 1)
    for i in range(len(places)):
        up = Vector(normal[i])
        ahead = sorted((d for d in rays if d.dot(up) > 0.05), key=lambda d: -d.dot(up))
        behind = sorted((d for d in rays if d.dot(up) < -0.05), key=lambda d: d.dot(up))
        for spot in spots[i]:
            p = Vector(spot)
            if any(solid.ray_cast(p + up * side * 4e-4, d, 12)[0] is None for side, list_ in ((1, ahead), (-1, behind)) for d in list_):
                keep[i] = True
                break
            if level and not traffic:
                way = EYE - p
                far = way.length
                if far > 0.01 and solid.ray_cast(p + up * math.copysign(4e-4, way.dot(up)), way / far, far)[0] is None:
                    keep[i] = True
                    break
    return keep


os.makedirs(out, exist_ok=True)
blob, index = bytearray(), {"materials": looks, "nodes": []}
for node, (origin, pieces) in sorted(parts.items()):
    shift = Vector((0, 0, 0)) if node == "Body" else origin
    places = np.concatenate([p[c] for _, p, _, c, _, _ in pieces])
    normals = np.concatenate([q[l] for _, _, q, _, l, _ in pieces])
    names = np.concatenate([np.array(names)[slot] for names, _, _, _, _, slot in pieces])
    area = np.linalg.norm(np.cross(places[:, 1] - places[:, 0], places[:, 2] - places[:, 0]), axis=1)
    good = area > 1e-10
    places, normals, names = places[good], normals[good], names[good]
    # One can look through glass, except into the cars of the traffic, which are empty.
    wall = places[(names != "car_glass") | traffic]
    solid = BVHTree.FromPolygons(wall.reshape(-1, 3).tolist(), np.arange(len(wall) * 3).reshape(-1, 3).tolist(), all_triangles=True)
    # Looking at every triangle takes minutes: the answer is kept beside the parts, for as long as the shape is the same.
    mark = os.path.join(out, f"{node}-{hashlib.sha256(places.tobytes() + str(sorted(set(names.tolist()))).encode()).hexdigest()[:16]}.npy")
    if os.path.exists(mark):
        keep = np.load(mark)
    else:
        keep = seen(places, solid, node == "Body")
        np.save(mark, keep)
    print("PART", node, len(places), "seen", int(keep.sum()), flush=True)
    row = {"name": node, "at": [shift.x, shift.z, -shift.y], "surfaces": []}
    for name in sorted(set(names[keep].tolist())):
        chosen = keep & (names == name)
        at, to = places[chosen].reshape(-1, 3) - np.array(shift, np.float32), normals[chosen].reshape(-1, 3)
        both = np.concatenate([at, to], 1)[:, [0, 2, 1, 3, 5, 4]] * np.array([1, 1, -1, 1, 1, -1], np.float32)
        row["surfaces"].append({"material": name, "from": len(blob), "corners": len(both)})
        blob += both.astype("<f4").tobytes()
    index["nodes"].append(row)

with open(os.path.join(out, "parts.bin"), "wb") as f:
    f.write(blob)
with open(os.path.join(out, "parts.json"), "w") as f:
    json.dump(index, f)
