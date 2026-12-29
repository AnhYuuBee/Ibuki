"""
Lớp học ngập nước trong Hộp Shittim, nơi Arona ở, lúc trời chạng vạng.
Chạy bên trong dung.py nên dùng thẳng các hàm ở đó.
"""
# ---------------------------------------------------------------- bảng màu

IVORY = solid('nga', '#d9d3ea', 0.34, coat=0.35, vary=0.12, bump=0.08, scale=3)
STONE = solid('da', '#5b5486', 0.55, vary=0.3, bump=0.35, scale=2.4)
DARK = solid('da-toi', '#241c48', 0.5, vary=0.25, bump=0.2, scale=4)
BRASS = solid('dong', '#e5b36a', 0.26, metal=1.0, vary=0.15, scale=5)
STEEL = solid('thep', '#8d93b8', 0.32, metal=0.85)
DESK = wood('ban', '#d9a06a', '#a2683e', plank=0.6)
DECK = wood('san-go', '#a8705a', '#6b3f45', plank=0.2)
WALL = solid('tuong', '#b9b3d6', 0.75, vary=0.22, bump=0.3, scale=1.6)
BROWN = solid('than-cay', '#5b3a44', 0.85, vary=0.35, bump=0.8, scale=7)
PINK = solid('hong', '#ff9cc8', 0.5, coat=0.3)
CYAN_GLOW = glow('sang-xanh', '#7fe4ff', 5.0)
ROSE_GLOW = glow('sang-hong', '#ff86be', 4.0)
WARM_GLOW = solid('bong-tat', '#cbb9a8', 0.3) if A.off else glow('sang-am', '#ffc27a', 16.0)
PAPER = solid('giay', '#f3efff', 0.7)
GREEN = solid('la', '#4c8a72', 0.6, each=0.3, sub=0.1)


def petal_mat(n):
    r = n.add('ShaderNodeNewGeometry').outputs['Random Per Island']
    c = n.ramp(r, [(0.0, rgb('#ff8dbd')), (0.45, rgb('#ffb7d8')), (0.8, rgb('#ffd9ea')), (1.0, rgb('#ff7ab2'))])
    a = n.add('ShaderNodeBsdfDiffuse', {'Color': c}).outputs[0]
    b = n.add('ShaderNodeBsdfTranslucent', {'Color': c}).outputs[0]
    return n.add('ShaderNodeMixShader', {0: 0.42, 1: a, 2: b}).outputs[0]


PETAL = material('canh-hoa', petal_mat)

# ---------------------------------------------------------------- bàn đấu

THEIRS = tile_mat('o-dich', '#4a2050', '#81406f', '#ff9cc8', '#cfc4ff')
MINE = tile_mat('o-minh', '#1f3470', '#3a62a8', '#8fd8ff', '#cfc4ff')

prism('be-duoi', tray(1.0, 0.95), WATER - 0.3, -0.34, STONE, bevel=0.05)
prism('be-giua', tray(0.46, 0.75), -0.4, -0.17, DARK, bevel=0.03)
prism('vien-sang', tray(0.3, 0.68), -0.2, -0.115, CYAN_GLOW)
prism('long-ban', tray(-0.1, 0.5), -0.3, -0.075, DARK)
prism('khung', tray(0.34, 0.7), -0.12, 0.0, IVORY, hole=tray(-0.14, 0.48), bevel=0.028, segments=4)
prism('chi-dong', tray(0.1, 0.59), -0.02, 0.006, BRASS, hole=tray(0.05, 0.57), bevel=0.003)
# Rãnh giữa các ô phát sáng nhẹ: hồng phía địch, xanh phía mình như trong Blue Archive
for side, tint in ((-1, '#ff6aa8'), (1, '#58b4ff')):
    groove(side, glow('ranh', tint, 0.62))


