// How a pet walks from one place in the room to another. Its body glides along the way, and each
// foot stands still on the floor until it takes the next step, as feet do. A cat and a dog go
// on four legs and look where they go. A penguin and Mocha waddle from one foot to the other.

import { fur as chosenFur, design } from './design.js';
import { at as spot } from './plan.js';
import { pet, SHADES, walkers } from './pets.js';
import { wrap } from './scenery.js';

/** Metres in a second, and the seconds that it takes to get going and to stop, to get up or lie down, and to turn round. */
const PACE = 0.82, EASES = 0.45, RISES = 0.5, TURNS = 0.2;
/** Seconds from one step of a foot to its next, and how much of them it is in the air and how high. */
const GAITS = { four: { cycle: 0.54, swing: 0.4, high: 3.2 }, two: { cycle: 0.56, swing: 0.45, high: 2.6 } };
/** How often in a second the drawing has a place for what moves. Between two of them the app draws the way there. */
const RATE = 20;

const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const smooth = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
/** Points with their corners cut, so that nobody turns on the spot. */
const rounded = (points) => [points[0], ...points.slice(1).flatMap((b, i) => { const a = points[i]; return [0.25, 0.75].map((k) => a.map((v, n) => v + (b[n] - v) * k)); }), points.at(-1)];

/**
 * The way through some points of the room. `at(since)` is where somebody is so many seconds after
 * setting out, and `length` is how many it takes. It begins and ends as `from` and `to` say:
 * asleep, or sitting, which both take a moment to change, or walking through a door (null).
 */
export function trip(points, { from = 'asleep', to = 'asleep', gait = 'four' } = {}) {
  const way = rounded(rounded(points));
  const far = [0];
  for (let i = 1; i < way.length; i++) far.push(far[i - 1] + Math.hypot(...[0, 1].map((k) => way[i][k] - way[i - 1][k])));
  const { cycle } = GAITS[gait];
  const cycles = Math.max(1, Math.round((far.at(-1) / PACE + EASES) / cycle));
  const [walks, begins] = [cycles * cycle, from ? RISES : 0];
  const pace = far.at(-1) / (walks - EASES);
  /** Metres after so many seconds on its feet: slowly at first, and slowly at last. */
  const gone = (s) => (s < EASES ? (pace * s * s) / 2 / EASES : s > walks - EASES ? far.at(-1) - (pace * (walks - s) ** 2) / 2 / EASES : pace * (s - EASES / 2));
  const at = (since) => {
    const metres = gone(clamp(since - begins, 0, walks));
    const i = Math.max(1, far.findIndex((v) => v >= metres - 1e-9));
    const part = (metres - far[i - 1]) / (far[i] - far[i - 1] || 1);
    return [0, 1].map((k) => way[i - 1][k] + (way[i][k] - way[i - 1][k]) * part);
  };
  return { points, at, begins, walks, cycles, cycle, gait, from, to, length: begins + walks + (to ? RISES : 0) };
}

/** Which way it looks at each of some seconds: 1 to the left and -1 to the right. On its way round it is in between. */
function sides(at, times) {
  let side = null;
  const turns = [];
  times.forEach((t) => {
    const dx = spot(...at(t + 0.1), 0)[0] - spot(...at(t - 0.1), 0)[0];
    const now = dx < -0.6 ? 1 : dx > 0.6 ? -1 : side;
    if (now !== side) turns.push({ t, from: side ?? now, to: now });
    side = now;
  });
  const first = turns.find(({ from }) => from !== null)?.from ?? 1;
  return times.map((t) => turns.reduce((v, turn) => (t >= turn.t ? turn.from + (turn.to - turn.from) * smooth((t - turn.t) / TURNS) : v), first));
}

const number = (v) => `${+v.toFixed(1)}`;
/** Something that goes through `values` in `seconds`. It has begun `since` seconds ago. */
const runs = (type, values, seconds, since, more = 'fill="freeze"') => `<animateTransform attributeName="transform" type="${type}" values="${values.join(';')}" dur="${+seconds.toFixed(3)}s" begin="${(-since).toFixed(2)}s" ${more}/>`;
const fades = (values, times, seconds, since) => `<animate attributeName="opacity" values="${values.join(';')}" keyTimes="${times.map((v) => +(v / seconds).toFixed(4)).join(';')}" dur="${+seconds.toFixed(3)}s" begin="${(-since).toFixed(2)}s" fill="freeze"/>`;
const grows = (values, times, seconds, since) => runs('scale', values, seconds, since, `keyTimes="${times.map((v) => +(v / seconds).toFixed(4)).join(';')}" fill="freeze"`);

