"""Draws the picture of the room once more with fewer signs, for the one drawing behind a conversation. See art/README.md.

usage: python art/small.py <surfaces.exr> <assets dir> [<name of a thing>]

Reads `room.png` and `view.json` and writes `small-room-1.svg` to `small-room-4.svg`, from the
finest for an empty café to the roughest for when there are many guests and little space. With the name of
things that `cafe.py --things` has drawn it reads the picture beside `surfaces.exr` and writes
`small-<name>-fine.svg`.

Each surface that the camera sees becomes a shape with one colour or a gradient, or none at
all: whatever makes the picture better by more than its signs are worth stays. What is still
missing in it comes on top in the same way, as smaller shapes and as soft spots of shadow and
light. How much a sign is worth follows from how many there may be.
"""
import json
import os
import re
import sys
import time

import numpy as np
import OpenEXR
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import approximate_polygon, find_contours

SURFACES, ASSETS, THING = (*sys.argv[1:], None)[:3]
# How many signs each may have, and a first guess of what one is worth.
DRAWINGS = {f'small-{THING}-fine': (13500, 2500)} if THING else {
    'small-room-1': (78000, 6500), 'small-room-2': (67000, 11000), 'small-room-3': (57000, 13800), 'small-room-4': (44200, 22500)}
FINE = 0.75  # the shapes are drawn on a grid this much finer than the picture
BOARD = 0.34  # as in cafe.py
PARTS = {'s': ('#b9694c', '#b9795e', '#c58a6c', '#c98b70', '#8a5a44'), 'h': ('#7f9484', '#8d9c8a', '#98a795', '#a9b5a4')}
DARK, LIGHT = np.array([74.0, 28, 4]), np.array([255.0, 246, 226])

picture = np.asarray(Image.open(os.path.join(os.path.dirname(SURFACES) if THING else ASSETS, 'room.png')).convert('RGBA')).astype(np.float32)
color, solid = picture[..., :3], picture[..., 3] > 127
HEIGHT, WIDTH = solid.shape
passes = {name: channel.pixels for part in OpenEXR.File(SURFACES).parts for name, channel in part.channels.items()}
things = passes['ViewLayer.Object Index.X'].astype(np.int64) * 1000 + passes['ViewLayer.Material Index.X'].astype(np.int64)
normals = np.stack([passes[f'ViewLayer.Normal.{axis}'] for axis in 'XYZ'], -1)
names = json.load(open(os.path.splitext(SURFACES)[0] + '.json'))
part_of = {int(number): part for number, name in names.items() for part, colors in ({} if THING else PARTS).items() if any(c in name for c in colors)}
things[~solid] = 0
missed = solid & (things == 0)
nearest = ndimage.distance_transform_edt(things == 0, return_distances=False, return_indices=True)
things[missed] = things[tuple(axis[missed] for axis in nearest)]
normals[missed] = normals[tuple(axis[missed] for axis in nearest)]
facing = np.argmax(np.stack([normals[..., 0], -normals[..., 1], normals[..., 2]], -1), -1)
SMALLEST = 12


def pieces(mask, smallest=SMALLEST):
    marked, _ = ndimage.label(mask)
    sizes = np.bincount(marked.ravel())
    for k, box in enumerate(ndimage.find_objects(marked), 1):
        if sizes[k] >= smallest:
            ys, xs = np.nonzero(marked[box] == k)
            yield ys + box[0].start, xs + box[1].start


# Letters are read, so what is wrong with them counts more: the box of the sign on the wall.
care = np.ones(solid.shape, np.float32)
if not THING:
    care[310:425, 450:592] = 3.5

regions = []  # (size, where, part)
for thing in np.unique(things[things > 0]):
    part = part_of.get(int(thing) % 1000, '')
    for where in pieces(things == thing):
        regions.append((len(where[0]) + 0.25, where, part))
        sides = facing[where]
        if len(np.unique(sides)) > 1:
            box = (slice(where[0].min(), where[0].max() + 1), slice(where[1].min(), where[1].max() + 1))
            for side in range(3):
                mask = np.zeros((box[0].stop - box[0].start, box[1].stop - box[1].start), bool)
                mask[where[0][sides == side] - box[0].start, where[1][sides == side] - box[1].start] = True
                for ys, xs in pieces(mask):
                    regions.append((len(ys) - 0.5, (ys + box[0].start, xs + box[1].start), part))
