"""Draws the picture of the room again without any pixels, for places that take none. See art/README.md.

usage: python art/vector.py <surfaces.exr> <assets dir> [<theme>-back | <theme>-front [--small]]

Reads `room.png` and `view.json` and writes `room-1.svg`, `room-2.svg` and so on, which
lie on top of each other. Every surface that the camera sees becomes a shape with a
gradient. Shadows and light that the gradient misses go over it in many thin steps.
With a name it draws `room.png` next to the surfaces, the things of a theme, to `things-<name>.svg`.
Blurs or clips would look the same and be shorter, but the app draws the room again
whenever something moves in front of it, and they make that slow.
With `--small` it leaves out what hardly shows at the size of a window, and writes `small-<name>.svg`:
for the café that is one single drawing, see hooks/whole.js. The room for that comes from small.py.
"""
import json
import os
import re
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy import ndimage
from skimage.measure import approximate_polygon, find_contours

SMALL = '--small' in sys.argv
SURFACES, ASSETS, THINGS = (*[one for one in sys.argv[1:] if one != '--small'], None)[:3]
if SMALL and not THINGS:
    sys.exit('small.py draws the small room')
LONGEST = 131072 - 3000  # what the app takes for one drawing, and room for its frame
IS_AROUND = bool(THINGS) and THINGS.endswith(('back', 'front'))
# What stands on something in the room is seen from near, and has fewer pixels to lose.
IS_NEAR = bool(THINGS) and (THINGS.endswith('front') or THINGS in ('record-player', 'special-cake'))


class How:
    """How closely the shapes follow the picture."""
    fine = 2  # shapes are drawn on a grid this much finer than the picture
    smallest = 60 if IS_AROUND else 14  # pixels of the picture
    step = 7.0 if IS_AROUND else 3.0  # of 255: how much one step of light or shadow changes
    signs = (1, -1)  # light and shadow
    stops, per_stop = 7, 900 if THINGS else 200  # of a gradient: how many at most, and pixels for each
    gradient, contrast = 60, 2  # a surface with fewer pixels or less difference gets one colour
    wrong = 2.2  # of 255: from where on each side of a thing is a surface of its own
    share, slack = 0, 0.9 if THINGS else 0.55  # how far an outline may be from the edge, for a large surface too
    shaded, spot, soft = 150, 30, 0.9  # the smallest surface with shadows, the smallest shadow, and how far its outline may be off
    large, blurs = 4000, (1.4, 2.6)  # how soft shadows are, on small surfaces and on large ones
    nearly = None  # of 255: shapes with colours this close become one


class Little(How):
    fine, smallest, signs = 0.5, 110, (-1,)
    stops, per_stop = 2, 6000
    step, spot = (26, 900) if IS_NEAR else (30, 1600)
    gradient, contrast = (1200, 18) if IS_NEAR else (2500, 22)
    wrong = 16
    share, slack = (0.035, 1.8) if IS_NEAR else (0.045, 2.4)
    shaded, soft = 1200, 3 if IS_NEAR else 4
    large, blurs = 8000, (2.5, 6)
    nearly = 11 if IS_NEAR else 12


HOW = Little if SMALL else How
FINE = HOW.fine
BOARD = 0.34  # as in cafe.py
# The materials that hooks/design.js can give another colour. Their shapes have an id
# that begins with s, for the soft furniture, or with h, for the cupboards and the sofa.
PARTS = {'s': ('#b9694c', '#b9795e', '#c58a6c', '#c98b70', '#8a5a44'), 'h': ('#7f9484', '#8d9c8a', '#98a795', '#a9b5a4')}

picture = np.asarray(Image.open(os.path.join(os.path.dirname(SURFACES) if THINGS else ASSETS, 'room.png'))).astype(np.float32)
color, solid = picture[..., :3], picture[..., 3] > 127
HEIGHT, WIDTH = solid.shape
passes = {name: channel.pixels for part in OpenEXR.File(SURFACES).parts for name, channel in part.channels.items()}
things = passes['ViewLayer.Object Index.X'].astype(np.int64) * 1000 + passes['ViewLayer.Material Index.X'].astype(np.int64)
normals = np.stack([passes[f'ViewLayer.Normal.{axis}'] for axis in 'XYZ'], -1)
names = json.load(open(os.path.splitext(SURFACES)[0] + '.json'))
part_of = {int(number): part for number, name in names.items() for part, colors in ({} if THINGS else PARTS).items() if any(c in name for c in colors)}
things[~solid] = 0
# The outline of the house can be solid where the one ray beside it missed.
missed = solid & (things == 0)
nearest = ndimage.distance_transform_edt(things == 0, return_distances=False, return_indices=True)
things[missed] = things[tuple(axis[missed] for axis in nearest)]
normals[missed] = normals[tuple(axis[missed] for axis in nearest)]
facing = np.argmax(np.stack([normals[..., 0], -normals[..., 1], normals[..., 2]], -1), -1)

