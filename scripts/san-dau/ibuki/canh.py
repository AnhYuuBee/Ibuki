"""
Bãi biển của Ibuki (Đồ bơi): nắng trưa, cát mịn, sóng vỗ. Bàn đấu là một công trình bằng cát, nửa vị pudding của Sensei,
nửa vải chấm bi như chiếc nơ của Ibuki. Chạy bên trong dung.py nên dùng thẳng các hàm ở đó. WATER ở đây là mặt cát.
"""
from mathutils import noise

FLOOR = WATER

# ---------------------------------------------------------------- bảng màu

CUSTARD = solid('pudding', '#f7c95c', 0.32, coat=0.45, vary=0.05, scale=3, sub=0.12)
CARAMEL = solid('caramel', '#a8501a', 0.12, coat=0.9, vary=0.12, scale=3, sub=0.1)
CREAM = solid('kem', '#fff6e6', 0.45, coat=0.2, sub=0.08)
JELLY = solid('thach', '#4c55a8', 0.16, coat=0.9, vary=0.1, scale=3, sub=0.15)
JELLY_TOP = solid('thach-tren', '#2d2f63', 0.12, coat=0.9, vary=0.1, scale=3)
WHITE = solid('trang', '#fffaf4', 0.35, coat=0.4)
PINK = solid('nhua-hong', '#ff7fa8', 0.28, coat=0.6, vary=0.03)
BLUE = solid('nhua-xanh', '#4fa3f0', 0.28, coat=0.6, vary=0.03)
YELLOW = solid('nhua-vang', '#ffc83c', 0.28, coat=0.6, vary=0.03)
PURPLE = solid('nhua-tim', '#a98be8', 0.28, coat=0.6, vary=0.03)
MINT = solid('nhua-ngoc', '#58d3c0', 0.28, coat=0.6, vary=0.03)
NAVY = solid('xanh-dem', '#2b2d58', 0.5, coat=0.2)
CORAL = solid('san-ho', '#ff7d5c', 0.55, vary=0.12, scale=14, bump=0.5)
CHERRY = solid('anh-dao', '#e8294f', 0.15, coat=0.9)
ROPE = solid('day-thung', '#ecd7ab', 0.85, vary=0.2, bump=0.7, scale=26)
DRIFT = wood('go-troi', '#e9d2ae', '#c3a077', plank=0.24, rough=0.6, coat=0.05)
BARK = solid('than-dua', '#a98a68', 0.85, vary=0.3, bump=0.8, scale=7)
ROCK = solid('da', '#a49aa6', 0.75, vary=0.25, bump=0.9, scale=5, each=0.12)
CANVAS = solid('vai-bo', '#f6ead4', 0.85, vary=0.06, bump=0.4, scale=30)
LEATHER = solid('da-thuoc', '#a8703f', 0.5, coat=0.2, vary=0.1)
STRAW = solid('rom', '#e3bd73', 0.8, vary=0.25, bump=0.9, scale=16)
MINE_GLOW = glow('vong-minh', '#fff3c4', 2.6)
THEIR_GLOW = glow('vong-dich', '#c3ccff', 2.8)
PASTEL = [solid('mieng-vai', c, 0.85, vary=0.05, bump=0.3, scale=30) for c in ('#ffd45e', '#ff9ec0', '#b79bf0', '#7cc6f7', '#fff3dc', '#7fdcc6')]


def moulded(n):
    """Cát ẩm nặn thành khối: hơi sẫm, bề mặt lấm tấm và có vài mẩu vỏ sò vụn."""
    p = n.pos
    c = n.ramp(n.noise(3.2, 6, p, 0.6), [(0.3, rgb('#e0b482')), (0.7, rgb('#f6d6a8'))])
    bits = n.math('GREATER_THAN', n.noise(48, 1, p), 0.735)
    c = n.mix(n.math('MULTIPLY', bits, 0.7), c, rgb('#fff1df'))
    h = n.math('ADD', n.math('MULTIPLY', n.noise(26, 5, p, 0.7), 0.7), n.math('MULTIPLY', n.noise(110, 2, p), 0.4))
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.92, 'Normal': n.bump(h, 0.75, 0.035)}).outputs[0]


def pearly(name, inner, middle, outer, ribs=True):
    """Vỏ sò: màu loang từ gốc ra mép, óng ánh như xà cừ."""

    def build(n):
        r = n.add('ShaderNodeAttribute', attribute_name='loang').outputs['Fac']
        c = n.ramp(n.math('MULTIPLY_ADD', n.noise(9, 2, n.obj), 0.16, n.math('SUBTRACT', r, 0.08)), [(0.05, rgb(inner)), (0.5, rgb(middle)), (0.92, rgb(outer))])
        if ribs:
            line = n.math('MULTIPLY_ADD', n.math('SINE', n.math('MULTIPLY', r, 44.0)), 0.05, 0.98)
            c = n.mix(1.0, c, n.add('ShaderNodeCombineColor', {0: line, 1: line, 2: line}).outputs[0], 'MULTIPLY')
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.24, 'Coat Weight': 0.6, 'Coat Roughness': 0.1, 'Sheen Weight': 0.3, 'Sheen Tint': rgb('#d8e8ff'), 'Subsurface Weight': 0.08, 'Subsurface Radius': (0.05, 0.03, 0.03)}).outputs[0]

    return material(name, build)


SAND = material('cat-nan', moulded)
PEARL = [
    pearly('xa-cu-hong', '#ff9cc0', '#ffd0e0', '#fff4f2'), pearly('xa-cu-tim', '#b38bf0', '#dcc6ff', '#fdf0ff'),
    pearly('xa-cu-xanh', '#79c7ee', '#c6ecfa', '#fdf6ff'), pearly('xa-cu-mo', '#ffb36b', '#ffe0b0', '#fff8ec')
]
SNAIL = pearly('oc', '#d98d63', '#f6cfa6', '#fff1df', False)

# ---------------------------------------------------------------- đường bờ biển


def round_through(a, b, c):
    """Tâm và bán kính đường tròn đi qua ba điểm (x, z)."""
    (ax, az), (bx, bz), (cx, cz) = a, b, c
    d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz))
    x = ((ax * ax + az * az) * (bz - cz) + (bx * bx + bz * bz) * (cz - az) + (cx * cx + cz * cz) * (az - bz)) / d
    z = ((ax * ax + az * az) * (cx - bx) + (bx * bx + bz * bz) * (ax - cx) + (cx * cx + cz * cz) * (bx - ax)) / d
    return x, z, math.hypot(ax - x, az - z)


SHORE = round_through((2, -7.0), (6.6, -2.4), (8.3, 3.2)) if WIDE else round_through((0.5, -7.3), (5.6, -5.1), (7.6, 0))


def sea(x, z):
    """Khoảng cách tới mép nước, dương là ngoài biển. Hàm `sea` trong arena-gl.ts phải tính y hệt."""
    cx, cz, r = SHORE
    d = cz - r - 0.12 * (cx - x) - z if x < cx else x - cx - r - 0.12 * (z - cz) if z > cz else math.hypot(x - cx, z - cz) - r
    return d + 0.2 * math.sin(x * 0.9 + z * 0.7) + 0.1 * math.sin(x * 2.1 - z * 1.7 + 1.3)


