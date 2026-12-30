"""
Các vật 3D bay hoặc rơi ra trong trận: tên lửa, lựu đạn, đạn cối, đoàn tàu liên trường, thùng tiếp tế thả dù,
bao cát, mìn, khúc gỗ thế thân, đĩa bánh dâu, hộp quà rơi ra từ quái và boss, đồng xu, cá mòi và tảng băng của boss. Màu và bóng ở khe kẽ được nướng thẳng vào từng đỉnh, nên không cần ảnh.

    blender -b --factory-startup -P vat.py -- <tệp .glb> [thư mục ảnh xem thử]

Trục theo Blender: z lên trên; mũi tên lửa, đầu đạn và đầu tàu chĩa về −y, tức là +z trên trang web.
Một đơn vị là một ô bàn cờ; gốc của vật đứng đất nằm ở mặt đất, của vật bay nằm ở giữa thân.
"""
import ctypes
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = Path(argv[0]).resolve()
LOOK = Path(argv[1]).resolve() if len(argv) > 1 else None
if sys.platform == 'win32':
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)
TAU = math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(hex_):
    parts = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


class Build:
    """Gom các khối con của một vật; mỗi khối một màu, `glow` là phần tự phát sáng."""

    def __init__(self):
        self.parts = []

    def put(self, bm, color, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.0, steps=2, smooth=True, glow=False, tint=None, water=False):
        if bevel:
            edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > 0.6]
            bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=steps, affect='EDGES', profile=0.6)
        bmesh.ops.transform(bm, matrix=Matrix.LocRotScale(Vector(at), None, None) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*scale, 1)), verts=bm.verts)
        if not water:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.parts.append((bm, rgb(color), smooth, 2 if water else int(glow), tint))

    def box(self, size, color, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.012, cuts=0, **more):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        if cuts:
            bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        self.put(bm, color, at, rot, bevel=bevel, **more)

    def lathe(self, profile, color, at=(0, 0, 0), rot=(0, 0, 0), sides=28, **more):
        """Tiện tròn quanh trục z; `profile` là các cặp (bán kính, độ cao)."""
        bm = bmesh.new()
        rings = []
        for r, z in profile:
            rings.append([bm.verts.new((0, 0, z))] if r < 1e-5 else [bm.verts.new((r * math.cos(k / sides * TAU), r * math.sin(k / sides * TAU), z)) for k in range(sides)])
        for one, two in zip(rings, rings[1:]):
            for k in range(sides):
                q = (k + 1) % sides
                if len(one) == 1:
                    bm.faces.new((one[0], two[k], two[q]))
                elif len(two) == 1:
                    bm.faces.new((one[k], one[q], two[0]))
                else:
                    bm.faces.new((one[k], one[q], two[q], two[k]))
        self.put(bm, color, at, rot, **more)

    def slab(self, points, thick, color, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.004, **more):
        """Tấm phẳng trong mặt xz, dày theo y."""
        bm = bmesh.new()
        front = [bm.verts.new((x, -thick / 2, z)) for x, z in points]
        back = [bm.verts.new((x, thick / 2, z)) for x, z in points]
        bm.faces.new(front)
        bm.faces.new(back[::-1])
        for i in range(len(points)):
            k = (i + 1) % len(points)
            bm.faces.new((front[k], front[i], back[i], back[k]))
        self.put(bm, color, at, rot, bevel=bevel, steps=1, **more)

    def done(self, name, ground=True, near=0.3):
        """Ghép lại, nướng màu và bóng khe kẽ vào đỉnh."""
        whole = bmesh.new()
        spans = []
        for bm, color, smooth, kind, tint in self.parts:
            start = len(whole.verts)
            old = {v: whole.verts.new(v.co) for v in bm.verts}
            for f in bm.faces:
                try:
                    face = whole.faces.new([old[v] for v in f.verts])
                except ValueError:
                    continue
                face.smooth = smooth
                face.material_index = kind
            whole.verts.ensure_lookup_table()
            spans.append((start, len(whole.verts), color, kind == 1, tint))
            bm.free()
        whole.normal_update()
        tree = BVHTree.FromBMesh(whole)
        rnd = random.Random(4)
        rays = []
        for i in range(56):
            a, z = i * 2.399963, math.sqrt((i + 0.5) / 56)
            rays.append(Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)))
        shade = {}
        for v in whole.verts:
            n = v.normal
            turn = Vector((0, 0, 1)).rotation_difference(n)
            blocked = 0.0
            for ray in rays:
                way = turn @ ray
                start = v.co + n * 0.003
                hit = tree.ray_cast(start, way, near)
                if hit[0] is not None:
                    blocked += 1 - hit[3] / near
                elif ground and way.z < -1e-3 and start.z / -way.z < near:
                    blocked += (1 - start.z / -way.z / near) * 0.8
            shade[v.index] = max(0, 1 - blocked / len(rays) * 1.35)
        paint = whole.verts.layers.float_color.new('Color')
        for start, end, color, glow, tint in spans:
            for i in range(start, end):
                v = whole.verts[i]
                base = tint(v.co) if tint else color
                k = 1 if glow else 0.36 + 0.64 * shade[v.index]
                # Chỗ khuất ngả tím chứ không xám, cho hợp với màu của sân đấu
                cool = 0 if glow else (1 - shade[v.index]) * 0.16
                v[paint] = (base[0] * k * (1 - cool * 0.3), base[1] * k * (1 - cool), base[2] * k * (1 + cool * 0.4), 1)
        mesh = bpy.data.meshes.new(name)
        whole.to_mesh(mesh)
        whole.free()
        for key in MATERIALS:
            mesh.materials.append(MATERIALS[key])
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        print(name, len(mesh.vertices), 'đỉnh', flush=True)
        return obj


