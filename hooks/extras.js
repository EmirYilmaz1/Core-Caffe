// What stands in the café besides its guests, and only at times: the tree of the holidays,
// the pumpkins, the cake, the record player, a cup for whoever comes back, and the light
// that goes down while nobody types. The things are modelled in art/cafe.py.

import { design, outfit } from './design.js';
import { direction, fit, widthOf } from './language.js';
import { at as spot, BAR, DOOR, WIDTH } from './plan.js';
import { wrap } from './scenery.js';

const n = (v) => +v.toFixed(1);
const at = (...point) => spot(...point).map(n);
const GLOW = '<radialGradient id="warm"><stop stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf7d" stop-opacity="0"/></radialGradient>';
const shine = ([x, y], r, strength = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#warm)" opacity="${strength}"/>`;

/** One of the modelled things, with something `under` and `over` it in the units of the picture. */
function dressed(svg, under, over) {
  const scale = /viewBox="0 0 ([\d.]+)/.exec(svg)[1] / WIDTH;
  const layer = (content) => `<g transform="scale(${scale})">${content}</g>`;
  return svg.replace(/^<svg[^>]*>/, (head) => `${head}<defs>${GLOW}</defs>${layer(under)}`).replace(/<\/svg>\s*$/, `${layer(over)}</svg>`);
}

// ---------- the days that are special ----------

/** Where the thing of the season stands, on the floor of the right wing. The same as SPOT in art/cafe.py. */
const SPOT = [10.45, -2.85];
const FRONT = -Math.PI / 4;
const shadow = (rx, ry, [dx, dy] = [0, 0]) => { const [x, y] = at(...SPOT); return `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${rx}" ry="${ry}" fill="#3b2113" opacity=".26"/>`; };

const BAUBLES = [0, 1, 2, 3, 4].flatMap((k) => Array.from({ length: 6 - k }, (_, i) => {
  const [r, turn] = [0.585 * (1 - k * 0.185), FRONT + ((i - (5 - k) / 2) * 2.7) / (6 - k) + (k % 2) * 0.2];
  return [SPOT[0] + r * Math.cos(turn), SPOT[1] + r * Math.sin(turn), 0.34 + k * 0.29];
}));
const SPECIAL = {
  tree: (svg) => dressed(svg, shadow(27, 14, [0, -2]), `<defs><circle id="bauble" r="6.5" fill="url(#warm)" opacity=".55"/></defs>${BAUBLES.map((p) => { const [x, y] = at(...p).map(Math.round); return `<use href="#bauble" x="${x}" y="${y}"/>`; }).join('')}${shine(at(...SPOT, 1.98), 17, 0.9)}`),
  pumpkins: (svg) => { const [x, y] = at(SPOT[0] + 0.12 + 0.27, SPOT[1] - 0.42 - 0.27, 0.27); return dressed(svg, shadow(32, 14, [2, -1]), shine([x, y], 24, 0.75)); },
  cake: (svg) => dressed(svg, shadow(13, 6), bunting() + [-1, 0, 1].map((k) => shine(at(SPOT[0] + k * 0.062, SPOT[1] + k * 0.062, 1.29), 8, 0.85)).join('')),
};
/** Little flags on the wall over the right bench. */
function bunting() {
  const [a, b] = [at(10.1, -0.06, 2.05), at(13.4, -0.06, 2.05)];
  const on = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 9 * Math.sin(t * Math.PI)].map(n);
  const flags = Array.from({ length: 9 }, (_, i) => { const [x, y] = on((i + 0.5) / 9); return `<path d="M${n(x - 4)} ${n(y - 2.3)}L${n(x + 4)} ${n(y + 2.3)}L${x} ${n(y + 10)}Z" fill="${['#d9674f', '#f0c46a', '#8fae88'][i % 3]}"/>`; }).join('');
  return `<path d="M${Array.from({ length: 13 }, (_, i) => on(i / 12).join(' ')).join('L')}" fill="none" stroke="#7a5138" stroke-width=".8"/>${flags}`;
}
export const special = (name, svg) => SPECIAL[name](svg);

