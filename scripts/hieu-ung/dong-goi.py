"""
Gộp mọi ảnh dựng xong thành hai tờ và một bảng kê vị trí cho trang web.

    python dong-goi.py <thư mục tạm>

    static/hieu-ung/lua.webp   lửa, khói, chớp đầu nòng: số liệu, chưa phải màu (xem lua-khoi.py)
    static/hieu-ung/mon.webp   các món nhỏ có màu sẵn, và các vệt sáng (độ sáng nằm ở kênh trong suốt)
    src/lib/client/fx-sheets.json
"""
import json
import os
import sys
from pathlib import Path

os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sang

TMP = Path(sys.argv[1]).resolve() / 'anh'
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'static/hieu-ung'
OUT.mkdir(parents=True, exist_ok=True)
# Mặt đất nằm cao bao nhiêu trong khung, và khung rộng mấy ô: trùng với CLIPS trong lua-khoi.py
CLIPS = {'no-lon': (0.3, 3.3), 'no-nho': (0.32, 2.0), 'khoi': (0.3, 1.7), 'lua': (0.1, 1.5), 'bui': (0.42, 3.6)}
LOOP = {'lua': 8}
EDGE = 2


def read(path):
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED).astype(np.float32)
    return im[..., [2, 1, 0, 3]] if im.shape[2] == 4 else np.dstack([im[..., ::-1], np.ones(im.shape[:2])])


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)


def fade(im, edge=EDGE):
    """Mép ô phải trống hẳn, không thì khi thu nhỏ ảnh sẽ lem sang ô bên."""
    im = im.copy()
    im[:edge] = im[-edge:] = 0
    im[:, :edge] = im[:, -edge:] = 0
    return im


def fire(im, k, fine, crisp):
    """Độ nóng, nắng và ánh phụ nén về 0..1; màu khói chia lại cho độ đục để pha được với mọi nền."""
    a = np.clip(im[..., 3], 0, 1)
    solid = np.maximum(a, 0.02)
    raw = np.maximum(0, im[..., 0])
    heat = 1 - np.exp(-raw * k)
    # Quả cầu lửa sáng gần đều nhau nên nhìn bẹt: đẩy tương phản giữa múi lửa và khe lửa lên
    # Trung bình quanh mỗi điểm chỉ tính phần có lửa, không thì viền ngoài hóa trắng còn lõi lại sẫm
    lit = np.clip(raw * 6, 0, 1).astype(np.float32)
    near, wide = (cv2.GaussianBlur(heat * lit, (0, 0), s * heat.shape[0]) / np.maximum(cv2.GaussianBlur(lit, (0, 0), s * heat.shape[0]), 1e-3) for s in (0.014, 0.05))
    heat = np.clip(heat + (heat - near) * fine + (heat - wide) * crisp, 0, 1) * lit
    return fade(np.dstack([heat, np.sqrt(np.clip(im[..., 1] / solid, 0, 1)), np.sqrt(np.clip(im[..., 2] / solid, 0, 1)) * (a > 0.01), a]))


def shelf(items, width):
    """Xếp các ô thành từng kệ, ô cao trước."""
    x = y = tall = 0
    spots = {}
    for name, (w, h) in sorted(items.items(), key=lambda it: (-it[1][1], -it[1][0], it[0])):
        if x + w > width:
            x, y, tall = 0, y + tall, 0
        spots[name] = (x, y)
        x, tall = x + w, max(tall, h)
    return spots, y + tall