# Ô ngoài lưới bị khung cắt ngang: đá sẫm, để mép bàn không trống
SPARE = [solid('o-thua-dich', '#331a44', 0.35, coat=0.3, vary=0.25, scale=3), solid('o-thua-minh', '#1a2352', 0.35, coat=0.3, vary=0.25, scale=3)]
tiles(THEIRS, MINE, SPARE)
# Góc khung bịt đồng có đinh lục giác
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * (W / 2 - 0.12), (Z1 if sz > 0 else Z0) - sz * 0.12
        prism('dinh', [(math.cos(k * math.pi / 3) * 0.17, math.sin(k * math.pi / 3) * 0.17) for k in range(6)], -0.02, 0.05, BRASS, at=(x, 0, z), bevel=0.02)
        lathe('dinh-sang', [(0, 0.075), (0.07, 0.06), (0.08, 0.04)], CYAN_GLOW if sz > 0 else ROSE_GLOW, at=(x, 0, z), steps=24)

# ---------------------------------------------------------------- phòng trực và chỗ Special

bz = LAYOUT['bench']
if WIDE:
    prism('san-truc', rounded(W + 0.1, 1.06, 0.3, cz=bz), -0.13, -0.012, DECK, bevel=0.02)
    prism('vien-truc', rounded(W + 0.22, 1.18, 0.35, cz=bz), WATER - 0.2, -0.09, IVORY, bevel=0.03)
else:
    prism('san-truc', [(-W / 2 + 0.05, SEAM + 0.04), (W / 2 - 0.05, SEAM + 0.04), (W / 2 - 0.05, Z1 - 0.05), (-W / 2 + 0.05, Z1 - 0.05)], -0.13, -0.012, DECK, bevel=0.01)
    prism('thanh-ngan', [(-W / 2 + 0.05, SEAM - 0.02), (W / 2 - 0.05, SEAM - 0.02), (W / 2 - 0.05, SEAM + 0.05), (-W / 2 + 0.05, SEAM + 0.05)], -0.13, 0.004, IVORY, bevel=0.012)
for i in range(BENCH):
    x = (i - (BENCH - 1) / 2) * 0.86
    lathe('dem', [(0, 0.0), (0.33, 0.0), (0.365, -0.004), (0.37, -0.03)], solid('nem', '#4d5a96', 0.85, vary=0.12, scale=14, bump=0.2), at=(x, 0.004, bz), steps=48)
    tube('vien-dem', circle(0.375, 0.0, 64), 0.014, BRASS, at=(x, 0.0, bz), cyclic=True)
PLINTH = solid('buc-special', '#34336e', 0.42, coat=0.25, vary=0.25, scale=3, bump=0.12)
for side, tint in ((1, CYAN_GLOW), (-1, ROSE_GLOW)):
    face = solid('mat-truc', '#27407c' if side > 0 else '#54295f', 0.28, coat=0.35, vary=0.2, scale=3)
    for sx in (-1, 1):
        x, z = sx * LAYOUT['x'], side * LAYOUT['z']
        lathe('mat-truc', [(0.0, 0.004), (0.44, 0.004), (0.45, -0.01), (0.45, -0.05)], face, at=(x, 0, z), steps=64)
        if WIDE:
            # Trụ đá sáu cạnh ba bậc, viền đồng, đứng lên từ mặt nước
            for r, y0, y1, mat in ((0.64, -0.1, -0.004, PLINTH), (0.67, -0.14, -0.1, BRASS), (0.6, -0.42, -0.14, PLINTH), (0.74, WATER - 0.2, -0.42, STONE)):
                prism('truc', [(math.cos(math.pi / 6 + k * math.pi / 3) * r, math.sin(math.pi / 6 + k * math.pi / 3) * r) for k in range(6)], y0, y1, mat, at=(x, 0, z), bevel=0.018)
        else:
            lathe('truc', [(0.45, -0.05), (0.45, 0.0), (0.52, 0.0), (0.535, -0.015), (0.535, -0.08)], PLINTH, at=(x, 0, z), steps=72)
            tube('dai-truc', circle(0.525, -0.004, 72), 0.012, BRASS, at=(x, 0, z), cyclic=True)
        tube('vong', circle(0.475, 0.0, 72), 0.011, tint, at=(x, 0, z), cyclic=True)
        # Phù hiệu nhỏ khảm trên mặt: vòng trong và bốn vạch ngắm
        tube('chi', circle(0.29, 0.004, 64), 0.006, IVORY, at=(x, 0, z), cyclic=True)
        for k in range(4):
            a = k * math.pi / 2
            tube('chi', [(math.cos(a) * 0.2, 0.004, math.sin(a) * 0.2), (math.cos(a) * 0.38, 0.004, math.sin(a) * 0.38)], 0.006, IVORY, at=(x, 0, z))

