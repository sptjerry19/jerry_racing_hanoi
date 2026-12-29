"""Make a traffic GLB from any car file. The .blend is only read, never saved.

  blender --background --factory-startup --disable-autoexec <car.blend> --python tools/blender/export_any.py -- <out.glb>

Everything that would be rendered is taken, with its own materials. The nose must point to -Y, as is usual in Blender.
The game measures, cleans up and simplifies the model itself; here it only gets down to a size that loads quickly.
"""
import sys

import bpy

out, MOST = sys.argv[sys.argv.index("--") + 1], 40000
graph = bpy.context.evaluated_depsgraph_get()
shown = [o for o in bpy.context.scene.objects if o.type in {"MESH", "CURVE", "FONT", "SURFACE"} and not o.hide_render and o.visible_get()]
made = []
for source in shown:
    mesh = bpy.data.meshes.new_from_object(source.evaluated_get(graph), depsgraph=graph)
    if not mesh.polygons:
        continue
    if source.matrix_world.to_3x3().determinant() < 0:
        mesh.flip_normals()
    copy = bpy.data.objects.new(source.name + " copy", mesh)
    copy.matrix_world = source.matrix_world
    bpy.context.scene.collection.objects.link(copy)
    mesh.calc_loop_triangles()
    made.append((copy, len(mesh.loop_triangles)))
if not made:
    raise SystemExit("nothing to export")
total = sum(n for _, n in made)
bpy.ops.object.select_all(action="DESELECT")
for copy, n in made:
    if total > MOST and n > 60:
        copy.modifiers.new("light", "DECIMATE").ratio = max(0.02, MOST / total)
    copy.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_animations=False, export_apply=True)
print("TOTAL", total, "->", min(total, MOST))
