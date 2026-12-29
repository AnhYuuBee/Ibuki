"""
Dựng sân đấu của Cờ Kivotos bằng Blender (gói bpy 4.5) rồi xuất ảnh nền. Mỗi sân là một thư mục cạnh tệp này:
canh.py tả cảnh, bay-wide.py và bay-tall.py xếp đồ cho màn ngang và màn dọc.

Máy quay của bàn cờ đứng yên nên cả cảnh được tính sáng sẵn thành ảnh, lúc chơi gần như không tốn gì.
Góc máy ở đây phải khớp POSE trong src/lib/client/arena.ts.

    python dung.py shittim|cafe|ibuki wide|tall <thư mục ra> [--scale 0.33] [--samples 48] [--off | --mask | --depth | --atlas]

Trục tọa độ viết theo three.js: x sang phải, y lên trên, z về phía người xem.
"""
import argparse
import ctypes
import json
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent
args = argparse.ArgumentParser()
args.add_argument('theme')
args.add_argument('layout', choices=['wide', 'tall'])
args.add_argument('out')
args.add_argument('--scale', type=float, default=1)
args.add_argument('--samples', type=int, default=96)
args.add_argument('--off', action='store_true', help='tắt đèn, để so ra phần sáng của đèn')
args.add_argument('--mask', action='store_true', help='chỉ xem chỗ nào là mặt sàn, và ghi vị trí đèn cùng tách nóng cho trang web')
args.add_argument('--depth', action='store_true', help='đồ vật nhô ra trước mặt sàn bao xa, để nhân vật chạy trên sân biết lúc nào bị che')
args.add_argument('--atlas', action='store_true', help='các món rời trong SPRITES của cảnh, mỗi món một ô, nền trong suốt')
args.add_argument('--crop', type=float, nargs=4, help='chỉ dựng một phần: trái dưới phải trên, từ 0 tới 1')
A = args.parse_args(sys.argv[1:])
HERE = ROOT / A.theme
if sys.platform == 'win32':
    # Dựng mất cả tiếng nên nhường máy cho việc khác
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x40)

# Khung nhìn tính theo tan của góc lệch so với trục máy: trái phải, trên, dưới
POSE = {
    'wide': dict(pitch=46, d=16.44, look=0.69, x=0.88, top=0.37, bottom=-0.48),
    'tall': dict(pitch=60, d=22.0, look=0.71, x=0.47, top=0.40, bottom=-0.59),
}[A.layout]
DENSITY = 1700  # số điểm ảnh cho một đơn vị tan
COLS, ROWS, BENCH = 7, 4, 9
BACK_Z = (ROWS * 2 - 1) / 2 * 0.866
LAYOUT = {'wide': dict(x=4.78, z=2.3, bench=BACK_Z + 1.32), 'tall': dict(x=1.15, z=BACK_Z + 1.05, bench=BACK_Z + 2.08)}[A.layout]
WATER = -0.62
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection


def P(x, y, z):
    return Vector((x, -z, y))


# ---------------------------------------------------------------- vật liệu

def rgb(hexa, k=1.0):
    h = hexa.lstrip('#')
    return tuple(k * ((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))) + (1,)


class Nodes:
    """Viết tắt cho việc nối nút vật liệu."""

    def __init__(self, tree):
        self.t = tree

    def add(self, kind, inputs=None, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.plug(n.inputs[k], v)
        return n

    def plug(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.t.nodes.new('ShaderNodeMath')
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, b, c)):
            self.plug(n.inputs[i], v)
        return n.outputs[0]

    def mix(self, fac, a, b, blend='MIX'):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', blend
        self.plug(n.inputs[0], fac)
        self.plug(n.inputs[6], a)
        self.plug(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, scale, detail=3, vec=None, rough=0.5, out='Fac'):
        n = self.add('ShaderNodeTexNoise', {'Scale': scale, 'Detail': detail, 'Roughness': rough})
        if vec is not None:
            self.plug(n.inputs['Vector'], vec)
        return n.outputs[out]

    def ramp(self, fac, stops):
        n = self.t.nodes.new('ShaderNodeValToRGB')
        self.plug(n.inputs[0], fac)
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (at, c) in zip(e, stops):
            el.position, el.color = at, c if len(c) == 4 else (*c, 1)
        return n.outputs[0]

    def bump(self, height, strength=0.3, distance=0.05):
        return self.add('ShaderNodeBump', {'Height': height, 'Strength': strength, 'Distance': distance}).outputs[0]

    @property
    def pos(self):
        return self.add('ShaderNodeNewGeometry').outputs['Position']

    @property
    def obj(self):
        return self.add('ShaderNodeTexCoord').outputs['Object']


