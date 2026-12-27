// The same films as in ink.js, but short: for the café behind the conversation, which moves
// only as long as all of it is one single drawing of a limited length. Movements are a little
// less precise here, and nothing is written twice: what gets in front of something else on the
// way has a second place in the order and shows in one of them at a time.

import { shift, stretches, thin } from './ink.js';
import { HEIGHT, hole, WIDTH } from './plan.js';
import { BALL, GROUND, headSize } from './rig.js';

/** Moving numbers are written in quarters of a pixel: hardly any of them needs a third digit. */
export const UNIT = 4;
/** How far, in pixels, a movement may be off. Feet hardly matter, and a face is small. */
const SLACK = [[/^(leg|shoe|skin|shadow)/, 2.2], [/^(body|apron|bib|eye|cheek|mouth|fringe|cup|lock|lid|base)/, 1.2], [/^arm/, 1.5], [/./, 0.7]];
const slackOf = (key) => SLACK.find(([name]) => name.test(key))[1];
/** Shorter than this, in seconds, nobody sees what covers what. */
const BLINK = 0.3;

const short = (value, digits = 3) => `${+value.toFixed(digits)}`.replace(/^(-?)0\./, '$1.');

/** The markup as it is `seconds` after it has begun. */
export function goneOn(markup, seconds) {
  if (!(seconds > 0.02)) return markup;
  return markup.replace(/<(animate\w*|set)\b[^>]*>/g, (tag) => {
    const long = Number(/ dur="([\d.]+)s"/.exec(tag)?.[1] ?? 0);
    const begins = (/ begin="([^"]*)"/.exec(tag)?.[1] ?? '0s').split(';').map((v) => parseFloat(v) - seconds);
    // One that is over before the beginning would count for nothing: it ends right then.
    const round = tag.includes('"indefinite"') && long ? begins.map((v) => -(((-v % long) + long) % long)) : tag.includes('"freeze"') && long ? begins.map((v) => Math.max(v, 0.02 - long)) : begins;
    const begin = ` begin="${round.map((v) => `${+v.toFixed(2)}s`).join(';')}"`;
    const bare = tag.replace(/ begin="[^"]*"/, '');
    return begin === ' begin="0s"' ? bare : bare.replace(/\/?>$/, (end) => `${begin}${end}`);
  });
}

/** When a film is on: `length` seconds, again and again from `phase` on, or once. */
export class Reel {
  constructor(length, { loops = true, phase = 0, loose = 1, now = 0 } = {}) {
    Object.assign(this, { length, loops, phase, loose, now });
  }
  get timing() {
    return `dur="${short(this.length, 2)}s"${this.phase ? ` begin="-${short(this.phase, 2)}s"` : ''} ${this.loops ? 'repeatCount="indefinite"' : ''}`.trimEnd();
  }
  /** What is there without the animation: how it begins, or how it ends if it is over at some time. */
  rests(all) {
    return this.loops ? all[0] : all.at(-1);
  }
}

/** The values of a movement, with their times unless they are evenly spread, whichever is shorter. */
function written(frames, slack, text) {
  const last = frames.length - 1;
  const kept = thin(frames, slack);
  const times = kept.map((i) => short(i / last)).join(';');
  const some = ` keyTimes="${times}" values="${kept.map((i) => text(frames[i])).join(';')}"`;
  for (let count = Math.max(2, kept.length - 1); count <= last; count++) {
    const spots = Array.from({ length: count + 1 }, (_, i) => Math.round((i * last) / count));
    const even = ` values="${spots.map((i) => text(frames[i])).join(';')}"`;
    if (even.length >= some.length) break;
    if (frames.every((v, i) => {
      const t = (i * count) / last, a = Math.min(count - 1, Math.floor(t));
      return v.every((n, k) => Math.abs(n - frames[spots[a]][k] - (frames[spots[a + 1]][k] - frames[spots[a]][k]) * (t - a)) <= slack * 1.3);
    })) return even;
  }
  return some;
}

