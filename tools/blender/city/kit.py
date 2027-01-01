"""Tools for the vehicles the game draws itself: smooth hulls, cuts with a floor of their own, lathed wheels.

Drawn with y forward, x to the left or right (everything is mirrored) and z up, in metres; `export` turns the nose
to -Y, which glTF writes as +Z.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# name: colour (linear), metallic, roughness. src/traffic/names.ts knows paint, cloth, glass, headlight and taillight by name.
LOOK = {
    "car_paint": ((1, 1, 1), 0.3, 0.3), "cloth": ((1, 1, 1), 0, 0.9), "glass": ((0.012, 0.014, 0.018), 0, 0.06),
    "headlight": ((0.75, 0.78, 0.8), 0, 0.18), "taillight": ((0.3, 0.01, 0.012), 0, 0.22), "amber": ((0.75, 0.25, 0.03), 0, 0.3),
    "trim_black": ((0.013, 0.014, 0.015), 0, 0.55), "gloss_black": ((0.01, 0.011, 0.012), 0.1, 0.16), "cavity": ((0.004, 0.004, 0.004), 0, 0.95),
    "tyre_rubber": ((0.016, 0.016, 0.017), 0, 0.88), "alloy_metal": ((0.42, 0.43, 0.45), 0.85, 0.32), "dark_metal": ((0.07, 0.072, 0.076), 0.7, 0.42),
    "chrome": ((0.62, 0.63, 0.65), 0.95, 0.16), "plate": ((0.78, 0.78, 0.74), 0, 0.5), "lamp_bowl": ((0.2, 0.21, 0.22), 0.6, 0.25),
    "skin": ((0.45, 0.23, 0.14), 0, 0.6), "trousers": ((0.028, 0.034, 0.05), 0, 0.92), "shoe_black": ((0.02, 0.018, 0.017), 0, 0.7),
    "helmet_light": ((0.55, 0.57, 0.58), 0, 0.28), "helmet_red": ((0.27, 0.025, 0.025), 0, 0.28), "seat_black": ((0.017, 0.017, 0.018), 0, 0.68), "hair": ((0.012, 0.009, 0.008), 0, 0.7),
}


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    colour, metallic, roughness = LOOK[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    m.diffuse_color = (*colour, 1)
    return m


def curve(points):
    """Smooth line through (at, value) points that never overshoots them (monotone cubic)."""
    p = sorted(points)
    xs, ys = [a for a, _ in p], [b for _, b in p]
    n = len(p)
    slope = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [slope[0]] + [0 if slope[i - 1] * slope[i] <= 0 else 2 / (1 / slope[i - 1] + 1 / slope[i]) for i in range(1, n - 1)] + [slope[-1]]

    def at(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1])
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return (ys[i] * (1 + 2 * t) * (1 - t) ** 2 + h * m[i] * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + h * m[i + 1] * t * t * (t - 1))
    return at


def mesh_object(name, verts, faces, mat="car_paint", smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.materials.append(material(mat))
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Blender's guess at the outside is wrong for some long flat blocks; the volume tells.
    if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def drop(*objects):
    for o in objects:
        bpy.data.objects.remove(o)


def outline(count, front, rear):
    """Rounded plan of a car, as `count` places (x, y, normal x, normal y) in -1..1, evenly spaced along it."""
    def point(a, n):
        c, s = math.cos(a), math.sin(a)
        return math.copysign(abs(c) ** (2 / n), c), math.copysign(abs(s) ** (2 / n), s)
    fine = [point(k / 4000 * 2 * math.pi, front if k < 2000 else rear) for k in range(4000)]
    # The plan is about 2.4 times as long as wide.
    size = [math.hypot(fine[(k + 1) % 4000][0] - fine[k][0], 2.4 * (fine[(k + 1) % 4000][1] - fine[k][1])) for k in range(4000)]
    total, out, run, want = sum(size), [], 0, 0
    for k in range(4000):
        if run >= want - 1e-9 and len(out) < count:
            out.append(k)
            want += total / count
        run += size[k]
    places = []
    for k in out:
        (ax, ay), (bx, by) = fine[(k - 8) % 4000], fine[(k + 8) % 4000]
        nx, ny = 2.4 * (by - ay), -(bx - ax)
        d = math.hypot(nx, ny) or 1
        places.append((*fine[k], nx / d, ny / d))
    return places


def rings(name, loops, mat, inset=0.0):
    """Closed skin over rings of equal length, from the lowest to the highest."""
    n = len(loops[0])
    verts = [p for loop in loops for p in loop]
    faces = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(len(loops) - 1) for i in range(n)]
    # The ends are bent: a fan round their middle says how, where one big face would leave it to each tool.
    for start, loop in ((0, loops[0]), ((len(loops) - 1) * n, loops[-1])):
        verts.append(tuple(sum(p[k] for p in loop) / n for k in range(3)))
        faces += [(start + i, start + (i + 1) % n, len(verts) - 1) for i in range(n)]
    o = mesh_object(name, verts, faces, mat)
    if inset:
        o.data.update()
        normals = [v.normal.copy() for v in o.data.vertices]
        for v, d in zip(o.data.vertices, normals):
            v.co -= d * inset
    return o


def rounded(points, radius, steps=3):
    """The polygon with round corners; a point may carry a radius of its own as a third number."""
    out, n = [], len(points)
    for i, p in enumerate(points):
        a, b, c = Vector(points[i - 1][:2]), Vector(p[:2]), Vector(points[(i + 1) % n][:2])
        r = p[2] if len(p) > 2 else radius
        u, v = (a - b), (c - b)
        r = min(r, u.length * 0.45, v.length * 0.45)
        if r < 1e-4:
            out.append(tuple(b))
            continue
        s, e = b + u.normalized() * r, b + v.normalized() * r
        for k in range(steps + 1):
            t = k / steps
            out.append(tuple(s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t))
    return out


AXES = {"x": lambda a, b, h: (h, a, b), "y": lambda a, b, h: (a, h, b), "z": lambda a, b, h: (a, b, h)}


def prism(points, axis, lo, hi, mat="trim_black"):
    """Straight block over a polygon in the two other axes (x: (y, z), y: (x, z), z: (x, y))."""
    put, n = AXES[axis], len(points)
    verts = [put(a, b, lo) for a, b in points] + [put(a, b, hi) for a, b in points]
    return mesh_object("prism", verts, [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, False)


def ribbon(points, width, axis, lo, hi, closed=False, mat="cavity"):
    """Narrow wall along a line: the cutter of a shut line."""
    put, n, p = AXES[axis], len(points), [Vector(q) for q in points]
    left, right = [], []
    for i in range(n):
        a = p[i - 1] if i or closed else p[0]
        b = p[(i + 1) % n] if i < n - 1 or closed else p[-1]
        u, v = (p[i] - a), (b - p[i])
        d = ((u.normalized() if u.length else v.normalized()) + (v.normalized() if v.length else u.normalized()))
        d = d.normalized() if d.length > 1e-6 else u.normalized()
        side = Vector((-d.y, d.x)) * width / 2
        left.append(p[i] + side)
        right.append(p[i] - side)
    verts = [put(*q, h) for h in (lo, hi) for q in left + right]
    faces, two = [], 2 * n
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        faces += [(i, j, n + j, n + i), (two + i, two + n + i, two + n + j, two + j), (i, two + i, two + j, j), (n + i, n + j, two + n + j, two + n + i)]
    if not closed:
        for i in (0, n - 1):
            faces.append((i, n + i, two + n + i, two + i))
    return mesh_object("ribbon", verts, faces, mat, False)


def boolean(a, b, how="DIFFERENCE", keep=False, strict=True, solver=None):
    """a := a minus, plus or common with b. Cut faces keep the material of the cutter."""
    def attempt(solver):
        mod = a.modifiers.new("cut", "BOOLEAN")
        mod.operation, mod.object, mod.solver, mod.material_mode = how, b, solver, "TRANSFER"
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(a.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        a.modifiers.clear()
        return mesh
    mesh = attempt(solver or ("MANIFOLD" if closed(a) and closed(b) else "EXACT"))
    old, a.data = a.data, mesh
    bpy.data.meshes.remove(old)
    if not keep:
        drop(b)
    if strict and not len(a.data.polygons):
        raise SystemExit(f"nothing left of {a.name}")
    return a


def closed(o):
    """Every edge has two faces."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bad = sum(not e.is_manifold for e in bm.edges)
    bm.free()
    if bad:
        print("OPEN", o.name, bad)
    return not bad