# ---------------------------------------------------------------- mặt nước

def water(n):
    p = n.pos
    sep = n.add('ShaderNodeSeparateXYZ', {0: p})
    x, y = sep.outputs[0], sep.outputs[1]
    far = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', x, x), n.math('MULTIPLY', n.math('MULTIPLY', y, y), 1.15)))
    # Sàn lớp học lát gỗ chìm dưới nước, càng ra xa càng sâu
    at = n.mix(0.06, p, n.noise(2.2, 2, p, out='Color'))
    brick = n.add('ShaderNodeTexBrick', {'Vector': at, 'Scale': 1.0, 'Color1': rgb('#1f6f9c'), 'Color2': rgb('#1b5088'), 'Mortar': rgb('#0a1a44'), 'Mortar Size': 0.022, 'Brick Width': 1.7, 'Row Height': 0.42, 'Bias': 0.1}).outputs[0]
    deep = n.ramp(n.math('DIVIDE', far, 16.0), [(0.25, (1, 1, 1)), (0.6, (0.42, 0.36, 0.62)), (1.0, (0.1, 0.07, 0.2))])
    floor = n.mix(1.0, brick, deep, 'MULTIPLY')
    # Vân sáng lăn tăn dưới đáy
    webs = []
    for scale, warp, thin in ((2.3, 0.3, 3.2), (3.7, 0.22, 2.6)):
        v = n.add('ShaderNodeTexVoronoi', {'Vector': n.mix(warp, p, n.noise(1.3, 3, p, out='Color')), 'Scale': scale}, feature='SMOOTH_F1').outputs[0]
        webs.append(n.math('POWER', n.math('MULTIPLY', v, thin * 0.42, clamp=True), 5.0))
    patch = n.ramp(n.noise(0.35, 2, p), [(0.42, (0, 0, 0)), (0.66, (1, 1, 1))])
    caustic = n.math('MULTIPLY', n.math('MULTIPLY', n.math('ADD', webs[0], webs[1]), 0.16), patch)
    floor = n.mix(caustic, floor, rgb('#8fe0ff'), 'ADD')
    lay = n.add('ShaderNodeMapping', {'Vector': p, 'Scale': (0.7, 1.5, 1)}).outputs[0]
    bump = n.bump(n.math('ADD', n.noise(0.85, 2, lay), n.math('MULTIPLY', n.noise(3.2, 1, lay), 0.16)), 0.1, 0.12)
    base = n.add('ShaderNodeBsdfDiffuse', {'Color': floor}).outputs[0]
    shine = n.add('ShaderNodeBsdfGlossy', {'Color': (0.92, 0.9, 1, 1), 'Roughness': 0.03, 'Normal': bump}).outputs[0]
    fres = n.add('ShaderNodeLayerWeight', {'Blend': 0.32, 'Normal': bump}).outputs['Facing']
    return n.add('ShaderNodeMixShader', {0: n.math('MULTIPLY_ADD', fres, 0.42, 0.2, clamp=True), 1: base, 2: shine}).outputs[0]


WET = material('nuoc', water)
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
add('nuoc', bm, WET, at=(0, WATER, 0), smooth=False)

# ---------------------------------------------------------------- đồ đạc trong lớp


