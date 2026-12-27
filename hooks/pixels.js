// The café for terminals: one room seen from the front, as pixel art. Each character is two
// square pixels, one above the other, in colours that are drawn for this size: so few pixels
// need a picture of their own, and the one of the desktop app made small shows nothing.
// Names, signs and the board over the bar are real letters.

import { isSimple, t as say } from './language.js';
import { design, fur, isCalm, isQuiet, outfit, tinted } from './design.js';
import { at, WIDTH } from './plan.js';
import { skyOf } from './things.js';

/** The room is drawn for so many pixels. In a larger panel it gets wider and higher, and from twice the size on each pixel does. */
const LEAST = [64, 44];
/** A terminal shows only so many colours beside each other well, and nobody needs a café that fills a whole screen. */
const MOST = [190, 60];
/** Nothing is there: the ground of the terminal. */
const NONE = 0x01000000;

/** How many columns and rows the café gets of the ones there are. */
export function sizeOf(columns, rows) {
  const wide = Math.min(columns, MOST[0]);
  return { columns: wide, rows: Math.max(8, Math.min(rows, MOST[1], Math.ceil(wide * 0.6))) };
}

const parsed = new Map();
const number = (hex) => {
  if (!parsed.has(hex)) parsed.set(hex, parseInt(hex.slice(1), 16));
  return parsed.get(hex);
};
const each = (colour, to) => [16, 8, 0].reduce((all, by, i) => all | (Math.max(0, Math.min(255, Math.round(to((colour >> by) & 255, i)))) << by), 0);
const mixed = (a, b, share) => { const [from, to] = [number(a), number(b)]; return each(from, (v, i) => v + (((to >> (16 - i * 8)) & 255) - v) * share); };
/** How dark each of red, green and blue gets where no lamp shines. */
const DARK = [0.62, 0.68, 0.5];

/** A picture of coloured pixels. What `shines` (1) is as bright in the dark as by day, and people (2) are half as dark as the room. */
class Canvas {
  constructor(wide, high) {
    Object.assign(this, { wide, high, colour: new Uint32Array(wide * high), shines: new Uint8Array(wide * high) });
  }

  copy(from) {
    this.colour.set(from.colour);
    this.shines.set(from.shines);
  }

  put(x, y, colour, shines = 0) {
    if (x < 0 || y < 0 || x >= this.wide || y >= this.high) return;
    this.colour[y * this.wide + x] = typeof colour === 'string' ? number(colour) : colour;
    this.shines[y * this.wide + x] = shines;
  }

  box(x, y, wide, high, colour, shines) {
    for (let v = y; v < y + high; v++) for (let u = x; u < x + wide; u++) this.put(u, v, colour, shines);
  }

  /** Makes what is there darker, as a shadow does. */
  shade(x, y, much = 0.3) {
    if (x < 0 || y < 0 || x >= this.wide || y >= this.high) return;
    const i = y * this.wide + x;
    this.colour[i] = each(this.colour[i], (v) => v * (1 - much));
  }

  /** A picture in letters, each of which has a colour in `inks`. With `isApart` it has a dark edge that sets it apart from what is behind it. */
  sprite(rows, x, y, inks, { isApart = false, isTurned = false, shines = 0 } = {}) {
    const inkAt = (u, v) => { const row = rows[v]; return row && u >= 0 && u < row.length ? inks[row[isTurned ? row.length - 1 - u : u]] : undefined; };
    const wide = Math.max(...rows.map((row) => row.length));
    if (isApart) {
      for (let v = -1; v < rows.length; v++) {
        for (let u = -1; u <= wide; u++) if (!inkAt(u, v) && (inkAt(u - 1, v) || inkAt(u + 1, v) || inkAt(u, v + 1))) this.shade(x + u, y + v, 0.42);
      }
    }
    for (let v = 0; v < rows.length; v++) for (let u = 0; u < wide; u++) if (inkAt(u, v)) this.put(x + u, y + v, inkAt(u, v), shines);
  }
}

// ---------- people ----------

const HEAD = [
  '..HHHHH..',
  '.HHHHHHH.',
  'HHHHHHHHH',
  'HHHHHHHHH',
  'HHHSHHSHH',
  'HSSSSSSSH',
  'HSSSSSSSH',
  '.SSSSSSS.',
  '..SSSSS..',
];
const BODY = ['...TTT...', '..TTTTT..', '.TTTTTTT.', '.TTTTTTT.'];
const LEGS = [['..PP.PP..', '..PP.PP..', '..OO.OO..'], ['..PP.PP..', '..PP.OO..', '..OO.....'], ['..PP.PP..', '..PP.PP..', '..OO.OO..'], ['..PP.PP..', '..OO.PP..', '.....OO..']];
const darker = (hex, much = 0.22) => `#${each(number(hex), (v) => v * (1 - much)).toString(16).padStart(6, '0')}`;

/**
 * Somebody from the head to the waist. `x` and `y` are the upper left corner of their head, which is nine pixels wide.
 * @param side -1 or 1 if they look to the left or the right
 */
