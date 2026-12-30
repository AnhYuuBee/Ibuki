"""
Các món nhỏ bay ra trong trận: dấu thập hồi máu, trái tim, sao, nốt nhạc, lông vũ, cánh hoa, bông tuyết, giọt nước…
cùng vòm khiên và khối băng. Mỗi món dựng 3D rồi chụp thành một ảnh nền trong suốt.

    blender -b --factory-startup -P mon.py -- <thư mục tạm> [tên món…]

Món màu trắng là để lúc chơi nhuộm màu khác nhau. Trục theo Blender: x sang phải, z lên trên, nhìn từ phía −y.
"""
import ctypes
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = Path(argv[0]).resolve() / 'anh' / 'mon'
ONLY = argv[1:]
OUT.mkdir(parents=True, exist_ok=True)
if sys.platform == 'win32':
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)
PITCH = math.radians(46)
TAU = math.tau

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(hex_):
    parts = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def paint(color, glow=0.0, rough=0.28, coat=0.6, sss=0.0, **more):
    mat = bpy.data.materials.new('m')
    mat.use_nodes = True
    b = mat.node_tree.nodes['Principled BSDF']
    c = (*rgb(color), 1)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Emission Color'].default_value = (*rgb(more.pop('shine', color)), 1)
    b.inputs['Emission Strength'].default_value = glow
    for key, value in more.items():
        b.inputs[key].default_value = value
    return mat


def fresnel_glow(color, edge, center, alpha_edge, alpha_center, power=2.2):
    """Vật trong mờ: viền sáng rực, giữa gần như trong suốt."""
    mat = bpy.data.materials.new('f')
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    out, mix = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeMixShader')
    clear, glow, facing, curve = (t.nodes.new(f'ShaderNode{k}') for k in ('BsdfTransparent', 'Emission', 'LayerWeight', 'Math'))
    curve.operation = 'POWER'
    curve.inputs[1].default_value = power
    facing.inputs['Blend'].default_value = 0.5
    t.links.new(facing.outputs['Facing'], curve.inputs[0])
    ramp_a, ramp_e = t.nodes.new('ShaderNodeMapRange'), t.nodes.new('ShaderNodeMapRange')
    for node, lo, hi in ((ramp_a, alpha_center, alpha_edge), (ramp_e, center, edge)):
        node.inputs['To Min'].default_value, node.inputs['To Max'].default_value = lo, hi
        t.links.new(curve.outputs[0], node.inputs['Value'])
    glow.inputs['Color'].default_value = (*rgb(color), 1)
    t.links.new(ramp_e.outputs[0], glow.inputs['Strength'])
    t.links.new(ramp_a.outputs[0], mix.inputs[0])
    t.links.new(clear.outputs[0], mix.inputs[1])
    t.links.new(glow.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs['Surface'])
    return mat


