// The café around the people: sky and light, the door, and the signs over
// the heads. Everything that moves here goes on by itself.

import { direction, t, widthOf } from './language.js';
import { at as spot, BAR, CANDLES, DOOR, doorway, FLOOR_LAMP, GLOBES, HEIGHT, POOLS, ROOM, WIDTH, WINDOW } from './plan.js';
import { still } from './ink.js';
import { ease, stand } from './moves.js';
import { lookOf } from './people.js';
import { blend, paint, person } from './rig.js';

const at = (...point) => spot(...point).map((v) => +v.toFixed(1));

const EASE = '0.45 0 0.55 1';
export const wrap = (content) =>
  // Drawn large, so the app scales it down to the width of the panel.
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH * 4}" height="${HEIGHT * 4}">${content}</svg>`;

/** Takes up the space of the room, and draws nothing. */
export const EMPTY = wrap('');

let brief = false;
/** Everything that `draw` draws is short, for the café that is one single drawing (hooks/whole.js): what is alike moves together. */
export const briefly = (draw) => { brief = true; try { return draw(); } finally { brief = false; } };
export const isBrief = () => brief;

/** Many round dots as one path. */
export const dots = (points, size, more = '') => `<path d="${points.map(([x, y]) => `M${Math.round(x)} ${Math.round(y)}h.01`).join('')}" fill="none" stroke-linecap="round" stroke-width="${size}"${more}/>`;
/**
 * Something that falls for ever, as `count` of `draw(i, x, y)` in a tile of the picture that comes in again
 * at the top when it leaves at the bottom. While it does it goes `aside`, and sways by `sway` pixels.
 */
export function tile(id, count, draw, { box: [left, top, right, bottom], seconds, aside = 0, sway = 0, delay = 0, more = '' }) {
  const [wide, high] = [right - left, bottom - top];
  const all = Array.from({ length: count }, (_, i) => draw(i, Math.round(left + ((i * 0.618 + delay * 0.13) % 1) * wide), Math.round(top + (((i + 0.5) / count) * high)))).join('');
  const steps = [0, 1, 2, 3, 4].map((k) => `${Math.round((aside * k) / 4 + (k % 2 ? (k === 1 ? sway : -sway) : 0))} ${Math.round((high * k) / 4)}`);
  return `<g${more}><animateTransform attributeName="transform" type="translate" values="${steps.join(';')}" dur="${seconds}s" begin="${-delay}s" repeatCount="indefinite"/><g id="${id}">${all}</g><use href="#${id}" x="${-aside}" y="${-high}"/></g>`;
}

/** Eased keyframes, given as [second, value] pairs. The last second is the length. */
function keyframes(frames) {
  const length = frames.at(-1)[0];
  const times = frames.map(([time]) => +(time / length).toFixed(4)).join(';');
  const values = frames.map(([, value]) => value).join(';');
  const eases = Array(frames.length - 1).fill(EASE).join(';');
  return `values="${values}" keyTimes="${times}" keySplines="${eases}" calcMode="spline" dur="${length}s" repeatCount="indefinite"`;
}

export const move = (type, frames, delay = 0) => `<animateTransform attributeName="transform" type="${type}" ${keyframes(frames)} begin="${-delay}s"/>`;
const change = (name, frames, delay = 0) => `<animate attributeName="${name}" ${keyframes(frames)} begin="${-delay}s"/>`;
const group = (motion, ...content) => `<g>${motion}${content.join('')}</g>`;

function steam([x, y], delay, size = 1) {
  return [0, 1, 2]
    .map((i) => {
      const begin = delay + i * 1.1;
      const sway = [[0, `${x} ${y}`], [1.1, `${x + 3 * size} ${y - 9 * size}`], [2.2, `${x - 2 * size} ${y - 18 * size}`], [3.3, `${x + 2 * size} ${y - 28 * size}`]];
      return `<g opacity="0">${move('translate', sway, begin)}${change('opacity', [[0, 0], [0.8, 0.55], [2, 0.35], [3.3, 0]], begin)}<ellipse rx="${2.6 * size}" ry="${4.2 * size}" fill="#fff" filter="url(#soft)"/></g>`;
    })
    .join('');
}

const SOFT = '<filter id="soft" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="1.6"/></filter>';

const needsYou = () => t('I need you!');
/** Half the width of the sign with those words. */
export const signHalf = () => Math.max(40, Math.round(widthOf(needsYou(), 15) / 2) + 10);
/** How far that sign goes aside at `x`, so that all of it is in the picture. The tip stays over the head. */
export const signAside = (x) => {
  const half = signHalf() + 5;
  const aside = Math.max(half - x, Math.min(WIDTH - half - x, 0));
  const most = signHalf() - 16;
  return Math.round(Math.max(-most, Math.min(most, aside)));
};
/** How far the note that the receipt is ready goes to the right. */
export const slipWidth = (note = t('The receipt is ready')) => Math.round(widthOf(note, 12.5)) + 4;
export const balloon = (half, aside = 0) => {
  const [side, top] = [half - 6, half > 19 ? 29 : 20];
  return `M${aside - side}-${top}h${side * 2}a6 6 0 0 1 6 6v${top - 14}a6 6 0 0 1-6 6h${4 - side - aside}l-4 5-4-5h${4 - side + aside}a6 6 0 0 1-6-6v${14 - top}a6 6 0 0 1 6-6z`;
};

export const HEART = 'M0 5C-7 .5-6.500-5-3-5-1.300-5-.4-4 0-3 .4-4 1.300-5 3-5 6.500-5 7 .5 0 5Z';
const scaleOf = (frames) => move('scale', frames);