def smooth(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ground(x, z):
    """Độ cao mặt cát so với FLOOR."""
    s = sea(x, z)
    # Quanh bàn và lối Ibuki đi thì bằng phẳng
    calm = smooth(0.4, 2.4, max(abs(x) - 6.4, -4.8 - z if WIDE else -5.6 - z, 0))
    h = noise.noise((x * 0.42, z * 0.42, 3.1)) * 0.2 * calm + noise.noise((x * 1.3, z * 1.3, 8.0)) * 0.05 * (0.35 + calm) + noise.noise((x * 4.2, z * 4.2, 1.0)) * 0.014
    dry = smooth(0.4, -1.4, s)
    return h * dry - 0.62 * smooth(-0.6, 4.2, s)


def field(name, mat, height, step, attrs=(), box_=(-26, 26, -23, 18), keep=None):
    """Tấm lưới theo hàm độ cao; `attrs` là các số gắn vào từng đỉnh."""
    x0, x1, z0, z1 = box_
    nx, nz = round((x1 - x0) / step) + 1, round((z1 - z0) / step) + 1
    points = [(x0 + i * step, z0 + j * step) for j in range(nz) for i in range(nx)]
    used = [keep is None or keep(*p) for p in points]
    index, verts = {}, []
    for k, (x, z) in enumerate(points):
        if used[k]:
            index[k] = len(verts)
            verts.append((x, -z, FLOOR + height(x, z)))
    faces = []
    for j in range(nz - 1):
        for i in range(nx - 1):
            q = (j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1)
            if all(used[v] for v in q):
                faces.append(tuple(index[v] for v in q))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for title, f in attrs:
        a = me.attributes.new(title, 'FLOAT', 'POINT')
        a.data.foreach_set('value', [f(v[0], -v[1]) for v in verts])
    return add(name, me, mat)


DOODLE = (-7.1, 4.15, 2.1, 0.1) if WIDE else (-7.6, 5.2, 2.5, 0.1)  # tâm, bề ngang và góc xoay của hình vẽ trên cát


def beach(n):
    """Cát khô sáng màu, gần nước thì sẫm và bóng; có gợn gió và hình vẽ bằng ngón tay."""
    p = n.pos
    s = n.add('ShaderNodeAttribute', attribute_name='bo').outputs['Fac']
    wet = n.math('MULTIPLY', n.ramp(n.math('MULTIPLY_ADD', s, 0.25, 0.5), [(0.1, (0, 0, 0)), (0.36, (1, 1, 1))]), 1.0)
    c = n.ramp(n.noise(1.4, 6, p, 0.62), [(0.28, rgb('#f6d9b2')), (0.72, rgb('#fff0d8'))])
    grain = n.noise(95, 2, p, 0.6)
    c = n.mix(1.0, c, n.ramp(grain, [(0.3, (0.84,) * 3), (0.7, (1.08,) * 3)]), 'MULTIPLY')
    bits = n.math('GREATER_THAN', n.noise(40, 1, p), 0.76)
    c = n.mix(n.math('MULTIPLY', bits, 0.5), c, rgb('#fff6ea'))
    c = n.mix(wet, c, n.mix(1.0, c, (0.62, 0.53, 0.47, 1), 'MULTIPLY'))
    cx, cz, w, turn = DOODLE
    uv = n.add('ShaderNodeMapping', {'Vector': n.add('ShaderNodeMapping', {'Vector': p, 'Location': (-cx, cz, 0)}).outputs[0], 'Rotation': (0, 0, turn), 'Scale': (1 / w, 1 / (w * 0.75), 1), 'Location': (0.5, 0.5, 0)}).outputs[0]
    img = n.add('ShaderNodeTexImage', {'Vector': uv}, image=bpy.data.images.load(str(HERE / 'hinh-tren-cat.png'), check_existing=True), extension='CLIP')
    img.image.colorspace_settings.name = 'Non-Color'
    drawn = img.outputs[0]
    c = n.mix(n.math('MULTIPLY', drawn, 0.5), c, rgb('#b27c4c'))
    sep = n.add('ShaderNodeSeparateXYZ', {0: p})
    wind = n.math('SINE', n.math('ADD', n.math('MULTIPLY_ADD', sep.outputs[1], 17.0, n.math('MULTIPLY', sep.outputs[0], 5.0)), n.math('MULTIPLY', n.noise(0.9, 3, p), 26.0)))
    soft = n.math('MULTIPLY', n.ramp(n.noise(0.5, 2, p), [(0.42, (0, 0, 0)), (0.62, (1, 1, 1))]), n.math('SUBTRACT', 1.0, wet))
    h = n.math('ADD', n.math('MULTIPLY', n.math('MULTIPLY', wind, soft), 0.24), n.math('MULTIPLY', grain, n.math('MULTIPLY_ADD', wet, -0.3, 0.42)))
    h = n.math('ADD', h, n.math('MULTIPLY', n.noise(7, 4, p), 0.8))
    h = n.math('MULTIPLY_ADD', drawn, -2.4, h)
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': n.math('MULTIPLY_ADD', wet, -0.66, 0.92), 'Normal': n.bump(h, 0.5, 0.03)}).outputs[0]


NEAR = 9 if WIDE else 13
field('nen-cat', material('cat', beach), ground, 0.08, [('bo', sea)], (-15, 13, -12, NEAR), lambda x, z: sea(x, z) < 6)
field('nen-cat-xa', bpy.data.materials['cat'], lambda x, z: ground(x, z) - 0.02, 0.4, [('bo', sea)], keep=lambda x, z: sea(x, z) < 9 and not (-14.6 < x < 12.6 and -11.6 < z < NEAR - 0.4))


def water(n):
    """Nước ở mép trong veo, ra xa thì ngọc lam rồi xanh thẳm; trên mặt có lưới bọt trôi."""
    p = n.pos
    s = n.add('ShaderNodeAttribute', attribute_name='bo').outputs['Fac']
    far = n.math('MULTIPLY_ADD', n.noise(0.7, 3, p), 1.6, n.math('SUBTRACT', s, 0.8))
    c = n.ramp(n.math('DIVIDE', far, 12.0), [(0.0, rgb('#a8f4e6')), (0.12, rgb('#57e0dc')), (0.3, rgb('#1cbcd8')), (0.55, rgb('#0c8fc8')), (1.0, rgb('#0a62a4'))])
    body = n.ramp(n.math('DIVIDE', s, 5.0), [(0.0, (0, 0, 0)), (0.06, (0.2,) * 3), (0.35, (0.66,) * 3), (0.8, (0.97,) * 3)])
    ripple = n.math('ADD', n.noise(3.4, 4, p, 0.55), n.math('MULTIPLY', n.noise(9.5, 3, p), 0.32))
    normal = n.bump(ripple, 0.55, 0.12)
    lit = n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.08, 'Normal': normal, 'Emission Color': c, 'Emission Strength': 0.16, 'Specular IOR Level': 0.7}).outputs[0]
    # Lưới bọt: những đường viền của ô Voronoi méo mó, chỉ hiện từng mảng
    warp = n.add('ShaderNodeVectorMath', {0: p, 1: n.add('ShaderNodeVectorMath', {0: n.noise(1.6, 3, p, out='Color'), 'Scale': 0.9}, operation='SCALE').outputs[0]}).outputs[0]
    cell = n.add('ShaderNodeTexVoronoi', {'Vector': warp, 'Scale': 2.3}, feature='DISTANCE_TO_EDGE').outputs[0]
    lace = n.math('LESS_THAN', cell, n.math('MULTIPLY', n.ramp(n.noise(0.62, 3, p), [(0.5, (0, 0, 0)), (0.74, (1, 1, 1))]), 0.07))
    lace = n.math('MULTIPLY', lace, n.ramp(n.math('DIVIDE', s, 9.0), [(0.03, (0, 0, 0)), (0.09, (0.8,) * 3), (0.4, (0.5,) * 3), (0.9, (0.12,) * 3)]))
    foam = n.add('ShaderNodeBsdfDiffuse', {'Color': rgb('#f6fdff')}).outputs[0]
    clear = n.add('ShaderNodeMixShader', {0: body, 1: n.add('ShaderNodeBsdfTransparent', {'Color': (0.86, 0.98, 0.97, 1)}).outputs[0], 2: lit}).outputs[0]
    return n.add('ShaderNodeMixShader', {0: lace, 1: clear, 2: foam}).outputs[0]


def swell(x, z):
    s = sea(x, z)
    k = smooth(0.4, 4, s)
    return -0.045 + k * (0.05 * math.sin(s * 2.4 + 0.6 * math.sin(x * 0.7)) + 0.05 * noise.noise((x * 1.1, z * 1.1, 0)))


field('nuoc-bien', material('nuoc', water), swell, 0.11, [('bo', sea)], keep=lambda x, z: sea(x, z) > -0.25)

# ---------------------------------------------------------------- đồ nhỏ dùng nhiều lần


def heart(r=1.0, k=44):
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        out.append((r * 16 * math.sin(t) ** 3 / 17, -r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17))
    return out


def ball(r, mat, at, parent=None, squash=(1, 1, 1), name='cau'):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=24, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((squash[0], squash[2], squash[1], 1)), verts=bm.verts)
    return add(name, bm, mat, at, parent=parent)


def surface(name, f, nu, nv, wrap=False):
    """Lưới từ hàm f(u, v) → (x, y cao, z, độ loang); u, v chạy từ 0 tới 1."""
    verts, tone, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + (0 if wrap else 1)):
            x, y, z, k = f(i / nu, j / nv)
            verts.append((x, -z, y))
            tone.append(k)
    row = nu + (0 if wrap else 1)
    for j in range(nv):
        for i in range(nu):
            a, b = j * row + i, j * row + (i + 1) % row
            faces.append((a, b, b + row, a + row))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    a = me.attributes.new('loang', 'FLOAT', 'POINT')
    a.data.foreach_set('value', tone)
    for p in me.polygons:
        p.use_smooth = True
    return me


def fan(u, v):
    """Vỏ sò quạt nằm úp: gốc ở phía người xem, xòe ra xa."""
    a = (u - 0.5) * 2.5
    r = 0.06 + 0.94 * v
    rib = abs(math.sin(u * math.pi * 9))
    r *= 1 + 0.07 * rib * v ** 3
    y = 0.42 * math.sin(math.pi * min(1, 0.08 + v * 0.92) ** 0.75) * math.cos(a * 0.8) ** 0.8 + 0.045 * rib * v
    return math.sin(a) * r * 0.86, max(0.0, y), 0.42 - math.cos(a) * r, v


def turret(u, v):
    """Ốc xoắn nằm nghiêng."""
    a, t = u * 2 * math.pi, v
    r = 0.34 * (1 - t) ** 0.9 * (1 + 0.13 * math.cos((t * 7.5) * 2 * math.pi - a))
    x = -0.75 + 1.6 * t
    return x, 0.3 * (1 - t) + 0.04 + r * math.sin(a), r * math.cos(a), t * 0.75 + 0.12 * math.sin(a)


def star(u, v):
    """Sao biển năm cánh."""
    a = u * 2 * math.pi
    arm = (0.5 + 0.5 * math.cos(a * 5)) ** 1.7
    r = v * (0.36 + 0.64 * arm)
    return math.sin(a) * r, 0.2 * (1 - v ** 1.6) * (0.5 + 0.5 * (1 - v) + 0.35 * arm) + 0.012, -math.cos(a) * r, v


FAN, TURRET, STAR = surface('vo-quat', fan, 72, 14), surface('oc-xoan', turret, 40, 72, True), surface('sao-bien', star, 90, 14, True)


def paint(mesh, mat):
    me = mesh.copy()
    me.materials.clear()
    me.materials.append(mat)
    return me


FANS = [paint(FAN, m) for m in PEARL]
TURRETS = [paint(TURRET, SNAIL), paint(TURRET, PEARL[0]), paint(TURRET, PEARL[1])]
STARS = [paint(STAR, solid(f'sao-{i}', c, 0.7, vary=0.18, scale=26, bump=1.2)) for i, c in enumerate(('#ff8a5e', '#ffb347', '#f7718f'))]


def drop(mesh, at, size, turn=None, tilt=(0.0, 0.0), parent=None):
    ob = add('vo-so', mesh, None, at, turn=rnd.random() * 6.28 if turn is None else turn, tilt=tilt, parent=parent)
    ob.scale = (size, size, size)
    return ob


