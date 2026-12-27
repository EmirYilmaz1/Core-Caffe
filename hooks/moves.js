// How people move: walking, sitting down, working at a laptop, leaving.
//
// A move is a function of the seconds since it began and gives a pose (see rig.js).
// Hands of someone who walks swing against the legs, feet stay where they are set
// down, and every change eases in and out, the way bodies do.

import { DOOR } from './plan.js';
import { axes, from } from './rig.js';

const { PI, abs, cos, exp, max, min, sin, sqrt } = Math;
const TAU = PI * 2;
const clamp = (t, a = 0, b = 1) => min(b, max(a, t));
/** From 0 to 1 with a soft start and end. */
export const ease = (t) => { const c = clamp(t); return c * c * c * (10 - 15 * c + 6 * c * c); };
export const during = (t, start, end) => ease((t - start) / (end - start));
/** Up to 1 and back to 0 between `start` and `end`, with `soft` seconds on both sides. */
export const pulse = (t, start, end, soft = 0.4) => ease((t - start) / soft) * (1 - ease((t - end + soft) / soft));

/** Mixes two poses. What only one of them has is taken over at the end. */
export function mix(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => mix(v, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') return Object.fromEntries(Object.keys(b).map((key) => [key, key in a ? mix(a[key], b[key], t) : b[key]]));
  return t < 1 ? a : b;
}
/** The angle equal to `angle` that is closest to `to`. */
const closest = (angle, to) => angle + Math.round((to - angle) / TAU) * TAU;

const HIPS = 0.535;
const place = (x, y, yaw) => { const frame = axes(yaw); return (f, l, u = 0) => from([x, y, 0], frame, f, l, u); };
const footAt = (x, y, yaw, side, f = 0) => [...place(x, y, yaw)(f, 0.085 * side), 0, yaw];

/** The laptop under the right arm of someone who stands at x, y. */
function carried(x, y, z, yaw, twist = 0) {
  const frame = axes(yaw + twist);
  return { c: from([x, y, z], frame, 0.03, -0.235, 0.13), w: frame.forward, d: [0, 0, 1], open: 0, lies: 0 };
}
const HOLD = [0.07, -0.25, 0.53];

export function stand(x, y, yaw, { hasLaptop = false } = {}) {
  return {
    x, y, z: HIPS, yaw, lean: 0.03, side: 0, twist: 0, lift: 0, look: [0, 0.04, 0],
    left: [0.03, 0.265, 0.5], right: hasLaptop ? HOLD : [0.03, -0.265, 0.5],
    feet: [footAt(x, y, yaw, 1), footAt(x, y, yaw, -1)], over: 0, cup: 0,
    laptop: hasLaptop ? carried(x, y, HIPS, yaw) : null,
  };
}

// ---------- walking ----------

/** A smooth way through some points: `at(metres)` gives x, y and the direction. */
export function way(points) {
  const dense = [];
  const p = [points[0], ...points, points.at(-1)];
  for (let i = 1; i < p.length - 2; i++) {
    const [a, b, c, d] = p.slice(i - 1, i + 3);
    // Tangents grow with the distance, so that short pieces do not overshoot.
    const long = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const tangent = (m, n) => { const w = [n[0] - m[0], n[1] - m[1]], s = Math.hypot(...w) || 1; return w.map((v) => (v / s) * long * 0.9); };
    const [u, v] = [tangent(a, c), tangent(b, d)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map((n) => (2 * t3 - 3 * t2 + 1) * b[n] + (t3 - 2 * t2 + t) * u[n] + (3 * t2 - 2 * t3) * c[n] + (t3 - t2) * v[n]));
    }
  }
  dense.push(points.at(-1));
  const far = [0];
  for (let i = 1; i < dense.length; i++) far.push(far[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const length = far.at(-1);
  const spot = (s) => {
    const d = clamp(s, 0, length);
    let lo = 0, hi = far.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= d) lo = m; else hi = m; }
    const t = (d - far[lo]) / (far[hi] - far[lo] || 1);
    return [0, 1].map((n) => dense[lo][n] + (dense[hi][n] - dense[lo][n]) * t);
  };
  // The direction over half a metre, which rounds the corners off.
  const yaws = [];
  const STEP = 0.05;
  for (let s = 0; s <= length + STEP; s += STEP) {
    const [ax, ay] = spot(max(0, min(s - 0.12, length - 0.3))), [bx, by] = spot(min(length, max(s + 0.24, 0.3)));
    const yaw = Math.atan2(by - ay, bx - ax);
    yaws.push(yaws.length ? closest(yaw, yaws.at(-1)) : yaw);
  }
  const yaw = (s) => { const i = clamp(s, 0, length) / STEP; const k = min(Math.floor(i), yaws.length - 2); return yaws[k] + (yaws[k + 1] - yaws[k]) * (i - k); };
  return { length, spot, yaw };
}