/** With a `name` it is only the drawing of the sign, for `signAt` to use. */
function bubble(pose, [x, y], delay, name = '', isBeside = false) {
  const pop = `<animateTransform attributeName="transform" type="scale" values="0;1.2;1" keyTimes="0;0.6;1" dur="0.4s" begin="${(delay + 0.2).toFixed(2)}s" fill="freeze"/>`;
  const show = (color, sign, motion = '', half = 19, aside = 0) => name ? `<g id="${name}">${motion}<path d="${balloon(half, aside)}" fill="${color}"/>${sign}</g>` :
    `<g transform="translate(${x} ${y - 4})">${group(motion, `<g transform="scale(0)">${pop}<path d="${balloon(half, aside)}" fill="${color}"/>${sign}</g>`)}</g>`;
  const float = move('translate', [[0, '0 0'], [1.2, '0 -2.5'], [2.4, '0 0']]);
  const INK = '#6b4a37';
  const thin = (d, colour = INK) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (pose === 'think') {
    const dot = (cx, i) => `<circle cx="${cx}" cy="-11" r="2.2" fill="${INK}">${change('cy', [[0, -11], [0.25, -14.5], [0.5, -11], [1.2, -11]], 1.2 - i * 0.16)}</circle>`;
    return show('#fffaf0', [-7, 0, 7].map(dot).join(''), float);
  }
  // A pencil that writes, an open book, a magnifying glass, and an hourglass for a command.
  if (pose === 'write') return show('#fffaf0', thin('M-8-5.500H8', '#c9b69c') + group(move('translate', [[0, '-4 0'], [0.3, '-1.500 -1'], [0.6, '1 0'], [0.9, '3.500 -1'], [1.2, '5 0'], [1.6, '-4 0']]), '<path d="M-1.500-6.500L-.8-9.800 5.200-15.800 8-13 2-7Z" fill="#e2a13d" stroke="#6b4a37" stroke-width="1.100" stroke-linejoin="round"/><path d="M-1.500-6.500L-.8-9.800 2-7Z" fill="#6b4a37"/>'), float);
  if (pose === 'read') return show('#fffaf0', `<path d="M0-15.500Q-4.500-18-9.500-16V-6.500Q-4.500-8 0-5.500 4.500-8 9.500-6.500V-16Q4.500-18 0-15.500Z" fill="#fff" stroke="#b45c40" stroke-width="1.800" stroke-linejoin="round"/>${thin('M0-15.500V-5.500', '#b45c40')}<g transform="translate(0 -10.500)">${group(move('scale', [[0, '1 1'], [0.7, '-1 1'], [2.4, '-1 1'], [2.41, '1 1']]), '<path d="M0-4.500Q4-6.500 8-5.200V3.800Q4 2.600 0 4.500Z" fill="#f3e6d2" stroke="#c9b69c" stroke-width=".8"/>')}</g>`, float);
  if (pose === 'search') return show('#fffaf0', group(move('translate', [[0, '-3 0'], [0.6, '0 -2'], [1.2, '3 0'], [1.8, '0 1.500'], [2.4, '-3 0']]), `<circle cx="-1" cy="-12" r="4.300" fill="#cfe5ea" stroke="${INK}" stroke-width="1.800"/>${thin('M2.300-8.700L5.800-5.200')}`), float);
  if (pose === 'run') return show('#fffaf0', `<g transform="translate(0 -11)">${group(move('rotate', [[0, 0], [2, 0], [2.6, 180], [2.61, 0]]), `<path d="M-4.500-6.500H4.500C4.500-3 1-1.500 1 0S4.500 3 4.500 6.500H-4.500C-4.500 3-1 1.500-1 0S-4.500-3-4.500-6.500Z" fill="#fff"/><g transform="translate(0 -1)">${group(move('scale', [[0, '1 1'], [2, '1 .1'], [2.6, '1 .1'], [2.61, '1 1']]), '<path d="M-3-4H3Q2-1.500 0 0-2-1.500-3-4Z" fill="#e2a13d"/>')}</g><g transform="translate(0 6.500)">${group(move('scale', [[0, '1 .1'], [2, '1 1'], [2.6, '1 1'], [2.61, '1 .1']]), '<path d="M-3.600 0Q-2-4 0-4T3.600 0Z" fill="#e2a13d"/>')}</g>${thin('M-5.500-6.500H5.500M-5.500 6.500H5.500M-4.500-6.500C-4.500-3-1-1.500-1 0S-4.500 3-4.500 6.500M4.500-6.500C4.500-3 1-1.500 1 0S4.500 3 4.500 6.500')}`)}</g>`, float);
  const line = (d) => `<path d="${d}" fill="none" stroke="#fffaf0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (pose === 'waiting') {
    // Words, because this is the one sign that the user has to do something about.
    const hops = move('translate', [[0, '0 0'], [0.25, '0 -7'], [0.5, '0 0'], [0.72, '0 -3'], [0.94, '0 0'], [2.6, '0 0']]);
    // Beside a conversation there is no room for them, and the row above the prompt has them.
    if (isBeside) return show('#ffd873" stroke="#e29a2d" stroke-width="1.6', `<path d="M0-16.500V-10.500M0-6.600h.01" fill="none" stroke="#6b3410" stroke-width="3.200" stroke-linecap="round"/>`, hops);
    const aside = signAside(x);
    const words = `<text x="${aside}" y="-12.500" font-size="15" font-weight="700" font-family="system-ui, 'Segoe UI', sans-serif" text-anchor="middle"${direction(needsYou())} fill="#6b3410">${needsYou()}</text>`;
    return show('#fff1cf" stroke="#e29a2d" stroke-width="2.2', words, hops, signHalf(), aside);
  }
  if (pose === 'hello') return show('#fffaf0', `<g transform="translate(0 -11)">${group(scaleOf([[0, '1 1'], [0.3, '1.18 1.18'], [0.6, '1 1'], [1.2, '1 1']]), `<path d="${HEART}" transform="scale(1.35)" fill="#e0607a"/>`)}</g>`, float);
  if (pose === 'done') return show('#6f9468', line('M-5-11l4 4 7-8'), float);
  if (pose === 'coffee') {
    const steam = (x, i) => group(move('translate', [[0, `${x} 0`], [0.6 + i * 0.2, `${x + 1} -1`], [1.6, `${x} 0`]]), thin('M0-13q1.300-1.200 0-2.300t0-2.300', '#c9b69c'));
    return show('#fffaf0', [-3.5, 0.5].map(steam).join('') + `<path d="M3.500-10.500h1.500a2.300 2.300 0 0 1 0 4.600h-2" fill="none" stroke="#b45c40" stroke-width="1.600"/><path d="M-6.500-11.500H4V-8a4 4 0 0 1-4 4h-2.500a4 4 0 0 1-4-4Z" fill="#b45c40"/>`, float);
  }
  if (pose === 'failed') return show('#a9543c', line('M-4-15l8 8M4-15l-8 8'), float);
  return '';
}

/** The sign over someone's head, for whoever looks from across the room, between two times in seconds. It is smaller if the café `isBeside` a conversation. */
export const sign = (seat, state, [from, until] = [0, Infinity], isBeside = false) => {
  const [x, y] = at(seat.x, seat.y, seat.hips + 1.12);
  const end = until < Infinity ? `<set attributeName="display" to="none" begin="${until.toFixed(2)}s"/>` : '';
  return wrap(`<g>${end}${bubble(state, [x, y], from, '', isBeside)}</g>`);
};

/** The barista greets the user. */
export const hello = () => sign({ x: BAR.counter[0], y: BAR.counter[1], hips: 0.46 }, 'hello', [0, 2.5]);

/** A piece of paper on the bar with a note: in the evening the receipt of the day, until the user has read it, and after a job its bill. */
export function slip(note = t('The receipt is ready')) {
  const wide = slipWidth(note || ' ');
  const [x, y] = at(2.46, -4.86, 0.86);
  const lines = [-13, -10, -7].map((dy, i) => `<path d="M-3.4 ${dy}h${[6.8, 5, 6.2][i]}" stroke="#a78f78" stroke-width="1"/>`).join('');
  const paper = `<g transform="translate(${x} ${y}) skewY(-8)"><ellipse cx="1" rx="8" ry="2.4" fill="#3b2113" opacity=".25"/><path d="M-6 0V-17h12V0l-2-1.400-2 1.400-2-1.400-2 1.400-2-1.400z" fill="#fffaf0" stroke="#c9b69c" stroke-width=".6"/>${lines}</g>`;
  const words = `<g transform="translate(${x} ${y - 24})">${group(move('translate', [[0, '0 0'], [1.3, '0 -2.5'], [2.6, '0 0']]), `<path d="M-14-24H${wide - 6}a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H4L0 1-4-4H-14a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z" fill="#fffaf0"/><text x="${(wide - 20) / 2}" y="-9.500" font-size="12.5" font-weight="700" font-family="system-ui, 'Segoe UI', sans-serif" text-anchor="middle"${direction(note)} fill="#6b4a37">${note}</text>`)}</g>`;
  return wrap(note ? paper + words : paper);
}

/** What the barista says: `lines` of [words, size, weight, ink, isCode], one below the other, in a bubble next to the head or further left, with its tip at `x`. */
function speech(lines, x = 229) {
  const wide = Math.max(70, Math.round(Math.max(...lines.map(([words, size]) => widthOf(words, size)))) + 24);
  const y = 200;
  const heights = lines.map(([, size]) => size + 5);
  const high = heights.reduce((sum, v) => sum + v, 14);
  let base = y - high - 5;
  const text = lines.map(([words, size, weight, ink, isCode], i) => {
    base += heights[i];
    return `<text x="${x - wide / 2}" y="${(base + 1).toFixed(1)}" font-size="${size}" font-weight="${weight}" font-family="${isCode ? 'ui-monospace, Consolas, monospace' : "system-ui, 'Segoe UI', sans-serif"}" text-anchor="middle"${direction(words)} fill="${ink}">${words}</text>`;
  }).join('');
  // The tip is near the lower end, or in the middle of a bubble with one line.
  const [down, tip] = high > 40 ? [9, 22] : [6, 20];
  return wrap(group(move('translate', [[0, '0 0'], [1.6, '0 -2.5'], [3.2, '0 0']]), `<path d="M${x - wide + 9} ${y - high - 5}H${x - 9}a9 9 0 0 1 9 9V${y - tip}l13 ${down}-13 3a9 9 0 0 1-9 ${tip - down - 3 - 5}H${x - wide + 9}a9 9 0 0 1-9-9V${y - high + 4}a9 9 0 0 1 9-9z" fill="#fffaf0" stroke="#e29a2d" stroke-width="1.6" stroke-linejoin="round"/>${text}`));
}
/** Words in lines that are not longer than `most`. Languages without spaces break between letters. */
export function inLines(words, size, most) {
  const parts = /\s/.test(words.trim()) ? words.trim().split(/\s+/).map((word) => `${word} `) : [...words.trim()];
  const lines = [''];
  for (const part of parts) {
    if (lines.at(-1) && widthOf((lines.at(-1) + part).trim(), size) > most) lines.push('');
    lines[lines.length - 1] += part;
  }
  return lines.map((line) => line.trim());
}

/** What the barista says to someone who has the café for the first time, in lines that are not longer than `most`. */
export const welcome = ({ most = 190, x } = {}) => speech([[t('Welcome!'), 13, 700, '#6b3410'], ...inLines(t('To make it yours, type'), 10.5, most).map((line) => [line, 10.5, 400, '#6b4a37']), ['/cafe design', 11.5, 700, '#a5542f', true]], x);
/** A short sentence of the barista. */
export const saying = (words, { most = 190, x } = {}) => speech(words.split('\n').flatMap((line) => inLines(line, 12.5, most)).map((line) => [line, 12.5, 700, '#6b3410']), x);

/**
 * How a coffee is made, on a card: a name, and the steps. It is made for the window and not for
 * the room: `left`, `top` and `wide` are pixels of it, and `scale` turns them into the drawing.
 */
export function recipeCard({ name, steps }, { left, top, wide, scale, from: [x, y] }) {
  const [size, high] = [14.5, 20];
  const lines = steps.map((step) => inLines(step, size, wide - 62));
  const close = t('Click the card to close it');
  const isRight = Boolean(direction(name + steps.join('')));
  let line = 62;
  const text = (words, down, more = '') => `<text x="${isRight ? wide - 44 : 44}" y="${down.toFixed(1)}"${direction(words)}${more}>${words}</text>`;
  const body = lines.map((some, i) => {
    const first = line;
    const words = some.map((part) => { line += high; return text(part, line - high); }).join('');
    line += 7;
    const at = isRight ? wide - 24 : 24;
    return `<circle cx="${at}" cy="${first - 5}" r="10.500" fill="#b9694c"/><text x="${at}" y="${first - 0.6}" text-anchor="middle" font-size="12.500" font-weight="700" fill="#fffaf0">${i + 1}</text>${words}`;
  }).join('');
  const tall = line + 12;
  const [px, py] = [x + left * scale, y + top * scale];
  return {
    box: [px - 4 * scale, py - 4 * scale, px + (wide + 4) * scale, py + (tall + 6) * scale],
    svg: wrap(`<g transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${scale.toFixed(4)})" font-family="system-ui, 'Segoe UI', sans-serif" font-size="${size}" fill="#4a3424"><rect y="3" width="${wide}" height="${tall}" rx="14" fill="#28140a" opacity=".2"/><rect width="${wide}" height="${tall}" rx="14" fill="#fffaf0" stroke="#d8a04a" stroke-width="2"/>`
      + `<text x="${isRight ? wide - 16 : 16}" y="30" font-size="18" font-weight="700" fill="#6b3410"${direction(name)}>${name}</text>${body}<text x="${isRight ? wide - 16 : 16}" y="${(line - 1).toFixed(1)}" font-size="13" fill="#7d6450"${direction(close)}>${close}</text></g>`),
  };
}