def volume(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    v = bm.calc_volume(signed=True)
    bm.free()
    return v


def copy(o):
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    return c


def repaint(o, mat):
    o.data.materials.clear()
    o.data.materials.append(material(mat))
    for p in o.data.polygons:
        p.material_index = 0
    return o


class Hull:
    """A body whose skin can be cut to a chosen depth. `solid(inset, material)` draws it, a little smaller inside."""

    def __init__(self, solids):
        self.solids = solids
        self.body = self.whole(0, "car_paint")
        self.trees = []
        for s in solids:
            o = s(0, "car_paint")
            o.data.calc_loop_triangles()
            self.trees.append((BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(t.vertices) for t in o.data.loop_triangles]),
                               [tuple(t.vertices) for t in o.data.loop_triangles], [v.co.copy() for v in o.data.vertices], [v.normal.copy() for v in o.data.vertices]))
            drop(o)

    def whole(self, inset, mat):
        # Now and then the exact solver gives up on one depth: a hair more or less does it.
        for nudge in (0, 0.0003, -0.0003, 0.0007, -0.0007):
            first, *rest = [s(inset + nudge if inset else 0, mat) for s in self.solids]
            size = len(first.data.polygons)
            for o in rest:
                boolean(first, o, "UNION", strict=False)
            if len(first.data.polygons) > size * 0.6:
                return first
            drop(first)
        raise SystemExit(f"no whole body at {inset}")

    def cut(self, cutters, depth, floor, back=None):
        """Sink the areas under the cutters by `depth`; the bottom gets the material `floor`.
        Deep ones (grilles) give `back`, the way in: the same skin moved, as shrinking so far would fold its corners."""
        for c in cutters:
            # The exact solver now and then loses a side: then it is asked again for a hair more or less.
            for solver, nudge in ((None, 0), ("EXACT", 0), (None, 0.0004), ("EXACT", -0.0004), (None, 0.0009), ("EXACT", 0.0015)):
                tool, body = copy(c), copy(self.body)
                # Each solid by itself: simpler for the solver than the two in one.
                for s in self.solids:
                    inner = s(0 if back else depth + nudge, floor)
                    if back:
                        inner.data.transform(Matrix.Translation(Vector(back) * (depth + nudge)))
                    boolean(tool, inner, strict=False)
                boolean(body, tool, strict=False, solver=solver)
                lost = volume(self.body) - volume(body)
                if 0 < lost < 0.07 and len(body.data.polygons) > len(self.body.data.polygons) * 0.8:
                    drop(self.body, c)
                    self.body = body
                    break
                print("RETRY", floor, depth, nudge, "lost", round(lost, 5), len(body.data.polygons), "of", len(self.body.data.polygons))
                drop(body)
            else:
                raise SystemExit(f"cut of {depth} for {floor} fails")

    def dig(self, cutter):
        boolean(self.body, cutter)

    def lighten(self, degrees=1.6):
        """Fewer triangles where the skin is nearly flat. Its shine does not suffer: see `smooth`."""
        bm = bmesh.new()
        bm.from_mesh(self.body.data)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(degrees), use_dissolve_boundaries=False, verts=bm.verts, edges=bm.edges, delimit={"MATERIAL"})
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="BEAUTY", ngon_method="BEAUTY")
        bm.to_mesh(self.body.data)
        bm.free()

    def smooth(self):
        """Give every corner that still lies along the uncut skin the direction of that skin: cuts leave no dents in the shine."""
        mesh = self.body.data
        normals = []
        for p in mesh.polygons:
            flat = p.normal
            for li in p.loop_indices:
                co = mesh.vertices[mesh.loops[li].vertex_index].co
                # Seen a little inside the face, so that a corner on an edge between two skins takes its own.
                co = co.lerp(p.center, 0.02)
                best = None
                for tree, tris, verts, vn in self.trees:
                    hit, _, index, far = tree.find_nearest(co)
                    if hit is None or (best and far >= best[0]):
                        continue
                    a, b, c = (verts[k] for k in tris[index])
                    area = (b - a).cross(c - a)
                    d = area.length_squared or 1
                    w = [(c - b).cross(hit - b).dot(area) / d, (a - c).cross(hit - c).dot(area) / d, (b - a).cross(hit - a).dot(area) / d]
                    best = (far, sum((vn[k] * max(0, q) for k, q in zip(tris[index], w)), Vector()).normalized())
                normals.append(best[1] if best[1].dot(flat) > 0.72 else flat.copy())
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.normals_split_custom_set(normals)