const STRIDE = 0.39;
/** Steps a second. */
const PACE = 3.15;

/**
 * Walks through `points`. Feet are set down along the way and stay there while the
 * body passes over them. `isGoing` at the start means that the walk is already on.
 */
export function walk(points, { hasLaptop = false, isGoing = false } = {}) {
  const path = way(points);
  const steps = max(2, Math.round(path.length / STRIDE));
  const stride = path.length / steps;
  // The gait runs half a step longer than the way, to bring the feet together.
  const START = isGoing ? 0 : 0.7, END = 0.9;
  const total = steps + 0.62;
  const length = total / PACE + (START + END) / 2 / PACE;
  /** Steps made after t seconds: speeds up over the first and slows down over the last. */
  const phase = (t) => {
    const s = t * PACE;
    const whole = length * PACE;
    if (START && s < START) return (s * s) / (2 * START);
    if (s > whole - END) return total - (whole - s) ** 2 / (2 * END);
    return s - START / 2;
  };
  /** How far the body is, in steps, when the gait is at `u`: it comes to rest softly. */
  const progress = (u) => {
    const soft = 0.62;
    const over = u - (steps - soft);
    return over <= 0 ? u : steps - soft + (over < soft * 2 ? over - (over * over) / (4 * soft) : soft);
  };
  const footprint = (k, side) => {
    const s = clamp(k, 0, steps) * stride;
    const yaw = path.yaw(s);
    const narrow = k <= 0 || k >= steps ? 0.085 : 0.066;
    const [x, y] = path.spot(s);
    return [...place(x, y, yaw)(0, narrow * side), 0, closest(yaw, path.yaw(0) + 0) ];
  };
  const foot = (u, side) => {
    const own = side > 0 ? 0 : 1; // left feet land on even steps
    // The step this foot stands on or is leaving.
    let k = Math.floor((u + 0.6 - own) / 2) * 2 + own;
    if (k < 0) k = own - 2;
    const next = k + 2;
    const leave = k <= 0 ? (own ? 0.05 : 0.6) : k + 0.6;
    const land = next >= steps ? min(k + 1.4, steps + 0.5) : k + 1.4;
    const a = footprint(k, side), b = footprint(next, side);
    if (k >= steps) return a;
    const t = clamp((u - leave) / (land - leave));
    const go = ease(t) * 0.55 + t * 0.45 * (3 * t - 2 * t * t);
    const [x, y, z] = mix(a, b, go).slice(0, 3);
    const long = min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / stride);
    const height = 0.085 * long * sin(PI * t ** 0.85);
    // Up on the toes before it leaves, on the heel when it lands.
    // The very first step comes from standing flat.
    const roll = k < 0 ? during(t, 0, 0.3) : t > 0 ? 1 : ease((u - leave + 0.42) / 0.42);
    const push = 0.62 * roll * (1 - during(t, 0, 0.55));
    const heel = t > 0 && t < 1 ? 0.42 * during(t, 0.45, 0.95) : 0.42 * (1 - ease((u - (k - 0.6)) / 0.22)) * (k > 0 ? 1 : 0);
    const pitch = (push - heel) * long;
    return [x, y, z + height + max(0, push * 0.055 * long), pitch, a[4] + (closest(b[4], a[4]) - a[4]) * ease(t)];
  };
  const at = (t) => {
    const u = phase(clamp(t, 0, length));
    const done = progress(u);
    const s = done * stride;
    const [px, py] = path.spot(s);
    const yaw = path.yaw(s);
    // How much of a full step is being made right now.
    const full = (START ? ease(u / 0.8) : 1) * (1 - ease((u - steps + 0.75) / 0.9));
    const beat = cos(PI * u), swing = sin(PI * u);
    const over = place(px, py, yaw)(0, 0.022 * beat * full);
    const z = HIPS - 0.018 * full + 0.017 * cos(TAU * u) * full;
    const twist = -0.13 * swing * full;
    const arm = 0.19 * swing * full;
    const ahead = path.yaw(s + 0.45) - yaw;
    const pace = full * 0.055;
    return {
      x: over[0], y: over[1], z, yaw, lean: 0.03 + pace, side: 0.03 * beat * full, twist,
      lift: 0.004 * cos(TAU * u) * full, look: [ahead * 0.9, 0.03, -0.018 * beat * full],
      left: [0.045 + arm, 0.262 - 0.03 * abs(arm) / 0.19, z - 0.035 + max(0, arm) * 0.42 + abs(arm) * 0.1],
      right: hasLaptop ? [HOLD[0], HOLD[1], HOLD[2] + z - HIPS] : [0.045 - arm, -0.262 + 0.03 * abs(arm) / 0.19, z - 0.035 + max(0, -arm) * 0.42 + abs(arm) * 0.1],
      feet: [foot(u, 1), foot(u, -1)], over: 0, cup: 0,
      laptop: hasLaptop ? carried(over[0], over[1], z + 0.004 * swing, yaw, twist * 0.4) : null,
    };
  };
  return { at, length };
}