def desk(x, z, turn=0.0, sunk=0.0, tilt=None, chair=True, on=()):
    g = group((x, WATER - sunk, z), turn, tilt)
    top = 0.62
    box('mat-ban', (0.84, 0.045, 0.56), DESK, (0, top, 0), 0.02, parent=g)
    box('hoc-ban', (0.7, 0.13, 0.42), STEEL, (0, top - 0.14, 0), 0.015, parent=g)
    for sx in (-1, 1):
        tube('chan', [(sx * 0.35, top, -0.2), (sx * 0.35, 0.02, -0.24), (sx * 0.35, 0.02, 0.24), (sx * 0.35, top, 0.2)], 0.017, STEEL, parent=g)
    if chair:
        cz = 0.62 + rnd.uniform(-0.05, 0.12)
        a = rnd.uniform(-0.25, 0.25)
        k = group((rnd.uniform(-0.06, 0.06), 0, cz), a)
        k.parent = g
        box('mat-ghe', (0.44, 0.035, 0.42), DESK, (0, 0.38, 0), 0.016, parent=k)
        box('lung-ghe', (0.44, 0.2, 0.03), DESK, (0, 0.62, 0.21), 0.014, parent=k)
        for sx in (-1, 1):
            tube('khung-ghe', [(sx * 0.19, 0.82, 0.215), (sx * 0.19, 0.36, 0.19), (sx * 0.19, 0.36, -0.18), (sx * 0.19, 0.0, -0.2)], 0.014, STEEL, parent=k)
            tube('khung-ghe', [(sx * 0.19, 0.36, 0.17), (sx * 0.19, 0.0, 0.24)], 0.014, STEEL, parent=k)
    for item in on:
        item(g, top + 0.045)


COVERS = [solid('bia', c, 0.55) for c in ('#5fb7e8', '#f07ba8', '#f1c36b', '#7f7be0', '#6cc7a4')]


def books(k=3, dx=-0.2, dz=0.0):
    def put(g, y):
        for i in range(k):
            box('sach', (0.27, 0.045, 0.2), COVERS[(i + k + int(dx * 10)) % 5], (dx + rnd.uniform(-0.015, 0.015), y + i * 0.047, dz), 0.006, parent=g, turn=rnd.uniform(-0.3, 0.3))
    return put


def notebook(dx=0.1, dz=0.05):
    def put(g, y):
        for sx in (-1, 1):
            box('vo', (0.17, 0.014, 0.24), PAPER, (dx + sx * 0.086, y, dz), 0.004, parent=g, turn=0.0)
        tube('but', [(dx - 0.05, y + 0.03, dz + 0.08), (dx + 0.12, y + 0.03, dz - 0.02)], 0.008, PINK, parent=g)
    return put


def milk(dx=0.24, dz=-0.1):
    """Sữa dâu của Arona."""

    def put(g, y):
        k = group((dx, y, dz), 0.4)
        k.parent = g
        box('hop-sua', (0.1, 0.13, 0.1), PINK, (0, 0, 0), 0.005, parent=k)
        prism('mai-hop', [(-0.05, -0.05), (0.05, -0.05), (0.05, 0.05), (-0.05, 0.05)], 0.13, 0.15, PAPER, parent=k)
        box('gap-hop', (0.1, 0.035, 0.012), PAPER, (0, 0.15, 0), 0.003, parent=k)
        tube('ong-hut', [(0.02, 0.14, 0.02), (0.03, 0.22, 0.03), (0.06, 0.235, 0.05)], 0.006, COVERS[0], parent=k)
    return put


SCREEN = glow('man-hinh', '#8fe6ff', 2.6)


def tablet(dx=0.0, dz=0.0):
    """Hộp Shittim: chiếc máy tính bảng của Sensei."""

    def put(g, y):
        k = group((dx, y, dz), 0.2, (0.0, 0.0))
        k.parent = g
        box('may-bang', (0.36, 0.022, 0.25), IVORY, (0, 0, 0), 0.01, parent=k)
        box('man', (0.31, 0.004, 0.2), SCREEN, (0, 0.021, 0), 0.001, parent=k)
        lamp('#7fdcff', 3.0, (0, 0, 0), 0.1, False)
        bpy.context.scene.collection.objects[-1].location = g.matrix_basis @ k.matrix_basis @ P(0, 0.25, 0)
    return put