def trinket(x, z, size=None, y=None):
    """Một món ngẫu nhiên trên cát: vỏ sò, ốc hoặc sao biển."""
    size = size or rnd.uniform(0.11, 0.18)
    k = rnd.random()
    mesh = rnd.choice(FANS[:1] * 3 + FANS) if k < 0.62 else rnd.choice(TURRETS) if k < 0.82 else rnd.choice(STARS)
    return drop(mesh, (x, FLOOR + ground(x, z) - 0.005 if y is None else y, z), size * (0.85 if k > 0.62 else 1), tilt=(rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15)))


def crumble(ob, amp=0.02, scale=7.0, cuts=0, seed=0.0):
    """Làm bề mặt sần và lồi lõm như cát nặn tay."""
    me = ob.data
    if cuts:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True)
        bm.to_mesh(me)
        bm.free()
    for v in me.vertices:
        p = v.co * scale + Vector((seed, 0, 0))
        v.co += Vector((noise.noise(p), noise.noise(p + Vector((9, 0, 0))), noise.noise(p + Vector((0, 9, 0))) * 0.7)) * amp
    for f in me.polygons:
        f.use_smooth = True
    return ob


def flag(x, y, z, h, mat, parent=None, turn=0.0, wide=0.42):
    """Cờ đuôi nheo cắm trên que."""
    g = group((x, y, z), turn)
    if parent:
        g.parent = parent
    tube('que-co', [(0, -0.05, 0), (0, h, 0)], 0.016, DRIFT, parent=g)
    ball(0.028, YELLOW, (0, h, 0), g)

    def cloth(u, v):
        half = (1 - u) * wide * 0.36
        return u * wide, h - 0.03 - wide * 0.36 + (v - 0.5) * 2 * half, 0.05 * math.sin(u * 5.5) * u, u
    ob = add('co', surface('co', cloth, 16, 8), mat, parent=g)
    s = ob.modifiers.new('s', 'SOLIDIFY')
    s.thickness = 0.008


PINK_CLOTH, BLUE_CLOTH = solid('vai-hong', '#ff7da6', 0.75, sub=0.1), solid('vai-xanh', '#4c97ee', 0.75, sub=0.1)


def merlons(outline, y, size, gap, skip=lambda x, z: False):
    """Răng tường thành xếp dọc theo đường viền."""
    total = sum(math.dist(a, b) for a, b in zip(outline, outline[1:] + outline[:1]))
    many = round(total / gap)
    walked, i = 0.0, 0
    for a, b in zip(outline, outline[1:] + outline[:1]):
        long = math.dist(a, b)
        while i < many and i * total / many < walked + long:
            t = (i * total / many - walked) / max(long, 1e-6)
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            i += 1
            if skip(x, z):
                continue
            ob = box('rang-thanh', size, SAND, (x, y, z), 0.03, turn=-math.atan2(b[1] - a[1], b[0] - a[0]))
            crumble(ob, 0.012, 9, 2, i)
        walked += long


def tower(x, y, z, r, h, parent=None, teeth=7, roof=None, windows=(), taper=0.82):
    """Tháp cát úp bằng xô: thân thon, gờ trên và răng tường."""
    g = group((x, y, z))
    if parent:
        g.parent = parent
    top = r * taper
    prof = [(0, 0)] + [(r + (top - r) * t - 0.012 * math.sin(t * math.pi), h * t) for t in (i / 9 for i in range(10))] + [(top * 1.1, h + 0.012), (top * 1.12, h + 0.07), (top * 1.06, h + 0.09), (0, h + 0.09)]
    crumble(lathe('thap', prof, SAND, steps=56, parent=g), 0.022, 6, 0, x * 3 + z)
    if roof is None:
        for i in range(teeth):
            a = 2 * math.pi * i / teeth + 0.2
            ob = box('rang-thap', (top * 0.44, 0.1, top * 0.26), SAND, (math.cos(a) * top * 0.93, h + 0.07, math.sin(a) * top * 0.93), 0.022, turn=math.pi / 2 - a, parent=g)
            crumble(ob, 0.01, 11, 2, i)
    else:
        crumble(lathe('mai-thap', [(top * 1.2, h + 0.06), (top * 1.14, h + 0.12), (top * 0.5, h + 0.12 + roof * 0.62), (0.03, h + 0.12 + roof), (0, h + 0.13 + roof)], SAND, steps=48, parent=g), 0.016, 7, 0, z)
    for a, wy in windows:
        a = math.radians(a)
        rr = r + (top - r) * wy / h
        door(g, math.cos(a) * rr, wy, math.sin(a) * rr, math.pi / 2 - a, r * 0.24)
    return g


HOLE = solid('lo-cua', '#7a4f2b', 0.95, vary=0.2, bump=0.6, scale=20)


def door(parent, x, y, z, turn, w):
    """Ô cửa vòm khoét vào tường cát."""
    k = group((x, y, z), turn, (math.radians(90) , 0)) if False else group((x, y, z), turn)
    k.parent = parent
    f = group((0, 0, 0), 0.0, (math.radians(90), 0))
    f.parent = k
    arch = [(-w, 0), (w, 0)] + [(math.cos(a) * w, -w * 1.1 - math.sin(a) * w) for a in (math.radians(v) for v in range(0, 181, 15))]
    prism('khung-cua', [(a * 1.35, b * 1.12) for a, b in arch], -0.03, 0.022, SAND, bevel=0.012, parent=f)
    prism('lo-cua', arch, -0.03, 0.026, HOLE, parent=f)


def swirl(rows=16, steps=44):
    def f(u, v):
        a = u * 2 * math.pi
        r = (1 - v) ** 0.75 * (1 - 0.25 * (1 - v) ** 6) * (1 + 0.17 * math.cos(6 * a + v * 9))
        return r * math.cos(a), v, r * math.sin(a), v
    return surface('bup-kem', f, steps, rows, True)


SWIRL = paint(swirl(), CREAM)


def dollop(at, r, h, parent=None):
    ob = add('bup-kem', SWIRL, None, at, turn=rnd.random() * 6, parent=parent)
    ob.scale = (r, r, h)
    return ob


def cherry(at, r, parent=None):
    ball(r, CHERRY, at, parent)
    tube('cuong', [at, (at[0] + r * 0.4, at[1] + r * 2.2, at[2] - r * 0.3), (at[0] + r * 1.5, at[1] + r * 3.0, at[2] - r * 0.4)], r * 0.12, solid('cuong', '#5f8f3a', 0.6), parent=parent, taper=[1, 1, 1.2])


def pudding(at, s=1.0, parent=None, body=None, sauce=None, topped=True, dish=True):
    """Bánh pudding nhỏ trên đĩa, sốt chảy xuống, có kem và anh đào."""
    g = group(at, rnd.random() * 6)
    if parent:
        g.parent = parent
    g.scale = (s, s, s)
    if dish:
        lathe('dia', [(0, 0.012), (0.17, 0.012), (0.25, 0.035), (0.262, 0.03), (0.18, 0.0), (0, 0)], WHITE, steps=44, parent=g)
        tube('vien-dia', circle(0.255, 0.034, 48), 0.007, PINK, parent=g, cyclic=True)
    lathe('than-banh', [(0, 0.012), (0.165, 0.012), (0.172, 0.03), (0.13, 0.2), (0.12, 0.212), (0, 0.212)], body or CUSTARD, steps=48, parent=g)
    glaze(g, 0.122, 0.214, 0.09, sauce or CARAMEL, 0.17 / 0.13)
    if topped:
        dollop((0, 0.22, 0), 0.062, 0.075, g)
        cherry((0, 0.305, 0), 0.034, g)
    return g


def glaze(parent, r, y, long, mat, grow, waves=6, lift=0.012, steps=96):
    """Lớp sốt phủ mặt trên rồi chảy xuống thành từng giọt; `grow` là độ loe của thân bánh theo chiều xuống."""
    def f(u, v):
        a = u * 2 * math.pi
        k = 0.3 + 0.7 * max(0, math.sin(a * waves + 1.4 * math.sin(a * 2))) ** 1.5
        if v < 0.5:
            t = v * 2
            return math.cos(a) * r * t, y + lift, math.sin(a) * r * t, 0
        t = (v - 0.5) * 2
        d = r * (1 + 0.03 + (grow - 1) * t * k * long / max(long, 0.18)) + lift * 0.9 * math.sin(min(1, t * 3) * math.pi / 2)
        return math.cos(a) * d, y + lift * (1 - t) - long * k * t, math.sin(a) * d, 0
    ob = add('sot', surface('sot', f, steps, 18, True), mat, parent=parent)
    return ob


# ---------------------------------------------------------------- bàn đấu


def dotted(name, a, b, line, mark, dot):
    """Ô vải chấm bi như chiếc nơ của Ibuki, có phù hiệu ở giữa bàn."""
    base = tile_mat(name, a, b, line, mark)
    n = Nodes(base.node_tree)
    bsdf = next(it for it in base.node_tree.nodes if it.type == 'BSDF_PRINCIPLED')
    old = bsdf.inputs['Base Color'].links[0].from_socket
    at = n.add('ShaderNodeMapping', {'Vector': n.pos, 'Rotation': (0, 0, math.pi / 4), 'Scale': (4.2, 4.2, 1)}).outputs[0]
    sep = n.add('ShaderNodeSeparateXYZ', {0: at})
    fx, fy = (n.math('SUBTRACT', n.math('FRACT', sep.outputs[i]), 0.5) for i in (0, 1))
    r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', fx, fx), n.math('MULTIPLY', fy, fy)))
    base.node_tree.links.new(n.mix(n.math('MULTIPLY', n.math('LESS_THAN', r, 0.17), 0.5), old, rgb(dot)), bsdf.inputs['Base Color'])
    return base


THEIRS = dotted('o-dich', '#2c2e5e', '#42458a', '#9aa6f2', '#cfd6ff', '#aab2f0')
MINE = tile_mat('o-minh', '#f2b744', '#fcd673', '#fffae6', '#c9781f')

