// The barista, who never leaves the bar: wipes it, takes a cup to the grinder and the
// machine, waits for the espresso and brings it back.

import { at, BAR, cutFor, obstacles } from './plan.js';
import { outfit } from './design.js';
import { film, shift, photo } from './ink.js';
import { pose as still } from './lean.js';
import { during, ease, mix, pivot, pulse, stand, walk } from './moves.js';
import { BLINKS } from './people.js';
import { CUP, HOT_CUP, paint, person, shadow, WARM_CUP } from './rig.js';

const { PI, sin } = Math;
const TAU = PI * 2;
const GUESTS = 0;
const WALL = PI;

/** A hand on a point of the room, for someone who stands at x, y. */
const onto = ([px, py, pz], [x, y], yaw) => [(px - x) * Math.cos(yaw) + (py - y) * sin(yaw), (y - py) * -Math.cos(yaw) + (x - px) * sin(yaw), pz];

/** Someone who stands and does something: `act(pose, seconds)` changes the pose. */
const work = (spot, yaw, length, act) => ({
  length,
  at: (t) => {
    const pose = stand(...spot, yaw);
    pose.lift += 0.007 * sin((TAU * t) / 3.2);
    act(pose, t);
    return pose;
  },
});

/** Walks somewhere and turns, with the cup in the right hand. */
function go(from, yaw, to, yawThere) {
  const direction = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const steps = walk([from, to]);
  const end = steps.at(steps.length);
  return [pivot(...from, yaw, direction), steps, pivot(end.x, end.y, end.yaw, yawThere)].filter(Boolean).map(({ at: pose, length }) => ({
    length, at: (t) => ({ ...pose(t), right: [0.25, -0.13, 0.83 + (pose(t).z - 0.535)], cup: -1 }),
  }));
}

function wipe(length) {
  return work(BAR.counter, GUESTS, length, (pose, t) => {
    const on = pulse(t, 0.1, length - 0.1, 0.45);
    const [f, l, u] = onto(BAR.cloth, BAR.counter, GUESTS);
    const a = TAU * 1.05 * t;
    pose.over = 1;
    pose.left = mix([0.3, 0.16, 0.92], [f - 0.03 + 0.055 * Math.cos(a), l + 0.075 * sin(a), u + 0.03], on);
    pose.right = [0.33, -0.16, 0.91];
    pose.lean = 0.05 + 0.09 * on + 0.02 * Math.cos(a) * on;
    pose.side = -0.02 * sin(a) * on;
    pose.look = [0.12 * sin(a - 0.6) * on, 0.22 * on, 0];
    pose.cloth = 1;
  });
}