def lantern(g_at, power=22, height=0.0):
    x, z = g_at
    y = height
    lathe('de-den', [(0, y), (0.12, y), (0.13, y + 0.03), (0.09, y + 0.05)], BRASS, at=(x, 0, z), steps=32)
    lathe('bong', [(0.075, y + 0.05), (0.1, y + 0.12), (0.1, y + 0.2), (0.07, y + 0.27)], WARM_GLOW, at=(x, 0, z), steps=32)
    lathe('nap-den', [(0.09, y + 0.27), (0.1, y + 0.29), (0.03, y + 0.35), (0, y + 0.36)], BRASS, at=(x, 0, z), steps=32)
    lamp('#ffb066', power, (x, y + 0.42, z), 0.1)


def lamppost(x, z, h=2.1, power=70, toward=1):
    lathe('chan-cot', [(0.2, WATER - 0.2), (0.2, WATER + 0.1), (0.14, WATER + 0.16), (0.07, WATER + 0.3), (0.045, WATER + 0.4), (0.036, WATER + h)], solid('cot', '#3a3566', 0.4, metal=0.6), at=(x, 0, z), steps=32)
    top = WATER + h
    tube('tay-den', [(x, top - 0.02, z), (x + toward * 0.14, top + 0.16, z), (x + toward * 0.36, top + 0.18, z), (x + toward * 0.46, top + 0.06, z)], 0.022, solid('cot2', '#3a3566', 0.4, metal=0.6))
    cx = x + toward * 0.46
    lathe('chao', [(0.0, top + 0.09), (0.05, top + 0.08), (0.16, top - 0.02), (0.165, top - 0.035)], BRASS, at=(cx, 0, z), steps=40)
    lathe('bong-den', [(0.0, top - 0.17), (0.07, top - 0.15), (0.105, top - 0.08), (0.08, top - 0.02)], WARM_GLOW, at=(cx, 0, z), steps=32)
    lamp('#ffae62', power, (cx, top - 0.26, z), 0.14)


def cherry(x, z, scale=1.0, leaves=7000, lean=0.4):
    y = WATER
    lathe('bon', [(1.12 * scale, y - 0.2), (1.12 * scale, y + 0.2), (1.06 * scale, y + 0.25), (0.98 * scale, y + 0.25), (0.96 * scale, y + 0.17), (0, y + 0.2)], IVORY, at=(x, 0, z), steps=72, bevel=0.0)
    lathe('co', [(0.95 * scale, y + 0.16), (0.7 * scale, y + 0.25), (0.35 * scale, y + 0.31), (0, y + 0.33)], solid('co', '#5a9c7a', 0.9, vary=0.4, bump=1.0, scale=9), at=(x, 0, z), steps=48)
    s = scale
    trunk = [(0, y + 0.1, 0), (0.1 * s, y + 0.7 * s, 0.05), (0.0, y + 1.3 * s, 0.0), (lean * 0.5 * s, y + 1.9 * s, -0.05), (lean * s, y + 2.5 * s, 0)]
    tube('than', trunk, 0.17 * s, BROWN, at=(x, 0, z), taper=[1.5, 1.05, 0.85, 0.65, 0.35])
    blobs = []
    for dx, dy, dz, r in ((0.2, 2.75, 0.0, 1.0), (-0.85, 2.35, 0.3, 0.78), (1.1, 2.4, 0.25, 0.8), (0.35, 2.3, 0.95, 0.72), (0.3, 2.55, -0.9, 0.78), (-0.5, 2.85, -0.5, 0.7), (0.95, 2.95, -0.4, 0.62), (-0.35, 2.1, 0.95, 0.5)):
        blobs.append((dx * s, y + dy * s, dz * s, r * s))
        tube('canh', [(0.05 * s, y + 1.35 * s, 0), (dx * 0.5 * s, y + (dy - 0.55) * s, dz * 0.5 * s), (dx * 0.9 * s, y + (dy - 0.12) * s, dz * 0.9 * s)], 0.07 * s, BROWN, at=(x, 0, z), taper=[1.0, 0.6, 0.25])
    total = sum(r ** 2 for *_, r in blobs)
    spots = []
    for bx, by, bzz, r in blobs:
        for _ in range(int(leaves * r * r / total)):
            u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            k = r * (rnd.uniform(0.72, 1.03) + 0.1 * math.sin(u.x * 9) * math.sin(u.y * 8 + 1) * math.sin(u.z * 9))
            spots.append(((x + bx + u.x * k, by + u.y * k * 0.72, z + bzz + u.z * k), (u.x + rnd.gauss(0, 0.5), -(u.z + rnd.gauss(0, 0.5)), u.y + 0.35 + rnd.gauss(0, 0.5))))
    cards('tan-la', spots, PETAL, 0.085 * max(0.8, s))
    # Lõi sẫm bên trong cho tán có chiều sâu
    core = solid('loi-tan', '#d8699f', 0.95, vary=0.3, scale=5)
    for bx, by, bzz, r in blobs:
        bm2 = bmesh.new()
        bmesh.ops.create_icosphere(bm2, subdivisions=3, radius=r * 0.74)
        bmesh.ops.transform(bm2, matrix=Matrix.Diagonal((1, 1, 0.72, 1)), verts=bm2.verts)
        add('loi', bm2, core, at=(x + bx, by, z + bzz))