bz = LAYOUT['bench']


def near_pad(x, z, r=1.0):
    return WIDE and any(math.hypot(abs(x) - LAYOUT['x'], z - s * LAYOUT['z']) < r for s in (-1, 1))


def in_front(z):
    return WIDE and z > Z1 - 0.1


# Ụ cát thoải dần ra bãi, rồi hai bậc tường thành
def mound(outline_at, levels):
    bm = bmesh.new()
    rows = []
    for grow, r, y in levels:
        rows.append([bm.verts.new((x + noise.noise((x * 2.2, z * 2.2, grow)) * 0.1 * min(1, grow), -z + noise.noise((x * 2.2, z * 2.2, 5 + grow)) * 0.1 * min(1, grow), y)) for x, z in outline_at(grow, r)])
    for a, b in zip(rows, rows[1:]):
        k = len(a)
        for i in range(k):
            bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    return crumble(add('u-cat', bm, SAND), 0.02, 5)


def dense(outline, step=0.09):
    out = []
    for a, b in zip(outline, outline[1:] + outline[:1]):
        k = max(1, round(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    return out


# Mọi tầng phải cùng số điểm nên lấy từ một đường viền rồi nới ra theo hướng từ tâm
def ringed(z0, z1, step=0.09):
    base = dense(rounded(W + 0.5, z1 - z0 + 0.5, 0.75, 24, cz=(z0 + z1) / 2), step)
    def at(grow, _):
        out = []
        for x, z in base:
            cx, cz = max(-W / 2 + 0.6, min(W / 2 - 0.6, x)), max(z0 + 0.6, min(z1 - 0.6, z))
            d = math.hypot(x - cx, z - cz) or 1
            out.append((x + (x - cx) / d * grow, z + (z - cz) / d * grow))
        return out
    return at


END = bz + 0.42 if WIDE else Z1
mound(ringed(Z0, END), [(0.0, 0, -0.05), (0.03, 0, -0.24), (0.06, 0, -0.27), (0.24, 0, -0.28), (0.29, 0, -0.32), (0.32, 0, -0.46), (0.36, 0, -0.5), (0.5, 0, -0.54), (0.7, 0, -0.6), (1.0, 0, FLOOR - 0.03)])
prism('long-ban', tray(-0.1, 0.5), -0.3, -0.075, solid('long-ban', '#8a5a2c', 0.9))
prism('khung', tray(0.42, 0.72), -0.2, 0.0, SAND, hole=tray(-0.14, 0.48), bevel=0.04, segments=4)


def rope(outline, y, r):
    """Dây thừng hai tao bện quanh khung."""
    pts = dense(outline, 0.045)
    k = len(pts)
    twist = round(sum(math.dist(a, b) for a, b in zip(pts, pts[1:] + pts[:1])) / 0.2)
    for phase in (0, math.pi):
        path = []
        for i, (x, z) in enumerate(pts):
            nx, nz = pts[(i + 1) % k]
            d = math.dist((x, z), (nx, nz)) or 1
            a = 2 * math.pi * twist * i / k + phase
            path.append((x + (nz - z) / d * math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62, z - (nx - x) / d * math.cos(a) * r * 0.62))
        tube('day-thung', path, r * 0.72, ROPE, cyclic=True)




def frill(g0, g1, y0, y1, waves, amp, mat_, phase=0.0):
    """Một tầng bèo nhún như váy bơi của Ibuki, chạy quanh chân tường."""
    at = ringed(Z0, END, 0.035)
    inner, outer = at(g0, 0), at(g1, 0)
    k = len(inner)

    def f(u, v):
        i = round(u * k) % k
        a = 2 * math.pi * waves * i / k + phase
        t = v ** 0.8
        push = 1 + amp * v * math.sin(a)
        x = inner[i][0] + (outer[i][0] - inner[i][0]) * t * push
        z = inner[i][1] + (outer[i][1] - inner[i][1]) * t * push
        return x, y0 + (y1 - y0) * v ** 1.4 + 0.045 * v * math.cos(a), z, v
    ob = add('beo', surface('beo', f, k, 7, True), mat_)
    ob.modifiers.new('s', 'SOLIDIFY').thickness = 0.012


frill(0.0, 0.5, -0.16, -0.3, 82, 0.13, solid('beo-dam', '#ff86ac', 0.7, sub=0.12))
frill(0.0, 0.36, -0.1, -0.2, 82, 0.15, solid('beo-nhat', '#ffc0d5', 0.7, sub=0.12), 1.6)
rope(tray(0.02, 0.56), 0.0, 0.048)
merlons(dense(tray(0.56, 0.78), 0.1), -0.06, (0.24, 0.14, 0.15), 0.41, lambda x, z: in_front(z) or near_pad(x, z, 0.82) or (not WIDE and z > Z1 - 0.1))
for side, tint, power in ((-1, '#8d98ff', 0.42), (1, '#b1560f', 0.32)):
    groove(side, glow('ranh', tint, power))
tiles(THEIRS, MINE, [solid('o-thua-dich', '#20214a', 0.4, coat=0.3, vary=0.2, scale=3), solid('o-thua-minh', '#c98627', 0.4, coat=0.3, vary=0.2, scale=3)])

for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * (W / 2 + 0.06), (Z1 if sz > 0 else Z0) + sz * 0.06
        tower(x, -0.3, z, 0.33, 0.36, teeth=6)
        flag(x, 0.12, z, 0.62 if sz < 0 else 0.5, PINK_CLOTH if sz > 0 else BLUE_CLOTH, wide=0.4)

# Vỏ sò và sao biển gắn quanh ụ cát
at_ring = ringed(Z0, END)
for grow, y, gap in ((0.66, -0.565, 0.55),):
    ring_ = at_ring(grow, 0)
    walked = 0.0
    for a, b in zip(ring_, ring_[1:]):
        walked += math.dist(a, b)
        if walked > gap:
            walked = rnd.uniform(-0.15, 0.1)
            if not near_pad(*a, 0.95):
                trinket(a[0], a[1], rnd.uniform(0.13, 0.19), y)

# ---------------------------------------------------------------- hàng chờ


def planks(x0, x1, z0, z1, y, h=0.06, each=0.3):
    """Ván gỗ trôi dạt xếp ngang, mỗi tấm lệch một chút."""
    k = round((x1 - x0) / each)
    for i in range(k):
        w = (x1 - x0) / k
        box('van', (z1 - z0 + rnd.uniform(-0.05, 0.05), h, w - 0.018), DRIFT, (x0 + (i + 0.5) * w, y - h + rnd.uniform(-0.004, 0.004), (z0 + z1) / 2), 0.012, turn=math.pi / 2)


def patchwork(x0, x1, z0, z1, y, size, lift=lambda x, z: 0.0, name='khan-vai'):
    """Khăn chắp từ nhiều miếng vải pastel, có đường chỉ trắng."""
    nx, nz = round((x1 - x0) / size), round((z1 - z0) / size)
    last = {}
    for i in range(nx):
        for j in range(nz):
            choice = [k for k in range(len(PASTEL)) if k not in (last.get((i - 1, j)), last.get((i, j - 1)))]
            last[i, j] = k = rnd.choice(choice)
            a, b = x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz
            w, d = (x1 - x0) / nx, (z1 - z0) / nz

            def cloth(u, v, a=a, b=b, w=w, d=d):
                x, z = a + w * u, b + d * v
                puff = 0.012 * (math.sin(u * math.pi) * math.sin(v * math.pi)) ** 0.4
                return x, y + puff + lift(x, z), z, 0
            add(name, surface('mieng', cloth, 8, 8), PASTEL[k])


if WIDE:
    prism('than-truc', rounded(W + 0.42, 1.3, 0.34, cz=bz), -0.34, -0.07, SAND, bevel=0.05, segments=4)
    prism('noi-ban', [(-W / 2 - 0.22, Z1 - 0.3), (W / 2 + 0.22, Z1 - 0.3), (W / 2 + 0.22, bz), (-W / 2 - 0.22, bz)], -0.4, -0.06, SAND, bevel=0.04)
    planks(-W / 2 - 0.08, W / 2 + 0.08, bz - 0.56, bz + 0.56, -0.03)
    patchwork(-W / 2 + 0.06, W / 2 - 0.06, bz - 0.44, bz + 0.44, -0.024, 0.44)
else:
    planks(-W / 2 + 0.06, W / 2 - 0.06, SEAM + 0.05, Z1 - 0.05, -0.03)
    patchwork(-W / 2 + 0.1, W / 2 - 0.1, bz - 0.4, bz + 0.4, -0.024, 0.4)
    prism('thanh-ngan', [(-W / 2 + 0.05, SEAM - 0.03), (W / 2 - 0.05, SEAM - 0.03), (W / 2 - 0.05, SEAM + 0.05), (-W / 2 + 0.05, SEAM + 0.05)], -0.13, 0.004, SAND, bevel=0.012)

DOLLAR = solid('do-la-cat', '#fbeed3', 0.7, vary=0.06, bump=0.5, scale=22)
PETAL = solid('canh-do-la', '#e9a57f', 0.8)
for i in range(BENCH):
    x = (i - (BENCH - 1) / 2) * 0.86
    lathe('do-la-cat', [(0, 0.016), (0.2, 0.014), (0.335, 0.004), (0.368, -0.008), (0.37, -0.03)], DOLLAR, at=(x, 0, bz), steps=64)
    # Năm cánh hoa in trên mai
    for j in range(5):
        a = 2 * math.pi * j / 5 - math.pi / 2
        pts = []
        for t in range(20):
            b = 2 * math.pi * t / 20
            u, v = 0.145 + 0.085 * math.cos(b), 0.034 * math.sin(b) * (1.15 - 0.4 * math.cos(b))
            pts.append((u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a)))
        prism('canh-hoa', pts, 0.0, 0.0165, PETAL, at=(x, 0, bz))

# ---------------------------------------------------------------- chỗ Special: bánh pudding khổng lồ

for side in (1, -1):
    body, sauce, light = (CUSTARD, CARAMEL, MINE_GLOW) if side > 0 else (JELLY, JELLY_TOP, THEIR_GLOW)
    for sx in (-1, 1):
        x, z = sx * LAYOUT['x'], side * LAYOUT['z']
        if WIDE:
            g = group((x, 0, z))
            lathe('dia-lon', [(0, FLOOR + 0.05), (0.8, FLOOR + 0.05), (0.98, FLOOR + 0.12), (1.0, FLOOR + 0.11), (0.8, FLOOR), (0, FLOOR)], WHITE, steps=80, parent=g)
            tube('vien-dia', circle(0.985, FLOOR + 0.118, 90), 0.018, PINK if side > 0 else BLUE, parent=g, cyclic=True)
            lathe('than-lon', [(0, FLOOR + 0.05), (0.78, FLOOR + 0.05), (0.8, FLOOR + 0.1), (0.64, -0.05), (0.61, -0.012), (0, -0.012)], body, steps=80, parent=g)
            glaze(g, 0.61, -0.012, 0.48, sauce, 0.8 / 0.62, 7, 0.014, 160)
            for i in range(9):
                a = math.radians(-20 + i * 28) if sx > 0 else math.radians(200 - i * 28)
                dollop((math.cos(a) * 0.9, FLOOR + 0.08, math.sin(a) * 0.9), 0.095, 0.13, g)
                if i % 3 == 1:
                    cherry((math.cos(a) * 0.9, FLOOR + 0.235, math.sin(a) * 0.9), 0.052, g)
        else:
            lathe('than-lon', [(0, 0.004), (0.5, 0.004), (0.535, -0.006), (0.55, -0.03), (0.55, -0.08)], sauce, at=(x, 0, z), steps=72)
            tube('vien-lon', circle(0.555, -0.012, 80), 0.022, body, at=(x, 0, z), cyclic=True)
        tube('vong', circle(0.475, 0.006, 72), 0.012, light, at=(x, 0, z), cyclic=True)
        body_, ribs_ = [], []
        for i in range(41):
            a = -1.15 + 2.3 * i / 40
            r = 0.235 * (1.25 + 0.07 * abs(math.sin(i * math.pi / 40 * 7)))
            body_.append((math.sin(a) * r, 0.135 - math.cos(a) * r))
        prism('dau-vo-so', [(0.03, 0.14), (-0.03, 0.14), *body_], -0.01, 0.009, CREAM if side > 0 else solid('dau-dich', '#8f9bf0', 0.4), at=(x, 0, z + 0.02))
        for i in range(6):
            a = -1.15 + 2.3 * (i + 1) / 7
            tube('gan', [(math.sin(a) * 0.05, 0.0095, 0.155 - math.cos(a) * 0.05), (math.sin(a) * 0.27, 0.0095, 0.155 - math.cos(a) * 0.27)], 0.006, sauce, at=(x, 0, z))

# ---------------------------------------------------------------- đồ lớn trên bãi


def on_sand(x, z, dig=0.0):
    return FLOOR + ground(x, z) - dig


def sandcastle(x, z, s=1.0, turn=0.0):
    """Lâu đài cát của Ibuki: gò cát, hai tầng tường, năm tòa tháp, cờ hồng và cờ xanh."""
    g = group((x, on_sand(x, z), z), turn)
    g.scale = (s, s, s)
    hill = [(0, 0.3), (0.95, 0.29), (1.05, 0.22), (1.2, 0.1), (1.42, 0.02), (1.6, -0.05)]
    crumble(lathe('go-cat', hill[::-1], SAND, steps=72, parent=g), 0.05, 2.6)
    lathe_ = [(0, 0.28), (0.86, 0.28), (0.8, 0.62), (0.86, 0.64), (0.86, 0.7), (0, 0.7)]
    crumble(lathe('tuong-duoi', lathe_, SAND, steps=72, parent=g), 0.03, 4)
    for i in range(15):
        a = 2 * math.pi * i / 15
        crumble(box('rang-tuong', (0.19, 0.12, 0.12), SAND, (math.cos(a) * 0.78, 0.69, math.sin(a) * 0.78), 0.022, turn=math.pi / 2 - a, parent=g), 0.01, 11, 2, i)
    tower(0, 0.66, -0.06, 0.5, 0.52, g, 9, windows=((60, 0.16), (110, 0.24)))
    tower(0.02, 1.2, -0.08, 0.27, 0.34, g, 6, windows=((88, 0.1),))
    flag(0.02, 1.62, -0.08, 0.62, PINK_CLOTH, g, wide=0.5)
    for a, r, h, roof in ((62, 0.92, 0.5, None), (128, 0.94, 0.42, 0.3), (195, 0.92, 0.56, None), (352, 0.94, 0.48, 0.32)):
        b = math.radians(a)
        tower(math.cos(b) * r, 0.18, math.sin(b) * r, 0.25, h, g, 5, roof, windows=((90 if a < 180 else a - 60, 0.16),))
    b = math.radians(195)
    flag(math.cos(b) * 0.92, 0.8, math.sin(b) * 0.92, 0.5, BLUE_CLOTH, g, wide=0.42)
    door(g, 0.02, 0.29, 0.845, 0.0, 0.17)
    for a, y, r, size, k in ((82, 0.52, 0.86, 0.13, 0), (104, 0.5, 0.86, 0.12, 1), (40, 0.46, 0.88, 0.12, 2), (150, 0.48, 0.86, 0.13, 0)):
        b = math.radians(a)
        drop(FANS[k], (math.cos(b) * r, y, math.sin(b) * r), size, turn=math.pi / 2 - b, tilt=(math.radians(68), 0), parent=g)
    for a, r, k in ((75, 1.18, 0), (20, 1.2, 1), (112, 1.22, 2), (160, 1.2, 0)):
        b = math.radians(a)
        drop(STARS[k], (math.cos(b) * r, 0.12, math.sin(b) * r), 0.16, tilt=(0.3 * math.sin(b), 0.3 * math.cos(b)), parent=g)
    # Bậc thang trước cửa
    for i in range(4):
        crumble(box('bac', (0.42 + i * 0.05, 0.07, 0.12), SAND, (0.02, 0.21 - i * 0.065, 0.96 + i * 0.105), 0.02, parent=g), 0.008, 9, 1, i)
    # Chỗ Ibuki bày vỏ sò nhặt được, trên sườn gò phía người xem
    if not SHELVES:
        for a in (58, 122, 44, 136, 30, 150, 16, 164):
            b = math.radians(a) - turn
            SHELVES.append((x + math.cos(b) * 1.3 * s, on_sand(x, z) + 0.07 * s, z + math.sin(b) * 1.3 * s))
    return g


def bucket(x, z, s=1.0, turn=0.0, mat=None):
    """Xô nhựa đựng cát, cắm hai chiếc xẻng."""
    g = group((x, on_sand(x, z, 0.02), z), turn, (math.radians(5), math.radians(-4)))
    g.scale = (s, s, s)
    m = mat or PINK
    lathe('xo', [(0, 0), (0.25, 0), (0.27, 0.02), (0.35, 0.44), (0.385, 0.45), (0.385, 0.5), (0.35, 0.51), (0.325, 0.46), (0.3, 0.36), (0, 0.36)], m, steps=64, parent=g)
    crumble(lathe('cat-trong-xo', [(0, 0.45), (0.18, 0.43), (0.33, 0.37)], SAND, steps=40, parent=g), 0.02, 6)
    tube('quai-xo', [(-0.375, 0.47, 0.0), (-0.36, 0.42, 0.24), (0, 0.33, 0.46), (0.36, 0.42, 0.24), (0.375, 0.47, 0.0)], 0.02, YELLOW, parent=g, taper=[1] * 5)
    prism('tim-xo', heart(0.09), -0.004, 0.012, WHITE, parent=_face(g, 0, 0.24, 0.315, -78))
    for dx, dz, m2, lean, tip in ((-0.1, -0.05, BLUE, -14, 0.0), (0.12, -0.02, YELLOW, 16, 0.5)):
        k = group((dx, 0.36, dz), tip, (math.radians(6), math.radians(lean)))
        k.parent = g
        tube('can-xeng', [(0, 0, 0), (0, 0.42, 0)], 0.026, m2, parent=k)
        tube('tay-xeng', [(-0.07, 0.44, 0), (0.07, 0.44, 0)], 0.026, m2, parent=k)
    return g


def _face(parent, x, y, z, lean):
    k = group((x, y, z), 0.0, (math.radians(-lean), 0))
    k.parent = parent
    return k


def rake(x, z, turn, mat=None, s=1.0):
    """Cào tay ba răng nằm trên cát."""
    g = group((x, on_sand(x, z) + 0.045, z), turn)
    g.scale = (s, s, s)
    m = mat or BLUE
    tube('can-cao', [(0, 0.01, 0.42), (0, 0.03, 0.1), (0, 0.05, 0.0)], 0.034, m, parent=g, taper=[1.15, 0.8, 0.7])
    for dx in (-0.13, 0, 0.13):
        tube('rang-cao', [(0, 0.05, 0.02), (dx, 0.05, -0.1), (dx * 1.1, 0.03, -0.24), (dx * 1.1, -0.06, -0.3)], 0.024, m, parent=g, taper=[1, 1, 0.9, 0.6])
    return g


def scoop(x, z, turn, mat=None, s=1.0):
    """Xẻng nhỏ nằm trên cát."""
    g = group((x, on_sand(x, z) + 0.03, z), turn)
    g.scale = (s, s, s)
    m = mat or YELLOW
    tube('can-xeng', [(0, 0.02, 0.46), (0, 0.03, 0.04)], 0.028, m, parent=g)
    tube('tay-xeng', [(-0.08, 0.02, 0.48), (0.08, 0.02, 0.48)], 0.028, m, parent=g)

    def blade(u, v):
        a = (u - 0.5) * 2
        w = 0.13 * (1 - 0.35 * max(0, v - 0.6) ** 1.0 * 2.5 * abs(a))
        return a * w, 0.02 + 0.06 * a * a, 0.06 - v * 0.34, 0
    ob = add('luoi-xeng', surface('luoi', blade, 14, 10), m, parent=g)
    ob.modifiers.new('s', 'SOLIDIFY').thickness = 0.014
    return g


BALL_COLORS = [('#ffd23f', '#ff86ab', '#ffffff', '#5db7f5', '#ffffff', '#b293ee'), ('#ff7d6b', '#ffffff', '#ffd23f', '#ffffff', '#58cfc0', '#ffffff')]


def beach_ball(x, z, r=0.42, tilt=(0.5, 0.4), kind=0):
    g = group((x, on_sand(x, z) + r * 0.96, z), 0.0, tilt)
    k = 6

    def build(n):
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        a = n.math('ARCTAN2', sep.outputs[1], sep.outputs[0])
        t = n.math('MULTIPLY_ADD', a, 1 / (2 * math.pi), 0.5)
        ramp = n.t.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.interpolation = 'CONSTANT'
        n.plug(ramp.inputs[0], t)
        e = ramp.color_ramp.elements
        while len(e) < k:
            e.new(0.5)
        for i, c in enumerate(BALL_COLORS[kind]):
            e[i].position, e[i].color = i / k, rgb(c)
        cap = n.math('GREATER_THAN', n.math('ABSOLUTE', sep.outputs[2]), r * 0.93)
        c = n.mix(cap, ramp.outputs[0], rgb('#ffffff'))
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.22, 'Coat Weight': 0.7, 'Coat Roughness': 0.06, 'Subsurface Weight': 0.08}).outputs[0]
    ball(r, material('bong', build), (0, 0, 0), g, name='bong-bien')


