"""Vẽ các bức dùng trên bãi biển: phù hiệu giữa bàn, bảng vẽ sáp màu, hình vẽ trên cát, bóng lá dừa, và cờ quầy pudding."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
FONTS = Path('C:/Windows/Fonts')
rnd = random.Random(20)


def font(size, *names):
    found = next((FONTS / f for f in names if (FONTS / f).exists()), None)
    return ImageFont.truetype(str(found), size) if found else ImageFont.load_default(size)


KID = ('UDDigiKyokashoN-B.ttc', 'YuGothB.ttc', 'meiryob.ttc', 'msgothic.ttc')


def heart(cx, cy, r, turn=0.0, k=60):
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        x, y = 16 * math.sin(t) ** 3 / 17, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17
        out.append((cx + r * (x * math.cos(turn) - y * math.sin(turn)), cy + r * (x * math.sin(turn) + y * math.cos(turn))))
    return out


def halo(cx, cy, r, squash=0.42):
    """Halo của Ibuki: một vành và năm gai như vương miện mặt trời. Trả về vành trong, vành ngoài và các gai."""
    spikes = []
    for i, deg in enumerate((-162, -126, -90, -54, -18)):
        a, long = math.radians(deg), (1.5, 1.72, 1.95, 1.72, 1.5)[i]
        base = [(cx + math.cos(a + d) * r * 1.02, cy + math.sin(a + d) * r * squash * 1.02) for d in (-0.2, 0.2)]
        spikes.append([base[0], (cx + math.cos(a) * r * long, cy + math.sin(a) * r * (squash * 0.4 + long * 0.52)), base[1]])
    return spikes


def shell(cx, cy, r, turn=0.0):
    """Vỏ sò quạt: đường viền gợn và các đường gân tỏa ra từ gốc."""
    def at(a, d):
        x, y = math.sin(a) * d, -math.cos(a) * d + 0.45
        return cx + r * (x * math.cos(turn) - y * math.sin(turn)), cy + r * (x * math.sin(turn) + y * math.cos(turn))
    edge = [at(-1.15 + 2.3 * i / 60, 1.25 + 0.07 * abs(math.sin(i * math.pi / 60 * 7))) for i in range(61)]
    ribs = [[at(-1.15 + 2.3 * (i + 1) / 7 * 1.0, 0.2), at(-1.15 + 2.3 * (i + 1) / 7, 1.18)] for i in range(6)]
    return [at(0.0, 0.02), *edge], ribs, [at(-1.4, 0.24), at(-0.3, 0.05), at(0.3, 0.05), at(1.4, 0.24), at(0.4, 0.4), at(-0.4, 0.4)]


def emblem():
    """Vòng sóng, vòng vỏ sò xen chấm bi, và ở giữa là halo đội trên chiếc nơ chấm bi của Ibuki."""
    k = 2048
    im = Image.new('L', (k, k), 0)
    d = ImageDraw.Draw(im)
    c = k / 2
    for r, amp, w in ((930, 26, 20), (880, 26, 8)):
        pts = [(c + (r + amp * math.sin(a * 24)) * math.cos(a), c + (r + amp * math.sin(a * 24)) * math.sin(a)) for a in (2 * math.pi * i / 960 for i in range(961))]
        d.line(pts, fill=255, width=w, joint='curve')
    for r, w in ((800, 16), (470, 18), (436, 7)):
        d.ellipse((c - r, c - r, c + r, c + r), outline=255, width=w)
    for i in range(8):
        a = 2 * math.pi * i / 8
        body, ribs, foot = shell(c + math.cos(a) * 632, c + math.sin(a) * 632, 92, a + math.pi / 2)
        d.polygon(body, fill=255)
        d.polygon(foot, fill=255)
        for line in ribs:
            d.line(line, fill=0, width=11)
        b = a + math.pi / 8
        x, y = c + math.cos(b) * 632, c + math.sin(b) * 632
        d.ellipse((x - 34, y - 34, x + 34, y + 34), fill=255)
        for r in (560, 704):
            x, y = c + math.cos(b) * r, c + math.sin(b) * r
            d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=255)
    # Halo
    cy = c - 66
    for s in halo(c, cy, 212):
        d.polygon(s, fill=255)
    d.ellipse((c - 224, cy - 98, c + 224, cy + 98), fill=0)
    d.ellipse((c - 220, cy - 94, c + 220, cy + 94), outline=255, width=34)
    # Nơ chấm bi có hai góc nhọn
    y = c + 200
    for sx in (-1, 1):
        d.polygon([(c + sx * 30, y - 10), (c + sx * 110, y - 92), (c + sx * 196, y - 124), (c + sx * 214, y - 30), (c + sx * 200, y + 86), (c + sx * 100, y + 58), (c + sx * 30, y + 26)], fill=255)
        for px, py in ((76, -30), (122, 20), (134, -58), (172, -10), (168, 48)):
            d.ellipse((c + sx * px - 14, y + py - 14, c + sx * px + 14, y + py + 14), fill=0)
    d.rounded_rectangle((c - 40, y - 34, c + 40, y + 46), 22, fill=255)
    im.resize((1024, 1024), Image.LANCZOS).convert('RGB').save(HERE / 'phu-hieu.png')


def wax(im, draw, color, seed=0):
    """Tô một lớp sáp màu: nét vẽ trong `draw` bị rỗ hạt như giấy ráp."""
    w, h = im.size
    m = Image.new('L', (w, h), 0)
    draw(ImageDraw.Draw(m))
    g = np.random.default_rng(seed).random((h // 2, w // 2)) * 255
    grain = Image.fromarray(g.astype(np.uint8)).resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.1))
    grain = grain.point(lambda v: 255 if v > 108 else 120 if v > 92 else 24)
    edge = m.filter(ImageFilter.GaussianBlur(1.6))
    im.paste(Image.new('RGB', (w, h), color), (0, 0), ImageChops.multiply(edge, grain))


def wobble(points, amp=3.0):
    return [(x + rnd.uniform(-amp, amp), y + rnd.uniform(-amp, amp)) for x, y in points]


def ring(cx, cy, rx, ry, k=40, a0=0.0, a1=6.4):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / k), cy + ry * math.sin(a0 + (a1 - a0) * i / k)) for i in range(k + 1)]


def sign():
    """Bảng gỗ vẽ sáp: tên bãi cát, mặt trời, sóng, Ibuki và Sensei nắm tay nhau."""
    w, h = 1500, 900
    im = Image.new('RGB', (w, h), '#fff8e6')

    def strokes(color, lines, width, seed=1):
        wax(im, lambda d: [d.line(wobble(line, 2.5), fill=255, width=width, joint='curve') for line in lines], color, seed)

    def fill(color, shape, seed=2):
        wax(im, lambda d: d.polygon(shape, fill=255), color, seed)

    # Biển và cát
    for i in range(9):
        y = 742 + i * 20
        strokes('#4cc3e6' if i % 2 else '#8fe0ee', [[(30 + j * 36, y + 13 * math.sin(j * 1.05 + i)) for j in range(41)]], 20, i)
    strokes('#f0c987', [[(40 + j * 60, 704 + rnd.uniform(-6, 6)) for j in range(24)]], 34)
    # Mặt trời chính là halo
    fill('#ffb52e', ring(1352, 158, 66, 66))
    for i in range(10):
        a = i * math.pi / 5
        fill('#ff9a3c', [(1352 + math.cos(a + e) * r, 158 + math.sin(a + e) * r) for e, r in ((-0.17, 82), (0, 132), (0.17, 82))], i)
    # Tên bãi cát
    colors = ('#ff6f9c', '#ffab1f', '#4a5ac8', '#35b7a4', '#ff6f9c', '#ffab1f', '#4a5ac8')
    x = 70
    for i, ch in enumerate('イブキのすなば'):
        size = 190 if i < 3 else 150
        f = font(size, *KID)
        layer = Image.new('L', (w, h), 0)
        ImageDraw.Draw(layer).text((x, 140 + (12 if i % 2 else -8)), ch, font=f, fill=255, anchor='lm', stroke_width=5)
        layer = layer.rotate(rnd.uniform(-5, 5), center=(x + size / 2, 140))
        wax(im, lambda d, L=layer: d.bitmap((0, 0), L, fill=255), colors[i], i + 3)
        x += size * (0.92 if i < 3 else 0.98)

    def child(cx, cy, s, hair, dress, braids):
        fill(dress, [(cx - 44 * s, cy + 30 * s), (cx + 44 * s, cy + 30 * s), (cx + 82 * s, cy + 170 * s), (cx - 82 * s, cy + 170 * s)])
        strokes('#f2b48c', [[(cx - 28 * s, cy + 172 * s), (cx - 30 * s, cy + 232 * s)], [(cx + 28 * s, cy + 172 * s), (cx + 30 * s, cy + 232 * s)]], round(15 * s))
        fill('#ffe3cd', ring(cx, cy - 46 * s, 78 * s, 74 * s))
        fill(hair, [*ring(cx, cy - 56 * s, 92 * s, 86 * s, 30, math.pi, 2 * math.pi), (cx + 60 * s, cy - 62 * s), (cx, cy - 84 * s), (cx - 60 * s, cy - 62 * s)])
        if braids:
            for sx in (-1, 1):
                strokes(hair, [[(cx + sx * 84 * s, cy - 50 * s), (cx + sx * 98 * s, cy + 20 * s), (cx + sx * 84 * s, cy + 86 * s)]], round(26 * s))
        strokes('#3a2c4a', [ring(cx - 28 * s, cy - 40 * s, 6 * s, 8 * s, 10), ring(cx + 28 * s, cy - 40 * s, 6 * s, 8 * s, 10), ring(cx, cy - 24 * s, 26 * s, 20 * s, 12, 0.3, 2.84)], round(8 * s))
        for sx in (-1, 1):
            fill('#ffb3bd', ring(cx + sx * 50 * s, cy - 18 * s, 14 * s, 9 * s, 14))

    child(540, 478, 0.98, '#ffd25c', '#ff9dbd', True)
    for spike in halo(540, 346, 66):
        fill('#ffa733', spike, 7)
    strokes('#ffa733', [ring(540, 346, 70, 23)], 12)
    for sx in (-1, 1):
        fill('#2f2c52', [(540, 392), (540 + sx * 58, 362), (540 + sx * 64, 420)])
    child(860, 448, 1.12, '#54505f', '#eef0ff', False)
    strokes('#4a79d8', [[(860, 488), (860, 586)]], 20)
    strokes('#f2b48c', [[(612, 536), (694, 566), (778, 534)]], 14)
    # Pudding và trái tim
    fill('#ffd66b', [(1160, 510), (1310, 510), (1350, 650), (1120, 650)])
    fill('#a65a2a', [(1156, 474), (1314, 474), (1326, 538), (1290, 524), (1256, 550), (1220, 524), (1184, 550), (1144, 530)])
    fill('#ff5f86', ring(1235, 450, 24, 24, 16))
    for x, y, r in ((250, 380, 46), (700, 400, 34), (1040, 380, 30)):
        fill('#ff7fa4', heart(x, y, r, rnd.uniform(-0.3, 0.3)))
    body, ribs, foot = shell(250, 590, 66, -0.2)
    fill('#c9a5ea', body)
    strokes('#8a63bb', ribs, 7)
    im.save(HERE / 'bang-sap.png')


def doodle():
    """Hình vẽ bằng ngón tay trên cát: trắng là rãnh. Một mặt cười đội halo, trái tim và chữ せんせい."""
    w, h = 1024, 768
    im = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(im)
    pen = 19

    def line(points):
        points = wobble(points, 1.6)
        d.line(points, fill=255, width=pen, joint='curve')
        for x, y in (points[0], points[-1]):
            d.ellipse((x - pen / 2, y - pen / 2, x + pen / 2, y + pen / 2), fill=255)

    line(ring(270, 440, 170, 160, 40, 0.1, 6.35))
    line(ring(210, 420, 12, 16, 12))
    line(ring(330, 420, 12, 16, 12))
    line(ring(270, 460, 74, 62, 16, 0.25, 2.9))
    for sx in (-1, 1):
        line([(270 + sx * 168, 420), (270 + sx * 206, 500), (270 + sx * 172, 560), (270 + sx * 206, 640)])
    line(ring(270, 196, 120, 38, 30))
    for s in halo(270, 192, 112):
        line([s[0], s[1], s[2]])
    a = heart(730, 250, 140, 0.12)
    line([*a, a[0]])
    f = font(124, *KID)
    d.text((748, 560), 'せんせい', font=f, fill=255, anchor='mm', stroke_width=4)
    im.filter(ImageFilter.GaussianBlur(5)).convert('RGB').save(HERE / 'hinh-tren-cat.png')


def leaves():
    """Nhìn từ trên xuống cát, 40 điểm ảnh một mét, tâm ảnh là tâm bàn. Trắng là chỗ nắng chiếu tới, tối là bóng lá dừa."""
    k = 40
    w, h = 36 * k, 28 * k
    im = Image.new('L', (w, h), 255)
    d = ImageDraw.Draw(im)

    def frond(x, z, a, long, bend):
        """Một tàu lá: sống lá cong, hai bên là lá chét thuôn."""
        px, py = w / 2 + x * k, h / 2 + z * k
        steps = 21
        for i in range(steps):
            t = i / steps
            b = a + bend * t
            nx, ny = px + math.cos(b) * long * k / steps, py + math.sin(b) * long * k / steps
            d.line((px, py, nx, ny), fill=70, width=max(2, round(5 * (1 - t))))
            size = long * k * 0.36 * math.sin(math.pi * (0.12 + 0.86 * t)) ** 0.7
            for side in (-1, 1):
                c = b + side * (1.15 - 0.55 * t) + rnd.uniform(-0.07, 0.07)
                tip = (px + math.cos(c) * size, py + math.sin(c) * size)
                e = 0.05 * size
                d.polygon([(px - math.sin(c) * e, py + math.cos(c) * e), tip, (px + math.sin(c) * e, py - math.cos(c) * e)], fill=70)
            px, py = nx, ny

    for cx, cz, r, turn in ((-10.6, -4.4, 4.4, 0.1), (-10.4, 5.4, 4.2, 0.5), (-14.4, 1.0, 4.4, 0.9)):
        for i in range(7):
            a = turn + i * 2 * math.pi / 7 + rnd.uniform(-0.15, 0.15)
            frond(cx, cz, a, r * rnd.uniform(0.85, 1.08), rnd.choice((-1, 1)) * rnd.uniform(0.25, 0.6))
    im = im.filter(ImageFilter.GaussianBlur(2.2))
    # Mặt bàn nắng đều để không rối mắt
    even = Image.new('L', (w, h), 0)
    ImageDraw.Draw(even).rounded_rectangle((w / 2 - 5.7 * k, h / 2 - 5.2 * k, w / 2 + 5.7 * k, h / 2 + 6.4 * k), 40, fill=255)
    Image.composite(Image.new('L', (w, h), 255), im, even.filter(ImageFilter.GaussianBlur(14))).convert('RGB').save(HERE / 'nang.png')


def banner():
    """Tấm rèm trước quầy: chữ プリン và những bánh pudding nhỏ trên sọc vàng kem."""
    w, h = 1800, 420
    im = Image.new('RGB', (w, h), '#fff3d0')
    d = ImageDraw.Draw(im)
    for i in range(12):
        if i % 2:
            d.rectangle((i * w / 12, 0, (i + 1) * w / 12, h), fill='#ffd37a')
    f = font(270, *KID)
    d.text((w / 2, h / 2 + 4), 'プリン', font=f, fill='#ffffff', anchor='mm', stroke_width=34, stroke_fill='#ffffff')
    d.text((w / 2, h / 2 + 4), 'プリン', font=f, fill='#ef5f8d', anchor='mm', stroke_width=10, stroke_fill='#ef5f8d')
    for x in (130, 340, w - 340, w - 130):
        y = h / 2
        d.polygon([(x - 62, y - 48), (x + 62, y - 48), (x + 88, y + 84), (x - 88, y + 84)], fill='#ffb52e')
        d.polygon([(x - 66, y - 74), (x + 66, y - 74), (x + 72, y - 16), (x + 36, y - 30), (x + 6, y - 6), (x - 34, y - 28), (x - 72, y - 10)], fill='#95491f')
        d.ellipse((x - 20, y - 112, x + 20, y - 72), fill='#ef5f8d')
    im.save(HERE / 'rem-quay.png')


emblem()
sign()
doodle()
leaves()
banner()
