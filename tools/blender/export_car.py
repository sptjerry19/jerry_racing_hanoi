"""Make a light game GLB from a studio car file. The .blend is only read, never saved.

  blender --background --factory-startup --disable-autoexec <car.blend> --python tools/blender/export_car.py -- <out.glb> [traffic]

With "traffic": the light car that drives along in the city, without a cabin and with fewer triangles.

Output nodes: Body, Wheel_FL/FR/RL/RR (origin on the axle, spins about X), Caliper_* (does not spin).
In three.js: nose +Z, left +X, up +Y, origin on the ground midway between the axles.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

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
# Triangles aimed at for the whole body and for one wheel; objects under DETAIL_FLOOR triangles stay whole.
BUDGET_BODY, BUDGET_CABIN, BUDGET_WHEEL, DETAIL_FLOOR = (13000, 0, 900, 12) if traffic else (55000, 22000, 6000, 60)


def group_of(material):
    for start, group in GROUPS.items():
        if material and material.name.startswith(start):
            return group
    raise SystemExit(f"material not mapped: {material and material.name!r}")


def look(group, source):
    name = f"car_{group}"
    material = bpy.data.materials.get(name)
    if material:
        return material
    colour, metallic, roughness = LOOK[group]
    if colour is None:
        colour = next((c for s, c in FALLBACK.items() if source.name.startswith(s)), (0.5, 0.5, 0.5))
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return material


scene = bpy.context.scene
wheels = {e.name: e for e in scene.objects if e.type == "EMPTY" and e.name.split()[0] in ("Front", "Rear")}
assert len(wheels) == 4, list(wheels)
front = sum((w.matrix_world.translation for n, w in wheels.items() if n.startswith("Front")), Vector()) / 2
rear = sum((w.matrix_world.translation for n, w in wheels.items() if n.startswith("Rear")), Vector()) / 2
middle = Vector(((front.x + rear.x) / 2, 0, 0))
turn = Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Translation(-middle)  # nose from -X to -Y, which glTF writes as +Z

parts = {}
for source in list(scene.objects):
    if source.type not in {"MESH", "CURVE", "FONT", "SURFACE"} or any(c.name.startswith("9") for c in source.users_collection):
        continue
    for modifier in source.modifiers:
        if modifier.type == "BEVEL":
            modifier.segments = 1
    if source.type != "MESH":
        source.data.bevel_resolution = min(source.data.bevel_resolution, 1)
        source.data.resolution_u = min(source.data.resolution_u, 5)
bpy.context.view_layer.update()
graph = bpy.context.evaluated_depsgraph_get()

for source in list(scene.objects):
    if source.type not in {"MESH", "CURVE", "FONT", "SURFACE"} or any(c.name.startswith("9") for c in source.users_collection):
        continue
    collection = source.users_collection[0].name
    cabin = collection.startswith(("08", "09   /   Sport"))
    if cabin and (traffic or max(source.dimensions) < 0.06):
        continue  # dials and stitching: not visible from the driving cameras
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
    new = [look(group_of(m), m) for m in materials]
    mesh.materials.clear()
    for m in new:
        mesh.materials.append(m)
    mesh.transform(turn @ source.matrix_world)
    if (source.matrix_world.to_3x3().determinant()) < 0:
        mesh.flip_normals()
    copy = bpy.data.objects.new(source.name, mesh)
    copy["cabin"] = cabin
    scene.collection.objects.link(copy)
    parts.setdefault(node, (turn @ origin, []))[1].append(copy)

bpy.ops.object.select_all(action="DESELECT")
made = []
for node, (origin, copies) in sorted(parts.items()):
    counts = {}
    for c in copies:
        c.data.calc_loop_triangles()
        counts[c] = len(c.data.loop_triangles)
    for cabin in (False, True):
        group = {c: n for c, n in counts.items() if bool(c["cabin"]) == cabin}
        budget = BUDGET_WHEEL if node != "Body" else BUDGET_CABIN if cabin else BUDGET_BODY
        small = sum(n for n in group.values() if n <= DETAIL_FLOOR)
        large = sum(n for n in group.values() if n > DETAIL_FLOOR)
        ratio = max(0.02, (budget - small) / max(large, 1))
        for c, n in group.items():
            if n > DETAIL_FLOOR and ratio < 1:
                c.modifiers.new("light", "DECIMATE").ratio = ratio
    boxes = {c: [(min(v.co[k] for v in c.data.vertices), max(v.co[k] for v in c.data.vertices)) for k in range(3)] for c in copies}
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.convert(target="MESH")
    # Strong simplifying throws single corners far out: what leaves the box of its own part goes.
    for c, box in boxes.items():
        mesh = bmesh.new()
        mesh.from_mesh(c.data)
        bmesh.ops.delete(mesh, geom=[v for v in mesh.verts if any(v.co[k] < box[k][0] - 0.01 or v.co[k] > box[k][1] + 0.01 for k in range(3))], context="VERTS")
        mesh.to_mesh(c.data)
        mesh.free()
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    if joined.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    # Join keeps one slot per source object; merge the slots that share a material.
    bpy.ops.object.material_slot_remove_unused()
    shift = Vector((0, 0, 0)) if node == "Body" else origin
    joined.data.transform(Matrix.Translation(-shift))
    joined.matrix_world = Matrix.Translation(shift)
    joined.name = joined.data.name = node
    while joined.data.uv_layers:
        joined.data.uv_layers.remove(joined.data.uv_layers[0])
    while joined.data.color_attributes:
        joined.data.color_attributes.remove(joined.data.color_attributes[0])
    joined.data.calc_loop_triangles()
    print("PART", node, len(joined.data.loop_triangles), "at", [round(v, 3) for v in shift],
          "size", [round(v, 2) for v in joined.dimensions], len({m.name for m in joined.data.materials}))
    made.append(joined)
    bpy.ops.object.select_all(action="DESELECT")

for o in made:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True,
                          export_animations=False, export_apply=True)
print("TOTAL", sum(len(o.data.loop_triangles) for o in made))
