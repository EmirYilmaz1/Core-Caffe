// The jar of beans on the bar, and what one sees when it is empty: the board at the door,
// guests who chat, and the truck that brings new beans. The truck is modelled in art/cafe.py.

import { fit, widthOf } from './language.js';
import { at as spot, BAR, DOOR, SEATS, WIDTH } from './plan.js';
import { balloon, HEART, wrap } from './scenery.js';

const n = (v) => +v.toFixed(1);
const at = (...point) => spot(...point).map(n);

// ---------- the jar ----------

const JAR = [2.5, -5.88, 0.86];
/** The inside of the glass, and how high the beans can lie in it. */
const GLASS = 'M-7.500-17.500C-8.300-16.500-8.300-3-7.300-1.200-5 1.600 5 1.600 7.300-1.200 8.300-3 8.300-16.500 7.500-17.500Z';
const HIGH = 16;

/** A jar with `left` percent of its beans. */
export function jar(left) {
  const [x, y] = at(...JAR);
  const top = -(HIGH * left) / 100;
  const bean = (dx, dy, turn, fill) => `<ellipse cx="${dx}" cy="${n(dy)}" rx="2.100" ry="1.400" transform="rotate(${turn} ${dx} ${n(dy)})" fill="${fill}"/>`;
  const heap = Array.from({ length: 26 }, (_, i) => bean(-6 + ((i * 4.7) % 12), 0.5 + ((i * 1.9) % (HIGH + 1)), (i * 67) % 180, ['#7a4a2c', '#4a2918', '#8a5836'][i % 3])).join('');
  const beans = left > 0 ? `<g clip-path="url(#glass)"><g transform="translate(0 ${n(top)})"><path d="M-9 0Q0-3 9 0V${HIGH + 4}H-9Z" fill="#5b3420"/>${heap}</g></g>` : '';
  return wrap(`<defs><clipPath id="glass"><path d="${GLASS}"/></clipPath></defs><ellipse cx="${x + 1}" cy="${y}" rx="11" ry="5" fill="#3b2113" opacity=".24"/><g transform="translate(${x} ${y})">`
    + `<path d="${GLASS}" fill="#fff8ea" fill-opacity=".5"/>${beans}<path d="${GLASS}" fill="none" stroke="#fffdf5" stroke-width="1.100" stroke-opacity=".9"/><path d="M-5-15V-4" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".65"/>`
    + `<path d="M-6.500-20.500V-17.500C-6.500-15.800 6.500-15.800 6.500-17.500V-20.500Z" fill="#b98352"/><ellipse cy="-20.500" rx="6.500" ry="2.600" fill="#d8a670"/></g>`);
}
export const jarBox = (() => { const [x, y] = at(...JAR); return [x - 16, y - 30, x + 16, y + 8]; })();

// ---------- while there are no beans ----------

const BOARD_AT = [(DOOR.left + DOOR.right) / 2, 0, DOOR.top + 0.1];
/** A board at the door: why the café is quiet, and when it goes on. */
export function closedBoard(words, time) {
  const [x, y] = at(...BOARD_AT);
  const lines = [[fit(words, 12.5, 104), 12.5, 15.5, '#ffe9c9'], [fit(time, 11, 104), 11, 30, '#ffd9a0']];
  const half = Math.max(34, ...lines.map(([label, size]) => widthOf(label, size) / 2 + 9));
  const text = lines.map(([label, size, down, fill]) => `<text y="${down}" font-size="${size}" font-weight="700" font-family="system-ui, 'Segoe UI', sans-serif" text-anchor="middle" fill="${fill}">${label}</text>`).join('');
  return wrap(`<g transform="translate(${x} ${y - 12})"><g><path d="M-14 0 0-13 14 0" fill="none" stroke="#f0dcb4" stroke-width="1.400"/><circle cy="-13" r="1.800" fill="#f0dcb4"/><rect x="${n(-half)}" width="${n(2 * half)}" height="37" rx="5" fill="#8c4327" stroke="#f0dcb4" stroke-width="1.600"/>${text}</g></g>`);
}

/** Two who chat: guests on their seats, or a guest and the barista. */
export const chatPlaces = (seated) => {
  const seats = [...seated].sort((a, b) => a - b);
  const pair = [[0, 2], [1, 3], [4, 5]].find((two) => two.every((seat) => seated.has(seat))) ?? [seats[0] ?? null, seats[1] ?? null];
  return pair.map((seat) => (seat === null ? at(...BAR.counter, 1.62) : at(SEATS[seat].x, SEATS[seat].y, SEATS[seat].hips + 1.12)));
};
const TOPICS = [
  [-6, 0, 6].map((dx) => `<circle cx="${dx}" cy="-12" r="2.300" fill="#6b4a37"/>`).join(''),
  `<path transform="translate(0 -12.500) scale(1.150)" d="${HEART}" fill="#d9674f"/>`,
];
export function chatter([x, y], topic) {
  return wrap(`<g transform="translate(${x} ${y - 4})"><path d="${balloon(17)}" fill="#fffaf0"/>${TOPICS[topic]}</g>`);
}

// ---------- new beans ----------

/** How long the truck is there, in seconds, and when somebody rings the bell. */
export const DELIVERY = 14, BELL = 3;
/** Where it unloads. */
const TRUCK = [4.75, -11.1];

/** The truck at the house. */
export function delivery(svg) {
  const scale = WIDTH / /viewBox="0 0 ([\d.]+)/.exec(svg)[1];
  const [x, y] = at(...TRUCK);
  return wrap(`<ellipse cx="${x + 2}" cy="${y + 4}" rx="70" ry="34" transform="rotate(-30 ${x} ${y})" fill="#1d0f08" opacity=".22"/><g transform="scale(${scale})">${svg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')}</g>`);
}