def parasol(x, z, r=1.5, h=1.7, turn=0.0, lean=(9, -10)):
    """Dù sáu màu như trong tranh."""
    g = group((x, on_sand(x, z), z), turn, (math.radians(lean[0]), math.radians(lean[1])))
    colors, per = ('#ffd23f', '#ff86ab', '#b293ee', '#6fc0f7', '#fff6e6', '#ffd23f', '#ff86ab', '#b293ee', '#6fc0f7', '#fff6e6'), 6
    k = len(colors)

    def f(u, v):
        a = u * 2 * math.pi
        dip = abs(math.sin(a * k / 2))
        if v < 0.86:
            t = v / 0.86
            rr = t * (1 - 0.05 * dip * t)
            y = 0.46 * (1 - t ** 1.8) + 0.04 * dip * t
        else:
            t = (v - 0.86) / 0.14
            rr = 1 - 0.05 * dip + 0.012 * t
            y = 0.04 * dip - 0.15 * t * (0.6 + 0.4 * dip)
        return rr * r * math.cos(a), h + y, rr * r * math.sin(a), 0
    me = surface('du', f, k * per, 14, True)
    for c in colors:
        me.materials.append(solid('vai-du', c, 0.75, sub=0.12))
    for i, p in enumerate(me.polygons):
        p.material_index = (i % (k * per)) // per
    add('du', me, None, parent=g)
    lathe('can-du', [(0, -0.3), (0.03, -0.3), (0.03, h + 0.47), (0.055, h + 0.5), (0.03, h + 0.58), (0, h + 0.6)], WHITE, steps=24, parent=g)
    ball(0.055, YELLOW, (0, h + 0.62, 0), g)
    return g