/** Day and month out of what somebody has typed, such as `14.03` or `14/3`, as [day, month], or null. */
export function birthdayOf(text) {
  const [, day, month] = /^\s*(\d{1,2})\s*[./\- ]\s*(\d{1,2})\s*\.?\s*$/.exec(text ?? '') ?? [];
  const long = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day >= 1 && day <= long ? [Number(day), Number(month)] : null;
}
/** Which thing stands there on this day: `cake`, `tree`, `pumpkins` or null. */
export function specialOn(now, birthday) {
  const date = new Date(now);
  const [day, month] = [date.getDate(), date.getMonth() + 1];
  if (birthday) {
    const hasLeapDay = new Date(date.getFullYear(), 1, 29).getMonth() === 1;
    const [on, of] = birthday[0] === 29 && birthday[1] === 2 && !hasLeapDay ? [28, 2] : birthday;
    if (day === on && month === of) return 'cake';
  }
  if ((month === 12 && day >= 15) || (month === 1 && day <= 2)) return 'tree';
  return month === 10 && day >= 24 ? 'pumpkins' : null;
}

// ---------- the record player ----------

const PLAYER = [2.47, -7.34, 0.86];
const [discX, discY] = [PLAYER[0] - 0.02, PLAYER[1] + 0.02];
/** What lies flat on the record: a circle there is one in the drawing as well. */
const flat = (content, height = 0.114) => { const [x, y] = at(discX, discY, PLAYER[2] + height); return `<g transform="matrix(37.45 21.91 37.45 -21.9 ${x} ${y})">${content}</g>`; };

/** The record player, with its arm on the record while it `plays`. The notes that rise are in hooks/life.ts. */
export function player(svg, plays) {
  const [x, y] = at(...PLAYER);
  const record = flat('<g fill="none" stroke="#5a4c46" stroke-width=".006"><circle r=".135"/><circle r=".105"/></g><path d="M.03 .14A.143 .143 0 0 0 .1 .1L.06 .06A.085 .085 0 0 1 .02 .083ZM-.03-.14A.143 .143 0 0 0-.1-.1L-.06-.06A.085 .085 0 0 1-.02-.083Z" fill="#8d7a70" opacity=".75"/><circle r=".055" fill="#e0a24a"/><circle cx=".03" r=".012" fill="#7a4a2c"/>');
  const arm = [at(PLAYER[0] + 0.15, PLAYER[1] + 0.15, PLAYER[2] + 0.15), plays ? at(PLAYER[0] + 0.09, PLAYER[1] - 0.02, PLAYER[2] + 0.13) : at(PLAYER[0] + 0.18, PLAYER[1] - 0.1, PLAYER[2] + 0.14)];
  return dressed(svg, `<ellipse cx="${x}" cy="${y}" rx="17" ry="9" fill="#3b2113" opacity=".22"/>`, `${record}<path d="M${arm.map((p) => p.join(' ')).join('L')}" stroke="#f1e4d2" stroke-width="1.300" stroke-linecap="round"/><circle cx="${arm[0][0]}" cy="${arm[0][1]}" r="1.500" fill="#f1e4d2"/>`);
}

// ---------- for whoever comes back ----------

/** A cup that steams on the bar: the work is done. It goes aside for the receipt. */
const cupAt = (isAside) => at(2.5, isAside ? -5.35 : -5, BAR.cloth[2] - 0.02);
export function cup(isAside) {
  const [x, y] = cupAt(isAside);
  const steam = [-1.5, 2].map((dx) => `<path d="M${dx}-12q-2-3 0-5t0-5" fill="none" stroke="#fff" stroke-width="1.200" stroke-linecap="round" opacity=".75"/>`).join('');
  return wrap(`<defs>${GLOW}</defs>${shine([x, y - 8], 24, 0.5)}<g transform="translate(${x} ${y})"><ellipse rx="8" ry="4" fill="#3b2113" opacity=".22"/><ellipse cy="-1" rx="7" ry="3.400" fill="#fffaf0"/><path d="M-4.500-8V-3.500A4.500 2.400 0 0 0 4.500-3.500V-8Z" fill="#fffaf0"/><path d="M4.500-7.200a2.200 2.200 0 0 1 0 4" fill="none" stroke="#fffaf0" stroke-width="1.300"/><ellipse cy="-8" rx="4.500" ry="2.300" fill="#7a4a2c"/>${steam}</g>`);
}

