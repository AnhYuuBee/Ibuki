"""
Mô phỏng lửa và khói bằng Mantaflow của Blender, rồi dựng thành các chuỗi ảnh cho hiệu ứng trận đấu.

    blender -b --factory-startup -P lua-khoi.py -- <thư mục tạm> <tên cảnh|tat-ca> [--chi-dung]

Phải chạy bằng bản Blender đầy đủ; gói `bpy` cài qua pip thiếu phần mô phỏng.
`--chi-dung` là dùng lại mô phỏng đã có, chỉ dựng ảnh lại.

Ảnh ra không phải màu thật mà là số liệu: đỏ là độ nóng của lửa, xanh lá là nắng rọi lên khói, xanh dương là
ánh phụ từ dưới và phía sau, độ đục là khói. Lúc chơi mới pha màu, nên một chuỗi dùng được cho mọi loại đạn.
Trục viết theo Blender: x sang phải, y ra xa, z lên trên. Mặt đất là z = 0.
"""
import ctypes
import math
import random
import shutil
import sys
from pathlib import Path

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
TMP, WHICH, ONLY_RENDER = Path(argv[0]).resolve(), argv[1], '--chi-dung' in argv
if sys.platform == 'win32':
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)
PITCH = math.radians(46)  # góc máy của màn ngang, xem POSE trong src/lib/client/arena.ts