regions.sort(key=lambda region: -region[0])
order = np.full(solid.shape, -1)
for k, (_, where, _) in enumerate(regions):
    order[where] = k

# ---------- outlines ----------


def bent(line, slack, turn=52):
    """A closed outline as steps, straight at its corners and bent where it is round: [(x, y, control or None)]."""
    spots = approximate_polygon(line, slack)[:-1]
    count = len(spots)
    if count < 3:
        return None
    before, after = spots - np.roll(spots, 1, 0), np.roll(spots, -1, 0) - spots
    angle = np.degrees(np.abs((np.arctan2(after[:, 0], after[:, 1]) - np.arctan2(before[:, 0], before[:, 1]) + np.pi) % (2 * np.pi) - np.pi))
    lengths = np.hypot(*after.T)
    is_round = (angle < turn) & (np.maximum(lengths, np.roll(lengths, 1)) < 60) & (angle > 4)
    if not is_round.any():
        return None
    middles = lambda s: (s + np.roll(s, -1, 0)) / 2
    control = spots.copy()
    tree = None
    for _ in range(4):
        # A curve cuts its corners, so they go outwards until it lies on the edge.
        after = middles(control)
        top = 0.25 * np.roll(after, 1, 0) + 0.5 * control + 0.25 * after
        off = line[None, :-1] - top[:, None]
        near = off[np.arange(count), np.argmin((off ** 2).sum(-1), 1)]
        control = np.where(is_round[:, None], control + near * 1.2, control)
    after = middles(control)
    path = []
    for i in range(count):
        if is_round[i]:
            path.append((control[i], after[i]))
        else:
            path.append((None, control[i]))
            if is_round[(i + 1) % count]:
                path.append((None, after[i]))
    # Where a round corner comes first, the outline begins in the middle before it.
    start = after[-1] if is_round[0] else control[0]
    if not is_round[0]:
        path = path[1:] + ([] if not is_round[-1] else [(None, control[0])])
    return start, path


def straight(line, slack):
    spots = approximate_polygon(line, slack)[:-1]
    return None if len(spots) < 3 else (spots[0], [(None, one) for one in spots[1:]])


def write(outlines, corner):
    """Outlines on the grid: the data of a path, and the points they go through in the picture."""
    grid = lambda spot: np.round((spot[::-1] + [corner[1], corner[0]] + 0.5) * FINE).astype(int)
    contours, lines = [], []
    for start, path in outlines:
        here = first = grid(start)
        steps, points = [], [here]
        for control, to in path:
            to = grid(to)
            if control is None:
                if (to != here).any():
                    # Two steps in the same direction are one.
                    if steps and steps[-1][0] == 'l' and steps[-1][1][0] * (to - here)[1] == steps[-1][1][1] * (to - here)[0] and np.dot(steps[-1][1], to - here) > 0:
                        steps[-1] = ('l', steps[-1][1] + to - here)
                        points.pop()
                    else:
                        steps.append(('l', to - here))
                    points.append(to)
            else:
                control = grid(control)
                if (to != here).any():
                    steps.append(('q', np.r_[control - here, to - here]))
                    points += [(1 - t) ** 2 * here + 2 * t * (1 - t) * control + t * t * to for t in (0.25, 0.5, 0.75, 1)]
            here = to
        if steps and steps[-1][0] == 'l' and (here == first).all():
            steps.pop()
        if len(points) >= 3 and steps:
            contours.append((first, steps))
            lines.append(np.array(points) / FINE - 0.5)
    return contours, lines


def data_of(contours):
    data, x, y = '', 0, 0
    for (left, top), steps in contours:
        data += f'm{left - x} {top - y}'
        kind, x, y = 'l', left, top
        for how, step in steps:
            data += (' ' if how == kind else how) + ' '.join(map(str, step))
            kind, x, y = how, x + step[-2], y + step[-1]
    return data.replace(' -', '-')