def flowers(x, z, r=0.5, k=130):
    y = WATER
    lathe('chau', [(r * 0.8, y - 0.2), (r, y + 0.3), (r * 1.04, y + 0.34), (r * 0.92, y + 0.35), (r * 0.9, y + 0.28), (0, y + 0.3)], IVORY, at=(x, 0, z), steps=56)
    leaf, bloom = [], []
    for _ in range(k * 3):
        a, d = rnd.random() * 6.283, math.sqrt(rnd.random()) * r
        h = 0.34 + (1 - (d / r) ** 2) * 0.24 + rnd.uniform(-0.05, 0.03)
        leaf.append(((x + math.cos(a) * d, y + h, z + math.sin(a) * d), (math.cos(a) * d * 2 + rnd.gauss(0, 0.5), -math.sin(a) * d * 2 + rnd.gauss(0, 0.5), 1)))
    for _ in range(k):
        a, d = rnd.random() * 6.283, math.sqrt(rnd.random()) * r
        h = 0.4 + (1 - (d / r) ** 2) * 0.25
        bloom.append(((x + math.cos(a) * d, y + h, z + math.sin(a) * d), (rnd.gauss(0, 0.4), rnd.gauss(0, 0.4), 1)))
    cards('la', leaf, GREEN, 0.09)
    cards('hoa', bloom, PETAL, 0.06)