const OPEN = 1.75;
/**
 * What one sees through the front door: the sky, and the leaf from `now` on. It hangs on
 * the right, opens to the street for each of `passages` ([from, to], in seconds) and
 * falls shut afterwards.
 */
export function door(light, look, passages, now) {
  return wrap(`<defs>${skyFill(light, look)}<clipPath id="doorway"><path d="${doorway}"/></clipPath></defs><g clip-path="url(#doorway)"><path d="${doorway}" fill="url(#sky)"/>${leafOf(passages, now, 20, blend(...skyOf(light, look), 0.5))}</g>`);
}
/** The same for one or both lights, `looks` as in `inLights`, with one leaf that is shut for all of them. */
export function doorIn(looks) {
  const fills = looks.map(([, light, look], i) => skyFill(light, look).replace('id="sky"', `id="sky${i}"`)).join('');
  const skies = looks.map(([name], i) => `<path${name ? ` class="${name}"` : ''} d="${doorway}" fill="url(#sky${i})"/>`).join('');
  return wrap(`<defs>${fills}<clipPath id="doorway"><path d="${doorway}"/></clipPath></defs><g clip-path="url(#doorway)">${skies}${leafOf([], 0, 1)}</g>`);
}
/** The leaf of the door, looked at so many times a second (`rate`). `glass` is what one sees through it, or it only covers it a little. */
function leafOf(passages, now, rate, glass = null) {
  const { left, right, top } = DOOR;
  const wide = right - left - 0.06;
  const angle = (t) => passages.reduce((most, [from, to]) => {
    const shut = t - to;
    return Math.max(most, ease((t - from + 0.45) / 0.55) * (shut < 0 ? 1 : 1 - ease(shut / 0.8)) * OPEN);
  }, 0);
  const leaf = (a, x0, x1, z0, z1) => {
    const p = (d, z) => spot(right - 0.03 - d * Math.cos(a), 0.12 + d * Math.sin(a), z).map((v) => +v.toFixed(glass ? 1 : 0)).join(' ');
    return `M${p(x0, z0)}L${p(x1, z0)}L${p(x1, z1)}L${p(x0, z1)}Z`;
  };
  const shapes = [
    [(a) => leaf(a, 0, wide, 0.02, top - 0.03), '#8a4f31'], [(a) => leaf(a, 0.13, wide - 0.13, 0.75, top - 0.2), glass ?? '#fff6e4" fill-opacity=".45'],
    [(a) => leaf(a, 0.13, wide - 0.13, 0.14, 0.62), '#7a4329'], ...(glass ? [[(a) => leaf(a, wide - 0.1, wide - 0.05, 0.92, 1.04), '#e0b565']] : []),
  ];
  const end = Math.max(0, ...passages.map(([, to]) => to + 0.9 - now));
  const count = Math.ceil(end * rate);
  const angles = Array.from({ length: count + 1 }, (_, i) => angle(now + (i * end) / (count || 1)));
  return shapes.map(([draw, colour]) => {
    const values = angles.map(draw);
    // Only the moments when it moves, and one on both sides of them.
    const kept = values.flatMap((v, i) => (i === 0 || i === count || v !== values[i - 1] || v !== values[i + 1] ? [i] : []));
    const motion = kept.length > 2 ? `<animate attributeName="d" values="${kept.map((i) => values[i]).join(';')}" keyTimes="${kept.map((i) => +(i / count).toFixed(glass ? 4 : 3)).join(';')}" dur="${end.toFixed(2)}s" fill="freeze"/>` : '';
    return `<path d="${values[0]}" fill="${colour}">${motion}</path>`;
  }).join('');
}