function person(canvas, look, x, y, { side = 0, isBlinking = false, legs = null } = {}) {
  const inks = { H: look.hair, S: look.skin, T: look.shirt, P: '#54444a', O: '#211a18', A: look.apron, K: look.cap, k: look.cap && darker(look.cap, 0.3), B: look.band ?? look.phones ?? look.bow };
  const rows = [...HEAD, ...BODY, ...(legs === null ? [] : LEGS[legs])];
  const set = (u, v, ink) => { rows[v] = rows[v].slice(0, u) + ink + rows[v].slice(u + ink.length); };
  if (look.cap) { set(0, 0, '..KKKKK..'); set(0, 1, '.KKKKKKK.'); set(0, 2, 'KKKKKKKKK'); set(0, 3, 'kkkkkkkkk'); }
  if (look.phones) { set(2, 0, 'BBBBB'); for (const v of [4, 5, 6]) { set(0, v, 'B'); set(8, v, 'B'); } }
  if (look.band) set(1, 2, 'BBBBBBB');
  // Long hair falls on the shoulders.
  if (look.bow) for (const v of [7, 8, 9, 10]) { set(0, v, 'H'); set(8, v, 'H'); }
  if (look.apron) { set(3, 10, 'AAA'); set(2, 11, 'AAAAA'); set(2, 12, 'AAAAA'); }
  if (look.band) canvas.sprite(['.HH.', 'HhHH', 'HHHH', '.HH.'], x + 6, y - 2, { ...inks, h: mixed(look.hair, '#ffffff', 0.25) }, { isApart: true, shines: 2 });
  canvas.sprite(rows, x, y, inks, { isApart: true, shines: 2 });
  if (look.bow) canvas.sprite(['B.B', 'BBB', 'B.B'], x + 6, y - 1, inks, { shines: 2 });
  for (const eye of [2, 6]) {
    const across = x + eye + side;
    if (isBlinking) canvas.put(across, y + 6, darker(look.skin, 0.45), 2);
    else canvas.box(across, y + 5, 1, 2, '#2a1a18', 2);
    canvas.put(x + eye + (eye < 4 ? -1 : 1) + side, y + 7, mixed(look.skin, '#e2705f', 0.55), 2);
  }
  // The neck is in the shade of the head.
  if (!look.bow) canvas.box(x + 3, y + 9, 3, 1, darker(look.shirt, 0.18), 2);
}
/** Everybody blinks at times of their own. */
const blinks = (t, seat) => (t + seat * 1.37) % (4.1 + seat * 0.23) < 0.2;

/** The mug, and what rises from it. */
function mug(canvas, x, y, t) {
  canvas.sprite(['WWW', 'WWWw', 'WWW'].slice(1), x, y, { W: '#fffaf0', w: '#d9cbb8' });
  const up = Math.floor(t * 2.5) % 4;
  canvas.put(x + 3 + (up % 2), y - 1 - (up > 1), mixed('#fffaf0', '#c9a98a', 0.35));
}

// ---------- the pets ----------

const PET = {
  cat: ['D.....D', 'DFDDDFD', 'FFFFFFF', 'FEFFFEF', 'FFPNPFF', '.FPPPF.', '.FFFFF.', '.PPFPP.'],
  dog: ['.FFFFF.', 'DFFFFFD', 'DEFFFED', 'DFPNPFD', '.FPPPF.', '.FFFFF.', '.FPPPF.', '.PP.PP.'],
  penguin: ['..FFF..', '.FFFFF.', '.EPFPE.', '.PPOPP.', 'FFPPPFF', 'F.PPP.F', '..PPP..', '.OO.OO.'],
  bean: ['..FFF..', '.FFDFF.', 'FFDFFFF', 'FEFDFEF', 'FFFFDFF', 'FFFDFFF', '.FFDFF.', '.DD.DD.'],
};
function pet(canvas, kind, x, y, t, isAsleep) {
  const { fur: [light, middle, dark], paws } = fur();
  const inks = { F: middle, D: dark, P: paws, N: '#7a3a34', O: '#ef9a3c', E: isAsleep || blinks(t, 9) ? dark : '#1d1413' };
  if (kind === 'penguin') inks.E = isAsleep || blinks(t, 9) ? paws : '#1d1413';
  if (kind === 'cat' || kind === 'dog') {
    const up = isAsleep ? 0 : Math.round(Math.sin(t * (kind === 'dog' ? 7 : 1.7)));
    canvas.put(x + 7, y + 6, middle); canvas.put(x + 8, y + 5 + Math.max(0, up), middle); canvas.put(x + 8, y + 4 + Math.max(0, up), light);
  }
  for (let u = 0; u < 8; u++) canvas.shade(x + u, y + 8, 0.25);
  canvas.sprite(PET[kind], x, y, inks, { isApart: true });
}

// ---------- what stands in the room ----------

