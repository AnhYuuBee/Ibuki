# Bày biện cho màn ngang. Bảng điểm và danh sách Trường - Khoa che mất hai mép, nên đồ hay nhất dồn vào hai dải
# sát bàn đấu (|x| từ 5,6 tới 7,2); quầy pha chế ở khoảng trống giữa tên trang và thanh menu.
BLOOMS = [(-5.0, -5.4), (6.5, 4.6), (-9.6, 5.4), (9.8, -4.6)]
rug(0, 0.35, 6.1, 6.0)
wall(-9.4, (1.4, 4.6, 7.8, -9.8, -13.0))
counter(-3.5, -7.0, 5.2)
menu_board(0.45, -6.4, -0.12)
planter(1.9, -7.6, 0.42, 130, 1.1)
gift(3.1, -7.3, 0.5, SHELLS[2], 0.4)
gift(3.65, -6.85, 0.34, ROSE, -0.2)
sofa(5.6, -7.7, math.pi, 2.0, on=(pillow(-0.5, 0.05), pillow(0.55, 0.05, 0.16, MINT, 0.3)))

# Bên trái
planter(-4.95, -5.0, 0.32, 100)
gift(-6.2, -5.2, 0.4, SHELLS[2], 0.4)
around(-6.6, -3.15, (cake(-0.06, -0.14, 0.25, 0.21), cup(0.32, 0.18, 1.25), cup(-0.22, 0.33, 1.25)), (195, 100), 0.6, True)
lantern(-6.3, -1.35, 1.1, 14)
globe_lamp(-6.5, 0.35, 1.6, 80, 0.3)
around(-6.95, 2.75, (parfait(0.22, -0.16, 1.2), slice_of(0.12, 0.2, -0.4), cup(-0.24, 0.1, 1.2)), (100, 195), 0.58)
globe_lamp(-6.35, 5.7, 1.7, 60, 1.2)
parasol(-9.9, -5.2, 1.6, 2.2, 0.2)
around(-9.9, -5.2, (parfait(0.15, 0.2), slice_of(-0.2, 0.1, 0.4)), (35, 130))
around(-9.2, -0.9, (tower(-0.1, -0.05), cup(0.28, 0.16, 1.1), donuts(-0.05, 0.33)), (20, 165))
sofa(-10.4, 4.6, 2.5, 1.9, on=(pillow(0.5, 0.05), peroro(-0.42, -0.02, 1.1)))
planter(-12.4, 1.4, 0.48, 130, 1.2)

# Bên phải
planter(4.95, -5.0, 0.32, 100)
# Bàn báo lãi của Cafe: năm tách, bốc khói theo số Credit lãi
around(6.6, -3.15, (teapot(0.0, 0.0, 2.6),) + tuple(cup(math.cos(a) * 0.42, math.sin(a) * 0.42, 1.3, a, tally=True) for a in (math.radians(v) for v in (162, 234, 306, 18, 90))), (-10, 85), 0.64, '#cf6488')
gift(6.2, -5.2, 0.4, ROSE, -0.3)
lantern(6.3, -1.35, 1.1, 14)
globe_lamp(6.5, 0.35, 1.6, 80, 1.9)
trolley(6.95, 2.7, -0.35)
planter(6.55, 4.75, 0.46)
globe_lamp(7.8, 6.0, 1.7, 60, 2.6)
planter(8.6, -6.6, 0.45, 130, 1.15)
sofa(11.2, -4.2, -2.3, 2.0, on=(pillow(-0.55, 0.05, 0.17, MINT), bear(0.4, -0.02, 1.1)))
around(9.5, -3.7, (parfait(-0.1, 0.0, 1.2), slice_of(0.2, 0.2, 0.5)), (80,))
around(9.7, 0.3, (cake(0, -0.08, 0.22, 0.18, True), slice_of(0.25, 0.25, -0.5, True), teapot(-0.3, 0.25, 0.4)), (-20, 150))
balloons(10.0, 4.4, ((-0.55, 1.7, 0.0, 0.38, ICING), (0.45, 2.0, -0.1, 0.4, SHELLS[1]), (0.0, 2.45, 0.1, 0.42, ROSE_DEEP), (0.9, 1.5, 0.2, 0.33, SHELLS[2]), (-1.0, 1.3, 0.2, 0.32, SHELLS[3])))
