// The guests and the barista as moving pictures.

import { host } from './design.js';
import { at as spot, cutFor, obstacles, SEATS } from './plan.js';
import { film, photo, shift } from './ink.js';
import { pose, UNIT } from './lean.js';
import { sit } from './moves.js';
import { axes, from, HOT_CUP, paint, person, shadow, WARM_CUP } from './rig.js';
import { VISITOR_LOOKS } from './visitors.js';

/** How the guest of each seat looks. The user chooses the first one. */
const LOOKS = [
  null,
  { skin: '#c98d62', hair: '#2c2224', shirt: '#c98f7a', band: '#d8ac66' },
  { skin: '#efc09a', hair: '#a8693a', shirt: '#8fa3ad' },
  { skin: '#8d5a3c', hair: '#231a1a', shirt: '#d8ac66', phones: '#f3ead8' },
  { skin: '#f0c7a2', hair: '#4a2f22', shirt: '#7f9484', cap: '#c08a3e' },
  { skin: '#e2ab80', hair: '#3a2a26', shirt: '#8d6f63', phones: '#b9694c' },
];

export const lookOf = (seat) => LOOKS[seat] ?? host();

/** Does someone in this pose sit on their seat? */
export const isSeated = (pose, seat) => pose.z - pose.feet[0][2] < 0.47 && Math.hypot(pose.x - seat.x, pose.y - seat.y) < 0.2;

/** Seconds between two blinks where everybody shares their eyes with others. */
export const BLINKS = [5.6, 6.9];

/** Each moment of someone's visit, for `film` or `cast`: `t` seconds after `now`, in a film of so many seconds. */
function moments(visit, look, now, length, options = {}) {
  const { seat } = visit;
  const isTable = seat.desk > 0.7;
  const mug = seat.mug && spot(...from([seat.x, seat.y, 0], axes(seat.yaw), ...seat.mug));
  const among = obstacles(Array.from({ length: Math.ceil(length * 5) + 1 }, (_, i) => visit.pose(now + i / 5)).map(({ x, y }) => [x, y]));
  return (t) => {
    const pose = visit.pose(now + t);
    const isDown = isSeated(pose, seat);
    const height = isDown ? seat.hips - 0.09 : 0;
    const items = person(look, pose, { isSeated: isDown, blink: options.isLean ? BLINKS[look.shirt.charCodeAt(2) % 2] : 5 + look.shirt.charCodeAt(2) * 0.03, ...options });
    if (!isDown || !isTable) items.unshift(shadow(pose.x, pose.y, height));
    if (mug && !pose.cup) items.push({ key: 'mug', near: -9, v: mug, put: shift, art: options.isLean ? WARM_CUP : HOT_CUP, stays: true });
    return { items, clip: cutFor(pose.x, pose.y, among, pose.over > 0.5) };
  };
}

/**
 * Drawings of what a guest does from `now` on. It repeats if the last thing they do does.
 * With `isStill` it is one drawing of that moment.
 */
export function guest(visit, look, now, isStill = false) {
  const { loop } = visit;
  const start = loop && Math.max(0, loop.start - now);
  const length = loop ? start + loop.length : Math.max(0.1, visit.last - now);
  const at = moments(visit, look, now, length);
  if (isStill) return [photo(at, 0, paint(look))];
  return film(at, length, { loop: loop ? start : undefined, defs: paint(look) });
}

/** What the badge of a guest is, by the place of their look in hooks/life.ts: nobody special or one of the VISITOR_LOOKS, and for Claude what they wear. */
const BADGES = { own: '#ffffff', visitors: ['#ff0000', '#00ff00', '#ffff00', '#0000ff', '#ff00ff', '#00ffff'], main: { cap: '#ffffff', band: '#ff0000', none: '#00ff00', phones: '#ffff00', bow: '#ff00ff' } };
/** Where hooks/life.ts reads the colours of Claude, beside the hips: there they are plain. The same as in `state` there. */
const INKS = [['skin', -2.5, -19], ['hair', 11, -27], ['shirt', -6, -14]];
/**
 * How much slimmer they are than the ones that hooks/life.ts paints over them. They are as tall, because now and then
 * the drawing is alone for a moment, and nobody should shrink then.
 */
const SLIMMER = 0.86;
/** Their head is as wide as it is: hooks/life.ts draws it in under the one that it paints. */
const wide = [...shift, { attribute: 'transform', type: 'scale', from: 2, to: 3, text: ([v]) => `${v} 1` }];

/**
 * A guest in the café that is one single drawing (hooks/whole.js), as markup: they sit there with their hands
 * in the lap. Where hooks/life.ts plays it paints everybody over that, always covers it, and reads from the badge how they look.
 */
export function guestStill(seat, look, props) {
  const { x, y, yaw, hips } = seat;
  const calm = { ...sit(seat, { hasLaptop: false }), lean: 0.02, look: [0, 0.1, 0], left: [0.2, 0.04, hips + 0.1], right: [0.2, -0.04, hips + 0.1], over: 0 };
  const [sx, sy] = spot(x, y, hips);
  const which = VISITOR_LOOKS.indexOf(look);
  const isMain = seat === SEATS[0];
  const mark = isMain ? BADGES.main[Object.keys(BADGES.main).find((wear) => look[wear]) ?? 'none'] : which >= 0 ? BADGES.visitors[which] : BADGES.own;
  const patch = (key, across, up, size, fill) => ({ key, near: 20, v: [sx + across, sy + up], put: shift, art: `<rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="1.5" fill="${fill}"/>` });
  const badge = { ...patch('badge', 0, -11, 6, mark), near: 5 };
  const inks = isMain ? INKS.map(([what, across, up]) => patch(what, across / SLIMMER, up, 5, look[what])) : [];
  const items = person(look, calm, { isSeated: true, isLean: true }).map((item) => (item.key === 'head' ? { ...item, v: [...item.v, +(1 / SLIMMER).toFixed(3)], put: wide } : item));
  const stock = props.of(look);
  const markup = pose(() => ({ items: [...items, badge, ...inks], clip: null }), 0, stock);
  const slim = `<g transform="translate(${+(sx * UNIT).toFixed(1)} 0) scale(${SLIMMER} 1) translate(${+(-sx * UNIT).toFixed(1)} 0)">${markup}</g>`;
  // The table stands in front of them.
  const { hidden } = cutFor(x, y, obstacles([[x, y]]), true);
  return hidden.reduce((all, cut) => `<g clip-path="url(#${stock.cut(cut, [[0, 1]], null)})">${all}</g>`, slim);
}