const TREE = ['.....Y.....', '....GGG....', '...GGGGG...', '....GGG....', '...GGGGG...', '..GGGGGGG..', '...GGGGG...', '..GGGGGGG..', '.GGGGGGGGG.', '..GGGGGGG..', '.GGGGGGGGG.', 'GGGGGGGGGGG', '....BBB....', '....BBB....'];
const THINGS = {
  tree(canvas, x, y, t) {
    canvas.sprite(TREE, x - 5, y - 13, { G: '#3f7050', B: '#8a5a3c' }, { isApart: true });
    [[0, 3], [-2, 5], [2, 6], [0, 8], [-3, 9], [3, 10], [-1, 11], [4, 12]].forEach(([u, v], i) => canvas.put(x + u, y - 14 + v, ['#ffd978', '#ff8a6a', '#9fe3d8'][(Math.floor(t / 1.2) + i) % 3], 1));
    canvas.put(x, y - 13, '#ffe9a0', 1);
  },
  pumpkins(canvas, x, y, t) {
    const one = (u, v) => canvas.sprite(['..g..', '.OoO.', 'OOoOO', 'OOoOO', '.OoO.'], u, v, { O: '#e08632', o: '#c26a20', g: '#6f7f48' }, { isApart: true });
    one(x - 4, y - 8);
    one(x - 1, y - 4);
    for (const [u, v] of [[0, -2], [2, -2], [0, 0], [1, 0], [2, 0]]) canvas.put(x + u, y + v - 0, Math.floor(t * 3) % 5 ? '#ffd978' : '#ffb84e', 1);
  },
  cake(canvas, x, y, t) {
    canvas.sprite(['.....', '.WWW.', 'WRWRW', 'RRRRR', 'WWWWW', '.bbb.', '..b..', '..b..', '.bbb.'], x - 2, y - 8, { W: '#fffaf0', R: '#e79a92', b: '#8a5a3c' }, { isApart: true });
    canvas.put(x, y - 9, '#fffaf0'); canvas.put(x, y - 10, Math.floor(t * 5) % 3 ? '#ffd978' : '#ff9a4e', 1);
  },
  plant(canvas, x, y) {
    canvas.sprite(['..g...G..', '.gG.g.GG.', '..GGgGG..', 'gG.GGG.Gg', '.GGgGgGG.', '...GGG...', '..RRRRR..', '..RRRRR..', '...rrr...'], x - 4, y - 8, { G: '#4f7a4c', g: '#6f9a58', R: tinted('#d9866a', 'soft'), r: tinted('#b56a50', 'soft') }, { isApart: true });
  },
};

/** The wood of the furniture, from the light top to the dark foot. */
const WOOD = ['#c98d5c', '#9c6642', '#7a4c32', '#553424'];