def filled(lines, box):
    """Which pixels of a box lie inside these outlines."""
    y0, y1, x0, x1 = box
    inside = np.zeros((y1 - y0, x1 - x0), bool)
    for line in lines:
        image = Image.new('1', (x1 - x0, y1 - y0))
        ImageDraw.Draw(image).polygon([(x - x0, y - y0) for x, y in line], fill=1)
        inside ^= np.asarray(image)
    return inside


shapes = {}


def shapes_of(key, mask, corner):
    """Outlines of a mask, from close ones to rough ones: [(data, lines)]."""
    if key in shapes:
        return shapes[key]
    padded = np.pad(mask, 3).astype(np.float32)
    count = mask.sum()
    smooth = ndimage.gaussian_filter(padded, 0.8) if count > 60 else ndimage.gaussian_filter(padded, 0.5)
    found = [line - 3 for line in find_contours(smooth, 0.45) if len(line) >= 5]
    size = np.sqrt(count)
    out, seen = [], set()
    for slack in (0.7, 1.1, 1.7, 2.6, 3.6):
        if slack > max(1.2, size * 0.16):
            break
        some = [line for line in found if len(line) > 8 * slack] or found
        for how in (straight, bent):
            outlines = [how(line, slack) or straight(line, slack) for line in some]
            contours, lines = write([one for one in outlines if one], corner)
            if not contours:
                continue
            data = data_of(contours)
            if data not in seen:
                seen.add(data)
                out.append((data, lines, contours))
    shapes[key] = out
    return out