function track({ key, put, sways }, frames, reel) {
  const fixed = [], moving = [];
  for (const { attribute, type, from, to, slack, text } of put) {
    const numbers = frames.map((v) => v.slice(from, to));
    const write = text ? (v) => text(v, UNIT) : ((v) => v.map((n) => Math.round(n * UNIT)).join(' ').replaceAll(' -', '-'));
    const loose = reel.loose * slackOf(key) * (type === 'rotate' ? 3 : slack ? 1.3 : 1);
    const middle = numbers[0].map((_, k) => (Math.max(...numbers.map((v) => v[k])) + Math.min(...numbers.map((v) => v[k]))) / 2);
    const isStill = numbers.every((v) => v.every((n, k) => Math.abs(n - middle[k]) <= loose));
    const first = write(isStill ? middle : reel.rests(numbers));
    fixed.push(type ? `${type}(${first})` : first);
    if (isStill) {
      if (type === 'translate' && put.length > 1) moving.push({ type, first });
      continue;
    }
    const name = type ? `animateTransform attributeName="transform" type="${type}"${type === 'rotate' ? ' additive="sum"' : ''}` : `animate attributeName="${attribute}"`;
    moving.push(`<${name}${written(numbers, loose, write)} ${reel.timing}/>`);
  }
  if (sways) moving.push(goneOn(`<animateTransform attributeName="transform" type="translate" additive="sum" values="${sways[0].map(([x, y]) => `${x * UNIT} ${y * UNIT}`).join(';')}" dur="${sways[1]}s" repeatCount="indefinite"/>`, reel.now));
  // Animations of a transform take the place of the attribute, unless they are added to it.
  const isAdded = put[0].attribute !== 'transform' || moving.every((tag) => typeof tag !== 'string' || tag.includes('additive'));
  const motion = moving.flatMap((tag) => (typeof tag === 'string' ? [tag] : isAdded || moving.length === 1 ? [] : [`<animateTransform attributeName="transform" type="${tag.type}" values="${tag.first}" ${reel.timing}/>`])).join('');
  return [`${put[0].attribute}="${fixed.join('')}"`, moving.some((tag) => typeof tag === 'string') ? motion : ''];
}