/** The face of the guest in seat 0 in a round frame, for the chat, or of anybody else. */
export function portrait(look = lookOf(0)) {
  const yaw = -Math.PI / 4 + 0.25;
  const pose = { ...stand(0, 0, yaw), look: [0, -0.22, 0] };
  const head = person(look, pose, { blink: 6 }).find(({ key }) => key === 'head');
  const [x, y] = head.v;
  return still([head], [x - 21.5, y - 23, 43, 43], paint(look), `<circle cx="${x}" cy="${y - 1.5}" r="21.5" fill="#e9cfa9"/>`);
}

/** Someone from head to foot, for choosing what they wear. */
export function figure(look) {
  const items = person(look, stand(0, 0, -Math.PI / 4), { blink: 6 });
  const [x, y] = at(0, 0, 0.5);
  return still(items, [x - 42, y - 60, 84, 84], paint(look));
}

/** Three dots that hop while Claude writes. */
export function typing() {
  const dot = (cx, i) => `<circle cx="${cx}" cy="10" r="2.6" fill="#b9694c">${change('cy', [[0, 10], [0.25, 5.5], [0.5, 10], [1.2, 10]], 1.2 - i * 0.16)}</circle>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 16" width="72" height="32">${[8, 18, 28].map(dot).join('')}</svg>`;
}

