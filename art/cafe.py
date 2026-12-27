"""Models the café and renders the room without anyone in it. See art/README.md.

usage: python art/cafe.py <output dir> [--preview | --surfaces] [--things <theme>-back | <theme>-front]

Writes `room.png`, and `view.json`: where the axes of the room lie in the picture.
With --surfaces it writes `surfaces.exr` and `surfaces.json` instead: what is where, for art/vector.py.
With --things there is only what a theme has of its own, outside behind the café or in front in the room.
"""
import json
import math
import os
import random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

OUT = sys.argv[1]
PREVIEW = '--preview' in sys.argv
THINGS = sys.argv[sys.argv.index('--things') + 1] if '--things' in sys.argv else None
WIDTH, HEIGHT = 1030, 600
# The house is x 0..WIDE and y -DEPTH..0, with its back corner at 0,0. Behind
# SPLIT are the roastery, the library (from LIBRARY) and the studio (from STUDIO).
# In front are the bar and the lounge. hooks/figures.js has a PLAN with the same places.
WIDE, DEPTH, TOP = 10.0, 8.2, 2.4
# Along each back wall the house goes on, with a bench and two tables: on the left
# down to -LEFT[1] and LEFT[0] deep, on the right to RIGHT[0] and RIGHT[1] deep. There one
# sees the guests next to a conversation that covers the middle.
LEFT, RIGHT = (3.1, 11.9), (13.7, 3.1)
SPLIT, LIBRARY, STUDIO = -3.4, 3.0, 6.0
BAR = 0.86
DOOR = (8.75, 9.6, 1.95)  # from x to x, and its height
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- materials ----------

def srgb(hex_color):
    values = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values] + [1]


_materials = {}


def mat(color, rough=0.6, metal=0.0, glow=0.0, glass=False):
    key = (color, rough, metal, glow, glass)
    if key in _materials:
        return _materials[key]
    m = bpy.data.materials.new(str(key))
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if glow:
        b.inputs['Emission Color'].default_value = srgb(color)
        b.inputs['Emission Strength'].default_value = glow
    if glass:
        b.inputs['Alpha'].default_value = 0.18
        b.inputs['Roughness'].default_value = 0.05
    _materials[key] = m
    return m