def by_angle(o, degrees=35):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(degrees))
    return o


def box(size, at, mat, bevel=0.0, turn=None, steps=2, taper=1.0):
    """Block with rounded edges; `taper` narrows its top."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=steps, profile=0.5, affect="EDGES")
    mesh = bpy.data.meshes.new("box")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(mat))
    mesh.transform(Matrix.Translation(at) @ (turn.to_matrix().to_4x4() if turn else Matrix()))
    o = bpy.data.objects.new("box", mesh)
    bpy.context.scene.collection.objects.link(o)
    return by_angle(o, 50)


def blob(size, at, mat, segments=14, ring=9, turn=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=ring, radius=0.5)
    mesh = bpy.data.meshes.new("blob")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(mat))
    mesh.transform(Matrix.Translation(at) @ (turn.to_matrix().to_4x4() if turn else Matrix()) @ Matrix.Diagonal((*size, 1)))
    o = bpy.data.objects.new("blob", mesh)
    bpy.context.scene.collection.objects.link(o)
    return by_angle(o, 80)


def tube(points, radius, mat, sides=8, cap=True):
    """Round pipe along points; `radius` may be one number or one a point."""
    p = [Vector(q) for q in points]
    r = radius if isinstance(radius, (list, tuple)) else [radius] * len(p)
    verts, faces, ref = [], [], None
    for i, q in enumerate(p):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        if ref is None:
            ref = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
        u = (ref - d * ref.dot(d)).normalized()
        ref = u
        v = d.cross(u)
        verts += [q + (u * math.cos(k / sides * 2 * math.pi) + v * math.sin(k / sides * 2 * math.pi)) * r[i] for k in range(sides)]
    for i in range(len(p) - 1):
        faces += [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for k in range(sides)]
    if cap:
        faces += [tuple(range(sides))[::-1], tuple((len(p) - 1) * sides + k for k in range(sides))]
    return by_angle(mesh_object("tube", verts, faces, mat), 50)


def lathe(profile, mat, segments=28, closed=False):
    """Turn (across, radius) points about the x axis. `closed` joins the last to the first."""
    n, verts, faces = len(profile), [], []
    for k in range(segments):
        a = k / segments * 2 * math.pi
        verts += [(x, r * math.cos(a), r * math.sin(a)) for x, r in profile]
    for k in range(segments):
        j = (k + 1) % segments
        faces += [(k * n + i, k * n + (i + 1) % n, j * n + (i + 1) % n, j * n + i) for i in range(n if closed else n - 1)]
    o = mesh_object("lathe", verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return by_angle(o, 32)


def move(o, at=(0, 0, 0), turn=None):
    o.data.transform(Matrix.Translation(at) @ (turn.to_matrix().to_4x4() if turn else Matrix()))
    return o


def mirrored(o):
    """The same on the other side of the car."""
    c = copy(o)
    c.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
    c.data.flip_normals()
    return c


def join(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    bpy.ops.object.material_slot_remove_unused()
    return o


def triangles(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def measure(objects):
    ps = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    return [(min(p[k] for p in ps), max(p[k] for p in ps)) for k in range(3)]


def export(path, objects, length):
    """Bring the whole to exactly `length` metres, stand it on the ground, nose to -Y, and write it."""
    bpy.context.view_layer.update()
    (_, (y0, y1), (z0, _)) = measure(objects)
    k = length / (y1 - y0)
    fit = Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Diagonal((1, k, 1, 1)) @ Matrix.Translation((0, 0, -z0))
    for o in objects:
        hub = o.matrix_world.translation.copy()
        o.matrix_world = Matrix.Translation(fit @ hub)
        o.data.transform(Matrix.Rotation(math.pi, 4, "Z") @ (Matrix() if o.name.startswith("Wheel") else Matrix.Diagonal((1, k, 1, 1))))
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.update()
    print("MODEL", path.split("/")[-1], "triangles", sum(map(triangles, objects)), "stretch", round(k, 4), "size", [round(b - a, 3) for a, b in measure(objects)])
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_animations=False, export_apply=True)