/** What one sees through the window, at a place of the pane from 0 to 1. */
function sky(canvas, [x, y, wide, high], theme, isDay, t, isRaining) {
  const { sky: [top, low], ground: [near, far], flies } = skyOf(theme, isDay ? 'day' : 'night');
  for (let v = 0; v < high; v++) canvas.box(x, y + v, wide, 1, mixed(top, low, Math.floor((v / high) * 4) / 4), 1);
  const [cx, cy] = [x + Math.round(wide * 0.74), y + 3];
  const lit = (u, v, colour) => { if (u >= x && v >= y && u < x + wide && v < y + high) canvas.put(u, v, colour, 1); };
  const inside = (u) => x + (((Math.round(u) - x) % wide) + wide) % wide;
  if (!isDay) for (let i = 0; i < Math.round(wide / 3); i++) if (Math.sin(t * 0.8 + i * 2.1) > -0.6) lit(x + ((i * 11 + 2) % wide), y + ((i * i * 3 + i) % Math.max(1, high - 5)), mixed(top, '#fff6d8', 0.75));
  if (theme === 'space') {
    canvas.sprite(['..MMM..', '.MMMMm.', 'rrrrrrr', '.MMMmm.', '..Mmm..'], cx - 3, cy - 2, { M: '#ffcf9a', m: '#c8688a', r: '#f0bd84' }, { shines: 1 });
  } else if (!isRaining || !isDay) {
    const round = isDay ? '#ffe08a' : '#ffeec4';
    canvas.sprite(isDay || theme !== 'matcha' && theme !== 'lavender' ? ['.MM.', 'MMMM', 'MMMM', '.MM.'] : ['.MM.', 'MM..', 'MM..', '.MM.'], cx - 2, cy - 2, { M: round }, { shines: 1 });
  }
  const hill = isDay ? mixed(near, far, 1) : mixed(near, '#ffffff', 0.06);
  if (theme === 'neon') {
    for (let i = 0, u = x; u < x + wide; i++) {
      const [across, tall] = [4 + ((i * 7) % 3), 4 + ((i * 5) % 6)];
      for (let a = 0; a < across; a++) for (let b = 0; b < tall; b++) lit(u + a, y + high - 1 - b, a % 2 && b % 2 && (a * 3 + b * 5 + i) % 4 ? (['#ffd98a', '#7fe3e8', '#ff9ad0'])[(a + b + i + Math.floor(t / 3)) % 3] : i % 2 ? '#37366a' : '#23264e');
      u += across + 1;
    }
  } else if (theme === 'ocean') {
    for (let v = 0; v < 4; v++) for (let u = 0; u < wide; u++) lit(x + u, y + high - 1 - v, (u + v * 3 + Math.floor(t * 1.5)) % 7 < 2 && v < 3 ? mixed(isDay ? '#5f9fc4' : '#1f4260', '#ffffff', 0.35) : isDay ? '#5f9fc4' : '#1f4260');
  } else {
    for (let u = 0; u < wide; u++) {
      const up = 2 + Math.round(1.4 * Math.sin(u * 0.23 + 1) + 0.6);
      for (let v = 0; v < up; v++) lit(x + u, y + high - 1 - v, hill);
    }
    const crown = { sakura: '#f0a0b6', autumn: '#d9772f', terracotta: '#8a9a45', matcha: '#74863a', lavender: '#8a6cc4' }[theme] ?? '#4f7d63';
    const leaves = isDay ? crown : darker(crown, 0.45);
    for (const share of [0.14, 0.42, 0.93]) {
      const u = x + Math.round(share * wide), v = y + high - 3;
      if (['winter', 'newyear', 'midnight'].includes(theme)) [[0, 5], [0, 4], [1, 3], [0, 2], [1, 1], [2, 0]].forEach(([half, b]) => { for (let a = -half; a <= half; a++) lit(u + a, v - b, leaves); });
      else { [[1, 5], [2, 4], [2, 3], [1, 2]].forEach(([half, b]) => { for (let a = -half; a <= half; a++) lit(u + a, v - b, leaves); }); lit(u, v - 1, '#6b4632'); lit(u, v, '#6b4632'); }
    }
  }
  if (theme === 'newyear' && !isDay) {
    for (const i of [0, 1]) {
      const [age, nth] = [(t * 0.5 + i * 0.5) % 1, Math.floor(t * 0.5 + i * 0.5)];
      const [u, v] = [x + 3 + ((nth * 7 + i * 5) % Math.max(1, wide - 6)), y + 3 + (nth % 2)];
      if (age < 0.7) for (let k = 0; k < 8; k++) lit(u + Math.round(Math.cos(k * 0.785) * age * 5), v + Math.round(Math.sin(k * 0.785) * age * 4), mixed(['#ffd98a', '#ff9ab4', '#9fe3d8'][nth % 3], top, age));
    }
  }
  const falls = isRaining ? '#cfe6f2' : { snow: '#ffffff', pink: '#f7b3c6' }[flies] ?? (theme === 'autumn' ? '#e8a63c' : null);
  if (falls) {
    for (let i = 0; i < Math.round(wide / (isRaining ? 2.5 : 4)); i++) {
      const down = (t * (isRaining ? 9 + (i % 3) : 1.4 + (i % 3) * 0.4) + i * 3.7) % (high + 2);
      const u = inside(x + i * (isRaining ? 2.6 : 4.3) + (isRaining ? 0 : Math.sin(t * 0.9 + i) * 1.4));
      lit(u, y + Math.floor(down), falls);
      if (isRaining) lit(u, y + Math.floor(down) - 1, falls);
    }
  }
}

const SIGNS = {
  // In so few pixels all work looks the same.
  work: { words: (seconds) => ['•  ', '•• ', '•••', ' ••', '  •', '   '][Math.floor(seconds * 4) % 6], ink: '#6b4a37', paper: '#fffaf0' },
  waiting: { words: () => (isSimple(say('I need you!')) ? say('I need you!') : '! ! !'), ink: '#6b3410', paper: '#ffd98a' },
  done: { words: () => '✓', ink: '#ffffff', paper: '#6f9468' },
  failed: { words: () => '✗', ink: '#ffffff', paper: '#a9543c' },
};
/** A cup in a bubble. It says that somebody has finished a while ago, and no letter of a terminal does. */
const COFFEE = ['WWWWWWWWW', 'WWWsWsWWW', 'WWbbbbbWW', 'WWbbbbWbW', 'WWWbbbbWW', 'WWWWWWWWW', '...WWW...', '....W....'];
const RESTS = new Set(['idle', 'done', 'coffee']);

/** The café at one moment, for one size and one light: `day`, `dusk` or `night`. */
export class Pixels {
  constructor(light, { columns, rows }) {
    Object.assign(this, { light, columns, rows });
    this.scale = Math.max(1, Math.floor(Math.min(columns / LEAST[0], (rows * 2) / LEAST[1])));
    const { scale } = this;
    const wide = Math.ceil(columns / scale), all = Math.ceil((rows * 2) / scale);
    // Names stand in whole rows of the terminal, so everything stands on an even one. A panel that is too low shows the floor and not the ceiling.
    const high = Math.max(LEAST[1], all + (all % 2));
    this.cut = high - all;
    this.canvas = new Canvas(wide, high);
    this.room = new Canvas(wide, high);
    this.cells = new Uint32Array(columns * rows * 3);
    this.places(wide, high);
    this.furnish();
  }