/** Turns on the spot with small steps, from one direction to another. */
export function pivot(x, y, yaw, to, { hasLaptop = false } = {}) {
  const goal = closest(to, yaw);
  const wide = abs(goal - yaw);
  if (wide < 0.12) return null;
  const count = max(2, Math.round(wide / 0.55));
  const length = 0.24 * count + 0.2;
  const at = (t) => {
    const go = ease(t / length);
    const now = yaw + (goal - yaw) * go;
    const pose = stand(x, y, now, { hasLaptop });
    const first = goal > yaw ? 1 : -1; // the foot on the inside goes first
    pose.feet = [1, -1].map((side) => {
      const steps = Array.from({ length: count }, (_, i) => i).filter((i) => i % 2 === (side === first ? 0 : 1));
      let turned = 0, high = 0;
      for (const i of steps) {
        const s = 0.06 + i * 0.24;
        const w = during(t, s, s + 0.24);
        const target = i >= count - 2 ? 1 : (i + 1.4) / count;
        turned += (target - turned) * w;
        high = max(high, sin(PI * clamp((t - s) / 0.24)));
      }
      const foot = footAt(x, y, yaw + (goal - yaw) * turned, side);
      foot[2] = 0.05 * high;
      foot[3] = 0.25 * high;
      return foot;
    });
    const rush = sin(PI * clamp(t / length));
    pose.look = [(goal - now) * 0.55, 0.05, 0];
    pose.z -= 0.012 * rush;
    pose.side = 0.02 * sin((TAU * t) / 0.48) * rush;
    pose.left = [0.03 + 0.05 * rush, 0.27, 0.51];
    return pose;
  };
  return { at, length };
}

// ---------- on a chair ----------

/** Someone who sits on a seat (see plan.js) with the hands on the open laptop. */
export function sit(seat, { hasLaptop = true } = {}) {
  const { x, y, yaw, hips, desk, reach } = seat;
  const spot = place(x, y, yaw);
  const frame = axes(yaw);
  return {
    x, y, z: hips, yaw, lean: 0.1, side: 0, twist: 0, lift: 0, look: [0, 0.2, 0],
    left: [reach - 0.03, 0.085, desk + 0.055], right: [reach - 0.03, -0.085, desk + 0.055],
    feet: [1, -1].map((side) => [...spot(0.265, 0.09 * side, hips - 0.37), 0.12, yaw]),
    over: desk > 0.7 ? 1 : 0, cup: 0,
    laptop: hasLaptop ? { c: spot(reach, 0, desk), w: frame.left, d: frame.forward, open: 1.85, lies: 1 } : null,
  };
}

/** The laptop under the arm, for someone on a seat. */
function seatedCarry(seat) {
  const pose = sit(seat);
  return { ...pose, lean: 0.02, look: [0, 0.05, 0], over: 0, left: [0.16, 0.2, seat.hips + 0.12], right: [HOLD[0], HOLD[1], HOLD[2] + seat.hips - HIPS], laptop: carried(seat.x, seat.y, seat.hips, seat.yaw) };
}