def material(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    n = Nodes(m.node_tree)
    out = n.add('ShaderNodeOutputMaterial')
    m.node_tree.links.new(build(n), out.inputs[0])
    return m


def solid(name, color, rough=0.5, metal=0.0, coat=0.0, vary=0.0, bump=0.0, scale=6.0, emit=0.0, each=0.0, sub=0.0):
    """Vật liệu thường: màu nền, hơi loang lổ, hơi gồ ghề; `each` là mỗi vật một sắc hơi khác."""

    def build(n):
        c = rgb(color)
        if vary:
            k = n.ramp(n.noise(scale, 5, n.pos), [(0.3, (1 - vary,) * 3), (0.7, (1 + vary * 0.6,) * 3)])
            c = n.mix(1.0, c, k, 'MULTIPLY')
        if each:
            r = n.add('ShaderNodeObjectInfo').outputs['Random']
            k = n.ramp(r, [(0, (1 - each,) * 3), (1, (1 + each,) * 3)])
            c = n.mix(1.0, c, k, 'MULTIPLY')
        i = {'Base Color': c, 'Roughness': rough, 'Metallic': metal, 'Coat Weight': coat, 'Coat Roughness': 0.12}
        if emit:
            i |= {'Emission Color': rgb(color), 'Emission Strength': emit}
        if sub:
            i |= {'Subsurface Weight': sub, 'Subsurface Radius': (0.1, 0.05, 0.05)}
        if bump:
            i['Normal'] = n.bump(n.noise(scale * 4, 6, n.pos), bump, 0.02)
        return n.add('ShaderNodeBsdfPrincipled', i).outputs[0]

    return material(name, build)


def glow(name, color, strength):
    return material(name, lambda n: n.add('ShaderNodeEmission', {'Color': rgb(color), 'Strength': strength}).outputs[0])


def wood(name, light, dark, plank=0.32, rough=0.42, coat=0.15):
    """Ván gỗ chạy dọc trục x của vật."""

    def build(n):
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        x, y = sep.outputs[0], sep.outputs[1]
        row = n.math('FLOOR', n.math('DIVIDE', y, plank))
        seed = n.add('ShaderNodeTexWhiteNoise', {'W': row}, noise_dimensions='1D').outputs[0]
        grain_at = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY_ADD', x, 1.3, n.math('MULTIPLY', seed, 40.0)), 1: n.math('MULTIPLY', y, 16.0), 2: seed}).outputs[0]
        grain = n.noise(1.6, 6, grain_at, 0.6)
        c = n.ramp(grain, [(0.32, rgb(dark)), (0.68, rgb(light))])
        c = n.mix(1.0, c, n.ramp(seed, [(0, (0.72,) * 3), (1, (1.12,) * 3)]), 'MULTIPLY')
        edge = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('DIVIDE', y, plank)), 0.5))
        gap = n.math('GREATER_THAN', edge, 0.475)
        c = n.mix(gap, c, rgb('#1a0f1c'))
        h = n.math('SUBTRACT', n.math('MULTIPLY', grain, 0.35), gap)
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': rough, 'Coat Weight': coat, 'Coat Roughness': 0.2, 'Normal': n.bump(h, 0.35, 0.03)}).outputs[0]

    return material(name, build)


# ---------------------------------------------------------------- hình khối