/** @typedef {'day'|'dusk'|'night'} Light */

const SKY = { day: ['#fdf0cf', '#fff9ea'], dusk: ['#e98f5e', '#f8cf97'], night: ['#1d2a4d', '#3d4f7f'] };

const skyOf = (light, look) => look?.sky ?? SKY[light];
const skyFill = (light, look) => { const [high, low] = skyOf(light, look); return `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${high}"/><stop offset="1" stop-color="${low}"/></linearGradient>`; };

/** Is this lamp of so many on, if that share of them is? */
const isOn = (i, count, share) => i < Math.round(count * share);

const lampLight = '<radialGradient id="lamp"><stop stop-color="#ffcf7d" stop-opacity="0.8"/><stop offset="1" stop-color="#ffcf7d" stop-opacity="0"/></radialGradient>';

/**
 * What lies behind the figures: the sky in the window, with snow in the winter theme,
 * and light on the floor.
 * @param {Light} light
 * @param look the version of the theme, see hooks/things.js
 */
function backdropParts(light, look) {
  const { left, right, low, high } = WINDOW;
  const outline = (points) => `M${points.map((p) => at(...p)).join('L')}Z`;
  const panes = [0, 1, 2].flatMap((column) =>
    [0, 1].map((row) => {
      const [w, h, t] = [(right - left) / 3, (high - low) / 2, 0.035];
      const [x, z] = [left + column * w, low + row * h];
      return outline([[x + t, 0, z + t], [x + w - t, 0, z + t], [x + w - t, 0, z + h - t], [x + t, 0, z + h - t]]);
    }),
  );
  const [x0, y0] = at(left, 0, high);
  const [x1, y1] = at(right, 0, low);
  const inWindow = (i) => [x0 + ((i * 37) % 100) * 0.01 * (x1 - x0), i * 1.9];
  const drift = (id, count, seconds, delay, size) => tile(id, count, (i, x, y) => `M${x} ${y}h.01`, { box: [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)], seconds, sway: 3, delay }).replace(/<g id="([^"]*)">([^<]*)<\/g>/, `<path id="$1" d="$2" fill="none" stroke="${light === 'day' ? '#b9c6d6' : '#ffffff'}" stroke-width="${size}" stroke-linecap="round"/>`);
  const flakes = !look?.hasSnow ? '' : brief ? drift('w1', 8, 7, 0, 2.4) + drift('w2', 7, 9, 3, 3.2) : Array.from({ length: 16 }, (_, i) => {
    const [x, delay] = inWindow(i);
    const drift = [[0, `${x.toFixed(1)} ${y0 - 8}`], [3, `${(x + 5).toFixed(1)} ${y0 + 45}`], [6, `${(x - 2).toFixed(1)} ${y1 + 8}`]];
    return `<circle r="${1 + (i % 3) * 0.35}" fill="${light === 'day' ? '#b9c6d6' : '#ffffff'}" opacity="0.9"><animateTransform attributeName="transform" type="translate" values="${drift.map(([, v]) => v).join(';')}" dur="${6 + (i % 4)}s" begin="-${delay.toFixed(1)}s" repeatCount="indefinite"/></circle>`;
  }).join('');
  // Rain runs down the glass, some drops slowly and most not at all.
  const spots = Array.from({ length: 24 }, (_, i) => [x0 + ((i * 37) % 100) * 0.01 * (x1 - x0), y0 + ((i * 53) % 100) * 0.01 * (y1 - y0)]);
  const drops = look?.weather !== 'rain' ? '' : brief ? dots(spots.filter((_, i) => i % 3), 2.4, ' stroke="#eaf4fb" opacity=".85"') + [0, 1].map((k) => `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 4;0 6;0 34;0 44" keyTimes="0;.4;.6;.9;1" dur="${8 + k * 3}s" begin="-${k * 4}s" repeatCount="indefinite"/><path d="${spots.filter((_, i) => i % 6 === k * 3).map(([x, y]) => `M${Math.round(x)} ${Math.round(y)}v6v.01`).join('')}" fill="none" stroke="#f4faff" stroke-width="1.8" stroke-linecap="round"/></g>`).join('') : Array.from({ length: 24 }, (_, i) => {
    const [x, y] = [x0 + ((i * 37) % 100) * 0.01 * (x1 - x0), y0 + ((i * 53) % 100) * 0.01 * (y1 - y0)].map((v) => +v.toFixed(1));
    if (i % 3) return `<circle cx="${x}" cy="${y}" r="${0.9 + (i % 3) * 0.35}" fill="#eaf4fb" opacity="0.85"/>`;
    const run = `<animateTransform attributeName="transform" type="translate" values="0 0;0 4;0 6;0 ${26 + (i % 4) * 8};0 ${30 + (i % 4) * 8}" keyTimes="0;0.4;0.6;0.9;1" dur="${7 + (i % 5)}s" begin="-${i % 7}s" repeatCount="indefinite"/>`;
    return `<g>${run}<path d="M${x} ${y}v${3 + (i % 4) * 2}" stroke="#eaf4fb" stroke-width="1.100" stroke-linecap="round" opacity="0.7"/><circle cx="${x}" cy="${y + 3 + (i % 4) * 2}" r="1.500" fill="#f4faff"/></g>`;
  }).join('');
  const night = light !== 'night' || (look?.weather && look.weather !== 'clear') ? '' : `<circle cx="${x0 + 18}" cy="${y0 + 26}" r="6" fill="#fdf3cf"/>` + [[36, 22], [52, 52], [66, 44], [28, 56]].map(([dx, dy], i) => `<circle cx="${x0 + dx}" cy="${y0 + dy}" r="0.9" fill="#fff">${change('opacity', [[0, 0.3], [1.2 + i * 0.3, 1], [2.6 + i * 0.4, 0.3]], i)}</circle>`).join('');
  // Daylight falls through the window onto the floor, one patch for each pane.
  const sun = light === 'night' || (look?.weather && look.weather !== 'clear') ? '' : [0, 1, 2].map((i) => {
    const x = left + 0.05 + i * 0.6;
    // Low sun reaches far into the room, and from the side.
    const [aside, far] = look ? [(look.way - 0.5) * 2.2 - 0.3, -2.45 - look.gold * 0.75] : [-0.8, -2.6];
    return `<path d="${outline([[x - 0.5, -1.75, 0], [x, -1.75, 0], [x + aside, far, 0], [x - 0.5 + aside, far, 0]])}"/>`;
  }).join('');
  const lit = look?.lamps ?? 1;
  const strength = { day: 0.3, dusk: 0.6, night: 0.9 }[light];
  // One lamp hangs in front of the window, and the sky would lie over its cord. It is the one of art/thin.mjs.
  const [lampX, lampY] = at(...GLOBES[3]);
  const cord = `<path d="M${lampX + 9} ${lampY - 19}l-9 5.300v5.500" fill="none" stroke="#71452a" stroke-width="1.150"/><path d="M${lampX - 2.3} ${lampY - 8.6}h4.600l-.8 2.800h-3Z" fill="#93867a"/>`;
  const pools = POOLS.map(([x, y, size], i) => {
    if (!isOn(i, POOLS.length, lit)) return '';
    const [cx, cy] = at(x, y, 0);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${64 * size}" ry="${38 * size}" fill="url(#lamp)"${brief ? ` opacity="${strength * 0.9}"/>` : `>${change('opacity', [[0, strength * 0.8], [3 + i * 0.4, strength], [6 + i * 0.8, strength * 0.8]], i)}</ellipse>`}`;
  });
  return {
    sky: {
      defs: `${skyFill(light, look)}<clipPath id="panes"><path d="${panes.join('')}"/></clipPath>`,
      body: `<g clip-path="url(#panes)"><rect x="${x0 - 5}" y="${y0 - 5}" width="${x1 - x0 + 10}" height="${y1 - y0 + 10}" fill="url(#sky)"/>${night}${flakes}${drops}</g>${cord}`,
      box: [x0 - 6, y0 - 6, x1 + 6, y1 + 6],
    },
    floor: { defs: SOFT + lampLight, body: `<g fill="${light === 'dusk' ? '#ffb877' : look?.gold ? blend('#fff0bf', '#ffae66', look.gold) : '#fff0bf'}" filter="url(#soft)">${change('opacity', [[0, 0.42], [5, 0.6], [11, 0.42]])}${sun}</g>${pools.join('')}` },
  };
}

