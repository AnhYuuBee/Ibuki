"""Vẽ ba bức dùng trong quán: phù hiệu giữa bàn đấu, bảng thực đơn, và những vạt nắng rọi qua cửa sổ."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
FONTS = Path('C:/Windows/Fonts')
rnd = random.Random(5)


def font(size, *names):
    found = next((FONTS / f for f in names if (FONTS / f).exists()), None)
    return ImageFont.truetype(str(found), size) if found else ImageFont.load_default(size)


def heart(cx, cy, r, turn=0.0, k=60):
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        x, y = 16 * math.sin(t) ** 3 / 17, -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17
        out.append((cx + r * (x * math.cos(turn) - y * math.sin(turn)), cy + r * (x * math.sin(turn) + y * math.cos(turn))))
    return out


def emblem():
    """Khăn ren: vòng cánh sò, vòng chấm, tám trái tim quanh một trái tim lớn đội halo."""
    k = 2048
    im = Image.new('L', (k, k), 0)
    d = ImageDraw.Draw(im)
    c = k / 2
    for i in range(32):
        a = 2 * math.pi * i / 32
        x, y = c + math.cos(a) * 860, c + math.sin(a) * 860
        turn = math.degrees(a)
        d.arc((x - 92, y - 92, x + 92, y + 92), turn - 100, turn + 100, fill=255, width=16)
        d.ellipse((x - 20, y - 20, x + 20, y + 20), fill=255)
    for r, w in ((800, 20), (762, 7), (470, 22), (430, 7)):
        d.ellipse((c - r, c - r, c + r, c + r), outline=255, width=w)
    for i in range(8):
        a = 2 * math.pi * i / 8 + math.pi / 8
        d.polygon(heart(c + math.cos(a) * 616, c + math.sin(a) * 616, 82, a + math.pi / 2), fill=255)
        b = a + math.pi / 8
        x, y = c + math.cos(b) * 616, c + math.sin(b) * 616
        d.ellipse((x - 24, y - 24, x + 24, y + 24), fill=255)
    big = heart(c, c + 40, 270)
    d.line([*big, big[0], big[1]], fill=255, width=34, joint='curve')
    d.ellipse((c - 190, c - 330, c + 190, c - 236), outline=255, width=24)
    im.resize((1024, 1024), Image.LANCZOS).convert('RGB').save(HERE / 'phu-hieu.png')


def menu():
    w, h = 900, 1200
    im = Image.new('RGB', (w, h), '#4a2a34')
    haze = Image.new('L', (w, h), 0)
    hd = ImageDraw.Draw(haze)
    for _ in range(50):
        x, y = rnd.uniform(-200, w), rnd.uniform(0, h)
        hd.line((x, y, x + rnd.uniform(200, 600), y + rnd.uniform(-80, 80)), fill=rnd.randint(8, 24), width=rnd.randint(30, 90))
    im = Image.composite(Image.new('RGB', (w, h), '#e8b9c4'), im, haze.filter(ImageFilter.GaussianBlur(14)))
    d = ImageDraw.Draw(im)
    jp = ('YuGothB.ttc', 'meiryob.ttc', 'msgothic.ttc')
    d.text((w / 2, 150), 'Cafe SCHALE', font=font(106, 'segoescb.ttf', 'segoeprb.ttf', *jp), fill='#ffd9e6', anchor='mm')
    d.line((130, 250, w - 130, 250), fill='#ffb3cd', width=8)
    d.text((w / 2, 345), '本日のおすすめ', font=font(92, *jp), fill='#fff4ea', anchor='mm')
    for i, (name, price) in enumerate((('いちごパフェ', '10'), ('ミレニアムラテ', '6'), ('紅茶とロールケーキ', '8'))):
        y = 480 + i * 120
        d.text((90, y), name, font=font(68, *jp), fill='#ffe3b8', anchor='lm')
        d.text((w - 90, y), price, font=font(68, *jp), fill='#ffe3b8', anchor='rm')
    # Ly parfait vẽ phấn
    cx, y = w / 2, 915
    for a, b in (((cx - 90, y), (cx - 40, y + 210)), ((cx + 90, y), (cx + 40, y + 210)), ((cx - 40, y + 210), (cx + 40, y + 210)), ((cx - 90, y), (cx + 90, y)), ((cx - 74, y + 70), (cx + 74, y + 70)), ((cx - 58, y + 135), (cx + 58, y + 135)), ((cx, y + 210), (cx, y + 255)), ((cx - 60, y + 255), (cx + 60, y + 255))):
        d.line((*a, *b), fill='#ffffff', width=9)
    d.ellipse((cx - 70, y - 78, cx + 70, y + 20), outline='#ffffff', width=9)
    d.polygon(heart(cx, y - 100, 46), fill='#ff86a8')
    for x in (150, w - 150):
        d.polygon(heart(x, 1050, 60, 0.25 if x < cx else -0.25), fill='#ff9dbb')
    im.save(HERE / 'thuc-don.png')


def sunlight():
    """Nhìn từ trên xuống sàn, 40 điểm ảnh một mét, tâm ảnh là tâm bàn. Trắng là chỗ nắng chiếu tới."""
    k = 40
    w, h = 36 * k, 28 * k
    im = Image.new('L', (w, h), 92)
    d = ImageDraw.Draw(im)

    def spot(x, z):
        return (w / 2 + x * k, h / 2 + z * k)

    # Mỗi khung cửa là sáu ô kính nghiêng theo hướng nắng
    for x, z, wide, long in ((-9.6, -2.6, 2.6, 4.4), (-12.9, -1.4, 2.6, 4.4), (-8.2, 3.6, 2.6, 4.2), (6.3, -4.6, 2.5, 4.0), (9.6, -3.6, 2.5, 4.2), (7.6, 2.2, 2.5, 4.2), (11.0, 3.2, 2.5, 4.2), (-1.4, 6.9, 2.8, 3.2), (2.4, 7.2, 2.8, 3.2)):
        for i in range(2):
            for j in range(3):
                a, b = i * wide / 2 + 0.07, j * long / 3 + 0.07
                corners = [(a, b), (a + wide / 2 - 0.14, b), (a + wide / 2 - 0.14, b + long / 3 - 0.14), (a, b + long / 3 - 0.14)]
                d.polygon([spot(x + p + q * 0.35, z + q) for p, q in corners], fill=255)
    # Bóng lá ngoài cửa
    for _ in range(420):
        cx, cz = rnd.choice(((-9, 0), (-12, 2), (8, -3), (10, 4), (0, 8)))
        x, y = spot(cx + rnd.gauss(0, 1.7), cz + rnd.gauss(0, 1.7))
        r = rnd.uniform(4, 11)
        a = rnd.random() * 6.283
        d.polygon([(x + math.cos(a) * r, y + math.sin(a) * r), (x - math.sin(a) * r * 0.4, y + math.cos(a) * r * 0.4), (x - math.cos(a) * r, y - math.sin(a) * r), (x + math.sin(a) * r * 0.4, y - math.cos(a) * r * 0.4)], fill=100)
    im = im.filter(ImageFilter.GaussianBlur(1.6))
    # Mặt bàn sáng đều để không rối mắt
    even = Image.new('L', (w, h), 0)
    ImageDraw.Draw(even).rounded_rectangle((*spot(-5.6, -4.8), *spot(5.6, 6.2)), 40, fill=255)
    Image.composite(Image.new('L', (w, h), 150), im, even.filter(ImageFilter.GaussianBlur(22))).convert('RGB').save(HERE / 'nang.png')


emblem()
menu()
sunlight()