/** Hops from next to a seat onto it, or with `isLeaving` off it again. */
export function hop(seat, x, y, isLeaving = false) {
  const LENGTH = 1.15;
  const from = stand(x, y, seat.yaw, { hasLaptop: true });
  const onto = seatedCarry(seat);
  const [CROUCH, FLY, LAND] = [0.34, 0.42, 0.76];
  const ground = place(x, y, seat.yaw);
  const across = place(0, 0, seat.yaw);
  const [ux, uy] = across(1, 0);
  const forwards = (x - seat.x) * ux + (y - seat.y) * uy;
  const at = (time) => {
    const t = isLeaving ? LENGTH - time : time;
    const fly = clamp((t - FLY) / (LAND - FLY));
    const go = fly * 0.75 + ease(fly) * 0.25;
    const pose = mix(from, onto, go);
    const crouch = during(t, 0, CROUCH) * (1 - during(t, CROUCH, FLY + 0.06));
    const land = t > LAND - 0.03 ? sin(clamp((t - LAND + 0.03) / 0.3) * PI) * exp(-(t - LAND) * 2.4) : 0;
    const settle = t > LAND + 0.27 ? sin(clamp((t - LAND - 0.27) / 0.12) * PI) : 0;
    pose.x = x + (seat.x - x) * go;
    pose.y = y + (seat.y - y) * go;
    pose.z = HIPS + (seat.hips - HIPS) * go - 0.11 * crouch + 0.13 * 4 * fly * (1 - fly) - 0.045 * land + 0.012 * settle;
    pose.lean = 0.03 + 0.34 * crouch * (forwards > 0.2 ? 1 : 0.6) + 0.12 * land - 0.1 * sin(PI * fly);
    pose.look = [0, 0.05 + 0.12 * crouch - 0.1 * sin(PI * fly) + 0.12 * land, 0];
    // The free arm swings back, then up for balance.
    pose.left = [0.05 - 0.16 * crouch + 0.1 * go, 0.265 + 0.07 * sin(PI * fly), 0.5 + 0.06 * crouch + 0.26 * sin(PI * clamp((t - CROUCH) / 0.5)) + 0.13 * go];
    pose.left = mix(pose.left, onto.left, during(t, LAND, LENGTH));
    const lift = pose.z - HIPS;
    pose.right = [HOLD[0], HOLD[1], HOLD[2] + lift];
    pose.laptop = carried(pose.x, pose.y, pose.z, seat.yaw);
    pose.feet = [1, -1].map((side) => {
      const down = ground(0, 0.085 * side);
      if (fly <= 0) return [...down, 0.45 * during(t, CROUCH, FLY), seat.yaw].map((v, i) => (i === 2 ? 0.03 * during(t, CROUCH, FLY) : v));
      const hang = place(pose.x, pose.y, seat.yaw);
      // Below the hips in the air, then out in front of the seat.
      const swing = during(t, FLY + 0.1, LAND + 0.08);
      const kick = t > LAND ? 0.07 * exp(-(t - LAND) * 5) * sin((t - LAND) * 13 + side * 0.5) : 0;
      const air = hang(0.02 + 0.245 * swing + kick, (0.085 + 0.005 * swing) * side, pose.z - 0.5 + 0.13 * swing + max(0, kick) * 0.4);
      const start = [...down.slice(0, 2), 0.03];
      const p = mix(start, air, during(t, FLY, FLY + 0.16));
      return [...p, 0.45 * (1 - swing) + 0.12 * swing, seat.yaw];
    });
    return pose;
  };
  return { at, length: LENGTH };
}

/** Takes the laptop from under the arm, lays it down and opens it, or packs it up. */
export function unpack(seat, isLeaving = false) {
  const LENGTH = 1.5;
  const start = seatedCarry(seat);
  const end = sit(seat);
  const at = (time) => {
    const t = isLeaving ? LENGTH - time : time;
    const move = during(t, 0.05, 0.75);
    const pose = mix(start, end, move);
    const high = sin(PI * clamp((t - 0.05) / 0.7)) ** 1.5;
    pose.over = seat.desk > 0.7 && move > 0.3 ? 1 : 0;
    const frame = axes(seat.yaw);
    const c = mix(start.laptop.c, end.laptop.c, move);
    c[2] += 0.1 * high;
    // From upright at the side to flat in front of the body.
    const w = mix(frame.forward, frame.left, ease(clamp(move * 1.15)));
    const d = mix([0, 0, 1], frame.forward, ease(clamp(move * 1.3 - 0.3)));
    const open = 1.85 * during(t, 0.85, 1.32);
    pose.laptop = { c, w: move > 0 && move < 1 ? w : move ? frame.left : frame.forward, d, open, lies: move > 0.5 ? 1 : 0 };
    // Both hands hold it by the sides, then the right one opens the lid.
    const hold = pulse(t, 0.15, 0.95, 0.3);
    const local = (p) => { const dx = p[0] - seat.x, dy = p[1] - seat.y; return [dx * frame.forward[0] + dy * frame.forward[1], dx * frame.left[0] + dy * frame.left[1], p[2]]; };
    const middle = local(c);
    pose.left = mix(pose.left, [middle[0] - 0.02, middle[1] + 0.17, middle[2] + 0.02], hold);
    pose.right = mix(pose.right, [middle[0] - 0.02, middle[1] - 0.17 * move, middle[2] + 0.02], hold);
    const lid = pulse(t, 0.7, 1.45, 0.22);
    const angle = min(open, 1.7);
    const edge = [seat.reach + 0.115 - 0.21 * cos(angle), -0.04, seat.desk + 0.03 + 0.21 * sin(angle)];
    pose.right = mix(pose.right, [min(edge[0] - 0.02, seat.reach + 0.1), edge[1], min(edge[2], seat.desk + 0.17)], lid);
    pose.look = [0.04 * high - 0.12 * pulse(t, 0, 0.6, 0.25), 0.05 + 0.2 * during(t, 0.1, 0.6), 0];
    pose.lean = 0.02 + 0.08 * during(t, 0.2, 0.9) + 0.03 * lid;
    return pose;
  };
  return { at, length: LENGTH };
}