const together = (parts) => wrap(`<defs>${[...new Set(parts.map(({ defs }) => defs))].join('')}</defs>${parts.map(({ body }) => body).join('')}`);

/** What is outside the window, and the light on the floor. */
export const backdrop = (light, look) => together(Object.values(backdropParts(light, look)));
/** The same in parts, each with the `box` it stays in, or without one if it is as large as the café and does not move. */
export const lightParts = (light, look) => apart(backdropParts(light, look));

/** Lights that glow at one strength. */
const calm = (svg) => svg.replace(/(<\w+[^>]*)><animate attributeName="opacity" values="([^;]+);[^>]*\/>/g, '$1 opacity="$2">');
const apart = (parts) => Object.entries(parts).filter(([, { body }]) => body).map(([name, part]) => ({
  name, box: part.box, svg: part.box ? together([part]) : calm(together([part])),
}));

/**
 * What lies over the figures: the dark of the evening, lamps, fairy lights,
 * steam, and dust in the daylight.
 * @param {Light} light
 */
function airIn(light, look) {
  const DARK = look?.dark ?? { day: 0, dusk: 0.22, night: 0.46 }[light];
  const { wide, depth, top, left: [deepLeft, endLeft], right: [endRight, deepRight] } = ROOM;
  const [low, e] = [-0.4, 0.45];
  const house = [[-0.24, 0.24, top + 0.08], [endRight + 0.04, 0.24, top + 0.08], [endRight + 0.04, 0.24, 0], [endRight + e, 0.5, -0.14], [endRight + e, 0.5, low], [endRight + e, -deepRight - e, low], [wide + e, -deepRight - e, low], [wide + e, -depth - e, low],
    [deepLeft + e, -depth - e, low], [deepLeft + e, -endLeft - e, low], [-0.5, -endLeft - e, low], [-0.5, -endLeft - e, -0.14], [-0.24, -endLeft - 0.04, 0], [-0.24, -endLeft - 0.04, top + 0.08]];
  // Warm and nearly clear around the lamps in the middle, dark towards the corners.
  const [mx, my] = at(wide / 2, -depth / 2, 0.8);
  const dusk = `<radialGradient id="dark" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${mx} ${my}) scale(520 290)"><stop stop-color="#7a3a0c" stop-opacity="${DARK * 0.28}"/><stop offset="0.55" stop-color="#45200f" stop-opacity="${DARK * 0.55}"/><stop offset="1" stop-color="${look?.shade ?? '#1d1026'}" stop-opacity="${DARK}"/></radialGradient>`;
  const dark = DARK ? `<path d="M${house.map((p) => at(...p)).join('L')}Z" fill="url(#dark)"/>` : '';
  const strength = { day: 0.6, dusk: 0.85, night: 1 }[light];
  const bulb = (point) => { const [x, y] = at(...point); return `<circle cx="${x}" cy="${y}" r="7.8" fill="#fff4dc"/>`; };
  const glow = ([x, y], size, i) => `<circle cx="${x}" cy="${y}" r="${size}" fill="url(#lamp)">${change('opacity', [[0, strength * 0.7], [2 + i * 0.3, strength], [4.4 + i * 0.5, strength * 0.7]], i)}</circle>`;
  const lit = look?.lamps ?? 1;
  const lamps = GLOBES.map((p, i) => bulb(p) + (isOn(i + 1, GLOBES.length + 1, lit) ? glow(at(...p), light === 'day' ? 40 : 56, i) : '')).join('') + (isOn(0, GLOBES.length + 1, lit) ? glow(at(...FLOOR_LAMP), light === 'day' ? 44 : 66, 5) : '');

  /** Five bulbs on a wire that hangs `sag` pixels between two points. The left one is flat, to stay off the sign. */
  const wire = ([x0, y0], [x1, y1], sag, delay) => {
    const on = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * Math.sin(t * Math.PI)];
    const points = Array.from({ length: 11 }, (_, i) => on(i / 10).map((v) => v.toFixed(1)).join(' '));
    const bulbs = [0, 1, 2, 3, 4].map((i) => {
      const [x, y] = on((i + 0.5) / 5);
      return `<g transform="translate(${x.toFixed(1)} ${(y + 1.5).toFixed(1)})"><circle r="${light === 'day' ? 6 : 8}" fill="url(#lamp)">${change('opacity', [[0, 0.35], [0.9, 1], [1.8 + (i % 4) * 0.5, 0.35]], delay + i * 0.77)}</circle><circle r="1.7" fill="#ffe6ae"/></g>`;
    });
    return `<path d="M${points.join('L')}" fill="none" stroke="#5a3d2c" stroke-width="0.8"/>${bulbs.join('')}`;
  };
  const between = ([x0, y0], [x1, y1], t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  const walls = [[at(0.06, 0.1 - endLeft, top + 0.02), at(0.06, -0.1, top + 0.02), 2.5, 0], [at(0.1, -0.06, top + 0.02), at(endRight - 0.1, -0.06, top + 0.02), 5, 1.1]];
  // Each arc is a part of its own, because a small part is quicker to draw again.
  const ends = walls.flatMap(([from, to, sag, delay]) => [0, 1, 2, 3, 4, 5, 6].map((i) => [between(from, to, i / 7), between(from, to, (i + 1) / 7), sag, delay + i * 3.85]));
  const specks = Array.from({ length: 8 }, (_, i) => at(WINDOW.left - 0.75 + ((i * 0.37) % 1.9), -1.7 - ((i * 0.53) % 0.8), 0.3 + ((i * 0.41) % 0.9)));
  const dust = light === 'night' ? '' : specks.map(([x, y], i) => {
    return `<circle r="${1 + (i % 3) * 0.4}" fill="#fff6dc" opacity="0">${move('translate', [[0, `${x} ${y}`], [4, `${x - 12} ${y - 14}`], [9, `${x - 26} ${y - 4}`]], i * 1.3)}${change('opacity', [[0, 0], [3, 0.8], [6, 0.55], [9, 0]], i * 1.3)}</circle>`;
  }).join('');
  // Flames flicker, each in its own time.
  const flicker = (point, size, i) => { const [x, y] = at(...point); return `<circle cx="${x}" cy="${y}" r="${size}" fill="url(#lamp)">${change('opacity', [[0, 0.95], [0.18, 0.6], [0.42, 1], [0.7, 0.72], [1.1, 0.9], [1.35, 0.55], [1.9 + i * 0.13, 0.95]], i * 0.4)}</circle>`; };
  const flames = CANDLES.map((point) => [point, light === 'day' ? 13 : 24]);
  const boxOf = (points, [left, up, right, down]) => [Math.min(...points.map(([x]) => x)) - left, Math.min(...points.map(([, y]) => y)) - up, Math.max(...points.map(([x]) => x)) + right, Math.max(...points.map(([, y]) => y)) + down];
  const cups = at(...BAR.cupsOnMachine);
  return {
    dark: { defs: DARK ? dusk : '', body: dark },
    lamps: { defs: lampLight, body: lamps },
    ...Object.fromEntries(ends.map(([from, to, sag, delay], i) => [`wire-${i}`, { defs: lampLight, body: wire(from, to, sag, delay), box: boxOf([from, to], [10, 10, 10, 18]) }])),
    ...Object.fromEntries(flames.map(([point, size], i) => [`flame-${i}`, { defs: lampLight, body: flicker(point, size, i), box: boxOf([at(...point)], [size, size, size, size]) }])),
    steam: { defs: SOFT, body: steam(cups, 0, 1.3), box: [cups[0] - 14, cups[1] - 50, cups[0] + 14, cups[1] + 10] },
    dust: { defs: '', body: dust, box: boxOf(specks, [34, 22, 8, 8]) },
  };
}

/**
 * What `air` draws, for one or both lights (`looks` as in `inLights`) in one drawing: the bulbs are the dots
 * of a dashed line, and what flickers does so in two or three groups.
 */
export function airOf(looks) {
  const classed = (name, all) => (all ? `<g${name ? ` class="${name}"` : ''}>${all}</g>` : '');
  const loop = (values, seconds, delay = 0) => `<animate attributeName="opacity" values="${values.join(';')}" dur="${seconds}s" begin="${-delay}s" repeatCount="indefinite"/>`;
  const circle = (point, r) => { const [x, y] = at(...point).map(Math.round); return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#lamp)"/>`; };
  const { top, left: [, endLeft], right: [endRight] } = ROOM;
  // The wires hang from wall to wall in seven arcs each.
  const walls = [[[0.06, 0.1 - endLeft, top + 0.02], [0.06, -0.1, top + 0.02], 2.5], [[0.1, -0.06, top + 0.02], [endRight - 0.1, -0.06, top + 0.02], 5]];
  const wires = walls.map(([from, to, sag]) => `M${Array.from({ length: 36 }, (_, i) => {
    const [x, y] = at(...from.map((v, k) => v + ((to[k] - v) * i) / 35));
    return `${Math.round(x)} ${Math.round(y + sag * Math.sin(((i % 5) / 5) * Math.PI))}`;
  }).join('L')}`).join('');
  const bulbs = (every, first, width, colour, more = '') => `<use href="#wire" stroke="${colour}" stroke-width="${width}" stroke-dasharray="0 ${every}" stroke-dashoffset="-${first}"${more}/>`;
  const [cx, cy] = at(...BAR.cupsOnMachine).map(Math.round);
  const steaming = [0, 1].map((i) => `<ellipse rx="4" ry="7" fill="#fff" opacity="0"><animateTransform attributeName="transform" type="translate" values="${[[0, 0], [4, -12], [-3, -24], [3, -37]].map(([dx, dy]) => `${cx + dx} ${cy + dy}`).join(';')}" dur="3.6s" begin="-${i * 1.8}s" repeatCount="indefinite"/>${loop([0, 0.36, 0.2, 0], 3.6, i * 1.8)}</ellipse>`).join('');
  const motes = [0, 1, 2, 3, 4].map((i) => at(WINDOW.left - 0.75 + ((i * 0.37) % 1.9), -1.7 - ((i * 0.53) % 0.8), 0.3 + ((i * 0.41) % 0.9)));
  const glowing = (light, look) => [[FLOOR_LAMP, light === 'day' ? 44 : 66], ...GLOBES.map((p) => [p, light === 'day' ? 40 : 56])].filter((_, i) => isOn(i, GLOBES.length + 1, look.lamps ?? 1)).map(([p, r]) => circle(p, r)).join('');
  const darks = looks.map(([name, light, look]) => { const { defs, body } = airIn(light, look).dark; return classed(name, body && `<defs>${defs}</defs>${body}`); }).join('');
  return wrap(`<defs>${lampLight}<path id="wire" d="${wires}" pathLength="70" fill="none" stroke-linecap="round"/></defs>${darks}${dots(GLOBES.map((p) => at(...p)), 15.6, ' stroke="#fff4dc"')}`
    + `<g>${loop([1, 0.72, 0.95, 0.68, 1], 5)}${looks.map(([name, light, look]) => classed(name, glowing(light, look))).join('')}</g>`
    + [0, 1].map((k) => `<g>${loop([[1, 0.6, 0.9, 0.55, 1], [0.7, 1, 0.6, 0.9, 0.7]][k], 1.7 + k * 0.4)}${CANDLES.filter((_, i) => i % 2 === k).map((p) => circle(p, 20)).join('')}</g>`).join('')
    + `<use href="#wire" stroke="#5a3d2c" stroke-width=".8"/>${[0, 1, 2].map((k) => `<g>${loop([0.35, 1, 0.35], 1.9 + k * 0.6, k * 0.7)}${bulbs(3, k + 0.5, 13, '#ffcf7d', ' opacity=".28"')}${bulbs(3, k + 0.5, 7, '#ffd98f', ' opacity=".4"')}</g>`).join('')}${bulbs(1, 0.5, 3.4, '#ffe6ae')}${steaming}`
    + looks.filter(([, light]) => light === 'day').map(([name]) => classed(name, `<g>${loop([0, 0.7, 0.5, 0], 9)}<animateTransform attributeName="transform" type="translate" values="0 0;-12 -14;-26 -4" dur="9s" repeatCount="indefinite"/>${dots(motes, 2.6, ' stroke="#fff6dc"')}</g>`)).join(''));
}

export const air = (light, look) => together(Object.values(airIn(light, look)));