if SMALL:
    # Too small to be a shape: they get the surface around them, so that they leave no hole.
    tiny = np.zeros_like(solid)
    for thing in np.unique(things[things > 0]):
        marked, _ = ndimage.label(things == thing)
        tiny |= (marked > 0) & (np.bincount(marked.ravel())[marked] < HOW.smallest)
    nearest = ndimage.distance_transform_edt((things == 0) | tiny, return_distances=False, return_indices=True)
    things[tiny] = things[tuple(axis[tiny] for axis in nearest)]
    normals[tiny] = normals[tuple(axis[tiny] for axis in nearest)]
    facing = np.argmax(np.stack([normals[..., 0], -normals[..., 1], normals[..., 2]], -1), -1)

# ---------- surfaces ----------


def blend(where):
    """The gradient in one direction that is closest to the picture in these pixels."""
    ys, xs = where
    seen = color[ys, xs]
    middle = np.array([xs.mean(), ys.mean()])
    spots = np.stack([xs, ys], -1) - middle
    slope = np.linalg.lstsq(np.c_[spots, np.ones(len(xs))], seen.mean(-1), rcond=None)[0][:2] if len(xs) > 30 else np.zeros(2)
    size = np.hypot(*slope)
    along = spots @ (slope / size) if size > 1e-6 else np.zeros(len(xs))
    low, high = along.min(), along.max()
    if len(xs) < HOW.gradient or high - low < 4 or size * (high - low) < HOW.contrast:
        flat = np.median(seen, 0)
        return None, [(0, flat)], np.repeat(flat[None], len(xs), 0)
    parts = min(HOW.stops, 2 + len(xs) // HOW.per_stop)
    share = (along - low) / (high - low) * (parts - 1)
    left = np.minimum(share.astype(int), parts - 2)
    right = share - left
    weights = np.zeros((parts, parts))
    sums = np.zeros((parts, 3))
    for a, wa in ((left, 1 - right), (left + 1, right)):
        for channel in range(3):
            sums[:, channel] += np.bincount(a, wa * seen[:, channel], parts)
        for b, wb in ((left, 1 - right), (left + 1, right)):
            weights += np.bincount(a * parts + b, wa * wb, parts * parts).reshape(parts, parts)
    weights += np.eye(parts) * len(xs) * 1e-4
    sums += np.median(seen, 0) * len(xs) * 1e-4
    tones = np.clip(np.linalg.solve(weights, sums), 0, 255)
    fitted = tones[left] * (1 - right[:, None]) + tones[left + 1] * right[:, None]
    ends = middle + np.outer([low, high], slope / size)
    return ends, [(k / (parts - 1), tone) for k, tone in enumerate(tones)], fitted


def pieces(mask, smallest):
    marked, count = ndimage.label(mask)
    for k, box in enumerate(ndimage.find_objects(marked), 1):
        ys, xs = np.nonzero(marked[box] == k)
        if len(ys) >= smallest:
            yield ys + box[0].start, xs + box[1].start


regions = []
for thing in np.unique(things[things > 0]):
    for where in pieces(things == thing, HOW.smallest):
        whole = blend(where)
        wrong = np.abs(color[where] - whole[2]).mean()
        sides = facing[where]
        parts = []
        if wrong > HOW.wrong and len(np.unique(sides)) > 1:
            mask = np.zeros_like(solid)
            for side in range(3):
                mask[:] = False
                mask[where[0][sides == side], where[1][sides == side]] = True
                parts += list(pieces(mask, HOW.smallest))
        # The whole lies under its sides, for the pixels that are in none of them.
        regions.append((len(where[0]), where, whole, not parts))
        regions += [(len(part[0]) - 0.5, part, blend(part), True) for part in parts]
regions.sort(key=lambda region: -region[0])
print(len(regions), 'surfaces')

# ---------- shapes ----------


def outline(mask, slack, corner=(0, 0)):
    """The edge of a mask as path data on the fine grid."""
    data = []
    # A little blur takes the steps of the pixels out of slanted edges.
    padded = np.pad(mask, 3).astype(np.float32)
    smooth = ndimage.gaussian_filter(padded, 0.9) if mask.sum() > 60 else padded
    for line in find_contours(smooth, 0.5):
        line = approximate_polygon(line, slack)
        if len(line) < 4:
            continue
        spots = np.round((line[:-1, ::-1] - 2.5 + [corner[1], corner[0]]) * FINE).astype(int)
        steps = np.diff(spots, axis=0)
        steps = steps[np.any(steps != 0, 1)]
        if len(steps) < 2:
            continue
        data.append(f'M{spots[0][0]} {spots[0][1]}l' + ' '.join(f'{x} {y}' for x, y in steps).replace(' -', '-') + 'z')
    return ''.join(data)


def round_one(mine, later, corner):
    """The attributes of an ellipse, if that is what these pixels are, apart from what later shapes hide."""
    ys, xs = np.nonzero(mine)
    if len(ys) < 60:
        return None
    x0, x1, y0, y1 = xs.min() - 0.5, xs.max() + 0.5, ys.min() - 0.5, ys.max() + 0.5
    (cx, cy), (rx, ry) = ((x0 + x1) / 2, (y0 + y1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2)
    gy, gx = np.mgrid[:mine.shape[0], :mine.shape[1]]
    disc = ((gx - cx) / rx) ** 2 + ((gy - cy) / ry) ** 2 <= 1
    wrong = (disc & ~mine & ~later).sum() + (mine & ~disc).sum()
    if wrong > 0.05 * disc.sum() or (disc & mine).sum() < 0.5 * disc.sum():
        return None
    return ' '.join(f'{key}="{value * FINE:.1f}"'.replace('.0"', '"') for key, value in zip(('cx', 'cy', 'rx', 'ry'), (cx + corner[1] + 0.5, cy + corner[0] + 0.5, rx, ry)))


web = lambda tone: '#' + ''.join(f'{int(round(v)):02x}' for v in np.clip(tone, 0, 255))
order = np.full(solid.shape, -1)
for k, (_, where, _, _) in enumerate(regions):
    order[where] = k
view = json.load(open(os.path.join(ASSETS, 'view.json')))
at = lambda *point: [(view['origin'][i] + sum(view[axis][i] * v for axis, v in zip("xyz", point))) * HEIGHT / 600 for i in (0, 1)]
floor = -1 if THINGS else max((k for k in range(len(regions)) if regions[k][3]), key=lambda k: regions[k][0])

drawn, layers = [], []  # layers: (kind, fill, name, data, box, mask)
for k, (_, where, (ends, stops, fitted), is_top) in enumerate(regions):
    y0, y1, x0, x1 = max(where[0].min() - 4, 0), where[0].max() + 5, max(where[1].min() - 4, 0), where[1].max() + 5
    mine = np.zeros((min(y1, HEIGHT) - y0, min(x1, WIDTH) - x0), bool)
    mine[where[0] - y0, where[1] - x0] = True
    later = order[y0:y1, x0:x1] > k
    # What comes later hides it, so it may reach under that: no gaps, and fewer corners.
    under = ndimage.binary_dilation(mine, iterations=3) & later
    hidden = ndimage.binary_fill_holes(mine | under) & (later | mine)
    full = mine | under | hidden
    shape = outline(full, float(np.clip(HOW.share * np.sqrt(full.sum()), 0.8, HOW.slack)) if SMALL else HOW.slack, (y0, x0))
    disc = round_one(mine, later, (y0, x0)) if SMALL else None
    if not shape:
        continue
    part = part_of.get(int(things[where[0][0], where[1][0]]) % 1000, 'g')
    fill, defs, name = web(stops[0][1]), '', '' if part == 'g' else f'id="{part}{k}" '
    if ends is not None:
        fill, name = f'url(#{part}{k})', ''
        (ax, ay), (bx, by) = np.round(ends * FINE).astype(int)
        stop = lambda share, tone: f'<stop{"" if SMALL and not share else f' offset="{share:.2g}"'} stop-color="{web(tone)}"/>'
        units = 'href="#u"' if SMALL else 'gradientUnits="userSpaceOnUse"'
        defs = f'<linearGradient id="{part}{k}" {units} x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}">' + ''.join(stop(*one) for one in stops) + '</linearGradient>'
    softs = []
    if is_top and len(where[0]) > HOW.shaded:
        left = np.zeros(mine.shape + (3,), np.float32)
        left[mine] = (color[where] - fitted)[np.argsort(np.ravel_multi_index((where[0] - y0, where[1] - x0), mine.shape))]
        near = HOW.blurs[0] if len(where[0]) < HOW.large else HOW.blurs[1]
        weight = ndimage.gaussian_filter(mine.astype(np.float32), near)
        smooth = ndimage.gaussian_filter(left, (near, near, 0)) / np.maximum(weight, 1e-3)[..., None]
        smooth[~mine] = 0
        light = smooth.mean(-1)
        if k == floor:
            ys, xs = np.nonzero(mine)
            ys, xs = ys + y0, xs + x0
            (ox, oy), (xx, xy), (yx, yy) = at(0, 0, 0), at(1, 0, 0), at(0, 1, 0)
            deep = ((xs - ox) * (xy - oy) - (ys - oy) * (xx - ox)) / ((yx - ox) * (xy - oy) - (yy - oy) * (xx - ox))
            number = np.floor(deep / BOARD).astype(int)
            values = (color[ys, xs] - fitted).mean(-1)
            # The tone of a board is where it differs from its neighbours, in the light.
            tones = {n: np.median(values[number == n]) for n in np.unique(number) if (number == n).sum() > 300}
            for n, tone in tones.items():
                around = [tones[m] for m in (n - 2, n - 1, n, n + 1, n + 2) if m in tones]
                extra = tone - np.mean(around)
                board = np.zeros_like(mine)
                board[ys[number == n] - y0, xs[number == n] - x0] = True
                path = outline(ndimage.binary_closing(np.pad(board, 9), iterations=8)[9:-9, 9:-9] & (mine | hidden | under), 0.9, (y0, x0))
                softs.append((f'fill="{"#fff" if extra > 0 else "#5a2c0c"}" fill-opacity="{min(abs(extra) / (90 if extra > 0 else 130), 0.3):.{2 if SMALL else 3}f}"', path, board))
                light[ys[number == n] - y0, xs[number == n] - x0] -= extra
        for sign in HOW.signs:
            for level in range(18):
                edge = (level + 0.5) * HOW.step
                mask = ndimage.binary_opening(light * sign > edge) if level == 0 else light * sign > edge
                if mask.sum() < HOW.spot:
                    break
                mask = mask | (ndimage.binary_dilation(mask, iterations=2) & under)  # no gap to what lies over it
                path = outline(mask, HOW.soft, (y0, x0))
                if not path:
                    continue
                base = color[where].mean(0) + sign * edge
                target = np.array([255, 250, 238]) if sign > 0 else np.array([84, 32, 0])
                alpha = HOW.step / max(abs(target.mean() - base.mean()), 30)
                softs.append((f'fill="{web(target)}" fill-opacity="{min(alpha, 0.5):{".2g" if SMALL else ".3f"}}"', path, mask))
    if not SMALL:
        drawn.append((defs, ''.join([f'<path {name}fill="{fill}" d="{shape}"/>', *(f'<path {look} d="{path}"/>' for look, path, _ in softs)])))
        continue
    corner = (y0, x0)
    if disc or ends is not None:
        layers.append(['one', f'<ellipse {name}fill="{fill}" {disc}/>' if disc else f'<path fill="{fill}" d="{shape}"/>', None, None, corner, full, defs])
    else:
        layers.append(['flat', np.array(stops[0][1]), part, shape, corner, full, ''])
    layers += [['soft', look, '', path, corner, mask, ''] for look, path, mask in softs if path]

# ---------- fewer elements ----------
# Shapes of nearly the same colour become one, if nothing that lies between them touches the one that moves.
canvas = lambda entry: (slice(entry[4][0], entry[4][0] + entry[5].shape[0]), slice(entry[4][1], entry[4][1] + entry[5].shape[1]))


def touches(a, b):
    (ay, ax), (by, bx) = canvas(a), canvas(b)
    y0, y1, x0, x1 = max(ay.start, by.start), min(ay.stop, by.stop), max(ax.start, bx.start), min(ax.stop, bx.stop)
    if y0 >= y1 or x0 >= x1:
        return False
    return (a[5][y0 - ay.start:y1 - ay.start, x0 - ax.start:x1 - ax.start] & b[5][y0 - by.start:y1 - by.start, x0 - bx.start:x1 - bx.start]).any()


out = []  # [kind, look, part, data, [members], weight]
for entry in layers:
    entry[5] = ndimage.binary_dilation(entry[5], iterations=1)
    best = None
    if entry[0] != 'one':
        for n in range(len(out) - 1, -1, -1):
            group = out[n]
            if group[0] == entry[0] and group[2] == entry[2]:
                if entry[0] == 'soft':
                    fits = group[1] == entry[1] and not any(touches(entry, m) for m in group[4])
                    far = 0
                else:
                    far = np.abs(group[1] - entry[1]).max()
                    fits = far <= HOW.nearly and entry[5].sum() * far < 60000
                if fits and (best is None or far < best[0]):
                    best = (far, n)
            if any(touches(entry, m) for m in group[4]):
                break
    if best:
        group = out[best[1]]
        area = entry[5].sum()
        if entry[0] == 'flat':
            group[1] = (group[1] * group[5] + entry[1] * area) / (group[5] + area)
        group[3] += entry[3]
        group[4].append(entry)
        group[5] += area
    else:
        out.append([entry[0], entry[1], entry[2], entry[3], [entry], entry[5].sum(), entry[6]])
for n, (kind, look, part, data, _, _, defs) in enumerate(out):
    if kind == 'one':
        drawn.append((defs, look))
    elif kind == 'soft':
        drawn.append(('', f'<path {look} d="{data}"/>'))
    else:
        name = '' if part == 'g' else f'id="{part}{n}a" '
        drawn.append(('', f'<path {name}fill="{web(look)}" d="{data}"/>'))
if SMALL:
    # Under everything: no gap shows what is behind the house.
    ground = np.median(color[order == floor if floor >= 0 else solid], 0)
    drawn.insert(0, ('', f'<path fill="{web(ground)}" d="{outline(ndimage.binary_erosion(solid, iterations=2), 3)}"/>'))


def tight(data):
    """The same areas with fewer signs: each outline begins where the one before did not end, and needs no end."""
    path, x, y = '', 0, 0
    for one in data.split('M')[1:]:
        head, _, rest = one.rstrip('z').partition('l')
        (left, top), steps = ([int(v) for v in re.findall(r'-?\d+', part)] for part in (head, rest))
        path += 'm' + ' '.join(map(str, [left - x, top - y, *steps]))
        x, y = left + sum(steps[::2]), top + sum(steps[1::2])
    return path.replace(' -', '-')


if SMALL:
    drawn = [(defs, re.sub(r' d="(M[^"]*)"', lambda found: f' d="{tight(found[1])}"', shape)) for defs, shape in drawn]

# ---------- files ----------

HEAD = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH * FINE:g} {HEIGHT * FINE:g}"><defs>{'<linearGradient id="u" gradientUnits="userSpaceOnUse"/>' if SMALL else ""}'
files, defs, body = [], '', ''


def size(source):
    """How long the app makes a drawing: it writes an end tag for each element."""
    return len(source) + sum(len(tag) + 2 for tag in re.findall(r'<([\w:]+)[^>]*/>', source))


def close():
    files.append(f'{HEAD}{defs}</defs>{body}</svg>')


for more, shape in drawn:
    if size(f'{HEAD}{defs}{more}</defs>{body}{shape}</svg>') > LONGEST:
        close()
        defs, body = '', ''
    defs, body = defs + more, body + shape
close()
if THINGS and len(files) > 1:
    sys.exit(f'{THINGS} is too long for one drawing: {[size(source) for source in files]}')
for name in os.listdir(ASSETS):
    if not THINGS and name.startswith('room-') and name.endswith('.svg'):
        os.remove(os.path.join(ASSETS, name))
for n, source in enumerate(files, 1):
    with open(os.path.join(ASSETS, f'small-{THINGS}.svg' if SMALL else f'things-{THINGS}.svg' if THINGS else f'room-{n}.svg'), 'w') as file:
        file.write(source)
print([len(source) for source in files], sum(source.count('<path') for source in files), 'shapes')