def mat(x, z, w, d, turn):
    """Thảm vải chắp trải trên cát, hơi gợn theo mặt cát."""
    before = set(bpy.data.objects)
    patchwork(-w / 2, w / 2, -d / 2, d / 2, 0, 0.44, lambda a, b: 0.012 * math.sin(a * 5) * math.sin(b * 4), 'nen-tham')
    g = group((x, on_sand(x, z) + 0.035, z), turn)
    for ob in set(bpy.data.objects) - before - {g}:
        ob.parent = g
        ob.modifiers.new('s', 'SOLIDIFY').thickness = 0.02
    return g


def tote(x, y, z, turn, parent=None, s=1.0):
    """Túi vải của Ibuki: đáy da, quai tím, trước túi có hình trái tim."""
    g = group((x, y, z), turn)
    if parent:
        g.parent = parent
    g.scale = (s, s, s)
    bm = bmesh.new()
    rows = []
    for y0, w, d in ((0, 0.5, 0.24), (0.14, 0.54, 0.26), (0.14, 0.54, 0.26), (0.5, 0.62, 0.2), (0.5, 0.58, 0.16), (0.3, 0.5, 0.14)):
        rows.append([bm.verts.new((a, -b, y0)) for a, b in rounded(w, d, 0.07, 6)])
    tones = [1, 0, 0, 0, 0]
    faces = []
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        k = len(a)
        for j in range(k):
            faces.append((bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j])), tones[i]))
    faces.append((bm.faces.new(rows[0]), 1))
    faces.append((bm.faces.new(rows[-1]), 0))
    for f, m in faces:
        f.material_index = m
    ob = add('tui', bm, None, parent=g)
    ob.data.materials.append(CANVAS)
    ob.data.materials.append(LEATHER)
    crumble(ob, 0.012, 5)
    for dz in (0.1, -0.1):
        tube('quai-tui', [(-0.14, 0.34, dz * 1.3), (-0.15, 0.62, dz), (0, 0.78, dz * 0.7), (0.15, 0.62, dz), (0.14, 0.34, dz * 1.3)], 0.022, PURPLE, parent=g, taper=[1] * 5)
    prism('tim-tui', heart(0.085), -0.004, 0.01, PINK, parent=_face(g, 0, 0.3, 0.132, -80))
    return g


def frond_mesh(long=2.6, drop_=1.0):
    """Một tàu dừa: sống lá cong xuống, lá chét thuôn hai bên."""
    verts, faces, tone = [], [], []
    k = 34

    def spine(t):
        return Vector((long * (t - 0.12 * t * t), 0, 0.62 * t - 1.55 * drop_ * t ** 2.1))
    for i in range(k):
        t = 0.06 + 0.93 * i / k
        o, ahead = spine(t), (spine(t + 0.01) - spine(t - 0.01)).normalized()
        size = long * 0.36 * math.sin(math.pi * (0.1 + 0.87 * t)) ** 0.65
        for side in (-1, 1):
            out = (Vector((0, side, 0)) * math.cos(0.9 * t) + ahead * (0.45 + 0.75 * t) + Vector((0, 0, 0.22))).normalized()
            wide = ahead * 0.055 * (1 - 0.35 * t)
            a = len(verts)
            for q, w in ((0, 0.6), (0.4, 1.0), (0.75, 0.7), (1.0, 0.05)):
                c = o + out * size * q + Vector((0, 0, -0.42 * size * q * q))
                verts += [c - wide * w, c + wide * w]
                tone += [q, q]
            faces += [(a + j, a + j + 2, a + j + 3, a + j + 1) for j in (0, 2, 4)]
    me = bpy.data.meshes.new('tau-dua')
    me.from_pydata(verts, [], faces)
    at = me.attributes.new('loang', 'FLOAT', 'POINT')
    at.data.foreach_set('value', tone)
    return me, spine


def leaf_mat(n):
    r = n.add('ShaderNodeObjectInfo').outputs['Random']
    t = n.add('ShaderNodeAttribute', attribute_name='loang').outputs['Fac']
    c = n.mix(t, n.ramp(r, [(0, rgb('#2f8f4e')), (1, rgb('#57b04b'))]), rgb('#9ccf55'))
    return n.add('ShaderNodeMixShader', {0: 0.38, 1: n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.5}).outputs[0], 2: n.add('ShaderNodeBsdfTranslucent', {'Color': c}).outputs[0]}).outputs[0]


PALM_LEAF = material('la-dua', leaf_mat)
FROND, SPINE = frond_mesh()
FROND.materials.append(PALM_LEAF)


def palm(x, z, h=2.6, lean=(0.9, 0.2), s=1.0, turn=0.0, k=11):
    """Cây dừa: thân cong nhiều đốt, tán lá và mấy trái dừa."""
    y = on_sand(x, z, 0.1)
    pts, sizes = [], []
    for i in range(15):
        t = i / 14
        pts.append((lean[0] * t ** 1.7, h * t, lean[1] * t ** 1.7))
        sizes.append((1.5 - 0.75 * t + 0.5 * math.exp(-t * 9)) * s)
    tube('than-dua', pts, 0.12, BARK, at=(x, y, z), taper=sizes)
    for i in range(1, 22):
        t = i / 22
        tube('dot-dua', circle(0.122 * (1.5 - 0.75 * t + 0.5 * math.exp(-t * 9)) * s, h * t, 24, lean[0] * t ** 1.7, lean[1] * t ** 1.7), 0.014, BARK, at=(x, y, z), cyclic=True)
    top = (x + lean[0], y + h, z + lean[1])
    for i in range(k):
        a = turn + 2 * math.pi * i / k + rnd.uniform(-0.18, 0.18)
        ob = add('la-dua', FROND, None, top, tilt=(0, rnd.uniform(-0.32, 0.12) - (0.3 if i % 3 == 0 else 0), a) and None)
        ob.rotation_euler = (rnd.uniform(-0.2, 0.2), rnd.uniform(-0.3, 0.16) - (0.32 if i % 3 == 0 else 0), a)
        q = s * rnd.uniform(0.85, 1.1)
        ob.scale = (q, q, q)
    for i in range(4):
        a = i * 1.7 + turn
        ball(0.15 * s, solid('trai-dua', '#8a6a3c', 0.6, vary=0.25, bump=0.5), (top[0] + math.cos(a) * 0.2 * s, top[1] - 0.17 * s, top[2] + math.sin(a) * 0.2 * s))