/** The pet on its way, see `trip`. It set out `since` seconds ago. */
export function walkingPet(way, since, kind = design().pet, coat = chosenFur()) {
  const { at, begins, walks, cycles, cycle, length, from, to } = way;
  const gait = GAITS[way.gait];
  const walker = walkers[kind](coat);
  const place = (t) => spot(...at(t), 0);
  const frames = Math.round(length * RATE);
  const times = Array.from({ length: frames + 1 }, (_, i) => (i / frames) * length);
  const facing = sides(at, times);
  const sideAt = (t) => facing[Math.round(clamp(t / length) * frames)];
  /** Where a foot is: it stands where the body will be in the middle of its time there. */
  const foot = ({ home: [hx, hy], delay }) => {
    const stands = (k) => { const t = begins + clamp(k < 0 ? 0 : k + delay + (1 + gait.swing) / 2, 0, cycles) * cycle; const [x, y] = place(t); return [x + hx * sideAt(t), y + hy]; };
    return times.map((t) => {
      const p = clamp((t - begins) / cycle, 0, cycles) - delay;
      const k = Math.floor(p);
      const u = clamp((p - k) / gait.swing);
      const [a, b] = [stands(k - 1), stands(k)];
      const high = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / 6) * gait.high * Math.sin(Math.PI * u);
      return `${number(a[0] + (b[0] - a[0]) * smooth(u))} ${number(a[1] + (b[1] - a[1]) * smooth(u) - high)}`;
    });
  };
  const feet = (isFar) => walker.feet.filter((one) => one.isFar === isFar).map((one) => `<g>${runs('translate', foot(one), length, since)}${one.art}</g>`).join('');
  const places = times.map((t) => place(t).map(number).join(' '));
  // Twice in each round of its feet the body goes up a little, or it leans over the foot that it stands on.
  const waves = (size) => Array.from({ length: 9 }, (_, i) => number(size * Math.sin((i / 8) * 2 * Math.PI)));
  const repeats = `repeatCount="${cycles}"`;
  const sways = walker.sway
    ? runs('rotate', waves(walker.sway), cycle, since - begins, repeats)
    : runs('translate', ['0 0', '0 -.7', '0 -1.2', '0 -.7', '0 0'], cycle / 2, since - begins, `repeatCount="${cycles * 2}"`);
  const isTurning = new Set(facing).size > 1;
  const turned = (markup) => (walker.sway ? markup : `<g transform="scale(${facing[0]} 1)">${isTurning ? runs('scale', facing.map((v) => `${+v.toFixed(2)} 1`), length, since) : ''}${markup}</g>`);
  const looks = walker.sway ? runs('translate', facing.map((v) => `${number(-2.6 * v)} 0`), length, since) : '';
  const shadow = `<g>${runs('translate', places, length, since)}<ellipse cy="1" rx="${walker.shade}" ry="${walker.shade * 0.38}" fill="url(#shade)"/></g>`;
  const body = (markup) => `<g>${runs('translate', places, length, since)}<g>${sways}${turned(markup)}</g></g>`;

  // At both ends it changes between its feet and how it lies or sits.
  const ends = length - RISES;
  const [shown, shownAt, tall, tallAt] = [[from ? 0 : 1], [0], [from ? '1 .62' : '1 1'], [0]];
  if (from) { shown.push(0, 1); shownAt.push(0.06, 0.18); tall.push('1 .62', '1 1.05', '1 1'); tallAt.push(0.1, 0.38, 0.5); }
  if (to) { shown.push(1, 0); shownAt.push(ends + 0.3, ends + 0.42); tall.push('1 1', '1 .62', '1 .62'); tallAt.push(ends + 0.06, ends + 0.4, length); }
  shown.push(to ? 0 : 1); shownAt.push(length);
  if (!to) { tall.push('1 1'); tallAt.push(length); }
  const [x0, y0] = place(0), [x1, y1] = place(length);
  /** Growing from the floor under its feet, which are in one place at the beginning and in another at the end. */
  const upright = (markup) => {
    if (!from && !to) return markup;
    const half = ((begins + walks / 2) / length).toFixed(4);
    const jumps = (type, a, b) => `<animateTransform attributeName="transform" type="${type}" values="${a};${b}" keyTimes="0;${half}" calcMode="discrete" dur="${+length.toFixed(3)}s" begin="${(-since).toFixed(2)}s" fill="freeze"/>`;
    const [a, b] = [[x0, y0], [x1, y1]].map((p) => p.map(number));
    return `<g opacity="${from && since < 0.1 ? 0 : 1}">${fades(shown, shownAt, length, since)}<g>${jumps('translate', a.join(' '), b.join(' '))}<g>${grows(tall, tallAt, length, since)}<g>${jumps('translate', a.map((v) => -v).join(' '), b.map((v) => -v).join(' '))}${markup}</g></g></g></g>`;
  };
  const rests = (how, isEnd) => {
    if (!how) return '';
    const [x, y] = (isEnd ? [x1, y1] : [x0, y0]).map(number);
    const [seen, when] = isEnd ? [[0, 0, 1, 1], [0, ends + 0.16, ends + 0.32, length]] : [[1, 1, 0, 0], [0, 0.16, 0.32, length]];
    const [size, sizeAt] = isEnd ? [['1 1.16', '1 1.16', '1 .96', '1 1'], [0, ends + 0.14, ends + 0.4, length]] : [['1 1', '1 .96', '1 1.16', '1 1.16'], [0, 0.1, 0.34, length]];
    return `<g opacity="${isEnd ? 0 : 1}">${fades(seen, when, length, since)}<g transform="translate(${x} ${y})"><g>${grows(size, sizeAt, length, since)}<g transform="translate(${-x} ${-y})">${pet(how === 'sits', kind, coat, { place: at(isEnd ? length : 0), isBare: true })}</g></g></g></g>`;
  };
  return wrap(`<defs>${SHADES(coat)}</defs>${upright(`${shadow}${feet(true)}${body(walker.behind ?? '')}${body(walker.body(looks))}${feet(false)}${walker.head ? body(walker.head) : ''}`)}${rests(from, false)}${rests(to, true)}`);
}

