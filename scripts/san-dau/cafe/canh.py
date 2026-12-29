"""
Cafe của Schale: tông hồng, nắng chiều. Bàn đấu là một chiếc bánh kem, nửa vị dâu của Sensei, nửa vị sô-cô-la của đối thủ.
Chạy bên trong dung.py nên dùng thẳng các hàm ở đó. WATER ở đây là mặt sàn quán.
"""
FLOOR = WATER

# ---------------------------------------------------------------- bảng màu

CREAM = solid('kem', '#fbeee6', 0.42, coat=0.25, vary=0.05, scale=3, sub=0.08)
ICING = solid('kem-dau', '#f191b2', 0.38, coat=0.3, vary=0.06, scale=4, sub=0.1)
SPONGE = solid('bong-lan', '#dfa566', 0.9, vary=0.25, bump=0.9, scale=9)
CHOCO = solid('so-co-la', '#4a2821', 0.34, coat=0.4, vary=0.15, scale=5)
GOLD = solid('vang', '#f2c07e', 0.24, metal=1.0, vary=0.1, scale=5)
STEEL = solid('thep', '#c9c4cf', 0.22, metal=0.95)
WOOD = wood('go-sang', '#eebf97', '#cf9470', plank=0.26)
WHITE = solid('su', '#fdf6f2', 0.18, coat=0.6)
ROSE = solid('hong-son', '#e98aa8', 0.35, coat=0.35, vary=0.06, scale=2)
ROSE_DEEP = solid('hong-dam', '#c4587f', 0.4, coat=0.25, vary=0.08, scale=3)
MINT = solid('bac-ha', '#93d6c2', 0.4, coat=0.3)
COFFEE = solid('ca-phe', '#6d3f26', 0.12, coat=0.8)
INK = solid('muc', '#2b1a22', 0.3, coat=0.4)
YOLK = solid('mo', '#ffc04a', 0.4, coat=0.3)
PAPER = solid('giay', '#fff7f1', 0.7)
LEAF = solid('la', '#5d9b74', 0.55, each=0.25, sub=0.1)
STEM = solid('cuong', '#6fae5e', 0.6)
BULB = solid('bong-tat', '#f1e2da', 0.25, coat=0.4) if A.off else glow('bong', '#ffd2a0', 9.0)
NEON = glow('neon', '#ff5f9e', 7.0)
NEON_CREAM = glow('neon-kem', '#ffe0c4', 5.0)
MINE_GLOW = glow('vong-minh', '#ffeaf4', 3.4)
THEIR_GLOW = glow('vong-dich', '#ff9a4e', 4.2)


def velvet(n):
    c = n.mix(0.5, rgb('#e57f9f'), n.ramp(n.noise(5, 4, n.pos), [(0.3, rgb('#d96b8f')), (0.7, rgb('#f19ab5'))]))
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.85, 'Sheen Weight': 0.8, 'Sheen Tint': rgb('#ffd6e4'), 'Normal': n.bump(n.noise(60, 2, n.pos), 0.1, 0.01)}).outputs[0]


def marble(n):
    p = n.pos
    vein = n.math('POWER', n.math('SUBTRACT', 1.0, n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', n.noise(1.4, 7, p, 0.62), 0.5)), 9.0), clamp=True), 3.0)
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': n.mix(n.math('MULTIPLY', vein, 0.55), rgb('#fff3ee'), rgb('#e6a9b6')), 'Roughness': 0.16, 'Coat Weight': 0.5}).outputs[0]


def berry(n):
    seed = n.add('ShaderNodeTexVoronoi', {'Vector': n.obj, 'Scale': 26.0}).outputs['Distance']
    c = n.mix(n.math('LESS_THAN', seed, 0.2), rgb('#e02f45'), rgb('#ffd98a'))
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.2, 'Coat Weight': 0.6, 'Subsurface Weight': 0.15, 'Subsurface Radius': (0.1, 0.02, 0.02), 'Normal': n.bump(seed, 0.4, 0.01)}).outputs[0]


def glass(n):
    clear = n.add('ShaderNodeBsdfTransparent', {'Color': (0.97, 0.95, 0.96, 1)}).outputs[0]
    shine = n.add('ShaderNodeBsdfGlossy', {'Color': (1, 1, 1, 1), 'Roughness': 0.04}).outputs[0]
    edge = n.add('ShaderNodeLayerWeight', {'Blend': 0.3}).outputs['Facing']
    return n.add('ShaderNodeMixShader', {0: n.math('MULTIPLY_ADD', edge, 0.5, 0.07), 1: clear, 2: shine}).outputs[0]


def bloom(n):
    r = n.add('ShaderNodeNewGeometry').outputs['Random Per Island']
    c = n.ramp(r, [(0.0, rgb('#ff8fb4')), (0.4, rgb('#ffc2d6')), (0.75, rgb('#fff0ec')), (1.0, rgb('#f7678f'))])
    return n.add('ShaderNodeMixShader', {0: 0.3, 1: n.add('ShaderNodeBsdfDiffuse', {'Color': c}).outputs[0], 2: n.add('ShaderNodeBsdfTranslucent', {'Color': c}).outputs[0]}).outputs[0]


VELVET, MARBLE, BERRY, GLASS, BLOOM = material('nhung', velvet), material('da-hoa', marble), material('dau', berry), material('kinh', glass), material('hoa', bloom)

# ---------------------------------------------------------------- món ăn và đồ nhỏ


def heart(r=1.0, k=44):
    """Đường viền trái tim, mũi nhọn quay về phía người xem."""
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        out.append((r * 16 * math.sin(t) ** 3 / 17, -r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17))
    return out


def ball(r, mat, at, parent=None, squash=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((squash[0], squash[2], squash[1], 1)), verts=bm.verts)
    return add('cau', bm, mat, at, parent=parent)


def swirl():
    """Một búp kem bắt bông, cao 1, bán kính 1; nhiều búp dùng chung một lưới."""
    bm = bmesh.new()
    steps, rows = 48, 16
    rings = []
    for j in range(rows):
        h = j / rows
        r = (1 - h) ** 0.75 * (1 - 0.25 * (1 - h) ** 6)
        rings.append([bm.verts.new((r * (1 + 0.17 * math.cos(6 * a + h * 9)) * math.cos(a), r * (1 + 0.17 * math.cos(6 * a + h * 9)) * math.sin(a), h)) for a in (2 * math.pi * i / steps for i in range(steps))])
    tip = bm.verts.new((0, 0, 1.02))
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            bm.faces.new((a[i], a[(i + 1) % steps], b[(i + 1) % steps], b[i]))
    for i in range(steps):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % steps], tip))
    me = bpy.data.meshes.new('bup-kem')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(CREAM)
    return me


SWIRL = swirl()
SWIRL_PINK = SWIRL.copy()
SWIRL_PINK.materials.clear()
SWIRL_PINK.materials.append(ICING)


def dollop(at, r, h, parent=None, pink=False):
    ob = add('bup-kem', SWIRL_PINK if pink else SWIRL, None, at, turn=rnd.random() * 6, parent=parent)
    ob.scale = (r, r, h)
    return ob


def strawberry(at, s, parent=None, tilt=None):
    ob = lathe('qua-dau', [(0, 0.0), (0.26, 0.02), (0.4, 0.2), (0.41, 0.4), (0.31, 0.7), (0.15, 0.93), (0, 1.0)], BERRY, at, steps=28, parent=parent, tilt=tilt)
    ob.scale = (s, s, s)
    return ob