def rock(x, z, r, squash=0.7, y=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    ob = add('hon-da', bm, ROCK, (x, (on_sand(x, z) if y is None else y) + r * squash * 0.3, z), turn=rnd.random() * 6)
    q = rnd.random() * 50
    for v in ob.data.vertices:
        d = v.co.normalized()
        v.co *= 1 + 0.34 * noise.noise(d * 1.4 + Vector((q, 0, 0))) + 0.1 * noise.noise(d * 4 + Vector((0, q, 0)))
        v.co.z *= squash
    return ob


def swim_ring(x, z, r=0.55, turn=0.0):
    """Phao bơi hồng chấm trắng, đầu vịt vàng."""
    g = group((x, FLOOR + 0.03, z), turn, (math.radians(3), math.radians(-4)))

    def build(n):
        v = n.add('ShaderNodeTexVoronoi', {'Vector': n.obj, 'Scale': 5.2, 'Randomness': 0.25}).outputs['Distance']
        c = n.mix(n.math('LESS_THAN', v, 0.27), rgb('#ff86ab'), rgb('#fff6f8'))
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.2, 'Coat Weight': 0.8}).outputs[0]

    def f(u, v):
        a, b = u * 2 * math.pi, v * 2 * math.pi
        d = r + r * 0.36 * math.cos(b)
        return d * math.cos(a), 0.06 + r * 0.33 * math.sin(b), d * math.sin(a), 0
    add('phao', surface('phao', f, 72, 28, True), material('phao', build), parent=g)
    ball(r * 0.36, YELLOW, (0, 0.52 * r / 0.55, r * 0.98), g)
    ball(r * 0.17, CORAL, (0, 0.47 * r / 0.55, r * 1.32), g, (1.15, 0.5, 1.2))
    for sx in (-1, 1):
        ball(r * 0.05, NAVY, (sx * r * 0.17, 0.6 * r / 0.55, r * 1.26), g)


def boat(x, z, s=1.0, turn=0.0, sail=None):
    """Thuyền buồm nhỏ."""
    g = group((x, FLOOR + 0.05, z), turn, (math.radians(2), math.radians(5)))
    g.scale = (s, s, s)

    def hull(u, v):
        t = u * 2 - 1
        w = 0.3 * (1 - abs(t) ** 2.4)
        a = math.pi * v
        return t * 0.85, 0.2 + 0.09 * t * t - 0.24 * math.sin(a) * (1 - 0.55 * abs(t) ** 3), w * math.cos(a), 0
    ob = add('than-thuyen', surface('thuyen', hull, 30, 16), WHITE, parent=g)
    ob.modifiers.new('s', 'SOLIDIFY').thickness = 0.03
    prism('san-thuyen', [(a * 0.8, b * 0.95) for a, b in [(math.cos(t) * (1 if abs(math.cos(t)) < 1 else 1), 0.27 * math.sin(t)) for t in (i * math.pi / 16 for i in range(32))]], 0.13, 0.17, DRIFT, parent=g)
    tube('cot-buom', [(0.05, 0.15, 0), (0.05, 1.75, 0)], 0.022, DRIFT, parent=g)
    for shape, m in (([(0.0, 0.32), (-0.78, 0.36), (0.0, 1.68)], WHITE), ([(0.1, 0.34), (0.78, 0.36), (0.1, 1.42)], sail or PINK_CLOTH)):
        a, b, c = (Vector((p[0], 0, p[1])) for p in shape)

        def cloth(u, v, a=a, b=b, c=c):
            q = a.lerp(b, u).lerp(c, v)
            return q.x, q.z, 0.16 * math.sin(math.pi * u) * (1 - v), 0
        add('buom', surface('buom', cloth, 14, 14), m, parent=g).modifiers.new('s', 'SOLIDIFY').thickness = 0.01


def islet(x, z, s=1.0, tree=True):
    """Đảo đá nhỏ có cỏ và một cây dừa."""
    for dx, dz, r in ((0, 0, 0.9), (0.8, 0.2, 0.55), (-0.7, 0.25, 0.5), (0.2, 0.55, 0.4)):
        rock(x + dx * s, z + dz * s, r * s, 0.62, FLOOR - 0.05)
    grass = solid('co', '#6bbf59', 0.8, vary=0.3, bump=0.8, scale=9)
    ob = ball(0.72 * s, grass, (x, FLOOR + 0.34 * s, z), None, (1.05, 0.5, 0.85))
    crumble(ob, 0.09 * s, 3.5 / s)
    if tree:
        k = 7
        tube('than-dua', [(x, FLOOR + 0.6 * s, z), (x + 0.12 * s, FLOOR + 1.2 * s, z), (x + 0.34 * s, FLOOR + 1.75 * s, z)], 0.05 * s, BARK, taper=[1.3, 1, 0.8])
        for i in range(k):
            ob = add('la-dua', FROND, None, (x + 0.34 * s, FLOOR + 1.75 * s, z))
            ob.rotation_euler = (0, -0.1, 2 * math.pi * i / k + 0.3)
            ob.scale = (0.36 * s,) * 3


def crab(x, z, turn=0.0, s=1.0):
    g = group((x, on_sand(x, z), z), turn)
    g.scale = (s, s, s)
    red = solid('cua', '#ff6a4d', 0.35, coat=0.5, vary=0.1)
    ball(0.13, red, (0, 0.09, 0), g, (1.25, 0.62, 0.9))
    for sx in (-1, 1):
        for i in range(3):
            dz = (i - 1) * 0.075
            tube('chan-cua', [(sx * 0.12, 0.09, dz), (sx * 0.22, 0.12, dz * 1.6), (sx * 0.27, 0.0, dz * 2.0)], 0.016, red, parent=g, taper=[1, 1, 0.6])
        tube('tay-cua', [(sx * 0.12, 0.1, 0.06), (sx * 0.22, 0.14, 0.13), (sx * 0.19, 0.2, 0.2)], 0.02, red, parent=g, taper=[1, 1, 1])
        ball(0.055, red, (sx * 0.17, 0.23, 0.21), g, (0.8, 1.2, 0.7))
        tube('mat-cua', [(sx * 0.05, 0.13, 0.08), (sx * 0.055, 0.2, 0.1)], 0.012, red, parent=g)
        ball(0.026, WHITE, (sx * 0.055, 0.215, 0.1), g)
        ball(0.014, NAVY, (sx * 0.055, 0.22, 0.121), g)


def picture(name, file, w, h):
    """Vật liệu ảnh phủ trên tấm rộng w cao h, gốc ở giữa cạnh dưới, mặt quay về phía người xem."""
    img = bpy.data.images.load(str(HERE / file), check_existing=True)

    def build(n):
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        at = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY_ADD', sep.outputs[0], 1 / w, 0.5), 1: n.math('DIVIDE', sep.outputs[2], h)}).outputs[0]
        c = n.add('ShaderNodeTexImage', {'Vector': at}, image=img, extension='EXTEND').outputs[0]
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.85, 'Emission Color': c, 'Emission Strength': 0.12}).outputs[0]
    return material(name, build)


def crayon_sign(x, z, turn=0.0, s=1.0, lean=-40):
    """Bảng vẽ sáp màu ghim trên khung gỗ trôi dạt, ngả ra sau cho người xem đọc được."""
    g = group((x, on_sand(x, z, 0.02), z), turn)
    g.scale = (s, s, s)
    for sx in (-1, 1):
        tube('chan-bang', [(sx * 0.95, 0.0, 0.16), (sx * 0.95, 1.05, -0.72)], 0.045, DRIFT, parent=g)
        tube('chong-bang', [(sx * 0.95, 0.9, -0.6), (sx * 0.95, 0.0, -0.95)], 0.035, DRIFT, parent=g)
    k = group((0, 0.12, 0.12), 0.0, (math.radians(lean), 0))
    k.parent = g
    box('mat-bang', (2.0, 1.2, 0.03), picture('bang', 'bang-sap.png', 2.0, 1.2), (0, 0.04, 0.05), 0.008, parent=k)
    for y in (0.0, 1.22):
        tube('nep-bang', [(-1.14, y + 0.03, 0.05), (1.14, y - 0.01, 0.05)], 0.05, DRIFT, parent=k)
    for sx in (-1, 1):
        tube('nep-bang', [(sx * 1.02, -0.06, 0.05), (sx * 1.04, 1.34, 0.05)], 0.045, DRIFT, parent=k)
        drop(FANS[0 if sx < 0 else 1], (sx * 1.03, 1.26, 0.1), 0.17, turn=0.2 * sx, tilt=(math.radians(70), 0), parent=k)
    drop(STARS[0], (0.98, 0.06, 0.12), 0.17, turn=0.3, tilt=(math.radians(82), 0), parent=k)
    return g


