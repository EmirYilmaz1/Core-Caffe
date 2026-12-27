// The café as elements of the panel: the room, everyone in it, and the cards that show
// what someone does when the pointer is on them.

import { jarBox } from './truck.js';
import { design, lights, petName, settled, shownIn } from './design.js';
import { spoken, t } from './language.js';
import { at, BACK_TO_FRONT, BAR, HEIGHT, SEATS, WIDTH } from './plan.js';
import { doing } from './chat.js';
import { air, backdrop, EMPTY, slip } from './scenery.js';
import { shorten } from './talk.js';
import { inLight, sceneOf } from './things.js';

const doingNow = (state) => ({
  idle: t('Drinks coffee'),
  waiting: t('Waits for you'),
  done: t('Done'),
  failed: t('Something went wrong'),
})[state];

/** What the card over a figure says: a name, the job, and what they do now. */
export function card(who, view, mainName) {
  if (who === 'barista') return ['Barista', '', view.hasReceipt ? t('The receipt is ready') : view.working ? t('Makes coffee') : t('Wipes the bar')];
  if (who === 'pet') return [petName(), '', view.waiting ? t('Awake') : t('Asleep')];
  const seen = view.guests[who];
  return [who === 0 ? `${mainName} (${t('main chat')})` : seen.name || t('Helper'), shorten(seen.task, 160), doingNow(seen.state) ?? doing(seen.tool)];
}

export function summary(view) {
  const parts = [];
  if (view.waiting) parts.push(t('Waits for you'));
  if (view.working) parts.push(t('Guests at work: {n}', { n: view.working }));
  if (view.standing) parts.push(t('At the door: {n}', { n: view.standing }));
  return parts.join(' · ') || t('The café is quiet');
}

/** Everyone the pointer can find, back to front, as rectangles in the picture. */
function rectangles(view, petAt) {
  const [mill, machine] = [at(...BAR.mill, 1.5), at(...BAR.machine, 0.4)];
  const [catX, catY] = at(...petAt.places.at(-1));
  return [
    { who: 'barista', left: machine[0] - 24, right: at(...BAR.counter)[0] + 22, top: mill[1] - 6, bottom: machine[1] },
    ...BACK_TO_FRONT.filter((i) => view.guests[i]).map((i) => {
      const [x, y] = at(SEATS[i].x, SEATS[i].y, SEATS[i].hips);
      return { who: i, left: x - 21, right: x + 21, top: y - 52, bottom: y + 22 };
    }),
    { who: 'pet', left: catX - 26, right: catX + 26, top: catY - 32, bottom: catY + 10 },
  ];
}

/** Who reacts to a click at x, y of the picture: the barista, the pet, whoever the user talks to (0) or nobody. Cells of the app differ, so near is enough. */
export function whoIsAt([x, y], view, petAt, hasRecord = false, hasJar = false) {
  const off = ({ left, right, top, bottom }) => Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0));
  const [recordX, recordY] = at(2.47, -7.34, 0.86);
  const record = hasRecord ? [{ who: 'record', left: recordX - 18, right: recordX + 18, top: recordY - 20, bottom: recordY + 6 }] : [];
  const jar = hasJar ? [{ who: 'jar', left: jarBox[0] + 6, top: jarBox[1] + 4, right: jarBox[2] - 6, bottom: jarBox[3] - 4 }] : [];
  const [nearest] = [...rectangles(view, petAt), ...record, ...jar].map((there) => ({ who: there.who, far: off(there) })).sort((a, b) => a.far - b.far || (a.who === 'pet' ? -1 : 1));
  return nearest.far < 28 && (typeof nearest.who === 'string' || nearest.who === 0) ? nearest.who : null;
}

/**
 * Cuts the rectangles into columns next to each other, each with pieces from
 * top to bottom, because only elements that do not overlap all get the pointer.
 */
function columnsOf(all) {
  const edges = [...new Set(all.flatMap(({ left, right }) => [left, right]))].sort((a, b) => a - b);
  return edges.slice(0, -1).map((left, i) => {
    const right = edges[i + 1];
    const here = all.filter((r) => r.left <= left && r.right >= right);
    const heights = [...new Set(here.flatMap(({ top, bottom }) => [top, bottom]))].sort((a, b) => a - b);
    const pieces = [];
    for (const [k, top] of heights.slice(0, -1).entries()) {
      const bottom = heights[k + 1];
      const nearest = here.findLast((r) => r.top <= top && r.bottom >= bottom);
      if (!nearest) continue;
      if (pieces.at(-1)?.of === nearest && pieces.at(-1).bottom === top) pieces.at(-1).bottom = bottom;
      else pieces.push({ of: nearest, top, bottom });
    }
    return { left, right, pieces };
  });
}

