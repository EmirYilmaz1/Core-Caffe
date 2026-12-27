// Turns a drawing that changes over time into one SVG that moves by itself.
//
// A drawing at one moment is `{ items, clip }`. An item is `{ key, near, v, put }`:
// `v` holds the numbers that move and `put` says what they move. `art` is markup that
// stays the same, or `path` lists the styles of a line, which is drawn once with each.
// Nearer items cover the others,
// and an item can hold `items` of its own. `clip(markup)` cuts off what stands behind
// furniture, except for items that lie `over` it.

import { cutters, HEIGHT, WIDTH } from './plan.js';

const FPS = 20;
/** How far, in pixels, a movement may be off when some of its moments are left out. */
const SLACK = 0.2;
/** How much nearer an item has to be before the order changes. */
const STICKY = 0.03;

/** Moving numbers are written in tenths of a pixel, which saves the decimal points. */
export const UNIT = 10;
const round = (value) => Math.round(value * UNIT);
const fine = (value) => +value.toFixed(3);

/** Numbers one after the other, without the spaces that a minus makes needless. */
const plain = (v) => v.map(round).join(' ').replaceAll(' -', '-');
/** Each point as the way from the one before, which takes fewer digits. */
const steps = (v, unit = UNIT) => { const p = v.map((n) => Math.round(n * unit)); return `m${p[0]} ${p[1]} ${p.slice(2).map((n, i) => n - p[i]).join(' ')}`.replaceAll(' -', '-'); };

// Ways to move: which numbers go into which attribute.
const translate = { attribute: 'transform', type: 'translate', from: 0, to: 2 };
export const shift = [translate];
/** v is x, y and an angle in degrees. */
export const turn = [translate, { attribute: 'transform', type: 'rotate', from: 2, to: 3, slack: 0.4, text: ([v]) => `${+v.toFixed(1)}` }];
/** v is x, y, x, y… */
export const line = [{ attribute: 'd', from: 0, text: steps }];
export const shape = [{ attribute: 'd', from: 0, text: (v, unit) => `${steps(v, unit)}z` }];
export const rough = [{ ...shape[0], slack: 0.4 }];
/** For the parts of a face, which only move against each other when the head turns. */
export const nudge = [{ ...translate, slack: 0.3 }];

/** Leaves out the moments that lie on a straight line between their neighbours. */
export function thin(frames, slack) {
  const keep = new Set([0, frames.length - 1]);
  const work = [[0, frames.length - 1]];
  while (work.length) {
    const [from, to] = work.pop();
    let worst = slack, middle = -1;
    for (let i = from + 1; i < to; i++) {
      const t = (i - from) / (to - from);
      for (let k = 0; k < frames[i].length; k++) {
        const off = Math.abs(frames[i][k] - frames[from][k] - (frames[to][k] - frames[from][k]) * t);
        if (off > worst) [worst, middle] = [off, i];
      }
    }
    if (middle < 0) continue;
    keep.add(middle);
    work.push([from, middle], [middle, to]);
  }
  return [...keep].sort((a, b) => a - b);
}

/** An item's attributes at the start, and the animations that move them. */
function track(put, frames, clock, loose) {
  const fixed = [], moving = [];
  for (const { attribute, type, from, to, slack: usual = SLACK, text = plain } of put) {
    const slack = usual * loose;
    const numbers = frames.map((v) => v.slice(from, to));
    const first = text(numbers[0]);
    fixed.push(type ? `${type}(${first})` : first);
    const kept = thin(numbers, slack);
    if (kept.length === 2 && numbers.at(-1).every((n, k) => Math.abs(n - numbers[0][k]) < slack)) {
      // A later turn is added to the shift before it, which has to be there.
      if (type === 'translate' && put.length > 1) moving.push(`<animateTransform attributeName="transform" type="translate" values="${first}" ${clock.timing}/>`);
      continue;
    }
    const name = type ? `animateTransform attributeName="transform" type="${type}"${type === 'rotate' ? ' additive="sum"' : ''}` : `animate attributeName="${attribute}"`;
    const values = kept.map((i) => text(numbers[i]));
    const times = kept.map((i) => +clock.time(i / (numbers.length - 1)).toFixed(clock.digits));
    if (times[0] > 0) { times.unshift(0); values.unshift(values[0]); }
    if (times.at(-1) < 1) { times.push(1); values.push(values.at(-1)); }
    moving.push(`<${name} values="${values.join(';')}" keyTimes="${times.map((t) => `${t}`.replace(/^0\./, '.')).join(';')}" ${clock.timing}/>`);
  }
  // Without a movement the empty shift above would be for nothing.
  const isStill = moving.every((tag) => !tag.includes('keyTimes'));
  return [`${put[0].attribute}="${fixed.join('')}"`, isStill ? '' : moving.join('')];
}

