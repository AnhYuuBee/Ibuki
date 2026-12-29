"""
Dựng trọn bộ ảnh của một sân rồi đặt vào static/san-dau. Bản nét hết chừng một tiếng trên máy 4 nhân.

    python tron-bo.py <thư mục tạm> shittim|cafe [--phu]

`--phu` chỉ làm lại phần phụ (mặt sàn, đèn, vị trí đèn và tách nóng), khoảng năm phút.
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'static/san-dau'
TMP, THEME = Path(sys.argv[1]).resolve(), sys.argv[2]
RIM = {'shittim': '0B0D26', 'cafe': '2A0F22'}[THEME]  # trùng `rim` trong src/lib/client/arena.ts


def run(script, *more):
    subprocess.run([sys.executable, HERE / script, *map(str, more)], check=True, stdout=subprocess.DEVNULL)


for layout in ('wide', 'tall'):
    name = f'{THEME}-{layout}'
    run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--mask')
    run('hoan-thien.py', TMP / f'{name}-mask.exr', OUT / f'{name}-san.webp', '--mask')
    run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--samples', 48, '--off')
    run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--samples', 48)
    run('hoan-thien.py', TMP / f'{name}.exr', OUT / f'{name}-den.webp', '--lamps', TMP / f'{name}-off.exr')
    if '--phu' in sys.argv and (OUT / f'{name}.webp').exists():
        continue
    if '--phu' not in sys.argv:
        run('dung.py', THEME, layout, TMP, '--samples', 64)
    run('hoan-thien.py', TMP / f'{name}.exr', OUT / f'{name}.webp', '--rim', RIM)

# Ảnh nhỏ cho bảng chọn sân
im = Image.open(OUT / f'{THEME}-wide.webp').convert('RGB')
w, h = im.size
im.crop((round(w * 0.13), round(h * 0.04), round(w * 0.87), round(h * 0.86))).resize((640, 343), Image.LANCZOS).save(OUT / f'{THEME}.webp', quality=80, method=6)
print('XONG', THEME)