# size: bề ngang khung hình tính bằng ô bàn cờ; foot: mặt đất nằm cao bao nhiêu trong khung (0 là đáy)
CLIPS = {
    'no-lon': dict(px=224, size=3.3, foot=0.3, frames=[2 + round(i * 1.35) for i in range(32)], box=(3.5, 3.5, 3.2), res=104, noise=2, kind='blast', dens=38, heat=52, spp=48),
    'no-nho': dict(px=144, size=2.0, foot=0.32, frames=[2 + round(i * 1.25) for i in range(24)], box=(2.2, 2.2, 2.0), res=72, noise=2, kind='pop', dens=60, heat=80, spp=48),
    'khoi': dict(px=128, size=1.7, foot=0.3, frames=[3 + i * 2 for i in range(24)], box=(1.9, 1.9, 1.9), res=64, noise=2, kind='puff', dens=26, heat=0, spp=48),
    'lua': dict(px=128, size=1.5, foot=0.1, frames=[30 + i for i in range(32)], box=(1.2, 1.2, 1.9), res=72, noise=2, kind='flame', dens=10, heat=9, spp=48),
    'bui': dict(px=208, size=3.6, foot=0.42, frames=[2 + round(i * 1.4) for i in range(20)], box=(3.8, 3.8, 0.9), res=112, noise=1, kind='ring', dens=26, heat=0, spp=48),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def flow(obj, **props):
    mod = obj.modifiers.new('flow', 'FLUID')
    mod.fluid_type = 'FLOW'
    settings = mod.flow_settings
    settings.flow_behavior = 'INFLOW'
    for key, value in props.items():
        setattr(settings, key, value)
    obj.hide_render = True
    return settings


def ball(at, r, seed=0, squash=1.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=at)
    obj = bpy.context.object
    rnd = random.Random(seed)
    shift = Vector((rnd.random() * 50, rnd.random() * 50, rnd.random() * 50))
    from mathutils import noise
    for v in obj.data.vertices:
        v.co *= 1 + 0.35 * noise.noise(v.co / r * 1.4 + shift)
        v.co.z *= squash
    return obj


def until(settings, last):
    """Chỉ phun tới khung hình này."""
    settings.use_inflow = True
    settings.keyframe_insert('use_inflow', frame=1)
    settings.use_inflow = False
    settings.keyframe_insert('use_inflow', frame=last + 1)


def fly(obj, start, end, first, last):
    obj.location = start
    obj.keyframe_insert('location', frame=first)
    obj.location = end
    obj.keyframe_insert('location', frame=last)
    for curve in obj.animation_data.action.fcurves:
        for key in curve.keyframe_points:
            key.interpolation = 'QUAD'
            key.easing = 'EASE_OUT'


def build(kind):
    rnd = random.Random(11)
    if kind in ('blast', 'pop'):
        big = kind == 'blast'
        k = 1 if big else 0.56
        core = ball((0, 0, 0.34 * k), 0.34 * k, 1)
        s = flow(core, flow_type='BOTH', fuel_amount=1.5, temperature=2.4, density=1.0, use_initial_velocity=True, velocity_normal=2.6 if big else 1.9)
        until(s, 4 if big else 3)
        # Những cụm lửa văng ra tứ phía kéo theo khói, để quả nổ có hình có khối chứ không tròn vo
        many = 9 if big else 6
        for i in range(many):
            turn = i / many * math.tau + rnd.uniform(-0.25, 0.25)
            up = rnd.uniform(0.25, 1.15)
            way = Vector((math.cos(turn), math.sin(turn), up)).normalized()
            far = rnd.uniform(0.75, 1.25) * k
            r = rnd.uniform(0.09, 0.15) * k
            lump = ball((0, 0, 0), r, 10 + i)
            fly(lump, Vector((0, 0, 0.3 * k)) + way * 0.2 * k, Vector((0, 0, 0.25 * k)) + way * far, 1, 9 if big else 7)
            s = flow(lump, flow_type='BOTH', fuel_amount=1.1, temperature=2.0, density=1.0, use_initial_velocity=True, velocity_factor=0.5)
            until(s, 6 if big else 5)
    elif kind == 'puff':
        for i in range(4):
            lump = ball((rnd.uniform(-0.16, 0.16), rnd.uniform(-0.16, 0.16), 0.26 + rnd.uniform(-0.06, 0.12)), rnd.uniform(0.13, 0.2), 30 + i)
            s = flow(lump, flow_type='SMOKE', temperature=0.7, density=1.0, use_initial_velocity=True, velocity_normal=0.9)
            until(s, 4)
    elif kind == 'flame':
        for i, (x, y, r) in enumerate([(0, 0, 0.17), (0.27, 0.04, 0.1), (-0.27, -0.03, 0.11), (0.1, 0.2, 0.09), (-0.1, -0.2, 0.09), (0.17, -0.16, 0.08), (-0.18, 0.15, 0.08)]):
            lump = ball((x, y, 0.09), r, 50 + i, 0.45)
            s = flow(lump, flow_type='FIRE', fuel_amount=1.0, temperature=3.0, use_initial_velocity=True, velocity_coord=(0, 0, 1.0))
            # Mỗi đốm lúc bùng lúc xẹp, lửa mới tách thành từng lưỡi thay vì thành một cột
            for frame in range(1, 66, 3):
                s.fuel_amount = 0.85 + 0.55 * math.sin(frame * 0.62 + i * 2.1) + rnd.uniform(-0.15, 0.15)
                s.keyframe_insert('fuel_amount', frame=frame)
    elif kind == 'ring':
        # Góc văng, tầm văng và lúc tắt đều lệch nhau, không thì vòng bụi xòe đều như cánh hoa
        for i in range(46):
            turn = rnd.uniform(0, math.tau)
            way = Vector((math.cos(turn), math.sin(turn), 0))
            lump = ball((0, 0, 0), rnd.uniform(0.05, 0.12), 70 + i, 0.7)
            fly(lump, way * rnd.uniform(0.15, 0.4) + Vector((0, 0, 0.08)), way * rnd.uniform(0.7, 1.4) + Vector((0, 0, rnd.uniform(0.07, 0.2))), 1, rnd.randint(9, 16))
            s = flow(lump, flow_type='SMOKE', temperature=0.25, density=rnd.uniform(0.35, 0.8), use_initial_velocity=True, velocity_factor=0.7)
            until(s, rnd.randint(4, 10))


def domain(name, clip):
    x, y, z = clip['box']
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z / 2 - 0.02))
    obj = bpy.context.object
    obj.scale = (x, y, z)
    bpy.ops.object.transform_apply(location=False, rotation=False)
    mod = obj.modifiers.new('fluid', 'FLUID')
    mod.fluid_type = 'DOMAIN'
    s = mod.domain_settings
    s.domain_type = 'GAS'
    s.resolution_max = clip['res']
    # Dấu gạch chéo ngược trong đường dẫn làm Mantaflow hiểu nhầm thành ký tự đặc biệt
    s.cache_directory = (TMP / name).as_posix()
    s.cache_type = 'ALL'
    s.cache_frame_start, s.cache_frame_end = 1, max(clip['frames'])
    s.use_adaptive_domain = False
    s.use_collision_border_bottom = True
    for side in ('front', 'back', 'left', 'right', 'top'):
        setattr(s, f'use_collision_border_{side}', False)
    s.use_noise = clip['noise'] > 1
    if s.use_noise:
        s.noise_scale = clip['noise']
        s.noise_strength = 1.1 if clip['kind'] != 'flame' else 0.5
    s.vorticity = 0.22
    s.time_scale = 1.0
    s.use_dissolve_smoke = True
    kind = clip['kind']
    s.dissolve_speed = {'blast': 34, 'pop': 26, 'puff': 40, 'flame': 14, 'ring': 26}[kind]
    s.alpha, s.beta = {'flame': (0.0, 2.6)}.get(kind, (0.4, 0.55) if kind in ('blast', 'pop') else (0.2, 0.5))
    s.burning_rate = 0.5 if kind != 'flame' else 0.8
    s.flame_smoke = 0.9 if kind != 'flame' else 0.25
    s.flame_vorticity = 0.6
    s.flame_max_temp, s.flame_ignition = 2.6, 1.4
    if hasattr(s, 'openvdb_cache_compress_type'):
        s.openvdb_cache_compress_type = 'ZIP'
    return obj, s