const slides = (values, more) => `<animateTransform attributeName="transform" type="translate" values="${values}" ${more}/>`;
/** A dog from the street that comes in out of the rain. Its fur is wet. */
const WET = { fur: ['#a98d6c', '#866b4e', '#54402e'], stripes: '#54402e', paws: '#cbb89c' };
export const wetDog = {
  /** Seconds that it shakes itself. */
  shaking: 2.6,
  walks: (way, since) => walkingPet(way, since, 'dog', WET),
  shakes: (place) => {
    const shiver = `<animateTransform attributeName="transform" type="rotate" values="0;${Array(7).fill('-9;9').join(';')};0" dur="0.9s" begin="0.35s;1.45s"/>`;
    const drops = Array.from({ length: 14 }, (_, i) => {
      const [turn, far] = [(i / 14) * Math.PI * 2, 24 + (i % 3) * 9];
      const [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far * 0.6 - 18].map((v) => v.toFixed(1));
      const time = `dur="0.6s" begin="${(0.45 + (i % 5) * 0.12).toFixed(2)}s;${(1.55 + (i % 5) * 0.12).toFixed(2)}s" fill="freeze"`;
      return `<g opacity="0"><animate attributeName="opacity" values="0;1;0" ${time}/>${slides(`0 -16;${x} ${y}`, time)}<circle r="${1.2 + (i % 3) * 0.4}" fill="#cfe6f2" stroke="#8fb3c6" stroke-width=".4"/></g>`;
    }).join('');
    return pet(true, 'dog', WET, { place, jump: shiver, above: drops });
  },
  /** It sits and gets warm. */
  sits: (place) => pet(true, 'dog', WET, { place, above: [-6, 5].map((x, i) => `<g opacity="0"><animate attributeName="opacity" values="0;.5;0" dur="3.2s" begin="${i * 1.4}s" repeatCount="indefinite"/>${slides(`${x} -36;${x + 4} -58`, `dur="3.2s" begin="${i * 1.4}s" repeatCount="indefinite"`)}<path d="M0 0q-2.500-3.500 0-7t0-7" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></g>`).join('') }),
};