def add(mesh, mat, at=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    obj = bpy.data.objects.new('o', mesh)
    obj.location, obj.rotation_euler = at, rot
    mesh.materials.append(mat)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    scene.collection.objects.link(obj)
    return obj


def mesh_of(bm):
    mesh = bpy.data.meshes.new('m')
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def plate(points, thick, mat, bevel=0.03, at=(0, 0, 0), rot=(0, 0, 0), puff=0.0, holes=()):
    """Hình phẳng trong mặt xz, đùn dày lên rồi vê tròn cạnh; `puff` làm phồng ở giữa."""
    curve = bpy.data.curves.new('c', 'CURVE')
    curve.dimensions, curve.fill_mode = '2D', 'BOTH'
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = thick / 2, bevel, 4
    for ring in (points, *holes):
        line = curve.splines.new('POLY')
        line.points.add(len(ring) - 1)
        for p, (x, z) in zip(line.points, ring):
            p.co = (x, z, 0, 1)
        line.use_cyclic_u = True
    obj = bpy.data.objects.new('p', curve)
    obj.rotation_euler = (math.pi / 2, 0, 0)
    curve.materials.append(mat)
    scene.collection.objects.link(obj)
    pivot = bpy.data.objects.new('g', None)
    scene.collection.objects.link(pivot)
    obj.parent = pivot
    pivot.location, pivot.rotation_euler = at, rot
    return pivot


def tube(points, radii, mat, sides=14):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        p = Vector(p)
        way = (Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])).normalized()
        a = way.cross(Vector((0, 1, 0.01))).normalized()
        b = way.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(k / sides * TAU) + b * math.sin(k / sides * TAU)) * radii[i]) for k in range(sides)])
    for one, two in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((one[k], one[(k + 1) % sides], two[(k + 1) % sides], two[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(mesh_of(bm), mat)


def round_poly(points, r, steps=6):
    """Vê tròn các góc của một đa giác."""
    out = []
    many = len(points)
    for i in range(many):
        a, p, b = (Vector(points[(i + d) % many]) for d in (-1, 0, 1))
        u, v = (a - p), (b - p)
        cut = min(r, u.length * 0.45, v.length * 0.45)
        s, e = p + u.normalized() * cut, p + v.normalized() * cut
        for k in range(steps + 1):
            t = k / steps
            out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t))
    return out


def star(arms, outer, inner, turn=math.pi / 2):
    return [(math.cos(turn + i * math.pi / arms) * (inner if i % 2 else outer), math.sin(turn + i * math.pi / arms) * (inner if i % 2 else outer)) for i in range(arms * 2)]


def sheet(outline, bend, mat, rows=26, cols=16, at=(0, 0, 0), rot=(0, 0, 0)):
    """Tấm mỏng uốn cong: `outline(t)` trả về mép trái và mép phải ở độ cao t, `bend(u, t)` trả về độ lồi ra trước."""
    bm = bmesh.new()
    grid = []
    for i in range(rows + 1):
        t = i / rows
        left, right, z = outline(t)
        grid.append([bm.verts.new((left + (right - left) * k / cols, -bend(k / cols * 2 - 1, t), z)) for k in range(cols + 1)])
    for i in range(rows):
        for k in range(cols):
            bm.faces.new((grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(mesh_of(bm), mat, at, rot)


# ---------- Các món ----------

def cross():
    a, b = 0.2, 0.62
    shape = [(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)]
    plate(round_poly(shape, 0.1), 0.24, paint('#4dffb0', 0.55, shine='#38f59c'), 0.09, rot=(0.12, 0, 0.42))


def heart():
    """Hai khối thuôn chụm đầu ghép lại rồi làm mịn, để khe giữa trái tim mềm chứ không nhọn."""
    parts = []
    for side in (-1, 1):
        way = [(side * 0.34 * t, 0, -0.52 + 0.78 * t) for t in [k / 14 for k in range(15)]]
        parts.append(tube(way, [0.05 + 0.29 * (k / 14) ** 0.8 for k in range(15)], paint('#ff5f93'), 32))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=0.345, location=way[-1])
        parts.append(bpy.context.object)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    whole = bpy.context.object
    solid = whole.modifiers.new('r', 'REMESH')
    solid.mode, solid.voxel_size, solid.use_smooth_shade = 'VOXEL', 0.022, True
    soft = whole.modifiers.new('s', 'SMOOTH')
    soft.factor, soft.iterations = 0.6, 14
    whole.scale, whole.rotation_euler = (1.12, 0.8, 1.08), (0.1, 0, 0.35)
    whole.data.materials.clear()
    whole.data.materials.append(paint('#ff5f93', 0.35, shine='#ff4a86'))


def star5():
    plate(round_poly(star(5, 0.72, 0.36), 0.12), 0.14, paint('#ffffff', 0.1), 0.12, rot=(0.12, 0, 0.35))


def note():
    mat = paint('#ffffff', 0.1)
    for x, z in ((-0.32, -0.5), (0.36, -0.38)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=0.21, location=(x, 0, z))
        o = bpy.context.object
        o.scale, o.rotation_euler = (1.2, 0.7, 0.85), (0, -0.35, 0)
        o.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        tube([(x + 0.2, 0, z + 0.04), (x + 0.2, 0, z + 0.98)], [0.05, 0.05], mat)
    plate(round_poly([(-0.17, 0.36), (0.61, 0.48), (0.61, 0.72), (-0.17, 0.6)], 0.05), 0.1, mat, 0.03)


def feather():
    white = paint('#fdfcff', 0.16, 0.6, 0.0, shine='#cfdcff')

    def outline(t):
        z = -0.72 + t * 1.5
        w = 0.27 * math.sin(math.pi * min(1, t * 0.93 + 0.05)) ** 0.7 * (1 if t < 0.93 else (1 - t) / 0.07 * 0.9 + 0.1)
        mid = 0.2 * math.sin(t * 2.2) - 0.06
        # Mép lông khía từng nhánh
        cut = (0.018 * (abs((t * 23) % 1 - 0.5) * 2) + 0.05 * max(0, 1 - abs((t * 3.1) % 1 - 0.5) * 9)) * (t > 0.15)
        return mid - w + cut, mid + w * 0.8 - cut * 0.7, z
    sheet(outline, lambda u, t: 0.1 * (1 - u * u) + 0.1 * math.sin(t * 3), white, 90, 14)
    spine = [(0.2 * math.sin(t * 2.2) - 0.075, -0.13 - 0.1 * math.sin(t * 3), -0.72 + t * 1.5) for t in [i / 16 for i in range(16)]]
    tube([(-0.2, -0.05, -0.92)] + spine, [0.018] + [0.022 * (1 - i / 18) for i in range(16)], paint('#cfd8ff', 0.3))


def petal():
    pink = paint('#ffb3d0', 0.42, 0.45, 0.2, shine='#ff8fbd')

    def outline(t):
        w = 0.5 * math.sin(math.pi * (0.06 + 0.86 * t) ** 0.85) ** 0.8
        return -w, w, -0.62 + t * 1.2
    obj = sheet(outline, lambda u, t: 0.24 * u * u + 0.2 * math.sin(t * 2.6), pink, 40, 24)
    for v in obj.data.vertices:
        # Đầu cánh anh đào có khía chữ V
        x, z = v.co.x, v.co.z
        if z > 0.24:
            v.co.z = z - max(0, 0.26 - abs(x) * 1.5) * (z - 0.24) / 0.34
    sheet(lambda t: (-0.12 * (1 - t), 0.12 * (1 - t), -0.6 + t * 0.7), lambda u, t: 0.16 * math.sin(t * 1.6) + 0.03, paint('#ff6fa6', 0.4), 12, 6, at=(0, -0.02, 0))


def snow():
    ice = paint('#e9fbff', 0.75, 0.2, 0.8, shine='#a9e6ff')
    for i in range(6):
        a = i / 6 * TAU + math.pi / 2
        d = Vector((math.cos(a), 0, math.sin(a)))
        n = Vector((-d.z, 0, d.x))
        tube([d * 0.02, d * 0.74], [0.052, 0.04], ice, 8)
        for far, arm in ((0.3, 0.2), (0.52, 0.17)):
            for s in (-1, 1):
                tube([d * far, d * (far + arm * 0.7) + n * s * arm], [0.036, 0.026], ice, 8)
    plate(star(6, 0.17, 0.12, math.pi / 6), 0.05, ice, 0.02)


def drop():
    bm = bmesh.new()
    profile = []
    for i in range(40):
        a = i / 39 * math.pi
        profile.append((0.42 * math.sin(a) * math.sin(a / 2) ** 1.35, 0.68 * math.cos(a) - 0.06))
    rings = [[bm.verts.new((r * math.cos(k / 40 * TAU), r * math.sin(k / 40 * TAU), z)) for k in range(40)] for r, z in profile]
    for one, two in zip(rings, rings[1:]):
        for k in range(40):
            bm.faces.new((one[k], one[(k + 1) % 40], two[(k + 1) % 40], two[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(mesh_of(bm), paint('#57c4ff', 0.4, 0.05, 1, shine='#2fa4ff'))


def leaf():
    jade = paint('#6fe0a0', 0.35, 0.35, 0.5, shine='#2fbf73')

    def outline(t):
        w = 0.27 * math.sin(math.pi * t ** 0.8) ** 0.9
        mid = 0.16 * math.sin(t * 2.6)
        return mid - w, mid + w, -0.72 + t * 1.44
    sheet(outline, lambda u, t: 0.16 * abs(u) + 0.14 * math.sin(t * 3), jade, 40, 18)
    tube([(0.16 * math.sin(t * 2.6), -0.02 - 0.14 * math.sin(t * 3), -0.86 + t * 1.5) for t in [i / 12 for i in range(13)]], [0.022 * (1.1 - i / 14) for i in range(13)], paint('#c9ffd9', 0.4))


def chip():
    """Mảnh lục giác của Millennium."""
    white = paint('#ffffff', 0.1)
    ring = [(math.cos(i / 6 * TAU) * 0.68, math.sin(i / 6 * TAU) * 0.68) for i in range(6)]
    hole = [(x * 0.7, z * 0.7) for x, z in ring][::-1]
    plate(ring, 0.1, white, 0.03, rot=(0.15, 0, 0.35), holes=(hole,))
    plate([(x * 0.36, z * 0.36) for x, z in ring], 0.1, white, 0.03, rot=(0.15, 0, 0.35))


def splat():
    rnd = random.Random(5)
    white = paint('#ffffff', 0.1, 0.12, 1)
    points = []
    lobes = [(i / 9 * TAU + rnd.uniform(-0.25, 0.25), rnd.uniform(0.1, 0.34), rnd.uniform(7, 14)) for i in range(9)]
    for i in range(160):
        a = i / 160 * TAU
        r = 0.34 + sum(h * max(0, math.cos(a - at)) ** (k * 3) for at, h, k in lobes)
        points.append((math.cos(a) * r, math.sin(a) * r))
    plate(points, 0.05, white, 0.07)
    for at, h, _ in lobes[:5]:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=rnd.uniform(0.04, 0.08), location=(math.cos(at) * (0.5 + h), 0, math.sin(at) * (0.5 + h)))
        bpy.context.object.data.materials.append(white)
        bpy.ops.object.shade_smooth()


def bolt():
    shape = [(0.14, 0.78), (-0.4, -0.06), (-0.04, -0.02), (-0.2, -0.78), (0.42, 0.16), (0.06, 0.12), (0.4, 0.74)]
    plate(round_poly(shape, 0.03), 0.12, paint('#fff3a0', 0.9, shine='#ffe14a'), 0.05, rot=(0.05, 0, 0.3))


def ticket():
    white, ink = paint('#fff6df', 0.3, 0.5, 0.2), paint('#2fb4d6', 0.25)
    shape = round_poly([(-0.74, -0.36), (0.74, -0.36), (0.74, 0.36), (-0.74, 0.36)], 0.06)
    hole = [(0.4 + math.cos(-i / 24 * TAU) * 0.11, math.sin(-i / 24 * TAU) * 0.11) for i in range(24)]
    g = plate(shape, 0.03, white, 0.012, rot=(0.25, 0.3, 0.4), holes=(hole,))
    for x, z, w, h in ((-0.3, 0.17, 0.3, 0.05), (-0.3, 0.0, 0.3, 0.05), (-0.36, -0.19, 0.24, 0.05)):
        bar = plate([(x - w, z - h), (x + w, z - h), (x + w, z + h), (x - w, z + h)], 0.05, ink, 0.005)
        bar.parent = g
        bar.location = (0, -0.01, 0)


def confetti():
    sheet(lambda t: (-0.36, 0.36, -0.52 + t * 1.04), lambda u, t: 0.22 * math.sin(t * math.pi * 1.6), paint('#ffffff', 0.1, 0.35, 0.6), 24, 6, rot=(0.2, 0.3, 0.5))


def bubble():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=0.7)
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(fresnel_glow('#ffffff', 1.1, 0.5, 0.95, 0.1, 2.6))
    for x, z, r in ((-0.28, 0.32, 0.12), (-0.1, 0.45, 0.05), (0.3, -0.34, 0.06)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, -0.75, z))
        bpy.context.object.scale = (1, 0.2, 0.7)
        bpy.context.object.data.materials.append(paint('#ffffff', 1.5))


def shard():
    """Mảnh vỡ tối màu của Arius."""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in ((-0.16, 0, -0.66), (0.24, 0, -0.2), (0.12, 0, 0.72), (-0.26, 0, 0.1), (0.02, -0.2, -0.02), (0.02, 0.2, -0.02))]
    for i, k in ((0, 1), (1, 2), (2, 3), (3, 0)):
        bm.faces.new((a[i], a[k], a[4]))
        bm.faces.new((a[k], a[i], a[5]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(mesh_of(bm), paint('#9a7bff', 0.35, 0.12, 1, shine='#6d3dff'), smooth=False)


def paw():
    white = paint('#ffffff', 0.1, 0.35, 0.5)
    for x, z, r, k in ((0, -0.2, 0.38, 0.82), (-0.46, 0.12, 0.16, 1.2), (-0.18, 0.42, 0.17, 1.25), (0.18, 0.42, 0.17, 1.25), (0.46, 0.12, 0.16, 1.2)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=r, location=(x, 0, z))
        bpy.context.object.scale = (1, 0.45, k)
        bpy.context.object.data.materials.append(white)
        bpy.ops.object.shade_smooth()


def arrow():
    white = paint('#ffffff', 0.1)
    for z in (0.18, -0.36):
        plate(round_poly([(0, z + 0.5), (0.56, z + 0.02), (0.56, z - 0.24), (0, z + 0.2), (-0.56, z - 0.24), (-0.56, z + 0.02)], 0.05), 0.14, white, 0.05, rot=(0.1, 0, 0.2))


def rock():
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.58)
    for v in bm.verts:
        v.co *= 1 + 0.45 * noise.noise(v.co * 1.7 + Vector((3, 9, 1)))
    add(mesh_of(bm), paint('#ffffff', 0.08, 0.7, 0), smooth=False)


def lathe(profile, mat, tilt, sides=40):
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(k / sides * TAU), r * math.sin(k / sides * TAU), z)) for k in range(sides)] for r, z in profile]
    for one, two in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((one[k], one[(k + 1) % sides], two[(k + 1) % sides], two[k]))
    bm.faces.new(rings[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = add(mesh_of(bm), mat, rot=tilt)
    split = obj.modifiers.new('e', 'EDGE_SPLIT')
    split.split_angle = 0.6
    return obj


def casing():
    """Vỏ đạn đồng văng ra khỏi súng."""
    brass = paint('#f0b23c', 0.12, 0.2, 0.4, Metallic=0.75)
    lathe([(0.2, -0.78), (0.23, -0.76), (0.23, -0.68), (0.19, -0.66), (0.19, -0.6), (0.23, -0.56), (0.22, 0.3), (0.15, 0.46), (0.15, 0.76), (0.12, 0.76), (0.12, 0.4)], brass, (0.45, 0, 0))


def shotshell():
    """Vỏ đạn ghém: đế đồng, thân nhựa đỏ, miệng tòe ra."""
    lathe([(0.3, -0.74), (0.34, -0.72), (0.34, -0.66), (0.28, -0.63), (0.28, -0.3)], paint('#f0b23c', 0.12, 0.2, 0.4, Metallic=0.75), (0.45, 0, 0))
    lathe([(0.27, -0.3), (0.285, -0.29), (0.28, 0.5), (0.33, 0.72), (0.3, 0.72), (0.24, 0.46)], paint('#f0384a', 0.2, 0.3, 0.6), (0.45, 0, 0))


def dome():
    """Vòm khiên: các ô lục giác ghép quanh người, viền sáng."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    centers = {f.index: f.calc_center_median().normalized() for f in bm.faces}
    cells = bmesh.new()
    lines = bmesh.new()
    for v in bm.verts:
        around, start = [], v.link_loops[0]
        ring = sorted((centers[f.index] for f in v.link_faces), key=lambda c: math.atan2((c - v.co).dot(v.co.orthogonal().normalized()), (c - v.co).dot(v.co.cross(v.co.orthogonal()).normalized())))
        if v.co.z < 0.05:
            continue
        inner = [v.co.normalized().lerp(c, 0.86).normalized() for c in ring]
        cells.faces.new([cells.verts.new(p) for p in inner])
        for i in range(len(ring)):
            k = (i + 1) % len(ring)
            lines.faces.new([lines.verts.new(p) for p in (ring[i], ring[k], v.co.normalized().lerp(ring[k], 0.9).normalized(), v.co.normalized().lerp(ring[i], 0.9).normalized())])
    bm.free()
    for part, mat in ((cells, fresnel_glow('#ffffff', 0.9, 0.5, 0.62, 0.1, 1.7)), (lines, fresnel_glow('#ffffff', 1.3, 0.95, 1.0, 0.5, 1.4))):
        obj = add(mesh_of(part), mat, smooth=False)
        obj.scale = (0.62, 0.62, 0.98)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.62, minor_radius=0.014, major_segments=96)
    bpy.context.object.data.materials.append(paint('#ffffff', 1.4))


def crystals(front):
    """Khối băng bọc quanh chân: nửa sau và nửa trước chụp riêng để học sinh đứng kẹp ở giữa."""
    rnd = random.Random(3)
    mat = paint('#bfeeff', 0.32, 0.06, 1, shine='#6fd0ff', **{'Transmission Weight': 0.72, 'IOR': 1.22})
    for i in range(19):
        a = i / 19 * TAU + rnd.uniform(-0.12, 0.12)
        if (math.sin(a) < 0) != front:
            continue
        far = rnd.uniform(0.34, 0.5)
        tall = rnd.uniform(0.3, 0.62) * (0.8 if front else 1.35)
        r = rnd.uniform(0.07, 0.13)
        way = Vector((math.cos(a) * 0.42, math.sin(a) * 0.42, 1)).normalized()
        base = Vector((math.cos(a) * far, math.sin(a) * far, -0.03))
        bm = bmesh.new()
        side, turn = way.orthogonal().normalized(), rnd.random()
        rings = []
        for h, w in ((0, 0.8), (0.12, 1), (0.72, 0.86)):
            rings.append([bm.verts.new(base + way * tall * h + Matrix.Rotation(turn + k / 6 * TAU, 3, way) @ side * r * w) for k in range(6)])
        tip = bm.verts.new(base + way * tall)
        for one, two in zip(rings, rings[1:]):
            for k in range(6):
                bm.faces.new((one[k], one[(k + 1) % 6], two[(k + 1) % 6], two[k]))
        for k in range(6):
            bm.faces.new((rings[-1][k], rings[-1][(k + 1) % 6], tip))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        add(mesh_of(bm), mat, smooth=False)


# ---------- Chớp lửa đầu nòng ----------

OSL = """
shader flash(point Pos = P, int Kind = 0, int Seed = 0, output float Heat = 0) {
    point p = transform("object", Pos);
    vector shift = noise("uperlin", p * 3.5 + Seed * 7.3) - 0.5;
    vector fine = noise("uperlin", p * 10 + Seed * 3.1) - 0.5;
    p += shift * 0.2 + fine * 0.06;
    float hot = 0;
    void jet(vector way, float len, float wide, float gain) {
        vector d = normalize(way);
        float t = dot((vector)p, d) / len;
        if (t > 0 && t < 1) {
            float r = length((vector)p - d * t * len);
            float w = wide * pow(t + 0.02, 0.55) * pow(1 - t, 0.75) * 2.0;
            float in = 1 - r / max(1e-4, w);
            if (in > 0) hot += gain * pow(in, 1.1) * (1.15 - t);
        }
    }
    float s = Seed * 1.7;
    if (Kind == 0) {
        jet(vector(1, 0, 0), 1.55, 0.2, 1);
        for (int i = 0; i < 5; i++) { float a = s + i * 1.2566; jet(vector(0.75, cos(a), sin(a)), 0.55 + 0.2 * cellnoise(i + s), 0.1, 0.8); }
    } else if (Kind == 1) {
        for (int i = 0; i < 9; i++) { float a = s + i * 2.4; float o = 0.12 + 0.42 * cellnoise(i * 3 + s); jet(vector(1, cos(a) * o, sin(a) * o), 1.15 + 0.5 * cellnoise(i + s), 0.15, 0.7); }
        jet(vector(1, 0, 0), 1.0, 0.36, 0.9);
    } else if (Kind == 2) {
        jet(vector(1, 0, 0), 0.95, 0.2, 1);
        for (int i = 0; i < 4; i++) { float a = s + i * 1.5708; jet(vector(0.9, cos(a), sin(a)), 0.45, 0.1, 0.7); }
    } else {
        jet(vector(1, 0, 0), 1.75, 0.17, 1.1);
        jet(vector(-0.25, 0, 1), 0.85, 0.13, 0.9);
        jet(vector(-0.25, 0, -1), 0.85, 0.13, 0.9);
        jet(vector(0.6, 0.2, 0.8), 0.6, 0.09, 0.6);
        jet(vector(0.6, -0.2, -0.8), 0.6, 0.09, 0.6);
    }
    float core = length((vector)p - vector(0.12, 0, 0)) / (Kind == 1 ? 0.3 : 0.2);
    if (core < 1) hot += (1 - core) * 1.6;
    Heat = hot;
}
"""


def flash(kind, seed):
    bpy.ops.mesh.primitive_cube_add(size=2, location=(0.55, 0, 0))
    obj = bpy.context.object
    obj.scale = (1.35, 1, 1)
    bpy.ops.object.transform_apply(scale=True, location=True)
    mat = bpy.data.materials.new('flash')
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    text = bpy.data.texts.new('flash.osl')
    text.write(OSL)
    script = t.nodes.new('ShaderNodeScript')
    script.mode, script.script = 'INTERNAL', text
    out, glow, up = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeMath')
    up.operation = 'MULTIPLY'
    up.inputs[1].default_value = 7
    script.update()
    script.inputs['Kind'].default_value, script.inputs['Seed'].default_value = kind, seed
    glow.inputs['Color'].default_value = (1, 0, 0, 1)
    t.links.new(script.outputs['Heat'], up.inputs[0])
    t.links.new(up.outputs[0], glow.inputs['Strength'])
    t.links.new(glow.outputs[0], out.inputs['Volume'])
    obj.data.materials.append(mat)


# ---------- Chụp ----------

FRONT = dict(size=2.0, pitch=0, lift=0)
SPRITES = {
    'thap': (cross, 128), 'tim': (heart, 96), 'sao': (star5, 128), 'not': (note, 128), 'long': (feather, 128), 'hoa': (petal, 96), 'tuyet': (snow, 128), 'giot': (drop, 96), 'la': (leaf, 96),
    'luc': (chip, 96), 'son': (splat, 128), 'dien': (bolt, 96), 've': (ticket, 128), 'giay': (confetti, 64), 'bong': (bubble, 128), 'manh': (shard, 96), 'chan': (paw, 96), 'len': (arrow, 128), 'da': (rock, 64),
    'vo': (casing, 64), 'vo-ghem': (shotshell, 64),
}
STAGED = {'vom': (dome, 256), 'bang-sau': (lambda: crystals(False), 224), 'bang-truoc': (lambda: crystals(True), 224)}
FLASHES = {f'chop-{name}-{seed}': (lambda kind=kind, seed=seed: flash(kind, seed), 160) for kind, name in enumerate(('dai', 'xoe', 'ngan', 'thap')) for seed in range(3)}


def clear():
    for obj in list(scene.collection.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


def lamp(kind, energy, at, size=2.0, color=(1, 1, 1)):
    data = bpy.data.lights.new('l', kind)
    data.energy, data.color = energy, color
    if kind == 'AREA':
        data.size = size
    obj = bpy.data.objects.new('l', data)
    obj.location = at
    obj.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(obj)


def shoot(name, px, size, pitch=0.0, aim=(0, 0, 0), plain=False):
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale = 'ORTHO', size
    eye = bpy.data.objects.new('c', cam)
    scene.collection.objects.link(eye)
    eye.rotation_euler = (math.pi / 2 - pitch, 0, 0)
    eye.location = Vector(aim) + Vector((0, -math.cos(pitch), math.sin(pitch))) * 10
    scene.camera = eye
    if not plain:
        lamp('AREA', 125, (-2.2, -3.2, 3.4), 2.4)
        lamp('AREA', 42, (3.4, -2.2, 0.6), 2.2, (0.85, 0.92, 1))
        lamp('AREA', 120, (0.6, 2.6, 2.6), 1.6)
    r = scene.render
    r.resolution_x = r.resolution_y = px
    r.filepath = str(OUT / f'{name}.exr')
    bpy.ops.render.render(write_still=True)
    print('XONG', name, flush=True)


scene.render.engine = 'CYCLES'
scene.cycles.device, scene.cycles.shading_system = 'CPU', True
scene.cycles.use_denoising, scene.cycles.denoiser = True, 'OPENIMAGEDENOISE'
scene.cycles.transparent_max_bounces = 24
scene.cycles.volume_step_rate = 0.4
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_depth = '16'
scene.view_settings.view_transform = 'Standard'
world = scene.world = bpy.data.worlds.new('w')
world.use_nodes = True
sky = world.node_tree.nodes['Background'].inputs
for name, (make, px) in {**SPRITES, **STAGED, **FLASHES}.items():
    if ONLY and not any(name.startswith(it) for it in ONLY):
        continue
    clear()
    make()
    if name in STAGED:
        sky[0].default_value, sky[1].default_value = (0.6, 0.8, 1, 1), 0.6
        scene.cycles.samples = 128
        up = Vector((0, math.sin(PITCH), math.cos(PITCH)))
        shoot(name, px, 1.9, PITCH, up * 1.9 * (0.5 - 0.27))
    elif name in FLASHES:
        sky[1].default_value = 0
        scene.cycles.samples = 48
        shoot(name, px, 2.4, 0, (0.72, 0, 0), plain=True)
    else:
        sky[0].default_value, sky[1].default_value = (0.8, 0.86, 1, 1), 0.42
        scene.cycles.samples = 64
        shoot(name, px, 2.0)