// ---------- opening and closing ----------

/** How long the café takes to open and to close, in seconds. */
export const OPENING = 4.4, CLOSING = 4.6;

/** How large the board over the door is, in metres, and how far it stands off the wall. It has to stay under the edge of the wall, and above the door, or hooks/life.ts opens the door over it. */
const SIGN = { least: 1.06, most: 1.36, tall: 0.35, middle: 2.18, deep: 0.05, letters: 0.235 };
/** The board over the door says that the café is open. It lies on the wall, so its words run along it. */
export function board(words) {
  const { least, most, tall, middle, deep } = SIGN;
  // Long words get smaller letters before any of them goes.
  const size = Math.max(0.17, Math.min(SIGN.letters, (SIGN.letters * (most - 0.24)) / widthOf(words, SIGN.letters)));
  const label = fit(words, size, most - 0.2);
  const half = Math.min(most, Math.max(least, widthOf(label, size) + 0.3)) / 2;
  const [x, high] = [(DOOR.left + DOOR.right) / 2, tall / 2];
  /** Something flat, in metres from the middle of the board, as far off the wall as `off`. */
  const flat = (off, content) => { const [px, py] = at(x, -off, middle); return `<g transform="matrix(37.45 21.91 0 42.95 ${px} ${py})">${content}</g>`; };
  const plate = (inset, round, more) => `<rect x="${(inset - half).toFixed(3)}" y="${(inset - high).toFixed(3)}" width="${(2 * (half - inset)).toFixed(3)}" height="${(tall - 2 * inset).toFixed(3)}" rx="${round}" ${more}/>`;
  const edge = [0.2, 0.4, 0.6, 0.8].map((part) => flat(deep * part, plate(0, 0.07, 'fill="#3f2417"'))).join('');
  return wrap(flat(0, `<g transform="translate(-.03 .06)">${plate(-0.02, 0.09, 'fill="#3b2113" opacity=".2"')}${plate(0, 0.07, 'fill="#3b2113" opacity=".2"')}</g>`) + edge
    + flat(deep, `${plate(0, 0.07, 'fill="#6b4128"')}${plate(0.03, 0.045, 'fill="#f7ead0"')}${plate(0.055, 0.026, 'fill="none" stroke="#c08a5c" stroke-width=".011"')}`
      + `<text y="${(size * 0.33).toFixed(3)}" font-size="${size.toFixed(3)}" font-weight="700" font-family="Georgia, 'Times New Roman', serif" text-anchor="middle" fill="#6b3a22"${direction(label)}>${label}</text>`));
}

// ---------- the bar ----------

/** A round sign on the front of the bar in the colour of the apron. hooks/life.ts sees there what the barista wears. */
export const signOnBar = () => {
  const [x, y] = at(2.8, -5.3, 0.45);
  return wrap(`<g transform="matrix(37.45 -21.9 0 -42.95 ${x} ${y})"><circle cx="-.012" cy="-.02" r=".185" fill="#3b2113" opacity=".22"/><circle r=".18" fill="#f3e6cd"/><circle r=".15" fill="${outfit().apron}"/></g>`);
};

// ---------- the pet ----------

/** The ball next to the pet, in another colour for each of them. hooks/life.ts sees there who lies on the rug. */
export const BALLS = { cat: '#c4574a', dog: '#e2b13c', penguin: '#5b8fc0', bean: '#5fa35a' };
export const ball = () => wrap(`<g transform="translate(488 475.800)"><ellipse cx=".8" cy="3.600" rx="6.600" ry="3" fill="#3b2113" opacity=".25"/><circle r="6" fill="${BALLS[design().pet]}"/><path d="M-5.300-2.800Q0 .6 5.300-2.800" fill="none" stroke="#fff6e4" stroke-width="1.300" opacity=".8"/></g>`);