def add(name, bm_or_mesh, mat, at=(0, 0, 0), turn=0.0, bevel=0.0, segments=3, smooth=True, parent=None, tilt=None):
    if isinstance(bm_or_mesh, bmesh.types.BMesh):
        me = bpy.data.meshes.new(name)
        bmesh.ops.recalc_face_normals(bm_or_mesh, faces=bm_or_mesh.faces)
        bm_or_mesh.to_mesh(me)
        bm_or_mesh.free()
    else:
        me = bm_or_mesh
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat is not None and not me.materials:
        me.materials.append(mat)
    ob.location = P(*at)
    ob.rotation_euler = (tilt[0], tilt[1], turn) if tilt else (0, 0, turn)
    if parent:
        ob.parent = parent
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, segments, 'ANGLE', math.radians(35)
    if smooth:
        for f in me.polygons:
            f.use_smooth = True
        if bevel:
            ob.modifiers['b'].harden_normals = True
    return ob


def group(at=(0, 0, 0), turn=0.0, tilt=None):
    ob = bpy.data.objects.new('nhom', None)
    col.objects.link(ob)
    ob.location = P(*at)
    ob.rotation_euler = (tilt[0], tilt[1], turn) if tilt else (0, 0, turn)
    return ob


def box(name, size, mat, at=(0, 0, 0), bevel=0.012, **kw):
    """`size` là rộng, cao, sâu; `at` là tâm đáy."""
    w, h, d = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0, h / 2)) @ Matrix.Diagonal((w, d, h, 1)), verts=bm.verts)
    return add(name, bm, mat, at, bevel=min(bevel, min(size) * 0.45), **kw)


def lathe(name, profile, mat, at=(0, 0, 0), steps=64, **kw):
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(a), r * math.sin(a), y)) for a in (2 * math.pi * i / steps for i in range(steps))] if r > 1e-6 else [bm.verts.new((0, 0, y))] for r, y in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            quad = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            seen = list(dict.fromkeys(quad))
            if len(seen) > 2:
                bm.faces.new(seen)
    return add(name, bm, mat, at, **kw)


def prism(name, outline, y0, y1, mat, at=(0, 0, 0), hole=None, **kw):
    """Đùn một đường viền trên mặt sàn (x, z) từ y0 lên y1; `hole` khoét rỗng ở giữa, cùng số điểm."""
    bm = bmesh.new()

    def ring(points, y):
        return [bm.verts.new((x, -z, y)) for x, z in points]

    lo, hi = ring(outline, y0), ring(outline, y1)
    k = len(outline)
    for i in range(k):
        bm.faces.new((lo[i], lo[(i + 1) % k], hi[(i + 1) % k], hi[i]))
    if hole:
        lo2, hi2 = ring(hole, y0), ring(hole, y1)
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((lo2[i], hi2[i], hi2[j], lo2[j]))
            bm.faces.new((hi[i], hi[j], hi2[j], hi2[i]))
            bm.faces.new((lo[i], lo2[i], lo2[j], lo[j]))
    else:
        bm.faces.new(hi)
        bm.faces.new(lo)
    return add(name, bm, mat, at, **kw)


def rounded(w, h, r, steps=10, cx=0.0, cz=0.0):
    out = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            out.append((cx + sx * (w / 2 - r) + r * math.cos(a), cz + sz * (h / 2 - r) + r * math.sin(a)))
    return out


def tube(name, points, radius, mat, at=(0, 0, 0), turn=0.0, parent=None, cyclic=False, taper=None):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = '3D', radius, 4, 8
    s = cu.splines.new('POLY' if cyclic or taper is None else 'NURBS')
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*P(*p), 1)
        if taper:
            s.points[i].radius = taper[i]
    s.use_cyclic_u = cyclic
    if taper:
        s.use_endpoint_u, s.order_u = True, 3
    ob = bpy.data.objects.new(name, cu)
    col.objects.link(ob)
    cu.materials.append(mat)
    ob.location, ob.rotation_euler = P(*at), (0, 0, turn)
    if parent:
        ob.parent = parent
    return ob


def circle(r, y=0.0, k=96, cx=0.0, cz=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / k), y, cz + r * math.sin(2 * math.pi * i / k)) for i in range(k)]