/** One round. The cup goes along, and stands on the bar or in the machine in between. */
function round() {
  const { counter, mill, machine } = BAR;
  const take = work(counter, GUESTS, 1, (pose, t) => {
    const reach = during(t, 0, 0.45) * (1 - during(t, 0.5, 1));
    pose.over = 1;
    pose.right = mix(t < 0.5 ? [0.33, -0.16, 0.91] : [0.25, -0.13, 0.83], onto(BAR.serve, counter, GUESTS).map((v, i) => v + (i === 2 ? 0.05 : i ? 0 : -0.01)), reach);
    pose.left = [0.3 - 0.27 * during(t, 0.3, 1), 0.2 + 0.06 * during(t, 0.3, 1), 0.92 - 0.42 * during(t, 0.3, 1)];
    pose.look = [-0.35 * reach, 0.05 + 0.2 * reach, 0];
    pose.lean = 0.05 + 0.08 * reach;
    pose.cup = t > 0.47 ? -1 : 0;
  });
  const grind = work(mill, WALL, 1.9, (pose, t) => {
    const on = pulse(t, 0, 1.9, 0.4);
    const pull = pulse(t, 0.45, 0.95, 0.24) + pulse(t, 0.95, 1.45, 0.24);
    pose.right = mix([0.25, -0.13, 0.83], onto(BAR.chute, mill, WALL), on);
    pose.right[2] += 0.004 * sin(t * 47) * on;
    pose.left = mix([0.03, 0.265, 0.5], [0.36, 0.13, 1.2 - 0.12 * pull], on);
    pose.look = [-0.1 * on, 0.14 * on, 0];
    pose.lean = 0.05 + 0.03 * pull;
    pose.cup = -1;
    pose.grounds = t > 0.5 && t < 1.55;
  });
  const brew = work(machine, WALL, 7.2, (pose, t) => {
    const cup = onto(BAR.cup, machine, WALL);
    const grip = [cup[0], cup[1], cup[2] + 0.01];
    const put = during(t, 0, 0.55), back = during(t, 0.65, 1.1);
    const take = during(t, 5.8, 6.35), away = during(t, 6.6, 7.2);
    const hold = [0.25, -0.13, 0.83], loose = [0.03, -0.265, 0.5];
    pose.right = t < 3 ? mix(mix(hold, grip, put), loose, back) : mix(mix(loose, grip, take), hold, away);
    // Turns the handle, then taps a foot and looks back at the guests.
    const turn = pulse(t, 0.8, 2, 0.4);
    const crank = during(t, 1.15, 1.6);
    pose.left = mix([0.03, 0.265, 0.5], [0.4, 0.16 - 0.12 * crank, 1.13], turn);
    const glance = pulse(t, 2.6, 5.4, 0.7);
    pose.look = [1.3 * glance, 0.12 * (1 - glance), 0.05 * glance];
    pose.twist = 0.35 * glance;
    pose.right = mix(pose.right, [-0.05, -0.2, 0.62], glance);
    pose.left = mix(pose.left, [0.1, 0.25, 0.6], glance);
    const tap = Math.max(0, sin(TAU * 1.5 * (t - 2.9))) * pulse(t, 2.9, 5.1, 0.3);
    pose.feet[1] = pose.feet[1].map((v, i) => (i === 3 ? -0.4 * tap : i === 2 ? 0.015 * tap : v));
    pose.lean = 0.04 + 0.05 * (turn + take * (1 - away));
    pose.cup = t < 0.6 || t > 6.4 ? -1 : 0;
    pose.isBrewing = t > 2 && t < 5.5;
    pose.cupAt = 'machine';
  });
  const serve = work(counter, GUESTS, 3.4, (pose, t) => {
    const reach = during(t, 0, 0.6) * (1 - during(t, 0.75, 1.3));
    pose.over = 1;
    pose.right = mix(t < 0.7 ? [0.25, -0.13, 0.83] : [0.33, -0.16, 0.91], onto(BAR.serve, counter, GUESTS).map((v, i) => v + (i === 2 ? 0.05 : i ? 0 : -0.01)), reach);
    pose.left = mix([0.03, 0.265, 0.5], [0.3, 0.16, 0.92], during(t, 0.6, 1.3));
    pose.lean = 0.05 + 0.08 * reach;
    // Looks up and nods to the guests.
    const greet = pulse(t, 1.2, 3.3, 0.5);
    pose.look = [-0.3 * reach + 0.25 * greet, 0.05 + 0.2 * reach - 0.05 * greet + 0.17 * pulse(t, 1.75, 2.25, 0.25) * greet, 0.07 * greet];
    pose.cup = t < 0.68 ? -1 : 0;
  });
  return [
    wipe(3.6), take,
    ...go(counter, GUESTS, mill, WALL), grind,
    ...go(mill, WALL, machine, WALL), brew,
    ...go(machine, WALL, counter, GUESTS), serve,
  ];
}