// ---------- what goes on for a while ----------

/** A wave that comes round `n` times in a loop of `length` seconds. */
const round = (t, length, n, shift = 0) => sin((TAU * n * t) / length + shift);

function breathe(pose, t, length, amount = 1) {
  const breath = round(t, length, Math.round(length / 3.4));
  pose.lift += 0.009 * breath * amount;
  pose.lean += -0.008 * breath * amount;
  return pose;
}
/** Swings the feet of someone whose legs hang down. */
function dangle(pose, seat, t, length, amount) {
  const frame = axes(seat.yaw);
  pose.feet = pose.feet.map((foot, i) => {
    const wave = round(t, length, Math.round(length / 1.9), i * 2.2) * amount;
    const [x, y, z] = from(foot, frame, wave * 0.055, 0, abs(wave) * 0.012);
    return [x, y, z, foot[3] - wave * 0.25, foot[4]];
  });
  return pose;
}

/** Works at the laptop: bursts of typing, a look around the text, a short think. */
export function type(seat, seed = 0) {
  const LENGTH = 9.6;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH, 0.8);
    const think = pulse(t, 5.3, 7.5, 0.45);
    const scroll = pulse(t, 2.7, 3.7, 0.3);
    const busy = (1 - think) * (1 - scroll);
    // Fingers: each hand taps in its own uneven rhythm.
    const tap = (n, m, shift) => max(0, round(t, LENGTH, n, shift)) * (0.65 + 0.35 * round(t, LENGTH, m, shift * 2));
    pose.left[2] += 0.03 * tap(31, 7, seed) * busy;
    pose.right[2] += 0.03 * tap(29, 5, seed + 2.4) * busy;
    pose.left[1] += 0.022 * round(t, LENGTH, 5, seed) * busy;
    pose.right[1] += 0.022 * round(t, LENGTH, 6, seed + 1) * busy;
    pose.left[0] += 0.012 * round(t, LENGTH, 9, seed + 2) * busy;
    pose.right[0] += 0.012 * round(t, LENGTH, 8, seed) * busy;
    // The right hand swipes over the pad, later it goes to the chin.
    pose.right = mix(pose.right, [seat.reach - 0.075, -0.02 + 0.03 * round(t, LENGTH, 16), seat.desk + 0.05], scroll);
    pose.right = mix(pose.right, [0.235, -0.05, seat.hips + 0.44], think);
    pose.lean += 0.03 * round(t, LENGTH, 1, seed) * 0.6 - 0.05 * think;
    pose.look = [
      0.1 * round(t, LENGTH, 2, seed) + 0.05 * round(t, LENGTH, 5, seed + 1) - 0.3 * think + 0.12 * scroll,
      0.2 + 0.03 * round(t, LENGTH, 3, seed) - 0.24 * think + 0.018 * round(t, LENGTH, 15) * busy,
      0.02 * round(t, LENGTH, 1, seed) + 0.09 * think,
    ];
    pose.side = 0.018 * round(t, LENGTH, 1, seed + 1);
    return dangle(pose, seat, t, LENGTH, 0.35 + 0.65 * think);
  };
  return { at, length: LENGTH, loops: true };
}

/** Thinks: a hand at the chin, the eyes go up and come back to the screen. */
export function think(seat) {
  const LENGTH = 10.2;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH);
    const up = pulse(t, 0.6, 4.6, 0.9);
    const aside = pulse(t, 5.6, 9.2, 0.9);
    pose.lean = 0.05 - 0.05 * up;
    pose.left = [seat.reach - 0.09, 0.1, seat.desk + 0.05];
    pose.right = [0.235, -0.05 + 0.012 * round(t, LENGTH, 6), seat.hips + 0.44 + 0.01 * round(t, LENGTH, 6)];
    pose.look = [-0.34 * up + 0.3 * aside, 0.1 - 0.24 * up - 0.1 * aside, 0.13 * up - 0.08 * aside];
    pose.side = 0.03 * up - 0.02 * aside;
    return dangle(pose, seat, t, LENGTH, 0.8);
  };
  return { at, length: LENGTH, loops: true };
}