LAMPS, CUPS, STEAM = [], [], []  # chỗ bật tắt được, tách cà phê báo lãi, và chỗ bốc khói


def lamp(color, power, at, radius=0.12, switch=True):
    """Đèn điểm; `switch` là người chơi chạm vào thì bật tắt được."""
    if switch:
        LAMPS.append(at)
        if A.off:
            return
    li = bpy.data.lights.new('den', 'POINT')
    li.color, li.energy, li.shadow_soft_size = rgb(color)[:3], power, radius
    ob = bpy.data.objects.new('den', li)
    ob.location = P(*at)
    col.objects.link(ob)


def cards(name, spots, mat, size):
    """Rất nhiều cánh hoa hoặc lá trong một lưới; mỗi `spots` là vị trí và pháp tuyến."""
    verts, faces = [], []
    for at, normal in spots:
        nrm = Vector(normal).normalized()
        t = nrm.orthogonal().normalized()
        t.rotate(Matrix.Rotation(rnd.random() * 6.283, 3, nrm))
        b = nrm.cross(t)
        s = size * rnd.uniform(0.65, 1.25)
        o = P(*at)
        i = len(verts)
        # Cánh anh đào: thuôn hai đầu, hơi cong
        verts += [o - t * s, o - t * s * 0.2 + b * s * 0.55 + nrm * s * 0.12, o + t * s * 0.9 + b * s * 0.22, o + t * s * 0.9 - b * s * 0.22, o - t * s * 0.2 - b * s * 0.55 + nrm * s * 0.12]
        faces.append((i, i + 4, i + 3, i + 2, i + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    return add(name, me, mat, smooth=False)


# ---------------------------------------------------------------- khung bàn đấu, sân nào cũng dùng chung

W, H = COLS + 1.1, ROWS * 2 * 0.866 + 0.75
WIDE = A.layout == 'wide'
# Mép trong của khung: màn dọc thì khung ôm luôn chỗ Special và hàng chờ
Z0, Z1 = (-H / 2, H / 2) if WIDE else (-LAYOUT['z'] - 0.6, LAYOUT['bench'] + 0.5)
SEAM = Z1 if WIDE else LAYOUT['z'] + 0.6  # hết lưới ô, bắt đầu ván phòng trực


def tray(grow, r):
    return rounded(W + grow, Z1 - Z0 + grow, r, cz=(Z0 + Z1) / 2)


def place(c, r):
    return c + (r & 1) * 0.5 - (COLS - 0.5) / 2, (r - (ROWS * 2 - 1) / 2) * 0.866


EMBLEM = 3.6  # bề ngang phù hiệu khảm giữa bàn


def tile_mat(name, a, b, line, mark):
    """Gạch men sáng: giữa ô hơi sáng hơn, viền có đường chỉ mảnh, vân mây mờ, phù hiệu khảm ở tâm bàn."""

    def build(n):
        p = n.pos
        cloud = n.noise(1.1, 5, p, 0.62)
        each = n.add('ShaderNodeObjectInfo').outputs['Random']
        c = n.ramp(n.math('ADD', n.math('MULTIPLY', cloud, 0.75), n.math('MULTIPLY', each, 0.25)), [(0.3, rgb(a)), (0.72, rgb(b))])
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        x, y = sep.outputs[0], sep.outputs[1]
        # Khoảng cách tới cạnh lục giác đỉnh nhọn
        ax, ay = n.math('ABSOLUTE', x), n.math('ABSOLUTE', y)
        d = n.math('MAXIMUM', ax, n.math('ADD', n.math('MULTIPLY', ax, 0.5), n.math('MULTIPLY', ay, 0.866)))
        band = n.math('MULTIPLY', n.math('GREATER_THAN', d, 0.385), n.math('LESS_THAN', d, 0.402))
        c = n.mix(n.math('MULTIPLY', band, 0.55), c, rgb(line))
        # Phù hiệu
        uv = n.add('ShaderNodeMapping', {'Vector': p, 'Location': (0.5, 0.5, 0), 'Scale': (1 / EMBLEM, 1 / EMBLEM, 1)}).outputs[0]
        img = n.add('ShaderNodeTexImage', {'Vector': uv}, image=bpy.data.images.load(str(HERE / 'phu-hieu.png'), check_existing=True), extension='CLIP').outputs[0]
        k = n.math('MULTIPLY', img, 0.62)
        c = n.mix(k, c, rgb(mark))
        return n.add('ShaderNodeBsdfPrincipled', {
            'Base Color': c, 'Roughness': n.math('MULTIPLY_ADD', cloud, 0.22, 0.16), 'Coat Weight': 0.35, 'Coat Roughness': 0.08,
            'Metallic': n.math('MULTIPLY', img, 0.6), 'Normal': n.bump(n.noise(14, 5, p), 0.06, 0.02)
        }).outputs[0]

    return material(name, build)


def clip(points, hw, far, near):
    """Cắt đa giác lồi theo khung chữ nhật."""
    for axis, sign, lim in ((0, 1, hw), (0, -1, hw), (1, 1, near), (1, -1, -far)):
        out = []
        for a, b in zip(points, points[1:] + points[:1]):
            da, db = lim - sign * a[axis], lim - sign * b[axis]
            if da >= 0:
                out.append(a)
            if da * db < 0:
                k = da / (da - db)
                out.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
        points = out
    return points


def tiles(theirs, mine, spare):
    """Lát 56 ô của lưới; ô ngoài lưới thì cắt theo khung và dùng vật liệu sẫm `spare` của từng phe."""
    for r in range(-3, ROWS * 2 + 3):
        for c in range(-1, COLS + 1):
            x, z = place(c, r)
            hexa = [(math.cos(math.pi / 6 + k * math.pi / 3) * 0.548, math.sin(math.pi / 6 + k * math.pi / 3) * 0.548) for k in range(6)]
            if 0 <= r < ROWS * 2 and 0 <= c < COLS:
                prism('o', hexa, -0.09, 0.0, mine if r >= ROWS else theirs, at=(x, 0, z), bevel=0.022, segments=3)
            else:
                cut = clip([(x + a, z + b) for a, b in hexa], W / 2 - 0.1, Z0 + 0.1, SEAM - (0.1 if WIDE else 0.0))
                if len(cut) > 2:
                    prism('o-thua', cut, -0.09, -0.018, spare[r >= ROWS], bevel=0.012)


def groove(side, mat):
    """Lớp nền nằm dưới các ô của một phe, lộ ra ở rãnh giữa ô."""
    end = (SEAM if side > 0 else Z0) - side * 0.2
    prism('ranh', [(-W / 2 + 0.2, 0.005 * side), (W / 2 - 0.2, 0.005 * side), (W / 2 - 0.2, end), (-W / 2 + 0.2, end)], -0.08, -0.07, mat)


exec((HERE / 'canh.py').read_text(encoding='utf8'))

# ---------------------------------------------------------------- máy quay
a = math.radians(POSE['pitch'])
cam = bpy.data.cameras.new('may')
co = bpy.data.objects.new('may', cam)
co.location = P(0, math.sin(a) * POSE['d'], POSE['look'] + math.cos(a) * POSE['d'])
co.rotation_euler = (math.pi / 2 - a, 0, 0)
col.objects.link(co)
scene.camera = co
span_x, span_y = POSE['x'] * 2, POSE['top'] - POSE['bottom']
big = max(span_x, span_y)
cam.sensor_fit = 'AUTO'
cam.lens_unit, cam.angle = 'FOV', 2 * math.atan(big / 2)
cam.shift_y = (POSE['top'] + POSE['bottom']) / 2 / big
cam.clip_end = 200

r = scene.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y = round(span_x * DENSITY * A.scale), round(span_y * DENSITY * A.scale)
r.resolution_percentage = 100
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'OPEN_EXR', 'RGB', '16'
r.filepath = str(Path(A.out).resolve() / f'{A.theme}-{A.layout}{"-mask" if A.mask else "-off" if A.off else ""}.exr')
c = scene.cycles
c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', A.samples, True, 0.02
c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 6, 3, 3, 2
c.sample_clamp_indirect, c.caustics_reflective, c.caustics_refractive = 4, False, False
scene.view_settings.view_transform = 'Raw'
if A.mask:
    # Mặt sàn trắng, mọi thứ khác đen: để biết chỗ nào được lấp lánh
    white, black = glow('trang', '#ffffff', 1), glow('den', '#000000', 0)
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'):
            for i in range(len(ob.data.materials)):
                ob.data.materials[i] = white if ob.name.startswith(('nuoc', 'nen', 'hoa-troi')) else black
    c.samples, c.use_denoising, c.max_bounces = 8, False, 0
    spots = ROOT.parents[1] / 'src/lib/client/arena-spots.json'
    book = json.loads(spots.read_text(encoding='utf8')) if spots.exists() else {}
    more = {k: [round(v, 4) for v in it] if isinstance(it, tuple) else [[round(v, 2) for v in at] for at in it] for k, it in globals().get('MORE', {}).items()}
    book[f'{A.theme}-{A.layout}'] = {k: [[round(v, 2) for v in at] for at in list_] for k, list_ in (('lamps', LAMPS), ('cups', CUPS), ('steam', STEAM))} | more
    spots.write_text(json.dumps(dict(sorted(book.items())), indent='\t') + '\n', encoding='utf8')
if A.depth:
    # Trên tia nhìn, điểm này nằm trước mặt sàn bao nhiêu (0 tới DEEP mét)
    DEEP = 6

    def ahead(n):
        look = n.add('ShaderNodeVectorMath', {0: n.pos, 1: co.location}, operation='SUBTRACT').outputs[0]
        axis = co.matrix_basis.to_3x3() @ Vector((0, 0, -1))
        here = n.add('ShaderNodeVectorMath', {0: look, 1: axis}, operation='DOT_PRODUCT').outputs[1]
        fall = n.add('ShaderNodeSeparateXYZ', {0: look}).outputs[2]
        floor = n.math('MULTIPLY', here, n.math('DIVIDE', WATER - co.location.z, fall))
        return n.add('ShaderNodeEmission', {'Color': (1, 1, 1, 1), 'Strength': n.math('DIVIDE', n.math('SUBTRACT', floor, here), DEEP, clamp=True)}).outputs[0]
    co.rotation_mode, near = 'XYZ', material('truoc', ahead)
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'):
            for i in range(len(ob.data.materials)):
                ob.data.materials[i] = near
    c.samples, c.use_adaptive_sampling, c.use_denoising, c.max_bounces = 1, False, False, 0
    c.pixel_filter_type, c.filter_width = 'BOX', 0.01
    r.filepath = r.filepath.replace('.exr', '-sau.exr')
if A.atlas:
    # Bốn cột hai hàng; máy quay song song nghiêng như góc nhìn của bàn, mỗi ô rộng CELL mét
    CELL, PX, TILT = 0.72, 160, math.radians(50)
    for ob in bpy.data.objects:
        if ob.type in ('MESH', 'CURVE'):
            ob.hide_render = True
    for i, make in enumerate(SPRITES):
        make((i % 4 - 1.5) * CELL, 0, (i // 4 - 0.5) * CELL / math.sin(TILT))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6)
    add('hung-bong', bm, solid('hung', '#ffffff', 1), smooth=False).is_shadow_catcher = True
    cam.type, cam.ortho_scale, cam.shift_y = 'ORTHO', CELL * 4, 0
    co.location, co.rotation_euler = P(0, math.sin(TILT) * 9, math.cos(TILT) * 9), (math.pi / 2 - TILT, 0, 0)
    r.resolution_x, r.resolution_y, r.film_transparent = PX * 4, PX * 2, True
    r.image_settings.color_mode = 'RGBA'
    r.filepath = r.filepath.replace(f'{A.layout}.exr', 'vat.exr')
if A.crop:
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = A.crop
    r.filepath = r.filepath.replace('.exr', '-goc.exr')
bpy.ops.render.render(write_still=True)
print('XONG', r.resolution_x, r.resolution_y)