/** Nothing to do: wipes the bar slowly and looks around. */
const calm = () => [
  wipe(5),
  work(BAR.counter, GUESTS, 6.4, (pose, t) => {
    const on = pulse(t, 0, 6.4, 0.6);
    pose.over = 1;
    pose.left = mix([0.3, 0.16, 0.92], [0.34, 0.2, 0.92], on);
    pose.right = [0.33, -0.16, 0.91];
    pose.lean = 0.05 + 0.04 * on;
    pose.look = [0.75 * pulse(t, 0.4, 3, 0.8) - 0.55 * pulse(t, 3.2, 5.9, 0.8), 0.04, 0.05 * pulse(t, 0.6, 2.8, 0.7)];
    pose.side = 0.025 * sin((TAU * t) / 6.4);
  }),
];

const BLEND = 0.28;
/** Moves one after the other, each blending over from the end of the one before. */
function chain(moves) {
  let start = 0;
  const plan = moves.map((move) => { const own = { ...move, start }; start += move.length; return own; });
  const length = start;
  const poseAt = (time) => {
    const i = Math.max(0, plan.findLastIndex((move) => move.start <= time));
    const t = time - plan[i].start;
    const pose = plan[i].at(Math.min(t, plan[i].length));
    if (t >= BLEND) return pose;
    const before = plan.at(i - 1);
    const then = before.at(before.length);
    then.yaw += Math.round((pose.yaw - then.yaw) / TAU) * TAU;
    return { ...mix(then, pose, ease(t / BLEND)), feet: pose.feet, x: pose.x, y: pose.y, yaw: pose.yaw, over: pose.over, cup: pose.cup, cupAt: pose.cupAt };
  };
  return { poseAt, length };
}

const ROUNDS = { busy: chain(round()), calm: chain(calm()) };
/** While the coffee runs the barista stands still, which hides the change from one drawing to the next. */
const PAUSE = 16;
export const roundLength = (isBusy) => ROUNDS[isBusy ? 'busy' : 'calm'].length;
const SWITCH = 0.4;
/** How long the barista goes on with what they were doing. Wiping can stop at any time. */
export const restOf = (before) => (before?.isBusy ? roundLength(true) - before.now : before?.isWaving ? WAVE : 0);

/** Seconds that the barista waves to the user. */
export const WAVE = 2.8;
/** Looks at the user, and waves if no cup is in the way. */
function wave(pose, t, length) {
  const on = pulse(t, 0, Math.min(WAVE, length), 0.45);
  if (!on) return pose;
  const viewer = Math.atan2(sin(-PI / 4 - pose.yaw), Math.cos(-PI / 4 - pose.yaw));
  const swing = sin(TAU * 1.9 * (t - 0.5)) * pulse(t, 0.45, WAVE - 0.4, 0.3);
  // The hand on the far side, because the other one would be in front of the face.
  const isLeft = viewer < 0, side = isLeft ? 1 : -1;
  pose.look = mix(pose.look, [Math.max(-1.3, Math.min(1.3, viewer)), -0.1, -side * (0.06 + 0.03 * swing)], on);
  if (isLeft ? !pose.grounds : !pose.cup && !pose.isBrewing && !pose.grounds) {
    const hand = isLeft ? 'left' : 'right';
    pose[hand] = mix(pose[hand], isLeft ? [0.16, 0.43 + 0.06 * swing, 1.2 - 0.05 * swing] : [0.14, -0.42 - 0.06 * swing, 1.34 - 0.05 * swing], on);
    // The cloth stays out of the way.
    if (isLeft && on > 0.2) pose.cloth = 0;
  }
  return pose;
}

const STREAM = '<path d="M-1 0V6M1 0V6" stroke="#4a2412" stroke-width="1" stroke-linecap="round" stroke-dasharray="3 .6"><animate attributeName="stroke-dashoffset" values="3.6;0" dur=".25s" repeatCount="indefinite"/></path>';
const GROUNDS = [0, 1, 2].map((i) => `<circle cx="${i * 1.5 - 1.5}" r=".8" fill="#4a2412"><animate attributeName="cy" values="0;8" dur=".45s" begin="-${i * 0.15}s" repeatCount="indefinite"/></circle>`).join('');
const CLOTH = `<path d="M-5.500.5Q-3-3 1-2.200Q5-2 5.500.8Q3 3.200-1 2.800Q-4.500 2.800-5.500.5Z" fill="#c9705a"/><path d="M-3 .6Q0-1 3 .4" fill="none" stroke="#e39a85" stroke-width=".7"/>`;

