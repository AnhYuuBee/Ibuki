"""Vẽ hai bức dùng trong cảnh: phù hiệu khảm giữa bàn đấu và hình phấn trên bảng đen."""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
rnd = random.Random(3)


def emblem():
    """Vầng halo và tâm ngắm, nét của riêng Kivotos: vòng dẹt phía trên, vòng tròn và chữ thập phía dưới."""
    k = 2048
    im = Image.new('L', (k, k), 0)
    d = ImageDraw.Draw(im)
    c = k / 2

    def ring(r, w, y=c, flat=1.0):
        d.ellipse((c - r, y - r * flat, c + r, y + r * flat), outline=255, width=w)

    ring(900, 16)
    ring(860, 6)
    for i in range(72):
        a = math.radians(i * 5)
        r0, r1 = (800, 846) if i % 6 else (760, 846)
        d.line((c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * r1, c + math.sin(a) * r1), fill=255, width=6 if i % 6 else 12)
    ring(520, 34)
    ring(440, 10)
    ring(150, 26)
    for i in range(4):
        a = math.radians(i * 90)
        for r0, r1, w in ((200, 700, 30),):
            d.line((c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * r1, c + math.sin(a) * r1), fill=255, width=w)
    for i in range(4):
        a = math.radians(45 + i * 90)
        x, y = c + math.cos(a) * 640, c + math.sin(a) * 640
        s = 46
        d.polygon([(x, y - s), (x + s, y), (x, y + s), (x - s, y)], fill=255)
    im.resize((1024, 1024), Image.LANCZOS).convert('RGB').save(HERE / 'phu-hieu.png')


def board():
    w, h = 2180, 760
    im = Image.new('RGB', (w, h), '#1f4a44')
    d = ImageDraw.Draw(im)
    # Vệt lau bảng
    haze = Image.new('L', (w, h), 0)
    hd = ImageDraw.Draw(haze)
    for _ in range(70):
        x, y = rnd.uniform(-200, w), rnd.uniform(0, h)
        hd.line((x, y, x + rnd.uniform(200, 700), y + rnd.uniform(-60, 60)), fill=rnd.randint(8, 26), width=rnd.randint(30, 90))
    im = Image.composite(Image.new('RGB', (w, h), '#a9c9c0'), im, haze.filter(ImageFilter.GaussianBlur(14)))
    chalk = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(chalk)
    fonts = Path('C:/Windows/Fonts')
    jp = next((fonts / f for f in ('YuGothB.ttc', 'meiryob.ttc', 'msgothic.ttc') if (fonts / f).exists()), None)
    big, mid = (ImageFont.truetype(str(jp), s) if jp else ImageFont.load_default(s) for s in (150, 74))
    d.text((w / 2, 230), '先生、おかえりなさい！', font=big, fill=235, anchor='mm')
    d.text((w / 2, 400), 'S.C.H.A.L.E', font=mid, fill=200, anchor='mm')
    d.line((620, 480, 1560, 480), fill=170, width=7)
    # Vầng halo, ngôi sao, trái tim và cá voi vẽ tay
    for cx, r in ((250, 120), (1930, 120)):
        d.ellipse((cx - r, 150, cx + r, 210), outline=220, width=9)
        d.ellipse((cx - 80, 250, cx + 80, 410), outline=210, width=9)
        d.arc((cx - 45, 290, cx - 10, 330), 180, 360, fill=210, width=8)
        d.arc((cx + 10, 290, cx + 45, 330), 180, 360, fill=210, width=8)
        d.arc((cx - 28, 330, cx + 28, 370), 0, 180, fill=210, width=8)
    for cx, cy, r in ((480, 560, 46), (1700, 560, 46), (1100, 610, 34), (760, 610, 26), (1430, 610, 26)):
        pts = [(cx + math.cos(math.radians(-90 + i * 36)) * (r if i % 2 == 0 else r * 0.42), cy + math.sin(math.radians(-90 + i * 36)) * (r if i % 2 == 0 else r * 0.42)) for i in range(10)]
        d.line(pts + pts[:1], fill=200, width=7, joint='curve')
    grain = Image.effect_noise((w, h), 90).point(lambda v: min(255, int(v * 1.5)))
    chalk = Image.composite(chalk, Image.new('L', (w, h), 0), grain).filter(ImageFilter.GaussianBlur(0.8))
    im.paste(Image.new('RGB', (w, h), '#f6f4ee'), (0, 0), chalk)
    im.save(HERE / 'bang-den.png')


emblem()
board()
