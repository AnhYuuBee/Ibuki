"""
Những thứ chỉ là ánh sáng: đốm sáng, vệt đạn, vòng xung kích, vòng phép dưới chân, vết cháy, cột sáng.
Vẽ bằng công thức với numpy, trả về ảnh độ sáng từ 0 tới 1. `dong-goi.py` gọi tới tệp này.
"""
import math

import numpy as np

TAU = math.tau


def grid(px, over=3):
    n = px * over
    axis = (np.arange(n) + 0.5) / n * 2 - 1
    x, y = np.meshgrid(axis, -axis)
    return x, y, np.hypot(x, y), np.arctan2(y, x)


def down(img, over=3):
    n = img.shape[0] // over
    return img.reshape(n, over, img.shape[1] // over, over).mean((1, 3))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def line(d, width, soft=0.006, glow=0.0, reach=0.05):
    """Nét rộng `width` quanh chỗ d = 0, kèm quầng sáng nhạt."""
    d = np.abs(d)
    return np.maximum(1 - smooth(width / 2, width / 2 + soft, d), glow * np.exp(-(np.maximum(0, d - width / 2) / reach) ** 1.0))


def fbm(px, seed, octaves=5, start=4, wrap=False):
    rng = np.random.default_rng(seed)
    out = np.zeros((px, px))
    amp = 1.0
    total = 0.0
    n = start
    for _ in range(octaves):
        g = rng.random((n + 1, n + 1))
        if wrap:
            g[:, -1] = g[:, 0]
        t = np.linspace(0, n, px, endpoint=False)
        i = t.astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        a = g[np.ix_(i, i)] * (1 - f)[None] + g[np.ix_(i, i + 1)] * f[None]
        b = g[np.ix_(i + 1, i)] * (1 - f)[None] + g[np.ix_(i + 1, i + 1)] * f[None]
        out += amp * (a * (1 - f)[:, None] + b * f[:, None])
        total += amp
        amp *= 0.55
        n *= 2
    return out / total


def dot(px=64):
    _, _, r, _ = grid(px)
    return down(np.clip(1 - r, 0, 1) ** 2.2)


def glint(px=128, arms=4, thin=0.02):
    """Tia sáng bốn cánh."""
    x, y, r, _ = grid(px)
    out = np.clip(1 - r / 0.4, 0, 1) ** 3 * 0.9
    for k in range(arms // 2):
        a = k * math.pi / (arms // 2)
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        out = np.maximum(out, np.clip(1 - np.abs(u), 0, 1) ** 2.4 * np.exp(-(np.abs(v) / (thin + 0.05 * (1 - np.clip(np.abs(u), 0, 1)) ** 3)) ** 1.2))
    return down(np.clip(out * 1.15, 0, 1))


def streak(px=128):
    """Vệt đạn: đầu tròn sáng rực ở bên phải, đuôi thuôn dần về bên trái."""
    x, y, _, _ = grid(px)
    t = (x + 1) / 2
    wide = 0.62 * np.clip(t, 0, 1) ** 0.8 * np.sqrt(np.clip((0.985 - t) / 0.13, 0, 1).clip(0, 1))
    side = np.clip(1 - np.abs(y) / np.maximum(wide, 1e-3), 0, 1)
    return down(side ** 1.3 * np.clip(t, 0, 1) ** 1.5)


def beam(px=128):
    """Lát cắt ngang của tia năng lượng, có gợn chạy dọc; hai đầu nối liền nhau."""
    x, y, _, _ = grid(px, 1)
    n = fbm(px, 4, 4, 4, wrap=True)
    n2 = fbm(px, 9, 5, 8, wrap=True)
    d = np.abs(y + (n - 0.5) * 0.22)
    out = np.exp(-(d / 0.17) ** 2) + 0.5 * np.exp(-(d / 0.42) ** 2) * (0.35 + n2)
    return np.clip(out, 0, 1) * np.clip((1 - np.abs(y)) / 0.25, 0, 1)


def shock(px=256):
    """Vòng xung kích: mép ngoài gắt, phía trong tan dần, hơi lởm chởm."""
    x, y, r, a = grid(px)
    n = np.sin(a * 9 + 1) * 0.35 + np.sin(a * 17 + 4) * 0.35 + np.sin(a * 31) * 0.3
    edge = 0.93 + 0.018 * n
    out = np.where(r < edge, np.exp(-(edge - r) / (0.11 + 0.03 * n)), 0) * (0.8 + 0.2 * n) * smooth(0, 0.02, edge - r)
    return down(np.clip(out, 0, 1))


def ring(px=256):
    _, _, r, _ = grid(px)
    return down(np.clip(line(r - 0.86, 0.035, 0.01, 0.55, 0.07), 0, 1) * smooth(1, 0.95, r))


def star_path(x, y, points, outer, inner, turn=math.pi / 2):
    """Khoảng cách tới cạnh ngôi sao, âm là bên trong."""
    a = np.arctan2(y, x) - turn
    step = TAU / points
    a = np.abs((a + step / 2) % step - step / 2)
    r = np.hypot(x, y)
    px_, py_ = r * np.cos(a), r * np.sin(a)
    ax, ay, bx, by = outer, 0.0, inner * math.cos(step / 2), inner * math.sin(step / 2)
    nx, ny = by - ay, -(bx - ax)
    ln = math.hypot(nx, ny)
    return ((px_ - ax) * nx + (py_ - ay) * ny) / ln


def circle_ex(px=320):
    """Vòng dưới chân lúc tung EX: vành Halo có khấc, ngôi sao tám cánh và các gạch chia như mặt đồng hồ."""
    x, y, r, a = grid(px)
    out = line(r - 0.93, 0.022, 0.006, 0.5, 0.04)
    out = np.maximum(out, line(r - 0.84, 0.01, 0.006))
    tick = np.abs((a / TAU * 72 + 0.5) % 1 - 0.5)
    long_ = np.abs((a / TAU * 12 + 0.5) % 1 - 0.5)
    out = np.maximum(out, (tick < 0.12) * (r > 0.86) * (r < 0.905) * 0.75)
    out = np.maximum(out, (long_ < 0.045) * (r > 0.74) * (r < 0.84))
    out = np.maximum(out, line(r - 0.7, 0.012, 0.006, 0.3, 0.03))
    for turn in (math.pi / 2, math.pi / 4):
        d = star_path(x, y, 4, 0.7, 0.44, turn)
        out = np.maximum(out, line(d, 0.014, 0.006) * (r < 0.72))
    out = np.maximum(out, line(r - 0.42, 0.018, 0.006, 0.4, 0.035))
    for k in range(4):
        b = k * TAU / 4 + math.pi / 4
        q = np.hypot(x - math.cos(b) * 0.84, y - math.sin(b) * 0.84)
        out = np.where(q < 0.085, line(q - 0.055, 0.02, 0.006), out)
    out = np.maximum(out, 0.16 * smooth(0.95, 0.6, r))
    return down(np.clip(out, 0, 1) * (r < 1))


def circle_heal(px=320):
    x, y, r, a = grid(px)
    out = line(r - 0.92, 0.03, 0.006, 0.6, 0.05)
    k = 8
    b = (a + TAU / k / 2) % (TAU / k) - TAU / k / 2
    u, v = r * np.cos(b) - 0.73, r * np.sin(b)
    arm, half = 0.075, 0.026
    plus = np.minimum(np.maximum(np.abs(u) - arm, np.abs(v) - half), np.maximum(np.abs(v) - arm, np.abs(u) - half))
    out = np.maximum(out, 1 - smooth(0, 0.008, plus))
    out = np.maximum(out, line(r - 0.56, 0.014, 0.006, 0.4, 0.04))
    leaf = np.abs(np.sin(a * 4)) ** 0.7 * 0.22 + 0.3
    out = np.maximum(out, line(r - leaf, 0.014, 0.006, 0.25, 0.03))
    out = np.maximum(out, 0.22 * smooth(0.95, 0.2, r))
    return down(np.clip(out, 0, 1) * (r < 1))


def circle_aura(px=320):
    """Vòng cổ vũ: hai vành ngược chiều và các mũi tên nhỏ hướng ra ngoài."""
    x, y, r, a = grid(px)
    dash = ((a / TAU * 24) % 1 < 0.62)
    out = line(r - 0.93, 0.03, 0.006, 0.5, 0.04) * np.where(dash, 1, 0.25)
    out = np.maximum(out, line(r - 0.83, 0.01, 0.006))
    k = 12
    b = (a + TAU / k / 2) % (TAU / k) - TAU / k / 2
    u, v = r * np.cos(b), np.abs(r * np.sin(b))
    for at in (0.72, 0.64):
        out = np.maximum(out, line(u + v * 0.9 - at, 0.026, 0.008) * (v < 0.075) * (1 if at > 0.7 else 0.6))
    out = np.maximum(out, line(r - 0.5, 0.014, 0.006, 0.4, 0.05))
    out = np.maximum(out, 0.2 * smooth(0.95, 0.3, r))
    return down(np.clip(out, 0, 1) * (r < 1))


def reticle(px=256):
    """Vùng sắp bị nã pháo."""
    x, y, r, a = grid(px)
    out = line(r - 0.9, 0.03, 0.006, 0.4, 0.05) * np.where(((a / TAU * 4 + 0.125) % 1) < 0.75, 1, 0.12)
    out = np.maximum(out, line(r - 0.6, 0.014, 0.006) * np.where(((a / TAU * 16) % 1) < 0.5, 1, 0))
    for d in (x, y):
        o = y if d is x else x
        out = np.maximum(out, (np.abs(d) < 0.012) * (np.abs(o) > 0.42) * (np.abs(o) < 0.98))
    out = np.maximum(out, 0.16 * smooth(0.9, 0.5, r))
    return down(np.clip(out, 0, 1) * (r < 1))


def scorch(px=192):
    _, _, r, a = grid(px, 1)
    n = fbm(px, 21, 5, 5)
    rays = 0.5 + 0.5 * np.sin(a * 11 + n * 9)
    edge = 0.62 + 0.3 * n + 0.1 * rays
    return np.clip(smooth(edge, edge - 0.5, r) * (0.55 + 0.6 * n), 0, 1) * smooth(1, 0.85, r)


def frost(px=256):
    x, y, r, a = grid(px, 1)
    n = fbm(px, 33, 5, 6)
    k = 6
    b = np.abs((a + TAU / k / 2) % (TAU / k) - TAU / k / 2)
    u, v = r * np.cos(b), r * np.sin(b)
    out = np.exp(-(v / 0.012) ** 1.1) * 0.8
    for at in np.arange(0.18, 0.95, 0.13):
        out = np.maximum(out, np.exp(-(np.abs((u - at) - v * 0.62) / 0.012) ** 1.1) * (v < 0.26 * (1 - at * 0.55)) * 0.8)
    veins = np.exp(-np.abs(n - 0.5) * 26)
    return np.clip((out + 0.4 * veins + 0.38 * n) * smooth(1, 0.62, r + (n - 0.5) * 0.3), 0, 1)


def pillar(px=128):
    """Cột sáng đứng, chân rực và nhạt dần lên trên, có các tia dọc."""
    x, y, _, _ = grid(px, 2)
    t = (y + 1) / 2
    rays = 0.55 + 0.45 * np.sin(x * 23 + 1.2) * np.sin(x * 9 + 0.4)
    side = np.clip(1 - (np.abs(x) / 0.92) ** 2.2, 0, 1)
    edge = np.exp(-((np.abs(x) - 0.8) / 0.09) ** 2) * 0.8
    out = (side * rays * 0.6 + edge) * np.clip(1 - t, 0, 1) ** 1.5 * smooth(0, 0.04, t)
    return down(np.clip(out, 0, 1), 2)


def halo(px=128):
    """Vòng Halo trên đầu vỡ tan khi rút lui."""
    x, y, r, a = grid(px)
    gap = np.abs((a / TAU * 6 + 0.5) % 1 - 0.5) > 0.09
    out = line(r - 0.78, 0.07, 0.012, 0.6, 0.06) * np.where(gap, 1, 0.08)
    out = np.maximum(out, line(r - 0.56, 0.025, 0.01))
    return down(np.clip(out, 0, 1) * smooth(1, 0.94, r))


CELLS = {
    'dom': dot, 'loe': glint, 'vet': streak, 'tia': beam, 'song': shock, 'vong': ring, 'vong-ex': circle_ex, 'vong-hoi': circle_heal, 'vong-co-vu': circle_aura,
    'ngam': reticle, 'chay': scorch, 'suong': frost, 'cot': pillar, 'halo': halo,
}