const sorted = (items) => [...items.values()].sort((a, b) => a.near - b.near).map(({ key }) => key);

/** Does `order` still draw these items from far to near? */
function holds(order, items) {
  if (order.length !== items.size || !order.every((key) => items.has(key))) return false;
  let nearest = -Infinity;
  for (const key of order) {
    const { near } = items.get(key);
    if (near < nearest - STICKY) return false;
    nearest = Math.max(nearest, near);
  }
  return true;
}

/** Splits a stretch of time where items come, go or change their order, or the clip changes. */
export function stretches(frames) {
  const out = [];
  frames.forEach(({ items: list, clip }, i) => {
    const items = new Map(list.map((item) => [item.key, item]));
    let current = out.at(-1);
    // The very last moment gets no stretch of its own.
    if (current && i === frames.length - 1 && (current.clip !== clip || !holds(current.order, items))) {
      current.frames.push(current.frames.at(-1));
      return;
    }
    if (!current || current.clip !== clip || !holds(current.order, items)) {
      // A stretch lasts until the next one begins.
      current?.frames.push(current.frames.at(-1));
      current = { from: i, clip, order: sorted(items), frames: [] };
      out.push(current);
    }
    current.frames.push(items);
  });
  return out;
}

/** When a drawing moves: from `begin` for `length` seconds, or in every round just a part of it. */
class Clock {
  constructor(begin, length, repeats, range = [0, 1]) {
    Object.assign(this, { begin, length, repeats, range });
  }
  get timing() {
    return `dur="${fine(this.length)}s" begin="${fine(this.begin)}s" ${this.repeats ? 'repeatCount="indefinite"' : 'fill="freeze"'}`;
  }
  get digits() {
    return this.length > 2.5 ? 4 : 3;
  }
  time(t) {
    return this.range[0] + t * (this.range[1] - this.range[0]);
  }
  part(from, to) {
    if (this.repeats) return new Clock(this.begin, this.length, true, [this.time(from), this.time(to)]);
    return new Clock(this.begin + from * this.length, Math.max((to - from) * this.length, 0.001), false);
  }
  /** The same time in every round, and `seconds` more. */
  linger(seconds) {
    return new Clock(this.begin, this.length, true, [this.range[0], Math.min(1, this.range[1] + seconds / this.length)]);
  }
  /** Shows something only during this time. */
  show(isFirst, isLast) {
    if (!this.repeats) return isFirst && isLast ? '' : `<set attributeName="display" to="inline" begin="${fine(this.begin)}s"${isLast ? '' : ` dur="${fine(this.length)}s"`}/>`;
    const from = isFirst ? 0 : +this.range[0].toFixed(4);
    const to = isLast ? 1 : +this.range[1].toFixed(4);
    if (from === 0 && to === 1) return '';
    const steps = [...(from > 0 ? [[0, 'none']] : []), [from, 'inline'], ...(to < 1 ? [[to, 'none']] : [])];
    return `<animate attributeName="display" calcMode="discrete" values="${steps.map(([, v]) => v).join(';')}" keyTimes="${steps.map(([t]) => t).join(';')}" ${this.timing}/>`;
  }
}

/** What stays the same is written once and used by its name. */
export class Stock {
  /** @param {number} loose how much less precise movements may be than usual */
  constructor(loose) {
    this.loose = loose;
    this.arts = new Map();
    this.styles = new Map();
    this.lines = 0;
  }
  art(markup) {
    if (!this.arts.has(markup)) this.arts.set(markup, `a${this.arts.size}`);
    return this.arts.get(markup);
  }
  /** The style of a line, with its measures in pixels. */
  style(css) {
    if (!this.styles.has(css)) this.styles.set(css, `s${this.styles.size}`);
    return this.styles.get(css);
  }
  get defs() {
    const scaled = (css) => css.replace(/([\d.-]+)px/g, (_, n) => `${+(n * UNIT).toFixed(1)}px`);
    return `<style>${[...this.styles].map(([css, name]) => `.${name}{${scaled(css)}}`).join('')}</style>`
      + [...this.arts].map(([markup, name]) => `<g id="${name}" transform="scale(${UNIT})">${markup}</g>`).join('');
  }
}

/** Everything that `frames` show, spread evenly over the time of `clock`. */
function draw(frames, clock, stock) {
  const all = stretches(frames);
  const last = frames.length - 1;
  return all.map(({ from, clip, order, frames: own }, i) => {
    const mine = all.length > 1 ? clock.part(from / last, (all[i + 1]?.from ?? last) / last) : clock;
    const shown = all.length > 1 ? mine.show(i === 0, i === all.length - 1) : '';
    const isOver = (key) => Boolean(own[0].get(key).over);
    const put = (keys) => keys.map((key) => drawItem(own.map((items) => items.get(key)), mine, stock)).join('');
    const under = put(order.filter((key) => !isOver(key)));
    const content = (clip ? clip(under) : under) + put(order.filter(isOver));
    return shown ? `<g display="none">${shown}${content}</g>` : content;
  }).join('');
}