def macaron(at, r, shell, parent=None, filling=None):
    x, y, z = at
    lathe('banh-macaron', [(0, y), (r * 0.8, y), (r * 0.98, y + r * 0.1), (r, y + r * 0.26), (r * 0.94, y + r * 0.34), (0, y + r * 0.34)], shell, (x, 0, z), steps=28, parent=parent)
    lathe('nhan', [(0, y + r * 0.34), (r * 0.88, y + r * 0.34), (r * 0.92, y + r * 0.42), (r * 0.88, y + r * 0.5), (0, y + r * 0.5)], filling or CREAM, (x, 0, z), steps=28, parent=parent)
    lathe('banh-macaron', [(0, y + r * 0.5), (r * 0.94, y + r * 0.5), (r, y + r * 0.58), (r * 0.94, y + r * 0.8), (r * 0.6, y + r * 0.94), (0, y + r * 0.98)], shell, (x, 0, z), steps=28, parent=parent)


SHELLS = [solid('vo-macaron', c, 0.6, coat=0.15) for c in ('#f7a1bd', '#fbe3c0', '#a9dcc6', '#d9b3e0', '#8a5442')]


def world_of(g, x, y, z):
    v = P(x, y, z)
    while g:
        v, g = g.matrix_basis @ v, g.parent
    return v.x, v.z, -v.y


def cup(x=0.0, z=0.0, s=1.0, turn=0.6, tally=False, steam=True, shade=None):
    """Tách cà phê có hình trái tim trên mặt bọt sữa; `tally` là tách báo lãi của Cafe."""

    def put(g, y):
        k = group((x, y, z), turn)
        k.parent = g
        k.scale = (s, s, s)
        body = shade or WHITE
        lathe('dia-lot', [(0, 0.0), (0.09, 0.0), (0.17, 0.02), (0.175, 0.026), (0.1, 0.012), (0, 0.012)], body, steps=40, parent=k)
        lathe('tach', [(0, 0.014), (0.055, 0.014), (0.09, 0.055), (0.104, 0.125), (0.097, 0.127), (0.084, 0.06), (0, 0.04)], body, steps=40, parent=k)
        tube('vien-tach', circle(0.1005, 0.127, 40), 0.0045, GOLD, parent=k, cyclic=True)
        lathe('mat-ca-phe', [(0, 0.108), (0.096, 0.108), (0.09, 0.09)], COFFEE, steps=32, parent=k)
        prism('tim-sua', [(a, b) for a, b in heart(0.055)], 0.1, 0.1105, CREAM, parent=k)
        tube('quai', [(0.096, 0.1, 0), (0.145, 0.105, 0), (0.15, 0.06, 0), (0.086, 0.045, 0)], 0.011, body, parent=k, taper=[1, 1, 1, 1])
        if tally or steam:
            (CUPS if tally else STEAM).append(world_of(g, x, y + 0.13 * s, z))
    return put


def cake(x=0.0, z=0.0, r=0.25, h=0.2, choco=False, stand=0.1):
    """Bánh kem tròn trên đế, viền búp kem và dâu."""

    def put(g, y):
        k = group((x, y, z))
        k.parent = g
        lathe('de-banh', [(0, 0), (r * 0.6, 0), (r * 0.5, 0.02), (r * 0.18, 0.035), (r * 0.18, stand - 0.03), (r * 1.2, stand - 0.012), (r * 1.22, stand), (0, stand)], WHITE, steps=48, parent=k)
        tube('vien-de', circle(r * 1.21, stand, 56), 0.007, GOLD, parent=k, cyclic=True)
        for i, m in enumerate((SPONGE, CREAM, SPONGE, CREAM)):
            y0, y1 = stand + h * i / 4, stand + h * (i + 1) / 4
            lathe('tang-banh', [(0, y0), (r * 0.985, y0), (r * (1.0 if m is CREAM else 0.985), y1), (0, y1)], m, steps=48, parent=k)
        top = CHOCO if choco else ICING
        # Lớp phủ chảy xuống thành giọt
        outline = [r * (1.03 + 0.0) for _ in range(72)]
        bm = bmesh.new()
        lo = [bm.verts.new((outline[i] * math.cos(i * math.pi / 36), outline[i] * math.sin(i * math.pi / 36), stand + h * (0.84 - 0.34 * abs(math.sin(i * math.pi / 36 * 5.0 + 0.6)) ** 3 - 0.12 * (i % 7 == 0)))) for i in range(72)]
        hi = [bm.verts.new((outline[i] * math.cos(i * math.pi / 36), outline[i] * math.sin(i * math.pi / 36), stand + h * 1.02)) for i in range(72)]
        up = [bm.verts.new((r * 0.95 * math.cos(i * math.pi / 36), r * 0.95 * math.sin(i * math.pi / 36), stand + h * 1.08)) for i in range(72)]
        for a, b in ((lo, hi), (hi, up)):
            for i in range(72):
                bm.faces.new((a[i], a[(i + 1) % 72], b[(i + 1) % 72], b[i]))
        bm.faces.new(up)
        add('lop-phu', bm, top, parent=k)
        for i in range(8):
            a = 2 * math.pi * i / 8
            at = (math.cos(a) * r * 0.72, stand + h * 1.06, math.sin(a) * r * 0.72)
            dollop(at, r * 0.2, r * 0.3, k, choco)
            if i % 2 == 0:
                strawberry((at[0], at[1] + r * 0.16, at[2]), r * 0.4, k)
        strawberry((0, stand + h * 1.06, 0), r * 0.62, k)
    return put


def slice_of(x=0.0, z=0.0, turn=0.0, choco=False):
    """Một miếng bánh trên đĩa nhỏ, có nĩa."""

    def put(g, y):
        k = group((x, y, z), turn)
        k.parent = g
        plate(0.17, k)
        fan = [(0, 0.12)] + [(math.sin(a) * 0.25, 0.12 - math.cos(a) * 0.25) for a in (math.radians(v) for v in range(-22, 23, 4))]
        for i, m in enumerate((SPONGE, CREAM, SPONGE, CHOCO if choco else ICING)):
            prism('mieng-banh', fan, 0.02 + i * 0.034, 0.054 + i * 0.034, m, parent=k)
        dollop((0, 0.155, -0.06), 0.04, 0.055, k)
        strawberry((0, 0.19, -0.06), 0.085, k)
        tube('nia', [(0.12, 0.025, -0.08), (0.13, 0.02, 0.1)], 0.006, GOLD, parent=k)
    return put


def plate(r, parent, at=(0, 0, 0), rim=True):
    lathe('dia', [(0, 0.012), (r * 0.62, 0.012), (r * 0.72, 0.016), (r, 0.03), (r * 1.01, 0.026), (r * 0.7, 0.0), (0, 0.0)], WHITE, at, steps=44, parent=parent)
    if rim:
        tube('vien-dia', circle(r, 0.029, 48), 0.004, GOLD, at=at, parent=parent, cyclic=True)


def parfait(x=0.0, z=0.0, s=1.0):
    def put(g, y):
        k = group((x, y, z), rnd.random() * 6)
        k.parent = g
        k.scale = (s, s, s)
        lathe('ly', [(0, 0), (0.085, 0.0), (0.085, 0.008), (0.018, 0.022), (0.018, 0.06), (0.06, 0.09), (0.1, 0.3), (0.104, 0.3), (0.062, 0.084), (0.022, 0.056)], GLASS, steps=36, parent=k)
        for y0, y1, r0, r1, m in ((0.085, 0.13, 0.052, 0.064, BERRY), (0.13, 0.185, 0.064, 0.076, CREAM), (0.185, 0.225, 0.076, 0.084, SPONGE), (0.225, 0.285, 0.084, 0.096, ICING)):
            lathe('tang-kem', [(0, y0), (r0, y0), (r1, y1), (0, y1)], m, steps=32, parent=k)
        dollop((0, 0.28, 0), 0.105, 0.17, k)
        for a in (0.3, 2.4, 4.5):
            strawberry((math.cos(a) * 0.065, 0.3, math.sin(a) * 0.065), 0.1, k)
        tube('que-banh', [(0.03, 0.3, -0.03), (0.1, 0.52, -0.09)], 0.013, SPONGE, parent=k)
        tube('que-kem', [(-0.02, 0.3, -0.04), (-0.05, 0.54, -0.12)], 0.009, CHOCO, parent=k)
    return put