/** Reads a book over the closed laptop, and turns a page now and then. */
export function read(seat) {
  const LENGTH = 10.2;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH);
    const page = pulse(t, 4.4, 5.5, 0.35);
    const lift = seat.hips + 0.27 + 0.008 * round(t, LENGTH, 3);
    pose.lean = 0.03;
    pose.laptop = { ...pose.laptop, open: 0 };
    pose.book = { c: place(seat.x, seat.y, seat.yaw)(0.36, 0, lift), yaw: seat.yaw };
    pose.left = [0.29, 0.2, lift - 0.03];
    pose.right = mix([0.29, -0.2, lift - 0.03], [0.27, 0.03 - 0.1 * (t - 4.95), lift + 0.13], page);
    // The eyes go along the lines.
    pose.look = [0.1 * round(t, LENGTH, 6), 0.27 + 0.05 * round(t, LENGTH, 1) + 0.03 * page, 0.02 * round(t, LENGTH, 1)];
    return dangle(pose, seat, t, LENGTH, 0.75);
  };
  return { at, length: LENGTH, loops: true };
}

/** Looks for something: close to the screen, one hand on the pad. */
export function search(seat) {
  const LENGTH = 6.8;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH, 0.6);
    pose.lean = 0.2 + 0.02 * round(t, LENGTH, 2);
    pose.left = [seat.reach - 0.12, 0.15, seat.desk + 0.05];
    pose.right = [seat.reach - 0.075, -0.02 + 0.03 * round(t, LENGTH, 11), seat.desk + 0.05];
    pose.look = [0.2 * round(t, LENGTH, 2), 0.16 + 0.07 * round(t, LENGTH, 5), 0.05 * round(t, LENGTH, 2)];
    return dangle(pose, seat, t, LENGTH, 0.3);
  };
  return { at, length: LENGTH, loops: true };
}

/** Waits for a command: leans back with the hands behind the head, and taps with a foot. */
export function lounge(seat) {
  const LENGTH = 9.6;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH, 1.3);
    const peek = pulse(t, 5.4, 8.2, 0.7);
    pose.lean = -0.13 + 0.11 * peek;
    pose.left = [-0.12, 0.24, seat.hips + 0.62];
    pose.right = [-0.12, -0.24, seat.hips + 0.62];
    pose.look = [0.16 * round(t, LENGTH, 1) * (1 - peek), -0.05 + 0.3 * peek, 0.05 * round(t, LENGTH, 2)];
    dangle(pose, seat, t, LENGTH, 0.3);
    pose.feet[0][3] -= 0.22 * max(0, round(t, LENGTH, 18)) * (1 - peek);
    return pose;
  };
  return { at, length: LENGTH, loops: true };
}

/** Reaches for the mug, brings it to the mouth, sips twice and puts it back, within 7.4 seconds. */
function drink(pose, seat, t, hand) {
  const [f, l, u] = seat.mug;
  const reach = pulse(t, 0.2, 7.4, 0.75);
  const raise = pulse(t, 1.1, 6.4, 0.95);
  const sip = pulse(t, 2.3, 3.4, 0.4) + pulse(t, 4.2, 5.2, 0.4);
  const mouth = mix([0.27, -0.09, seat.hips + 0.4], [0.262, -0.035, seat.hips + 0.545], sip);
  pose.right = mix(mix(hand, [f, l, u + 0.02], reach), mouth, raise);
  pose.cup = t > 0.95 && t < 6.55 ? -1 : 0;
  pose.look = mix(pose.look, [-0.5, 0.18, 0], pulse(t, 0, 1.5, 0.5) + pulse(t, 5.9, 7.4, 0.5));
  pose.look = mix(pose.look, [0.03, -0.12, 0], sip);
  pose.lean = mix(pose.lean, -0.02, raise);
  pose.side = -0.09 * (pulse(t, 0.2, 1.6, 0.6) + pulse(t, 5.9, 7.4, 0.6));
}

/** A sip of coffee in the middle of the work. */
export function sip(seat) {
  const at = (t) => {
    const pose = breathe(sit(seat), t, 6.8);
    pose.lean = 0.05;
    drink(pose, seat, t, pose.right);
    return dangle(pose, seat, t, 7.6, 0.7);
  };
  return { at, length: 7.4 };
}

/** There is a break: the laptop is shut, and they chat with whoever sits on one `side`, 1 for the left. */
export function chat(seat, side = 1) {
  const LENGTH = 9;
  const at = (time) => {
    // One after the other.
    const t = side > 0 ? time : (time + LENGTH / 2) % LENGTH;
    const pose = breathe(sit(seat), t, LENGTH);
    const talks = pulse(t, 0.6, 3.9, 0.5);
    const desk = seat.desk + 0.05;
    if (pose.laptop) pose.laptop = { ...pose.laptop, open: 0 };
    pose.lean = 0.02 + 0.05 * talks;
    pose.left = [seat.reach - 0.09, 0.15, desk];
    pose.right = [seat.reach - 0.09, -0.15, desk];
    // Whoever talks does it with a hand as well, that of the other side.
    const hand = side > 0 ? 'right' : 'left';
    pose[hand] = mix(pose[hand], [seat.reach - 0.14, side * (-0.2 + 0.05 * round(t, LENGTH, 9)), desk + 0.24 + 0.05 * round(t, LENGTH, 13)], talks);
    pose.look = [side * (0.62 - 0.2 * pulse(t, 6, 7.6, 0.6)), 0.02 + 0.05 * round(t, LENGTH, 7) * (0.4 + 0.6 * talks), side * 0.05 * round(t, LENGTH, 2)];
    return dangle(pose, seat, t, LENGTH, 0.8);
  };
  return { at, length: LENGTH, loops: true };
}