function drawItem(moments, clock, stock) {
  const [first] = moments;
  const [fixed, moving] = track(first.put, moments.map(({ v }) => v), clock, stock.loose);
  if (first.path) {
    const styles = first.path.map((css) => stock.style(css));
    if (styles.length === 1) return `<path class="${styles[0]}" ${fixed}${moving ? `>${moving}</path>` : '/>'}`;
    const id = `l${stock.lines++}`;
    return `<defs><path id="${id}" ${fixed}>${moving}</path></defs>${styles.map((name) => `<use href="#${id}" class="${name}"/>`).join('')}`;
  }
  const content = first.items ? draw(moments, clock, stock) : '';
  return `<g ${fixed}>${moving}${first.art ? `<use href="#${stock.art(first.art)}"/>` : ''}${content}</g>`;
}

/** How long the app makes a drawing: it writes an end tag for each element. */
export const size = (svg) => svg.replace(/<([\w:]+)[^>]*\/>/g, (tag, name) => `${tag}${name}--`).length;
/** The app leaves out longer drawings. There is some room for the frame. */
export const LONGEST = 131072 - 1000;

/** One drawing of some items as they are: the part of the picture that starts at x, y. */
export function still(items, [x, y, wide, high], defs, behind = '') {
  const stock = new Stock(1);
  const body = draw([{ items }, { items }], new Clock(0, 1, false), stock);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${wide} ${high}" width="${wide * 4}" height="${high * 4}"><defs>${defs}${stock.defs}</defs>${behind}<g transform="scale(${1 / UNIT})">${body}</g></svg>`;
}

/** The same as `film` gives, of one moment that stays. */
export function photo(at, time, defs = '') {
  const stock = new Stock(1);
  const moment = at(time);
  const body = draw([moment, moment], new Clock(0, 1, false), stock);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH * 4}" height="${HEIGHT * 4}"><defs>${defs}${stock.defs}${cutters(body, UNIT)}</defs><g transform="scale(${1 / UNIT})">${body}</g></svg>`;
}

/**
 * Drawings, one over the other, of what `at(seconds)` draws for `length` seconds. After
 * that it stays as it is, or goes on from `loop` (a time) again and again. A long loop
 * can be `cut` in two at a time when little moves.
 */
export function film(at, length, { loop, cut, defs = '' } = {}) {
  if (loop === undefined) return pieces(at, 0, length, defs, false);
  // A drawing stays a moment longer than it has to, so that nothing flickers when the next one takes over.
  const intro = loop > 0 ? pieces(at, 0, loop, defs) : [];
  const round = (from, to) => {
    const whole = clip(at, from, to, defs, { round: [loop, length] });
    return size(whole) < LONGEST ? [whole] : [...round(from, (from + to) / 2), ...round((from + to) / 2, to)];
  };
  return [...intro, ...(cut ? [...round(loop, cut), ...round(cut, length)] : round(loop, length))];
}

const LINGER = 0.1;

/** Something that happens once, in as many drawings as it takes. */
function pieces(at, start, end, defs, hides = true) {
  const whole = clip(at, start, end, defs, { hides });
  if (size(whole) < LONGEST) return [whole];
  const middle = (start + end) / 2;
  return [...pieces(at, start, middle, defs), ...pieces(at, middle, end, defs, hides)];
}


function clip(at, start, end, defs, { round = null, hides = false } = {}) {
  const count = Math.max(1, Math.round((end - start) * FPS));
  const frames = Array.from({ length: count + 1 }, (_, i) => at(start + (i * (end - start)) / count));
  const isPart = round && end - start < round[1] - round[0];
  const clock = round ? new Clock(round[0], round[1] - round[0], true).part((start - round[0]) / (round[1] - round[0]), (end - round[0]) / (round[1] - round[0])) : new Clock(start, end - start, false);
  let svg;
  // Long visits do with a little less precision.
  for (const loose of [1, 1.6, 2.5]) {
    const stock = new Stock(loose);
    let body = draw(frames, clock, stock);
    if (isPart) body = `<g display="none">${clock.linger(LINGER).show(false, false)}${body}</g>`;
    const begin = round ? round[0] : start;
    if (begin > 0) body = `<g display="none"><set attributeName="display" to="inline" begin="${fine(begin)}s"/>${body}</g>`;
    if (hides) body = `<g><set attributeName="display" to="none" begin="${fine(end + LINGER)}s"/>${body}</g>`;
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH * 4}" height="${HEIGHT * 4}"><defs>${defs}${stock.defs}${cutters(body, UNIT)}</defs><g transform="scale(${1 / UNIT})">${body}</g></svg>`;
    if (size(svg) < LONGEST) return svg;
  }
  return svg;
}