  /** Where everything stands. */
  places(wide, high) {
    // Whoever sits in front stands on the last row, and those behind them so far up that nobody covers a name.
    const [front, back] = [high - 1, high - 21 - Math.floor((high - LEAST[1]) / 5) * 2];
    const wall = back - 4, bar = Math.max(16, Math.min(30, Math.round(wide * 0.3)));
    const petWide = Math.min(16, Math.max(10, Math.round(wide * 0.19)));
    const pitch = (wide - petWide) / 4;
    const inFront = [0, 1, 2, 3].map((i) => Math.round(pitch * (i + 0.5)));
    const [from, to] = [wide < 58 ? 9 : 19, wide - bar - 1];
    const behind = [0.27, 0.77].map((share) => Math.round(from + (to - from) * share));
    this.seats = [[inFront[0], front], [inFront[1], front], [inFront[2], front], [behind[0], back], [behind[1], back], [inFront[3], front]].map(([x, y]) => ({ x, y }));
    Object.assign(this, { front, back, wall, bar: { x: wide - bar, wide: bar, y: back }, door: { x: 1, y: wall }, spot: { x: 14, y: back }, table: Math.max(9, Math.min(14, Math.floor(pitch) - 2)), pets: { x: wide - petWide + Math.round((petWide - 8) / 2) - 1, y: front - 9 } });
    this.window = { x: 11, y: Math.max(3, wall - 16 - Math.floor((wall - 19) / 2)), wide: wide - bar - 14, high: Math.min(12, wall - 7) };
    this.lamps = [[7, back - 8, 17], [this.bar.x + Math.round(bar * 0.45), this.back - 14, 17], [Math.round((from + to) / 2), this.back - 10, 20], [inFront[1], front - 12, 15], [inFront[3], front - 12, 15]];
    this.candle = [this.seats[0].x + 2, front - 9, 17];
  }

  /** Everything that never moves. */
  furnish() {
    const { room, wall, bar, door, window: pane } = this, { wide, high } = room;
    const [soft, hard] = [(hex) => tinted(hex, 'soft'), (hex) => tinted(hex, 'hard')];
    room.box(0, 0, wide, wall, '#ecd6b0');
    // The panel along the wall, and the floor of boards.
    room.box(0, wall - 6, wide, 6, hard('#a9b48c'));
    room.box(0, wall - 6, wide, 1, hard('#c0c9a6'));
    for (let x = 3; x < wide; x += 5) room.box(x, wall - 5, 1, 4, hard('#96a279'));
    room.box(0, wall - 1, wide, 1, WOOD[1]);
    for (let y = wall; y < high; y++) {
      const row = Math.floor((y - wall) / 3);
      for (let x = 0; x < wide; x++) room.put(x, y, (y - wall) % 3 === 2 || (x + row * 7) % 17 === 0 ? '#b98253' : row % 2 ? '#cf9a68' : '#cb9461');
    }
    room.box(0, wall, wide, 1, '#a5714a');
    // The rug of the pet.
    const [cx, cy, rx, ry] = [this.pets.x + 4, high - 3.5, Math.round((wide - this.pets.x + 4) / 2), 4.2];
    for (let y = high - 9; y < high; y++) for (let x = 0; x < wide; x++) { const d = Math.hypot((x - cx) / rx, (y + 0.5 - cy) / ry); if (d < 1) room.put(x, y, d > 0.78 ? soft('#f0c4ae') : soft('#d9866a')); }
    // The window has curtains.
    room.box(pane.x - 1, pane.y - 1, pane.wide + 2, pane.high + 2, WOOD[1]);
    room.box(pane.x - 2, pane.y + pane.high + 1, pane.wide + 4, 1, WOOD[0]);
    // A shelf with cups and jars over the bar.
    for (const y of [this.back - 16, this.back - 11]) {
      room.box(bar.x + 1, y, bar.wide - 2, 1, WOOD[1]);
      for (let i = 0, x = bar.x + 2; x < bar.x + bar.wide - 3; i++, x += 3) {
        const jar = ['#fffaf0', soft('#d9866a'), hard('#7f8f68'), '#e0a24a'][(i * 3 + y) % 4];
        room.box(x, y - 2 + (i % 2), 2, 2 - (i % 2), jar);
      }
    }
    // The door frame, and a mat before it.
    room.box(door.x - 1, door.y - 16, 10, 16, WOOD[3]);
    room.box(door.x, door.y + 1, 8, 1, soft('#b56a50'));
  }

