# Bày biện cho màn dọc: điện thoại chỉ thấy một dải hẹp hai bên bàn, nên quầy pha chế và bàn báo lãi nằm phía trên.
BLOOMS = [(-4.9, -5.2), (5.0, -5.0), (-5.4, 6.9), (5.4, 7.2)]
rug(0, 0.7, 5.75, 6.75)
wall(-10.2, (-6.4, 3.4, 6.6, 9.8))
counter(-1.35, -7.6, 4.8)
menu_board(1.9, -7.3, -0.1)
planter(-4.6, -8.3, 0.42, 130, 1.0)
globe_lamp(-3.35, -5.75, 1.7, 70, 0.4)
globe_lamp(4.75, -6.3, 1.8, 70, 2.1)
# Bàn báo lãi của Cafe: năm tách, bốc khói theo số Credit lãi
around(3.2, -6.25, (teapot(0.0, 0.0, 2.6),) + tuple(cup(math.cos(a) * 0.42, math.sin(a) * 0.42, 1.3, a, tally=True) for a in (math.radians(v) for v in (162, 234, 306, 18, 90))), (215,), 0.64, '#cf6488')
planter(-4.75, -4.75, 0.34, 110)
planter(5.0, -4.5, 0.34, 110)
sofa(6.4, -8.4, math.pi - 0.2, 2.0, on=(pillow(-0.5, 0.05), bear(0.4, -0.02, 1.1)))
gift(4.4, -8.7, 0.5, SHELLS[2], 0.4)

# Bên trái
parasol(-7.8, -4.9, 1.5, 2.2, 0.2)
around(-7.8, -4.9, (parfait(0.15, 0.2), slice_of(-0.2, 0.1, 0.4)), (35, 130))
around(-6.9, -1.4, (cake(-0.06, -0.14, 0.25, 0.21), cup(0.32, 0.18, 1.25), cup(-0.22, 0.33, 1.25)), (80, 185), 0.6, True)
lantern(-5.0, 0.4, 1.0, 14)
around(-7.0, 2.5, (parfait(-0.2, -0.14, 1.2), slice_of(0.2, 0.12, -0.4), cup(-0.18, 0.3, 1.1)), (95, 180), 0.58)
sofa(-7.9, 6.0, 2.3, 1.9, on=(pillow(0.5, 0.05), peroro(-0.42, -0.02, 1.1)))
globe_lamp(-5.5, 7.6, 1.7, 60, 1.2)

# Bên phải
trolley(6.7, -2.2, -0.35)
lantern(5.0, 0.4, 1.0, 14)
around(7.1, 1.9, (cake(0, -0.08, 0.22, 0.18, True), slice_of(0.25, 0.25, -0.5, True)), (-10, 100))
balloons(7.4, 5.4, ((-0.55, 1.7, 0.0, 0.38, ICING), (0.45, 2.0, -0.1, 0.4, SHELLS[1]), (0.0, 2.45, 0.1, 0.42, ROSE_DEEP), (0.9, 1.5, 0.2, 0.33, SHELLS[2]), (-1.0, 1.3, 0.2, 0.32, SHELLS[3])))
planter(5.7, 7.3, 0.46)
around(8.9, -5.4, (tower(-0.1, 0.0), cup(0.28, 0.2, 1.1)), (60,))
