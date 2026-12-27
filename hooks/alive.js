// What hooks/life.ts has to know of the café: eight numbers. A new number does not interrupt
// what moves, a new drawing does, so everything that changes often is in here.

import { isQuiet, lights } from './design.js';
import { sceneOf } from './things.js';

/** The signs over the heads, by their number. 0 is an empty seat, 1 somebody without a sign. The first seat is never empty, so there 0 is a coffee. */
const SIGNS = [null, null, 'think', 'write', 'read', 'search', 'run', 'done', 'waiting', 'failed'], KINDS = 10;
/** What falls or flies around the house, by its number. The colours are in hooks/life.ts. */
const FLIES = [undefined, 'snow', 'rain', 'pink', 'green', 'violet', 'gold', 'lime'];
const three = (all, kinds) => all.reduce((sum, value, i) => sum + value * kinds ** i, 0);
const within = (value, low, high) => value >= low && value <= high;

/**
 * Who sits where, and the number of their sign: `{ who, sign, isWaited }`, where the last one says that a new drawing has to come for it.
 * @param seen tells for a seat if its sign shows
 */
export const signsOf = (scene, seen) => scene.guests.map((there, i) => {
  const isWaited = scene.isWaited(i);
  if (!there || there.comes || there.isOut) return { who: null, sign: 0, isWaited };
  // A sign goes in before they get up.
  const isGone = there.packs !== undefined || (there.isLeaving && !['done', 'failed'].includes(there.state));
  return { who: there.who, isWaited, sign: !seen(i) || isGone ? 1 : there.state === 'coffee' && i === 0 ? 0 : Math.max(1, SIGNS.indexOf(there.state)) };
});

/** What lives around the house in a drawing: what falls or flies by day and at night, and whether something stands still there: the lighthouse, or houses and rocks. */
export function aroundOf(theme, now, weather) {
  const all = lights();
  const flies = ['day', 'night'].map((light) => (all.includes(light) ? Math.max(0, FLIES.indexOf(sceneOf(theme, light, now, weather).flies)) : 0));
  return three(flies, 8) + 64 * ['ocean', 'space', 'neon'].includes(theme);
}

/**
 * The app empties what hooks/life.ts keeps whenever it likes once it has got new numbers, and while a number changes nobody
 * knows for a moment what it says. So the signs and who comes or goes never change together: while hooks/ways.js holds them
 * the signs stay as they were when that began, or in the last drawing.
 */
const heldFor = (whole, { era }, isHeld, now) => {
  const { kept, drawnAt } = whole;
  if (!isHeld) whole.kept = null;
  else if (kept?.era !== era || kept.drawnAt !== drawnAt) whole.kept = { era, drawnAt, now };
  return whole.kept?.now ?? now;
};
/** Who is there: what hooks/ways.js tells while somebody comes or goes, and otherwise 128 and a bit for each seat with somebody in it. */
const who = (told, signs) => told || 128 + three(signs.slice(1).map(({ sign }) => +(sign > 0)), 2);

/** Can hooks/life.ts be told of this part of the drawing? If it is too large nothing moves. */
export const isNear = ([x, y, w, h]) => [x, y].every((v) => within(v, -1536, 510)) && [w, h].every((v) => within(v, 2, 2048));

/**
 * @param whole the drawing that shows, see hooks/whole.js
 * @returns the values for hooks/life.ts, or null if the café is too far away for them
 */
export function lifeOf(whole, { scene, now, shot, moment, plays }) {
  const { frame, signs, around, isResting } = whole;
  const [x, y, w, h] = frame;
  if (!isNear(frame)) return null;
  const all = signs.map(({ sign }) => sign), { ways } = scene;
  const { mood, ...seats } = heldFor(whole, ways, ways.holds(scene.at(now)), {
    front: three(all.slice(0, 3), KINDS), back: three(all.slice(3), KINDS), mood: around + 128 * Boolean(plays) + 512 * scene.greeting(now),
  });
  return {
    x, y, w, h, ...seats, mood: mood + 256 * isResting,
    // The app lets a number glide. The lights are the largest part of this one, so that nothing else in it can put them out on its way.
    dim: 256 * (isQuiet() ? (shot.isCalled ? 3 : 2) : shot.isDark || moment?.isClosing ? 1 : 0) + who(ways.told, signs),
  };
}