def tower(x=0.0, z=0.0, rows=4):
    """Tháp macaron."""

    def put(g, y):
        k = group((x, y, z))
        k.parent = g
        plate(0.24, k)
        for j in range(rows):
            many = 7 - j * 2 if j < 3 else 1
            for i in range(many):
                a = 2 * math.pi * i / many + j * 0.5
                r = (0.155 - j * 0.045) if many > 1 else 0
                macaron((math.cos(a) * r, 0.025 + j * 0.078, math.sin(a) * r), 0.066, SHELLS[(i * 2 + j) % 5], k)
    return put


def donuts(x=0.0, z=0.0):
    def put(g, y):
        k = group((x, y, z))
        k.parent = g
        plate(0.2, k)
        for i, (dx, dz, dy, m) in enumerate(((-0.085, 0.04, 0.05, ICING), (0.085, 0.05, 0.05, CHOCO), (0.0, -0.09, 0.05, MINT), (0.0, 0.01, 0.115, CREAM))):
            tube('banh-vong', circle(0.055, dy, 28, dx, dz), 0.036, SPONGE, parent=k, cyclic=True)
            tube('phu-banh', circle(0.055, dy + 0.011, 28, dx, dz), 0.034, m, parent=k, cyclic=True)
    return put


def teapot(x=0.0, z=0.0, turn=0.0):
    def put(g, y):
        k = group((x, y, z), turn)
        k.parent = g
        lathe('am', [(0, 0.0), (0.075, 0.0), (0.125, 0.05), (0.13, 0.1), (0.09, 0.155), (0.06, 0.165), (0, 0.17)], ROSE, steps=44, parent=k)
        lathe('nap', [(0.066, 0.163), (0.05, 0.185), (0.012, 0.195), (0.018, 0.21), (0, 0.222)], GOLD, steps=32, parent=k)
        tube('voi', [(0.11, 0.06, 0), (0.17, 0.09, 0), (0.2, 0.16, 0)], 0.018, ROSE, parent=k, taper=[1.4, 1, 0.8])
        tube('quai-am', [(-0.11, 0.13, 0), (-0.19, 0.14, 0), (-0.19, 0.05, 0), (-0.115, 0.05, 0)], 0.012, GOLD, parent=k, taper=[1, 1, 1, 1])
    return put


# ---------------------------------------------------------------- bàn đấu: chiếc bánh kem

THEIRS = tile_mat('o-dich', '#43211d', '#6e3e33', '#f3b680', '#ffdcb4')
MINE = tile_mat('o-minh', '#bd4c78', '#dc789d', '#ffe6ef', '#fff2ea')


def along(outline, step):
    """Những điểm cách đều nhau trên một đường viền khép kín."""
    edges = list(zip(outline, outline[1:] + outline[:1]))
    total = sum(math.dist(a, b) for a, b in edges)
    many = round(total / step)
    out, walked, i = [], 0.0, 0
    for a, b in edges:
        size = math.dist(a, b)
        while i < many and i * total / many < walked + size:
            t = (i * total / many - walked) / size
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            i += 1
        walked += size
    return out


prism('de-ban', tray(1.5, 1.2), FLOOR - 0.1, FLOOR + 0.05, WHITE, bevel=0.03)
prism('vien-de-ban', tray(1.52, 1.21), FLOOR + 0.0, FLOOR + 0.025, GOLD, bevel=0.01)
prism('bong-lan-duoi', tray(1.0, 0.95), FLOOR, -0.4, SPONGE, bevel=0.06)
prism('lop-kem', tray(1.02, 0.95), -0.52, -0.46, CREAM, bevel=0.03)
prism('lop-dau', tray(0.6, 0.8), -0.42, -0.14, ICING, bevel=0.08, segments=5)
prism('long-ban', tray(-0.1, 0.5), -0.3, -0.075, CHOCO)
prism('khung', tray(0.36, 0.7), -0.16, 0.0, CREAM, hole=tray(-0.14, 0.48), bevel=0.045, segments=5)
prism('chi-vang', tray(0.0, 0.54), -0.02, 0.005, GOLD, hole=tray(-0.05, 0.52), bevel=0.003)
for x, z in along(tray(0.8, 0.86), 0.34):
    if not (WIDE and z > Z1 - 0.1):
        dollop((x, -0.4, z), 0.135, 0.17)
# Nhân kem lộ ra ở rãnh giữa ô
for side, tint, power in ((-1, '#ffab66', 0.5), (1, '#ffd3e2', 0.62)):
    groove(side, glow('ranh', tint, power))
tiles(THEIRS, MINE, [solid('o-thua-dich', '#2c1512', 0.35, coat=0.3, vary=0.25, scale=3), solid('o-thua-minh', '#8c3459', 0.35, coat=0.3, vary=0.25, scale=3)])
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * (W / 2 - 0.06), (Z1 if sz > 0 else Z0) - sz * 0.06
        dollop((x, -0.02, z), 0.2, 0.2)
        strawberry((x, 0.08, z), 0.3)

# ---------------------------------------------------------------- phòng trực và chỗ Special

bz = LAYOUT['bench']
if WIDE:
    prism('san-truc', rounded(W + 0.1, 1.06, 0.3, cz=bz), -0.13, -0.012, WOOD, bevel=0.02)
    prism('vien-truc', rounded(W + 0.24, 1.2, 0.36, cz=bz), -0.17, -0.07, CREAM, bevel=0.04, segments=4)
    prism('truc-dau', rounded(W + 0.2, 1.16, 0.35, cz=bz), -0.33, -0.15, ICING, bevel=0.02)
    prism('truc-kem', rounded(W + 0.24, 1.2, 0.36, cz=bz), -0.39, -0.32, CREAM, bevel=0.03)
    prism('truc-banh', rounded(W + 0.2, 1.16, 0.35, cz=bz), FLOOR, -0.38, SPONGE, bevel=0.02)
    prism('truc-de', rounded(W + 0.8, 1.7, 0.6, cz=bz), FLOOR - 0.1, FLOOR + 0.05, WHITE, bevel=0.03)
    prism('noi-ban', [(-W / 2 - 0.42, Z1 - 0.4), (W / 2 + 0.42, Z1 - 0.4), (W / 2 + 0.42, bz), (-W / 2 - 0.42, bz)], FLOOR, -0.4, SPONGE, bevel=0.05)
    prism('noi-ban', [(-W / 2 - 0.24, Z1 - 0.4), (W / 2 + 0.24, Z1 - 0.4), (W / 2 + 0.24, bz - 0.3), (-W / 2 - 0.24, bz - 0.3)], -0.42, -0.15, ICING, bevel=0.04)
    # Kem chảy xuống mặt trước
    for i in range(37):
        long = 0.05 + 0.13 * abs(math.sin(i * 1.7)) + 0.03 * (i % 3)
        x = (i - 18) * 0.225
        lathe('giot-kem', [(0, -0.12), (0.085, -0.12), (0.085, -0.14 - long), (0.06, -0.19 - long), (0, -0.215 - long)], CREAM, at=(x, 0, bz + 0.555), steps=18)
    for i in range(23):
        dollop(((i - 11) * 0.37, FLOOR + 0.04, bz + 0.68), 0.12, 0.15, pink=i % 2 == 0)