def stall(x, z, w=3.5, turn=0.0):
    """Quầy pudding: thân tre, rèm chữ プリン, một chiếc pudding khổng lồ làm biển hiệu."""
    g = group((x, on_sand(x, z), z), turn)
    h, d = 0.86, 0.86
    box('than-quay', (w, h - 0.05, d), DRIFT, (0, 0, 0), 0.02, parent=g)
    k = round(w / 0.15)
    bamboo = solid('tre', '#e8c876', 0.5, coat=0.2, vary=0.15, scale=4, each=0.1)
    for i in range(k):
        px = (i + 0.5) * w / k - w / 2
        tube('nan-tre', [(px, 0, d / 2 + 0.03), (px, h - 0.06, d / 2 + 0.03)], w / k * 0.48, bamboo, parent=g)
        for y in (0.22, 0.55):
            tube('mat-tre', [(px, y - 0.012 + 0.05 * (i % 2), d / 2 + 0.03), (px, y + 0.012 + 0.05 * (i % 2), d / 2 + 0.03)], w / k * 0.53, bamboo, parent=g)
    box('mat-quay', (w + 0.24, 0.07, d + 0.3), DRIFT, (0, h - 0.05, 0.04), 0.02, parent=g)
    # Rèm treo trước quầy, hơi ngả lên
    r = group((0, h - 0.72, d / 2 + 0.36), 0.0, (math.radians(-24), 0))
    r.parent = g
    rw, rh = w - 0.1, 0.72

    def cloth(u, v):
        return (u - 0.5) * rw, v * rh, 0.035 * math.sin(u * 22) * (1 - v), 0
    add('rem-quay', surface('rem', cloth, 70, 10), picture('rem', 'rem-quay.png', rw, rh), parent=r).modifiers.new('s', 'SOLIDIFY').thickness = 0.012
    tube('day-rem', [(-rw / 2 - 0.08, rh, 0), (rw / 2 + 0.08, rh, 0)], 0.028, bamboo, parent=r)
    top = h + 0.02
    # Pudding khổng lồ
    p = group((-w / 2 + 0.75, top, -0.05))
    p.parent = g
    pudding((0, 0, 0), 2.45, p)
    # Máy bào đá và ly đá bào
    m = group((w / 2 - 0.55, top, -0.05), -0.15)
    m.parent = g
    box('de-may', (0.42, 0.06, 0.42), BLUE, (0, 0, 0), 0.02, parent=m)
    box('cot-may', (0.1, 0.62, 0.1), BLUE, (0, 0.05, -0.15), 0.02, parent=m)
    lathe('dau-may', [(0, 0.5), (0.14, 0.5), (0.17, 0.56), (0.17, 0.74), (0.12, 0.8), (0, 0.8)], WHITE, steps=40, parent=m)
    tube('tay-quay', [(0.16, 0.66, 0), (0.28, 0.66, 0), (0.28, 0.5, 0.0)], 0.02, YELLOW, parent=m)
    ball(0.042, PINK, (0.28, 0.48, 0), m)
    ice(m, 0, 0.06, 0.04, '#ff7fa6')
    for i, (dx, dz, c) in enumerate(((0.05, 0.12, '#59c8f2'), (0.36, 0.2, '#ffd23f'), (0.62, 0.1, '#8fe07a'))):
        ice(g, dx, top, dz, c)
    pudding((-0.28, top, 0.2), 0.95, g)
    pudding((-0.36, top, -0.24), 0.95, g, JELLY, JELLY_TOP)
    pudding((0.02, top, -0.24), 0.95, g)
    # Cờ đuôi nheo dọc mép quầy
    for i in range(9):
        px = (i - 4) * w / 9
        m2 = (PINK_CLOTH, PASTEL[0], BLUE_CLOTH)[i % 3]
        f = _face(g, px, h - 0.06, d / 2 + 0.2, 0)
        prism('co-tam-giac', [(-0.13, 0), (0.13, 0), (0, 0.24)], -0.004, 0.004, m2, parent=f)
    return g


def ice(parent, x, y, z, syrup):
    """Ly đá bào tưới si-rô."""
    k = group((x, y, z))
    k.parent = parent
    lathe('ly', [(0, 0), (0.07, 0), (0.05, 0.02), (0.035, 0.05), (0.1, 0.1), (0.13, 0.19), (0.12, 0.19), (0, 0.12)], WHITE, steps=32, parent=k)
    snow = solid('da-bao', '#f4fbff', 0.6, bump=1.0, scale=18, sub=0.2)
    crumble(lathe('da-bao', [(0, 0.38), (0.05, 0.36), (0.11, 0.27), (0.125, 0.18), (0, 0.17)], snow, steps=32, parent=k), 0.012, 12)
    crumble(lathe('si-ro', [(0, 0.392), (0.056, 0.368), (0.105, 0.29), (0.09, 0.27)], solid('si-ro', syrup, 0.12, coat=0.8, sub=0.2), steps=32, parent=k), 0.012, 12)


def treats(x, z, turn=0.0):
    """Khay báo lãi của Cafe: năm chiếc đĩa, trang web đặt pudding lên đủ số Credit."""
    g = group((x, on_sand(x, z), z), turn)
    box('hom-go', (1.5, 0.3, 0.86), DRIFT, (0, 0, 0), 0.03, parent=g)
    box('khay', (1.44, 0.05, 0.8), WHITE, (0, 0.3, 0), 0.02, parent=g)
    box('khan-khay', (1.3, 0.01, 0.68), PASTEL[1], (0, 0.348, 0), 0.004, parent=g)
    for i in range(5):
        dx, dz = (i - 2) * 0.27, 0.13 if i % 2 else -0.12
        lathe('dia', [(0, 0.37), (0.1, 0.37), (0.16, 0.385), (0.165, 0.38), (0.11, 0.358), (0, 0.358)], WHITE, at=(dx, 0, dz), steps=36, parent=g)
        tube('vien-dia', circle(0.16, 0.385, 36), 0.006, PINK, at=(dx, 0, dz), parent=g, cyclic=True)
        c, s = math.cos(turn), math.sin(turn)
        CUPS.append((x + dx * c + dz * s, on_sand(x, z) + 0.37, z - dx * s + dz * c))


# ---------------------------------------------------------------- bày biện
SHELVES = []  # chỗ bày vỏ sò quanh lâu đài cát, trang web đặt vỏ sò vào
CLEAR = []  # vòng tròn (x, z, r) không rải vỏ sò vào
exec((HERE / f'bay-{A.layout}.py').read_text(encoding='utf8'))

# Vỏ sò, sỏi rải tự nhiên, dày hơn ở vệt nước rút
placed = 0
while placed < (120 if WIDE else 90):
    x, z = rnd.uniform(-12, 11), rnd.uniform(-8.5, 8)
    s = sea(x, z)
    if s > 0.1 or abs(x) < W / 2 + 1.3 and Z0 - 1.2 < z < END + 1.3:
        continue
    if any(math.hypot(x - a, z - b) < r for a, b, r in CLEAR) or rnd.random() > 0.16 + 0.84 * math.exp(-((s + 1.0) / 0.55) ** 2):
        continue
    if rnd.random() < 0.4:
        rock(x, z, rnd.uniform(0.04, 0.11), 0.6)
    else:
        trinket(x, z, rnd.uniform(0.08, 0.15))
    placed += 1

# ---------------------------------------------------------------- ánh sáng: nắng trưa mùa hè
world = bpy.data.worlds.new('troi')
scene.world = world
world.use_nodes = True
world.node_tree.nodes.clear()
n = Nodes(world.node_tree)
way = n.add('ShaderNodeTexCoord').outputs['Generated']
up = n.add('ShaderNodeSeparateXYZ', {0: way}).outputs[2]
sky = n.ramp(up, [(0.0, rgb('#d9f4ff')), (0.3, rgb('#7fcdf8')), (0.9, rgb('#2f86dc'))])
cloud = n.ramp(n.noise(2.6, 5, way, 0.55), [(0.5, (0, 0, 0)), (0.66, (1, 1, 1))])
seen = n.add('ShaderNodeBackground', {'Color': n.mix(cloud, sky, rgb('#ffffff')), 'Strength': 0.95}).outputs[0]
soft = n.add('ShaderNodeBackground', {'Color': rgb('#cfe6ff'), 'Strength': 0.52}).outputs[0]
glossy = n.add('ShaderNodeLightPath').outputs['Is Glossy Ray']
world.node_tree.links.new(n.add('ShaderNodeMixShader', {0: glossy, 1: soft, 2: seen}).outputs[0], n.add('ShaderNodeOutputWorld').inputs[0])

SUN = P(-5.0, 9, -4.4)
sun = bpy.data.lights.new('nang', 'SUN')
sun.color, sun.energy, sun.angle = (1.0, 0.93, 0.8), 3.5, math.radians(1.2)
so = bpy.data.objects.new('nang', sun)
so.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(so)

# Tán dừa phía ngoài khung hình: chỉ tia bóng mới thấy
SHADE_Y = 6.0
fall = -SUN * ((SHADE_Y - FLOOR) / SUN.z)


def gobo(n):
    at = n.add('ShaderNodeMapping', {'Vector': n.pos, 'Location': (0.5 + fall.x / 36, 0.5 + fall.y / 28, 0), 'Scale': (1 / 36, 1 / 28, 1)}).outputs[0]
    img = n.add('ShaderNodeTexImage', {'Vector': at}, image=bpy.data.images.load(str(HERE / 'nang.png'), check_existing=True), extension='EXTEND')
    img.image.colorspace_settings.name = 'Non-Color'
    return n.add('ShaderNodeBsdfTransparent', {'Color': img.outputs[0]}).outputs[0]


bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
shade = add('chan-nang', bm, material('chan-nang', gobo), at=(0, SHADE_Y, 0), smooth=False)
shade.visible_camera = shade.visible_diffuse = shade.visible_glossy = shade.visible_transmission = False

# ---------------------------------------------------------------- những món vẽ rời để trang web đặt lên cát
MORE = {'shore': SHORE, 'shelves': SHELVES}
SPRITES = [
    lambda x, y, z: drop(FANS[0], (x, y, z), 0.24, 0.25, (0.5, 0)), lambda x, y, z: drop(FANS[1], (x, y, z), 0.24, -0.3, (0.5, 0)), lambda x, y, z: drop(FANS[2], (x, y, z), 0.24, 0.1, (0.5, 0)),
    lambda x, y, z: drop(FANS[3], (x, y, z), 0.24, -0.15, (0.5, 0)), lambda x, y, z: drop(TURRETS[0], (x, y, z), 0.22, 0.6), lambda x, y, z: drop(STARS[0], (x, y, z), 0.24, 0.2),
    lambda x, y, z: drop(STARS[1], (x, y, z), 0.22, -0.4), lambda x, y, z: pudding((x, y, z), 1.05, dish=False)
]