def umbrella(x, z, turn, tilt):
    """Chiếc ô của Arona, bỏ quên trên mặt nước."""
    g = group((x, WATER + 0.38, z), turn, tilt)
    k, r = 8, 0.78
    bm2 = bmesh.new()
    top = bm2.verts.new((0, 0, 0.36))
    rows = []
    for j, (rr, h) in enumerate(((0.36, 0.3), (0.66, 0.14), (1.0, -0.06))):
        ring = []
        for i in range(k * 4):
            a = 2 * math.pi * i / (k * 4)
            dip = abs(math.sin(a * k / 2))
            ring.append(bm2.verts.new((rr * r * (1 - 0.09 * dip * rr) * math.cos(a), rr * r * (1 - 0.09 * dip * rr) * math.sin(a), h + (0.05 * dip * rr if j else 0))))
        rows.append(ring)
    n4 = k * 4
    faces = []
    for i in range(n4):
        faces.append((bm2.faces.new((top, rows[0][i], rows[0][(i + 1) % n4])), i))
        for a, b in zip(rows, rows[1:]):
            faces.append((bm2.faces.new((a[i], b[i], b[(i + 1) % n4], a[(i + 1) % n4])), i))
    bm2.faces.ensure_lookup_table()
    for f, i in faces:
        f.material_index = (i // 4) % 2
    ob = add('o-arona', bm2, None, parent=g)
    for c in ('#f4f1ff', '#7cc4f4'):
        ob.data.materials.append(solid('vai-o', c, 0.6, sub=0.2))
    tube('can-o', [(0, 0.42, 0), (0, -0.75, 0), (0.05, -0.83, 0), (0.12, -0.8, 0), (0.13, -0.74, 0)], 0.016, PINK, parent=g)


def window(x, z, turn, w=1.9, h=2.2, broken=0.0, lit=2.2):
    g = group((x, WATER - 0.1, z), turn)
    box('be-cua', (w + 0.5, 0.62, 0.24), WALL, (0, 0, 0), 0.03, parent=g)
    box('bau-cua', (w + 0.6, 0.06, 0.34), IVORY, (0, 0.62, 0), 0.015, parent=g)
    for sx in (-1, 1):
        box('tru', (0.26, h + 0.5 - (broken if sx > 0 else 0), 0.26), WALL, (sx * (w / 2 + 0.13), 0, 0), 0.03, parent=g)
    if not broken:
        box('da-cua', (w + 0.52, 0.24, 0.26), WALL, (0, h + 0.46, 0), 0.03, parent=g)
    for i in range(3):
        cut = broken * 0.7 if i == 2 else 0
        box('song', (0.045, h - 0.2 - cut, 0.05), IVORY, ((i - 1) * w / 2 * 0.96, 0.66, 0), 0.008, parent=g)
    for j in (0.02, 0.55):
        box('ngang', (w, 0.045, 0.05), IVORY, (0, 0.66 + j * (h - 0.4), 0), 0.008, parent=g)
    pane = glow('kinh', '#8ea6ff', lit)
    box('kinh', (w - 0.06, h - 0.3 - broken, 0.01), pane, (0, 0.68, -0.01), 0.0, parent=g, smooth=False)


def blackboard(x, z, turn):
    g = group((x, WATER, z), turn, (math.radians(-6), 0))
    box('khung-bang', (4.6, 1.75, 0.12), DESK, (0, 0.55, 0), 0.03, parent=g)
    img = bpy.data.images.load(str(HERE / 'bang-den.png'), check_existing=True)

    def build(n):
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        at = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY_ADD', sep.outputs[0], 1 / 4.36, 0.5), 1: n.math('DIVIDE', sep.outputs[2], 1.52)}).outputs[0]
        c = n.add('ShaderNodeTexImage', {'Vector': at}, image=img, extension='EXTEND').outputs[0]
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.6, 'Emission Color': c, 'Emission Strength': 0.12}).outputs[0]

    box('mat-bang', (4.36, 1.52, 0.02), material('bang', build), (0, 0.665, 0.065), 0.0, parent=g, smooth=False)
    box('mang-phan', (4.2, 0.05, 0.14), IVORY, (0, 0.56, 0.12), 0.012, parent=g)
    for sx in (-1, 1):
        box('chan-bang', (0.12, 1.2, 0.12), DESK, (sx * 2.0, -0.4, -0.06), 0.02, parent=g)


def pillar(x, z, h):
    lathe('cot-da', [(0.34, WATER - 0.2), (0.34, WATER + 0.18), (0.27, WATER + 0.24), (0.23, WATER + 0.32), (0.22, WATER + h - 0.1), (0.24, WATER + h), (0.12, WATER + h + 0.04), (0, WATER + h - 0.03)], WALL, at=(x, 0, z), steps=20, smooth=False, bevel=0.012)


# ---------------------------------------------------------------- bày biện
exec((HERE / f'bay-{A.layout}.py').read_text(encoding='utf8'))

# Cánh hoa trôi: dày ở gần gốc anh đào, thưa dần, kết thành dải theo dòng nước
petals = []
while len(petals) < PETALS:
    x, z = rnd.uniform(-15, 15), rnd.uniform(-9, 10)
    if abs(x) < W / 2 + 0.6 and Z0 - 0.6 < z < bz + 0.7:
        continue
    near = max(math.exp(-((x - tx) ** 2 + (z - tz) ** 2) / 9) for tx, tz in TREES)
    drift = 0.5 + 0.5 * math.sin(x * 0.9 + math.sin(z * 0.7) * 2.2 + z * 0.5)
    if rnd.random() < near * 0.9 + 0.35 * drift ** 5 + 0.015:
        petals.append(((x, WATER + 0.012, z), (rnd.gauss(0, 0.12), rnd.gauss(0, 0.12), 1)))