/** Drawings by what they show. The app keeps a drawing moving while its text stays the same. */
const drawings = new Map();
const drawing = (key, draw) => {
  if (drawings.size > 80) drawings.clear();
  if (!drawings.has(key)) drawings.set(key, draw());
  return drawings.get(key);
};

/**
 * The room, the figures on top of it, and over them the cards that show under the pointer.
 * @param room the drawings of the empty room, from back to front
 */
export function picture({ Box, Svg, Text }, { room, things, scene, view, mainName, now, columns }) {
  const words = (value, props = {}) => Text({ ...props, children: [value] });
  const over = (props, ...children) => Box({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, ...props, children });
  const layer = (key, svg) => over({ key }, Svg({ source: settled(svg), alt: ' ' }));
  const petAt = scene.petAt(now, view.waiting > 0);
  const { theme } = things;
  /** One layer for each version of the café. */
  const each = (name, draw) => lights().map((light) => layer(`${name}-${light}`, drawing(`${name}-${sceneOf(theme, light, now).key}-${design().mode}`, () => shownIn(draw(light, sceneOf(theme, light, now)), light))));
  const sky = (depth) => lights().flatMap((light) => sceneOf(theme, light, now)[depth]().map(({ name, svg }) => layer(`${depth}-${light}-${name}`, shownIn(svg, light))));

  // The app takes whole percentages only. Rounding the edges, not the sizes, keeps every zone on its figure.
  const share = (from, to, whole) => Math.round((100 * to) / whole) - Math.round((100 * from) / whole);
  const cell = columns / WIDTH;
  const note = (piece, left) => {
    const { who, left: from, right: to, bottom } = piece.of;
    const [name, task, now] = card(who, view, mainName);
    const width = Math.max(18, Math.min(36, Math.floor(columns * 0.45)));
    // Below the figure, and within the picture on either side
    const start = Math.max(0, Math.min(WIDTH - width / cell, (from + to) / 2 - width / cell / 2));
    return Box({
      position: 'absolute', top: Math.ceil(((bottom - piece.top) * cell) / 2), left: Math.round((start - left) * cell), width,
      display: 'none', hover: { display: 'flex' }, flexDirection: 'column', paddingX: 1, borderStyle: 'round', borderColor: '#b9694c', backgroundColor: '#33251d',
      children: [words(name, { bold: true, color: '#ffe9c9' }), ...(task ? [words(task, { color: '#f6ead3', wrap: 'wrap' })] : []), words(now, { color: '#e8b98f', wrap: 'wrap' })],
    });
  };
  const strips = columnsOf(rectangles(view, petAt));
  const zones = strips.flatMap(({ left, right, pieces }) => {
    const width = share(left, right, WIDTH);
    if (!width) return [];
    let y = 0;
    const rows = pieces.flatMap((piece) => {
      const [gap, height] = [share(y, piece.top, HEIGHT), share(piece.top, piece.bottom, HEIGHT)];
      y = piece.bottom;
      const zone = Box({ key: `zone-${piece.of.who}-${Math.round(left)}-${Math.round(piece.top)}`, height: `${height}%`, flexShrink: 0, children: [note(piece, left)] });
      return [...(gap ? [Box({ height: `${gap}%`, flexShrink: 0 })] : []), ...(height ? [zone] : [])];
    });
    return [Box({ width: `${width}%`, flexShrink: 0, height: '100%', flexDirection: 'column', children: rows })];
  });

  return Box({
    width: columns, position: 'relative', flexDirection: 'column', flexShrink: 0,
    children: [
      Svg({ source: EMPTY, alt: summary(view) }),
      // Behind the walls, so that it shows only in the open door
      ...sky('far'),
      ...each('back', (light, look) => inLight(things.back, look)),
      ...sky('near'),
      ...lights().map((light) => layer(`street-${light}`, shownIn(scene.door(light, sceneOf(theme, light, now), now), light))),
      ...room.map((svg, i) => layer(`room-${i}`, svg)),
      ...each('light', backdrop),
      layer('front', things.front),
      ...scene.barista.map((svg, i) => layer(`barista-${i}`, svg)),
      ...scene.people.map(({ key, svg }) => layer(key, svg)),
      layer('pet', drawing(`pet-${petAt.key}-${design().pet}-${design().fur}`, petAt.draw)),
      ...each('air', air),
      // Over everything else, so that the dark of the evening does not dim them
      ...(view.hasReceipt ? [layer('slip', drawing(`slip-${spoken()}`, slip))] : []),
      ...scene.signs.map(({ key, svg }) => layer(key, svg)),
      over({ key: 'zones', flexDirection: 'row' }, Box({ width: `${share(0, strips[0].left, WIDTH)}%`, flexShrink: 0 }), ...zones),
    ],
  });
}