  /** The door: closed, or with the evening behind it and the leaf at the side. */
  drawDoor(isOpen, isDay) {
    const { canvas, door: { x, y } } = this, { sky: [, low] } = skyOf(design().colours, isDay ? 'day' : 'night');
    if (isOpen) {
      canvas.box(x, y - 15, 8, 15, number(low), 1);
      canvas.box(x, y - 15, 2, 15, tinted('#a85c42', 'soft'));
      return;
    }
    canvas.box(x, y - 15, 8, 15, tinted('#b5664a', 'soft'));
    canvas.box(x + 1, y - 14, 6, 6, tinted('#8f4c36', 'soft'));
    canvas.box(x + 2, y - 13, 4, 4, number(low), 1);
    canvas.box(x + 1, y - 6, 6, 4, tinted('#a35a40', 'soft'));
    canvas.put(x + 6, y - 7, '#f0c46a');
  }

  drawBar(t, barista, plays) {
    const { canvas, bar: { x, y, wide } } = this;
    // The barista goes to and fro behind it.
    const share = Math.max(0, Math.min(1, (barista.y + 7.4) / 2.7));
    const room = wide - 9 - 7;
    person(canvas, outfit(), x + 1 + Math.round(Math.max(0, room) * share), y - 21, { isBlinking: blinks(t, 7), side: barista.isBrewing ? 1 : 0 });
    canvas.box(x - 1, y - 8, wide + 1, 1, WOOD[0]);
    canvas.box(x - 1, y - 7, wide + 1, 1, WOOD[2]);
    canvas.box(x, y - 6, wide, 6, tinted('#a9b48c', 'hard'));
    for (let u = x + 2; u < x + wide; u += 4) canvas.box(u, y - 6, 1, 5, tinted('#8c9870', 'hard'));
    canvas.box(x, y - 1, wide, 1, WOOD[3]);
    for (let u = x - 1; u < x + wide; u++) canvas.shade(u, y, 0.3);
    // The machine, with a light that burns while it runs.
    const m = x + wide - 7;
    canvas.sprite(['wwwwwww', 'RRRRRRR', 'RRRRRlR', 'dd.d.dd', 'dd.c.dd', 'ddddddd'], m, y - 14, { w: '#fffaf0', R: tinted('#d9866a', 'soft'), l: barista.isBrewing ? '#ffe08a' : '#8a4a38', d: '#5d5560', c: '#fffaf0' }, { isApart: true });
    if (barista.isBrewing) {
      canvas.put(m + 3, y - 11, '#4a2412');
      for (const i of [0, 1]) canvas.put(m + 2 + i * 2, y - 16 - (Math.floor(t * 4 + i) % 3), '#fffaf0');
    }
    // The record player, and a note while it plays.
    canvas.sprite(['.kkk.', 'bbbbb'], x, y - 10, { k: '#26201f', b: '#a9623f' });
    canvas.put(x + 1 + (plays ? Math.floor(t * 3) % 3 : 1), y - 10, '#e0a24a');
    if (plays) { const up = Math.floor(t * 2) % 5; canvas.sprite(['.n', 'nn'], x - 3 + (up % 2), y - 13 - up, { n: '#fff3dc' }, { isApart: true }); }
  }

  /** Somebody at their table, with the laptop or a cup. */
  drawSeat(there, seat, t) {
    const { canvas } = this, { x, y } = this.seats[seat], half = this.table >> 1;
    const still = isCalm();
    const { visit, state, look } = there;
    const isDown = t >= visit.seated - 0.8 && t < (visit.packing ?? Infinity) + 0.8;
    const isAtRest = RESTS.has(state);
    if (isDown) {
      const works = !isAtRest && state !== 'waiting' && state !== 'failed';
      const bob = !still && Math.floor((t + seat * 0.6) / (works ? 0.9 : 1.7)) % 2;
      // Now and then a sip.
      const sips = isAtRest && !still && (t + seat * 2.3) % 7 < 1.6;
      canvas.sprite(['PPPPPPP', '.PP.PP.', '.PP.PP.', '.OO.OO.'], x - 3, y - 3, { P: '#54444a', O: '#211a18' });
      person(canvas, look, x - 4, y - 18 + bob, { isBlinking: blinks(t, seat) || sips, side: 0 });
      if (sips) canvas.sprite(['WWW', 'WWW'], x - 1, y - 11 + bob, { W: '#fffaf0' });
      else if (isAtRest) mug(canvas, x + 2, y - 7, still ? 0 : t);
      if (!isAtRest) {
        const types = works && !still ? Math.floor(t * 6 + seat) % 2 : 0;
        canvas.put(x - 4, y - 6 - types, look.skin);
        canvas.put(x + 4, y - 7 + types, look.skin);
        canvas.sprite(['ggggggg', 'GGGGGGG', 'GGGoGGG'], x - 3, y - 8, { g: '#c9d0d8', G: '#8b95a3', o: '#fff3c4' }, { isApart: true });
      }
    }
    this.drawTable(x, y, half);
    if (isDown && state === 'coffee' && !isQuiet()) canvas.sprite(COFFEE, x - 4, y - 27, { W: '#fffaf0', b: '#8a5a3c', s: '#c9b49a' }, { shines: 1 });
  }