def material(name, glow=False, water=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    t = mat.node_tree
    b = t.nodes['Principled BSDF']
    color = t.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Color'
    t.links.new(color.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6
    if glow:
        t.links.new(color.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 1
    if water:
        b.inputs['Roughness'].default_value = 0.22
    return mat


MATERIALS = {'Vat': material('Vat'), 'VatSang': material('VatSang', glow=True), 'VatNuoc': material('VatNuoc', water=True)}
FORWARD = (math.pi / 2, 0, 0)  # trục z của khối tiện nằm xuống, đầu nhọn về −y


def arc(r, a, b, many, z=0.0, squash=1.0):
    return [(r * math.cos(a + (b - a) * i / many), z + r * squash * math.sin(a + (b - a) * i / many)) for i in range(many + 1)]


def rocket():
    b = Build()
    k = dict(rot=FORWARD, sides=22)
    b.lathe([(0, -0.17), (0.032, -0.17), (0.036, -0.15), (0.036, 0.06)], '#eef0f6', **k)
    b.lathe([(0.0365, 0.0), (0.0375, 0.0), (0.0375, 0.03), (0.0365, 0.03)], '#ff5a4a', **k)
    b.lathe([(0.0365, -0.12), (0.0375, -0.12), (0.0375, -0.105), (0.0365, -0.105)], '#3b3f57', **k)
    b.lathe([(0.036, 0.06), (0.05, 0.075), (0.052, 0.1), (0.044, 0.14), (0.026, 0.175), (0.012, 0.19), (0, 0.194)], '#ff5a4a', **k)
    b.lathe([(0.0505, 0.082), (0.0535, 0.082), (0.0535, 0.093), (0.0505, 0.093)], '#ffd45e', **k)
    b.lathe([(0.024, -0.2), (0.03, -0.2), (0.026, -0.168), (0, -0.168)], '#3b3f57', **k)
    for i in range(4):
        b.slab([(0.03, 0), (0.088, -0.03), (0.088, -0.075), (0.03, -0.06)], 0.007, '#3b3f57', at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0015)
        bm = b.parts[-1][0]
        # Tấm dựng trong mặt xz: xoay z nằm dọc thân rồi quay quanh thân
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(i * TAU / 4 + TAU / 8, 4, 'Y') @ Matrix.Translation((0, 0.105, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    b.done('ten-lua', ground=False, near=0.12)


def grenade():
    b = Build()
    k = dict(rot=FORWARD, sides=22)
    b.lathe([(0, -0.075), (0.04, -0.075), (0.045, -0.068), (0.045, -0.02), (0.041, -0.016)], '#e0b04a', **k)
    b.lathe([(0.041, -0.016), (0.046, -0.012), (0.046, 0.022), (0.043, 0.026)], '#4a5a58', **k)
    b.lathe([(0.043, 0.026), (0.042, 0.045), (0.034, 0.068), (0.019, 0.083), (0, 0.088)], '#ffffff', **k)
    b.done('luu-dan', ground=False, near=0.08)


def shell():
    b = Build()
    k = dict(rot=FORWARD, sides=24)
    b.lathe([(0.018, -0.2), (0.022, -0.13), (0.052, -0.05), (0.066, 0.02), (0.062, 0.08), (0.042, 0.14), (0.024, 0.165)], '#5b6785', **k)
    b.lathe([(0.0665, 0.012), (0.0685, 0.012), (0.0685, 0.034), (0.0665, 0.034)], '#ffd45e', **k)
    b.lathe([(0.024, 0.165), (0.026, 0.17), (0.018, 0.205), (0, 0.212)], '#ff6a4a', **k)
    b.lathe([(0, -0.215), (0.02, -0.215), (0.02, -0.19)], '#30364d', **k)
    for i in range(6):
        b.slab([(0.012, 0.0), (0.06, -0.01), (0.06, -0.06), (0.012, -0.06)], 0.006, '#30364d', bevel=0.0015)
        bm = b.parts[-1][0]
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(i * TAU / 6, 4, 'Y') @ Matrix.Translation((0, 0.155, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    b.done('dan-coi', ground=False, near=0.12)


def carriage(head):
    """Toa tàu liên trường: thân trắng, sọc xanh ngọc, cửa kính sáng đèn; toa đầu có mũi vát và đèn pha."""
    b = Build()
    L, W, H, base = 0.94, 0.44, 0.44, 0.1
    white, teal, navy, glass = '#f3f7fb', '#33b7d8', '#26355e', '#ffe9b0'

    def body(z0, z1, color, grow=0.0, roof=False):
        """Mặt cắt hình thang bo tròn chạy dọc theo thân; đầu tàu thót dần về mũi."""
        bm = bmesh.new()
        rows = []
        many = 9 if head else 1
        for i in range(many + 1):
            t = i / many
            y = L / 2 - t * L
            nose = max(0, (t - 0.6) / 0.4) if head else 0
            half = (W / 2 + grow) * (1 - 0.34 * nose ** 1.9)
            top = z1 - (z1 - base) * 0.42 * nose ** 1.8 * ((z1 - base) / H)
            low = z0 - (z0 - base) * 0.42 * nose ** 1.8 * ((z0 - base) / H)
            y -= 0.0
            if roof:
                cut = [(-half, low), (half, low), (half * 0.98, low + (top - low) * 0.35), (half * 0.78, low + (top - low) * 0.85), (half * 0.4, top), (-half * 0.4, top), (-half * 0.78, low + (top - low) * 0.85), (-half * 0.98, low + (top - low) * 0.35)]
            else:
                cut = [(-half, low), (half, low), (half, top), (-half, top)]
            rows.append([bm.verts.new((x, y, z)) for x, z in cut])
        for one, two in zip(rows, rows[1:]):
            for k in range(len(one)):
                q = (k + 1) % len(one)
                bm.faces.new((one[k], one[q], two[q], two[k]))
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
        b.put(bm, color, smooth=False)

    body(base, base + 0.1, navy, -0.012)
    body(base + 0.09, base + 0.17, teal, 0.004)
    body(base + 0.17, base + 0.33, white)
    body(base + 0.33, base + H, white, 0.0, roof=True)
    b.box((W * 0.62, L * 0.8 if not head else L * 0.45, 0.035), '#c3d2de', (0, 0 if not head else 0.18, base + H + 0.006), bevel=0.01)
    for side in (-1, 1):
        for i in range(5 if not head else 3):
            y = (0.34 - i * 0.17)
            b.box((0.012, 0.11, 0.1), navy, (side * (W / 2 + 0.0005), y, base + 0.25), bevel=0.0)
            b.box((0.012, 0.092, 0.082), glass, (side * (W / 2 + 0.004), y, base + 0.25), bevel=0.0, glow=True)
        for y in (-0.28, 0.28):
            b.lathe([(0, -0.012), (0.066, -0.012), (0.074, 0), (0.066, 0.02), (0, 0.02)], '#3a3f55', at=(side * (W / 2 - 0.045), y, 0.074), rot=(0, math.pi / 2 * side, 0), sides=18, bevel=0)
    if head:
        # Kính lái và đèn pha ở mũi
        b.slab([(-0.115, 0.0), (0.115, 0.0), (0.09, 0.1), (-0.09, 0.1)], 0.02, navy, at=(0, -0.388, base + 0.322), rot=(-1.02, 0, 0))
        for side in (-1, 1):
            b.lathe([(0, 0), (0.026, 0), (0.026, 0.014), (0, 0.018)], '#fffbe0', at=(side * 0.098, -0.469, base + 0.13), rot=FORWARD, sides=14, glow=True)
        b.box((0.24, 0.03, 0.03), teal, (0, -0.47, base + 0.06), bevel=0.008)
    b.box((0.06, 0.07, 0.04), '#3a3f55', (0, L / 2 + 0.02, base + 0.05), bevel=0.006)
    b.done('tau-dau' if head else 'tau-toa', near=0.2)


def crate():
    b = Build()
    s = 0.36
    b.box((s, s, s), '#4db4f5', (0, 0, s / 2 + 0.01), bevel=0, cuts=7)
    for x in (-1, 1):
        for y in (-1, 1):
            b.box((0.055, 0.055, s + 0.03), '#f4f8fc', (x * (s / 2 - 0.01), y * (s / 2 - 0.01), s / 2 + 0.01), bevel=0.012)
    for z in (0.028, s - 0.008):
        for x, y, w, d in ((0, 1, s, 0.05), (0, -1, s, 0.05), (1, 0, 0.05, s), (-1, 0, 0.05, s)):
            b.box((w, d, 0.05), '#f4f8fc', (x * (s / 2 - 0.006), y * (s / 2 - 0.006), z), bevel=0.01)
    plus = [(-0.032, 0.1), (0.032, 0.1), (0.032, 0.032), (0.1, 0.032), (0.1, -0.032), (0.032, -0.032), (0.032, -0.1), (-0.032, -0.1), (-0.032, -0.032), (-0.1, -0.032), (-0.1, 0.032), (-0.032, 0.032)]
    for i in range(4):
        turn = i * TAU / 4
        b.slab(plus, 0.016, '#7dffc4', at=(math.sin(turn) * (s / 2 + 0.004), -math.cos(turn) * (s / 2 + 0.004), s / 2 + 0.01), rot=(0, 0, turn), bevel=0.003, glow=True)
    b.lathe([(0, 0), (0.05, 0), (0.05, 0.012), (0.03, 0.016), (0, 0.016)], '#ffd45e', at=(0, 0, s + 0.03), sides=16)
    b.done('thung', near=0.16)


def chute():
    """Chiếc dù tám múi trắng xanh cùng các dây treo."""
    b = Build()
    for i in range(8):
        bm = bmesh.new()
        rows = []
        for k in range(9):
            t = k / 8
            a0, a1 = i / 8 * TAU, (i + 1) / 8 * TAU
            line = []
            for j in range(7):
                u = j / 6
                a = a0 + (a1 - a0) * u
                # Mỗi múi phồng ra ngoài, mép dưới lượn sóng
                puff = 1 + 0.1 * math.sin(u * math.pi) * math.sin(t * math.pi / 2)
                r = 0.44 * math.sin(t * math.pi / 2 * 1.06) * puff
                z = 0.86 + 0.25 * math.cos(t * math.pi / 2 * 1.06) + 0.035 * math.sin(u * math.pi) * t ** 3
                line.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rows.append(line)
        for one, two in zip(rows, rows[1:]):
            for j in range(6):
                bm.faces.new((one[j], one[j + 1], two[j + 1], two[j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        b.put(bm, '#f7fbff' if i % 2 else '#4aa8e8')
        a = i / 8 * TAU
        way = Vector((math.cos(a) * 0.435, math.sin(a) * 0.435, 0.845))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, segments=4, radius1=0.004, radius2=0.004, depth=(way - Vector((0, 0, 0.4))).length)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((way + Vector((0, 0, 0.4))) / 2) @ (way - Vector((0, 0, 0.4))).to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
        b.put(bm, '#dfe6f2')
    b.done('du', ground=False, near=0.2)


def sandbags():
    b = Build()
    rnd = random.Random(8)
    for row, (z, spots) in enumerate(((0.07, (-0.31, -0.1, 0.11, 0.32)), (0.175, (-0.2, 0.0, 0.21)), (0.275, (-0.1, 0.11)))):
        for x in spots:
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1)
            bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5, use_grid_fill=True)
            seed = Vector((rnd.random() * 9, rnd.random() * 9, 0))
            for v in bm.verts:
                p = v.co * 2
                # Khối vuông vê tròn, hai đầu túm lại như bao buộc miệng
                q = Vector([math.copysign(abs(c) ** 0.9, c) for c in p])
                q = q.lerp(q.normalized() * 1.12, 0.55)
                pinch = 1 - 0.42 * max(0, abs(q.x) - 0.72)
                v.co = Vector((q.x * 0.128, q.y * 0.086 * pinch, q.z * 0.062 * pinch))
                v.co *= 1 + 0.09 * noise.noise(v.co * 16 + seed)
            b.put(bm, rnd.choice(['#d9bf8e', '#cfb27e', '#e2ca9c']), at=(x + rnd.uniform(-0.01, 0.01), rnd.uniform(-0.015, 0.015), z), rot=(rnd.uniform(-0.06, 0.06), rnd.uniform(-0.05, 0.05), rnd.uniform(-0.12, 0.12)))
            b.box((0.022, 0.03, 0.02), '#b8935a', (x + 0.137, 0, z), (0, 0.3, 0), bevel=0.006)
    b.done('bao-cat', near=0.14)


def mine():
    b = Build()
    b.lathe([(0, 0), (0.2, 0), (0.215, 0.012), (0.205, 0.04), (0.16, 0.062), (0.1, 0.07), (0, 0.072)], '#4a4468', sides=36)
    b.lathe([(0.162, 0.058), (0.174, 0.055), (0.17, 0.068), (0.158, 0.07)], '#ff7fa8', sides=36)
    for i in range(6):
        a = i / 6 * TAU
        b.box((0.05, 0.03, 0.02), '#2f2a48', (math.cos(a) * 0.19, math.sin(a) * 0.19, 0.036), (0, 0, a), bevel=0.005)
    b.lathe([(0.072, 0.068), (0.078, 0.08), (0.066, 0.086), (0.05, 0.08)], '#2f2a48', sides=24)
    b.lathe([(0.05, 0.07)] + [(0.05 * math.cos(t / 6 * math.pi / 2), 0.074 + 0.045 * math.sin(t / 6 * math.pi / 2)) for t in range(7)], '#ff4d6d', sides=20, glow=True)
    b.done('min', near=0.1)


def log():
    b = Build()

    def bark(co):
        n = noise.noise(Vector((math.atan2(co.y, co.x) * 3.4, co.z * 2.2, 1))) * 0.5 + 0.5
        a, c = rgb('#6d4527'), rgb('#a8764a')
        return tuple(x + (y - x) * n for x, y in zip(a, c))
    bm = bmesh.new()
    rings = []
    for i in range(15):
        z = i / 14 * 0.62
        ring = []
        for k in range(40):
            a = k / 40 * TAU
            r = 0.15 + 0.012 * math.sin(a * 11 + z * 4) + 0.018 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, z * 3))) + 0.03 * max(0, 0.08 - z) / 0.08
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for one, two in zip(rings, rings[1:]):
        for k in range(40):
            bm.faces.new((one[k], one[(k + 1) % 40], two[(k + 1) % 40], two[k]))
    b.put(bm, '#8a5a34', tint=bark)
    # Mặt cắt có vân gỗ tròn
    for i, r in enumerate((0.15, 0.118, 0.1, 0.07, 0.052, 0.026)):
        b.lathe([(0, 0), (r, 0), (r * 0.99, 0.006), (0, 0.006)], '#f0cf9e' if i % 2 == 0 else '#d3a566', at=(0, 0, 0.612 + i * 0.003), sides=30)
    b.lathe([(0.0, -0.06), (0.036, -0.06), (0.032, 0.05), (0, 0.055)], '#8a5a34', at=(0.16, -0.02, 0.36), rot=(0, 1.05, 0.2), sides=12)
    b.lathe([(0, 0), (0.028, 0), (0, 0.004)], '#e8c48e', at=(0.206, -0.01, 0.386), rot=(0, 1.05, 0.2), sides=12)
    # Lá bùa giấy dán phía trước
    b.slab([(-0.048, -0.1), (0.048, -0.1), (0.048, 0.1), (-0.048, 0.1)], 0.006, '#fffaf0', at=(-0.02, -0.168, 0.33), rot=(0.02, 0.08, -0.1), bevel=0)
    b.slab([(-0.012, -0.07), (0.012, -0.07), (0.012, 0.07), (-0.012, 0.07)], 0.004, '#e8453c', at=(-0.02, -0.173, 0.33), rot=(0.02, 0.08, -0.1), bevel=0)
    b.slab([(-0.034, -0.01), (0.034, -0.01), (0.034, 0.012), (-0.034, 0.012)], 0.004, '#e8453c', at=(-0.019, -0.174, 0.36), rot=(0.02, 0.08, -0.1), bevel=0)
    b.done('go', near=0.16)


def cake():
    b = Build()
    b.lathe([(0, 0), (0.12, 0), (0.2, 0.014), (0.245, 0.032), (0.25, 0.04), (0.236, 0.038), (0.19, 0.022), (0, 0.016)], '#a9dcff', sides=44)
    for z, h, color in ((0.018, 0.05, '#ffe2a8'), (0.068, 0.014, '#ff8fb4'), (0.082, 0.05, '#ffe2a8')):
        b.lathe([(0, 0), (0.15, 0), (0.152, h * 0.3), (0.15, h), (0, h)], color, at=(0, 0, z), sides=36)
    # Lớp kem phủ chảy xuống thành
    bm = bmesh.new()
    rows = []
    for t in range(7):
        ring = []
        for k in range(60):
            a = k / 60 * TAU
            drip = 0.03 + 0.024 * max(0, math.sin(a * 7)) ** 1.5 + 0.012 * math.sin(a * 3 + 1)
            r, z = [(0.0001, 0.152), (0.08, 0.153), (0.135, 0.15), (0.158, 0.138), (0.163, 0.12), (0.163, 0.132 - drip), (0.153, 0.128 - drip)][t]
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rows.append(ring)
    for one, two in zip(rows, rows[1:]):
        for k in range(60):
            bm.faces.new((one[k], one[(k + 1) % 60], two[(k + 1) % 60], two[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
    b.put(bm, '#fffdfa')
    for i in range(8):
        a = i / 8 * TAU
        b.lathe([(0.026, 0), (0.028, 0.008), (0.018, 0.022), (0.006, 0.034), (0, 0.036)], '#ffffff', at=(math.cos(a) * 0.115, math.sin(a) * 0.115, 0.15), sides=12)
    seedy = lambda co: rgb('#ffd98a') if noise.noise(co * 95) > 0.42 else rgb('#f2324f')
    for x, y, z, tilt in ((0, 0, 0.165, 0), (0.05, 0.03, 0.156, 0.5), (-0.045, 0.035, 0.156, -0.5), (0.002, -0.052, 0.156, 0.1)):
        b.lathe([(0, 0), (0.022, 0.002), (0.036, 0.016), (0.034, 0.034), (0.02, 0.058), (0.006, 0.072), (0, 0.073)], '#f2324f', at=(x, y, z), rot=(0, tilt * 0.4, 0), sides=18, tint=seedy)
    b.done('banh', near=0.09)


def breaker():
    """Con sóng cuộn dài hết bề ngang bàn cờ, đổ về phía −y; lưng sóng thoải dần. Phần đuôi tan vào mặt sân là do trang web vẽ mờ đi."""
    b = Build()
    rnd = random.Random(21)
    wide, across, step = 8.6, 240, 4
    # Mặt cắt từ đuôi lưng sóng, qua ngọn, cuộn vào lòng rồi ra chân sóng: (y, z, độ trắng của bọt)
    cut = [(2.7, 0.012, 0.1), (2.2, 0.03, 0.12), (1.75, 0.065, 0.1), (1.35, 0.13, 0.05), (1.02, 0.225, 0), (0.75, 0.345, 0), (0.53, 0.475, 0), (0.34, 0.6, 0.04), (0.17, 0.705, 0.16),
           (0.0, 0.772, 0.42), (-0.16, 0.79, 0.8), (-0.3, 0.752, 1), (-0.41, 0.672, 1), (-0.465, 0.575, 1), (-0.45, 0.5, 0.95), (-0.4, 0.49, 0.6), (-0.32, 0.54, 0.25), (-0.21, 0.585, 0.06),
           (-0.09, 0.575, 0), (0.0, 0.51, 0), (0.045, 0.41, 0), (0.04, 0.3, 0.04), (-0.015, 0.2, 0.14), (-0.115, 0.12, 0.4), (-0.25, 0.068, 0.85), (-0.4, 0.05, 1), (-0.53, 0.035, 1), (-0.63, 0.008, 1)]
    fine = []
    for i in range((len(cut) - 1) * step + 1):
        k = min(i // step, len(cut) - 2)
        t = i / step - k
        p0, p1, p2, p3 = (Vector(cut[max(0, min(len(cut) - 1, k + d))]) for d in (-1, 0, 1, 2))
        fine.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    bm = bmesh.new()
    rows, paint = [], {}
    deep, mid, thin, white = (Vector(rgb(c)) for c in ('#0a5fae', '#1493d2', '#5fdfe2', '#ffffff'))
    lip, toe = [], []
    for i in range(across + 1):
        x = (i / across - 0.5) * wide
        edge = max(0, min(1, (0.5 * wide - abs(x)) / 1.1))
        edge = edge * edge * (3 - 2 * edge)
        tall = (0.36 + 0.84 * edge) * (1 + 0.2 * noise.noise(Vector((x * 0.55, 3, 0))) + 0.07 * noise.noise(Vector((x * 1.9, 7, 0))))
        curl = (0.55 + 0.45 * edge) * (1 + 0.35 * noise.noise(Vector((x * 0.8, 11, 0))))
        sway = 0.3 * noise.noise(Vector((x * 0.4, 17, 0))) + 0.28 * (1 - edge)
        row = []
        for k, (y, z, foam) in enumerate(fine):
            y2 = y * (curl if y < 0 else 1) + sway * max(0, 1 - max(0, y) / 2.4)
            z2 = max(0.004, z * tall)
            bump = noise.noise(Vector((x * 3.2, y * 3.2, z * 4))) * 0.03 + noise.noise(Vector((x * 8, y * 8, z * 8))) * 0.016 * (0.3 + max(0, foam))
            v = bm.verts.new((x, y2 + bump, max(0.004, z2 + bump * min(1, z * 5))))
            row.append(v)
            # Vân bọt trắng kéo dài trên lưng sóng và lòng sóng
            far = y if k < 10 * step else 0.4 + z
            bend = noise.noise(Vector((x * 1.6, far * 1.6, 5))) * 0.55
            lace = max(1 - abs(noise.noise(Vector(((x + bend) * 2.5, (far + bend) * 1.7, 2)))) * 9, 0.7 - abs(noise.noise(Vector(((x - bend) * 5, far * 3.4, 9)))) * 7)
            web = max(0, min(1, lace)) * (0.7 if k < 10 * step else 0.35)
            f = max(0, min(1, foam + 0.45 * noise.noise(Vector((x * 5, y * 5, z * 5))) * (1 if 0.05 < foam < 0.95 else 0.2)))
            f = max(f, web)
            light = max(0, min(1, z / 0.72))
            body = deep.lerp(mid, min(1, light * 1.7)).lerp(thin, max(0, light - 0.45) * 1.5)
            c = body.lerp(white, f)
            paint[tuple(round(q, 4) for q in v.co)] = tuple(c)
            if k == 12 * step:
                lip.append((v.co.copy(), tall))
            if k == 25 * step:
                toe.append((v.co.copy(), tall))
        rows.append(row)
    for one, two in zip(rows, rows[1:]):
        for k in range(len(fine) - 1):
            bm.faces.new((one[k], two[k], two[k + 1], one[k + 1]))
    bm.normal_update()
    if rows[across // 2][6].normal.z < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    b.put(bm, '#1fa9dc', water=True, tint=lambda co: paint[tuple(round(q, 4) for q in co)])

    # Từng búi bọt trắng ở mép sóng và dưới chân sóng
    def puff(at, size):
        lump = bmesh.new()
        bmesh.ops.create_icosphere(lump, subdivisions=2, radius=1)
        seed = Vector((rnd.random() * 50, rnd.random() * 50, 0))
        for v in lump.verts:
            v.co *= 1 + 0.3 * noise.noise(v.co * 1.7 + seed)
        low, high = Vector(rgb('#a9dcf6')), Vector(rgb(rnd.choice(['#ffffff', '#fbfeff', '#f1fbff'])))
        # Bọt tự sáng, chỉ ngả xanh ở phía dưới; để đèn chiếu vào thì trông như sỏi
        b.put(lump, '#ffffff', at=at, scale=(size * 1.35, size * 1.1, size * 0.9), glow=True, tint=lambda co: tuple(low.lerp(high, max(0, min(1, 0.72 + (co.z - at.z) / size * 0.5)))))

    for i in range(0, across + 1):
        co, tall = lip[i]
        if rnd.random() < 0.75:
            s = rnd.uniform(0.035, 0.11) * rnd.uniform(0.6, 1) * (0.5 + 0.5 * tall)
            puff(co + Vector((rnd.uniform(-0.02, 0.02), rnd.uniform(-0.03, 0.08), rnd.uniform(-0.03, 0.05))), s)
        co, tall = toe[i]
        for _ in range(1 + (rnd.random() < 0.6)):
            s = rnd.uniform(0.04, 0.13) * rnd.uniform(0.6, 1) * (0.45 + 0.55 * tall)
            puff(co + Vector((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.16, 0.12), s * 0.4)), s)
    b.done('song', ground=False, near=0.22)


def gift():
    """Hộp quà rơi ra từ quái và boss: hộp trắng, nắp hồng, dải ruy băng vàng thắt nơ."""
    b = Build()
    b.box((0.34, 0.34, 0.24), '#fdf6fb', at=(0, 0, 0.12), bevel=0.022, steps=3)
    b.box((0.39, 0.39, 0.09), '#ff8fb8', at=(0, 0, 0.275), bevel=0.024, steps=3)
    for turn in (0, math.pi / 2):
        b.box((0.075, 0.346, 0.236), '#ffd45e', at=(0, 0, 0.121), rot=(0, 0, turn), bevel=0.008)
        b.box((0.078, 0.397, 0.095), '#ffd45e', at=(0, 0, 0.276), rot=(0, 0, turn), bevel=0.012)
    # Nơ: bốn cánh tròn và hai đuôi rủ, ở giữa là nút thắt
    for i in range(4):
        a = i / 4 * TAU + TAU / 8
        bm = bmesh.new()
        rings = []
        for t in range(13):
            turn = t / 12 * TAU
            rings.append([bm.verts.new((0.088 - 0.088 * math.cos(turn), side * (0.022 + 0.022 * math.sin(turn / 2)), 0.062 * math.sin(turn) * (1 - 0.35 * math.cos(turn)))) for side in (-1, 1)])
        for one, two in zip(rings, rings[1:]):
            bm.faces.new((one[0], one[1], two[1], two[0]))
        bmesh.ops.solidify(bm, geom=bm.faces, thickness=0.014)
        b.put(bm, '#fff3a6', at=(0, 0, 0.352), rot=(0, -0.42, a))
    b.lathe([(0, -0.03), (0.026, -0.022), (0.036, 0), (0.026, 0.022), (0, 0.03)], '#fff0b0', at=(0, 0, 0.352), sides=18)
    b.done('hop-qua', near=0.14)


def coin():
    """Đồng xu khổng lồ của Goz, đứng nghiêng cạnh để lăn đi; mặt có hình ngôi sao."""
    b = Build()
    k = dict(rot=(math.pi / 2, 0, math.pi / 2), sides=40)
    b.lathe([(0, -0.028), (0.2, -0.028), (0.205, -0.036), (0.24, -0.036), (0.25, -0.024), (0.25, 0.024), (0.24, 0.036), (0.205, 0.036), (0.2, 0.028), (0, 0.028)], '#ffc62e', **k)
    star = [((0.145 if i % 2 == 0 else 0.062) * math.sin(i / 10 * TAU), (0.145 if i % 2 == 0 else 0.062) * math.cos(i / 10 * TAU)) for i in range(10)]
    b.slab(star, 0.074, '#fff2b8', rot=(0, 0, math.pi / 2), bevel=0.006)
    b.done('dong-xu', ground=False, near=0.1)


def sardine():
    """Tên lửa cá mòi của KAITEN: thân thon lưng xanh bụng bạc, đuôi xòe, luồng lửa phụt ở đuôi do trang web vẽ thêm."""
    b = Build()
    back, belly = rgb('#3d6fa8'), rgb('#eef5fb')

    def skin(co):
        k = min(1, max(0, (co.z + 0.012) / 0.03))
        return tuple(belly[i] * (1 - k) + back[i] * k for i in range(3))

    bm = bmesh.new()
    profile = [(0, 0.24), (0.026, 0.222), (0.05, 0.18), (0.068, 0.11), (0.07, 0.03), (0.056, -0.07), (0.034, -0.15), (0.016, -0.2), (0, -0.204)]
    rings = [[bm.verts.new((0, -y, 0))] if r < 1e-5 else [bm.verts.new((0.72 * r * math.cos(i / 24 * TAU), -y, r * math.sin(i / 24 * TAU))) for i in range(24)] for r, y in profile]
    for one, two in zip(rings, rings[1:]):
        for i in range(24):
            q = (i + 1) % 24
            bm.faces.new((one[0], two[i], two[q]) if len(one) == 1 else (one[i], one[q], two[0]) if len(two) == 1 else (one[i], one[q], two[q], two[i]))
    b.put(bm, '#8fb6d8', tint=skin)
    side = dict(rot=(0, 0, math.pi / 2))
    b.slab([(0.18, 0), (0.29, 0.1), (0.262, 0), (0.29, -0.1)], 0.012, '#35608f', bevel=0.002, **side)
    b.slab([(-0.03, 0.06), (0.05, 0.115), (0.075, 0.105), (0.06, 0.055)], 0.01, '#35608f', bevel=0.002, **side)
    b.slab([(-0.02, -0.06), (0.04, -0.105), (0.06, -0.055)], 0.01, '#5f8fc0', bevel=0.002, **side)
    for s in (-1, 1):
        b.lathe([(0, 0.012), (0.012, 0.009), (0.017, 0), (0.017, -0.01)], '#ffffff', at=(s * 0.031, -0.182, 0.014), rot=(0, s * math.pi / 2, 0), sides=16)
        b.lathe([(0, 0.017), (0.008, 0.014), (0.01, 0.004)], '#1b2238', at=(s * 0.031, -0.184, 0.014), rot=(0, s * math.pi / 2, 0), sides=14)
        b.slab([(0, 0), (0.07, 0.018), (0.06, -0.022)], 0.006, '#7fb0d8', at=(s * 0.05, -0.05, -0.01), rot=(0, s * 0.5, math.pi / 2), bevel=0.001)
    b.done('ca-moi', ground=False, near=0.1)


def berg():
    """Tảng băng của Geburah: khối đa diện sắc cạnh, đỉnh trắng, chân xanh ngả tím."""
    b = Build()
    rnd = random.Random(11)

    def frost(co):
        k = min(1, max(0, co.z / 0.95))
        low, high = rgb('#5fb4ec'), rgb('#f4fdff')
        return tuple(low[i] * (1 - k) + high[i] * k for i in range(3))

    for x, y, r, h, lean in ((0, 0, 0.3, 1.05, 0.05), (0.26, 0.1, 0.19, 0.66, 0.3), (-0.25, 0.06, 0.2, 0.74, -0.26), (0.05, -0.25, 0.17, 0.5, 0.12), (-0.12, -0.2, 0.13, 0.36, -0.3), (0.16, -0.14, 0.12, 0.42, 0.34)):
        bm = bmesh.new()
        sides = 6
        rings = []
        for k, (wide, up) in enumerate(((1, 0), (1.06, 0.3), (0.82, 0.68), (0.34, 0.92))):
            rings.append([bm.verts.new((r * wide * rnd.uniform(0.86, 1.14) * math.cos(i / sides * TAU + k * 0.12), r * wide * rnd.uniform(0.86, 1.14) * math.sin(i / sides * TAU + k * 0.12), h * up + (rnd.uniform(-0.03, 0.03) if k else 0))) for i in range(sides)])
        top = bm.verts.new((rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), h))
        for one, two in zip(rings, rings[1:]):
            for i in range(sides):
                bm.faces.new((one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]))
        for i in range(sides):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % sides], top))
        b.put(bm, '#bfe8ff', at=(x, y, 0), rot=(0, lean, 0), bevel=0.012, steps=1, smooth=False, tint=frost)
    b.done('tang-bang', near=0.22)


for make in (rocket, grenade, shell, lambda: carriage(True), lambda: carriage(False), crate, chute, sandbags, mine, log, cake, breaker, gift, coin, sardine, berg):
    make()

OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_apply=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False, export_materials='EXPORT', export_animations=False, export_skins=False, export_morph=False)
print('XONG', OUT, round(OUT.stat().st_size / 1024), 'KB', flush=True)

if LOOK:
    LOOK.mkdir(parents=True, exist_ok=True)
    things = list(scene.collection.objects)
    scene.render.engine = 'CYCLES'
    scene.cycles.device, scene.cycles.samples = 'CPU', 32
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    world = scene.world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.8, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    sun = bpy.data.lights.new('s', 'SUN')
    sun.energy = 2.6
    lamp = bpy.data.objects.new('s', sun)
    lamp.rotation_euler = (0.7, 0.3, 0)
    scene.collection.objects.link(lamp)
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    eye = bpy.data.objects.new('c', cam)
    scene.collection.objects.link(eye)
    scene.camera = eye
    scene.render.resolution_x = scene.render.resolution_y = 320
    for obj in things:
        for it in things:
            it.hide_render = it is not obj
        corners = [Vector(c) for c in obj.bound_box]
        middle = sum(corners, Vector()) / 8
        way = Vector((0.75, -1, 0.95)).normalized()
        eye.rotation_euler = way.to_track_quat('Z', 'Y').to_euler()
        eye.location = middle + way * 6
        cam.ortho_scale = max((c - middle).length for c in corners) * 2.1
        scene.render.filepath = str(LOOK / f'{obj.name}.png')
        bpy.ops.render.render(write_still=True)
