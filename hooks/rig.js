// People, drawn from a skeleton. A pose says where the hips, hands, feet and head are
// in the room. From that come elbows, knees and the outlines the viewer sees.

import { aim, at, near, SCALE } from './plan.js';
import { line, nudge, rough, shape, shift, turn, UNIT } from './ink.js';

/** Towards the viewer, and the part of an upright length that the viewer sees. */
const EYE = [0.5717, -0.5717, 0.5885];
const UP = 0.811;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a) => Math.hypot(...a);
const unit = (a) => { const n = size(a) || 1; return a.map((v) => v / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (a, b, t = 0.5) => a.map((v, k) => v + (b[k] - v) * t);
const px = (metres) => +(metres * SCALE).toFixed(2);

/** Three axes (forward, left, up) after turning by yaw, then nodding, then tilting. */
export function axes(yaw, pitch = 0, roll = 0) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const forward = [cy * cp, sy * cp, -sp];
  const left = [-sy, cy, 0];
  const up = cross(forward, left);
  return { forward, left: add(left.map((v) => v * cr), up, sr), up: add(up.map((v) => v * cr), left, -sr) };
}
export const from = (origin, { forward, left, up }, f, l, u) => add(add(add(origin, forward, f), left, l), up, u);

/** Mixes two colours. */
export const blend = (a, b, t) => {
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [p, q] = [parse(a), parse(b)];
  return `#${p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const lit = (colour) => blend(colour, '#fff3dc', 0.16);
const shaded = (colour) => blend(colour, '#5a2a1c', 0.3);

/** A round surface under the lamps: bright at the upper right, warm and dark below. */
const ball = (id, colour) =>
  `<radialGradient id="${id}" cx=".58" cy=".3" r=".78"><stop stop-color="${blend(colour, '#fff3dc', 0.26)}"/><stop offset=".45" stop-color="${blend(colour, '#fff3dc', 0.06)}"/><stop offset=".75" stop-color="${blend(colour, '#5a2a1c', 0.12)}"/><stop offset="1" stop-color="${blend(colour, '#5a2a1c', 0.36)}"/></radialGradient>`;

/** The same light and dark, for whatever lies under it in one plain colour: `url(#ball)`. */
export const BALL = '<radialGradient id="ball" cx=".58" cy=".3" r=".78"><stop stop-color="#fff3dc" stop-opacity=".26"/><stop offset=".45" stop-color="#fff3dc" stop-opacity=".06"/><stop offset=".6" stop-color="#5a2a1c" stop-opacity="0"/><stop offset="1" stop-color="#5a2a1c" stop-opacity=".36"/></radialGradient>';

/** The shadow on the floor, `url(#g)`. */
export const GROUND = '<radialGradient id="g"><stop stop-color="#3b2113" stop-opacity=".42"/><stop offset=".55" stop-color="#3b2113" stop-opacity=".24"/><stop offset="1" stop-color="#3b2113" stop-opacity="0"/></radialGradient>';

/** The gradients a look needs, for the `<defs>` of its drawing. */
export const paint = (look) =>
  [['s', look.skin], ['h', look.hair], ['t', look.shirt], look.cap && ['c', look.cap], look.apron && ['a', look.apron], look.phones && ['p', look.phones]]
    .filter(Boolean).map(([id, colour]) => ball(id, colour)).join('')
  + `<clipPath id="f"><circle r="${headSize(UNIT)}"/></clipPath>${GROUND}`;

const TROUSERS = '#4a3b40';
const SHOES = '#211a18';
const THIGH = 0.23;
const SHIN = 0.23;
const UPPER = 0.215;
const FORE = 0.225;

/** Where a knee or an elbow is, between two ends, bending towards `pole`. */
function joint(a, b, first, second, pole) {
  const way = add(b, a, -1);
  const long = Math.min(size(way), (first + second) * 0.999);
  const along = unit(way);
  const t = (first * first - second * second + long * long) / (2 * long);
  const out = unit(add(pole, along, -dot(pole, along)));
  return add(add(a, along, t), out, Math.sqrt(Math.max(first * first - t * t, 0)));
}

const flat = (points) => points.flatMap((p) => at(...p));
/** The style of a line, or of an area with an edge. */
const stroke = (colour, width, more = '') => `fill:none;stroke:${colour};stroke-width:${width}px;stroke-linecap:round;stroke-linejoin:round${more}`;
const area = (fill, edge = fill, width = 1) => `fill:${fill};stroke:${edge};stroke-width:${width}px;stroke-linejoin:round`;
const limb = (key, points, width, colour, { edge = 0, isLean, ...rest }) => ({
  key, v: flat(points), put: line,
  path: isLean ? [
    stroke(blend(colour, '#2a1512', 0.36), px(width) + edge),
    stroke(blend(colour, '#fff3dc', 0.04), px(width) - 0.9, ';transform:translate(.3px,-.4px)'),
  ] : [
    stroke(shaded(colour), px(width) + edge),
    stroke(colour, px(width) - 0.5, ';transform:translate(.3px,-.4px)'),
    stroke(lit(colour), px(width * 0.5), ';transform:translate(.9px,-.9px);opacity:.5'),
  ],
  ...rest,
});

/** The torso as seen: a cone with round ends that stands on the hips. */
function torso(isBarista) {
  const [low, high, wide, narrow] = [-px(0.09 * UP), -px(0.33 * UP), px(0.2), px(0.148)];
  const lean = Math.asin((wide - narrow) / (low - high));
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const n = (v) => +v.toFixed(2);
  const body = `M${n(-wide * c)} ${n(low - wide * s)}A${wide} ${n(wide * 0.92)} 0 0 0 ${n(wide * c)} ${n(low - wide * s)}L${n(narrow * c)} ${n(high - narrow * s)}A${narrow} ${narrow} 0 0 0 ${n(-narrow * c)} ${n(high - narrow * s)}Z`;
  return `<path d="${body}" fill="url(#t)"/>${isBarista ? '' : `<ellipse cx="0" cy="${n(high - narrow + 1.6)}" rx="4.6" ry="2.2" fill="#5a2a1c" opacity=".15"/>`}`;
}

/** A band around the torso, from `turnFrom` to `turnTo` around the body, as far as the viewer sees it. */
function band(base, frame, yaw, half, [lowZ, lowR], [highZ, highR], corners = 7) {
  // The viewer stands at -45 degrees.
  const middle = Math.atan2(Math.sin(-Math.PI / 4 - yaw), Math.cos(-Math.PI / 4 - yaw));
  const [start, end] = [Math.max(-half, middle - Math.PI / 2), Math.min(half, middle + Math.PI / 2)];
  if (end - start < 0.12) return null;
  const ring = (z, r, back) => Array.from({ length: corners }, (_, i) => {
    const a = start + ((end - start) * (back ? corners - 1 - i : i)) / (corners - 1);
    return from(base, frame, r * Math.cos(a), r * Math.sin(a), z);
  });
  return [...ring(lowZ, lowR), ...ring(highZ, highR, true)];
}

// The head, in metres from its middle: forward, left and up.
const HEAD = 0.27;
/** How large it is, for moving numbers. */
export const headSize = (unit) => px(HEAD * unit);
const HAIR = 0.288;
const FRINGE = [[0.16, 0.13, 0.17], [0.19, -0.03, 0.185], [0.15, -0.165, 0.145]];
const TILT = unit([0.743, 0, -0.669]);

/** The skin of the face: a cap of the head, as far as the viewer sees it. */
function face(frame, corners = 7) {
  const axis = unit(add(add([0, 0, 0], frame.forward, TILT[0]), frame.up, TILT[2]));
  const right = unit([1, 1, 0]);
  const top = cross(EYE, right);
  const see = (p) => [dot(p, right), dot(p, top), dot(p, unit(EYE))];
  const [r, u, d] = see(axis);
  if (d < -0.985) return null;
  const COS = 0.1, SIN = Math.sqrt(1 - COS * COS);
  const e1 = unit(cross(unit(EYE), axis)); // lies in the picture
  const e2 = cross(axis, e1); // towards or away from the viewer
  const tilt = see(e2)[2];
  // The edge of the cap is in sight where COS * d + SIN * tilt * sin(a) > 0.
  const reach = Math.max(-0.995, Math.min(0.995, (-COS * d) / (SIN * tilt || 1e-6)));
  const start = tilt > 0 ? Math.asin(reach) : Math.PI - Math.asin(reach);
  const long = tilt > 0 ? Math.PI - 2 * Math.asin(reach) : Math.PI + 2 * Math.asin(reach);
  const edge = Array.from({ length: corners }, (_, i) => {
    const a = start + (long * i) / (corners - 1);
    return add(add(axis.map((v) => v * COS), e1, SIN * Math.cos(a)), e2, SIN * Math.sin(a));
  }).map(see);
  // Then back around the head, on the side the face is on. A clip trims it to the outline.
  const angle = ([x, y]) => Math.atan2(y, x);
  const towards = Math.atan2(u, r);
  const turnTo = (a, b) => { const w = b - a; return Math.atan2(Math.sin(w), Math.cos(w)); };
  const [a0, a1] = [angle(edge.at(-1)), angle(edge[0])];
  const sweep = turnTo(a0, towards) + turnTo(towards, a1);
  const rim = Array.from({ length: corners - 2 }, (_, i) => a0 + (sweep * i) / (corners - 3)).map((a) => [1.2 * Math.cos(a), 1.2 * Math.sin(a)]);
  return [...edge, ...rim].flatMap(([x, y]) => [x * HEAD * SCALE, -y * HEAD * SCALE]);
}

const dome = `rx="${px(0.292)}" ry="${px(0.222)}"`;

function head(look, frame, blinkAt, corners, isStill) {
  const spot = (f, l, u) => add(add(frame.forward.map((v) => v * f), frame.left, l), frame.up, u);
  // What is on the viewer's side of the head lies over it, in the order of `layer`.
  const part = (key, place, art, layer, min = -1) => {
    const depth = dot(place, EYE);
    return depth > min ? { key, near: depth > 0 ? layer : layer - 20, v: aim(place), put: nudge, art } : null;
  };
  // The eyes, the mouth and the cheeks stay within the face. On its side they are narrower, if the head does not turn.
  const onFace = (key, place, wide, art, layer, min) => {
    const slim = isStill ? Math.max(0.25, Math.min(1, 4.4 * dot(place, EYE) + 0.15)) : 1;
    const it = part(key, place, slim < 1 ? `<g transform="scale(${slim.toFixed(2)} 1)">${art}</g>` : art, layer, min);
    return it && { ...it, v: it.v.map((v) => v * Math.min(1, (14.3 - wide * slim) / size(it.v))) };
  };
  const skin = face(frame, corners);
  const items = [
    { key: 'hair', near: 0, v: aim(spot(-0.05, 0, 0.045)), put: shift, art: `<circle r="${px(HAIR)}" fill="url(#h)"/>` },
    skin && { key: 'skin', near: 1, v: skin, put: rough, path: ['fill:url(#s);clip-path:url(#f)'] },
    ...FRINGE.map((place, i) => part(`fringe${i}`, spot(...place), `<ellipse rx="${px(0.108)}" ry="${px(0.084)}" fill="url(#h)"/>`, 5 + i * 0.1)),
    ...[1, -1].flatMap((side) => [
      onFace(`eye${side}`, spot(0.252, 0.095 * side, -0.02), 1.75,
        `<ellipse rx="1.75" ry="2.3" fill="#1d1413"><animate attributeName="ry" values="2.3;2.3;.3;2.3;2.3;.3;2.3;2.3" keyTimes="0;.36;.372;.385;.83;.842;.856;1" dur="${blinkAt}s" repeatCount="indefinite"/></ellipse><circle cx=".6" cy="-.8" r=".6" fill="#fff"/>`, 4, 0.02),
      onFace(`cheek${side}`, spot(0.222, 0.158 * side, -0.095), 1.9, '<ellipse rx="1.9" ry="1.4" fill="#e0705f" opacity=".5"/>', 2, 0.09),
    ]),
    onFace('mouth', spot(0.262, 0, -0.105), 1.5, '<path d="M-1.3-.3Q0 1.2 1.3-.3" fill="none" stroke="#7c3a2c" stroke-width=".9" stroke-linecap="round"/>', 3, 0.02),
  ];
  if (look.cap) {
    items.push(part('dome', spot(-0.01, 0, 0.15), `<ellipse ${dome} fill="url(#c)"/><ellipse cx="1" cy="${-px(0.2)}" rx="1.7" ry="1" fill="#5a2a1c" opacity=".3"/>`, 7));
    items.push(part('brim', spot(0.21, 0, 0.115), `<ellipse rx="${px(0.178)}" ry="${px(0.105)}" fill="url(#c)"/>`, 6));
  }
  if (look.band) {
    items.push(part('bun', spot(-0.14, 0, 0.34), `<circle r="${px(0.135)}" fill="url(#h)"/><path d="M${-px(0.08)} ${px(0.1)}Q0 ${px(0.15)} ${px(0.08)} ${px(0.1)}" fill="none" stroke="${look.band}" stroke-width="1.8" stroke-linecap="round"/>`, 8));
  }
  if (look.bow) {
    // Hair down to the shoulders, and a bow on one side.
    items.push(part('locks', spot(-0.13, 0, -0.12), `<ellipse rx="${px(0.27)}" ry="${px(0.235)}" fill="url(#h)"/>`, dot(frame.forward, EYE) < -0.35 ? 1.5 : -1));
    for (const side of [1, -1]) items.push(part(`lock${side}`, spot(0.03, 0.25 * side, -0.12), `<ellipse rx="${px(0.082)}" ry="${px(0.19)}" fill="url(#h)"/>`, 3.5));
    const loop = `M0 0C${px(0.04)}-${px(0.12)} ${px(0.17)}-${px(0.11)} ${px(0.15)} 0S${px(0.04)} ${px(0.1)} 0 0Z`;
    items.push(part('bow', spot(0.02, 0.17, 0.25), `<g fill="${look.bow}" stroke="${shaded(look.bow)}" stroke-width=".5"><path d="${loop}"/><path d="${loop}" transform="scale(-1 1)"/><circle r="1.5"/></g>`, 8));
  }
  if (look.phones) {
    const arc = Array.from({ length: 9 }, (_, i) => (i * Math.PI) / 8).map((a) => spot(-0.02, 0.305 * Math.cos(a), 0.02 + 0.31 * Math.sin(a)));
    items.push({ key: 'arc', near: 9, v: arc.flatMap(aim), put: line, path: [stroke(shaded(look.phones), 3), stroke(look.phones, 2)] });
    for (const side of [1, -1]) items.push(part(`cup${side}`, spot(-0.01, 0.295 * side, -0.01), `<ellipse rx="${px(0.075)}" ry="${px(0.095)}" fill="url(#p)"/>`, 10));
  }
  return items.filter(Boolean);
}

const FACE = /^(skin|fringe|eye|cheek|mouth|brim|bow)/;
/** The head as it is in one direction, with a face that goes aside while it looks in another one. */
function turned(look, frame, usual, blinkAt) {
  const items = head(look, usual, blinkAt, undefined, true);
  const [x, y] = [0, 1].map((k) => aim(frame.forward.map((v) => v * 0.25))[k] - aim(usual.forward.map((v) => v * 0.25))[k]);
  const own = items.filter(({ key }) => FACE.test(key));
  return [...items.filter(({ key }) => !FACE.test(key)), { key: 'face', near: 1, v: [x, y], put: nudge, items: own }];
}
/** How the hands go up and down on the keys, by side: places, and the seconds they take. */
const TAPS = { 1: [[[0, 0], [0, -1.6], [0, 0], [0.8, -0.4], [0.6, -1.9], [0, 0], [0, 0]], 1.3], [-1]: [[[0, 0], [0, 0], [-0.4, -1.8], [0, 0], [0.5, -1.5], [0, 0]], 1.1] };

/** An open or closed laptop: its middle, the axes along its width and depth, and how far it is open. */
function laptop({ c, w, d, open }, layer, over) {
  const [W, D] = [0.165, 0.115];
  const [wide, deep] = [unit(w), unit(d)];
  const up = cross(deep, wide);
  const hinge = add(add(c, deep, D), up, 0.008);
  const lid = add(deep.map((v) => -v * Math.cos(open)), up, Math.sin(open));
  const quad = (o, a, b, x, y0, y1) => flat([[-x, y0], [x, y0], [x, y1], [-x, y1]].map(([k, l]) => add(add(o, a, k), b, l)));
  const isShut = open < 0.35;
  const showsBack = isShut || dot(cross(wide, lid), EYE) > 0;
  const showsTop = dot(up, EYE) > 0.05;
  const metal = '#d9d2c7';
  const slab = (key, near, v, colour) => ({ key, near, v, put: shape, over, path: [area(colour, blend(colour, '#5a3a2a', 0.25), 0.9)] });
  // Whoever types faces the viewer, so the back of an open lid covers the hands.
  const top = isShut ? layer + (showsTop ? 0.2 : -0.2) : showsBack ? LAYER.lid : layer + 0.2;
  if (open < 0.01) return [slab('lid', layer, quad(c, wide, deep, W, -D, D), metal)];
  const items = [slab('base', layer, quad(c, wide, deep, W, -D, D), metal), slab('lid', top, quad(hinge, wide, lid, W, 0, D * 2), showsBack ? metal : '#3a3532')];
  if (showsTop && !isShut) items.push({ key: 'keys', near: layer + 0.1, v: quad(add(c, up, 0.004), wide, deep, W * 0.86, -D * 0.2, D * 0.8), put: shape, over, path: [area('#4f4843', '#4f4843', 0.2)] });
  if (showsBack && (showsTop || !isShut)) items.push({ key: 'logo', near: top + 0.1, v: at(...add(hinge, lid, D)), put: shift, over, art: '<circle r="1.5" fill="#fffaf0"/>' });
  if (!showsBack) items.push({ key: 'screen', near: top + 0.1, v: quad(hinge, wide, lid, W * 0.88, D * 0.2, D * 1.85), put: shape, over, path: [area('#ffe9c4', '#ffe9c4', 0.2)] });
  return items;
}

/** An open book that someone holds up to read: the middle of its spine, and where they face. */
function book({ c, yaw }, over) {
  const { forward, left } = axes(yaw);
  const [W, H] = [0.2, 0.135];
  // Upright, so that the viewer sees the cover.
  const up = unit([forward[0] * -0.12, forward[1] * -0.12, 1]);
  const half = (side, long, high, back) => {
    const wide = add(left.map((v) => v * side * 0.94), forward, -0.34);
    const spine = add(c, forward, back);
    return flat([[0, -high], [long, -high], [long, high], [0, high]].map(([k, l]) => add(add(spine, wide, k), up, l)));
  };
  const leaf = (key, near, v, colour) => ({ key, near, v, put: shape, over, path: [area(colour, blend(colour, '#5a3a2a', 0.2), 0.9)] });
  return [1, -1].flatMap((side) => [
    leaf(`page${side}`, LAYER.lid, half(side, W * 0.95, H * 1.04, -0.02), '#fff6e2'),
    leaf(`cover${side}`, LAYER.lid + 0.1, half(side, W, H * 0.95, 0), side > 0 ? '#c4694a' : '#b45c40'),
  ]);
}

/** What covers what, from far to near. */
const LAYER = { legs: -6, back: -4, body: 0, lap: 1, laptop: 2, front: 3, lid: 4, head: 5, face: 6 };

export const CUP = '<path d="M-3-3.6L-2.3 1.8Q0 3.2 2.3 1.8L3-3.6Z" fill="#fdf6ea" stroke="#b9a48e" stroke-width=".5"/><path d="M3-2.6Q5.4-2.2 4.6-.4Q4 .5 2.6.4" fill="none" stroke="#f4eadb" stroke-width="1.1"/><ellipse cy="-3.6" rx="3" ry="1.5" fill="#fffaf2" stroke="#b9a48e" stroke-width=".4"/><ellipse cy="-3.4" rx="2.3" ry="1" fill="#6b3a20"/>';

const puff = (i) => `<ellipse rx="2.2" ry="3.4" fill="#fff" opacity="0"><animateTransform attributeName="transform" type="translate" values="0 -5;2 -13;-1 -21;1 -30" dur="3.3s" begin="-${i * 1.1}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.38;.24;0" dur="3.3s" begin="-${i * 1.1}s" repeatCount="indefinite"/></ellipse>`;
/** A full cup that stands somewhere and steams. */
export const HOT_CUP = `<ellipse cx="-1" cy="2.4" rx="4.6" ry="2" fill="#3b2113" opacity=".22"/>${[0, 1, 2].map((i) => puff(i)).join('')}${CUP}`;
/** The same with less steam, for hooks/lean.js. */
export const WARM_CUP = HOT_CUP.replace(puff(0), '');

/**
 * The items of someone in a pose.
 *
 * pose: `x y z` the hips, `yaw` where the body faces, `lean` and `side` how far it
 * bends, `twist` the shoulders against the hips, `lift` the shoulders when breathing
 * in, `look` the head (yaw, pitch, roll against the body), `left` and `right` the hands
 * (forward, left, up from the floor, in front of the body), `feet` two of (x, y, z,
 * pitch, yaw), and what is carried: `laptop`, `cup`, `book`. `reach` 1 lays the arms over a table.
 *
 * `isLean` is for hooks/lean.js: nothing shines that is thinner than a finger, and a hand is the end of its arm, which `taps` if someone types. With
 * a `face`, a (yaw, pitch, roll) as in `look`, that one is drawn and goes aside when the head turns.
 */
export function person(look, pose, { isSeated = false, blink = 5, face = null, isLean = false, taps = false } = {}) {
  const corners = isLean ? 5 : undefined;
  const hips = [pose.x, pose.y, pose.z];
  const flatFrame = axes(pose.yaw);
  const trunk = axes(pose.yaw, pose.lean, pose.side);
  const chest = axes(pose.yaw + pose.twist, pose.lean, pose.side);
  const neck = from(hips, trunk, 0, 0, 0.47 + pose.lift * 0.5);
  const headFrame = axes(pose.yaw + pose.look[0], pose.look[1], pose.look[2]);
  const middle = from(add(neck, headFrame.up, 0.23), headFrame, 0.015, 0, 0);
  const over = pose.over > 0.5;
  /** Above 0 if the viewer sees more of the left side than of the right one. */
  const facing = Math.max(-1, Math.min(1, near(flatFrame.left) * 8));
  const ground = [pose.x, pose.y, 0];
  const items = [];

  // How the leaning body looks from here: the way from the hips to the neck.
  const [hx, hy] = at(...hips), [nx, ny] = at(...neck);
  const slant = (Math.atan2(nx - hx, hy - ny) * 180) / Math.PI;
  items.push({ key: 'body', near: LAYER.body, v: [hx, hy, slant], put: turn, art: torso(Boolean(look.apron)) });
  if (look.apron) {
    const front = band(hips, trunk, pose.yaw, 1.45, [-0.06, 0.2], [0.24, 0.19], corners);
    if (front) items.push({ key: 'apron', near: LAYER.body + 0.1, v: flat(front), put: shape, path: [area('url(#a)')] });
    const bib = band(hips, trunk, pose.yaw, 0.7, [0.2, 0.195], [0.4, 0.155], corners && corners - 2);
    if (bib) items.push({ key: 'bib', near: LAYER.body + 0.2, v: flat(bib), put: shape, path: [area('url(#a)')] });
  }

  const legs = [[1, pose.feet[0]], [-1, pose.feet[1]]].map(([side, [x, y, z, pitch, yaw]]) => {
    const foot = axes(yaw, pitch);
    const ankle = add([x, y, z + 0.075], foot.forward, -0.035);
    const hip = from(hips, flatFrame, 0.01, 0.088 * side, -0.02);
    const knee = joint(hip, ankle, THIGH, SHIN, add(flatFrame.forward, [0, 0, isSeated ? 0.35 : 0.02]));
    // The leg on the viewer's side covers the other one, wherever they swing.
    const layer = isSeated ? LAYER.lap : LAYER.legs + facing * side;
    return [
      limb(`leg${side}`, [hip, knee, ankle], 0.145, TROUSERS, { near: layer + 0.2, isLean }),
      { key: `shoe${side}`, near: layer + 0.1, v: flat([from([x, y, z + 0.055], foot, -0.055, 0, 0), from([x, y, z + 0.05], foot, 0.085, 0, 0)]), put: line,
        path: [stroke(SHOES, px(0.125)), ...(isLean ? [] : [stroke('#5d504b', 1.5, ';transform:translate(.8px,-1.6px);opacity:.8')])] },
    ];
  });
  items.push(...legs.flat());

  for (const [side, hand] of [[1, pose.left], [-1, pose.right]]) {
    const shoulder = from(hips, chest, 0.005, 0.175 * side, 0.375 + pose.lift);
    const goal = from(ground, flatFrame, ...hand);
    const way = add(goal, shoulder, -1);
    const tip = add(shoulder, way, Math.min(1, ((UPPER + FORE) * 0.995) / size(way)));
    const elbow = joint(shoulder, tip, UPPER, FORE, add(add([0, 0, -1], flatFrame.left, 0.55 * side), flatFrame.forward, -0.35));
    const wrist = mid(elbow, tip, 0.9);
    // An arm covers the body on the viewer's side, or when it reaches out towards the
    // viewer. A raised one can also be in front of the face.
    const isNear = facing * side * 0.2 + near(flatFrame.forward) * Math.max(0, hand[0] - 0.2) > -0.02;
    const isRaised = hand[2] > pose.z + 0.42 && near(flatFrame.forward) * hand[0] + facing * side * 0.05 > 0.02;
    const layer = isRaised ? LAYER.face : isNear ? LAYER.front : LAYER.back;
    // The upper part of a raised arm lies under the head, or the arm would grow out of the chin.
    const start = isRaised ? elbow : shoulder;
    if (isRaised) items.push(limb(`upper${side}`, [shoulder, elbow], 0.118, look.shirt, { near: LAYER.front, edge: 0.7, over, isLean }));
    if (isLean) {
      const arm = limb(`arm${side}`, [start, elbow, tip], 0.118, look.shirt, { near: layer, edge: 0.7, over, isLean });
      items.push({ ...arm, path: [...arm.path, stroke(blend(look.skin, '#fff3dc', 0.1), px(0.124), ';stroke-dasharray:0 2;stroke-dashoffset:-.98')], more: 'pathLength="1" ', sways: taps ? TAPS[side] : null });
    } else {
      items.push(limb(`arm${side}`, [start, elbow, wrist], 0.118, look.shirt, { near: layer, edge: 0.7, over }));
      items.push({ key: `hand${side}`, near: layer + 0.1, v: at(...tip), put: shift, over, art: `<circle r="${px(0.062)}" fill="url(#s)"/>` });
    }
    if (pose.cup && pose.cup === side) items.push({ key: 'cup', near: layer + 0.2, v: at(...add(tip, [0, 0, 0.045])), put: shift, over, art: CUP });
  }

  items.push({ key: 'head', near: LAYER.head, v: at(...middle), put: shift, over, items: face ? turned(look, headFrame, axes(pose.yaw + face[0], face[1], face[2]), blink) : head(look, headFrame, blink, corners) });
  if (pose.laptop) {
    // Under the arm it is between that arm and the body, in the lap under both hands.
    const layer = pose.laptop.lies > 0.5 ? LAYER.laptop : facing < 0 ? LAYER.laptop : LAYER.back + 0.5;
    items.push(...laptop(pose.laptop, layer, over));
  }
  if (pose.book) items.push(...book(pose.book, over));
  return items;
}

/** The soft shadow someone throws on the floor. */
export const shadow = (x, y, height = 0) => ({ key: 'shadow', near: -99, v: at(x, y, height), put: shift, art: `<ellipse cx="-2" cy="1" rx="${px(0.31)}" ry="${px(0.19)}" fill="url(#g)"/>` });