  drawTable(x, y, half) {
    const { canvas } = this;
    canvas.box(x - half, y - 5, half * 2 + 1, 1, WOOD[0]);
    canvas.box(x - half, y - 4, half * 2 + 1, 1, WOOD[2]);
    for (const u of [x - half + 1, x + half - 1]) canvas.box(u, y - 3, 1, 4, WOOD[2]);
    for (let u = x - half + 2; u < x + half - 1; u++) for (let v = y - 3; v <= y; v++) canvas.shade(u, v, v < y - 1 ? 0.12 : 0.26);
  }

  /** Where somebody is between the door and their table: `{ x, y, side, step }`. */
  walks(there, seat, t) {
    const { visit } = there, to = this.seats[seat], isBehind = to.y === this.back;
    const isGoing = t >= (visit.packing ?? Infinity) + 0.8;
    if (!isGoing && t >= visit.seated - 0.8) return null;
    const [x, y] = [this.door.x + 4, this.door.y + 1];
    const aisle = this.back + 2;
    const points = isBehind ? [[x, y], [x, y + 1], [to.x, y + 1], [to.x, to.y - 1]] : [[x, y], [x, aisle], [to.x, aisle], [to.x, to.y - 1]];
    const long = points.slice(1).map(([a, b], i) => Math.abs(a - points[i][0]) + Math.abs(b - points[i][1]));
    const all = long.reduce((sum, v) => sum + v, 0);
    const share = isGoing ? 1 - (t - visit.packing - 0.8) / Math.max(0.1, visit.end - visit.packing - 0.8) : (t - visit.start) / Math.max(0.1, visit.seated - 0.8 - visit.start);
    let left = Math.max(0, Math.min(1, share)) * all, i = 0;
    while (i < long.length - 1 && left > long[i]) left -= long[i++];
    const [a, b] = points[i], [c, d] = points[i + 1];
    const across = Math.sign(c - a) * left, down = Math.sign(d - b) * left;
    return { x: Math.round(a + across), y: Math.round(b + down), side: Math.sign(c - a) * (isGoing ? -1 : 1), step: Math.floor(share * all * 0.5 + 400) % 4 };
  }

  /**
   * @param t seconds on the clock of the scene
   * @param more what the guests are called (`names`), how far the lights are down (`dim`, 0 to 1), whether only the lamp
   *   at the quiet table burns (`isQuiet`), what is `special` today, whether a record `plays` and whether it is `isRaining`
   * @returns the cells of a `Raster`, in base64
   */
  draw(scene, t, { names = [], dim = 0, isQuiet: isLow = false, special = null, plays = false, isRaining = false } = {}) {
    const { canvas, window: pane, back } = this, still = isCalm(), time = still ? 0 : t, isDay = this.light === 'day';
    canvas.copy(this.room);
    sky(canvas, [pane.x, pane.y, pane.wide, pane.high], design().colours, isDay, time, isRaining);
    for (let x = pane.x + Math.round(pane.wide / 3); x < pane.x + pane.wide - 3; x += Math.round(pane.wide / 3)) canvas.box(x, pane.y, 1, pane.high, WOOD[1]);
    for (const x of [pane.x, pane.x + pane.wide - 2]) { canvas.box(x, pane.y, 2, pane.high, tinted('#d9866a', 'soft')); canvas.box(x + 1, pane.y, 1, pane.high, tinted('#c27258', 'soft')); }
    // Small lamps on a string.
    for (let x = 1, i = 0; x < canvas.wide; x += 3, i++) {
      const isOn = still || Math.floor(time * 0.8 + i * 0.37) % 4;
      canvas.put(x, this.cut + (i % 2), isOn ? '#ffe3a0' : '#c99a58', isOn ? 1 : 0);
    }
    const isIn = (there) => there && there.visit.start <= t && there.visit.end > t;
    this.drawDoor(scene.guests.some((there) => there?.visit.passages.some(([from, to]) => t > from - 0.3 && t < to + 0.5)), isDay);
    const walkers = scene.guests.flatMap((there, seat) => { const on = isIn(there) && this.walks(there, seat, t); return on ? [{ ...on, look: there.look }] : []; });
    const walk = ({ x, y, side, step, look }) => { for (let u = -3; u <= 3; u++) canvas.shade(x + u, y, 0.3); person(canvas, look, x - 4, y - 15, { side, legs: step }); };
    const barista = scene.round.pose(t - scene.round.from);
    this.drawBar(time, barista, plays);
    for (const one of walkers.filter(({ y }) => y < back)) walk(one);
    if (canvas.wide >= 58) THINGS[special ?? 'plant'](canvas, this.spot.x, this.spot.y, time);
    for (const seat of [3, 4]) if (isIn(scene.guests[seat])) this.drawSeat(scene.guests[seat], seat, t); else this.drawTable(this.seats[seat].x, back, this.table >> 1);
    const dog = scene.dogAt(t);
    if (dog) {
      const x = Math.round((at(dog.x, dog.y)[0] / WIDTH) * canvas.wide + dog.shake / 3);
      canvas.sprite(PET.dog, x - 3, back - 4 - (dog.step !== null && dog.step > 0.5 ? 1 : 0), { F: '#866b4e', D: '#54402e', P: '#a98d6c', N: '#1d1413', E: '#1d1413' }, { isApart: true, isTurned: dog.side < 0 });
    }
    pet(canvas, design().pet, this.pets.x, this.pets.y, time, isLow);
    for (const one of walkers.filter(({ y }) => y >= back).sort((a, b) => a.y - b.y)) walk(one);
    for (const seat of [1, 2, 5, 0]) if (isIn(scene.guests[seat])) this.drawSeat(scene.guests[seat], seat, t); else this.drawTable(this.seats[seat].x, this.front, this.table >> 1);
    this.lightUp(dim, isLow);
    this.encode();
    this.letters(scene, t, { names, isQuiet: isLow });
    return base64(new Uint8Array(this.cells.buffer));
  }

