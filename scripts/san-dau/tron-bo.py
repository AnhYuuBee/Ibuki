"""
Dựng trọn bộ ảnh của một sân rồi đặt vào static/san-dau. Bản nét hết chừng một tiếng trên máy 4 nhân.

    python tron-bo.py <thư mục tạm> shittim|cafe|ibuki [--phu]

`--phu` chỉ làm lại phần phụ (mặt sàn, đèn, vị trí đèn và tách nóng, độ sâu, món rời), khoảng năm phút.
"""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'static/san-dau'
TMP, THEME = Path(sys.argv[1]).resolve(), sys.argv[2]
RIM = {'shittim': '0B0D26', 'cafe': '2A0F22', 'ibuki': '0E3A4C'}[THEME]  # trùng `rim` trong src/lib/client/arena.ts
EXPOSE = {'ibuki': 1.08}.get(THEME, 1)
ALIVE = THEME == 'ibuki'  # sân có nhân vật chạy quanh thì cần thêm độ sâu và các món rời
SPOTS = HERE.parents[1] / 'src/lib/client/arena-spots.json'


def run(script, *more):
    subprocess.run([sys.executable, HERE / script, *map(str, more)], check=True, stdout=subprocess.DEVNULL)


for layout in ('wide', 'tall'):
    name = f'{THEME}-{layout}'
    run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--mask')
    run('hoan-thien.py', TMP / f'{name}-mask.exr', OUT / f'{name}-san.webp', '--mask')
    if json.loads(SPOTS.read_text(encoding='utf8'))[name]['lamps']:
        run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--samples', 48, '--off')
        run('dung.py', THEME, layout, TMP, '--scale', 0.33, '--samples', 48)
        run('hoan-thien.py', TMP / f'{name}.exr', OUT / f'{name}-den.webp', '--lamps', TMP / f'{name}-off.exr')
    if ALIVE:
        run('dung.py', THEME, layout, TMP, '--scale', 0.5, '--depth')
        run('hoan-thien.py', TMP / f'{name}-sau.exr', OUT / f'{name}-sau.webp', '--depth')
    if '--phu' in sys.argv and (OUT / f'{name}.webp').exists():
        continue
    if '--phu' not in sys.argv:
        run('dung.py', THEME, layout, TMP, '--samples', 64)
    run('hoan-thien.py', TMP / f'{name}.exr', OUT / f'{name}.webp', '--rim', RIM, '--expose', EXPOSE)

if ALIVE:
    run('dung.py', THEME, 'wide', TMP, '--samples', 96, '--atlas')
    run('hoan-thien.py', TMP / f'{THEME}-vat.exr', OUT / f'{THEME}-vat.webp', '--atlas', '--expose', EXPOSE)

# Ảnh nhỏ cho bảng chọn sân. Sân có nhân vật thì ảnh chụp từ trang thật để thấy cả nhân vật, nên đã có là giữ nguyên
small = OUT / f'{THEME}.webp'
if not (ALIVE and small.exists()):
    im = Image.open(OUT / f'{THEME}-wide.webp').convert('RGB')
    w, h = im.size
    im.crop((round(w * 0.13), round(h * 0.04), round(w * 0.87), round(h * 0.86))).resize((640, 343), Image.LANCZOS).save(small, quality=80, method=6)
print('XONG', THEME)