def textured(name, build):
    """A material whose colour comes from a node set up by `build(nodes, links, position)`."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    geometry = nodes.new('ShaderNodeNewGeometry')
    color, rough = build(nodes, links, geometry.outputs['Position'])
    links.new(color, nodes['Principled BSDF'].inputs['Base Color'])
    nodes['Principled BSDF'].inputs['Roughness'].default_value = rough
    return m


def planks():
    """Oak boards along x. Each board has a tone of its own."""
    def build(nodes, links, position):
        split = nodes.new('ShaderNodeSeparateXYZ')
        links.new(position, split.inputs['Vector'])
        board = nodes.new('ShaderNodeMath')
        board.operation, board.inputs[1].default_value = 'SNAP', 0.34
        links.new(split.outputs['Y'], board.inputs[0])
        tone = nodes.new('ShaderNodeTexWhiteNoise')
        tone.noise_dimensions = '1D'
        links.new(board.outputs[0], tone.inputs['W'])
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = srgb('#b8946c'), srgb('#c6a57e')
        links.new(tone.outputs['Value'], ramp.inputs['Fac'])
        return ramp.outputs['Color'], 0.5
    return textured('planks', build)


PLASTER = mat('#f1e4cf', 0.95)
LINEN = mat('#efe3cf', 0.6)
WALNUT = mat('#5a3d2c', 0.5)
CLAY = mat('#b9694c', 0.6)
SAGE = mat('#7f9484', 0.6)
HONEY = mat('#d8ac66', 0.6)
CREAM = mat('#f6ead3', 0.5)
WHITE = mat('#fbf6ea', 0.3)
BLACK = mat('#1a1614', 0.35)
SOIL = mat('#3a271c', 0.9)
COFFEE = mat('#4a2412', 0.2)
STEEL = mat('#c9c2b6', 0.35, 0.8)
CHROME = mat('#dcdcd8', 0.12, 1.0)


# ---------- shapes ----------

def finish(material, bevel=0.0, smooth=False, segments=3):
    o = bpy.context.object
    o.data.materials.append(material)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments = bevel, segments
    if smooth:
        for polygon in o.data.polygons:
            polygon.use_smooth = True
    return o


def box(x0, y0, z0, x1, y1, z1, material, bevel=0.012, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object
    o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    bpy.ops.object.transform_apply(location=False, rotation=False)
    return finish(material, min(bevel, abs(x1 - x0) / 3, abs(y1 - y0) / 3, abs(z1 - z0) / 3), segments=segments)


def tube(x, y, z0, z1, r, material, r2=None, bevel=0.0, sides=28):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    return finish(material, bevel, smooth=False)


def ball(x, y, z, r, material, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=r, location=(x, y, z))
    bpy.context.object.scale = scale
    return finish(material, smooth=True)


def rod(a, b, r, material):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=r, depth=(b - a).length, location=(a + b) / 2)
    bpy.context.object.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    return finish(material, smooth=True)


def text(value, x, y, z, size, material, facing):
    """Letters on a wall. `facing` is 'x' for the left wall and 'y' for the right wall."""
    bpy.ops.object.text_add(location=(x, y, z), rotation=(math.pi / 2, 0, math.pi / 2 if facing == 'x' else 0))
    o = bpy.context.object
    o.data.body, o.data.size, o.data.extrude = value, size, 0.012
    o.data.align_x, o.data.align_y = 'CENTER', 'CENTER'
    o.data.materials.append(material)


def lamp(x, y, z, power, color='#ffc27a', radius=0.12):
    data = bpy.data.lights.new('lamp', 'POINT')
    data.energy, data.color, data.shadow_soft_size = power, srgb(color)[:3], radius
    o = bpy.data.objects.new('lamp', data)
    o.location = (x, y, z)
    bpy.context.collection.objects.link(o)


def leaf(x, y, z, yaw, pitch, length, width, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.5, location=(0, 0, 0))
    o = bpy.context.object
    direction = Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch), math.sin(pitch)))
    o.scale = (width, 0.018, length)
    o.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    o.location = Vector((x, y, z)) + direction * length / 2
    finish(material, smooth=True)


LEAVES = [mat('#3f6b35', 0.55), mat('#57843f', 0.55), mat('#2f5530', 0.55)]


def plant(x, y, z, size=1.0, pot=CLAY):
    tube(x, y, z, z + 0.3 * size, 0.13 * size, pot, 0.18 * size, bevel=0.01)
    tube(x, y, z + 0.29 * size, z + 0.305 * size, 0.155 * size, SOIL)
    for i in range(20):
        leaf(x, y, z + 0.28 * size, i * 2.4, 0.35 + (i % 5) * 0.27, (0.3 + 0.07 * (i % 4)) * size, 0.12 * size, LEAVES[i % 3])


def cup(x, y, z, r=0.055):
    tube(x, y, z, z + 0.012, r * 1.7, WHITE)
    tube(x, y, z + 0.012, z + 0.1, r * 0.7, WHITE, r)
    tube(x, y, z + 0.092, z + 0.102, r * 0.85, COFFEE)


# ---------- places ----------

GRINDER = -4.78
MACHINE = (-7.35, -6.25)
GROUPS = (-7.05, -6.58)
MILLS = ((1.01, -1.02), (1.91, -1.02))
STOOLS = ((6.8, -0.8), (7.75, -0.8))
# x, y, the way they face in degrees, and the side the little table is on (1 is left)
ARMCHAIRS = ((4.5, -1.75, -65, -1), (4.6, -6.0, -15, 1))
SIDE_TABLE = 0.52
# Where people sit on the benches along the walls
SEATS_LEFT, SEATS_RIGHT = (-9.1, -10.85), (10.95, 12.7)


def frame(x, y, angle):
    """Turns (forward, left, up) from a place that faces `angle` into a point."""
    c, s = math.cos(angle), math.sin(angle)
    return lambda forward, left, up: (x + forward * c - left * s, y + forward * s + left * c, up)


# ---------- the building ----------

def slab(points, axis, start, stop, material, bevel=0.012):
    """Extrudes an outline. For axis 'x' the points are (y, z), for axis 'z' they are (x, y)."""
    place = (lambda p, t: (t, *p)) if axis == 'x' else (lambda p, t: (*p, t))
    n = len(points)
    mesh = bpy.data.meshes.new('slab')
    mesh.from_pydata([place(p, t) for t in (start, stop) for p in points], [],
                     [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
    o = bpy.data.objects.new('slab', mesh)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return finish(material, bevel)


def shell():
    def plan(back, front):
        """The outline of the house, that much wider at the walls and at the open side."""
        (lx, ly), (rx, ry), f = LEFT, RIGHT, front
        return [(-back, back), (-back, -ly - f), (lx + f, -ly - f), (lx + f, -DEPTH - f), (WIDE + f, -DEPTH - f), (WIDE + f, -ry - f), (rx + f, -ry - f), (rx + f, back)]
    slab(plan(0.5, 0.45), 'z', -0.4, -0.14, mat('#6d4c38', 0.7), 0.05)
    slab(plan(0.26, 0.26), 'z', -0.15, -0.03, mat('#d9c6a8', 0.8), 0.03)
    slab(plan(0, 0), 'z', -0.04, 0, planks(), 0)

    box(-0.2, -LEFT[1], -0.1, 0, 0.2, TOP, PLASTER, 0.01)
    # The right wall has a window in the studio, and the door next to it
    a, b, low, high = 6.4, 8.1, 0.95, 2.05
    d0, d1, door = DOOR
    box(0, 0, -0.1, a, 0.2, TOP, PLASTER, 0)
    box(b, 0, -0.1, d0, 0.2, TOP, PLASTER, 0)
    box(d0, 0, door, d1, 0.2, TOP, PLASTER, 0)
    box(d1, 0, -0.1, RIGHT[0], 0.2, TOP, PLASTER, 0)
    for x in (d0, d1):
        box(x - 0.045, -0.03, 0, x + 0.045, 0.2, door + 0.045, WALNUT, 0.006)
    box(d0 - 0.045, -0.03, door - 0.045, d1 + 0.045, 0.2, door + 0.045, WALNUT, 0.006)
    box(d0 + 0.02, -0.02, -0.02, d1 - 0.02, 0.22, 0.012, WALNUT, 0.004)
    box(d0 + 0.02, -0.95, 0, d1 - 0.02, -0.3, 0.016, mat('#8a5a44', 0.95), 0.006)
    box(a, 0, -0.1, b, 0.2, low, PLASTER, 0)
    box(a, 0, high, b, 0.2, TOP, PLASTER, 0)
    box(-0.24, -LEFT[1] - 0.04, TOP, 0.04, 0.24, TOP + 0.08, WALNUT, 0.015)
    box(0.04, -0.04, TOP, RIGHT[0] + 0.04, 0.24, TOP + 0.08, WALNUT, 0.015)
    box(a, 0.13, low, b, 0.18, high, mat('#ffe2b4', glow=1.5), 0)
    for i in range(4):
        x = a + (b - a) * i / 3
        box(x - 0.022, -0.02, low, x + 0.022, 0.1, high, WALNUT, 0.004)
    for z in (low, (low + high) / 2, high):
        box(a - 0.022, -0.02, z - 0.022, b + 0.022, 0.1, z + 0.022, WALNUT, 0.004)

    # Walls between the rooms are cut low, so one can see over them.
    cut, t = 0.62, 0.06

    def low_wall(x0, y0, x1, y1):
        box(x0, y0, 0, x1, y1, cut, PLASTER, 0.006)
        box(x0 - 0.012, y0 - 0.012, cut, x1 + 0.012, y1 + 0.012, cut + 0.045, WALNUT, 0.01)
    low_wall(0, SPLIT - t, 0.8, SPLIT + t)
    # Between the back rooms the wall sweeps up to the back wall in a quarter circle.
    turns = [k / 20 * math.pi / 2 for k in range(21)]
    sweep = [(-1.75 + 1.75 * math.sin(a), TOP - (TOP - cut) * math.cos(a)) for a in turns]
    for x in (LIBRARY, STUDIO):
        slab([(SPLIT, 0), (SPLIT, cut), *sweep, (0, 0)], 'x', x - t, x + t, PLASTER, 0.006)
        slab([(SPLIT, cut), *sweep, (0, TOP + 0.045), *[(y, z + 0.045) for y, z in reversed(sweep)], (SPLIT, cut + 0.045)], 'x', x - t - 0.012, x + t + 0.012, WALNUT, 0)


def back_bar():
    y0, y1 = -7.7, -4.2
    box(0.03, y0, 0.08, 0.64, y1, BAR - 0.05, LINEN, 0.01)
    box(0.03, y0, 0, 0.58, y1, 0.08, WALNUT, 0)
    box(0.03, y0 - 0.03, BAR - 0.05, 0.7, y1 + 0.03, BAR, WALNUT, 0.015)
    w = (y1 - y0) / 6
    for i in range(6):
        y = y0 + i * w
        box(0.63, y + 0.012, 0.1, 0.66, y + w - 0.012, BAR - 0.07, SAGE, 0.01)
        ball(0.675, y + w / 2, 0.68, 0.02, HONEY)
    box(0.03, -7.15, 1.62, 0.3, -4.75, 1.665, WALNUT, 0.008)
    for i in range(6):
        y = -6.95 + i * 0.4
        if i in (1, 4):
            plant(0.17, y, 1.665, 0.45, WHITE)
        else:
            for k in range(2):
                tube(0.17, y, 1.665 + k * 0.075, 1.73 + k * 0.075, 0.05, WHITE, 0.068)
    text('core caffe', 0.03, -5.95, 2.05, 0.44, WALNUT, 'x')

    espresso_machine()
    grinder()


def espresso_machine():
    """Two groups, a steam wand on either side, a drip tray, and cups to warm on top."""
    y0, y1 = MACHINE
    z = BAR
    shell_, dark = mat('#f3ead8', 0.35), mat('#3a312c', 0.5)
    box(0.12, y0, z, 0.74, y1, z + 0.07, STEEL, 0.015, 3)
    box(0.42, y0 + 0.06, z + 0.07, 0.72, y1 - 0.06, z + 0.078, dark, 0)
    box(0.1, y0 + 0.02, z + 0.07, 0.42, y1 - 0.02, z + 0.46, CHROME, 0.02, 3)
    box(0.08, y0, z + 0.4, 0.68, y1, z + 0.56, CLAY, 0.05, 5)
    box(0.1, y0 + 0.02, z + 0.555, 0.64, y1 - 0.02, z + 0.575, STEEL, 0.005)
    for y in (y0, y1):  # side panels
        box(0.08, y - 0.02, z + 0.02, 0.6, y + 0.02, z + 0.54, shell_, 0.02, 3)
    middle = (y0 + y1) / 2
    rod((0.675, middle, z + 0.48), (0.69, middle, z + 0.48), 0.05, WHITE)
    for y in GROUPS:
        tube(0.56, y, z + 0.29, z + 0.41, 0.075, CHROME)
        tube(0.56, y, z + 0.25, z + 0.29, 0.06, STEEL)
        rod((0.68, y, z + 0.48), (0.7, y, z + 0.48), 0.022, dark)
        cup(0.56, y, z + 0.08, 0.05)
    rod((0.6, GROUPS[0], z + 0.27), (0.86, GROUPS[0], z + 0.25), 0.024, WALNUT)
    for y in (y0 + 0.07, y1 - 0.07):
        rod((0.66, y, z + 0.42), (0.76, y, z + 0.38), 0.013, CHROME)
        rod((0.76, y, z + 0.38), (0.79, y, z + 0.14), 0.013, CHROME)
    for i in range(6):
        for x in (0.2, 0.36, 0.52):
            tube(x, y0 + 0.16 + i * (y1 - y0 - 0.32) / 5, z + 0.575, z + 0.655, 0.045, WHITE, 0.062)


def grinder():
    x, y, z = 0.36, GRINDER, BAR
    dark = mat('#3a312c', 0.5)
    box(x - 0.15, y - 0.13, z, x + 0.24, y + 0.13, z + 0.04, dark, 0.02, 3)
    box(x - 0.13, y - 0.11, z + 0.04, x + 0.08, y + 0.11, z + 0.42, CLAY, 0.05, 5)
    tube(x + 0.12, y, z + 0.24, z + 0.36, 0.035, STEEL, 0.06)
    tube(x - 0.02, y, z + 0.42, z + 0.46, 0.09, STEEL)
    tube(x - 0.02, y, z + 0.46, z + 0.62, 0.07, COFFEE, 0.13)
    tube(x - 0.02, y, z + 0.455, z + 0.74, 0.075, mat('#eef2ea', glass=True), 0.17)
    tube(x - 0.02, y, z + 0.74, z + 0.765, 0.175, WALNUT)


def front_bar():
    x0, x1, y0, y1 = 2.15, 2.77, -7.65, -4.55
    # A bar with one round end
    r = (x1 - x0) / 2
    arc = [(x0 + r + r * math.cos(math.pi + k / 24 * math.pi), y0 + r + r * math.sin(math.pi + k / 24 * math.pi)) for k in range(25)]
    slab([*arc, (x1, y1), (x0, y1)], 'z', 0.08, BAR - 0.06, LINEN, 0)
    slab([*[(x + (x0 + r - x) * 0.1, y + 0.03) for x, y in arc], (x1 - 0.05, y1 - 0.03), (x0 + 0.05, y1 - 0.03)], 'z', 0, 0.08, WALNUT, 0)
    slab([*[(x0 + r + (x - x0 - r) * 1.12, y0 + r + (y - y0 - r) * 1.12) for x, y in arc], (x1 + 0.04, y1 + 0.03), (x0 - 0.04, y1 + 0.03)], 'z', BAR - 0.06, BAR, WALNUT, 0.012)
    # Pastry case between the two places at the bar
    a, b, top = -7.05, -6.15, BAR + 0.4
    box(x0 + 0.08, a, BAR, x1 - 0.02, b, BAR + 0.05, HONEY, 0.01)
    box(x0 + 0.1, a + 0.02, BAR + 0.05, x1 - 0.04, b - 0.02, top, mat('#eef2ea', glass=True), 0.004)
    box(x0 + 0.08, a, top, x1 - 0.02, b, top + 0.03, HONEY, 0.01)
    bread = mat('#d08a3e', 0.45)
    for i in range(4):
        y = a + 0.14 + i * 0.205
        for part in range(3):
            ball(x1 - 0.2, y - 0.045 + part * 0.045, BAR + 0.1 + (0.015 if part == 1 else 0), 0.055, bread, (1.2, 0.8, 0.85))
    lamp((x0 + x1) / 2, (a + b) / 2, BAR + 0.36, 2.0, radius=0.03)


def roastery():
    # The roaster: a drum on a stand, a funnel for the beans and a flue
    x, y = 0.62, -2.3
    box(x - 0.3, y - 0.25, 0, x + 0.3, y + 0.25, 0.42, WALNUT, 0.03, 4)
    rod((x - 0.3, y, 0.74), (x + 0.3, y, 0.74), 0.32, CLAY)
    rod((x + 0.29, y, 0.74), (x + 0.33, y, 0.74), 0.24, STEEL)
    ball(x + 0.33, y, 0.74, 0.05, WALNUT)
    tube(x - 0.05, y, 1.03, 1.32, 0.07, STEEL, 0.22)
    tube(x - 0.05, y, 1.3, 1.33, 0.2, COFFEE)
    rod((x - 0.25, y + 0.14, 0.95), (x - 0.25, y + 0.14, TOP - 0.1), 0.055, STEEL)
    # Work table with two hand mills
    box(0.5, -1.4, 0.7, 2.35, -0.92, 0.75, HONEY, 0.012)
    for tx in (0.58, 2.27):
        for ty in (-1.33, -0.99):
            rod((tx, ty, 0), (tx, ty, 0.7), 0.028, WALNUT)
    for mx, my in MILLS:
        box(mx - 0.1, my - 0.1, 0.75, mx + 0.1, my + 0.1, 0.93, WALNUT, 0.015)
        tube(mx, my, 0.93, 1.0, 0.06, STEEL, 0.1)
    for sx, sy, h in ((2.5, -2.75, 0.42), (2.45, -2.33, 0.36)):  # sacks of beans
        ball(sx, sy, h / 2, 0.21, mat('#cbb089', 0.95), (1, 1, h / 0.42))
        tube(sx, sy, h - 0.05, h + 0.03, 0.1, mat('#cbb089', 0.95), 0.14)


def library():
    x0, cell, shelf, columns, rows = LIBRARY + 0.3, 0.55, 0.46, 4, 3
    covers = [CLAY, SAGE, HONEY, CREAM, CREAM, mat('#a89a86', 0.8), mat('#d9c39a', 0.8), mat('#8a6a55', 0.8)]
    box(x0, -0.04, 0.06, x0 + columns * cell, -0.01, 0.06 + rows * shelf, LINEN, 0)
    for i in range(columns):
        for k in range(rows):
            x, z = x0 + i * cell, 0.06 + k * shelf
            if (i, k) == (1, 2):
                ball(x + 0.28, -0.18, z + 0.15, 0.12, WHITE)
                continue
            if (i, k) == (3, 1):
                plant(x + 0.28, -0.18, z + 0.02, 0.42, CLAY)
                continue
            at, stop = x + 0.05, x + cell * (0.8, 0.55, 0.68)[(i + 2 * k) % 3]
            while at < stop:
                w, h = random.uniform(0.045, 0.08), random.uniform(0.26, 0.35)
                box(at, -0.3, z + 0.02, at + w, -0.08, z + h, random.choice(covers), 0.005, 1)
                at += w + 0.004
    for i in range(columns + 1):
        box(x0 + i * cell - 0.018, -0.34, 0, x0 + i * cell + 0.018, -0.01, 0.06 + rows * shelf, WALNUT, 0.004)
    for k in range(rows + 1):
        box(x0 - 0.018, -0.34, 0.045 + k * shelf, x0 + columns * cell + 0.018, -0.01, 0.08 + k * shelf, WALNUT, 0.004)
    plant(x0 + 0.35, -0.18, 0.08 + rows * shelf, 0.6, CLAY)
    x, y, *_ = ARMCHAIRS[0]
    tube(x, y - 0.1, 0.0, 0.014, 1.1, mat('#a9b5a4', 0.95), sides=64)
    armchair(*ARMCHAIRS[0])


def armchair(x, y, degrees, side):
    angle = math.radians(degrees)
    fabric, cushion = mat('#b9795e', 0.95), mat('#c98b70', 0.95)
    at = frame(x, y, angle)
    for u0, v0, z0, u1, v1, z1, material in (
        (-0.36, -0.42, 0.1, 0.36, 0.42, 0.36, fabric), (-0.44, -0.42, 0.2, -0.22, 0.42, 0.9, fabric),
        (-0.4, 0.27, 0.1, 0.36, 0.44, 0.58, fabric), (-0.4, -0.44, 0.1, 0.36, -0.27, 0.58, fabric),
        (-0.24, -0.27, 0.34, 0.38, 0.27, 0.44, cushion),
    ):
        w, d, h = (u1 - u0) / 2, (v1 - v0) / 2, (z1 - z0) / 2
        o = box(-w, -d, -h, w, d, h, material, 0.06, 5)
        o.location, o.rotation_euler = at((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2), (0, 0, angle)
    for u in (-0.3, 0.28):
        for v in (-0.34, 0.34):
            rod(at(u, v, 0), at(u, v, 0.12), 0.025, WALNUT)
    tx, ty, _ = at(0.1, side * 0.6, 0)
    tube(tx, ty, SIDE_TABLE - 0.03, SIDE_TABLE, 0.17, HONEY, bevel=0.008, sides=48)
    rod((tx, ty, 0), (tx, ty, SIDE_TABLE - 0.02), 0.018, WALNUT)
    tube(tx, ty, 0, 0.02, 0.11, WALNUT, bevel=0.006)


def studio():
    box(6.3, -1.8, 0.7, 8.25, -1.2, 0.75, HONEY, 0.012)
    for x in (6.4, 8.15):
        for y in (-1.72, -1.28):
            rod((x, y, 0), (x, y, 0.7), 0.028, WALNUT)
    plant(6.28, -0.36, 0, 1.1, CLAY)
    for x, y in STOOLS:
        tube(x, y, 0.42, 0.47, 0.19, WALNUT, bevel=0.012, sides=48)
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            rod((x + 0.1 * math.cos(a), y + 0.1 * math.sin(a), 0.45), (x + 0.17 * math.cos(a), y + 0.17 * math.sin(a), 0), 0.018, WALNUT)


def lounge():
    # A sofa with room to spare
    fabric = mat('#8d9c8a', 0.95)
    x0, x1, y = 5.75, 8.15, -4.25
    box(x0 + 0.05, y - 0.76, 0.1, x1 - 0.05, y - 0.02, 0.36, fabric, 0.06, 5)
    box(x0, y - 0.18, 0.2, x1, y + 0.04, 0.86, fabric, 0.08, 5)
    for x in (x0, x1 - 0.18):
        box(x, y - 0.8, 0.1, x + 0.18, y, 0.58, fabric, 0.07, 5)
    middle = (x0 + x1) / 2
    for a, b in ((x0 + 0.19, middle - 0.01), (middle + 0.01, x1 - 0.19)):
        box(a, y - 0.8, 0.34, b, y - 0.16, 0.44, mat('#98a795', 0.95), 0.045, 5)
    for x in (x0 + 0.1, x1 - 0.1):
        for dy in (-0.7, -0.08):
            rod((x, y + dy, 0), (x, y + dy, 0.12), 0.025, WALNUT)
    pillow = box(-0.17, -0.06, -0.17, 0.17, 0.06, 0.17, HONEY, 0.055, 5)
    pillow.location, pillow.rotation_euler = (x1 - 0.36, y - 0.25, 0.62), (-0.35, 0, -0.3)
    # Floor lamp
    x, y = 8.5, -4.35
    tube(x, y, 0, 0.03, 0.15, WALNUT, bevel=0.008)
    rod((x, y, 0), (x, y, 1.35), 0.016, WALNUT)
    tube(x, y, 1.28, 1.62, 0.22, mat('#ffe2b8', glow=1.6), 0.13)
    lamp(x - 0.05, y - 0.2, 1.2, 14, '#ffc98e', 0.15)
    x, y = 6.75, -6.3
    tube(x, y, 0, 0.014, 1.5, mat('#dccbb0', 0.95), sides=64)
    tube(x, y, 0, 0.018, 1.38, mat('#c58a6c', 0.95), sides=64)
    x, y = 6.95, -5.95
    tube(x, y, 0.32, 0.36, 0.44, HONEY, bevel=0.012, sides=64)
    for k in range(3):
        a = 0.5 + k * math.tau / 3
        rod((x + 0.24 * math.cos(a), y + 0.24 * math.sin(a), 0.32), (x + 0.36 * math.cos(a), y + 0.36 * math.sin(a), 0), 0.022, WALNUT)
    for i, (w, color) in enumerate(((0.17, SAGE), (0.15, CLAY))):
        box(x - 0.2, y - 0.1, 0.36 + i * 0.035, x - 0.2 + w * 1.4, y - 0.1 + w, 0.393 + i * 0.035, color, 0.004)
    plant(x + 0.16, y + 0.1, 0.36, 0.42, WHITE)
    armchair(*ARMCHAIRS[1])


# ---------- what the themes have of their own ----------
# hooks/things.js says which theme has what, and draws what moves: the fire, snow, petals, the moon.

def under(right, down, up=0.0):
    """The point at some height that is at this place of the picture."""
    total, difference = (right - 481.3) / 37.45, (down + 42.95 * up - 141.45) / 21.91
    return (total + difference) / 2, (total - difference) / 2, up


GROUND = -0.4


def fir(right, down, high, wide, needles, snow=None):
    x, y, _ = under(right, down, GROUND)
    tube(x, y, GROUND, GROUND + high * 0.3, 0.12, WALNUT)
    for k in range(4):
        low, r = GROUND + high * (0.16 + k * 0.19), wide * (1 - k * 0.22)
        tube(x, y, low, low + high * 0.3, r, needles, r * 0.12, sides=18)
        if snow:
            tube(x, y, low + high * 0.1, low + high * 0.306, r * 0.74, snow, r * 0.1, sides=18)


def crown(x, y, z, r, tones, count=16, seed=1):
    """Leaves or blossoms as a heap of soft balls."""
    pick = random.Random(seed)
    for k in range(count):
        turn, up = k * 2.4, 1 - 2 * (k + 0.5) / count
        side = math.sqrt(1 - up * up)
        size = r * pick.uniform(0.42, 0.56)
        ball(x + r * 0.78 * side * math.cos(turn), y + r * 0.78 * side * math.sin(turn), z + r * 0.62 * up, size, tones[k % len(tones)], (1, 1, 0.86))


def branch(points, r, material):
    for k, (a, b) in enumerate(zip(points, points[1:])):
        thick = r * (1 - k / len(points) * 0.6)
        rod(a, b, thick, material)
        ball(*b, thick, material)


# Nothing stands behind the door, which is 809 to 841 pixels from the left: guests come in there.

def firs(snow):
    needles = mat('#3f6655', 0.8) if snow else mat('#34506a', 0.8)
    white = mat('#f3f7fb', 0.7) if snow else None
    for tree in ((118, 300, 4.9, 1.0), (205, 250, 4.4, 0.9), (285, 205, 3.6, 0.75), (672, 195, 3.6, 0.75), (748, 240, 4.4, 0.9)):
        fir(*tree, needles, white)


def winter_front():
    # Snow on the walls
    white = mat('#f6f9fc', 0.8)
    box(-0.22, -LEFT[1] - 0.02, TOP + 0.08, 0.03, 0.22, TOP + 0.17, white, 0.04, 4)
    box(0.03, -0.02, TOP + 0.08, RIGHT[0] + 0.02, 0.22, TOP + 0.17, white, 0.04, 4)
    # A small fir with baubles on the table, and presents
    x, y, z = TABLE
    a, needles = x - 0.15, mat('#3f6655', 0.8)
    tube(a, y, z, z + 0.14, 0.1, CLAY, 0.12, bevel=0.01)
    for k in range(4):
        low, r = z + 0.14 + k * 0.17, 0.3 * (1 - k * 0.22)
        tube(a, y, low, low + 0.27, r, needles, r * 0.12, sides=20)
    for k in range(11):
        turn, up = -1.9 + (k * 0.77) % 2.3, 0.2 + (k % 4) * 0.17
        r = 0.27 * (1 - (k % 4) * 0.22)
        ball(a + r * math.cos(turn), y + r * math.sin(turn), z + up, 0.034, (mat('#d9483b', 0.3), HONEY, CREAM)[k % 3])
    ball(a, y, z + 0.95, 0.055, mat('#ffd35a', glow=2))
    for dx, dy, size, color, ribbon in ((0.4, 0.02, 0.2, '#b8342f', CREAM), (0.62, -0.05, 0.15, '#f6ead3', CLAY)):
        b = x + dx
        box(b - size / 2, y + dy - size / 2, z, b + size / 2, y + dy + size / 2, z + size * 0.85, mat(color, 0.6), 0.008)
        box(b - size / 2 - 0.003, y + dy - 0.016, z, b + size / 2 + 0.003, y + dy + 0.016, z + size * 0.85 + 0.004, ribbon, 0)
        box(b - 0.016, y + dy - size / 2 - 0.003, z, b + 0.016, y + dy + size / 2 + 0.003, z + size * 0.85 + 0.004, ribbon, 0)


def terracotta_back():
    leaves = [mat('#6f8a4a', 0.7), mat('#829a55', 0.7), mat('#5e7a40', 0.7)]
    for right, down, r in ((135, 295, 1.05), (245, 235, 0.8)):
        x, y, _ = under(right, down, GROUND)
        top = 2.5 + r * 0.5
        branch([(x, y, GROUND), (x + 0.05, y, 1.2), (x - 0.05, y + 0.05, 2.2)], 0.12, WALNUT)
        crown(x, y, top, r, leaves, 16)
        for k in range(12):
            turn, up = -0.8 + (k % 6 - 2.5) * 0.42, (k % 4) * 0.3 * r - 0.4 * r
            out = r * 1.2 * math.cos(up / r / 1.3)
            ball(x + out * math.cos(turn), y + out * math.sin(turn), top + up, 0.1, mat('#ee9b3a', 0.5))
    for right, down, high in ((722, 222, 4.0), (775, 252, 4.6)):
        x, y, _ = under(right, down, GROUND)
        for low, top, r0, r1 in ((0.0, 0.5, 0.2, 0.42), (0.48, 0.75, 0.42, 0.33), (0.74, 1.0, 0.33, 0.02)):
            tube(x, y, GROUND + high * low, GROUND + high * top, r0, mat('#4f6b45', 0.85), r1, sides=20)


# What stands on the table at the window
TABLE = (7.3, -1.5, 0.75)


def terracotta_front():
    # A gramophone, and records that lean on each other
    x, y, z = TABLE
    box(x - 0.22, y - 0.22, z, x + 0.22, y + 0.22, z + 0.13, mat('#a9704a', 0.4), 0.02)
    tube(x, y - 0.02, z + 0.13, z + 0.15, 0.19, BLACK, sides=40)
    tube(x, y - 0.02, z + 0.15, z + 0.155, 0.06, CLAY)
    branch([(x - 0.18, y + 0.16, z + 0.13), (x - 0.18, y + 0.18, z + 0.33), (x - 0.08, y + 0.1, z + 0.45)], 0.025, HONEY)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.33, radius2=0.03, depth=0.5, location=(x + 0.1, y - 0.06, z + 0.61), end_fill_type='NOTHING')
    o = bpy.context.object
    o.rotation_euler = Vector((-0.75, 0.75, -0.62)).to_track_quat('Z', 'Y').to_euler()
    o.modifiers.new('thick', 'SOLIDIFY').thickness = 0.015
    finish(mat('#dba94f', 0.3), smooth=True)
    for k, color in enumerate(('#7f9484', '#f6ead3', '#b9694c')):
        o = box(-0.16, -0.008, -0.16, 0.16, 0.008, 0.16, mat(color, 0.7), 0.003)
        o.location, o.rotation_euler = (x + 0.6, y + 0.06 - k * 0.06, z + 0.16), (-0.18, 0, 0)


def bamboo(right, down, seed):
    pick = random.Random(seed)
    greens = [mat('#8aa653', 0.5), mat('#769446', 0.5)]
    leaves = [mat('#7ea04c', 0.6), mat('#94b45e', 0.6), mat('#668a3e', 0.6)]
    for k in range(3):
        x, y, _ = under(right + (k - 1) * 34 + pick.uniform(-7, 7), down + pick.uniform(-14, 14), GROUND)
        high, dx, dy = pick.uniform(3.6, 5.0), pick.uniform(-0.25, 0.25), pick.uniform(-0.25, 0.25)
        spots = [(x + dx * t * t, y + dy * t * t, GROUND + high * t) for t in [i / 4 for i in range(5)]]
        for a, b in zip(spots, spots[1:]):
            rod(a, b, 0.08, greens[k % 2])
            tube(b[0], b[1], b[2] - 0.025, b[2] + 0.025, 0.098, greens[1])
        for i in range(4):
            t = 0.5 + 0.5 * i / 3
            leaf(x + dx * t * t, y + dy * t * t, GROUND + high * t, i * 2.2 + k, pick.uniform(-0.5, 0.5), pick.uniform(0.85, 1.05), 0.27, leaves[i % 3])


def matcha_back():
    bamboo(130, 300, 3)
    bamboo(245, 240, 7)
    bamboo(722, 233, 11)


def matcha_front():
    # A bonsai and a tea set on a tray
    x, y, z = TABLE
    box(x - 0.55, y - 0.16, z, x - 0.1, y + 0.18, z + 0.1, mat('#5d7f86', 0.35), 0.02)
    x, y = x - 0.32, y
    branch([(x, y, z + 0.1), (x + 0.08, y - 0.03, z + 0.27), (x - 0.05, y + 0.03, z + 0.42), (x + 0.02, y + 0.05, z + 0.56)], 0.035, WALNUT)
    moss = [mat('#5f8545', 0.8), mat('#749a52', 0.8)]
    for dx, dy, up, r in ((0.17, -0.05, 0.4, 0.17), (-0.17, 0.03, 0.54, 0.19), (0.04, 0.05, 0.72, 0.19)):
        ball(x + dx, y + dy, z + up, r, moss[0], (1, 1, 0.5))
        ball(x + dx + 0.05, y + dy - 0.05, z + up + 0.05, r * 0.7, moss[1], (1, 1, 0.5))
    x, y, clay = TABLE[0] + 0.42, TABLE[1], mat('#e7dfc6', 0.35)
    box(x - 0.3, y - 0.2, z, x + 0.3, y + 0.2, z + 0.025, WALNUT, 0.008)
    ball(x - 0.08, y + 0.02, z + 0.12, 0.11, clay, (1, 1, 0.85))
    ball(x - 0.08, y + 0.02, z + 0.225, 0.025, WALNUT)
    rod((x + 0.01, y + 0.01, z + 0.12), (x + 0.12, y - 0.01, z + 0.2), 0.016, clay)
    for dx, dy in ((0.19, 0.08), (0.12, -0.12)):
        tube(x + dx, y + dy, z + 0.025, z + 0.105, 0.04, clay, 0.055)
        tube(x + dx, y + dy, z + 0.097, z + 0.109, 0.046, mat('#9ab54e', 0.4))


def palm(right, down, high, lean, seed):
    x, y, _ = under(right, down, GROUND)
    trunk, ring = mat('#a87f56', 0.8), mat('#8c6643', 0.8)
    spots = [(x + lean * t * t, y - lean * t * t, GROUND + high * t) for t in [i / 9 for i in range(10)]]
    for k, (a, b) in enumerate(zip(spots, spots[1:])):
        rod(a, b, 0.13 - k * 0.006, trunk if k % 2 else ring)
    top = Vector(spots[-1])
    greens = [mat('#4f8a52', 0.55), mat('#63a05c', 0.55), mat('#3f7547', 0.55)]
    for k in range(9):
        yaw, at, pitch = k * math.tau / 9 + seed, top.copy(), 0.6 - (k % 2) * 0.25
        for part, (length, width) in enumerate(((0.62, 0.3), (0.6, 0.34), (0.55, 0.22))):
            leaf(*at, yaw, pitch, length * 1.12, width, greens[k % 3])
            at += Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch), math.sin(pitch))) * length
            pitch -= 0.62
    for k in range(3):
        ball(top.x + 0.13 * math.cos(k * 2.1), top.y + 0.13 * math.sin(k * 2.1), top.z - 0.1, 0.11, mat('#7a5236', 0.7))


def ocean_back():
    palm(205, 265, 4.2, -0.4, 0.2)
    palm(110, 315, 4.1, -0.1, 0.7)
    palm(655, 190, 3.6, 0.2, 0.4)
    # A lighthouse
    x, y, _ = under(757, 250, GROUND)
    red, white = mat('#c9563f', 0.6), mat('#fbf6ea', 0.6)
    for k in range(5):
        r0, r1 = 0.62 - k * 0.05, 0.62 - (k + 1) * 0.05
        tube(x, y, GROUND + k * 0.74, GROUND + (k + 1) * 0.74, r0, white if k % 2 else red, r1, sides=40)
    z = GROUND + 5 * 0.74
    tube(x, y, z, z + 0.08, 0.52, WALNUT, sides=40)
    tube(x, y, z + 0.08, z + 0.5, 0.26, mat('#ffe2a0', glow=1.4), sides=32)
    for k in range(6):
        a = k * math.tau / 6
        rod((x + 0.27 * math.cos(a), y + 0.27 * math.sin(a), z + 0.08), (x + 0.27 * math.cos(a), y + 0.27 * math.sin(a), z + 0.5), 0.02, WALNUT)
    tube(x, y, z + 0.5, z + 0.86, 0.38, red, 0.03, sides=40)


def ocean_front():
    # A model of a sailing boat, and a shell
    x, y, z = TABLE
    hull, sail = mat('#3f7ea6', 0.4), mat('#fbf6ea', 0.6)
    box(x - 0.24, y - 0.07, z, x + 0.24, y + 0.07, z + 0.05, HONEY, 0.01)
    slab([(x - 0.42, y), (x - 0.2, y - 0.12), (x + 0.36, y - 0.11), (x + 0.36, y + 0.11), (x - 0.2, y + 0.12)], 'z', z + 0.08, z + 0.2, hull, 0.02)
    slab([(x - 0.4, y), (x - 0.2, y - 0.105), (x + 0.345, y - 0.1), (x + 0.345, y + 0.1), (x - 0.2, y + 0.105)], 'z', z + 0.2, z + 0.215, HONEY, 0)
    rod((x - 0.02, y, z + 0.2), (x - 0.02, y, z + 0.98), 0.014, WALNUT)
    for points, material in ((((0.01, 0.27), (0.35, 0.27), (0.01, 0.95)), sail), (((-0.05, 0.27), (-0.37, 0.25), (-0.05, 0.82)), mat('#e07a4f', 0.6))):
        mesh = bpy.data.meshes.new('sail')
        mesh.from_pydata([(x + a, y + b, z + c) for b in (-0.006, 0.006) for a, c in points], [], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
        o = bpy.data.objects.new('sail', mesh)
        o.data.materials.append(material)
        bpy.context.collection.objects.link(o)
    for k in range(5):
        ball(x + 0.62 + k * 0.035, y - 0.05 + k * 0.01, z + 0.05 + 0.01 * k, 0.07 - k * 0.012, mat('#f0b98a', 0.4))


def lavender_back():
    # A hot-air balloon that is far away, and trees with round crowns
    x, y, z = under(170, 95, 6.0)
    tones = [mat('#a58cd0', 0.6), mat('#f3e8f2', 0.6), mat('#d9a7bf', 0.6)]
    balloon = ball(x, y, z, 1.08, tones[0], (1, 1, 1.12))
    for tone in tones[1:]:
        balloon.data.materials.append(tone)
    for polygon in balloon.data.polygons:
        polygon.material_index = (0, 1, 2, 1)[int((math.atan2(polygon.center.y, polygon.center.x) + math.pi) / math.tau * 14) % 4]
    tube(x, y, z - 1.42, z - 0.86, 0.26, tones[0], 0.66)
    for a in (-0.16, 0.16):
        for b in (-0.16, 0.16):
            rod((x + a, y + b, z - 1.95), (x + a * 1.3, y + b * 1.3, z - 1.38), 0.012, WALNUT)
    box(x - 0.2, y - 0.2, z - 2.2, x + 0.2, y + 0.2, z - 1.92, mat('#a9754a', 0.8), 0.04)
    greens = [mat('#8fa583', 0.8), mat('#a3b794', 0.8), mat('#7d9474', 0.8)]
    for right, down, high, r, seed in ((745, 247, 2.9, 0.85, 9), (110, 315, 2.6, 0.8, 6)):
        x, y, _ = under(right, down, GROUND)
        rod((x, y, GROUND), (x, y, high), 0.1, WALNUT)
        crown(x, y, high, r, greens, 14, seed)


def lavender_front():
    # Lavender in a crate and in a jug
    stems, flowers = mat('#7f9a6d', 0.7), [mat('#8d72c4', 0.8), mat('#a58cd0', 0.8), mat('#7a5fb3', 0.8)]
    pick = random.Random(2)

    def bunch(x, y, z, count, spread, high):
        for k in range(count):
            turn, out = k * 2.4, spread * math.sqrt((k + 0.5) / count)
            a, b = x + out * math.cos(turn), y + out * math.sin(turn)
            tip = (a + 0.5 * out * math.cos(turn), b + 0.5 * out * math.sin(turn), z + high * pick.uniform(0.85, 1.1))
            rod((a, b, z), tip, 0.009, stems)
            ball(tip[0], tip[1], tip[2], 0.042, flowers[k % 3], (1, 1, 2.3))
    x, y, z = TABLE
    a = x - 0.25
    box(a - 0.4, y - 0.19, z, a + 0.4, y + 0.19, z + 0.2, HONEY, 0.012)
    box(a - 0.4, y - 0.196, z + 0.095, a + 0.4, y - 0.186, z + 0.108, WALNUT, 0)
    box(a - 0.37, y - 0.16, z + 0.195, a + 0.37, y + 0.16, z + 0.205, SOIL, 0)
    bunch(a - 0.19, y, z + 0.2, 13, 0.14, 0.34)
    bunch(a + 0.19, y, z + 0.2, 13, 0.14, 0.34)
    a, jug = x + 0.52, mat('#e9e4ea', 0.35)
    tube(a, y, z, z + 0.16, 0.1, jug, 0.12, sides=36)
    tube(a, y, z + 0.16, z + 0.26, 0.12, jug, 0.07, sides=36)
    bunch(a, y, z + 0.24, 11, 0.05, 0.3)


def sakura_back():
    pinks = [mat('#f3b3c6', 0.85), mat('#f8cbd8', 0.85), mat('#ec9db5', 0.85)]
    bark = mat('#6b4738', 0.8)
    for right, down, high, r, side, seed in ((130, 305, 2.75, 1.15, 0.3, 3), (255, 235, 2.5, 0.9, 0.2, 5), (738, 236, 2.5, 0.9, -0.2, 6)):
        x, y, _ = under(right, down, GROUND)
        branch([(x + side, y - side, GROUND), (x + side * 0.5, y - side * 0.5, 0.9), (x, y, 1.6), (x, y, high)], 0.15, bark)
        crown(x, y, high + 0.1, r, pinks, 24, seed)


def sakura_front():
    # A branch of blossoms in a vase, and a paper lantern
    x, y, z = TABLE
    a, glaze = x - 0.2, mat('#9cc3b0', 0.3)
    ball(a, y, z + 0.13, 0.14, glaze)
    tube(a, y, z + 0.23, z + 0.32, 0.05, glaze, 0.06)
    bark, pinks = mat('#6b4738', 0.8), [mat('#f3b3c6', 0.8), mat('#fbdbe4', 0.8), mat('#ec9db5', 0.8)]
    for dx, dy, dz in ((0.32, 0.05, 0.6), (-0.3, -0.1, 0.66), (-0.05, 0.12, 0.42)):
        branch([(a + dx * t * t, y + dy * t * t, z + 0.28 + dz * t) for t in (0, 0.35, 0.7, 1)], 0.018, bark)
        for k in range(8):
            t = 0.35 + k * 0.1
            ball(a + dx * t * t + 0.05 * math.cos(k * 2.4), y + dy * t * t + 0.05 * math.sin(k * 2.4), z + 0.28 + dz * t, 0.06, pinks[k % 3])
    a = x + 0.55
    box(a - 0.11, y - 0.11, z + 0.03, a + 0.11, y + 0.11, z + 0.4, mat('#fff0d8', glow=1.1), 0.008)
    for u in (-0.115, 0.115):
        for v in (-0.115, 0.115):
            box(a + u - 0.012, y + v - 0.012, z, a + u + 0.012, y + v + 0.012, z + 0.44, WALNUT, 0.003)
    for up in (0.03, 0.22, 0.41):
        box(a - 0.125, y - 0.125, z + up - 0.008, a + 0.125, y + 0.125, z + up + 0.008, WALNUT, 0.002)


def midnight_front():
    # A telescope that looks out of the window, and a globe of the sky on some books
    x, y, z = TABLE
    brass, navy = mat('#d9a13b', 0.3, 0.3), mat('#3b4a70', 0.4)
    a = x - 0.2
    for k in range(3):
        turn = 0.3 + k * math.tau / 3
        rod((a, y, z + 0.42), (a + 0.2 * math.cos(turn), y + 0.2 * math.sin(turn), z), 0.017, WALNUT)
    ball(a, y, z + 0.43, 0.04, brass)
    way, at = Vector((-0.62, 0.3, 0.6)).normalized(), Vector((a, y, z + 0.49))
    for start, stop, r, material in ((-0.3, 0.32, 0.058, navy), (0.3, 0.56, 0.075, navy), (0.54, 0.585, 0.084, brass), (-0.02, 0.04, 0.066, brass), (-0.42, -0.29, 0.034, brass)):
        rod(at + way * start, at + way * stop, r, material)
    a = x + 0.55
    for k, color in enumerate(('#7a5236', '#46557a', '#d9a13b')):
        box(a - 0.17 + k * 0.012, y - 0.13, z + k * 0.05, a + 0.17 - k * 0.02, y + 0.13, z + 0.047 + k * 0.05, mat(color, 0.7), 0.008)
    z += 0.15
    tube(a, y, z, z + 0.025, 0.08, WALNUT)
    rod((a, y, z + 0.02), (a, y, z + 0.09), 0.016, brass)
    ball(a, y, z + 0.23, 0.145, navy)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.17, minor_radius=0.011, location=(a, y, z + 0.23), rotation=(1.1, 0.3, 0))
    finish(brass, smooth=True)


# What comes for a few days of the year stands here, on the floor of the right wing. SPOT in hooks/plan.js.
SPOT = (10.45, -2.85)


def present(x, y, z, size, color, ribbon):
    half, top = size / 2, z + size * 0.85
    box(x - half, y - half, z, x + half, y + half, top, mat(color, 0.6), 0.01)
    box(x - half - 0.004, y - 0.022, z, x + half + 0.004, y + 0.022, top + 0.005, ribbon, 0)
    box(x - 0.022, y - half - 0.004, z, x + 0.022, y + half + 0.004, top + 0.005, ribbon, 0)
    for side in (-1, 1):
        ball(x + side * 0.05, y, top + 0.03, 0.045, ribbon, (1, 0.5, 0.7))


def special_tree():
    x, y = SPOT
    needles = [mat('#3f7050', 0.8), mat('#4b7e5a', 0.8)]
    tube(x, y, 0, 0.2, 0.17, CLAY, 0.21, bevel=0.012)
    tube(x, y, 0.19, 0.205, 0.19, SOIL)
    tube(x, y, 0.2, 0.4, 0.06, WALNUT)
    for k in range(5):
        low, r = 0.32 + k * 0.29, 0.6 * (1 - k * 0.185)
        tube(x, y, low, low + 0.46, r, needles[k % 2], r * 0.12, sides=22)
    # Baubles on the side that one sees
    for k in range(5):
        r, count = 0.585 * (1 - k * 0.185), 6 - k
        for i in range(count):
            turn = -math.pi / 4 + (i - (count - 1) / 2) * 2.7 / count + (k % 2) * 0.2
            ball(x + r * math.cos(turn), y + r * math.sin(turn), 0.34 + k * 0.29, 0.052, (mat('#d9483b', 0.25), HONEY, CREAM)[(i + k) % 3])
    ball(x, y, 1.98, 0.085, mat('#ffd35a', glow=2))
    present(x + 0.62, y - 0.22, 0, 0.3, '#b8342f', CREAM)
    present(x - 0.28, y - 0.68, 0, 0.24, '#e2c48d', CLAY)


def special_pumpkins():
    skins, stem = [mat('#e08632', 0.5), mat('#cf7327', 0.5)], mat('#6f7f48', 0.8)

    def pumpkin(x, y, r, face=False):
        for k in range(10):
            turn = k * math.tau / 10 + 0.1
            ball(x + r * 0.42 * math.cos(turn), y + r * 0.42 * math.sin(turn), r * 0.78, r * 0.62, skins[k % 2], (1, 1, 1.22))
        branch([(x, y, r * 1.45), (x + 0.02, y, r * 1.75), (x + 0.07, y - 0.02, r * 1.9)], r * 0.13, stem)
        if not face:
            return
        # Cut out on the side of the viewer, with a light inside
        light, out = mat('#ffe08a', glow=2.4), Vector((math.cos(-math.pi / 4), math.sin(-math.pi / 4), 0))
        side = Vector((-out.y, out.x, 0))
        for points in (((-0.42, 0.98), (-0.12, 0.98), (-0.27, 1.26)), ((0.12, 0.98), (0.42, 0.98), (0.27, 1.26)), ((-0.5, 0.74), (-0.24, 0.5), (0.24, 0.5), (0.5, 0.74), (0.22, 0.66), (0, 0.74), (-0.22, 0.66))):
            mesh = bpy.data.meshes.new('cut')
            at = Vector((x, y, 0)) + out * r * 1.07
            mesh.from_pydata([at + side * a * r - out * r * (abs(a) * 0.25) + Vector((0, 0, b * r)) for a, b in points], [], [tuple(range(len(points)))])
            o = bpy.data.objects.new('cut', mesh)
            o.data.materials.append(light)
            bpy.context.collection.objects.link(o)
    x, y = SPOT
    pumpkin(x - 0.42, y + 0.12, 0.25)
    pumpkin(x + 0.5, y + 0.05, 0.2)
    pumpkin(x + 0.12, y - 0.42, 0.36, True)


def special_cake():
    x, y = SPOT
    tube(x, y, 0, 0.03, 0.24, WALNUT, bevel=0.01, sides=40)
    tube(x, y, 0.03, 0.6, 0.035, WALNUT)
    tube(x, y, 0.6, 0.645, 0.42, HONEY, bevel=0.012, sides=56)
    tube(x, y, 0.645, 0.67, 0.31, WHITE, bevel=0.006, sides=48)
    icing, sponge = mat('#fff3e2', 0.4), mat('#e79a92', 0.6)
    tube(x, y, 0.67, 0.9, 0.24, sponge, bevel=0.012, sides=48)
    tube(x, y, 0.88, 0.925, 0.25, icing, bevel=0.015, sides=48)
    tube(x, y, 0.925, 1.08, 0.155, sponge, bevel=0.012, sides=40)
    tube(x, y, 1.06, 1.105, 0.165, icing, bevel=0.015, sides=40)
    for k in range(12):
        turn = k * math.tau / 12
        ball(x + 0.245 * math.cos(turn), y + 0.245 * math.sin(turn), 0.86, 0.034, icing, (1, 1, 1.5))
        ball(x + 0.2 * math.cos(turn), y + 0.2 * math.sin(turn), 0.945, 0.026, CLAY if k % 2 else icing)
    for k, color in enumerate(('#d9674f', '#8fae88', '#e0a24a')):
        a, b = x + (k - 1) * 0.062, y + (k - 1) * 0.062
        rod((a, b, 1.1), (a, b, 1.25), 0.014, mat(color, 0.4))
        ball(a, b, 1.29, 0.024, mat('#ffdf8c', glow=3), (1, 1, 1.7))


def record_player():
    # On the end of the bar. The record turns, so it is drawn by hooks/extras.js.
    x, y, z = 2.47, -7.34, 0.86
    box(x - 0.2, y - 0.2, z, x + 0.2, y + 0.2, z + 0.1, mat('#a9623f', 0.4), 0.018)
    tube(x - 0.02, y + 0.02, z + 0.1, z + 0.112, 0.16, BLACK, sides=48)
    tube(x + 0.15, y + 0.15, z + 0.1, z + 0.15, 0.022, STEEL)
    for k in range(2):
        tube(x + 0.16, y - 0.15 + k * 0.07, z + 0.1, z + 0.115, 0.014, CREAM)


def bean_truck():
    # Where it stops to unload, next to the left wing. It backs up to the house, so one sees its face.
    x, y = 4.75, -11.1
    paint, roof, glass, tyre = mat('#6f9a8d', 0.35), mat('#f3e6cf', 0.4), mat('#fbe3b0', 0.2, glow=0.5), mat('#3a2f2b', 0.7)
    for wheel in (y - 0.78, y + 0.72):
        for side in (-1, 1):
            rod((x + side * 0.4, wheel, 0.23), (x + side * 0.58, wheel, 0.23), 0.23, tyre)
            rod((x + side * 0.56, wheel, 0.23), (x + side * 0.6, wheel, 0.23), 0.11, CREAM)
    box(x - 0.52, y - 1.2, 0.2, x + 0.52, y + 1.25, 0.42, WALNUT, 0.04)
    # The cab, with a nose
    box(x - 0.55, y - 1.28, 0.34, x + 0.55, y - 0.3, 0.86, paint, 0.13, 6)
    box(x - 0.5, y - 0.96, 0.8, x + 0.5, y - 0.3, 1.42, paint, 0.13, 6)
    box(x - 0.52, y - 1.0, 1.36, x + 0.52, y - 0.28, 1.46, roof, 0.045, 4)
    box(x - 0.39, y - 0.985, 0.92, x + 0.39, y - 0.95, 1.29, glass, 0.03)
    box(x + 0.485, y - 0.84, 0.92, x + 0.515, y - 0.44, 1.27, glass, 0.03)
    for side in (-1, 1):
        rod((x + side * 0.33, y - 1.3, 0.62), (x + side * 0.33, y - 1.24, 0.62), 0.1, mat('#ffe7a8', 0.2, glow=1.6))
    box(x - 0.16, y - 1.31, 0.53, x + 0.16, y - 1.27, 0.6, CREAM, 0.015)
    box(x - 0.57, y - 1.35, 0.27, x + 0.57, y - 1.25, 0.39, roof, 0.03)
    # The bed, full of sacks of beans
    box(x - 0.55, y - 0.24, 0.42, x + 0.55, y + 1.27, 0.5, HONEY, 0.02)
    for side in (-1, 1):
        box(x + side * 0.55 - 0.03, y - 0.24, 0.48, x + side * 0.55 + 0.03, y + 1.27, 0.76, HONEY, 0.02)
    box(x - 0.55, y - 0.27, 0.48, x + 0.55, y - 0.2, 0.76, HONEY, 0.02)
    burlap, tie, beans = mat('#d3b183', 0.95), mat('#a5542f', 0.8), mat('#5b3420', 0.5)
    for dx, dy, high in ((-0.24, 0.12, 0.62), (0.25, 0.2, 0.56), (-0.22, 0.78, 0.58), (0.26, 0.86, 0.64)):
        ball(x + dx, y + dy, 0.5 + high * 0.45, 0.25, burlap, (1, 1, high / 0.5))
        tube(x + dx, y + dy, 0.48 + high, 0.53 + high, 0.12, tie, bevel=0.01)
        ball(x + dx, y + dy, 0.57 + high, 0.13, beans, (1, 1, 0.5))


OWN = {
    'bean-truck': bean_truck,
    'special-tree': special_tree, 'special-pumpkins': special_pumpkins, 'special-cake': special_cake, 'record-player': record_player,
    'terracotta-back': terracotta_back, 'terracotta-front': terracotta_front, 'matcha-back': matcha_back, 'matcha-front': matcha_front,
    'ocean-back': ocean_back, 'ocean-front': ocean_front, 'lavender-back': lavender_back, 'lavender-front': lavender_front,
    'sakura-back': sakura_back, 'sakura-front': sakura_front, 'midnight-back': lambda: firs(False), 'midnight-front': midnight_front,
    'winter-back': lambda: firs(True), 'winter-front': winter_front,
}


def nooks():
    """A bench with two tables along each wall, where the house goes on."""
    soft, cushion = mat('#b9795e', 0.95), mat('#c98b70', 0.95)
    sage, pale = mat('#8d9c8a', 0.95), mat('#98a795', 0.95)

    def table(x, y):
        tube(x, y, 0.7, 0.745, 0.36, HONEY, bevel=0.012, sides=64)
        rod((x, y, 0.02), (x, y, 0.7), 0.035, WALNUT)
        tube(x, y, 0, 0.03, 0.22, WALNUT, bevel=0.008, sides=48)

    # Left: along the wall from y to y
    a, b = -11.6, -8.35
    box(0.03, a, 0, 0.62, b, 0.3, WALNUT, 0.02)
    box(0.03, a, 0.3, 0.7, b, 0.46, cushion, 0.05, 5)
    for k in range(4):
        w = (b - a) / 4
        box(0.03, a + k * w + 0.01, 0.46, 0.2, a + (k + 1) * w - 0.01, 1.08, soft, 0.05, 5)
    for y in SEATS_LEFT:
        table(1.42, y)
    for k, (y, z, w, h, inside) in enumerate(((-11.0, 1.72, 0.5, 0.62, SAGE), (-10.25, 1.78, 0.42, 0.42, HONEY), (-9.55, 1.7, 0.5, 0.62, CLAY))):
        box(0.01, y - w / 2, z - h / 2, 0.04, y + w / 2, z + h / 2, WALNUT, 0.006)
        box(0.035, y - w / 2 + 0.035, z - h / 2 + 0.035, 0.045, y + w / 2 - 0.035, z + h / 2 - 0.035, CREAM, 0)
        ball(0.04, y, z - 0.02, 0.12, inside, (0.08, 1, 1))
    tube(2.5, -11.35, 0, 0.36, 0.22, LINEN, bevel=0.015, sides=48)
    plant(2.5, -11.35, 0.07, 1.15, SOIL)

    # Right: along the other wall from x to x
    a, b = 10.2, 13.45
    box(a, -0.62, 0, b, -0.03, 0.3, WALNUT, 0.02)
    box(a, -0.7, 0.3, b, -0.03, 0.46, pale, 0.05, 5)
    for k in range(4):
        w = (b - a) / 4
        box(a + k * w + 0.01, -0.2, 0.46, a + (k + 1) * w - 0.01, -0.03, 1.08, sage, 0.05, 5)
    for x in SEATS_RIGHT:
        table(x, -1.42)
    box(10.5, -0.28, 1.6, 13.1, -0.02, 1.645, WALNUT, 0.008)
    for k, x in enumerate((10.75, 11.15, 11.5, 11.95, 12.4, 12.85)):
        if k in (0, 3):
            plant(x, -0.15, 1.645, 0.5, (CLAY, WHITE)[k // 3])
        elif k in (2, 5):
            for i, color in enumerate((CLAY, CREAM, SAGE, HONEY)):
                box(x - 0.14 + i * 0.07, -0.25, 1.645, x - 0.075 + i * 0.07, -0.05, 1.645 + (0.3, 0.26, 0.32, 0.27)[i], color, 0.004)
        else:
            tube(x, -0.15, 1.645, 1.86, 0.08, (HONEY, SAGE)[k // 4], 0.05, sides=32)
    tube(13.2, -2.55, 0, 0.36, 0.22, LINEN, bevel=0.015, sides=48)
    plant(13.2, -2.55, 0.07, 1.15, SOIL)


def cushion(x, y, z, size, material, yaw=0.0, lean=0.0):
    o = box(-size / 2, -size * 0.18, -size / 2, size / 2, size * 0.18, size / 2, material, size * 0.17, 5)
    o.location, o.rotation_euler = (x, y, z), (lean, 0, yaw)


def candle(x, y, z, high=0.11):
    tube(x, y, z, z + 0.015, 0.075, HONEY, bevel=0.004, sides=32)
    tube(x, y, z + 0.015, z + high, 0.036, CREAM, sides=24)
    ball(x, y, z + high + 0.035, 0.018, mat('#ffcf7a', glow=6), (1, 1, 1.9))
    lamp(x, y, z + high + 0.12, 2.2, '#ffb056', 0.05)


def rug(points, tones, x, y, z=0.0):
    """Rings of colour, one on the other. `points` gives the outline for a size."""
    for k, (size, tone) in enumerate(tones):
        slab([(x + px, y + py) for px, py in points(size)], 'z', z, z + 0.012 + k * 0.003, mat(tone, 0.95), 0)


def books(x, y, z, colors, yaw=0.0):
    for k, color in enumerate(colors):
        o = box(-0.13, -0.09, -0.022, 0.13, 0.09, 0.022, mat(color, 0.8), 0.006)
        o.location, o.rotation_euler = (x, y, z + 0.022 + k * 0.046), (0, 0, yaw + (0.2, -0.15, 0.1, -0.25)[k % 4])


def homely():
    """What makes one want to stay: candles, rugs, cushions and things that somebody left there."""
    oblong = lambda a, b: lambda size: [(-a * size, -b * size), (a * size, -b * size), (a * size, b * size), (-a * size, b * size)]
    rug(oblong(0.62, 1.5), ((1, '#e3d2b4'), (0.93, '#b9694c'), (0.86, '#e3d2b4'), (0.8, '#c98b70')), 1.75, -9.95)
    rug(oblong(1.5, 0.62), ((1, '#e3d2b4'), (0.93, '#7f9484'), (0.86, '#e3d2b4'), (0.8, '#a9b5a4')), 11.8, -1.8)
    # Cushions and a blanket on the benches, a candle on each table
    for k, y in enumerate((-8.62, -9.98, -11.36)):
        cushion(0.3, y, 0.66, 0.36, (HONEY, SAGE, CREAM)[k], math.pi / 2, 0)
    for k, x in enumerate((10.45, 11.83, 13.2)):
        cushion(x, -0.3, 0.66, 0.36, (CLAY, HONEY, CREAM)[k], 0, -0.2)
    for x, y in ((1.56, -9.32), (1.56, -11.07), (11.17, -1.56), (12.92, -1.56)):
        candle(x, y, 0.745)

    # A plant in the front corner
    tube(9.35, -7.45, 0, 0.36, 0.24, LINEN, bevel=0.015, sides=48)
    tube(9.35, -7.45, 0.35, 0.366, 0.21, SOIL)
    plant(9.35, -7.45, 0.07, 1.25, SOIL)

    # Around the sofa: a blanket, a basket with wool, books, and a pillow for the pet
    blanket = mat('#e3cfa9', 0.95)
    box(5.9, -4.46, 0.855, 6.45, -4.18, 0.885, blanket, 0.012)
    box(5.9, -4.475, 0.45, 6.45, -4.43, 0.885, blanket, 0.012)
    box(5.9, -5.0, 0.44, 6.45, -4.45, 0.465, blanket, 0.012)
    tube(5.35, -4.75, 0, 0.26, 0.17, mat('#b48a58', 0.9), 0.21, bevel=0.015, sides=40)
    for k, material in enumerate((CLAY, CREAM, SAGE)):
        ball(5.35 + 0.09 * math.cos(k * 2.1), -4.75 + 0.09 * math.sin(k * 2.1), 0.29, 0.1, material)
    books(5.32, -6.62, 0, ('#7f9484', '#f6ead3', '#b9694c'), 0.4)
    tube(7.05, -7.45, 0, 0.03, 0.5, mat('#e9d8ba', 0.95), bevel=0.012, sides=56)
    tube(7.78, -7.6, 0, 0.06, 0.09, SAGE, 0.11, sides=32)
    tube(7.78, -7.6, 0.055, 0.062, 0.085, mat('#8a5a3a', 0.9), sides=32)

    # Curtains, a board with the menu, a clock, and coats next to the door
    for a, b in ((6.16, 6.42), (8.08, 8.34)):
        for k in range(4):
            w = (b - a) / 4
            rod((a + (k + 0.5) * w, -0.07, 0.72), (a + (k + 0.5) * w, -0.07, 2.16), w * 0.62, mat('#c98b70', 0.95))
    rod((6.08, -0.07, 2.17), (8.42, -0.07, 2.17), 0.02, WALNUT)
    box(0.0, -1.95, 1.25, 0.04, -0.75, 2.05, WALNUT, 0.01)
    box(0.035, -1.89, 1.31, 0.05, -0.81, 1.99, mat('#33413a', 0.9), 0)
    for k, wide in enumerate((0.5, 0.75, 0.62, 0.7)):
        box(0.05, -1.76, 1.86 - k * 0.13, 0.055, -1.76 + wide, 1.885 - k * 0.13, CREAM, 0)
    rod((9.93, -0.02, 1.62), (9.93, -0.05, 1.62), 0.17, WALNUT)
    rod((9.93, -0.045, 1.62), (9.93, -0.06, 1.62), 0.145, CREAM)
    rod((9.93, -0.065, 1.62), (9.93, -0.065, 1.72), 0.008, WALNUT)
    rod((9.93, -0.065, 1.62), (9.99, -0.065, 1.6), 0.008, WALNUT)
    x, y = 3.35, -4.1
    tube(x, y, 0, 0.03, 0.2, WALNUT, bevel=0.008, sides=40)
    rod((x, y, 0), (x, y, 1.6), 0.025, WALNUT)
    for k, material in enumerate((CLAY, HONEY, SAGE)):
        a = k * math.tau / 3 - 0.6
        tip = (x + 0.19 * math.cos(a), y + 0.19 * math.sin(a))
        rod((x, y, 1.42), (*tip, 1.52), 0.014, WALNUT)
        if k < 2:
            tube(*tip, 0.72, 1.42, 0.13, material, 0.07, bevel=0.02, sides=24)
    ball(x, y, 1.64, 0.11, mat('#8a6a55', 0.9), (1, 1, 0.6))

    # Plants that hang down from the wall
    for x, y in ((0.32, -8.35), (13.35, -0.35)):
        tube(x, y, 1.72, 1.9, 0.09, WHITE, 0.13, bevel=0.01)
        rod((x, y, 1.9), (x, y, 2.4), 0.007, WALNUT)
        for i in range(18):
            leaf(x, y, 1.9 - (i % 3) * 0.02, i * 2.4, 0.5 - (i % 4) * 0.55, 0.22 + 0.05 * (i % 3), 0.09, LEAVES[i % 3])


def lights():
    def globe(x, y, z, wall, power, r=0.15):
        """An opal globe on an arm from the wall."""
        ax, ay = (0, y) if wall == 'left' else (x, 0)
        if not THINGS:
            rod((ax, ay, 2.42), (x, y, 2.42), 0.013, WALNUT)
            rod((x, y, 2.42), (x, y, z + r), 0.01, WALNUT)
            tube(x, y, z + r - 0.03, z + r + 0.03, 0.045, CHROME)
            ball(x, y, z, r, mat('#fff0d8', glow=2.6))
        lamp(x, y, z - r - 0.06, power, '#ffd3a0')
    globe(1.05, -3.8, 1.95, 'left', 22)
    lamp(1.05, -7.2, 1.75, 22, '#ffd3a0')
    globe(1.75, -0.95, 2.02, 'right', 13)
    globe(3.7, -0.95, 1.98, 'right', 14)
    globe(8.42, -0.5, 2.1, 'right', 12)
    globe(0.35, -9.97, 2.12, 'left', 18)
    globe(11.82, -0.35, 2.12, 'right', 18)
    lamp(4.8, -5.2, 2.5, 30, '#ffd3a0', 0.4)
    lamp(7.6, -6.4, 2.5, 26, '#ffd3a0', 0.4)

    def area(location, target, size, power, color):
        data = bpy.data.lights.new('area', 'AREA')
        data.energy, data.size, data.color = power, size, srgb(color)[:3]
        o = bpy.data.objects.new('area', data)
        o.location = location
        o.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(o)
    area((13, -5, 12), (5, -4.2, 0), 4, 1520, '#ffe8cf')
    area((3, -16, 10), (5, -4.2, 0), 6, 560, '#ffe6cf')
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = srgb('#f1e4d2')
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.42
    bpy.context.scene.world = world


def camera():
    data = bpy.data.cameras.new('camera')
    data.type = 'ORTHO'
    data.ortho_scale = 14.35 * WIDTH / 760
    o = bpy.data.objects.new('camera', data)
    direction = Vector((1, -1, 1.02))
    target = Vector((WIDE / 2, -DEPTH / 2, 0.95))
    o.location = target + direction * 14
    o.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o


def render(name, scale, border=None):
    r = bpy.context.scene.render
    r.resolution_percentage = round(100 * scale)
    r.use_border = r.use_crop_to_border = border is not None
    if border:
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = border
    r.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


def pixel(point):
    """Where a point of the café is in the picture, from its top left corner."""
    bpy.context.view_layer.update()
    scene = bpy.context.scene
    seen = world_to_camera_view(scene, scene.camera, Vector(point))
    return [round(seen.x * WIDTH, 2), round((1 - seen.y) * HEIGHT, 2)]


def surfaces():
    """What each pixel shows, one ray for each: a number for the thing and one for its material, the way it faces and how far it is."""
    scene = bpy.context.scene
    for kind in (bpy.data.objects, bpy.data.materials):
        for number, thing in enumerate(kind, 1):
            thing.pass_index = number
    with open(os.path.join(OUT, 'surfaces.json'), 'w') as file:
        json.dump({material.pass_index: material.name for material in bpy.data.materials}, file)
    for (*_, is_glass), material in _materials.items():
        if is_glass:  # what is behind it counts
            material.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
    layer = bpy.context.view_layer
    layer.use_pass_object_index = layer.use_pass_material_index = layer.use_pass_normal = layer.use_pass_z = True
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.cycles.pixel_filter_type = 'BOX'
    scene.cycles.filter_width = 0.01
    scene.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    scene.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    scene.render.image_settings.color_depth = '32'
    scene.render.resolution_percentage = 200
    scene.render.filepath = os.path.join(OUT, 'surfaces.exr')
    bpy.ops.render.render(write_still=True)


def main():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.45

    if THINGS:
        OWN[THINGS]()
    else:
        shell()
        back_bar()
        front_bar()
        roastery()
        library()
        studio()
        lounge()
        nooks()
        homely()
    lights()
    camera()

    # The camera has no perspective, so the picture of one corner and of the three
    # axes says where everything is.
    origin = pixel((0, 0, 0))
    view = {axis: [round(a - b, 3) for a, b in zip(pixel(point), origin)] for axis, point in (('x', (1, 0, 0)), ('y', (0, 1, 0)), ('z', (0, 0, 1)))}
    with open(os.path.join(OUT, 'view.json'), 'w') as file:
        json.dump({'origin': origin, **view}, file)
    if '--surfaces' in sys.argv:
        surfaces()
        return
    scene.cycles.samples = 16 if PREVIEW else 128
    render('room', 1 if PREVIEW else 2)


main()