def dress(obj, clip):
    """Khói trắng tinh để mọi màu ánh sáng giữ nguyên từng kênh; lửa chỉ tỏa màu đỏ."""
    mat = bpy.data.materials.new('volume')
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    add = t.nodes.new('ShaderNodeAddShader')
    scatter = t.nodes.new('ShaderNodeVolumeScatter')
    scatter.inputs['Color'].default_value = (0.93, 0.93, 0.93, 1)
    scatter.inputs['Anisotropy'].default_value = 0.15
    glow = t.nodes.new('ShaderNodeEmission')
    glow.inputs['Color'].default_value = (1, 0, 0, 1)

    def attribute(name):
        node = t.nodes.new('ShaderNodeAttribute')
        node.attribute_name = name
        return node.outputs['Fac']

    def math_node(op, a, b=None):
        node = t.nodes.new('ShaderNodeMath')
        node.operation = op
        for i, it in enumerate([a, b]):
            if it is None:
                continue
            if isinstance(it, (int, float)):
                node.inputs[i].default_value = it
            else:
                t.links.new(it, node.inputs[i])
        return node.outputs[0]

    t.links.new(math_node('MULTIPLY', attribute('density'), clip['dens']), scatter.inputs['Density'])
    t.links.new(math_node('MULTIPLY', math_node('POWER', attribute('flame'), 1.5), clip['heat']), glow.inputs['Strength'])
    t.links.new(scatter.outputs[0], add.inputs[0])
    t.links.new(glow.outputs[0], add.inputs[1])
    t.links.new(add.outputs[0], out.inputs['Volume'])
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def light(kind, color, energy, rot, angle=0.2):
    data = bpy.data.lights.new('light', kind)
    data.color, data.energy = color, energy
    if kind == 'SUN':
        data.angle = angle
    obj = bpy.data.objects.new('light', data)
    obj.rotation_euler = rot
    bpy.context.scene.collection.objects.link(obj)


def shoot(name, clip):
    scene = bpy.context.scene
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = clip['size']
    eye = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(eye)
    eye.rotation_euler = (math.pi / 2 - PITCH, 0, 0)
    up = Vector((0, math.sin(PITCH), math.cos(PITCH)))
    back = Vector((0, -math.cos(PITCH), math.sin(PITCH)))
    eye.location = back * 12 + up * clip['size'] * (0.5 - clip['foot'])
    scene.camera = eye
    # Nắng từ trên bên trái phía trước, giống các sân đấu; ánh phụ từ dưới phía sau
    light('SUN', (0, 1, 0), 7.5, (math.radians(38), math.radians(-24), 0), 0.35)
    light('SUN', (0, 0, 1), 4.5, (math.radians(-118), math.radians(38), 0), 0.8)
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0.12, 0.3, 1)
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device, c.samples = 'CPU', clip['spp']
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.volume_bounces, c.max_bounces = 3, 4
    c.volume_step_rate, c.volume_preview_step_rate = 0.8, 1
    c.use_adaptive_sampling = False
    r = scene.render
    r.film_transparent = True
    r.resolution_x = r.resolution_y = clip['px']
    r.resolution_percentage = 100
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '16'
    r.image_settings.exr_codec = 'ZIP'
    r.use_persistent_data = False
    folder = TMP / 'anh' / name
    folder.mkdir(parents=True, exist_ok=True)
    for i, frame in enumerate(clip['frames']):
        scene.frame_set(frame)
        r.filepath = str(folder / f'{i:02d}.exr')
        bpy.ops.render.render(write_still=True)
    print('DUNG XONG', name, flush=True)


for name, clip in CLIPS.items():
    if WHICH not in (name, 'tat-ca'):
        continue
    saved = TMP / f'{name}.blend'
    if ONLY_RENDER:
        # Mô phỏng chỉ dùng lại được khi mở đúng tệp đã lưu cùng nó
        bpy.ops.wm.open_mainfile(filepath=str(saved))
        obj = bpy.data.objects['Vung']
    else:
        shutil.rmtree(TMP / name, ignore_errors=True)
        scene = reset()
        scene.frame_start, scene.frame_end = 1, max(clip['frames'])
        build(clip['kind'])
        obj, _ = domain(name, clip)
        obj.name = 'Vung'
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.fluid.bake_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(saved))
        print('MO PHONG XONG', name, flush=True)
    dress(obj, clip)
    shoot(name, clip)