def sheet(pieces, width, file, quality):
    spots, height = shelf({name: im.shape[1::-1] for name, (im, *_) in pieces.items()}, width)
    height = -(-height // 4) * 4
    page = np.zeros((height, width, 4), np.float32)
    table = {}
    for name, (im, cols, frames, foot, size) in pieces.items():
        x, y = spots[name]
        h, w = im.shape[:2]
        page[y:y + h, x:x + w] = im
        rows = -(-frames // cols)
        table[name] = [round(v, 6) for v in (x / width, y / height, w / cols / width, h / rows / height)] + [cols, frames, foot, size]
    out = Image.fromarray((np.clip(page, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    out.save(OUT / file, quality=quality, method=6, exact=True, alpha_quality=88)
    print(file, out.size, round((OUT / file).stat().st_size / 1024), 'KB')
    return table


hot = {}
for name, (foot, size) in CLIPS.items():
    files = sorted((TMP / name).glob('*.exr'))
    if not files:
        print('thiếu', name)
        continue
    ims = [fire(read(f), *((0.48, 0.2, 0.35) if name == 'lua' else (0.38, 1.3, 0.8))) for f in files]
    if name.startswith('no-'):
        # Lửa không tắt phụt: khe giữa các cụm khói còn đỏ thêm vài khung hình rồi mới nguội
        for before, im in zip(ims, ims[1:]):
            left = cv2.GaussianBlur(before[..., 0], (0, 0), 1.2) * 0.8 * (1.12 - im[..., 1]) - 0.012
            im[..., 0] = np.maximum(im[..., 0], np.clip(left, 0, 1) * np.clip(im[..., 3] * 1.5, 0, 1))
    if name == 'lua':
        # Ngọn lửa có lúc chạm đỉnh khung: cho tắt dần ở mép thay vì bị cắt ngang, và xóa hạt nhiễu lúc dựng
        px = ims[0].shape[0]
        near = np.minimum(np.arange(px), np.arange(px)[::-1]) / px
        side = np.clip(near / 0.09, 0, 1)[None, :, None]
        top = np.clip(np.arange(px) / px / 0.26, 0, 1)[:, None, None]
        ims = [np.clip(cv2.GaussianBlur(im, (0, 0), 0.8), 0, 1) * side * top for im in ims]
    if name in LOOP:
        # Nối đầu với đuôi: đoạn cuối hòa dần vào đoạn đầu
        n = LOOP[name]
        body = len(ims) - n
        ims = [ims[i] if i >= n else ims[body + i] * (1 - i / n) + ims[i] * (i / n) for i in range(body)]
    px = ims[0].shape[0]
    cols = min(len(ims), 2048 // px)
    rows = -(-len(ims) // cols)
    strip = np.zeros((rows * px, cols * px, 4), np.float32)
    for i, im in enumerate(ims):
        strip[i // cols * px:i // cols * px + px, i % cols * px:i % cols * px + px] = im
    hot[name] = (strip, cols, len(ims), foot, size)
for file in sorted((TMP / 'mon').glob('chop-*.exr')):
    im = read(file)
    heat = 1 - np.exp(-np.maximum(0, im[..., 0]) * 0.9)
    hot[file.stem] = (fade(np.dstack([heat, heat * 0, heat * 0, heat])), 1, 1, 0.5, 2.4)

items = {}
for file in sorted((TMP / 'mon').glob('*.exr')):
    if file.stem.startswith('chop-'):
        continue
    im = read(file)
    a = np.clip(im[..., 3:], 0, 1)
    items[file.stem] = (fade(np.dstack([srgb(im[..., :3] / np.maximum(a, 1e-3)), a])), 1, 1, 0.27 if file.stem in ('vom', 'bang-sau', 'bang-truoc') else 0.5, 1.9 if file.stem in ('vom', 'bang-sau', 'bang-truoc') else 1)
for name, make in sang.CELLS.items():
    light = make()
    # Tia năng lượng chạy lặp theo chiều ngang nên giữ nguyên hai đầu
    cell = np.dstack([light * 0 + 1] * 3 + [light])
    items[name] = (cell if name == 'tia' else fade(cell), 1, 1, 0.02 if name == 'cot' else 0.5, 1)

table = {'lua': sheet(hot, 2048, 'lua.webp', 86), 'mon': sheet(items, 1024, 'mon.webp', 88)}
rows = ',\n'.join(f'\t"{part}": {{\n' + ',\n'.join(f'\t\t"{k}": {json.dumps(v)}' for k, v in cells.items()) + '\n\t}' for part, cells in table.items())
(ROOT / 'src/lib/client/fx-sheets.json').write_text('{\n' + rows + '\n}\n', encoding='utf8', newline='\n')