else:
    prism('san-truc', [(-W / 2 + 0.05, SEAM + 0.04), (W / 2 - 0.05, SEAM + 0.04), (W / 2 - 0.05, Z1 - 0.05), (-W / 2 + 0.05, Z1 - 0.05)], -0.13, -0.012, WOOD, bevel=0.01)
    prism('thanh-ngan', [(-W / 2 + 0.05, SEAM - 0.02), (W / 2 - 0.05, SEAM - 0.02), (W / 2 - 0.05, SEAM + 0.05), (-W / 2 + 0.05, SEAM + 0.05)], -0.13, 0.004, CREAM, bevel=0.012)
PLATE_HEART = solid('long-dia', '#ee9ab6', 0.35, coat=0.4)
for i in range(BENCH):
    x = (i - (BENCH - 1) / 2) * 0.86
    lathe('dia-truc', [(0, 0.004), (0.27, 0.004), (0.3, 0.008), (0.365, 0.012), (0.375, 0.004), (0.37, -0.03)], WHITE, at=(x, 0, bz), steps=56)
    lathe('long-dia', [(0, 0.0075), (0.235, 0.0075), (0.24, 0.0)], PLATE_HEART, at=(x, 0, bz), steps=48)
    for r, w in ((0.369, 0.008), (0.262, 0.004)):
        tube('vien-dia', circle(r, 0.01, 64), w, GOLD, at=(x, 0.0, bz), cyclic=True)

SHELL_MINE, SHELL_THEIRS = solid('macaron-dau', '#f08fb0', 0.55, coat=0.2, vary=0.06, scale=6, bump=0.12), solid('macaron-so-co-la', '#74402f', 0.55, coat=0.2, vary=0.08, scale=6, bump=0.12)


def ruffle(x, z, r, y, h, mat):
    """Viền xốp của vỏ macaron."""
    bm = bmesh.new()
    k = 120
    rows = []
    for dy, grow in ((0, 0.97), (0.3, 1.0), (0.7, 1.0), (1, 0.96)):
        rows.append([bm.verts.new((r * (grow + rnd.uniform(-0.014, 0.014)) * math.cos(2 * math.pi * i / k), r * (grow + rnd.uniform(-0.014, 0.014)) * math.sin(2 * math.pi * i / k), y + h * dy)) for i in range(k)])
    for a, b in zip(rows, rows[1:]):
        for i in range(k):
            bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    add('vien-xop', bm, mat, at=(x, 0, z))


for side in (1, -1):
    shell, ring, filling = (SHELL_MINE, MINE_GLOW, CREAM) if side > 0 else (SHELL_THEIRS, THEIR_GLOW, solid('caramel', '#e8a35c', 0.4, coat=0.4))
    for sx in (-1, 1):
        x, z = sx * LAYOUT['x'], side * LAYOUT['z']
        if WIDE:
            lathe('macaron', [(0, 0.004), (0.5, 0.004), (0.57, -0.012), (0.615, -0.05), (0.62, -0.1), (0.5, -0.1)], shell, at=(x, 0, z), steps=72)
            ruffle(x, z, 0.64, -0.15, 0.055, shell)
            lathe('nhan-kem', [(0.5, -0.14), (0.585, -0.15), (0.6, -0.19), (0.585, -0.23), (0.5, -0.24)], filling, at=(x, 0, z), steps=72)
            ruffle(x, z, 0.64, -0.285, 0.055, shell)
            lathe('macaron', [(0.5, -0.28), (0.62, -0.28), (0.615, -0.33), (0.55, -0.39), (0.4, -0.4)], shell, at=(x, 0, z), steps=72)
            lathe('ke-banh', [(0, -0.4), (0.74, -0.4), (0.76, -0.41), (0.74, -0.425), (0.2, -0.45), (0.12, FLOOR + 0.06), (0.34, FLOOR + 0.02), (0.36, FLOOR), (0, FLOOR)], WHITE, at=(x, 0, z), steps=72)
            tube('vien-ke', circle(0.755, -0.41, 80), 0.012, GOLD, at=(x, 0, z), cyclic=True)
        else:
            lathe('macaron', [(0, 0.004), (0.48, 0.004), (0.52, -0.006), (0.54, -0.03), (0.54, -0.08)], shell, at=(x, 0, z), steps=72)
            tube('vien-ke', circle(0.54, -0.012, 80), 0.012, CREAM, at=(x, 0, z), cyclic=True)
        tube('vong', circle(0.475, 0.004, 72), 0.011, ring, at=(x, 0, z), cyclic=True)
        prism('tim', heart(0.24), -0.01, 0.007, CREAM if side > 0 else filling, at=(x, 0, z + 0.02), bevel=0.002)
        prism('tim-trong', heart(0.2), -0.01, 0.0085, shell, at=(x, 0, z + 0.02))

# ---------------------------------------------------------------- sàn quán


def checker(n):
    """Gạch bông hồng và kem xếp chéo, bóng loáng."""
    p = n.pos
    at = n.add('ShaderNodeMapping', {'Vector': p, 'Rotation': (0, 0, math.pi / 4), 'Scale': (0.8, 0.8, 1)}).outputs[0]
    sep = n.add('ShaderNodeSeparateXYZ', {0: at})
    u, v = sep.outputs[0], sep.outputs[1]
    fu, fv = n.math('FLOOR', u), n.math('FLOOR', v)
    odd = n.math('MODULO', n.math('ABSOLUTE', n.math('ADD', fu, fv)), 2.0)
    each = n.add('ShaderNodeTexWhiteNoise', {'Vector': n.add('ShaderNodeCombineXYZ', {0: fu, 1: fv}).outputs[0]}).outputs[0]
    cloud = n.noise(1.7, 6, p, 0.6)
    pink = n.ramp(cloud, [(0.3, rgb('#dc9dab')), (0.7, rgb('#e9b4bd'))])
    cream = n.ramp(cloud, [(0.3, rgb('#f0d3c9')), (0.7, rgb('#f9e6db'))])
    c = n.mix(odd, pink, cream)
    c = n.mix(1.0, c, n.ramp(each, [(0, (0.9,) * 3), (1, (1.06,) * 3)]), 'MULTIPLY')

    def edge(w):
        return n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', w), 0.5))
    gap = n.math('GREATER_THAN', n.math('MAXIMUM', edge(u), edge(v)), 0.491)
    c = n.mix(gap, c, rgb('#cf8d9c'))
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': n.math('MULTIPLY_ADD', cloud, 0.12, 0.1), 'Coat Weight': 0.5, 'Coat Roughness': 0.04, 'Normal': n.bump(n.math('MULTIPLY', gap, -1.0), 0.25, 0.01)}).outputs[0]


bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
add('nen-san', bm, material('san', checker), at=(0, FLOOR, 0), smooth=False)


def rug(cx, cz, rx, rz):
    """Thảm tròn viền ren dưới bàn đấu."""
    def ring(grow, waves=0.0):
        return [(cx + (rx + grow + waves * abs(math.sin(i * math.pi / 720 * 54))) * math.cos(i * math.pi / 360), cz + (rz + grow + waves * abs(math.sin(i * math.pi / 720 * 54))) * math.sin(i * math.pi / 360)) for i in range(720)]
    prism('nen-ren', ring(-0.05, 0.2), FLOOR, FLOOR + 0.012, solid('ren', '#fff1ea', 0.9, vary=0.05, bump=0.5, scale=22))
    prism('nen-tham', ring(-0.12), FLOOR, FLOOR + 0.022, solid('tham', '#b55f80', 0.95, vary=0.14, bump=0.9, scale=26))
    for grow, w in ((-0.3, 0.02), (-0.4, 0.008)):
        k = 160
        tube('nen-chi', [(cx + (rx + grow) * math.cos(i * 2 * math.pi / k), FLOOR + 0.022, cz + (rz + grow) * math.sin(i * 2 * math.pi / k)) for i in range(k)], w, CREAM, cyclic=True)
    for i in range(54):
        a = (i + 0.5) * 2 * math.pi / 54
        lathe('nen-cham', [(0, FLOOR + 0.0135), (0.028, FLOOR + 0.0135), (0.028, FLOOR)], ROSE_DEEP, at=(cx + (rx + 0.03) * math.cos(a), 0, cz + (rz + 0.03) * math.sin(a)), steps=12)