/**
 * How the barista stands, by the seconds from now on. `before` is what they do until now:
 * `{ isBusy, now, isWaving }`, seconds into the round. A coffee that is under way is finished first.
 */
export function baristaPose(isBusy, before = null) {
  const own = ROUNDS[isBusy ? 'busy' : 'calm'];
  const other = before && ROUNDS[before.isBusy ? 'busy' : 'calm'];
  const rest = restOf(before);
  return (t) => {
    if (t < rest) {
      const pose = other.poseAt((before.now + t) % other.length);
      return before.isWaving ? wave(pose, t, rest) : pose;
    }
    const next = own.poseAt((t - rest) % own.length);
    if (!before || t >= rest + SWITCH) return next;
    return { ...mix(other.poseAt(before.isBusy ? other.length : (before.now + t) % other.length), next, ease((t - rest) / SWITCH)), over: next.over, cup: next.cup };
  };
}

const among = obstacles(Object.values(BAR).slice(0, 3));
const thing = (key, near, place, art, over) => ({ key, near, v: at(...place), put: shift, art, over, stays: true });
/** Each moment of what the barista does, for `film` or `cast`. */
const moments = (pose, look, options = {}) => (t) => {
  const now = pose(t);
  const items = [shadow(now.x, now.y), ...person(look, now, { blink: options.isLean ? BLINKS[1] : 6.3, ...options })];
  const over = now.over > 0.5;
  if (!now.cup) items.push(now.cupAt === 'machine' ? thing('cup-machine', -30, BAR.cup, CUP) : thing('cup-bar', 2.5, [...BAR.serve.slice(0, 2), BAR.serve[2] + 0.055], options.isLean ? WARM_CUP : HOT_CUP, over));
  if (now.isBrewing) items.push(thing('stream', -29, BAR.spout, STREAM));
  if (now.grounds) items.push(thing('grounds', -29, [BAR.chute[0], BAR.chute[1], 1.2], GROUNDS));
  if (now.cloth) {
    // Next to the hand, which hooks/lean.js draws as the end of the arm.
    const v = items.find(({ key }) => key === 'hand1')?.v ?? items.find(({ key }) => key === 'arm1').v.slice(-2);
    items.push({ ...thing('cloth', 2.6, BAR.cloth, CLOTH, over), v: v.map((n, i) => n + (i ? 2.4 : 0)), stays: false });
  }
  return { items, clip: cutFor(now.x, now.y, among, over) };
};

/** The barista's drawings, after the same `before`. With `still` it is one, of that second. */
export function barista(isBusy, before = null, still = null) {
  const own = ROUNDS[isBusy ? 'busy' : 'calm'];
  const rest = restOf(before);
  const loop = before ? rest + SWITCH : 0;
  const look = outfit();
  const draw = moments(baristaPose(isBusy, before), look);
  if (still !== null) return [photo(draw, still, paint(look))];
  return film(draw, loop + own.length, { loop, cut: isBusy ? rest + PAUSE : undefined, defs: paint(look) });
}

/** Where they stand for hooks/whole.js, as in hooks/life.ts: at the end of the bar, next to the jar of beans. */
export const HOME = [1.84, -4.78];
/**
 * The barista in the café that is one single drawing, as markup: they stand there with their arms down. Between two
 * drawings hooks/life.ts has them do the same, and all the other time it paints them, and what is behind them here.
 */
export function baristaStill(props) {
  const look = outfit();
  const calm = { ...stand(...HOME, GUESTS), lean: 0.05, look: [0, 0.05, 0], right: [-0.05, -0.2, 0.62] };
  return still(() => ({ items: person(look, calm, { isLean: true }), clip: cutFor(...HOME, among) }), 0, props.of(look));
}