  /** The light of the lamps, which falls off in a few steps, and the dark around it. */
  lightUp(dim, isQuiet) {
    const { canvas } = this, { wide, high, colour, shines } = canvas;
    const least = isQuiet ? 1.25 : Math.max({ day: 0, dusk: 0.3, night: 0.52 }[this.light], Math.min(1, dim) * 0.95);
    if (!least) return;
    const key = `${least} ${isQuiet}`;
    if (this.lit?.key !== key) {
      const lamps = isQuiet ? [this.candle] : [...this.lamps, this.candle];
      const steps = Uint8Array.from({ length: wide * high }, (_, i) => {
        const [x, y] = [i % wide, Math.floor(i / wide)];
        const near = Math.max(0, ...lamps.map(([a, b, r]) => 1 - Math.hypot(x - a, y - b) / r));
        return Math.max(0, Math.round(least * (1 - Math.min(1, near * 1.5)) * 14));
      });
      this.lit = { key, steps };
    }
    for (let i = 0; i < colour.length; i++) {
      const dark = this.lit.steps[i] / 14;
      if (!dark || (shines[i] === 1 && !isQuiet && dim < 0.5)) continue;
      colour[i] = each(colour[i], (v, k) => v * (1 - DARK[k] * Math.min(1.3, dark) * (shines[i] ? 0.5 : 1)));
    }
  }

  /** Two pixels, one above the other, in each character. */
  encode() {
    const { canvas, scale, columns, rows, cells, cut } = this;
    const colourAt = (x, y) => canvas.colour[Math.min(canvas.high - 1, Math.floor(y / scale) + cut) * canvas.wide + Math.floor(x / scale)];
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++, i += 3) {
        const [upper, lower] = [colourAt(column, row * 2), colourAt(column, row * 2 + 1)];
        cells[i] = upper === lower ? 0x20 : 0x2580;
        cells[i + 1] = upper;
        cells[i + 2] = lower;
      }
    }
  }

  letters(scene, t, { names, isQuiet }) {
    const { seats, table, bar, scale } = this;
    if (!isQuiet) this.write(' core caffè ', bar.x + bar.wide / 2, bar.y - 3, { ink: '#ffe9c4', paper: '#5f3d2b' });
    // Whoever needs the user comes last, so that no other sign covers theirs.
    const order = [...scene.guests.keys()].sort((a, b) => (scene.guests[a]?.state === 'waiting') - (scene.guests[b]?.state === 'waiting'));
    for (const seat of order) {
      const there = scene.guests[seat], { x, y } = seats[seat];
      if (!there || there.visit.start > t || there.visit.seated - 0.8 > t || t > (there.visit.packing ?? Infinity)) continue;
      const name = names[seat];
      const most = Math.max(5, (table >> 1) * 2 * scale - 1);
      if (name && isSimple(name)) this.write(` ${[...name].length > most ? `${[...name].slice(0, most - 1).join('')}…` : name} `, x + 0.5, y - 3, { ink: '#fff3dc', paper: isQuiet && seat ? '#1d1512' : '#4a2f22' });
      const sign = SIGNS[there.state] ?? (!RESTS.has(there.state) ? SIGNS.work : null);
      // At the quiet table only somebody who needs the user has one.
      if (sign && (!isQuiet || there.state === 'waiting')) this.write(` ${sign.words(isCalm() ? 0.5 : t + seat * 0.7)} `, x + 0.5, y - 21, sign);
    }
  }

  /** Real letters over the picture, around a place in it. */
  write(words, x, y, { ink, paper }) {
    const letters = [...words].slice(0, this.columns);
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(((y - this.cut) * this.scale) / 2)));
    const start = Math.max(0, Math.min(this.columns - letters.length, Math.round(x * this.scale - letters.length / 2)));
    letters.forEach((letter, i) => this.cells.set([letter.codePointAt(0), number(ink), number(paper)], (row * this.columns + start + i) * 3));
  }
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  const out = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out.push(LETTERS[n >> 18] + LETTERS[(n >> 12) & 63] + (i + 1 < bytes.length ? LETTERS[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? LETTERS[n & 63] : '='));
  }
  return out.join('');
}