/** One order that holds all of `next` as well, and where each of them is in it. */
function merged(order, next) {
  const table = Array.from({ length: order.length + 1 }, () => new Uint16Array(next.length + 1));
  for (let i = order.length - 1; i >= 0; i--) for (let j = next.length - 1; j >= 0; j--) table[i][j] = order[i].name === next[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out = [], used = [];
  let [i, j] = [0, 0];
  while (i < order.length || j < next.length) {
    if (i < order.length && j < next.length && order[i].name === next[j]) { out.push(order[i++]); used.push(out.at(-1)); j++; }
    else if (j === next.length || (i < order.length && table[i + 1][j] >= table[i][j + 1])) out.push(order[i++]);
    else { out.push({ name: next[j++], shown: [] }); used.push(out.at(-1)); }
  }
  return [out, used];
}

/** Shows something only in some of the time: `shown` is a list of [from, to] between 0 and 1. */
function display(shown, reel) {
  const all = [];
  for (const [from, to] of shown) (all.at(-1) && from - all.at(-1)[1] < 1e-6 ? (all.at(-1)[1] = to) : all.push([from, to]));
  if (all.length === 1 && all[0][0] <= 0 && all[0][1] >= 1) return '';
  const steps = [];
  if (all[0][0] > 0) steps.push([0, 'none']);
  for (const [from, to] of all) { steps.push([from, 'inline']); if (to < 1) steps.push([to, 'none']); }
  return `<animate attributeName="display" calcMode="discrete" values="${steps.map(([, v]) => v).join(';')}" keyTimes="${steps.map(([t]) => short(t)).join(';')}" ${reel.timing}/>`;
}
/** A group that shows only in some of the time: what `display` gave, and its content. */
const staged = (show, markup) => `<g${show.includes('repeatCount') || !/none" keyTimes/.test(show) ? '' : ' display="none"'}>${show}${markup}</g>`;

const isOver = (item) => (item.over ? '^' : '');

/** The same item for someone whose place is `base`: every number of a line is a point, others begin with one. */
const beside = (item, [x, y]) => ({ ...item, v: item.v.map((n, i) => (item.path || i < 2 ? n - (i % 2 ? y : x) : n)) });

/**
 * Everything that `frames` show, spread evenly over the time of `reel`. With a `base`, a place for
 * each frame, everything but what `stays` is drawn next to that and goes along with it.
 */
function draw(all, reel, stock, base = null) {
  if (base && all.some(({ items }) => items.some(({ stays }) => stays))) {
    const [here, there] = [true, false].map((is) => all.map((frame) => ({ clip: is ? null : frame.clip, items: frame.items.filter(({ stays }) => Boolean(stays) === is) })));
    return draw(here, reel, stock) + draw(there, reel, stock, base);
  }
  const frames = base ? all.map((frame, i) => ({ ...frame, items: frame.items.map((item) => beside(item, base[i])) })) : all;
  const last = frames.length - 1;
  let parts = stretches(frames).map(({ from, clip, frames: own }) => ({ from, clip, items: own[0] }));
  parts = parts.filter(({ from }, i) => i === 0 || ((parts[i + 1]?.from ?? last) - from) / last * reel.length >= BLINK || i === parts.length - 1);
  // What lies over the furniture comes after everything else, and nothing cuts it off.
  let order = [];
  parts.forEach((part, i) => {
    const span = [i ? part.from / last : 0, i === parts.length - 1 ? 1 : parts[i + 1].from / last];
    const names = [...part.items.values()].sort((a, b) => Boolean(a.over) - Boolean(b.over) || a.near - b.near).map((item) => item.key + isOver(item));
    const [all, used] = merged(order, names);
    order = all;
    for (const slot of used) slot.shown.push(span);
  });
  const places = new Map();
  for (const { name } of order) { const key = name.replace('^', ''); places.set(key, (places.get(key) ?? 0) + 1); }
  const known = new Map();
  /** An item in all frames. Where it is not there it stays as it was before. */
  const momentsOf = (key) => {
    const all = frames.map(({ items }) => items.find((item) => item.key === key));
    let now = all.find(Boolean);
    return all.map((item) => (now = item ?? now));
  };
  let defs = '';
  const put = (slots) => {
    const groups = [];
    for (const { name, shown } of slots) {
      const key = name.replace('^', '');
      if (!known.has(key)) known.set(key, drawItem(momentsOf(key), reel, stock, places.get(key)));
      const { first, again, more } = known.get(key);
      if (more) { defs += more; known.get(key).more = ''; }
      const show = display(shown, reel);
      if (groups.at(-1)?.show === show) groups.at(-1).markup += again ?? first;
      else groups.push({ show, markup: again ?? first });
    }
    return groups.map(({ show, markup }) => (show ? staged(show, markup) : markup)).join('');
  };
  const goes = base ? track({ key: 'place', put: shift }, base, reel) : null;
  const along = (markup) => (goes && markup ? `<g ${goes[0]}>${goes[1]}${markup}</g>` : markup);
  const under = along(put(order.filter(({ name }) => !name.endsWith('^'))));
  const over = along(put(order.filter(({ name }) => name.endsWith('^'))));
  // A clip lies still, so it is outside of what goes along.
  return (defs && `<defs>${defs}</defs>`) + cutOff(under, parts, last, reel, stock) + over;
}

/** Cuts off what is behind furniture, in the part of the time when it is. */
function cutOff(markup, parts, last, reel, stock) {
  const [spans, cuts] = [parts.map(({ from }, i) => [i ? from / last : 0, i === parts.length - 1 ? 1 : parts[i + 1].from / last]), new Map()];
  parts.forEach(({ clip }, i) => { for (const cut of clip ? [...clip.hidden, ...(clip.isOutside ? ['door'] : [])] : []) cuts.set(cut, [...(cuts.get(cut) ?? []), spans[i]]); });
  return [...cuts].reduce((all, [cut, shown]) => `<g clip-path="url(#${stock.cut(cut, shown, reel)})">${all}</g>`, markup);
}

function drawItem(moments, reel, stock, places) {
  const isTwice = places > 1;
  const [first] = moments;
  const [fixed, moving] = track(first, moments.map(({ v }) => v), reel);
  if (first.path) {
    const styles = first.path.flatMap((css) => stock.style(css));
    const line = `${first.more ?? ''}${fixed}`;
    const each = styles.map((name) => `<path class="${name}" ${line}/>`).join('');
    if (!moving && !isTwice && (styles.length === 1 || line.length < 40)) return { first: each };
    if (styles.length === 1 && !isTwice) return { first: each.replace('/>', `>${moving}</path>`) };
    const id = stock.name();
    const path = `<path id="${id}" ${line}>${moving}</path>`;
    let uses = styles.map((name) => `<use href="#${id}" class="${name}"/>`).join('');
    if (places > 1 && uses.length * (places - 1) > 28 + 23 * places) {
      const all = stock.name();
      return { more: `${path}<g id="${all}">${uses}</g>`, again: `<use href="#${all}"/>` };
    }
    return isTwice ? { more: path, again: uses } : { first: `<defs>${path}</defs>${uses}` };
  }
  const art = first.art ? `<use ${stock.art(first.art)}/>` : '';
  const content = first.items ? draw(moments, reel, stock) : '';
  if (!isTwice) return { first: moving || content ? `<g ${fixed}>${moving}${art}${content}</g>` : art.replace('/>', ` ${fixed}/>`) };
  const id = stock.name();
  return { more: `<g id="${id}" ${fixed}>${moving}${art}${content}</g>`, again: `<use href="#${id}"/>` };
}

/**
 * `length` seconds of what `at(seconds)` draws, as markup in quarters of a pixel: again and again
 * from `phase` on, or once. It is looked at so many times a second (`rate`), and may be `loose`.
 * `base(seconds)` is the place of someone who walks.
 */
export function cast(at, length, stock, { loops = true, phase = 0, rate = 10, loose = 1, base = null } = {}) {
  const count = Math.max(2, Math.round(length * rate));
  const frames = Array.from({ length: count + 1 }, (_, i) => at((i * length) / count));
  return draw(frames, new Reel(length, { loops, phase, loose, now: stock.now }), stock, base && frames.map((_, i) => base((i * length) / count)));
}
/** One moment that stays. */
export const pose = (at, time, stock) => draw([at(time), at(time)], new Reel(1, { now: stock.now }), stock);

/** The outline that a figure is cut along. While nothing is in front of it that is all of the picture. */
function cutter({ id, which, shown, reel, isAlways }) {
  const [free, cut] = [`M0 0H${WIDTH}V${HEIGHT}H0Z`, hole(which)];
  const path = (d, motion) => `<clipPath id="${id}"><path transform="scale(${UNIT})" clip-rule="evenodd" d="${d}"${motion ? `>${motion}</path>` : '/>'}</clipPath>`;
  if (isAlways) return path(cut);
  const [, states, times] = /values="([^"]*)" keyTimes="([^"]*)"/.exec(display(shown, reel));
  const values = states.split(';').map((v) => (v === 'none' ? free : cut)).join(';');
  return path(values.slice(values.lastIndexOf(';') + 1), `<animate attributeName="d" calcMode="discrete" values="${values}" keyTimes="${times}" ${reel.timing}/>`);
}

// ---------- what all figures have in common ----------

/** The markup and the styles of all figures, each of them once. */
export class Props {
  /** @param now the time in seconds, for what moves without end */
  constructor(now = 0) {
    this.now = now;
    this.arts = new Map();
    this.styles = new Map();
    this.cuts = new Map();
    this.names = 0;
  }
  /** The same for one figure, whose colours are `look`. */
  of(look) {
    const inks = { s: look.skin, h: look.hair, t: look.shirt, c: look.cap, a: look.apron, p: look.phones };
    return {
      now: this.now,
      // Everybody shares what differs only in one colour. Light and dark lie over that.
      art: (markup) => {
        let colour = '';
        const own = markup.replace(/<(\w+)([^>]*) fill="url\(#([shtcap])\)"([^>]*)\/>/g, (_, tag, before, id, after) => {
          colour = ` fill="${inks[id]}"`;
          return `<${tag}${before}${after}/><${tag}${before} fill="url(#ball)"${after}/>`;
        });
        return `href="#${this.keep(this.arts, own, 'a')}"${colour}`;
      },
      style: (css) => {
        const plain = css.replace(/url\(#([shtcap])\)/g, (_, id) => inks[id]);
        return [plain, ...(plain === css ? [] : [css.replace(/url\(#[shtcap]\)/g, 'url(#ball)').replace(/stroke:[^;]*;stroke-width:[^;]*;stroke-linejoin:round/, 'stroke:none')])].map((one) => this.keep(this.styles, one, 's'));
      },
      cut: (...all) => this.cut(...all),
      name: () => this.name(),
    };
  }
  keep(all, what, letter) {
    if (!all.has(what)) all.set(what, `${letter}${all.size}`);
    return all.get(what);
  }
  name() {
    return `n${this.names++}`;
  }
  cut(which, shown, reel) {
    const show = display(shown, reel);
    const key = `${which} ${show}`;
    if (!this.cuts.has(key)) this.cuts.set(key, { id: `k${this.cuts.size}`, which, shown, reel, isAlways: !show });
    return this.cuts.get(key).id;
  }
  get defs() {
    // What several styles have in common stands there once.
    const users = new Map(), rules = new Map();
    for (const [css, name] of this.styles) {
      const own = css.replace(/([\d.-]+)px/g, (_, n) => `${+(n * UNIT).toFixed(1)}px`);
      for (const part of own.split(';')) users.set(part, [...(users.get(part) ?? []), `.${name}`]);
    }
    for (const [part, names] of users) rules.set(`${names}`, [...(rules.get(`${names}`) ?? []), part]);
    return `<style>${[...rules].map(([names, parts]) => `${names}{${parts.join(';')}}`).join('')}</style>`
      + BALL
      + `<clipPath id="f"><circle r="${headSize(UNIT)}"/></clipPath>${GROUND}`
      + [...this.cuts.values()].map(cutter).join('')
      + [...this.arts].map(([markup, name]) => `<g id="${name}" transform="scale(${UNIT})">${goneOn(markup, this.now).replaceAll(' begin="-0s"', '')}</g>`).join('');
  }
}