# ---------------------------------------------------------------- bàn ghế
# Đồ trong quán lớn hơn tỉ lệ thật một chút cho khỏi lọt thỏm bên bàn đấu.
BIG = 1.32


def big(g):
    g.scale = (BIG, BIG, BIG)
    return g


def around(x, z, on, chairs=(), r=0.56, cloth=False, turn=0.0):
    """Một bàn cùng các ghế quay vào nó; `chairs` là góc đặt ghế (độ, 0 là bên phải, 90 là phía người xem)."""
    table(x, z, on, r, turn=turn, cloth=cloth)
    for i, deg in enumerate(chairs):
        a = math.radians(deg)
        chair(x + math.cos(a) * (r + 0.3) * BIG, z + math.sin(a) * (r + 0.3) * BIG, math.pi / 2 - a, MINT if i % 3 == 1 else None)


def table(x, z, on=(), r=0.55, h=0.66, turn=0.0, cloth=False):
    g = big(group((x, FLOOR, z), turn))
    lathe('mat-ban', [(0, h), (r - 0.015, h), (r, h - 0.015), (r, h - 0.035), (r - 0.02, h - 0.045), (0, h - 0.045)], MARBLE, steps=72, parent=g)
    tube('vien-ban', circle(r, h - 0.025, 80), 0.014, GOLD, parent=g, cyclic=True)
    if cloth:
        prism('khan-ren', [((r * 0.74 + 0.035 * abs(math.sin(i * math.pi / 360 * 18))) * math.cos(i * math.pi / 180), (r * 0.74 + 0.035 * abs(math.sin(i * math.pi / 360 * 18))) * math.sin(i * math.pi / 180)) for i in range(360)], h, h + 0.004, solid('khan', cloth if isinstance(cloth, str) else '#ffd7e2', 0.85), parent=g)
    lathe('chan-ban', [(0.0, 0.0), (0.27, 0.0), (0.27, 0.018), (0.1, 0.045), (0.032, 0.09), (0.026, h - 0.1), (0.07, h - 0.05), (0, h - 0.045)], GOLD, steps=40, parent=g)
    for item in on:
        item(g, h + (0.004 if cloth else 0))
    return g


def chair(x, z, turn=0.0, cover=None):
    """Ghế tựa hình trái tim; quay mặt về phía −z của nó."""
    g = big(group((x, FLOOR, z), turn))
    lathe('nem-ghe', [(0, 0.445), (0.16, 0.44), (0.225, 0.415), (0.235, 0.385), (0.22, 0.36), (0, 0.36)], cover or VELVET, steps=44, parent=g)
    tube('khung-ngoi', circle(0.225, 0.36, 48), 0.013, GOLD, parent=g, cyclic=True)
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube('chan-ghe', [(c * 0.19, 0.36, s * 0.19), (c * 0.25, 0.0, s * 0.25)], 0.013, GOLD, parent=g)
    back = [(px * 0.27, 0.72 - pz * 0.24, 0.24 + (0.72 - pz * 0.24 - 0.45) * 0.14) for px, pz in heart(1.0)]
    tube('lung-ghe', back, 0.017, GOLD, parent=g, cyclic=True)
    b = group((0, 0.715, 0.262), 0.0, (math.radians(83), 0))
    b.parent = g
    prism('dem-lung', heart(0.2), -0.03, 0.03, cover or VELVET, bevel=0.028, parent=b)
    for sx in (-1, 1):
        tube('thanh-lung', [(sx * 0.15, 0.36, 0.17), (sx * 0.13, 0.62, 0.245)], 0.013, GOLD, parent=g)


def cushion(at, r, mat, parent, turn=0.0, lean=60):
    b = group(at, turn, (math.radians(lean), 0))
    b.parent = parent
    prism('goi', heart(r), -r * 0.3, r * 0.3, mat, bevel=r * 0.28, segments=5, parent=b)


def sofa(x, z, turn, w=1.9, on=()):
    g = big(group((x, FLOOR, z), turn))
    box('than-sofa', (w, 0.26, 0.8), VELVET, (0, 0.1, 0), 0.08, segments=5, parent=g)
    box('lung-sofa', (w, 0.66, 0.22), VELVET, (0, 0.2, 0.34), 0.1, segments=6, parent=g)
    for sx in (-1, 1):
        box('tay-sofa', (0.22, 0.42, 0.8), VELVET, (sx * (w / 2 - 0.06), 0.14, 0), 0.1, segments=6, parent=g)
        tube('chan-sofa', [(sx * (w / 2 - 0.1), 0.12, -0.3), (sx * (w / 2 - 0.08), 0, -0.33)], 0.02, GOLD, parent=g)
        box('nem-sofa', (w / 2 - 0.16, 0.15, 0.56), VELVET, (sx * (w / 4 - 0.08), 0.34, -0.06), 0.065, segments=6, parent=g)
    for i in range(int(w / 0.3)):
        for y in (0.56, 0.72):
            ball(0.016, GOLD, ((i + 0.5 + (y > 0.6) * 0.0) * w / int(w / 0.3) - w / 2, y, 0.228), g)
    for item in on:
        item(g, 0.5)


def pillow(x, z, r=0.17, mat=None, turn=0.0):
    return lambda g, y: cushion((x, y + 0.12, z), r, mat or CREAM, g, turn, 62)


def peroro(x=0.0, z=0.0, s=1.0, turn=0.0):
    """Thú bông Peroro ngồi ăn bánh."""

    def put(g, y):
        k = group((x, y, z), turn)
        k.parent = g
        k.scale = (s, s, s)
        fur = solid('long-trang', '#fffaf6', 0.9, bump=0.25, scale=16)
        ball(0.2, fur, (0, 0.2, 0), k, (1.0, 1.05, 0.95))
        ball(0.16, fur, (0, 0.38, 0), k, (1.05, 1.0, 1.0))
        for sx, dx, dy in ((-1, 0.012, 0.014), (1, -0.004, -0.012)):
            ball(0.052, WHITE, (sx * 0.062, 0.45, -0.115), k)
            ball(0.017, INK, (sx * 0.062 + dx, 0.45 + dy, -0.162), k)
            ball(0.075, fur, (sx * 0.2, 0.22, -0.02), k, (0.5, 1.1, 0.8))
            ball(0.05, YOLK, (sx * 0.08, 0.02, -0.17), k, (1, 0.5, 1.3))
        ball(0.06, YOLK, (0, 0.385, -0.17), k, (1.2, 0.5, 1.3))
        ball(0.035, solid('luoi', '#ff6f8f', 0.4), (0.02, 0.352, -0.21), k, (0.8, 0.35, 1.5))
        ball(0.03, YOLK, (0, 0.555, 0.0), k, (0.7, 1.6, 0.7))
    return put