/** Has nothing to do: looks around, drinks coffee, swings the feet. */
export function rest(seat) {
  const LENGTH = 17;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH);
    const desk = seat.desk + 0.05;
    pose.lean = 0.04;
    pose.left = [seat.reach - 0.09, 0.14, desk];
    const calm = [seat.reach - 0.09, -0.14, desk];
    pose.right = calm;
    pose.look = [0.3 * pulse(t, 0.8, 3.6, 0.7) - 0.45 * pulse(t, 12.6, 15.8, 0.8), 0.08 + 0.02 * round(t, LENGTH, 3), 0.05 * pulse(t, 0.9, 3.6, 0.8)];
    if (seat.mug) drink(pose, seat, t - 4.2, calm);
    return dangle(pose, seat, t, LENGTH, 0.9);
  };
  return { at, length: LENGTH, loops: true };
}

/** The hand on the viewer's side: 1 for the left one, -1 for the right one. */
const nearerOf = (seat) => (closest(-PI / 4, seat.yaw) > seat.yaw ? 1 : -1);

/** Needs an answer: looks at the viewer and waves. */
export function wait(seat) {
  const LENGTH = 6.4;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH);
    const wave = pulse(t, 0.1, 5.9, 0.55);
    const viewer = closest(-PI / 4, seat.yaw) - seat.yaw;
    // The hand stays up, and waves twice.
    const swing = sin(TAU * 1.9 * (t - 0.5)) * (pulse(t, 0.55, 2.3, 0.35) + pulse(t, 3.5, 5.3, 0.35));
    pose.lean = 0.02 - 0.03 * wave;
    pose.left = [seat.reach - 0.09, 0.14, seat.desk + 0.05];
    pose.right = [seat.reach - 0.09, -0.14, seat.desk + 0.05];
    // It is the hand on the far side, because the other one would be in front of the face.
    const nearer = nearerOf(seat), hand = nearer > 0 ? 'right' : 'left';
    pose[hand] = mix(pose[hand], [0.16, -nearer * (0.43 + 0.06 * swing), seat.hips + 0.69 - 0.05 * swing], wave);
    pose.look = [viewer * (0.55 + 0.35 * wave), 0.02 - 0.14 * wave, nearer * (0.08 * wave + 0.03 * swing)];
    pose.side = 0.05 * nearer * wave;
    pose.twist = viewer * 0.3 * wave;
    return dangle(pose, seat, t, LENGTH, 0.5);
  };
  return { at, length: LENGTH, loops: true };
}

/** Finished: both arms go up, then a big stretch. */
export function cheer(seat) {
  const LENGTH = 2.3;
  const at = (t) => {
    const pose = breathe(sit(seat), t, 3.4);
    const up = pulse(t, 0.05, 2.2, 0.42);
    const bounce = abs(sin(TAU * 1.35 * t)) * pulse(t, 0.3, 1.5, 0.25);
    const wide = during(t, 1.15, 1.6);
    pose.z += 0.03 * bounce;
    pose.lean = mix(0.1, -0.07, up);
    const nearer = nearerOf(seat);
    pose.left = mix(pose.left, [-0.1 * nearer, 0.38 + 0.05 * wide, seat.hips + 0.76 + 0.03 * bounce - 0.03 * wide], up);
    pose.right = mix(pose.right, [0.1 * nearer, -0.38 - 0.05 * wide, seat.hips + 0.76 + 0.03 * bounce - 0.03 * wide], up);
    pose.look = [0.1 * sin(TAU * 0.7 * t) * up, 0.2 - 0.36 * up, 0.05 * sin(TAU * 1.35 * t) * up];
    return dangle(pose, seat, t, 3.8, 1);
  };
  return { at, length: LENGTH };
}

/** Something went wrong: the hand on the viewer's side holds the head, which slowly shakes, and the other one stays on the table. */
export function sulk(seat) {
  const LENGTH = 5.6;
  const at = (t) => {
    const pose = breathe(sit(seat), t, LENGTH, 1.4);
    pose.lean = 0.19 + 0.015 * round(t, LENGTH, 1);
    const nearer = nearerOf(seat);
    pose.left = nearer > 0 ? [0.24, 0.17, seat.hips + 0.62] : [seat.reach - 0.09, 0.14, seat.desk + 0.05];
    pose.right = nearer > 0 ? [seat.reach - 0.09, -0.14, seat.desk + 0.05] : [0.24, -0.17, seat.hips + 0.62];
    pose.look = [0.17 * round(t, LENGTH, 3) * (0.6 + 0.4 * round(t, LENGTH, 1)), 0.36, 0.02 * round(t, LENGTH, 1)];
    return dangle(pose, seat, t, LENGTH, 0.15);
  };
  return { at, length: LENGTH, loops: true };
}