def round_one(mask, corner):
    """The ellipse that is most like a mask, and how much it is: 1 is the same."""
    ys, xs = np.nonzero(mask)
    gy, gx = np.mgrid[:mask.shape[0], :mask.shape[1]]
    best = None
    for cx, cy, rx, ry in (((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (xs.max() - xs.min() + 1) / 2, (ys.max() - ys.min() + 1) / 2),
                           (xs.mean(), ys.mean(), 2 * xs.std(), 2 * ys.std()),
                           (np.median(xs), np.median(ys), 1.96 * xs.std(), 1.96 * ys.std())):
        if min(rx, ry) < 2:
            continue
        disc = ((gx - cx) / rx) ** 2 + ((gy - cy) / ry) ** 2 <= 1
        alike = (disc & mask).sum() / (disc | mask).sum()
        if best is None or alike > best[0]:
            best = (alike, cx, cy, rx, ry)
    if not best or best[0] < ROUND or max(best[3] / best[4], best[4] / best[3]) > 3:
        return None
    alike, cx, cy, rx, ry = best
    n = lambda v: f'{v * FINE:.1f}'.removesuffix('.0')
    angles = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    line = np.stack([cx + corner[1] + (rx + 0.2) * np.cos(angles), cy + corner[0] + (ry + 0.2) * np.sin(angles)], -1)
    return f'cx="{n(cx + corner[1] + 0.5)}" cy="{n(cy + corner[0] + 0.5)}" rx="{n(rx)}" ry="{n(ry)}"', [line], alike


# ---------- which of them ----------
ROUND = 0.885  # how much of an ellipse a shape has to be to become one
GIFT = 60  # signs that a whole thing gets for nothing: one misses it even where it has nearly the colour of the floor

web = lambda tone: '#' + ''.join(f'{int(round(float(v))):02x}' for v in np.clip(tone, 0, 255))
view = json.load(open(os.path.join(ASSETS, 'view.json')))
at = lambda *point: [(view['origin'][i] + sum(view[axis][i] * v for axis, v in zip('xyz', point))) * HEIGHT / 600 for i in (0, 1)]
floor = -1 if THING else int(np.argmax(np.bincount(order[order >= 0])))


def gradient(ys, xs, seen):
    """The gradient of two or three tones that is closest to these pixels: (ends, tones), or None."""
    middle = np.array([xs.mean(), ys.mean()])
    spots = np.stack([xs, ys], -1) - middle
    slope = np.linalg.lstsq(np.c_[spots, np.ones(len(xs))], seen.mean(-1), rcond=None)[0][:2]
    size = np.hypot(*slope)
    if size < 1e-6:
        return
    along = spots @ (slope / size)
    low, high = np.percentile(along, [1, 99])
    if size * (high - low) < 5:
        return
    for parts in (2, 3) if len(xs) > 3000 else (2,):
        share = np.clip((along - low) / (high - low), 0, 1) * (parts - 1)
        left = np.minimum(share.astype(int), parts - 2)
        weights = np.zeros((len(xs), parts), np.float32)
        weights[np.arange(len(xs)), left] = 1 - (share - left)
        weights[np.arange(len(xs)), left + 1] = share - left
        tones = np.clip(np.linalg.solve(weights.T @ weights + np.eye(parts) * len(xs) * 1e-4, weights.T @ seen + seen.mean(0) * len(xs) * 1e-4), 0, 255)
        ends = middle + np.outer([low, high], slope / size)
        yield ends, tones


def toned(ends, tones, box):
    y0, y1, x0, x1 = box
    gy, gx = np.mgrid[y0:y1, x0:x1]
    way = ends[1] - ends[0]
    share = np.clip(((gx - ends[0][0]) * way[0] + (gy - ends[0][1]) * way[1]) / (way @ way), 0, 1) * (len(tones) - 1)
    left = np.minimum(share.astype(int), len(tones) - 2)
    return tones[left] + (share - left)[..., None] * (tones[left + 1] - tones[left])


class Drawing:
    def __init__(self, worth):
        self.worth = worth
        self.canvas = np.zeros_like(color)
        self.painted = np.zeros_like(solid)
        self.layers = []  # {kind, look, data, contours, box, mask, tone, part}
        self.spent = 0

    def best(self, key, k, mine, full, corner, part, flat=False, gift=0):
        """Draws a surface in the way that is worth most, if any is."""
        pad = 3
        box = (max(corner[0] - pad, 0), min(corner[0] + full.shape[0] + pad, HEIGHT), max(corner[1] - pad, 0), min(corner[1] + full.shape[1] + pad, WIDTH))
        ys, xs = np.nonzero(mine)
        ys, xs = ys + corner[0], xs + corner[1]
        seen = color[ys, xs]
        tone = seen.mean(0) if len(ys) > 40 else np.median(seen, 0)
        looks = [('flat', tone, None, 22 + (9 if part else 0))]
        if not flat and len(ys) > 250:
            looks += [('shaded', None, one, 116 + 34 * (len(one[1]) - 2)) for one in gradient(ys, xs, seen)]
        rounds = round_one(full, corner) if len(ys) > 50 else None
        found = shapes_of(key, full, corner)
        candidates = [(data, lines, contours, len(data)) for data, lines, contours in found] if not rounds or rounds[2] < ROUND else []
        candidates += [(rounds[0], rounds[1], None, len(rounds[0]) + 24)] if rounds else []
        y0, y1, x0, x1 = box
        target, now, real = color[y0:y1, x0:x1], self.canvas[y0:y1, x0:x1], solid[y0:y1, x0:x1]
        # The sides of a thing lie on the whole of it, which is judged by all of its pixels.
        own = np.zeros_like(real)
        own[ys - y0, xs - x0] = True
        mattering = (order[y0:y1, x0:x1] <= k) | own
        was = np.where(real, ((target - now) ** 2).sum(-1), 0) + 4e3 * (~self.painted[y0:y1, x0:x1] & real)
        masks = [filled(lines, box) for _, lines, _, _ in candidates]
        winner = None
        for kind, flat_tone, blend, extra in looks:
            drawn = flat_tone if blend is None else toned(*blend, box)
            better = np.where(mattering, was - np.where(real, ((target - drawn) ** 2).sum(-1), 60000), 0) * care[y0:y1, x0:x1]
            for (data, _, contours, long), inside in zip(candidates, masks):
                gain = better[inside].sum() - self.worth * (long + extra - gift)
                if gain > 0 and (winner is None or gain > winner[0]):
                    winner = (gain, kind, drawn, blend, data, contours, inside, long + extra)
        if not winner:
            return False
        _, kind, drawn, blend, data, contours, inside, long = winner
        y0, y1, x0, x1 = box
        self.canvas[y0:y1, x0:x1][inside] = drawn if blend is None else drawn[inside]
        self.painted[y0:y1, x0:x1] |= inside
        self.spent += long
        self.layers.append({'kind': kind if contours else 'round' if kind == 'flat' else 'shaded', 'blend': blend, 'tone': tone, 'data': data, 'contours': contours, 'box': box, 'mask': inside, 'part': part})
        return True

    def more(self, key, k, mine, corner, part, depth=0):
        """What is still missing in a surface: shapes where it is lighter or darker, one level after the other."""
        if depth > 3 or mine.sum() < 60:
            return
        y0, x0 = corner
        area = (slice(y0, y0 + mine.shape[0]), slice(x0, x0 + mine.shape[1]))
        # On a large surface one would see the edge of a faint shape. The soft spots are there for that.
        for step in (46, 26, 14) if mine.sum() < 3000 else (46, 26):
            left = np.where(mine, (color[area] - self.canvas[area]).mean(-1), 0)
            smooth = ndimage.gaussian_filter(left, 0.8) / np.maximum(ndimage.gaussian_filter(mine.astype(np.float32), 0.8), 0.3)
            for sign in (-1, 1):
                mask = mine & (smooth * sign > step * 0.5)
                if step < 40:
                    mask = ndimage.binary_opening(mask) & mine
                for n, (ys, xs) in enumerate(pieces(mask, 24)):
                    if (smooth[ys, xs] ** 2).sum() * 3 < self.worth * 30:
                        continue
                    a, b = ys.min(), xs.min()
                    one = np.zeros((ys.max() - a + 1, xs.max() - b + 1), bool)
                    one[ys - a, xs - b] = True
                    self.best((key, depth, step, sign, len(ys), int(a), int(b), int(ys.sum())), k, one, one, (y0 + a, x0 + b), part, flat=len(ys) < 900)

    def soft(self, k, mine, corner):
        """Soft spots of shadow and light on a large surface, the one that helps most first."""
        y0, x0 = corner
        area = (slice(y0, y0 + mine.shape[0]), slice(x0, x0 + mine.shape[1]))
        # The spots are soft, so a coarse picture is enough to find them.
        few = 4 if mine.sum() > 30000 else 2
        rows, columns = mine.shape[0] // few * few, mine.shape[1] // few * few
        coarse = lambda values: values[:rows, :columns].reshape(rows // few, few, columns // few, few, -1).mean((1, 3))
        share = coarse(mine.astype(np.float32))[..., 0]
        inner = share > 0.5
        if inner.sum() < 20:
            return
        weight = np.maximum(share, 0.01)[..., None]
        target, now = coarse(color[area] * mine[..., None]) / weight, coarse(self.canvas[area] * mine[..., None]) / weight
        # Spots also lie on what was there before.
        around = coarse(((order[area] < k) & self.painted[area]).astype(np.float32))[..., 0] > 0.5
        gy, gx = np.mgrid[:inner.shape[0], :inner.shape[1]].astype(np.float32)
        spots, dead = [], np.zeros_like(inner)
        for _ in range(90):
            left = np.where(inner & ~dead, (target - now).mean(-1), 0)
            top = None
            for size in (3, 6, 11, 19, 32, 54):
                size /= few
                if size > 0.4 * max(inner.shape):
                    break
                smooth = ndimage.gaussian_filter(left, size)
                y, x = np.unravel_index(np.argmax(np.abs(smooth)), smooth.shape)
                worth = smooth[y, x] ** 2 * size ** 2
                if top is None or worth > top[0]:
                    top = (worth, y, x, size, np.sign(smooth[y, x]))
            if not top or top[0] * few * few * 40 < self.worth * 90:
                break
            _, y, x, size, sign = top
            near = np.exp(-((gx - x) ** 2 + (gy - y) ** 2) / (2 * (1.6 * size) ** 2)) * np.clip(left * sign, 0, None)
            total = near.sum()
            cx, cy = (near * gx).sum() / total, (near * gy).sum() / total
            sxx, syy, sxy = (near * (gx - cx) ** 2).sum() / total + 0.1, (near * (gy - cy) ** 2).sum() / total + 0.1, (near * (gx - cx) * (gy - cy)).sum() / total
            values, axes = np.linalg.eigh([[sxx, sxy], [sxy, syy]])
            tilt = (np.degrees(np.arctan2(axes[1, 1], axes[0, 1])) + 90) % 180 - 90
            winner = None
            end = LIGHT if sign > 0 else DARK
            gap, way = target - now, end - now
            gap2, way2, both = (gap ** 2).sum(-1), (way ** 2).sum(-1), (way * gap).sum(-1)
            for turned in (False, True):
                rx, ry = (np.sqrt(values[1]), np.sqrt(values[0])) if turned else (np.sqrt(sxx), np.sqrt(syy))
                angle = round(tilt) if turned else 0
                if turned and (abs(angle) < 6 or rx < 1.25 * ry):
                    continue
                cos, sin = np.cos(np.radians(angle)), np.sin(np.radians(angle))
                for wide in (1.7, 2.3, 3.0):
                    a, b = max(rx * wide, 3 / few), max(ry * wide, 3 / few)
                    p = profile(gx, gy, cx, cy, a, b, cos, sin)
                    alpha = round(float(np.clip((p * both)[inner].sum() / max((p * p * way2)[inner].sum() + 0.5 * (p * p * way2)[around].sum(), 1), 0, 0.85)), 2)
                    if alpha < 0.03:
                        continue
                    change = 2 * alpha * p * both - alpha ** 2 * p * p * way2
                    gain = (change[inner].sum() - (alpha ** 2 * p * p * way2)[around].sum()) * few * few
                    n = lambda v: str(int(round(v * few * FINE)))
                    X, Y = str(int(round(((cx + 0.5) * few + x0) * FINE))), str(int(round(((cy + 0.5) * few + y0) * FINE)))
                    data = f'cx="{X}" cy="{Y}" rx="{n(a)}" ry="{n(b)}"' + (f' transform="rotate({angle} {X} {Y})"' if turned else '') + f' opacity="{alpha:g}"'.replace('0.', '.')
                    long = len(data) + 22
                    if gain > self.worth * long and (winner is None or gain - self.worth * long > winner[0]):
                        winner = (gain - self.worth * long, data, p[..., None] * alpha * way, long, ((cx + 0.5) * few, (cy + 0.5) * few, a * few, b * few, cos, sin, alpha))
            if not winner:
                dead |= (gx - x) ** 2 + (gy - y) ** 2 < (1.2 * size) ** 2 + 1
                continue
            _, data, change, long, spot = winner
            now += change
            self.spent += long
            spots.append((sign, data, spot))
        for sign, data, (cx, cy, a, b, cos, sin, alpha) in spots:
            reach = max(a, b) + 1
            part = (slice(max(int(cy - reach), 0), int(cy + reach) + 1), slice(max(int(cx - reach), 0), int(cx + reach) + 1))
            gy, gx = np.mgrid[:mine.shape[0], :mine.shape[1]][(slice(None), *part)]
            here = self.canvas[area][part]
            here += ((LIGHT if sign > 0 else DARK) - here) * (profile(gx + 0.5, gy + 0.5, cx, cy, a, b, cos, sin) * alpha)[..., None]
            self.layers.append({'kind': 'spot', 'sign': sign, 'data': data, 'box': (y0, y0 + mine.shape[0], x0, x0 + mine.shape[1]), 'mask': mine, 'part': ''})


def profile(gx, gy, cx, cy, a, b, cos, sin):
    """How strong a soft spot is: as the gradients in the drawing have it."""
    u, v = ((gx - cx) * cos + (gy - cy) * sin) / a, (-(gx - cx) * sin + (gy - cy) * cos) / b
    r = np.sqrt(u * u + v * v)
    return np.where(r < 0.5, 1 - 1.1 * r, np.clip(0.9 * (1 - r), 0, None))


def draw(worth):
    drawing = Drawing(worth)
    for k, (size, where, part) in enumerate(regions):
        y0, y1, x0, x1 = max(where[0].min() - 4, 0), min(where[0].max() + 5, HEIGHT), max(where[1].min() - 4, 0), min(where[1].max() + 5, WIDTH)
        mine = np.zeros((y1 - y0, x1 - x0), bool)
        mine[where[0] - y0, where[1] - x0] = True
        # What the surfaces at its sides cover is not its own any more.
        top = mine & (order[y0:y1, x0:x1] == k)
        later = order[y0:y1, x0:x1] > k
        under = ndimage.binary_dilation(mine, iterations=3) & later
        full = mine | under | (ndimage.binary_fill_holes(mine | under) & (later | mine))
        area = (slice(y0, y1), slice(x0, x1))
        drew = drawing.best(k, k, mine, full, (y0, x0), part, gift=GIFT if size % 1 == 0.25 and size > 250 else 0)
        if not top.any():
            continue
        if k == floor:
            boards(drawing, k, top, (y0, x0))
        if top.sum() > 1200:
            drawing.soft(k, top, (y0, x0))
        # On the floor there are only soft shadows.
        if k != floor:
            drawing.more(k, k, top, (y0, x0), part)
    return drawing


def boards(drawing, k, mine, corner):
    """The boards of the floor, each a little lighter or darker than the others."""
    ys, xs = np.nonzero(mine)
    ys, xs = ys + corner[0], xs + corner[1]
    (ox, oy), (xx, xy), (yx, yy) = at(0, 0, 0), at(1, 0, 0), at(0, 1, 0)
    deep = ((xs - ox) * (xy - oy) - (ys - oy) * (xx - ox)) / ((yx - ox) * (xy - oy) - (yy - oy) * (xx - ox))
    number = np.floor(deep / BOARD).astype(int)
    values = (color[ys, xs] - drawing.canvas[ys, xs]).mean(-1)
    tones = {n: np.median(values[number == n]) for n in np.unique(number) if (number == n).sum() > 300}
    for n, tone in tones.items():
        extra = tone - np.mean([tones[m] for m in (n - 2, n - 1, n, n + 1, n + 2) if m in tones])
        board = np.zeros_like(mine)
        board[ys[number == n] - corner[0], xs[number == n] - corner[1]] = True
        full = ndimage.binary_closing(np.pad(board, 9), iterations=8)[9:-9, 9:-9]
        found = shapes_of(('board', int(n)), full, corner)
        alpha = min(abs(extra) / (90 if extra > 0 else 130), 0.3)
        if alpha < 0.012 or not found:
            continue
        data, lines, contours = min(found, key=lambda one: len(one[0]))
        end = np.array([255.0, 255, 255]) if extra > 0 else np.array([90.0, 44, 12])
        box = (corner[0], corner[0] + mine.shape[0], corner[1], corner[1] + mine.shape[1])
        inside = filled(lines, box)
        here = drawing.canvas[box[0]:box[1], box[2]:box[3]]
        here[inside] += (end - here[inside]) * alpha
        look = f'fill="{"#fff" if extra > 0 else "#5a2c0c"}" fill-opacity="{alpha:.2f}"'.replace('0.', '.')
        drawing.spent += len(data) + 20
        drawing.layers.append({'kind': 'board', 'look': look, 'data': data, 'contours': contours, 'box': box, 'mask': inside, 'part': ''})


# ---------- fewer elements ----------


def touches(a, b):
    y0, y1, x0, x1 = max(a['box'][0], b['box'][0]), min(a['box'][1], b['box'][1]), max(a['box'][2], b['box'][2]), min(a['box'][3], b['box'][3])
    if y0 >= y1 or x0 >= x1:
        return False
    cut = lambda one: one['wide'][y0 - one['box'][0]:y1 - one['box'][0], x0 - one['box'][2]:x1 - one['box'][2]]
    return (cut(a) & cut(b)).any()


def merged(layers, worth):
    """Shapes of nearly the same colour become one, if nothing that lies between them touches the one that moves."""
    out = []
    for one in layers:
        one = {**one, 'wide': ndimage.binary_dilation(one['mask'])}
        size, best = one['mask'].sum(), None
        if one['kind'] in ('flat', 'board', 'spot'):
            for n in range(len(out) - 1, -1, -1):
                group = out[n]
                if group['kind'] == one['kind'] and group['part'] == one['part']:
                    if one['kind'] == 'flat':
                        far = ((group['tone'] - one['tone']) ** 2).sum()
                        price = far * size * group['size'] / (size + group['size'])
                        fits = price < worth * 34 and far < 500
                    else:
                        fits, price = (group['look'] == one['look']) if one['kind'] == 'board' else group['sign'] == one['sign'], 0
                    if fits and (best is None or price < best[0]):
                        best = (price, n)
                if one['kind'] != 'spot' and any(touches(one, other) for other in group['members']) or one['kind'] == 'spot' and group['kind'] != 'spot':
                    break
        if best:
            group = out[best[1]]
            if one['kind'] == 'flat':
                group['tone'] = (group['tone'] * group['size'] + one['tone'] * size) / (group['size'] + size)
            group['size'] += size
            group['members'].append(one)
        else:
            out.append({**one, 'size': size, 'members': [one]})
    return out


def source_of(layers, worth):
    defs, body = '<linearGradient id="u" gradientUnits="userSpaceOnUse"/>', ''
    kinds = {one['sign'] for one in layers if one['kind'] == 'spot'}
    for sign, name, tone in ((-1, 'd', DARK), (1, 'l', LIGHT)):
        if sign in kinds:
            c = web(tone)
            defs += f'<radialGradient id="{name}"><stop stop-color="{c}"/><stop offset=".5" stop-color="{c}" stop-opacity=".45"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'
    ground = np.median(color[order == floor if floor >= 0 else solid], 0)
    outline = shapes_of('ground', ndimage.binary_erosion(solid, iterations=2), (0, 0))
    body += f'<path fill="{web(ground)}" d="{next((one[0] for one in outline[6:7]), outline[-1][0])}"/>' if not THING else ''

    def short(tone, size):
        """Three digits, where nobody sees the difference."""
        few = np.round(np.clip(tone, 0, 255) / 17)
        return '#' + ''.join(f'{int(v):x}' for v in few) if not THING and np.abs(few * 17 - tone).max() < 5 and ((few * 17 - tone) ** 2).sum() * size < worth * 3 else web(tone)

    for n, group in enumerate(layers):
        name = f'id="{group["part"]}{n}a" ' if group['part'] else ''
        if group['kind'] == 'spot':
            body += f'<g fill="url(#{"l" if group["sign"] > 0 else "d"})">' + ''.join(f'<ellipse {one["data"]}/>' for one in group['members']) + '</g>'
            continue
        data = data_of([contour for one in group['members'] for contour in one['contours']]) if group.get('contours') else None
        shape = f'path fill="{{}}" d="{data}"' if data else f'ellipse fill="{{}}" {group["data"]}'
        if group['kind'] == 'board':
            body += f'<path {group["look"]} d="{data}"/>'
        elif group['kind'] == 'shaded':
            ends, tones = group['blend']
            (ax, ay), (bx, by) = np.round((ends + 0.5) * FINE).astype(int)
            stops = ''.join(f'<stop{"" if not i else f' offset="{i / (len(tones) - 1):g}"'.replace('0.', '.')} stop-color="{web(tone)}"/>' for i, tone in enumerate(tones))
            defs += f'<linearGradient id="{group["part"] or "g"}{n}" href="#u" x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}">{stops}</linearGradient>'
            body += f'<{shape.format(f'url(#{group["part"] or "g"}{n})')}/>'
        else:
            body += f'<{shape.format(web(group["tone"]) if name else short(group["tone"], group["size"])).replace(" ", " " + name, 1)}/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH * FINE:g} {HEIGHT * FINE:g}"><defs>{defs}</defs>{body}</svg>'


def size_of(source):
    """How long the app makes a drawing: it writes an end tag for each element."""
    return len(source) + sum(len(tag) + 2 for tag in re.findall(r'<([\w:]+)[^>]*/>', source))


for name, (signs, worth) in DRAWINGS.items():
    began = time.time()
    low, high, best = None, None, None
    for _ in range(7):
        drawing = draw(worth)
        layers = merged(drawing.layers, worth)
        source = source_of(layers, worth)
        size = size_of(source)
        error = np.sqrt((((drawing.canvas - color) ** 2).mean(-1))[solid].mean())
        print(f'{name}: {size} signs, {len(layers)} elements, off by {error:.2f}, {time.time() - began:.0f} s', flush=True)
        if size <= signs:
            if best is None or size > best[0]:
                best = (size, source)
            high = worth
        else:
            low = worth
        if best and best[0] > signs * 0.985:
            break
        worth = np.sqrt(low * high) if low and high else worth * ((size / signs) ** 1.7 * (1.004 if size > signs else 0.996))
    if not best:
        sys.exit(f'{name} is too long: {size} signs')
    with open(os.path.join(ASSETS, f'{name}.svg'), 'w') as file:
        file.write(best[1])