def bear(x=0.0, z=0.0, s=1.0, turn=0.0):
    def put(g, y):
        k = group((x, y, z), turn)
        k.parent = g
        k.scale = (s, s, s)
        fur = solid('long-gau', '#f3a9bf', 0.95, bump=0.3, scale=18, sub=0.05)
        ball(0.17, fur, (0, 0.17, 0), k, (1, 1.05, 0.9))
        ball(0.15, fur, (0, 0.39, -0.01), k, (1.1, 1, 1))
        ball(0.06, CREAM, (0, 0.36, -0.13), k, (1.15, 0.85, 0.9))
        ball(0.02, CHOCO, (0, 0.385, -0.185), k)
        for sx in (-1, 1):
            ball(0.055, fur, (sx * 0.115, 0.51, 0), k, (1, 1, 0.6))
            ball(0.014, INK, (sx * 0.06, 0.42, -0.145), k)
            ball(0.07, fur, (sx * 0.17, 0.22, -0.06), k, (0.8, 1.2, 0.9))
            ball(0.075, fur, (sx * 0.1, 0.05, -0.16), k, (0.9, 0.8, 1.2))
            ball(0.045, ROSE_DEEP, (sx * 0.045, 0.265, -0.13), k, (1.3, 0.9, 0.6))
    return put


# ---------------------------------------------------------------- đồ lớn trong quán


def globe_lamp(x, z, h=1.75, power=70, turn=0.0):
    """Đèn cây ba bóng tròn."""
    g = group((x, FLOOR, z), turn)
    lathe('de-den', [(0, 0), (0.24, 0), (0.24, 0.02), (0.07, 0.05), (0.022, 0.09), (0.018, h)], GOLD, steps=40, parent=g)
    for a, y, r in ((0.4, h - 0.32, 0.115), (2.5, h - 0.14, 0.13), (4.6, h + 0.04, 0.15)):
        dx, dz = math.cos(a) * 0.2, math.sin(a) * 0.2
        tube('tay-den', [(0, y - 0.18, 0), (dx * 0.8, y - 0.17, dz * 0.8), (dx, y - r * 0.8, dz)], 0.011, GOLD, parent=g, taper=[1, 1, 1])
        lathe('chuoi-den', [(0, y - r), (0.045, y - r), (0.055, y - r * 0.82), (0, y - r * 0.8)], GOLD, at=(dx, 0, dz), steps=24, parent=g)
        ball(r, BULB, (dx, y, dz), g)
    lamp('#ffb87c', power * 1.8, (x, FLOOR + h + 0.32, z), 0.2)


def lantern(x, z, s=1.0, power=16):
    """Đèn trái tim đặt dưới sàn."""
    g = group((x, FLOOR + 0.19 * s, z), rnd.uniform(-0.3, 0.3), (math.radians(68), 0))
    prism('den-tim', heart(0.17 * s), -0.05 * s, 0.05 * s, BULB, bevel=0.045 * s, segments=5, parent=g)
    lathe('chan-den', [(0, FLOOR), (0.11 * s, FLOOR), (0.11 * s, FLOOR + 0.02), (0.03 * s, FLOOR + 0.05), (0, FLOOR + 0.06)], GOLD, at=(x, 0, z), steps=32)
    lamp('#ffa86c', power * 2, (x, FLOOR + 0.55 * s, z), 0.12)


def planter(x, z, r=0.42, k=130, tall=0.0):
    """Chậu hoa hồng; `tall` thì thành cây cầu tròn có thân."""
    y = FLOOR
    lathe('chau', [(0, y), (r * 0.74, y), (r * 0.98, y + 0.32), (r * 1.03, y + 0.35), (r * 0.92, y + 0.355), (r * 0.9, y + 0.28), (0, y + 0.3)], WHITE, at=(x, 0, z), steps=56)
    tube('dai-chau', circle(r * 0.89, y + 0.18, 64), 0.016, GOLD, at=(x, 0, z), cyclic=True)
    leaf, flower = [], []
    if tall:
        tube('than', [(0, y + 0.25, 0), (0.02, y + tall * 0.6, 0), (0, y + tall, 0)], 0.035, CHOCO, at=(x, 0, z))
        cy, br = y + tall + r * 0.6, r * 1.12
        for i in range(k * 9):
            u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            d = br * rnd.uniform(0.8, 1.02)
            (flower if i % 5 == 0 else leaf).append(((x + u.x * d, cy + u.y * d, z + u.z * d), (u.x + rnd.gauss(0, 0.4), -u.z + rnd.gauss(0, 0.4), u.y + rnd.gauss(0, 0.4))))
        ball(br * 0.82, STEM, (x, cy, z))
    else:
        for i in range(k * 4):
            a, d = rnd.random() * 6.283, math.sqrt(rnd.random()) * r * 1.05
            h = 0.34 + (1 - (d / r / 1.05) ** 2) * 0.3 + rnd.uniform(-0.05, 0.03)
            (flower if i % 4 == 0 else leaf).append(((x + math.cos(a) * d, y + h + (0.05 if i % 4 == 0 else 0), z + math.sin(a) * d), (math.cos(a) * d * 2 + rnd.gauss(0, 0.5), -math.sin(a) * d * 2 + rnd.gauss(0, 0.5), 1)))
    cards('la-cay', leaf, LEAF, 0.085)
    cards('hoa-cay', flower, BLOOM, 0.075)


def balloons(x, z, set_):
    """Chùm bóng bay trái tim buộc vào một hộp quà."""
    gift(x, z, 0.3, ROSE)
    for dx, h, dz, r, m in set_:
        g = group((x + dx, FLOOR + h, z + dz), rnd.uniform(-0.35, 0.35), (math.radians(64), 0))
        prism('bong-bay', heart(r), -r * 0.36, r * 0.36, m, bevel=r * 0.33, segments=7, parent=g)
        tube('day', [(x, FLOOR + 0.3, z), (x + dx * 0.7, FLOOR + h * 0.6, z + dz * 0.7), (x + dx, FLOOR + h - r * 0.55, z + dz + r * 0.3)], 0.0045, GOLD, taper=[1, 1, 1])


def gift(x, z, s, mat, turn=0.3, ribbon=None):
    g = group((x, FLOOR, z), turn)
    box('hop-qua', (s, s * 0.8, s), mat, (0, 0, 0), 0.015, parent=g)
    box('nap-hop', (s * 1.08, s * 0.2, s * 1.08), mat, (0, s * 0.72, 0), 0.015, parent=g)
    for size in ((s * 1.1, s * 0.94, s * 0.18), (s * 0.18, s * 0.94, s * 1.1)):
        box('ruy-bang', size, ribbon or CREAM, (0, 0, 0), 0.006, parent=g)
    for sx in (-1, 1):
        tube('no', [(0, s * 0.94, 0), (sx * s * 0.3, s * 1.2, s * 0.05), (sx * s * 0.34, s * 0.98, s * 0.05), (0, s * 0.95, 0)], s * 0.06, ribbon or CREAM, parent=g, taper=[0.6, 1.2, 1.2, 0.6])