/** Puts the mug back that the right hand is holding. */
const putDown = (seat) => ({
  length: 0.5,
  at: () => ({ ...sit(seat), right: [seat.mug[0], seat.mug[1], seat.mug[2] + 0.02], look: [-0.45, 0.18, 0], side: -0.08, cup: -1 }),
});

// ---------- whole visits ----------

const ENTRY = [DOOR.outside, DOOR.inside];

/** From the street to the open laptop. */
export function arrive(seat) {
  const [x, y] = seat.way.at(-1);
  const go = walk([...ENTRY, ...seat.way], { hasLaptop: true, isGoing: true });
  const end = go.at(go.length);
  return [go, pivot(end.x, end.y, end.yaw, seat.yaw, { hasLaptop: true }), hop(seat, x, y), unpack(seat)].filter(Boolean);
}

/** Packs up and walks out. */
export function leave(seat) {
  const [x, y] = seat.way.at(-1);
  const go = walk([...ENTRY, ...seat.way].reverse(), { hasLaptop: true });
  const start = go.at(0);
  return [unpack(seat, true), hop(seat, x, y, true), pivot(x, y, seat.yaw, start.yaw, { hasLaptop: true }), go].filter(Boolean);
}

/** Moves that nothing interrupts: someone who walks or hops first gets where they are going. */
const steady = (moves) => moves.map((move) => ({ ...move, isSteady: true }));

/** Everything someone does in the café, one move after the other. Times are in seconds. */
export class Visit {
  constructor(seat, start, isEntering) {
    this.seat = seat;
    this.plan = [];
    this.start = start;
    /** When it is over, if it is known. */
    this.end = Infinity;
    /** When they go through the door: [from, to]. */
    this.passages = [];
    this.seated = start;
    if (!isEntering) return;
    this.then(start, steady(arrive(seat)));
    /** When they are in their seat with the laptop open. */
    this.seated = this.last;
    this.passages.push([start, start + 1.6]);
  }

  get last() {
    const move = this.plan.at(-1);
    return move ? move.start + move.length : this.start;
  }

  /** When the last move is over that nothing may interrupt. */
  get settled() {
    return this.plan.filter((move) => move.isSteady).reduce((end, move) => max(end, move.start + move.length), this.start);
  }

  /** From `now` on these moves, or as soon as the one that cannot be broken off is over. */
  then(now, moves) {
    let start = max(now, this.settled);
    const all = this.plan.length && start === now && this.pose(now).cup ? [putDown(this.seat), ...moves] : moves;
    this.plan = this.plan.filter((move) => move.start < start);
    for (const move of all) {
      const before = this.plan.at(-1);
      // A walk that follows on another move fits already. Everything else blends over.
      this.plan.push({ blend: before && !(move.isSteady && before.isSteady) ? 0.5 : 0, ...move, start });
      start += move.length;
    }
  }

  /** Does these last moves, packs up and goes. */
  finish(now, moves) {
    if (moves.length) this.then(now, moves);
    /** When they begin to pack up. */
    this.packing = moves.length ? this.last : max(now, this.settled);
    this.then(this.packing, steady(leave(this.seat)));
    this.end = this.last;
    this.passages.push([this.end - 1.7, this.end - 0.1]);
  }

  pose(time) {
    const i = max(0, this.plan.findLastIndex((move) => move.start <= time));
    const move = this.plan[i];
    const t = time - move.start;
    const pose = move.at(move.loops ? t % move.length : clamp(t, 0, move.length));
    if (!i || t >= move.blend) return pose;
    const before = this.plan[i - 1];
    const then = before.at(before.loops ? (time - before.start) % before.length : min(time - before.start, before.length));
    then.yaw = closest(then.yaw, pose.yaw);
    return { ...mix(then, pose, ease(t / move.blend)), over: pose.over, cup: pose.cup };
  }

  /** The moment that shows best what they do last, for a café where nothing moves. */
  get still() {
    const last = this.plan.at(-1);
    return last.start + last.blend + (last.loops ? 1.6 : last.length * 0.45);
  }

  /** When the last move begins to repeat, or null if it does not. */
  get loop() {
    const last = this.plan.at(-1);
    return last.loops ? { start: last.start + last.blend, length: last.length } : null;
  }
}
