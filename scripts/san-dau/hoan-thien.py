"""
Chỉnh màu ảnh vừa dựng rồi xuất webp cho trang web.

    python hoan-thien.py <ảnh .exr> <ảnh ra .webp|.png> [--expose 1.0] [--quality 82] [--rim 0B0D26]
    python hoan-thien.py <mặt nạ .exr> <ảnh ra .webp> --mask
    python hoan-thien.py <ảnh .exr> <ảnh ra .webp> --lamps <ảnh tắt đèn .exr>

Các bước: phơi sáng, lóa sáng quanh đèn, nén dải sáng, tăng sắc, mờ dần ra màu rìa ở bốn mép.
"""
import argparse
import os

os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2
import numpy as np
from PIL import Image

args = argparse.ArgumentParser()
args.add_argument('src')
args.add_argument('out')
args.add_argument('--expose', type=float, default=1.0)
args.add_argument('--quality', type=int, default=82)
args.add_argument('--edge', type=float, default=0.07)
args.add_argument('--rim', default='0B0D26', help='màu ở bốn mép ảnh, trùng `rim` của sân trong arena.ts')
args.add_argument('--mask', action='store_true')
args.add_argument('--lamps', help='ảnh cùng góc lúc tắt đèn: ghi ra tỉ lệ sáng khi tắt so với khi bật')
A = args.parse_args()

EDGE = np.frombuffer(bytes.fromhex(A.rim), np.uint8).astype(np.float32) / 255



def read(path):
    return cv2.imread(path, cv2.IMREAD_UNCHANGED)[..., :3][..., ::-1].astype(np.float32)


im = read(A.src)
h, w = im.shape[:2]
if A.mask:
    # Thu mặt nước lại một chút rồi làm mềm mép, để nước gợn không kéo nhòe đồ vật bên cạnh
    m = cv2.GaussianBlur(cv2.erode(im[..., 0], np.ones((3, 3))), (0, 0), 1.3)
    Image.fromarray((np.clip(m, 0, 1) * 255 + 0.5).astype(np.uint8)).convert('RGB').save(A.out, quality=80, method=6)
    raise SystemExit(print(A.out, w, h, os.path.getsize(A.out) // 1024, 'KB'))


def curve(x):
    return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def grade(im):
    im = np.nan_to_num(im) * A.expose
    # Lóa: phần quá sáng loang ra ba cỡ
    hot = np.minimum(np.maximum(im - 0.9, 0), 6)
    im = im + sum(k * cv2.GaussianBlur(hot, (0, 0), w * s) for s, k in ((0.003, 0.28), (0.010, 0.2), (0.032, 0.16)))
    # Nén dải sáng kiểu phim nhưng giữ sắc: nén theo độ sáng, trộn một phần nén theo từng kênh
    lum = (im * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True).astype(np.float32)
    keep = im * (curve(lum * 0.8) / np.maximum(lum, 1e-5))
    im = np.clip(0.35 * keep + 0.65 * curve(im * 0.8), 0, 1)
    im = np.where(im <= 0.0031308, im * 12.92, 1.055 * np.power(np.maximum(im, 1e-6), 1 / 2.4) - 0.055)
    g = (im * [0.299, 0.587, 0.114]).sum(-1, keepdims=True)
    return np.clip(g + (im - g) * 1.14, 0, 1).astype(np.float32)


im = grade(im)
if A.lamps:
    k = np.clip((grade(read(A.lamps)) + 0.03) / (im + 0.03), 0, 1)
    k = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.2)
    Image.fromarray((k * 255 + 0.5).astype(np.uint8)).save(A.out, quality=84, method=6)
    raise SystemExit(print(A.out, w, h, os.path.getsize(A.out) // 1024, 'KB'))

# Nét hơn một chút sau khi khử nhiễu
soft = cv2.GaussianBlur(im.astype(np.float32), (0, 0), max(0.6, w / 2992 * 1.4))
im = np.clip(im + (im - soft) * 0.45, 0, 1)

# Bốn mép tan vào màu rìa
y, x = np.mgrid[0:h, 0:w].astype(np.float32)
d = np.minimum.reduce([x, w - 1 - x, y, h - 1 - y]) / (min(w, h) * A.edge * 2)
k = np.clip(d, 0, 1)[..., None]
k = k * k * (3 - 2 * k)
im = EDGE + (im - EDGE) * k
noise = np.random.default_rng(1).normal(0, 0.5 / 255, im.shape)
Image.fromarray((np.clip(im + noise, 0, 1) * 255 + 0.5).astype(np.uint8)).save(A.out, quality=A.quality, method=6)
print(A.out, w, h, os.path.getsize(A.out) // 1024, 'KB')