def parasol(x, z, r=1.25, h=1.75, turn=0.0):
    g = group((x, FLOOR, z), turn, (math.radians(5), math.radians(-4)))
    k, per = 10, 6
    n4 = k * per
    bm = bmesh.new()
    top = bm.verts.new((0, 0, h + 0.42))
    rows = []
    for rr, y in ((0.3, 0.33), (0.62, 0.17), (1.0, -0.06), (1.015, -0.2)):
        row = []
        for i in range(n4):
            a = 2 * math.pi * i / n4
            dip = abs(math.sin(a * k / 2))
            y1 = y + 0.05 * dip * rr if y > -0.1 else y + 0.05 - 0.07 * dip
            row.append(bm.verts.new((rr * r * (1 - 0.05 * dip) * math.cos(a), rr * r * (1 - 0.05 * dip) * math.sin(a), h + y1)))
        rows.append(row)
    faces = []
    for i in range(n4):
        faces.append((bm.faces.new((top, rows[0][i], rows[0][(i + 1) % n4])), i))
        for a, b in zip(rows, rows[1:]):
            faces.append((bm.faces.new((a[i], b[i], b[(i + 1) % n4], a[(i + 1) % n4])), i))
    for f, i in faces:
        f.material_index = (i // per) % 2
    ob = add('du', bm, None, parent=g)
    for c in ('#fff1ea', '#ee8bab'):
        ob.data.materials.append(solid('vai-du', c, 0.75, sub=0.15))
    lathe('can-du', [(0, 0), (0.3, 0), (0.3, 0.05), (0.04, 0.09), (0.026, 0.12), (0.026, h + 0.44), (0.05, h + 0.48), (0, h + 0.56)], GOLD, steps=36, parent=g)


def words(text, size, mat, parent, at, tilt, depth=0.011, name='segoescb.ttf'):
    """Chữ uốn bằng ống neon."""
    cu = bpy.data.curves.new('chu', 'FONT')
    font = Path('C:/Windows/Fonts') / name
    if font.exists():
        cu.font = bpy.data.fonts.load(str(font), check_existing=True)
    cu.body, cu.size, cu.align_x, cu.align_y = text, size, 'CENTER', 'CENTER'
    cu.fill_mode, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = 'NONE', depth, 3, 6
    ob = bpy.data.objects.new('chu', cu)
    col.objects.link(ob)
    cu.materials.append(mat)
    ob.location, ob.rotation_euler, ob.parent = P(*at), (tilt, 0, 0), parent


def counter(x, z, w=5.0, turn=0.0):
    """Quầy pha chế: mặt đá, thân nan hồng, bảng neon, máy pha cà phê và tủ bánh."""
    g = group((x, FLOOR, z), turn)
    h, d = 0.98, 0.95
    box('than-quay', (w, h - 0.06, d), ROSE_DEEP, (0, 0, 0), 0.03, parent=g)
    k = round(w / 0.17)
    for i in range(k):
        box('nan-quay', (w / k * 0.72, h - 0.26, 0.05), ROSE, ((i + 0.5) * w / k - w / 2, 0.13, d / 2 + 0.012), 0.022, parent=g)
    box('chan-quay', (w + 0.02, 0.11, d + 0.08), CHOCO, (0, 0, 0), 0.01, parent=g)
    box('mat-quay', (w + 0.2, 0.075, d + 0.24), MARBLE, (0, h - 0.06, 0.02), 0.025, parent=g)
    box('nep-quay', (w + 0.22, 0.02, d + 0.26), GOLD, (0, h - 0.075, 0.02), 0.006, parent=g)
    # Bảng neon hơi ngả lên cho người xem đọc được
    sign = group((-w * 0.14, 0.5, d / 2 + 0.12), 0.0, (math.radians(-16), 0))
    sign.parent = g
    box('bang-neon', (2.5, 0.62, 0.04), solid('bang-neon', '#5a2036', 0.3, coat=0.5), (0, -0.31, 0), 0.05, parent=sign)
    words('Cafe SCHALE', 0.43, NEON, sign, (0, 0.0, 0.05), math.pi / 2)
    lamp('#ff6fa6', 5, (0, 0, 0), 0.2, False)
    bpy.context.scene.collection.objects[-1].location = P(*world_of(g, -w * 0.14, 0.45, d / 2 + 0.5))
    top = h + 0.015
    # Máy pha cà phê
    m = group((-w / 2 + 0.75, top, -0.08))
    m.parent = g
    box('may-duoi', (0.95, 0.1, 0.56), STEEL, (0, 0, 0), 0.02, parent=m)
    box('may-lung', (0.95, 0.4, 0.26), ROSE, (0, 0.1, -0.14), 0.03, parent=m)
    box('may-tren', (1.0, 0.2, 0.58), ROSE, (0, 0.44, 0), 0.05, segments=5, parent=m)
    box('may-nap', (0.9, 0.03, 0.46), STEEL, (0, 0.635, 0), 0.012, parent=m)
    for sx in (-1, 1):
        lathe('hong-pha', [(0, 0.34), (0.06, 0.34), (0.065, 0.44), (0, 0.44)], STEEL, at=(sx * 0.22, 0, 0.16), steps=28, parent=m)
        tube('tay-pha', [(sx * 0.22, 0.36, 0.2), (sx * 0.22, 0.34, 0.42)], 0.018, CHOCO, parent=m)
        cup(sx * 0.22, 0.15, 0.62)(m, 0.1)
        for i in range(3):
            lathe('chong-tach', [(0, 0), (0.045, 0), (0.07, 0.09), (0.062, 0.09), (0.04, 0.012), (0, 0.012)], (WHITE, SHELLS[0], WHITE)[i], at=(sx * 0.2 + (i - 1) * 0.15, 0.66, 0.0), steps=24, parent=m)
    # Tủ bánh bằng kính
    v = group((w / 2 - 1.05, top, 0.0))
    v.parent = g
    box('day-tu', (1.7, 0.06, 0.72), GOLD, (0, 0, 0), 0.012, parent=v)
    box('tu-kinh', (1.68, 0.52, 0.7), GLASS, (0, 0.06, 0), 0.03, parent=v)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tube('nep-tu', [(sx * 0.835, 0.06, sz * 0.345), (sx * 0.835, 0.58, sz * 0.345)], 0.012, GOLD, parent=v)
    cake(-0.52, 0.02, 0.2, 0.17)(v, 0.06)
    cake(0.02, -0.02, 0.21, 0.17, True)(v, 0.06)
    cake(0.54, 0.02, 0.19, 0.17)(v, 0.06)
    tower(0.32, 0.0)(g, top)
    parfait(-0.18, 0.12, 0.95)(g, top)
    parfait(0.02, 0.2, 0.95)(g, top)
    lathe('lo-hat', [(0, 0), (0.1, 0), (0.115, 0.03), (0.115, 0.22), (0.08, 0.27), (0, 0.27)], COFFEE, at=(-0.72, top, -0.12), steps=32, parent=g)
    lathe('nap-lo', [(0.085, 0.27), (0.09, 0.3), (0.02, 0.32), (0.02, 0.35), (0, 0.36)], GOLD, at=(-0.72, top, -0.12), steps=32, parent=g)


def menu_board(x, z, turn):
    g = big(group((x, FLOOR, z), turn))
    img = bpy.data.images.load(str(HERE / 'thuc-don.png'), check_existing=True)

    def build(n):
        sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
        at = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY_ADD', sep.outputs[0], 1 / 0.78, 0.5), 1: n.math('DIVIDE', sep.outputs[2], 1.04)}).outputs[0]
        c = n.add('ShaderNodeTexImage', {'Vector': at}, image=img, extension='EXTEND').outputs[0]
        return n.add('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': 0.6, 'Emission Color': c, 'Emission Strength': 0.1}).outputs[0]

    for side, lean in ((1, -17), (-1, 17)):
        b = group((0, 0.05, side * 0.36), 0.0, (math.radians(lean), 0))
        b.parent = g
        box('khung-bang', (0.92, 1.2, 0.05), WOOD, (0, 0, 0), 0.02, parent=b)
        if side > 0:
            box('mat-bang', (0.78, 1.04, 0.01), material('bang', build), (0, 0.08, 0.028), 0.0, parent=b, smooth=False)