cards('hoa-troi', petals, PETAL, 0.055)
# Vài cánh rơi trên khung bàn và sàn trực
loose = []
for _ in range(46):
    a = rnd.random()
    side = rnd.choice((-1, 1))
    loose.append(((side * (W / 2 + rnd.uniform(-0.02, 0.14)), 0.012, rnd.uniform(Z0, Z1)) if a < 0.55 else (rnd.uniform(-W / 2, W / 2), 0.012, (Z1 if side > 0 else Z0) + side * rnd.uniform(-0.02, 0.12)), (rnd.gauss(0, 0.1), rnd.gauss(0, 0.1), 1)))
cards('hoa-roi', loose, PETAL, 0.045)

# ---------------------------------------------------------------- ánh sáng và bầu trời
world = bpy.data.worlds.new('troi')
scene.world = world
world.use_nodes = True
world.node_tree.nodes.clear()
n = Nodes(world.node_tree)
ray = n.add('ShaderNodeTexCoord').outputs['Generated']
z = n.add('ShaderNodeSeparateXYZ', {0: ray}).outputs[2]
cloud = n.noise(2.6, 6, ray, 0.6)
base = n.ramp(n.math('ADD', z, n.math('MULTIPLY', n.math('SUBTRACT', cloud, 0.5), 0.55)), [(0.0, rgb('#ffa6bd', 1.2)), (0.34, rgb('#d272c8', 0.85)), (0.6, rgb('#5560d8', 0.6)), (0.85, rgb('#1d3a98', 0.5))])
glowing = n.math('POWER', n.noise(3.4, 5, ray, 0.65), 5.0)
base = n.mix(n.math('MULTIPLY', glowing, 5.0, clamp=True), base, rgb('#ffc3e6', 1.6), 'ADD')
star = n.add('ShaderNodeTexVoronoi', {'Vector': ray, 'Scale': 42.0})
spark = n.math('POWER', n.math('SUBTRACT', 1.0, n.math('MULTIPLY', star.outputs['Distance'], 9.0), clamp=True), 2.0)
keep = n.math('GREATER_THAN', n.add('ShaderNodeSeparateXYZ', {0: star.outputs['Color']}).outputs[0], 0.62)
stars = n.add('ShaderNodeBackground', {'Color': (1, 0.95, 1, 1), 'Strength': n.math('MULTIPLY', n.math('MULTIPLY', spark, keep), 26.0)}).outputs[0]
dome = n.add('ShaderNodeBackground', {'Color': base, 'Strength': 1.0}).outputs[0]
light = n.add('ShaderNodeBackground', {'Color': rgb('#6d84e6', 1.0), 'Strength': 0.5}).outputs[0]
seen = n.add('ShaderNodeAddShader', {0: dome, 1: stars}).outputs[0]
glossy = n.add('ShaderNodeLightPath').outputs['Is Glossy Ray']
world.node_tree.links.new(n.add('ShaderNodeMixShader', {0: glossy, 1: light, 2: seen}).outputs[0], n.add('ShaderNodeOutputWorld').inputs[0])

sun = bpy.data.lights.new('trang', 'SUN')
sun.color, sun.energy, sun.angle = (0.78, 0.86, 1.0), 2.2, math.radians(5)
so = bpy.data.objects.new('trang', sun)
so.visible_glossy = False
so.rotation_euler = (P(0, 0, 0) - P(-5.5, 9, -4.2)).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(so)
# Đèn hồng phía trước cho bàn đỡ tối
fill = bpy.data.lights.new('phu', 'AREA')
fill.color, fill.energy, fill.size = (1.0, 0.84, 0.88), 170, 7
fo = bpy.data.objects.new('phu', fill)
fo.location = P(3, 9, 9)
fo.rotation_euler = (P(0, 0, 0) - P(3, 9, 9)).to_track_quat('-Z', 'Y').to_euler()
fo.visible_glossy = False
col.objects.link(fo)