def trolley(x, z, turn):
    """Xe đẩy bánh hai tầng."""
    g = big(group((x, FLOOR, z), turn))
    for y in (0.2, 0.66):
        box('tang-xe', (1.15, 0.03, 0.62), MARBLE, (0, y, 0), 0.012, parent=g)
        for sz in (-1, 1):
            tube('thanh-xe', [(-0.57, y + 0.08, sz * 0.31), (0.57, y + 0.08, sz * 0.31)], 0.01, GOLD, parent=g)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tube('cot-xe', [(sx * 0.57, 0.1, sz * 0.31), (sx * 0.57, 0.92 if sx < 0 else 0.76, sz * 0.31)], 0.015, GOLD, parent=g)
            ball(0.06, CHOCO, (sx * 0.57, 0.06, sz * 0.31), g, (0.5, 1, 1))
    tube('tay-day', [(-0.57, 0.92, -0.31), (-0.57, 0.92, 0.31)], 0.018, GOLD, parent=g)
    cake(-0.28, 0.0, 0.22, 0.18)(g, 0.69)
    tower(0.26, -0.08)(g, 0.69)
    slice_of(0.05, 0.2, 0.5)(g, 0.69)
    donuts(-0.2, 0.1)(g, 0.23)
    teapot(0.3, 0.05, 0.4)(g, 0.23)


def arch_window(x, z, turn, w=1.9, h=2.3):
    """Cửa sổ vòm sáng nắng chiều, có rèm."""
    g = group((x, FLOOR, z), turn)
    arch = [(-w / 2, 0.7), (w / 2, 0.7)] + [(math.cos(a) * w / 2, h - w / 2 + 0.7 + math.sin(a) * w / 2 * 0.8) for a in (math.radians(v) for v in range(0, 181, 12))]
    f = group((0, 0, 0), 0.0, (math.radians(90), 0))
    f.parent = g
    flat = [(a, -b) for a, b in arch]
    prism('khung-cua', [(a * 1.12, (b + 1.6) * 1.08 - 1.6) for a, b in flat], -0.09, 0.09, CREAM, bevel=0.03, parent=f)
    pane = material('kinh-nang', lambda n: n.add('ShaderNodeEmission', {'Color': n.ramp(n.add('ShaderNodeSeparateXYZ', {0: n.pos}).outputs[2], [(0.0, rgb('#ffc7a0')), (1.0, rgb('#ffe9ee'))]), 'Strength': 1.5}).outputs[0])
    prism('kinh-nang', flat, -0.1, -0.095, pane, parent=f)
    for v in (-0.17, 0.17):
        box('song', (0.05, h - 0.15, 0.05), CREAM, (v * w, 0.7, 0.1), 0.01, parent=g)
    for y in (1.25, 1.85):
        box('ngang', (w * 0.98, 0.05, 0.05), CREAM, (0, y, 0.1), 0.01, parent=g)
    for sx in (-1, 1):
        for i in range(5):
            tube('rem', [(sx * (w / 2 + 0.3 - i * 0.09), h + 0.65, 0.14 + 0.03 * (i % 2)), (sx * (w / 2 + 0.26 - i * 0.055), 1.35, 0.16), (sx * (w / 2 + 0.33 - i * 0.07), 0.5, 0.16 + 0.03 * (i % 2))], 0.055, ROSE, parent=g, taper=[1, 0.7, 1.15])


def wallpaper(n):
    sep = n.add('ShaderNodeSeparateXYZ', {0: n.obj})
    stripe = n.math('GREATER_THAN', n.math('FRACT', n.math('MULTIPLY', sep.outputs[0], 1.6)), 0.5)
    c = n.mix(stripe, rgb('#f3b3c3'), rgb('#fbdcd9'))
    low = n.math('LESS_THAN', sep.outputs[2], 0.95)
    return n.add('ShaderNodeBsdfPrincipled', {'Base Color': n.mix(low, c, rgb('#fbeee8')), 'Roughness': 0.8}).outputs[0]


def wall(z, windows, w=40):
    box('tuong', (w, 3.6, 0.2), material('giay-dan-tuong', wallpaper), (0, FLOOR, z), 0.0, smooth=False)
    box('phao-tuong', (w, 0.07, 0.3), CREAM, (0, FLOOR + 0.93, z + 0.02), 0.015)
    box('len-tuong', (w, 0.16, 0.28), CREAM, (0, FLOOR, z + 0.02), 0.015)
    for x in windows:
        arch_window(x, z + 0.1, 0.0)


# ---------------------------------------------------------------- bày biện
exec((HERE / f'bay-{A.layout}.py').read_text(encoding='utf8'))

# Cánh hồng và trái tim giấy rơi trên sàn
bits = []
while len(bits) < 260:
    x, z = rnd.uniform(-14, 14), rnd.uniform(-8, 9)
    if abs(x) < W / 2 + 0.8 and Z0 - 0.8 < z < bz + 1.0:
        continue
    if rnd.random() < 0.25 + 0.75 * math.exp(-min((x - a) ** 2 + (z - b) ** 2 for a, b in BLOOMS) / 3):
        bits.append(((x, FLOOR + 0.03, z), (rnd.gauss(0, 0.15), rnd.gauss(0, 0.15), 1)))
cards('nen-canh-hong', bits, BLOOM, 0.06)

# ---------------------------------------------------------------- ánh sáng
world = bpy.data.worlds.new('troi')
scene.world = world
world.use_nodes = True
world.node_tree.nodes.clear()
n = Nodes(world.node_tree)
up = n.add('ShaderNodeSeparateXYZ', {0: n.add('ShaderNodeTexCoord').outputs['Generated']}).outputs[2]
seen = n.add('ShaderNodeBackground', {'Color': n.ramp(up, [(0.0, rgb('#ffe2c8')), (0.35, rgb('#f7b1bf')), (0.8, rgb('#b9698f'))]), 'Strength': 0.75}).outputs[0]
soft = n.add('ShaderNodeBackground', {'Color': rgb('#ffc4d2'), 'Strength': 0.26}).outputs[0]
glossy = n.add('ShaderNodeLightPath').outputs['Is Glossy Ray']
world.node_tree.links.new(n.add('ShaderNodeMixShader', {0: glossy, 1: soft, 2: seen}).outputs[0], n.add('ShaderNodeOutputWorld').inputs[0])

SUN = P(-5.0, 9, -5.6)
sun = bpy.data.lights.new('nang', 'SUN')
sun.color, sun.energy, sun.angle = (1.0, 0.8, 0.6), 5.4, math.radians(1.0)
so = bpy.data.objects.new('nang', sun)
so.visible_glossy = False
so.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(so)

# Tấm chắn nắng khoét hình cửa sổ, chỉ tia bóng mới thấy
SHADE_Y = 5.0
drop = -SUN * ((SHADE_Y - FLOOR) / SUN.z)


def gobo(n):
    at = n.add('ShaderNodeMapping', {'Vector': n.pos, 'Location': (0.5 + drop.x / 36, 0.5 + drop.y / 28, 0), 'Scale': (1 / 36, 1 / 28, 1)}).outputs[0]
    img = n.add('ShaderNodeTexImage', {'Vector': at}, image=bpy.data.images.load(str(HERE / 'nang.png'), check_existing=True), extension='EXTEND')
    img.image.colorspace_settings.name = 'Non-Color'
    return n.add('ShaderNodeBsdfTransparent', {'Color': img.outputs[0]}).outputs[0]


bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
shade = add('chan-nang', bm, material('chan-nang', gobo), at=(0, SHADE_Y, 0), smooth=False)
shade.visible_camera = shade.visible_diffuse = shade.visible_glossy = shade.visible_transmission = False

fill = bpy.data.lights.new('phu', 'AREA')
fill.color, fill.energy, fill.size = (1.0, 0.88, 0.86), 150, 8
fo = bpy.data.objects.new('phu', fill)
fo.location = P(3, 9, 9)
fo.rotation_euler = (P(0, 0, 0) - P(3, 9, 9)).to_track_quat('-Z', 'Y').to_euler()
fo.visible_glossy = False
col.objects.link(fo)
