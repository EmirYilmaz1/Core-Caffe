// What lives in the café behind the conversation. The café itself is one drawing that stands
// still (hooks/whole.js). This plays over it on the graphics card, sixty times a second, and
// moves small parts of it: the cat sleeps, coffee steams, trees sway, lamps glow. hooks/alive.js
// says what is there at the moment.
//
// The guests are painted anew in every frame, over those in the drawing. What they do is worked
// out as in hooks/moves.js (`acts`), and where their hands, heads and feet are for it as in
// hooks/rig.js (`poses`). Then they are painted piece by piece (`people`), which is quick,
// because each piece is small. Everything soft is worked out for a few points only (`moves`),
// and the signs on a sheet of their own (`signs`), so that a small graphics card has time to spare.

import { shader, picture, buffer, scene, shapes, table, values, vec2, vec3, vec4, first, pointers, time, dt, size, abs, clamp, dot, exp, floor, fract, length, max, min, mix, mod, pow, sin, smoothstep, sqrt, normalize, atan, type Spot } from 'claude-code/shader';

// The part of the drawing in the window, the guests three by three, what else is there, and 256 times how far the lights are down: with 2 only the lamp at the quiet table burns, and with 3 it calls the user.
// Who sits there, comes or goes is added to that, see `who` in hooks/alive.js.
const v = values({ x: [-1536, 510], y: [-1536, 510], w: [2, 2048], h: [2, 2048], front: [0, 1023], back: [0, 1023], mood: [0, 1023], dim: [0, 1023] });

// For each seat where the hips are in the drawing.
const SEATS = table([[933.7, 409.7], [163.7, 330.7], [868.2, 371.3], [98.2, 369], [582, 259.1], [432.2, 354.2]]);
// Cups that steam: those on the tables of the first four seats.
const CUPS = table([[915.7, 412.3], [199.7, 322.8], [850.2, 374], [134.1, 361.2]]);
// Lamps and candles: where they are, how far their light goes and how much of it comes and goes.
const LAMPS = table([[378.3, 163.9, 52, 0.05], [511.3, 113.8, 52, 0.05], [584.3, 158.3, 52, 0.05], [777.9, 246.7, 52, 0.05], [121, 276.4, 52, 0.05], [910.9, 317, 52, 0.05], [636.7, 360.7, 62, 0.06], [190.7, 341.1, 22, 0.1], [125.2, 379.4, 22, 0.1], [841.2, 381.7, 22, 0.1], [906.7, 420, 22, 0.1]]);
/** What falls or flies outside: its colour, for each number that hooks/alive.js has. */
const FLIES = table([[1, 1, 1], [1, 1, 1], [0.62, 0.74, 0.84], [0.95, 0.62, 0.72], [0.66, 0.76, 0.42], [0.74, 0.62, 0.9], [1, 0.84, 0.45], [0.8, 1, 0.5]]);

// Whoever comes in from the street, see hooks/ways.js. For the seats 1 to 5: where their way begins among the points below, how
// many pieces it has and how long it is, in metres. A point is a place in the room, x and y (from 1.5 down) in steps of 2 cm.
const WAYS = table([[0, 41, 17.57], [42, 8, 3.27], [0, 41, 17.57], [51, 23, 10.05], [75, 27, 11.55]]);
const WAY = table([3439, 12143, 20848, 29553, 38256, 43877, 44884, 50509, 58196, 66901, 76117, 84821, 93523, 102224, 107844, 109876, 109859, 109841, 109824, 110319, 110814, 111821, 113852, 116396, 119452, 124046, 131717, 139904, 148607, 157824, 166529, 175233, 183935, 192123, 200821, 209007, 217193, 224866, 232023, 234567, 235062, 235045, 3439, 11630, 20334, 28525, 36718, 44913, 51580, 54154, 50072, 3439, 12143, 21360, 30065, 39280, 43875, 44882, 51534, 59732, 68437, 77653, 86356, 95571, 103758, 108864, 110383, 111390, 110860, 109819, 107242, 102620, 96462, 88774, 80576, 3439, 12143, 20848, 29553, 38256, 43877, 44884, 50509, 58196, 66901, 75605, 84309, 93011, 101712, 107845, 109876, 109859, 109330, 109313, 110320, 111839, 113870, 118977, 127165, 133832, 139477, 147674, 156375]);
/** All seats: where they are in the room, which way they face, and how high the hips are. */
const CHAIRS = table([[12.7, -0.62, -1.5708, 0.55], [0.62, -9.1, 0, 0.55], [10.95, -0.62, -1.5708, 0.55], [0.62, -10.85, 0, 0.55], [4.55, -1.86, -1.1345, 0.53], [4.72, -6.03, -0.2618, 0.53]]);
/** The round tables of the first four seats, which stand on benches: their own, and the one next to it. */
const TABLES = table([[12.7, -1.42, 10.95, -1.42], [1.42, -9.1, 1.42, -10.85], [10.95, -1.42, 12.7, -1.42], [1.42, -10.85, 1.42, -9.1]]);
/** What else is in front of somebody on the way, as boxes in the room: the sofa, the end of the wall and the lamp. */
const BOXES = table([[5.75, 8.15, -4.43, -4.21], [5.75, 8.15, -5.05, -4.25], [5.94, 6.06, -3.42, -1.7], [8.34, 8.66, -4.51, -4.19]]);
const HIGH = table([[0.1, 0.85], [0.1, 0.5], [0, 0.64], [1.28, 1.6]]);
// How they look: whoever the user talks to, whose colours are those in the drawing (see `inkAt`), then the five from the street, the other AIs, the first one with a bow, and the barista in each of the OUTFITS, with the skin and the hair of the first one from the street. First skin, hair and shirt, then
// the colour of what they wear and what that is: a cap (1), headphones (2), a band around a bun (3) or a bow (4).
const LOOKS = table([[0, 0, 0], [13208930, 2892324, 13209466], [15712410, 11036986, 9413549], [9263676, 2300442, 14199910], [15779746, 4861730, 8361092], [14855040, 3811878, 9269091], [14855040, 2303531, 3119744], [15777172, 7223840, 9337824], [13208930, 2040883, 4881904], [15779746, 1909568, 3094100], [15779746, 11036986, 3356223], [14855040, 4861730, 16249058], [0, 0, 0], [0, 0, 16249058], [0, 0, 15324078], [0, 0, 3356223], [0, 0, 12035036], [0, 0, 16513007]]);
const WEARS = table([[12151116, 1], [14199910, 3], [0, 0], [15985368, 2], [12618302, 1], [12151116, 2], [2060126, 1], [16041550, 2], [3101892, 1], [15985368, 3], [12035036, 2], [3356223, 1], [12867402, 4], [14199910, 3], [12151116, 1], [13214298, 3], [15985368, 2], [12071983, 1]]);
/** The aprons of the barista. The sign on the front of the bar has the same colour, which tells what they wear. */
const APRONS = table([7309944, 8014387, 13214298, 5982854, 12071983]);
const SIGN = vec2(387.7, 299.5);

/** Where the pet lies, and for how many seconds a press makes it happy. */
const PET = vec2(466, 463), HAPPY = 3.2, BALL = vec2(488, 477);
/** The quiet table. */
const TABLE = vec2(912, 398);
/** How many signs there are, see hooks/alive.js, and the tip of one over the hips of who it belongs to. */
const KINDS = 10, TIP = 48.6;
/** How the app lets a number glide to where it goes, in seconds. */
const EASE = 0.3;
const noise = (n: number) => fract(sin(n * 127.1) * 43758.5);
const cosine = (a: number) => sin(a + 1.5708);
/** 1 up to `r`, and nothing beyond. */
const upTo = (d: number, r: number, soft: number) => 1 - smoothstep(r - soft, r + soft, d);
const spot = (q: vec2, c: vec2, r: number, soft: number) => upTo(length(vec2(q - c)), r, soft);
/** How far a point is from a line. */
const off = (q: vec2, a: vec2, b: vec2) => {
  const d = vec2(q - a), l = vec2(b - a);
  return length(vec2(d - l * clamp(dot(d, l) / max(dot(l, l), 0.0001), 0, 1)));
};
const line = (q: vec2, a: vec2, b: vec2, r: number, soft: number) => upTo(off(q, a, b), r, soft);

/** Is this bit of a number set? See hooks/alive.js. */
const has = (all: number, bit: number) => mod(floor(all / bit), 2);
/** How far down the house goes: its lowest edge has three corners, and every line of it has the same slope as the roof. */
const lowest = (x: number) => max(max(506.9 - 0.585 * abs(x - 151.7), 577 - 0.585 * abs(x - 548.7)), 546.4 - 0.585 * abs(x - 878.3));
/** How far a point is over the roof. */
const above = (q: vec2) => 24.4 + 0.585 * abs(q.x - 481.3) - q.y;
/** Where in the drawing a point of the window is. */
const inDrawing = (point: vec2, s: number) => vec2(v.x + v.w / 2 + (point.x - size.x / 2) / s, v.y + v.h / 2 - (point.y - size.y / 2) / s);

/** The first moment, or the app has just emptied what was kept: then nothing comes slowly. */
const isNew = () => first || state.at(vec2(9, 0)).y < 0.5;
/** Is what this paints as large as the drawing, and in the same place? See the state. */
const fits = () => state.at(vec2(9, 0)).y > 0.5;
/** How much everything moves. See the state. */
const moving = () => smoothstep(0, 1, state.at(vec2(9, 0)).z);
/**
 * A number that stands for several things must not stand for something else on its way. From
 * two moments one knows where it is going. In x the number before, in y where it seemed to
 * go, and in z the one that counts.
 */
const kept = (now: number, old: vec4) => {
  const goal = floor(old.x + (now - old.x) / (1 - exp(-max(dt, 0.001) / EASE)) + 0.5);
  const isSure = abs(goal - old.y) < 0.5 && goal > -0.5 && goal < 1023.5;
  return isNew() ? vec4(now, floor(now + 0.5), floor(now + 0.5), 0) : vec4(now, goal, isSure ? goal : old.z, 0);
};

/** What such a number says at the first moment, or -1 if it is still on its way from another one. */
const atFirst = (now: number) => (abs(now - floor(now + 0.5)) < 0.01 ? floor(now + 0.5) : -1);
/**
 * The same for a number that says who is there and who comes or goes. There a wrong one would let somebody jump to another
 * seat, and on a busy computer the moments are too uneven to tell where it is going. So it counts once it stands still:
 * in y for how many moments it has, in z the number, or -1 as long as nobody knows, and in w the one before. Only while
 * nobody knows any number, because the app has just emptied all this, two moments that agree are enough: y has the first, below 0.
 */
const settled = (now: number, old: vec4) => {
  if (isNew()) return vec4(now, 0, atFirst(now), atFirst(now));
  const whole = floor(now + 0.5), off = abs(now - whole), goal = kept(now, old).y;
  const still = abs(now - old.x) < 0.8 * max(dt, 0.004) && off < 0.35 ? max(old.y, 0) + 1 : 0;
  if (old.z < -0.5 && still < 2.5) return vec4(now, still > 0.5 ? still : -2 - goal, goal > -0.5 && goal < 1023.5 && abs(old.y + 2 + goal) < 0.5 ? goal : -1, -1);
  return vec4(now, clamp(still, 0, 9), still > 2.5 ? whole : old.z, old.z);
};

/** How far the lights are down. What else is in that number is less than 256, so this is right on its way, too. */
const level = () => floor((v.dim + 0.5) / 256);
/** For how many seconds the door opens before somebody comes in, how fast they walk, in metres a second, and how long they take to sit down. If several go, each waits so long for the one before. */
const OPENS = 0.5, PACE = 1.5, SITS = 3.2, GAP = 1.4;
/** Sitting down: they turn round, hop onto the seat, and put their laptop on the table and open it. Together these are SITS. */
const TURNS = 0.55, HOPS = 1.15, UNPACKS = 1.5;

/**
 * Cells: the three numbers, the last one with whether it is night, then for each seat what is on
 * its sign, how large that is, whether somebody is there and how much they type, then how dark it
 * is with a 1 if what this paints fits the drawing (0 too while there is nothing here yet), how much everything moves and how quiet it is, then how happy
 * the pet is, how much the barista greets, how much music there is and whether somebody needs the user, then for how many seconds
 * the pet is happy, the barista greets and whoever the user talks to waves, because somebody has pressed on them, and last for
 * each seat how far its sign has come out, and for how many seconds it has said that a job is done. After that the number with the lights and with whoever comes or goes, as it is
 * and as it was, and for each seat the seconds since that began, what they do there: they come (1), sit (2) or go (3), how they
 * look, for the first ones as hooks/ways.js says it and for the others as the drawing does, and whether their laptop is packed
 * already. The last ones have the colour of the street, which is that of the sky next to the door, and what the barista wears,
 * then what the pet does, and which part of the drawing was in the window a moment ago.
 */
const state = buffer({ size: [40, 1], float: 32, filter: 'nearest' }, (p) => {
  const i = p.cell.x;
  const old = state.at(vec2(i, 0));
  if (i < 0.5) return settled(v.front, old);
  if (i < 1.5) return settled(v.back, old);
  if (i < 2.5) {
    // The drawing knows whether it is night, and the app does not say so. It shows where the ground is free: below the
    // house, or in the corner that is further from it. Close to the bar or to the window it is a place in the sky.
    const s = min(size.x / v.w, size.y / v.h);
    const [low, left, right] = [inDrawing(vec2(size.x / 2, size.y * 0.01), s), inDrawing(vec2(size.x * 0.01, size.y * 0.99), s), inDrawing(vec2(size.x * 0.99, size.y * 0.99), s)];
    const isLow = low.y > lowest(low.x) + 8;
    const sky = v.x < 225 ? vec2(236, 158) : vec2(798, 114);
    const ground = scene.sample(v.w < 600 ? vec2(((sky.x - v.x - v.w / 2) * s) / size.x + 0.5, 0.5 - ((sky.y - v.y - v.h / 2) * s) / size.y) : vec2(isLow ? 0.5 : above(left) > above(right) ? 0.01 : 0.99, isLow ? 0.01 : 0.99));
    const mood = kept(v.mood, old);
    return vec4(mood.x, mood.y, mood.z, ground.x + ground.y + ground.z < 1.5 ? 1 : 0);
  }
  const mood = state.at(vec2(2, 0)).z;
  // The lights go down slowly, and up at once. Before a new drawing comes everything goes to where the drawings have it, and
  // after it everything begins there: so nobody sees that the app has stopped it in between.
  if (i > 8.5 && i < 9.5) {
    const down = min(level(), 1), quiet = clamp(level() - 1, 0, 1);
    const moves = has(mood, 256) > 0.5 || level() > 1.5 ? -dt * 1.7 : dt * 0.7;
    // The window has another part of the drawing at once, but the app lets the numbers for it glide there. Until they
    // have arrived everybody would have the wrong size, so there is only the drawing, and then everything begins.
    const was = state.at(vec2(33, 0)), isThere = was.z < 0.5 || length(vec4(vec4(v.x, v.y, v.w, v.h) - was)) < 1.7 * max(dt, 0.004) ? 1 : 0;
    return isNew() ? vec4(down, isThere, 0, quiet) : vec4(old.x + clamp(down - old.x, -dt * 1.6, dt * mix(0.22, 0.6, quiet)), isThere, clamp(old.z + moves, 0, 1), old.w + clamp(quiet - old.w, -dt * 0.9, dt * 0.6));
  }
  if (i > 34) return strolling(8);
  if (i > 33) {
    // The dark is nearly the same all over them.
    const dark = evening(vec2(SEATS.at(0).x, SEATS.at(0).y - 19));
    return vec4(inkAt(-2.5, -19, dark), inkAt(11, -27, dark), inkAt(-6, -14, dark), 0);
  }
  if (i > 32.5) return vec4(v.x, v.y, v.w, v.h);
  if (i > 26.5) return strolling(i - 27);
  if (i > 25.5) {
    // What the barista wears: the apron that is most like the sign on the bar.
    const c = scene.sample(vec2(onScreen(SIGN, min(size.x / v.w, size.y / v.h)) * 0.5 + 0.5)), dark = evening(SIGN);
    let best = 9, which = 0;
    for (let n = 0; n < 5; n++) {
      const off = length(vec3(vec3(c.x, c.y, c.z) - mix(colourOf(APRONS.at(n)), DUSK, dark)));
      if (off < best) which = n;
      best = min(best, off);
    }
    return vec4(which, 0, 0, 0);
  }
  if (i > 24.5) return scene.sample(vec2(onScreen(vec2(905, 235), min(size.x / v.w, size.y / v.h)) * 0.5 + 0.5));
  if (i > 18.5) return visit(i - 19, old);
  if (i > 17.5) return settled(v.dim, old);
  if (i > 11.5) {
    // At the quiet table nobody holds up a sign.
    const now = level() > 1.5 ? 0 : signAt(i - 12);
    return vec4(isNew() ? (now > 1.5 ? 1 : 0) : clamp(old.x + (now > 1.5 ? dt * 2.4 : -dt * 3), 0, 1), isNow(now, 7) ? old.y + dt : 0, 0, 0);
  }
  if (i > 10.5) {
    // The app tells here of a press on the messages too, and at once. The hook only hears of those beside them.
    let onPet = 0, onHost = 0, onMain = 0;
    const s = min(size.x / v.w, size.y / v.h);
    for (const one of pointers) {
      const q = inDrawing(one.at, s);
      const isNow = one.down > 0.5 && one.age < 0.0005 && level() < 1.5 ? 1 : 0;
      onPet = max(onPet, isNow * (length(vec2(q.x - petNow().x, q.y - petNow().y + 14)) < 34 ? 1 : 0));
      onHost = max(onHost, isNow * (length(vec2(q.x - poses.at(vec2(6, 2)).x, q.y - poses.at(vec2(6, 2)).y - 12)) < 34 ? 1 : 0));
      onMain = max(onMain, isNow * (length(vec2(q.x - SEATS.at(0).x, q.y - SEATS.at(0).y + 14)) < 34 ? 1 : 0));
    }
    // Whoever is pressed on again goes on with what they do.
    const pet = old.x > 0 ? old.x + dt : onPet * 0.001, host = old.y > 0 ? old.y + dt : onHost * 0.001;
    // Whoever the user talks to waves as soon as their mug is back on the table.
    const last = acts.at(vec2(0, 12)), main = old.z > 0 ? old.z + (isNow(last.x, SIPS) && last.y < 7.4 ? 0 : dt) : onMain * 0.001;
    return isNew() ? vec4(0, 0, 0, 0) : vec4(pet > HAPPY ? 0 : pet, host > HAPPY ? 0 : host, main > HAPPY ? 0 : main, 0);
  }
  // What comes and goes with a click does so quickly, but not at once.
  if (i > 9.5) {
    const soon = min(1, dt * 6);
    const pressed = state.at(vec2(11, 0));
    const asked = clamp(level() - 2, 0, 1);
    return isNew() ? vec4(0, 0, has(mood, 128), asked) : vec4(mix(old.x, pressed.x > 0 ? 1 : 0, soon), mix(old.y, max(pressed.y > 0 ? 1 : 0, has(mood, 512)), soon), mix(old.z, has(mood, 128), soon), mix(old.w, asked, min(1, dt * 1.5)));
  }
  // Ten seconds after a job is done the coffee comes, also while hooks/alive.js has to keep its numbers as they are.
  const said = signAt(i - 3), there = isIn(i - 3), now = isNow(said, 7) && state.at(vec2(i + 9, 0)).y > KINDS ? KINDS : said;
  // What is on a sign goes before something else comes. A sign that goes in takes it along, and one that comes out has it already.
  const isOut = state.at(vec2(i + 9, 0)).x > 0;
  const isSame = abs(now - old.x) < 0.5 || (now < 1.5 && isOut);
  const isNext = now < 1.5 || old.x < 1.5;
  const large = isSame ? min(1, old.y + dt * 3.5) : isNext ? 1 : max(0, old.y - dt * 4.5);
  return isNew() ? vec4(now, 1, there, 0) : vec4(isSame || (large > 0 && !isNext) ? old.x : now, large, mix(old.z, there, min(1, dt * 2)), mix(old.w, abs(now - 3) < 0.5 ? 1 : 0, min(1, dt * 3)));
});
/**
 * The number of the sign over a seat: 0 if nobody sits there. Whoever the user talks to always sits there, so
 * with them it is KINDS: a cup of coffee.
 */
const signOf = (seat: number) => {
  const all = isNew() ? atFirst(seat < 2.5 ? v.front : v.back) : state.at(vec2(seat < 2.5 ? 0 : 1, 0)).z;
  const sign = floor(mod(floor(max(all, 0) / pow(KINDS, mod(seat, 3)) + 0.001) + 0.5, KINDS));
  return seat < 0.5 && sign < 0.5 && all > -0.5 ? KINDS : sign;
};

/** Is the seat one of `all`, where each has a bit? */
const isOf = (all: number, k: number) => mod(floor(all / pow(2, k - 1) + 0.01), 2);
/** What hooks/ways.js says about who comes and goes, or 0 as long as nobody knows: see `who` in hooks/alive.js. */
const heard = () => mod(max(isNew() ? atFirst(v.dim) : state.at(vec2(18, 0)).z, 0), 256);
/**
 * Does somebody sit there? While nobody walks `heard` says so for each seat, so that a sign can change and nobody is gone for a
 * moment. While somebody does, it is whoever has a sign, because then no sign changes.
 */
const isIn = (k: number) => {
  const now = heard(), part = floor(now / 32), seat = isOf(mod(now, 32), k), sign = signOf(k) > 0.5 ? 1 : 0;
  return k < 0.5 ? 1 : part < 3.5 ? sign : part < 4.5 ? seat : sign * (1 - seat);
};
/** The sign that shows over a seat: whoever is on the way has none. */
const signAt = (k: number) => (k < 0.5 || (isNew() ? isIn(k) > 0.5 : isNow(state.at(vec2(19 + k, 0)).y, 2)) ? signOf(k) : 0);

/**
 * Who comes, sits and goes, as hooks/ways.js tells it. They come when they hear it, pack their laptop when they hear that, and
 * get up when it says so. The app empties what is kept here whenever it likes once it has got new numbers. Whoever was on the
 * way then sits there already, or is out: nobody comes in through the door twice.
 */
const visit = (k: number, old: vec4) => {
  const now = heard(), part = floor(now / 32), isStart = isNew(), told = part < 3.5 ? now : 0;
  const isNews = !isStart && now > 0.5 && abs(mod(state.at(vec2(18, 0)).w, 256) - now) > 0.5;
  // Up to 70 it is one of them and how they look, and from there on several, who do it one after the other. See `say` in hooks/ways.js.
  const isOne = told - 1 < 70 - 0.5, goes = floor((isOne ? (told - 1) / 35 : (told - 1 - 70) / 28) + 0.01);
  // Several are at least two, so a 4 stands for all five.
  let n = isOne ? told - 1 - 35 * goes : told - 1 - 70 + 3 - 28 * goes;
  if (!isOne && isNow(n, 4)) n = 31;
  let isIt = isOne && told > 0.5 && abs(floor(n / 7 + 0.01) + 1 - k) < 0.5 ? 1 : 0, before = 0;
  if (!isOne && k > 0.5) {
    isIt = isOf(n, k);
    for (let one = 1; one < 5; one++) before += one < k - 0.5 ? isOf(n, one) : 0;
  }
  // Whoever is in the drawing has a badge there, and keeps its number while they pack: `poses` has to know it as long as they sit.
  const look = max(badgeOf(k), isOne ? isIt * mod(n, 7) : 0), since = min(old.x + dt, 99), way = walkOf(k);
  if (part > 4.5 && k > 0.5 && isOf(mod(now, 32), k) > 0.5) {
    // Out through the door everybody has another way to go, and nobody meets. Only the third seat has the same one as the first.
    if (isNews) return vec4(UNPACKS - GAP * (isNow(k, 3) ? 1.5 * mod(now, 2) : 0), 3, old.z, 1);
    if (isStart || old.y < 2.5) return vec4(0, 0, 0, 0);
  }
  if (isIt > 0.5 && goes > 0.5 && old.y < 2.5) return vec4(isStart ? UNPACKS : -0.4, 3, look, 0);
  if (isIt > 0.5 && goes < 0.5 && isNews) return vec4(-GAP * before, 1, look, 0);
  const isHere = isIt > 0.5 || isIn(k) > 0.5, sits = isHere ? vec4(99, 2, look, 0) : vec4(0, 0, 0, 0);
  if (isStart || old.y < 0.5) return sits;
  // Whoever has arrived sits there. If the user has asked for a new drawing they are in it already, and not on the way as well.
  if (old.y < 1.5) return isIt > 0.5 || (isHere && since > OPENS + way && since < OPENS + way + SITS) ? vec4(since, 1, old.z, 0) : sits;
  if (old.y < 2.5) return sits;
  if (old.w > 0.5) return since > way + SITS + 1 ? vec4(0, 0, 0, 0) : vec4(since, 3, old.z, 1);
  // Called again before they have got up, they put their things on the table again.
  return isIt > 0.5 ? vec4(min(since, UNPACKS), 3, old.z, 0) : isHere ? vec4(OPENS + way + SITS - UNPACKS, 1, old.z, 0) : vec4(0, 0, 0, 0);
};
/** How many seconds it takes to walk from the door to a seat. */
const walkOf = (k: number) => WAYS.at(max(k - 1, 0)).z / PACE + 0.4;

/** How much what a cell of the state says is that somebody needs the user. It changes with the size, and so not at once. */
const asks = (here: vec4) => (abs(here.x - 8) < 0.5 ? here.y : 0);
/** The paper of a sign. */
const paperOf = (here: vec4) => mix(vec3(1, 0.98, 0.94), vec3(1, 0.847, 0.451), asks(here));
/** One sign beside the other, each in a field of 32 x 17: what kind of work it is. */
const signs = buffer({ size: [384, 34], filter: 'mipmap' }, (p) => {
  const i = floor(p.cell.x / 64);
  const here = state.at(vec2(3 + i, 0));
  const k = here.x;
  const large = max(smoothstep(0, 1, here.y), 0.05);
  const e = 0.27 / large;
  const c = vec2((p.cell.x - i * 64 - 31.5) / 2 / large, (16.5 - p.cell.y) / 2 / large);
  let brown = 0, red = 0, gold = 0, blue = 0, white = 0, green = 0;
  if (k < 2.5) {
    for (let d = 0; d < 3; d++) brown = max(brown, spot(c, vec2(d * 7 - 7, 1 - 3 * max(0, sin(time * 3.2 - d * 0.7))), 2.2, e));
  } else if (k < 3.5) {
    // A pencil that writes a line. At its end the line fades, and the pencil goes back to where the next one begins.
    const run = fract(time * 0.4 + i * 0.3);
    const wrote = smoothstep(0, 0.7, run), back = smoothstep(0.76, 1, run);
    const tip = vec2(-6 + 10 * (wrote - back), 4 + 0.6 * sin(time * 9) * (1 - back) * smoothstep(0, 0.1, run) - 2.5 * sin(back * 3.1416));
    brown = max(smoothstep(0, 0.06, run) * smoothstep(0.88, 0.76, run) * line(c, vec2(-7, 5.4), vec2(-6.9 + 10 * wrote, 5.4), 0.85, e), line(c, tip, vec2(tip.x + 1.7, tip.y - 1.7), 0.9, e));
    gold = line(c, vec2(tip.x + 3, tip.y - 3), vec2(tip.x + 7, tip.y - 7), 1.9, e);
  } else if (k < 4.5) {
    // A book, and one of its pages turns.
    const down = c.y + 0.22 * abs(c.x) - 1.2;
    red = max(upTo(abs(c.x), 9.6, e) * upTo(abs(down), 6.2, e) - upTo(abs(c.x), 8.4, e) * upTo(abs(down), 5, e), upTo(abs(c.x), 0.6, e) * upTo(abs(down), 5.6, e));
    white = upTo(abs(c.x), 8.4, e) * upTo(abs(down), 5, e);
    const page = 8.4 * cosine(time * 1.1 + i);
    red = max(red, 0.6 * upTo(abs(c.x - page), 0.45, e) * white);
  } else if (k < 5.5) {
    // A magnifying glass that looks around.
    const m = vec2(-1.5 + 2.6 * sin(time * 1.6 + i), -1.2 + 1.4 * sin(time * 2.1 + i));
    brown = max(spot(c, m, 5.1, e), line(c, vec2(m.x + 3.6, m.y + 3.6), vec2(m.x + 6.4, m.y + 6.4), 1.2, e));
    blue = spot(c, m, 3.4, e);
  } else if (k > KINDS - 0.5) {
    // A cup of coffee, and its steam.
    const side = vec2(4.2, 1);
    red = max(upTo(abs(c.x + 1), 5 - 0.22 * abs(c.y), e) * upTo(abs(c.y - 1.7), 3.4, e), spot(c, side, 3.4, e) - spot(c, side, 1.8, e));
    brown = max(line(c, vec2(-7, 6.6), vec2(5, 6.6), 0.6, e), upTo(abs(abs(c.x + 1 + 0.6 * sin(c.y * 1.4 - time * 3.2)) - 1.8), 0.6, e) * upTo(abs(c.y + 5), 2.2, e));
  } else if (k > 8.5) {
    // Something went wrong.
    red = max(line(c, vec2(-4, -4), vec2(4, 4), 1.6, e), line(c, vec2(-4, 4), vec2(4, -4), 1.6, e));
  } else if (k > 7.5) {
    // Somebody needs the user.
    brown = max(line(c, vec2(0, -5.2), vec2(0, 0.8), 1.7, e), spot(c, vec2(0, 5), 1.8, e));
  } else if (k > 6.5) {
    // Done.
    green = max(line(c, vec2(-5, 0.4), vec2(-1.2, 4.2), 1.5, e), line(c, vec2(-1.2, 4.2), vec2(5.4, -3.8), 1.5, e));
  } else {
    // An hourglass. Its sand runs through, and then it is turned round.
    const run = fract(time * 0.36 + i * 0.21);
    const turned = 3.1416 * smoothstep(0.86, 1, run);
    const g = vec2(c.x * cosine(turned) + c.y * sin(turned), c.y * cosine(turned) - c.x * sin(turned));
    const wide = 0.9 + 0.62 * abs(g.y);
    const sand = min(1, run / 0.86);
    brown = max(upTo(abs(g.x), wide + 1.1, e) * upTo(abs(g.y), 6.6, e), upTo(abs(g.x), 6, e) * upTo(abs(abs(g.y) - 6.6), 0.9, e));
    white = upTo(abs(g.x), wide - 0.4, e) * upTo(abs(g.y), 5.7, e);
    gold = white * (g.y < 0 ? upTo(-g.y, 5.7 * (1 - sand), e) : upTo(5.7 - g.y, 5.7 * sand, e));
  }
  const a = mix(paperOf(here), vec3(0.42, 0.29, 0.216), brown);
  const b = mix(vec3(mix(a, vec3(1, 1, 1), white)), vec3(0.71, 0.36, 0.25), red);
  const all = mix(vec3(mix(b, vec3(0.886, 0.63, 0.24), gold)), vec3(0.81, 0.9, 0.92), blue);
  return vec4(mix(vec3(all), vec3(0.3, 0.6, 0.39), green), 1);
});


/** For every few points: how far off in the window they are taken from (x, y), light that comes and goes (z) and steam (w). */
const moves = buffer({ scale: 0.2, float: 16 }, (p) => {
  const s = min(size.x / v.w, size.y / v.h);
  const q = inDrawing(p.point, s);
  const begun = moving();
  const known = state.at(vec2(2, 0));
  const quiet = state.at(vec2(9, 0)).w;
  const dark = state.at(vec2(9, 0)).x;
  let ox = 0, oy = 0, glow = 0, steam = 0;

  // The trees, more the higher they are over the roof. The sun and the moon stay where they are.
  const over = above(q);
  // A tower beside them stands still. Where something flies as well there are houses or rocks, and nothing sways.
  const tower = has(known.z, 64);
  const sway = begun * (mod(known.z, 64) > 0.5 ? 1 - tower : 1) * smoothstep(0, 110, over) * (1 - smoothstep(mix(840, 672, tower), mix(872, 692, tower), q.x));
  ox += sway * (1.9 * sin(time * 0.8 + q.x * 0.018) + 0.5 * sin(time * 1.7 + q.x * 0.05 + q.y * 0.04));
  oy += sway * 0.5 * sin(time * 1.1 + q.x * 0.03);

  // The pet breathes. When somebody has clicked on it, it hops, see `leaping`.
  const pet = vec2(q - PET);
  const furry = begun * step2(state.at(vec2(27, 0)).z, 0.3) * upTo(length(vec2(pet.x, (pet.y + 14) * 1.3)), 29, 7);
  oy -= furry * pet.y * 0.035 * sin(time * 1.25);
  ox += furry * 0.7 * smoothstep(-6, -26, pet.y) * sin(time * 0.6);

  // With the lights down only the lamps shine. By day it stays bright outside, because the app writes there in dark letters.
  const inside = smoothstep(4, -4, over) * smoothstep(4, -4, q.y - lowest(q.x)) * smoothstep(-3, 3, q.x - 25 * smoothstep(410, 398, q.y)) * smoothstep(3, -3, q.x - 1030 + 25 * smoothstep(447, 437, q.y));
  glow -= (dark * 0.46 + quiet * mix(0.03, 0.24, known.w)) * max(known.w, inside);
  // Lamps and candles, each in its own time.
  for (let k = 0; k < 11; k++) {
    const lamp = LAMPS.at(k);
    const far = clamp(1 - length(vec2(q.x - lamp.x, q.y - lamp.y)) / lamp.z, 0, 1);
    const own = k < 7 ? sin(time * 0.9 + k * 2.1) : 0.6 * sin(time * 3.1 + k * 1.7) + 0.4 * sin(time * 4.7 + k);
    glow += far * far * (lamp.w * own * begun + dark * (1 - quiet) * (k < 7 ? 0.5 : 0.34));
  }
  // The lamp at the quiet table, which slowly grows brighter and darker while somebody needs the user.
  const near0 = clamp(1 - length(vec2(q.x - TABLE.x, (q.y - TABLE.y) * 1.25)) / 92, 0, 1);
  glow += quiet * near0 * (0.85 + (0.35 + 0.35 * sin(time * 1.9)) * smoothstep(0, 1, state.at(vec2(10, 0)).w));
  // The bulbs on the wires along both walls.
  const along = abs(q.x - 481.3) / 13.45;
  const bulb = floor(along) + (q.x < 481.3 ? 50 : 0);
  glow += begun * 0.11 * (1 - smoothstep(2, 9, abs(over + 17.4))) * step2(along, q.x < 481.3 ? 32.6 : 37.6) * sin(time * (1 + noise(bulb)) + bulb * 2.4);

  // Steam.
  for (let k = 0; k < 5; k++) {
    // The last one is the barista's, wherever it is. Nothing rises from a table while somebody drinks.
    const mug = poses.at(vec2(6, 2)), cup = k < 4 ? CUPS.at(min(k, 3)) : vec2(mug.z, mug.w - 4);
    const up = cup.y - q.y;
    const is = k < 4 ? poses.at(vec2(k, 18)).z * (1 - poses.at(vec2(k, 18)).w) : acts.at(vec2(6, 13)).w > 1.5 ? poses.at(vec2(6, 18)).z : 0;
    const wide = 1.6 + up * 0.1;
    const aside = (q.x - cup.x - up * 0.14 * sin(up * 0.16 - time * 1.4 + k)) / wide;
    steam += is * exp(-aside * aside) * smoothstep(0, 5, up) * (1 - smoothstep(12, 32, up)) * (0.55 + 0.45 * sin(up * 0.3 - time * 2.2 + k * 2));
  }
  // The drawing has everybody as large as they are, for as long as it is alone. Under those who move their heads are drawn in,
  // or they would show beside them.
  // For that they go along with the one that is painted. Whoever is not in the drawing yet has none, and what is behind them stays as it is.
  for (let k = 0; k < 6; k++) {
    // Their body stays where it is.
    const seat = SEATS.at(k), gone = poses.at(vec2(k, 22)), x = q.x - seat.x - gone.x, y = q.y - seat.y + 29 - gone.y, far = length(vec2(x, y * 0.75));
    const drawn = gone.z * clamp(24 / max(far, 0.001) - 1, 0, 1), along = clamp((30 - far) * 0.07, 0, 1) * clamp((16 - y) * 0.08, 0, 1);
    ox += x * drawn - gone.x * along;
    oy += y * drawn - gone.y * along;
  }
  // Where the window has another shape than the drawing, its edge goes on.
  ox += clamp(q.x, v.x + 2, v.x + v.w - 2) - q.x;
  oy += clamp(q.y, v.y + 2, v.y + v.h - 2) - q.y;
  return vec4((ox * s) / size.x, (-oy * s) / size.y, glow, clamp(steam * begun, 0, 1) * 0.34);
});
const step2 = (x: number, end: number) => (x < end ? 1 : 0);

/** The café, with every point where it is at the moment, and in its light. Points that are taken from nearby are quick to get. */
const life = picture((p) => {
  const m = moves.sample(p.uv, 0);
  const c = scene.sample(vec2(p.uv.x + clamp(m.x, -0.06, 0.06), p.uv.y + clamp(m.y, -0.06, 0.06)));
  const warm = max(m.z, 0) * 0.6;
  return vec4(mix(c.x * (1 + m.z) + warm, 1, m.w), mix(c.y * (1 + m.z) + warm * 0.72, 1, m.w), mix(c.z * (1 + m.z) + warm * 0.28, 1, m.w), 1);
});

/** Where a point of the drawing is on the screen, from -1 to 1. */
const onScreen = (q: vec2, s: number) => vec2(((q.x - v.x - v.w / 2) * s * 2) / size.x, ((v.y + v.h / 2 - q.y) * s * 2) / size.y);
/** The corners of a shape, one after the other: 0 or 1 to the right, and 0 or 1 down. */
const corner = (vertex: number) => vec2(mod(vertex, 2), floor(vertex / 2));

// ---------- whoever comes in from the street, and goes there ----------

/** A colour that is written as one number. */
const colourOf = (all: number) => vec3(floor(all / 65536) / 255, mod(floor(all / 256), 256) / 255, mod(all, 256) / 255);
const spotOf = (i: number) => vec2(mod(WAY.at(i), 512) * 0.025, 1.5 - floor(WAY.at(i) / 512) * 0.025);
/** Where somebody is after so many metres of their way. */
const stepAt = (k: number, metres: number) => {
  const w = WAYS.at(max(k - 1, 0));
  const at = clamp(metres / w.z, 0, 1) * w.y, i = min(floor(at), w.y - 1);
  return vec2(mix(spotOf(w.x + i), spotOf(w.x + i + 1), at - i));
};
/** The same, and where they look: towards what comes next, so that they go round the corners. */
const along = (k: number, metres: number) => {
  if (k > 5.5) {
    // The barista walks straight on behind the bar.
    const start = acts.at(vec2(6, 13)), goal = post(acts.at(vec2(6, 12)).z), way = vec2(goal.x - start.x, goal.y - start.y);
    return vec3(vec2(vec2(start.x, start.y) + way * clamp(metres / max(length(way), 0.001), 0, 1)), atan(way.y, way.x));
  }
  const d = clamp(metres, 0.25, WAYS.at(max(k - 1, 0)).z - 0.25);
  const [here, back, ahead] = [stepAt(k, metres), stepAt(k, d - 0.25), stepAt(k, d + 0.25)];
  return vec3(here, atan(ahead.y - back.y, ahead.x - back.x));
};
/** Where a point of the room is in the drawing, as `at` in hooks/plan.js, and where a direction points. */
const seen = (p: vec3) => vec2(481.3 + 37.45 * (p.x + p.y), 141.45 + 21.91 * p.x - 21.9 * p.y - 42.95 * p.z);
const aim = (p: vec3) => vec2(37.45 * (p.x + p.y), 21.91 * p.x - 21.9 * p.y - 42.95 * p.z);
/** How far a direction points towards the viewer. */
const near = (p: vec3) => 0.5717 * (p.x - p.y) + 0.5885 * p.z;
/** Three axes after turning by `yaw`, then nodding by `pitch`, then tilting by `roll`: ahead, to the left and up. */
const ahead = (yaw: number, pitch: number) => vec3(cosine(yaw) * cosine(pitch), sin(yaw) * cosine(pitch), -sin(pitch));
const upward = (yaw: number, pitch: number, roll: number) => vec3(vec3(cosine(yaw) * sin(pitch), sin(yaw) * sin(pitch), cosine(pitch)) * cosine(roll) - vec3(-sin(yaw), cosine(yaw), 0) * sin(roll));
const leftward = (yaw: number, pitch: number, roll: number) => vec3(vec3(-sin(yaw), cosine(yaw), 0) * cosine(roll) + vec3(cosine(yaw) * sin(pitch), sin(yaw) * sin(pitch), cosine(pitch)) * sin(roll));
/** So far ahead of a point, to its left and over it, for somebody who looks that way. */
const from = (o: vec3, yaw: number, f: number, l: number, u: number) => vec3(o.x + f * cosine(yaw) - l * sin(yaw), o.y + f * sin(yaw) + l * cosine(yaw), o.z + u);
/** Where a knee or an elbow is between two ends, bent towards `pole`. */
const bend = (a: vec3, b: vec3, one: number, other: number, pole: vec3) => {
  const way = vec3(b - a);
  const far = max(length(way), 0.001), long = min(far, (one + other) * 0.999);
  const u = vec3(way / far);
  const t = (one * one - other * other + long * long) / (2 * long);
  return vec3(a + u * t + normalize(vec3(pole - u * dot(pole, u))) * sqrt(max(one * one - t * t, 0)));
};
/** From 0 to 1 between two times, and up to 1 and back to 0 with so many seconds for each. */
const during = (t: number, start: number, end: number) => smoothstep(start, end, t);
const pulse = (t: number, start: number, end: number, soft: number) => smoothstep(start, start + soft, t) * (1 - smoothstep(end - soft, end, t));

// ---------- what everybody does ----------

/** What somebody does: they sit there, have nothing to do, think, type, read, search, lean back, cheer, wait for the user, sulk, sip, chat or stretch. The first ones have the numbers of the signs. */
const SITS_THERE = 0, RESTS = 1, THINKS = 2, TYPES = 3, READS = 4, SEARCHES = 5, LEANS = 6, CHEERS = 7, WAITS = 8, SULKS = 9, SIPS = 10, CHATS = 11, STRETCHES = 12;
const isNow = (what: number, one: number) => abs(what - one) < 0.5;

/** What the guest of a seat does at the moment, who has done `last` for so many seconds. */
const wanted = (k: number, last: number, since: number) => {
  const here = state.at(vec2(19 + k, 0));
  // Whoever sits there before anybody has told what they do begins to work: nobody waits like a statue for those who are still on the way.
  const shown = signOf(k), sign = shown < 0.5 ? TYPES : shown > 8.5 && !isNow(shown, 9) ? 1 : shown;
  if (here.y < 0.5 || here.y > 2.5 || (here.y < 1.5 && here.x < OPENS + walkOf(k) + SITS)) return SITS_THERE;
  // What is short is done to its end.
  if (isNow(last, SIPS) && since < 7.4 && sign < 7.5) return SIPS;
  if (k < 0.5 && state.at(vec2(11, 0)).z > 0) return WAITS;
  if (isNow(last, STRETCHES) && since < 4.6 && sign < 6.5) return STRETCHES;
  if (sign > 6.5) return isNow(sign, 7) && ((isNow(last, CHEERS) && since > 2.3) || isNow(last, RESTS)) ? RESTS : sign;
  // Neighbours on a bench who have nothing to do turn to each other.
  const beside = signOf(k < 0.5 ? 2 : k < 1.5 ? 3 : k < 2.5 ? 0 : 1);
  if (sign < 1.5) return k < 3.5 && beside > 0.5 && beside < 1.5 ? CHATS : RESTS;
  // Now and then they stretch, or take a sip if there is a mug. Everybody does so at another time.
  const t = mod(time + 11 + 17 * k, 58);
  if (t > 50 && t < 51 && since > 3) return k < 3.5 ? SIPS : STRETCHES;
  if (t > 23 && t < 24 && since > 3) return STRETCHES;
  return sign;
};

/**
 * One line of numbers for somebody who has done `what` for `t` seconds, as in hooks/moves.js. Line by line: how they lean, bend aside and turn their
 * shoulders, and how high these are; where the head looks and how it tilts, and how far they are over the seat; the left hand,
 * and how far the laptop is open; the right hand, and the book; the feet, each ahead and down; and last if the right hand has the mug.
 */
const doing = (line: number, what: number, t: number, k: number) => {
  const isBench = k < 3.5, hips = isBench ? 0.55 : 0.53, desk = isBench ? 0.795 : 0.625, reach = isBench ? 0.6 : 0.33;
  // The hand on the viewer's side: 1 for the left one, -1 for the right one.
  const nearer = CHAIRS.at(k).z < -0.7854 ? 1 : -1;
  let lean = 0.1, side = 0, twist = 0, over = 0, open = 1.85, book = 0, cup = 0, breath = isNow(what, SITS_THERE) ? 0 : 1, swings = 0.7;
  let look = vec3(0, 0.2, 0), left = vec3(reach - 0.03, 0.085, desk + 0.055), right = vec3(reach - 0.03, -0.085, desk + 0.055);
  if (isNow(what, SITS_THERE)) swings = 0;
  else if (isNow(what, TYPES)) {
    // Bursts of typing, a look over the text, and a short think.
    const m = mod(t, 9.6), w = 0.6545;
    const thinks = pulse(m, 5.3, 7.5, 0.45), scrolls = pulse(m, 2.7, 3.7, 0.3), busy = (1 - thinks) * (1 - scrolls);
    left = vec3(left + vec3(0.012 * sin(9 * w * t + k), 0.022 * sin(5 * w * t + k), 0.034 * max(0, sin(31 * w * t + k)) * (0.65 + 0.35 * sin(7 * w * t + 2 * k))) * busy);
    right = vec3(right + vec3(0.012 * sin(8 * w * t + k), 0.022 * sin(6 * w * t + k + 1), 0.034 * max(0, sin(29 * w * t + k + 2.4)) * (0.65 + 0.35 * sin(5 * w * t + 2 * k + 4.8))) * busy);
    right = vec3(mix(right, vec3(reach - 0.075, -0.02 + 0.03 * sin(16 * w * t), desk + 0.05), scrolls));
    right = vec3(mix(right, vec3(0.235, -0.05, hips + 0.44), thinks));
    lean += 0.018 * sin(w * t + k) - 0.05 * thinks;
    look = vec3(0.1 * sin(2 * w * t + k) + 0.05 * sin(5 * w * t + k + 1) - 0.3 * thinks + 0.12 * scrolls, 0.2 + 0.03 * sin(3 * w * t + k) - 0.24 * thinks + 0.018 * sin(15 * w * t) * busy, 0.02 * sin(w * t + k) + 0.09 * thinks);
    side = 0.018 * sin(w * t + k + 1);
    swings = 0.35 + 0.65 * thinks;
  } else if (isNow(what, THINKS)) {
    // A hand at the chin. The eyes go up and come back.
    const m = mod(t, 10.2);
    const up = pulse(m, 0.6, 4.6, 0.9), aside = pulse(m, 5.6, 9.2, 0.9);
    lean = 0.05 - 0.05 * up;
    left = vec3(reach - 0.09, 0.1, desk + 0.05);
    right = vec3(0.235, -0.05 + 0.012 * sin(3.696 * t), hips + 0.44 + 0.01 * sin(3.696 * t));
    look = vec3(0.3 * aside - 0.34 * up, 0.1 - 0.24 * up - 0.1 * aside, 0.13 * up - 0.08 * aside);
    side = 0.03 * up - 0.02 * aside;
  } else if (isNow(what, READS)) {
    // A book over the closed laptop. The eyes go along its lines, and now and then a page turns.
    const m = mod(t, 10.2), high = hips + 0.27 + 0.008 * sin(1.848 * t), page = pulse(m, 4.4, 5.5, 0.35);
    lean = 0.03;
    open = 0;
    book = 1;
    left = vec3(0.29, 0.2, high - 0.03);
    right = vec3(mix(vec3(0.29, -0.2, high - 0.03), vec3(0.27, 0.03 - 0.1 * (m - 4.95), high + 0.13), page));
    look = vec3(0.1 * sin(3.696 * t), 0.27 + 0.05 * sin(0.616 * t) + 0.03 * page, 0.02 * sin(0.616 * t));
  } else if (isNow(what, SEARCHES)) {
    // Close to the screen, with one hand on the pad.
    lean = 0.12 + 0.02 * sin(1.848 * t);
    left = vec3(reach - 0.12, 0.15, desk + 0.05);
    right = vec3(reach - 0.075, -0.02 + 0.03 * sin(10.16 * t), desk + 0.05);
    look = vec3(0.2 * sin(1.848 * t), 0.16 + 0.07 * sin(4.62 * t), 0.05 * sin(1.848 * t));
    swings = 0.3;
  } else if (isNow(what, LEANS)) {
    // The hands behind the head, and now and then a look at the screen.
    const peek = pulse(mod(t, 9.6), 5.4, 8.2, 0.7);
    lean = 0.08 * peek - 0.03;
    left = vec3(-0.12, 0.24, hips + 0.62);
    right = vec3(-0.12, -0.24, hips + 0.62);
    look = vec3(0.16 * sin(0.6545 * t) * (1 - peek), 0.3 * peek - 0.05, 0.05 * sin(1.309 * t));
    breath = 1.3;
    swings = 0.6;
  } else if (isNow(what, CHEERS)) {
    // Both arms go up.
    const up = pulse(t, 0.05, 2.2, 0.42), wide = during(t, 1.15, 1.6);
    over = 0.03 * abs(sin(8.482 * t)) * pulse(t, 0.3, 1.5, 0.25);
    lean = mix(0.1, -0.03, up);
    left = vec3(mix(left, vec3(-0.1 * nearer, 0.38 + 0.05 * wide, hips + 0.76 + over - 0.03 * wide), up));
    right = vec3(mix(right, vec3(0.1 * nearer, -0.38 - 0.05 * wide, hips + 0.76 + over - 0.03 * wide), up));
    look = vec3(0.1 * sin(4.398 * t) * up, 0.2 - 0.36 * up, 0.05 * sin(8.482 * t) * up);
    swings = 1;
  } else if (isNow(what, STRETCHES)) {
    // The arms go up and apart, and they look around.
    const up = pulse(t, 0.05, 2.7, 0.6), wide = during(t, 0.7, 1.7), aside = pulse(t, 2.3, 4.5, 0.6);
    lean = mix(0.08, -0.03, up);
    left = vec3(mix(left, vec3(-0.1 * nearer, 0.38 + 0.08 * wide, hips + 0.76 - 0.07 * wide), up));
    right = vec3(mix(right, vec3(0.1 * nearer, -0.38 - 0.08 * wide, hips + 0.76 - 0.07 * wide), up));
    look = vec3((k < 1.5 ? 0.5 : -0.4) * aside, 0.15 - 0.3 * up, 0.07 * sin(1.7 * t) * up);
    side = 0.05 * sin(1.7 * t) * up;
    swings = 1;
  } else if (isNow(what, WAITS)) {
    // The hand stays up and waves twice, towards the viewer.
    const m = mod(t, 6.4), yaw = CHAIRS.at(k).z, wave = pulse(m, 0.1, 5.9, 0.55), to = -0.7854 - yaw;
    const swing = sin(11.94 * (m - 0.5)) * (pulse(m, 0.55, 2.3, 0.35) + pulse(m, 3.5, 5.3, 0.35));
    lean = 0.02 - 0.03 * wave;
    left = vec3(reach - 0.09, 0.14, desk + 0.05);
    right = vec3(reach - 0.09, -0.14, desk + 0.05);
    // It is the hand on the far side, because the other one would be in front of the face.
    const high = vec3(0.16, -nearer * (0.43 + 0.06 * swing), hips + 0.69 - 0.05 * swing);
    if (nearer < 0) left = vec3(mix(left, high, wave));
    else right = vec3(mix(right, high, wave));
    look = vec3(to * (0.55 + 0.35 * wave), 0.02 - 0.14 * wave, nearer * (0.08 * wave + 0.03 * swing));
    side = 0.05 * nearer * wave;
    twist = to * 0.3 * wave;
    swings = 0.5;
  } else if (isNow(what, SULKS)) {
    // The hand on the viewer's side holds the head, which they slowly shake. The other one stays on the table.
    lean = 0.12 + 0.015 * sin(1.122 * t);
    left = vec3(nearer > 0 ? vec3(0.24, 0.17, hips + 0.62) : vec3(reach - 0.09, 0.14, desk + 0.05));
    right = vec3(nearer > 0 ? vec3(reach - 0.09, -0.14, desk + 0.05) : vec3(0.24, -0.17, hips + 0.62));
    look = vec3(0.17 * sin(3.366 * t) * (0.6 + 0.4 * sin(1.122 * t)), 0.36, 0.02 * sin(1.122 * t));
    breath = 1.4;
    swings = 0.15;
  } else {
    // They have nothing to do, chat or drink.
    const isChat = isNow(what, CHATS), isSip = isNow(what, SIPS);
    const to = k < 1.5 ? -1 : 1;
    left = vec3(reach - 0.09, 0.14, desk + 0.05);
    right = vec3(reach - 0.09, -0.14, desk + 0.05);
    lean = 0.04;
    if (isChat) {
      // One after the other. Whoever talks does it with a hand as well.
      const m = mod(t + (to > 0 ? 0 : 4.5), 9), talks = pulse(m, 0.6, 3.9, 0.5);
      open = 0;
      lean = 0.02 + 0.05 * talks;
      const hand = vec3(reach - 0.14, to * (0.05 * sin(6.2832 * t) - 0.2), desk + 0.24 + 0.05 * sin(9.076 * t));
      if (to > 0) right = vec3(mix(right, hand, talks));
      else left = vec3(mix(left, hand, talks));
      look = vec3(to * (0.62 - 0.2 * pulse(m, 6, 7.6, 0.6)), 0.02 + 0.05 * sin(4.887 * t) * (0.4 + 0.6 * talks), to * 0.05 * sin(1.396 * t));
    } else {
      const m = mod(t, 17), n = isSip ? t : m - 4.2;
      look = isSip ? vec3(0, 0.2, 0) : vec3(0.3 * pulse(m, 0.8, 3.6, 0.7) - 0.45 * pulse(m, 12.6, 15.8, 0.8), 0.08 + 0.02 * sin(1.109 * t), 0.05 * pulse(m, 0.9, 3.6, 0.8));
      if (isBench) {
        // They reach for the mug, sip twice and put it back.
        const reaches = pulse(n, 0.2, 7.4, 0.75), raised = pulse(n, 1.1, 6.4, 0.95), sips = pulse(n, 2.3, 3.4, 0.4) + pulse(n, 4.2, 5.2, 0.4);
        const down = pulse(n, 0, 1.5, 0.5) + pulse(n, 5.9, 7.4, 0.5);
        right = vec3(mix(vec3(mix(right, vec3(0.72, 0.24, 0.765), reaches)), vec3(mix(vec3(0.27, -0.09, hips + 0.4), vec3(0.262, -0.035, hips + 0.545), sips)), raised));
        cup = n > 0.95 && n < 6.55 ? 1 : 0;
        look = vec3(mix(vec3(mix(look, vec3(-0.5, 0.18, 0), down)), vec3(0.03, -0.12, 0), sips));
        lean = mix(lean, -0.02, raised);
        side = -0.09 * (pulse(n, 0.2, 1.6, 0.6) + pulse(n, 5.9, 7.4, 0.6));
      }
    }
  }
  const air = breath * sin(1.848 * t + k);
  if (line < 0.5) return vec4(lean - 0.008 * air, side, twist, 0.009 * air);
  if (line < 1.5) return vec4(look, over);
  if (line < 2.5) return vec4(left, open);
  if (line < 3.5) return vec4(right, book);
  if (line < 4.5) return vec4(swings * sin(3.307 * t), swings * sin(3.307 * t + 2.2), 0, 0);
  return vec4(cup, 0, 0, 0);
};

/**
 * What everybody does, one in a column: the lines of `doing`, the same as they were when they began something else, and
 * last what that is and for how many seconds. For half a second one goes over into the other. When everything comes to rest
 * for the next drawing they all just sit there, and after it they begin like that. The barista has a column of their own,
 * see `hosting`.
 */
const acts = buffer({ size: [7, 14], float: 32, filter: 'nearest' }, (p) => {
  const k = p.cell.x, row = p.cell.y;
  if (k > 5.5) return hosting(row);
  if (row > 12.5) return vec4(0, 0, 0, 0);
  const old = acts.at(vec2(k, row)), last = acts.at(vec2(k, 12));
  if (isNew()) return row > 11.5 ? vec4(0, 99, 0, 0) : doing(mod(row, 6), SITS_THERE, 0, k);
  const now = wanted(k, last.x, last.y);
  const isOther = !isNow(now, last.x);
  if (row > 11.5) return vec4(now, isOther ? 0 : last.y + dt, 0, 0);
  if (row > 5.5) return isOther ? acts.at(vec2(k, row - 6)) : old;
  const before = isOther ? old : acts.at(vec2(k, row + 6));
  const since = isOther ? 0 : last.y + dt;
  return vec4(mix(doing(row, SITS_THERE, 0, k), vec4(mix(before, doing(row, now, since, k), smoothstep(0, 0.55, since))), moving()));
});

// ---------- the barista ----------

/** What the barista does: wipe the bar, look around, take the cup, grind, brew, take the cup from the machine, serve, go somewhere, or stand there with their arms down as in the drawing. */
const WIPES = 0, GAZES = 1, TAKES = 2, GRINDS = 3, BREWS = 4, PICKS = 5, SERVES = 6, GOES = 7, STANDS = 8;
/** Where they stand and which way they look: at the bar (0), at the grinder (1) and at the machine (2). */
const post = (where: number) => vec3(where < 0.5 ? 1.84 : 1, where < 0.5 ? -4.78 : where < 1.5 ? -4.86 : -6.6, where < 0.5 ? 0 : 3.1416);
/** Where their cup stands: on the bar, or in the machine. */
const SERVED = vec3(2.3, -5.02, 0.885), POURED = vec3(0.6, -6.6, 0.975);
/** For how long they do something. Whoever goes needs a moment to turn, and to stop again. */
const lengthOf = (what: number, metres: number) => (isNow(what, GOES) ? metres / PACE + 1.05 : what < 0.5 ? 3.6 : what < 1.5 ? 6.4 : what < 2.5 ? 1 : what < 3.5 ? 1.9 : what < 4.5 ? 5.7 : isNow(what, SERVES) ? 3.4 : 1.5);
/** How much the cup is in their hand. */
const holding = (what: number, t: number) => {
  if (what < 1.5 || isNow(what, STANDS)) return 0;
  if (isNow(what, GRINDS) || isNow(what, GOES)) return 1;
  const over = smoothstep(-0.12, 0.12, t - (isNow(what, TAKES) ? 0.47 : isNow(what, BREWS) ? 0.6 : 0.72));
  return isNow(what, TAKES) || isNow(what, PICKS) ? over : 1 - over;
};
/** Where the cup is: nowhere (0), on the bar (1), in the right hand (2) or in the machine (3). */
const cupOf = (what: number, t: number, has: number) => (has < 0.5 ? 0 : holding(what, t) > 0.5 ? 2 : isNow(what, BREWS) || isNow(what, PICKS) ? 3 : 1);

/** The same lines as in `doing` for the barista, as in hooks/barista.js. */
const serving = (line: number, what: number, t: number, has: number) => {
  const hold = vec3(0.25, -0.13, 0.83), loose = vec3(0.03, -0.265, 0.5), cup = vec3(0.45, -0.24, 0.91);
  let lean = 0.05, side = 0, twist = 0, look = vec3(0, 0.05, 0), left = vec3(0.03, 0.265, 0.5), right = vec3(0.33, -0.1, 0.91);
  if (what < 0.5) {
    const on = pulse(t, 0.1, 3.5, 0.45), a = 6.6 * t;
    left = vec3(mix(vec3(0.3, 0.16, 0.92), vec3(0.43 + 0.055 * cosine(a), 0.08 + 0.075 * sin(a), 0.91), on));
    lean += (0.09 + 0.02 * cosine(a)) * on;
    side = -0.02 * sin(a) * on;
    look = vec3(0.12 * sin(a - 0.6) * on, 0.05 + 0.17 * on, 0);
  } else if (what < 1.5) {
    left = vec3(0.33, 0.19, 0.92);
    lean = 0.09;
    side = 0.025 * sin(t);
    look = vec3(0.75 * pulse(t, 0.4, 3, 0.8) - 0.55 * pulse(t, 3.2, 5.9, 0.8), 0.05, 0.05 * pulse(t, 0.6, 2.8, 0.7));
  } else if (isNow(what, TAKES) || isNow(what, SERVES)) {
    const isServed = isNow(what, SERVES), reach = during(t, 0, 0.6) * (1 - during(t, 0.7, 1.2)), greet = isServed ? pulse(t, 1.2, 3.3, 0.5) : 0;
    right = vec3(mix(isServed === t < 0.65 ? hold : right, cup, reach));
    left = vec3(mix(left, vec3(0.3, 0.16, 0.92), isServed ? during(t, 0.6, 1.3) : 1 - during(t, 0.3, 1)));
    lean += 0.08 * reach;
    // They nod to the guests.
    look = vec3(0.25 * greet - 0.35 * reach, 0.05 + 0.2 * reach + 0.17 * pulse(t, 1.75, 2.25, 0.25) * greet, 0.07 * greet);
  } else if (isNow(what, GRINDS)) {
    const on = pulse(t, 0, 1.9, 0.4), pull = pulse(t, 0.45, 0.95, 0.24) + pulse(t, 0.95, 1.45, 0.24);
    right = vec3(mix(hold, vec3(0.44, -0.08, 1.02 + 0.004 * sin(t * 47)), on));
    left = vec3(mix(left, vec3(0.36, 0.13, 1.2 - 0.12 * pull), on));
    look = vec3(-0.1 * on, 0.05 + 0.09 * on, 0);
    lean += 0.03 * pull;
  } else if (isNow(what, BREWS)) {
    // The cup goes under the machine. They turn its handle, and while the coffee runs they look at the guests and tap a foot.
    const turn = pulse(t, 0.8, 2, 0.4), glance = pulse(t, 2.6, 5.4, 0.7);
    right = vec3(mix(vec3(mix(vec3(mix(hold, vec3(0.4, 0, 0.96), during(t, 0, 0.55))), loose, during(t, 0.65, 1.1))), vec3(-0.05, -0.2, 0.62), glance));
    left = vec3(mix(vec3(mix(left, vec3(0.4, 0.16 - 0.12 * during(t, 1.15, 1.6), 1.13), turn)), vec3(0.1, 0.25, 0.6), glance));
    look = vec3(1.3 * glance, 0.12 * (1 - glance), 0.05 * glance);
    twist = 0.35 * glance;
    lean = 0.04 + 0.05 * turn;
  } else if (isNow(what, PICKS)) {
    const take = during(t, 0.1, 0.65), away = during(t, 0.85, 1.45);
    right = vec3(mix(vec3(mix(loose, vec3(0.4, 0, 0.96), take)), hold, away));
    look = vec3(0, 0.05 + 0.1 * take * (1 - away), 0);
    lean += 0.05 * take * (1 - away);
  } else right = isNow(what, STANDS) ? vec3(-0.05, -0.2, 0.62) : has > 0.5 ? hold : loose;
  const air = sin(1.96 * t);
  return line < 0.5 ? vec4(lean, side, twist, 0.007 * air) : line < 1.5 ? vec4(look, 0) : line < 2.5 ? vec4(left, 0) : vec4(right, 0);
};

/** Is another drawing about to come, because somebody has almost sat down or is about to get up? In the drawing the barista stands at the bar, so that is where they have to be when it changes. */
const isCalled = () => {
  let is = 0;
  for (let k = 1; k < 6; k++) {
    const here = state.at(vec2(19 + k, 0));
    is = max(is, (isNow(here.y, 1) && here.x > OPENS + walkOf(k) + SITS - 5.8) || (here.y > 2.5 && here.w < 0.5) || (isNow(here.y, 2) && isNow(signOf(k), 7)) ? 1 : 0);
  }
  return is > 0.5;
};
/** Does anybody work? Otherwise nobody needs a coffee. */
const isBusy = () => {
  let is = 0;
  for (let k = 0; k < 6; k++) is = max(is, signOf(k) > 1.5 && signOf(k) < 6.5 ? 1 : 0);
  return is > 0.5;
};

/**
 * The barista's column of `acts`: the same lines, and those from before. Then what they do, for how many seconds, and where they are or go to.
 * In the last one where they set out, which way they looked there, and whether there is a cup (1), with coffee (2).
 */
const hosting = (row: number) => {
  const line = mod(row, 6), last = acts.at(vec2(6, 12)), start = acts.at(vec2(6, 13));
  if (isNew()) return row > 12.5 ? vec4(post(0), 1) : row > 11.5 ? vec4(STANDS, 0, 0, 0) : serving(line, STANDS, 0, 1);
  const what = last.x, isRest = has(state.at(vec2(2, 0)).z, 256) > 0.5, isHere = last.z < 0.5 && !isNow(what, GOES), called = isCalled();
  // At the quiet table they stand still at the bar.
  const t = last.y + (level() > 1.5 && isHere && what < 1.5 && !isRest ? 0 : dt), goal = post(last.z);
  const isDone = t > lengthOf(what, length(vec2(goal.x - start.x, goal.y - start.y)));
  let now = what, to = last.z;
  if (isNow(what, STANDS)) now = isRest || t < 1.2 ? STANDS : WIPES;
  else if (isRest && isHere) now = STANDS;
  else if (isNow(what, GOES)) {
    if (isDone) {
      now = to < 0.5 ? (start.w > 0.5 ? SERVES : WIPES) : called ? GOES : to < 1.5 ? GRINDS : BREWS;
      if (to > 0.5 && called) to = 0;
    }
  } else if (isNow(what, GRINDS)) {
    if (isDone || called) { now = GOES; to = called ? 0 : 2; }
  } else if (isNow(what, BREWS)) {
    if (called && t < 0.6) { now = GOES; to = 0; }
    else if (isDone || called) now = PICKS;
  } else if (isDone) {
    if (isNow(what, TAKES) || isNow(what, PICKS)) { now = GOES; to = isNow(what, TAKES) && !called ? 1 : 0; }
    else now = what < 0.5 ? (isBusy() && !called ? TAKES : GAZES) : WIPES;
  }
  const isOther = !isNow(now, what) || abs(to - last.z) > 0.5, since = isOther ? 0 : t;
  if (row > 12.5) {
    const cup = isNow(what, GRINDS) ? 1 : isNow(what, BREWS) && t > 3 ? 2 : start.w, place = poses.at(vec2(6, 18));
    return isOther && isNow(now, GOES) ? vec4(place.x, place.y, poses.at(vec2(6, 3)).w, cup) : vec4(start.x, start.y, start.z, cup);
  }
  if (row > 11.5) return vec4(now, since, to, 0);
  const old = acts.at(vec2(6, row));
  if (row > 5.5) return isOther ? acts.at(vec2(6, row - 6)) : old;
  return vec4(mix(isOther ? old : acts.at(vec2(6, row + 6)), serving(line, now, since, start.w), smoothstep(0, 0.45, since)));
};

// ---------- where everybody is ----------

/** The metres between two feet that are set down. */
const STRIDE = 0.39;
/**
 * The number in the drawing that says how somebody looks: a small badge, see hooks/people.js, which they always cover. A helper
 * who has come since then is not in the drawing, and looks as always there. Then it is 0, and 7 for a helper who is in it.
 */
const badgeOf = (k: number) => {
  let code = 0;
  for (let n = 0; n < 6; n++) {
    // One reads all of them, because a place that differs from cell to cell takes the graphics card much longer.
    const q = vec2(SEATS.at(n).x, SEATS.at(n).y - 11);
    const c = scene.sample(vec2(onScreen(q, min(size.x / v.w, size.y / v.h)) * 0.5 + 0.5)), dark = evening(q);
    // Each badge of another AI has none of one colour. The seat itself, where nobody is in the drawing, has some of all.
    const least = min(c.x, min(c.y, c.z));
    if (isNow(n, k) && (least < 0.14 || (least - 0.06 * dark) / (1 - dark) > 0.83)) code = ((c.x - 0.27 * dark) / (1 - dark) > 0.5 ? 1 : 0) + ((c.y - 0.125 * dark) / (1 - dark) > 0.5 ? 2 : 0) + ((c.z - 0.06 * dark) / (1 - dark) > 0.5 ? 4 : 0);
  }
  return code;
};
/** How somebody looks, as a number for LOOKS and WEARS. In the first seat there is nobody from the street, and the number is that of what they wear. */
const lookOf = (k: number, code: number) => (k > 0.5 ? (code < 0.5 || code > 6.5 ? k : 5 + code) : code < 4.5 ? code : code > 5.5 ? 0 : 12);
/** A colour of whoever the user talks to, who can have any: that of the drawing beside their hips, without the dark over it, as one number. */
const inkAt = (x: number, y: number, dark: number) => {
  const c = scene.sample(vec2(onScreen(vec2(SEATS.at(0).x + x, SEATS.at(0).y + y), min(size.x / v.w, size.y / v.h)) * 0.5 + 0.5));
  const plain = floor(vec3(clamp((vec3(c.x, c.y, c.z) - DUSK * dark) / (1 - dark), 0, 1)) * 255 + 0.5);
  return plain.x * 65536 + plain.y * 256 + plain.z;
};
/** How much of the dark of the evening lies over a point of the room. The drawing has it over everything that is in it. */
const evening = (q: vec2) => {
  const far = length(vec2((q.x - 515) / 520, (q.y - 306.4) / 290));
  return state.at(vec2(2, 0)).w * 0.46 * min(1, 0.28 + 0.37 * far + 0.35 * far * far);
};
/** Is somebody behind something that stands on the floor from x0 to x1 and from y0 to y1? */
const isBehind = (p: vec3, x0: number, x1: number, y0: number, y1: number) => p.x <= x1 && p.y >= y0 && (p.x < x0 || p.y > y1);

/**
 * Everybody as points in the drawing, one in a column. From the top: if they are there with their look, what is in front of them, how dark it is and
 * how far the door is open for them; the hips and the neck; the middle of the head and the mug; ahead of the head, to its left and up,
 * each as the viewer sees it and how far towards them; both hips; the knee and the ankle of the left leg, and of the right one; the
 * soles of both shoes; the shoulders; elbow and hand of the left arm, and of the right one; where the arms are, behind the body (-1),
 * in front of it (0) or of the head (1), which side is nearer, and if they sit; the laptop, how wide it is, how deep, and its lid;
 * how far that is open, whether it is under the arm, and how much there is of the mug and whether it is in a hand; the book; the
 * place on the floor, how far outside, and how far towards the viewer; who comes in which place, from back to front; the book in the room; and
 * how far their head has moved from the one in the drawing, and how much that is drawn in, see `moves`.
 */
const poses = buffer({ size: [7, 23], float: 32, filter: 'nearest' }, (p) => {
  const k = p.cell.x, row = p.cell.y;
  if (isNow(row, 20)) {
    // With the first picture nobody knows the places yet.
    let seat = first ? k : 0;
    for (let i = 0; i < 7; i++) {
      let before = 0;
      for (let n = 0; n < 7; n++) before += poses.at(vec2(n, 19)).w < poses.at(vec2(i, 19)).w ? 1 : 0;
      if (!first && abs(before - k) < 0.5) seat = i;
    }
    return vec4(seat, 0, 0, 0);
  }
  if (row > 21.5) {
    const seat = SEATS.at(min(k, 5)), top = poses.at(vec2(k, 2)), here = state.at(vec2(19 + min(k, 5), 0)), isSeated = isNow(here.y, 2) || (here.y > 2.5 && here.w < 0.5);
    const isDrawn = k < 5.5 && !first && fits() && isSeated && (k < 0.5 || here.z > 0.5), sits = isDrawn ? 1 : 0;
    return vec4((top.x - seat.x) * sits, (top.y - seat.y + 29) * sits, isDrawn ? 0.6 * state.at(vec2(k + 3, 0)).z : 0, 0);
  }
  // The barista is the last one, and does none of what is about seats.
  const isHost = k > 5.5, job = acts.at(vec2(6, 12)), here = state.at(vec2(19 + min(k, 5), 0));
  // Nobody has the same place in the order.
  if (!isHost && here.y < 0.5) return vec4(0, 0, 0, k - 100);
  const chair = CHAIRS.at(min(k, 5)), isBench = k < 3.5, desk = isBench ? 0.795 : 0.625, reach = isBench ? 0.6 : 0.33;
  const setOut = acts.at(vec2(6, 13)), post0 = post(job.z), isGoing = isHost && isNow(job.x, GOES);
  const isLeaving = !isHost && here.y > 2.5, long = isHost ? max(length(vec2(post0.x - setOut.x, post0.y - setOut.y)), 0.001) : WAYS.at(clamp(k - 1, 0, 4)).z;
  const walkTime = isHost ? long / PACE + 0.95 : walkOf(k);
  // The seconds since they have arrived at their seat. Whoever goes does all of it backwards.
  const w = isHost ? (isGoing ? job.y - walkTime : 0) : here.y > 1.5 && !isLeaving ? 99 : isLeaving ? SITS - max(here.x, here.w * UNPACKS) : here.x - OPENS - walkTime;
  const h = isHost ? 0 : clamp(w - TURNS, 0, HOPS), u = isHost ? 0 : clamp(w - TURNS - HOPS, 0, UNPACKS);

  // On the way: they swing their arms, and their feet stay where they are set down while the body goes on.
  const t = min(w, 0) + walkTime, rest = clamp(walkTime - t, 0, 0.8);
  // The barista turns first and speeds up, and everybody slows down in time.
  const d = t < walkTime - 0.8 ? PACE * (isHost ? (t < 0.8 ? pow(max(t - 0.3, 0), 2) : t - 0.55) : max(t, 0)) : long - (PACE * rest * rest) / 1.6;
  const walked = isLeaving ? long - d : d, strides = walked / STRIDE;
  const full = (rest / 0.8) * (isHost ? clamp((t - 0.3) * 2, 0, 1) : t < 0 ? 0 : 1);
  const beat = cosine(3.1416 * strides) * full, swing = sin(3.1416 * strides) * full, bounce = cosine(6.2832 * strides) * full;
  const there = along(k, d);
  const to = there.z + (isLeaving ? 3.1416 : 0);
  // How far they have turned to the seat, or away from what the barista has just done and then to what comes next, and how far a turn is.
  const away = isGoing ? 1 - smoothstep(0, 0.5, t) : 0, turned = isHost ? (isGoing ? smoothstep(-0.45, 0.05, w) : 1) : smoothstep(0, TURNS, w);
  const turns = isHost ? (isGoing ? (t < 0.5 ? t * 2 : (w + 0.45) * 2) : 0) : w / TURNS;
  const yaw = to + wrap((isHost ? post0.z : chair.z) - to) * turned + wrap(setOut.z - to) * away;
  const soon = along(k, isLeaving ? d - 0.45 : d + 0.45).z - there.z;
  const arm = 0.19 * swing;
  // Small steps on the spot.
  const taps = sin(3.1416 * clamp(turns, 0, 1));
  let place = from(vec3(there.x, there.y, 0), yaw, 0, 0.022 * beat, 0);
  let up = 0.535 - 0.018 * full + 0.017 * bounce - 0.012 * taps;
  let lean = 0.03 + 0.055 * full, side = 0.03 * beat + 0.02 * taps * sin(13 * w), twist = -0.13 * swing, lift = 0.004 * bounce;
  let look = vec3(wrap(soon) * 0.9 * full, 0.03 + 0.02 * turned, -0.018 * beat);
  let left = vec3(0.03 + 0.015 * full + arm, 0.265 - 0.158 * abs(arm), up - 0.035 + max(0, arm) * 0.42 + abs(arm) * 0.1), right = vec3(0.07, -0.25, up - 0.005);
  // The laptop is under the right arm.
  const facing = vec3(cosine(yaw), sin(yaw), 0), beside = vec3(-sin(yaw), cosine(yaw), 0);
  let book = 0, cup = 0, open = 0, lies = 0;
  let c = from(vec3(place.x, place.y, up), yaw + twist * 0.4, 0.03, -0.235, 0.13), wide = facing, deep = vec3(0, 0, 1);

  if (h > 0) {
    // They crouch, fly onto the seat and sway a little.
    const fly = clamp((h - 0.42) / 0.34, 0, 1), go = fly * 0.75 + smoothstep(0, 1, fly) * 0.25, high = sin(3.1416 * fly);
    const crouch = during(h, 0, 0.34) * (1 - during(h, 0.34, 0.48));
    const land = h > 0.73 ? sin(clamp((h - 0.73) / 0.3, 0, 1) * 3.1416) * exp(-(h - 0.76) * 2.4) : 0;
    const forwards = (there.x - chair.x) * facing.x + (there.y - chair.y) * facing.y;
    place = vec3(mix(there.x, chair.x, go), mix(there.y, chair.y, go), 0);
    up = mix(0.535, chair.w, go) - 0.11 * crouch + 0.52 * fly * (1 - fly) - 0.045 * land + 0.012 * sin(clamp((h - 1.03) / 0.12, 0, 1) * 3.1416);
    lean = 0.03 + 0.34 * crouch * (forwards > 0.2 ? 1 : 0.6) + 0.12 * land - 0.1 * high;
    look = vec3(0, 0.05 + 0.12 * crouch - 0.1 * high + 0.12 * land, 0);
    left = vec3(mix(vec3(0.03 - 0.16 * crouch + 0.12 * go, 0.265 + 0.07 * high, 0.5 + 0.06 * crouch + 0.26 * sin(3.1416 * clamp((h - 0.34) / 0.5, 0, 1)) + 0.13 * go), vec3(0.16, 0.2, chair.w + 0.12), during(h, 0.76, HOPS)));
    right = vec3(0.07, -0.25, up - 0.005);
    c = from(vec3(place.x, place.y, up), yaw, 0.03, -0.235, 0.13);
  }
  const act = (line: number) => acts.at(vec2(k, line));
  if (isHost) {
    const [body, head, one, other] = [act(0), act(1), act(2), act(3)], greets = smoothstep(0, 1, state.at(vec2(10, 0)).y), waves = sin(time * 11.9);
    cup = cupOf(job.x, job.y, setOut.w);
    lean = body.x + 0.05 * full;
    side += body.y;
    twist = body.z - 0.1 * swing;
    lift += body.w;
    look = vec3(vec3(head.x, head.y, head.z) + look * full);
    left = vec3(one.x + arm, one.y - 0.158 * abs(arm), one.z + max(0, arm) * 0.42 + abs(arm) * 0.1);
    right = cup > 1.5 ? vec3(other.x, other.y, other.z + 0.01 * bounce) : vec3(other.x - arm, other.y + 0.158 * abs(arm), other.z + max(0, -arm) * 0.42 + abs(arm) * 0.1);
    // Whoever presses on them gets a wave with the hand on the far side, if that is free.
    const isRight = smoothstep(-0.1, 0.1, near(beside));
    look = vec3(mix(look, vec3(clamp(wrap(-0.7854 - yaw), -1.3, 1.3), -0.1, 0.12 * isRight - 0.06), greets));
    left = vec3(mix(left, vec3(0.16, 0.43 + 0.06 * waves, 1.2 - 0.05 * waves), greets * (1 - isRight)));
    right = vec3(mix(right, vec3(0.14, -0.42 - 0.06 * waves, 1.34 - 0.05 * waves), cup > 1.5 ? 0 : greets * isRight));
  }
  if (u > 0) {
    // They take the laptop from under the arm, lay it down and open it. Then they do what they do.
    const move = during(u, 0.05, 0.75), high = pow(max(sin(3.1416 * clamp((u - 0.05) / 0.7, 0, 1)), 0), 1.5), done = during(u, 1.1, UNPACKS);
    const [body, head, one, other] = [act(0), act(1), act(2), act(3)];
    lies = move > 0.5 ? 1 : 0;
    c = vec3(mix(c, from(place, yaw, reach, 0, desk), move) + vec3(0, 0, 0.1 * high));
    wide = normalize(vec3(mix(facing, beside, during(move * 1.15, 0, 1))));
    deep = normalize(vec3(mix(vec3(0, 0, 1), facing, during(move * 1.3 - 0.3, 0, 1))));
    open = one.w * during(u, 0.85, 1.32);
    const m = vec2(dot(vec3(c - place), facing), dot(vec3(c - place), beside));
    const holds = pulse(u, 0.15, 0.95, 0.3), lid = pulse(u, 0.7, 1.45, 0.22), angle = min(open, 1.7);
    left = vec3(mix(vec3(mix(left, vec3(one.x, one.y, one.z), move)), vec3(m.x - 0.02, m.y + 0.17, c.z + 0.02), holds));
    right = vec3(mix(vec3(mix(right, vec3(other.x, other.y, other.z), move)), vec3(m.x - 0.02, m.y - 0.17 * move, c.z + 0.02), holds));
    right = vec3(mix(right, vec3(min(reach + 0.095 - 0.21 * cosine(angle), reach + 0.1), -0.04, desk + min(0.17, 0.03 + 0.21 * sin(angle))), lid));
    lean = mix(0.02 + 0.08 * during(u, 0.2, 0.9) + 0.03 * lid, body.x, done);
    side = body.y * done;
    twist = body.z * done;
    lift = body.w * done;
    look = vec3(mix(vec3(0.04 * high - 0.12 * pulse(u, 0, 0.6, 0.25), 0.05 + 0.15 * during(u, 0.1, 0.6), 0), vec3(head.x, head.y, head.z), done));
    up += head.w * done;
    book = other.w * done;
    cup = act(5).x * done;
  }
  const isUp = h > 0.42, isOver = isHost ? job.z < 0.5 && !isGoing : isBench && u > 0.35;
  const hips = vec3(place + vec3(0, 0, up)), ground = place;
  const [trunk, trunkLeft] = [ahead(yaw, lean), leftward(yaw, lean, side)], trunkUp = upward(yaw, lean, side);
  const neck = vec3(hips + trunkUp * (0.47 + lift * 0.5));

  if (row < 0.5) {
    // So far inside it is shut again. The next seat is not much farther away, and nobody sits there with the door ajar.
    const shut = min(3.4, long - 0.3);
    const isOpen = here.y < 1.5 ? smoothstep(0, OPENS, here.x) * (1 - smoothstep(shut - 1.2, shut, d)) : isLeaving ? smoothstep(shut, shut - 1, d) * smoothstep(-1.1, -0.3, t) : 0;
    let cut = place.y > 0.02 ? 128 : 0;
    if (isBench) {
      const t = TABLES.at(k);
      if (isBehind(place, t.x - 0.36, t.x + 0.36, t.y - 0.36, t.y + 0.36)) cut += isOver ? 1 : 2;
      if (isBehind(place, t.z - 0.36, t.z + 0.36, t.w - 0.36, t.w + 0.36)) cut += 4;
    }
    if (w < 0 && !isHost) for (let n = 0; n < 4; n++) { const b = BOXES.at(n); if (isBehind(place, b.x, b.y, b.z, b.w)) cut += pow(2, n + 3); }
    // What is on the bar comes after the barista, and only hands lie on it.
    if (isHost) return vec4(14 + state.at(vec2(26, 0)).x, isOver ? 1 : 4, evening(seen(vec3(place.x, place.y, up))), 0);
    const isThere = t > (isLeaving ? 0 : -0.15);
    return vec4(isThere ? 1 + lookOf(k, here.z) : 0, cut, evening(seen(hips)), isOpen);
  }
  const headYaw = yaw + look.x;
  const [face, crown, ear] = [ahead(headYaw, look.y), upward(headYaw, look.y, look.z), leftward(headYaw, look.y, look.z)];
  if (row < 1.5) return vec4(seen(hips), seen(neck));
  if (row < 2.5) {
    const hand = seen(from(ground, yaw, right.x, right.y, right.z + 0.045)), stands = isHost ? seen(isNow(job.x, BREWS) || isNow(job.x, PICKS) ? POURED : SERVED) : seen(from(ground, yaw, 0.72, 0.24, 0.745));
    return vec4(seen(vec3(neck + crown * 0.23 + face * 0.015)), vec2(mix(stands, hand, isHost ? holding(job.x, job.y) : cup > 0.5 ? moving() : 0)));
  }
  if (row < 3.5) return vec4(aim(face), near(face), yaw);
  if (row < 4.5) return vec4(aim(ear), near(ear), 0);
  if (row < 5.5) return vec4(aim(crown), near(crown), 0);
  if (row < 6.5) return vec4(seen(from(hips, yaw, 0.01, 0.088, -0.02)), seen(from(hips, yaw, 0.01, -0.088, -0.02)));
  if (row < 10.5) {
    // The left leg, the right one, and then the soles of both.
    const one = mod(row, 2) > 0.5 ? 1 : -1, own = one > 0 ? 0 : 1, wave = one > 0 ? act(4).x : act(4).y;
    let foot = vec3(0, 0, 0), pitch = 0, turn = yaw;
    if (!isUp) {
      // The left foot is set down with every even step, and the right one with every other.
      const steps = max(floor(long / STRIDE + 0.5), 1);
      const last = max(floor((strides + 0.6 - own) / 2) * 2 + own, own - 2);
      const s = clamp((strides - last - 0.6) / 0.8, 0, 1), go = s * s * (3 - 2 * s);
      const metres = clamp(mix(last, min(last + 2, steps), go), 0, steps) * (long / steps);
      const print = along(k, isLeaving ? long - metres : metres);
      const was = print.z + (isLeaving ? 3.1416 : 0);
      turn = was + wrap(yaw - was) * max(turned, away);
      // Up on the toes before a foot leaves, and on the heel when it lands. Then small steps on the spot.
      const taps = max(0, sin(3.1416 * clamp(turns * 1.9 - 0.9 * own, 0, 1))), jumps = during(h, 0.34, 0.42);
      foot = from(vec3(print.x, print.y, place.z), turn, 0, (0.07 + 0.015 * turned) * one, 0.085 * sin(3.1416 * s) * full + 0.05 * taps + 0.03 * jumps);
      pitch = ((s > 0 ? 0.62 * (1 - during(s, 0, 0.55)) : 0.62 * during(strides - last, 0.18, 0.6)) - 0.42 * during(s, 0.45, 0.95)) * full + 0.2 * taps + 0.45 * jumps;
    } else if (h < HOPS) {
      // Below the hips in the air, then out in front of the seat.
      const out = during(h, 0.52, 0.84), kick = h > 0.76 ? 0.07 * exp(-(h - 0.76) * 5) * sin((h - 0.76) * 13 + one * 0.5) : 0;
      foot = vec3(mix(from(vec3(there.x, there.y, 0), yaw, 0, 0.085 * one, 0.03), from(ground, yaw, 0.02 + 0.245 * out + kick, (0.085 + 0.005 * out) * one, up - 0.5 + 0.13 * out + max(0, kick) * 0.4), during(h, 0.42, 0.58)));
      pitch = 0.45 * (1 - out) + 0.12 * out;
    } else {
      foot = from(ground, yaw, 0.265 + 0.055 * wave, 0.09 * one, chair.w - 0.37 + 0.012 * abs(wave));
      pitch = 0.12 - 0.25 * wave;
    }
    const toe = ahead(turn, pitch), base = vec3(foot + vec3(0, 0, 0.052));
    if (row > 8.5) return vec4(seen(vec3(base - toe * 0.055)), seen(vec3(base + toe * 0.085)));
    const ankle = vec3(foot + vec3(0, 0, 0.075) - toe * 0.035);
    return vec4(seen(bend(from(hips, yaw, 0.01, 0.088 * one, -0.02), ankle, 0.23, 0.23, vec3(facing + vec3(0, 0, isUp ? 0.35 : 0.02)))), seen(ankle));
  }
  // The side of the body that the viewer sees, above 0 for the left one.
  const nearer = clamp(near(beside) * 8, -1, 1), towards = near(facing);
  if (row < 13.5) {
    // The shoulders turn with the chest, and the arms are as long as they are.
    const chest = ahead(yaw + twist, lean), chestLeft = leftward(yaw + twist, lean, side), chestUp = upward(yaw + twist, lean, side);
    const high = vec3(hips + chest * 0.005 + chestUp * (0.375 + lift));
    if (row < 11.5) return vec4(seen(vec3(high + chestLeft * 0.175)), seen(vec3(high - chestLeft * 0.175)));
    const one = row < 12.5 ? 1 : -1, hand = vec3(row < 12.5 ? left : right);
    const shoulder = vec3(high + chestLeft * (0.175 * one));
    const reaches = vec3(from(ground, yaw, hand.x, hand.y, hand.z) - shoulder);
    const tip = vec3(shoulder + reaches * min(1, 0.438 / max(length(reaches), 0.001)));
    return vec4(seen(bend(shoulder, tip, 0.215, 0.225, from(vec3(0, 0, -1), yaw, -0.35, 0.55 * one, 0))), seen(tip));
  }
  if (row < 14.5) {
    const where = (hand: vec3, one: number) => (hand.z > up + 0.42 && towards * hand.x + nearer * one * 0.05 > 0.02 ? 1 : nearer * one * 0.2 + towards * max(0, hand.x - 0.2) > -0.02 ? 0 : -1);
    return vec4(where(left, 1), isHost && isNow(cup, 1) ? 0 : where(right, -1), nearer, isUp ? 1 : 0);
  }
  if (row < 17.5) {
    const tall = cross(deep, wide), lid = vec3(tall * sin(open) - deep * cosine(open));
    if (row < 15.5) return vec4(seen(c), aim(vec3(wide * 0.165)));
    if (row < 16.5) return vec4(aim(vec3(deep * 0.115)), seen(vec3(c + deep * 0.115 + tall * 0.008 + lid * 0.115)));
    return vec4(aim(vec3(lid * 0.115)), open, lies);
  }
  if (row < 18.5) return isHost ? vec4(place.x, place.y, cup > 0.5 ? 1 : 0, cup > 0.5 && cup < 2.5 ? 1 : 0) : vec4(there.x, there.y, isBench ? smoothstep(0.9, UNPACKS, u) : 0, cup > 0.5 ? 1 : 0);
  if (row < 19.5) return vec4(seen(vec3(place.x, place.y, 0)), place.y, place.x - place.y + 0.001 * k);
  return vec4(from(ground, yaw, 0.36, 0, up + 0.27 + 0.008 * sin(1.848 * time)), isHost ? 0 : book);
});
/** An angle the short way round. */
const wrap = (a: number) => mod(a + 3.1416, 6.2832) - 3.1416;
const cross = (a: vec3, b: vec3) => vec3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
/** How far the door is open. */
const doorOpen = () => { let most = 0; for (let k = 0; k < 6; k++) most = max(most, poses.at(vec2(k, 0)).w); return most; };

// ---------- how they are painted ----------

/** The light and the dark that lie over everything round. */
const CREAM = vec3(1, 0.953, 0.863), BROWN = vec3(0.353, 0.165, 0.11), DUSK = vec3(0.27, 0.125, 0.06);
/** How far the leaf of the door turns, and behind which place outside one is behind it, in metres. */
const LEAF = 1.75, OUTSIDE = 0.35;
/** How a piece is painted: in one colour, like a ball, as the body, the face, a ring or a shadow, or as a flat thing. Some show what is in the drawing there: a table, something with corners, all but the open door, or the rug of the pet without it. An apron is a part of the body. */
const FLAT = 0, ROUND = 1, TRUNK = 2, FACE = 3, RING = 4, SHADOW = 5, TABLETOP = 6, SLAB = 8, PATCH = 9, FRAME = 10, APRON = 7, BED = 11, FILL = 12;
/** So many pieces have the door and the rug, so many everybody, and so many of those are the head. */
const DOORS = 10, PARTS = 88, HEAD = 26;

/**
 * Everything about people, piece by piece from back to front. Each is an oval, a line with round ends, or a field with four corners.
 * With all of them on their way they cover 0.08 windows of the app's measure while the café is as large as in one of 1456 x 818
 * points, and 0.14 on a full screen of 1920 x 1080. More than `cover` they may not, or only the drawing is left of them.
 */
const people = shapes({ count: 4, instances: DOORS + 7 * PARTS, cover: 0.15, draw: 'strip' }, (vertex, i) => {
  const s = min(size.x / v.w, size.y / v.h);
  const side = corner(vertex), x = 2 * side.x - 1, y = 2 * side.y - 1;
  const n = floor((i - DOORS) / PARTS + 0.0001), isDoor = i < DOORS - 0.5;
  const k = poses.at(vec2(max(n, 0), 20)).x;
  const at = (row: number) => poses.at(vec2(k, row));
  const one = at(0), trunk = at(1), top = at(2), face = at(3), ear = at(4), crown = at(5), order = at(14), base = at(15), lids = at(16), lid = at(17), mug = at(18), floors = at(19);
  const look = max(one.x - 1, 0), skin = LOOKS.at(look > 12.5 ? 1 : look), colours = k < 0.5 ? state.at(vec2(34, 0)) : vec4(skin.x, skin.y, LOOKS.at(look).z, 0), wears = WEARS.at(look);
  const isUp = order.w > 0.5 ? 1 : 0, isShut = lid.z < 0.35, lies = lid.w > 0.5 ? 1 : 0;
  const isHost = k > 5.5, job = acts.at(vec2(6, 12));
  /** A place on the head, and how far that is towards the viewer. */
  const on = (f: number, l: number, u: number) => vec3(top.x + face.x * f + ear.x * l + crown.x * u, top.y + face.y * f + ear.y * l + crown.y * u, face.z * f + ear.z * l + crown.z * u);

  // What comes after what: arms are behind the body, in front of it or in front of the head, and legs in front of whoever sits.
  const isHeld = mug.w > 0.5 ? 1 : 0, [isLeft, isRight] = [order.x, order.y], held = 5 + 4 * isHeld;
  const behind = (isLeft < -0.5 ? 5 : 0) + (isRight < -0.5 ? held : 0), before = (abs(isLeft) < 0.5 ? 5 : 0) + (abs(isRight) < 0.5 ? held : 0);
  // The upper part of an arm that is in front of the head comes before it, or it would grow out of the chin.
  const raised = (isLeft > 0.5 ? 2 : 0) + (isRight > 0.5 ? 2 : 0);
  const j = i - DOORS - n * PARTS;
  const s1 = 5 - 4 * isHeld, s2 = s1 + behind, s3 = s2 + 1, s4 = s3 + 10 * (1 - isUp), s5 = s4 + 2, s6 = s5 + 1, s7 = s6 + 10 * isUp, s8 = s7 + 5, s9 = s8 + before + raised, s10 = s9 + 6, s11 = s10 + HEAD, s12 = s11 + 5 + held - behind - before;

  let kind = FLAT, colour = 0, tint = vec3(0, 0, 0), isTint = false, isIn = one.x > 0.5;
  // An oval with its middle and both radii, or a line from one point to another, or a field with half of both of its sides.
  let o = vec2(0, 0), r = vec2(1, 1), to = vec2(0, 0), isLine = false, isField = false, wide = vec2(0, 0), deep = vec2(0, 0), thick = 0;

  // The arms, the legs and the mug are in more than one place of the order.
  let limb = -1, piece = 0, cup = -1;
  if (j >= s1 && j < s2) { limb = isLeft < -0.5 && j < s1 + 5 ? 0 : 1; piece = j - s1 - (limb > 0.5 && isLeft < -0.5 ? 5 : 0); }
  else if (j >= s8 + before && j < s9) { limb = isLeft > 0.5 && j < s8 + before + 1.5 ? 0 : 1; piece = 2 * mod(j - s8 - before, 2); }
  else if (j >= s8 && j < s9) { limb = abs(isLeft) < 0.5 && j < s8 + 5 ? 0 : 1; piece = j - s8 - (limb > 0.5 && abs(isLeft) < 0.5 ? 5 : 0); }
  else if (j >= s11 && j < s12) { limb = isLeft > 0.5 && j < s11 + 5 ? 0 : 1; piece = j - s11 - (limb > 0.5 && isLeft > 0.5 ? 5 : 0); if (isNow(piece, 0) || isNow(piece, 2)) isIn = false; }
  else if (j >= s3 && j < s4) { limb = (j < s3 + 5) === (order.z > 0) ? 3 : 2; piece = mod(j - s3, 5); }
  else if (j >= s6 && j < s7) { limb = (j < s6 + 5) === (order.z > 0) ? 3 : 2; piece = mod(j - s6, 5); }
  if (j > 0.5 && j < s1) cup = j - 1;
  if (limb < 1.5 && piece > 4.5) { cup = piece - 5; limb = -1; }

  // The leaf and the wall around the door come again after whoever is on the street.
  const part = isDoor ? (i < 3.5 ? i : i - 1) : one.y > 127.5 && j > s12 + 13.5 && j < s12 + 16.5 ? j - s12 - 13 : -1;
  if (part > 4.5) {
    // What is behind the barista of the drawing: the low wall, which looks the same all along, the floor beside it, and its end.
    const half = part < 6.5 ? 15 : part < 7.5 ? 5.6 : 2.1;
    kind = FILL;
    isField = true;
    isTint = true;
    isIn = true;
    o = part < 6.5 ? vec2(367.6, part < 5.5 ? 225 : 246.7) : part < 7.5 ? vec2(387.7, 235) : vec2(384, 225);
    wide = vec2(half, -0.585 * half);
    deep = vec2(0, part < 5.5 ? 16 : part < 6.5 ? 18 : part < 7.5 ? 17.5 : 8);
  } else if (isDoor && isNow(i, 4)) {
    // The door opens to the street, so its leaf shows only through the doorway.
    isField = true;
    kind = FRAME;
    isIn = doorOpen() > 0.002;
    o = vec2(824.9, 299.5);
    wide = vec2(28, 0);
    deep = vec2(0, 64);
  } else if (part > 3.5) {
    // The place where the pet sleeps, while it is up.
    kind = BED;
    isIn = state.at(vec2(27, 0)).z > 0.3;
    o = vec2(467, 448);
    r = vec2(33, 27);
  } else if (part > -0.5) {
    // The street through the open door, and its leaf: wood, a panel below and a pane above.
    const turn = LEAF * smoothstep(0, 1, doorOpen()), across = vec3(-cosine(turn), sin(turn), 0), hinge = vec3(9.57, 0.12, 0);
    isField = true;
    kind = SLAB;
    isIn = (isDoor || isIn) && part < 3.5 && doorOpen() > 0.002 && (part < 0.5 || turn < 0.7854);
    const [low, high, half] = [part < 1.5 ? 0.02 : part < 2.5 ? 0.14 : 0.75, part < 1.5 ? 1.92 : part < 2.5 ? 0.62 : 1.75, part < 1.5 ? 0.395 : 0.265];
    o = part < 0.5 ? seen(vec3(9.175, 0, 0.975)) : seen(vec3(vec3(hinge + across * 0.395) + vec3(0, 0, (low + high) / 2)));
    wide = part < 0.5 ? aim(vec3(0.425, 0, 0)) : aim(vec3(across * half));
    deep = aim(vec3(0, 0, part < 0.5 ? 0.975 : (high - low) / 2));
    const sky = state.at(vec2(25, 0)), outside = vec3(sky.x, sky.y, sky.z);
    tint = part < 0.5 ? outside : part < 1.5 ? vec3(0.541, 0.31, 0.192) : part < 2.5 ? vec3(0.478, 0.263, 0.161) : vec3(mix(outside, CREAM, 0.35));
    isTint = true;
  } else if (cup > -0.5) {
    // The mug: its handle, itself, its rim and the coffee.
    isIn = isIn && mug.z > 0.02;
    o = vec2(vec2(top.z, top.w) + (cup < 0.5 ? vec2(3.4, -1.2) : cup < 1.5 ? vec2(0, -0.6) : cup < 2.5 ? vec2(0, -3.6) : vec2(0, -3.4)));
    r = vec2((cup < 0.5 ? vec2(1.9, 1.9) : cup < 1.5 ? vec2(2.9, 3.5) : cup < 2.5 ? vec2(3.1, 1.6) : vec2(2.3, 1)) * mug.z);
    kind = cup < 0.5 ? RING : cup < 1.5 ? ROUND : FLAT;
    thick = 0.6;
    colour = cup < 0.5 ? 15263195 : cup < 1.5 ? 16643818 : cup < 2.5 ? 16775922 : 7027232;
  } else if (limb > -0.5) {
    // An arm: first both of its parts a little wider and darker, then both, then the hand. A leg begins with the shoe.
    const isArm = limb < 1.5, isFirst = mod(limb, 2) < 0.5;
    const roots = at(isArm ? 11 : 6), ends = at(isArm ? (isFirst ? 12 : 13) : isFirst ? 7 : 8), sole = at(isFirst ? 9 : 10);
    const [a, b, c] = [isFirst ? vec2(roots.x, roots.y) : vec2(roots.z, roots.w), vec2(ends.x, ends.y), vec2(ends.z, ends.w)];
    const m = isArm ? piece : piece - 1, isEdge = m < 1.5, isUpper = mod(m, 2) < 0.5;
    const cloth = isArm ? colourOf(colours.z) : vec3(0.29, 0.231, 0.251);
    isLine = true;
    isTint = true;
    // Its darker edge begins below the shoulder, so that the arm grows out of the body.
    o = isUpper ? vec2(mix(a, b, isArm && isEdge ? 0.45 : 0)) : b;
    to = isUpper ? b : c;
    r = vec2(vec2(1, 1) * ((isArm ? 3.45 : 3.85) - (isEdge ? 0 : 0.75)));
    tint = isEdge ? vec3(mix(cloth, BROWN, 0.4)) : vec3(mix(cloth, CREAM, 0.07));
    if (m < -0.5) { o = vec2(sole.x, sole.y); to = vec2(sole.z, sole.w); r = vec2(3.3, 3.3); tint = vec3(0.129, 0.102, 0.094); }
    if (isArm && m > 3.5) { o = c; isLine = false; isTint = false; kind = ROUND; r = vec2(3.25, 3.25); colour = colours.x; }
  } else if (j < 0.5) {
    kind = SHADOW;
    o = vec2(floors.x - 2, floors.y + 1 - 18.9 * isUp);
    r = vec2(16.4, 10);
    isIn = isIn && (isUp < 0.5 || k > 3.5);
  } else if (isHost && j >= s2 && j < s3) {
    // The coffee runs into the cup: from the grinder, or from the machine.
    const isPoured = isNow(job.x, BREWS), top = isPoured ? POURED : vec3(0.56, -4.78, 1.09);
    isLine = true;
    isIn = isIn && ((isPoured && job.y > 2 && job.y < 5.5) || (isNow(job.x, GRINDS) && job.y > 0.5 && job.y < 1.55));
    o = seen(vec3(top + vec3(0, 0, 0.15)));
    to = seen(vec3(top + vec3(0, 0, 0.04 + 0.02 * sin(time * 23))));
    r = vec2(0.85, 0.85);
    colour = 4859922;
  } else if (isHost && j >= s5 && j < s6) {
    // The apron goes round the body as far as the arms, and higher up less far.
    const rise = normalize(vec2(trunk.z - trunk.x, trunk.w - trunk.y)), hips = vec2(trunk.x, trunk.y);
    isLine = true;
    kind = APRON;
    colour = APRONS.at(clamp(look - 13, 0, 4));
    o = vec2(hips + rise * 3.9);
    to = vec2(hips + rise * 14.2);
    r = vec2(10.6, 10.6);
  } else if ((j >= s2 && j < s3) || (j >= s5 && j < s6)) {
    // The laptop under the arm is nearer than the body, or behind it.
    isIn = isIn && lies < 0.5 && (order.z < 0) === (j >= s5);
    kind = SLAB;
    isField = true;
    o = vec2(base.x, base.y);
    wide = vec2(base.z, base.w);
    deep = vec2(lids.x, lids.y);
    colour = 14275271;
  } else if (j >= s4 && j < s5) {
    // The body, and where the neck was.
    const rise = normalize(vec2(trunk.z - trunk.x, trunk.w - trunk.y)), isNeck = j > s4 + 0.5;
    const hips = vec2(trunk.x, trunk.y);
    isLine = !isNeck;
    kind = isNeck ? FLAT : TRUNK;
    colour = colours.z;
    o = vec2(hips + rise * (isNeck ? 20.4 : 3.9));
    to = vec2(hips + rise * 14.2);
    r = isNeck ? vec2(4.6, 2.2) : vec2(10.6, 10.6);
    if (isNeck) { isTint = true; tint = vec3(mix(colourOf(colours.z), BROWN, 0.14)); }
  } else if (j >= s7 && j < s8) {
    const m = j - s7;
    if (isHost) {
      // The bar in front of the barista, and the cloth on it.
      isIn = isIn && ((m < 0.5 && mod(one.y, 4) > 0.5) || (isNow(m, 1) && isNow(job.x, WIPES)));
      isField = m < 0.5;
      kind = isField ? PATCH : FLAT;
      o = isField ? seen(vec3(2.12, -6.06, 0.86)) : vec2(vec2(at(12).z, at(12).w) + vec2(1, 2.6));
      o = vec2(o.x, o.y + (isField ? 28 : 0));
      wide = aim(vec3(0, 1.54, 0));
      deep = vec2(0, 28);
      r = vec2(vec2(5.6, 3) * (0.3 + 0.7 * pulse(job.y, 0, 3.6, 0.3)) * (1 - state.at(vec2(10, 0)).y));
      colour = 13201498;
    } else if (m < 1.5) {
      // The table in front of whoever sits, as it is in the drawing. Their arms and all that lies on it come after it.
      const t = TABLES.at(k), c = seen(vec3(t.x, t.y, 0.72));
      isIn = isIn && mod(one.y, 4) > 0.5;
      kind = m < 0.5 ? TABLETOP : PATCH;
      isField = m > 0.5;
      o = vec2(c.x, c.y + (m < 0.5 ? 0 : 16));
      r = vec2(19.1, 11.4);
      wide = vec2(2.2, 0);
      deep = vec2(0, 16);
    } else {
      // The laptop on it, with its keys, or with its lid if that is shut.
      const isLid = m > 2.5 && isShut, isKeys = m > 2.5 && !isShut;
      isIn = isIn && lies > 0.5 && (m < 3.5 || isShut);
      isField = m < 3.5;
      kind = isField ? SLAB : FLAT;
      o = isLid ? vec2(lids.z, lids.w) : vec2(base.x + (isKeys ? 0.3 * lids.x : 0), base.y + (isKeys ? 0.3 * lids.y - 0.2 : 0));
      wide = vec2(vec2(base.z, base.w) * (isKeys ? 0.86 : 1));
      deep = isLid ? vec2(lid.x, lid.y) : vec2(vec2(lids.x, lids.y) * (isKeys ? 0.5 : 1));
      colour = m > 3.5 ? 16776944 : isKeys ? 5195843 : 14275271;
      r = vec2(1.5, 1.5);
    }
  } else if (j >= s9 && j < s10) {
    const m = j - s9;
    if (isHost) isIn = false;
    else if (m < 1.5) {
      // The lid of an open laptop hides the hands from the viewer.
      isIn = isIn && lies > 0.5 && !isShut;
      isField = m < 0.5;
      kind = isField ? SLAB : FLAT;
      o = vec2(lids.z, lids.w);
      wide = vec2(base.z, base.w);
      deep = vec2(lid.x, lid.y);
      r = vec2(1.5, 1.5);
      colour = m < 0.5 ? 14275271 : 16776944;
    } else {
      // The book: two pages, and in front of them the cover.
      const book = at(21), hand = mod(m, 2) > 0.5 ? 1 : -1, isPage = m < 3.5, yaw = face.w;
      const across = from(vec3(0, 0, 0), yaw, -0.34, 0.94 * hand, 0), upright = normalize(from(vec3(0, 0, 1), yaw, -0.12, 0, 0));
      isField = true;
      kind = SLAB;
      isIn = isIn && book.w > 0.05;
      wide = vec2(aim(vec3(across * (isPage ? 0.095 : 0.1))) * book.w);
      deep = aim(vec3(upright * (isPage ? 0.14 : 0.128)));
      o = vec2(seen(from(vec3(book.x, book.y, book.z), yaw, isPage ? -0.02 : 0, 0, 0)) + wide);
      colour = isPage ? 16774882 : hand > 0 ? 12872010 : 11820096;
    }
  } else if (j >= s10 && j < s11) {
    // The head. What is on the other side of it does not show.
    const m = j - s10, half = mod(m, 2) < 0.5 ? 1 : -1;
    const isCap = isNow(wears.y, 1), isPhones = isNow(wears.y, 2), isBun = isNow(wears.y, 3), isBow = isNow(wears.y, 4);
    let c = vec3(0, 0, 1);
    // The band of the headphones goes from the nearer ear over the head to where that ends for the viewer, in eight pieces.
    const bandAt = (n: number) => {
      const side = ear.z < 0 ? -1 : 1, long = max(length(vec2(ear.z, crown.z)), 0.001), up = abs(ear.z) / long, over = crown.z / long;
      const [a, b, t] = n < 4 ? [vec2(1, 0), vec2(up, over), n / 4] : [vec2(up, over), vec2(-over, up), n / 4 - 1];
      const at = normalize(vec2(mix(a, b, t)));
      return on(-0.03, 0.295 * side * at.x, 0.03 * at.y + 0.295 * at.y);
    };
    // What is on the side of the face is narrower, seen from there.
    const slim = (away: number) => clamp(4.4 * away + 0.15, 0.25, 1);
    kind = ROUND;
    colour = colours.y;
    if (m < 0.5) { c = on(-0.13, 0, -0.12); r = vec2(14.3, 12.4); isIn = isIn && isBow; c = vec3(c.x, c.y, 1); }
    else if (m < 1.5) { c = on(-0.05, 0, 0.045); r = vec2(15.25, 15.25); c = vec3(c.x, c.y, 1); }
    else if (m < 2.5) { c = vec3(top.x, top.y, 1); r = vec2(14.3, 14.3); kind = FACE; colour = colours.x; }
    else if (m < 4.5) { c = on(0.222, -0.158 * half, -0.095); r = vec2(1.9 * slim(c.z), 1.4); c = vec3(c.x, c.y, c.z - 0.07); kind = FLAT; isTint = true; tint = vec3(mix(colourOf(colours.x), vec3(0.878, 0.439, 0.373), 0.5)); }
    else if (m < 5.5) { c = on(0.262, 0, -0.105); r = vec2(1.5 * slim(c.z), 1.5); kind = RING; thick = 0.45; colour = 8141356; }
    else if (m < 7.5) { c = on(0.03, 0.25 * half, -0.12); c = vec3(c.x, c.y, c.z + 0.05); r = vec2(4.3, 10); isIn = isIn && isBow; }
    else if (m < 11.5) {
      // Two eyes, which blink, and a light in each.
      const isEye = m < 9.5, isShutNow = fract(time * 0.19 + k * 0.37) > 0.972;
      c = on(0.252, 0.095 * half, -0.02);
      r = isEye ? vec2(1.75 * slim(c.z), isShutNow ? 0.4 : 2.3) : vec2(0.62 * slim(c.z), 0.62);
      c = vec3(c.x + (isEye ? 0 : 0.6 * slim(c.z)), c.y - (isEye ? 0 : 0.8), c.z);
      kind = FLAT;
      colour = isEye ? 1905683 : 16777215;
      isIn = isIn && (isEye || !isShutNow);
    } else if (m < 14.5) { c = m < 12.5 ? on(0.16, 0.13, 0.17) : m < 13.5 ? on(0.19, -0.03, 0.185) : on(0.15, -0.165, 0.145); r = vec2(5.7, 4.45); }
    else if (m < 15.5) { c = on(0.21, 0, 0.115); r = vec2(9.4, 5.6); colour = wears.x; isIn = isIn && isCap; }
    else if (m < 17.5) {
      // The cap with its button.
      c = on(-0.01, 0, 0.15);
      c = vec3(c.x + (m < 16.5 ? 0 : 1), c.y - (m < 16.5 ? 0 : 10.6), 1);
      r = m < 16.5 ? vec2(15.5, 11.8) : vec2(1.7, 1);
      colour = wears.x;
      if (m > 16.5) { kind = FLAT; isTint = true; tint = vec3(mix(colourOf(wears.x), BROWN, 0.3)); }
      isIn = isIn && isCap;
    } else if (m < 19.5) {
      // The bun with its band.
      c = on(-0.14, 0, 0.34);
      c = vec3(c.x, c.y + (m < 18.5 ? 0 : 6.2), 1);
      r = m < 18.5 ? vec2(7.15, 7.15) : vec2(4.7, 1.2);
      isIn = isIn && isBun;
      if (m > 18.5) { kind = FLAT; colour = wears.x; }
    } else if (m < 22.5) {
      // The bow: two loops and a knot.
      c = on(0.02, 0.17, 0.25);
      c = vec3(c.x + (m < 21.5 ? 4.3 * half : 0), c.y, 1);
      r = m < 21.5 ? vec2(3.9, 4.6) : vec2(1.7, 1.7);
      colour = wears.x;
      isIn = isIn && isBow;
      if (m > 21.5) { kind = FLAT; isTint = true; tint = vec3(mix(colourOf(wears.x), BROWN, 0.3)); }
    } else if (m < 23.5) isIn = false;
    else { c = on(-0.01, 0.295 * half, -0.01); c = vec3(c.x, c.y, c.z + 0.1); r = vec2(4, 5); colour = wears.x; isIn = isIn && isPhones; }
    // The eyes, the mouth and the cheeks stay within the face.
    if (m > 2.5 && (m < 5.5 || (m > 7.5 && m < 11.5))) {
      const off = vec2(c.x - top.x, c.y - top.y);
      c = vec3(vec2(top.x, top.y) + off * min(1, (14.3 - r.x) / max(length(off), 1)), c.z);
    }
    o = vec2(c.x, c.y);
    isIn = isIn && c.z > 0.015;
    if (isPhones && m > 14.5 && m < 22.5) {
      const [a, b] = [bandAt(m - 15), bandAt(m - 14)];
      isLine = true;
      isIn = one.x > 0.5;
      kind = FLAT;
      isTint = false;
      colour = wears.x;
      o = vec2(a.x, a.y);
      to = vec2(b.x, b.y);
      r = vec2(1.2, 1.2);
    }
  } else {
    // What is in front of whoever walks by, as it is in the drawing.
    const m = j - s12;
    kind = PATCH;
    isField = true;
    if (isHost) {
      // The bar with its end, unless hands lie on it, and the glass with the cakes, which is higher.
      isIn = isIn && m < 1.5 && (isNow(m, 1) || one.y > 3.5);
      o = seen(m < 0.5 ? vec3(2.12, -6.06, 0.86) : vec3(2.2, -6.6, 1.29));
      o = vec2(o.x, o.y + 28);
      wide = aim(vec3(0, m < 0.5 ? 1.54 : 0.48, 0));
      deep = vec2(0, 28);
    } else if (m < 1.5) {
      const t = TABLES.at(k), c = seen(vec3(t.z, t.w, 0.72));
      isIn = isIn && mod(floor(one.y / 4), 2) > 0.5;
      kind = m < 0.5 ? TABLETOP : PATCH;
      isField = m > 0.5;
      o = vec2(c.x, c.y + (m < 0.5 ? 0 : 16));
      r = vec2(19.1, 11.4);
      wide = vec2(2.2, 0);
      deep = vec2(0, 16);
    } else if (m < 13.5) {
      // The three sides of a box that one sees.
      const n = floor((m - 2) / 3), box = BOXES.at(n), high = HIGH.at(n), which = m - 2 - 3 * n;
      isIn = isIn && has(one.y, pow(2, n + 3)) > 0.5;
      const c = vec3((box.x + box.y) / 2, (box.z + box.w) / 2, (high.x + high.y) / 2), a = vec3((box.y - box.x) / 2, 0, 0), b = vec3(0, (box.w - box.z) / 2, 0), u = vec3(0, 0, (high.y - high.x) / 2);
      o = seen(vec3(which < 0.5 ? c + u : which < 1.5 ? c + a : c - b));
      wide = aim(which < 0.5 ? a : which < 1.5 ? b : a);
      deep = aim(which < 0.5 ? b : u);
    } else {
      // Whoever is on the street shows only through the door.
      isIn = isIn && one.y > 127.5 && isNow(m, 17);
      kind = FRAME;
      o = vec2(floors.x, floors.y - 34);
      wide = vec2(28, 0);
      deep = vec2(0, 48);
    }
  }

  let q = o, l = vec2(0, 0), more = 0, last = 1;
  if (isField) {
    if (kind === PATCH) {
      // No wider than whoever is behind it, because all that is painted has to stay below `cover`.
      const share = min((28 + abs(deep.x)) / max(abs(wide.x), 0.001), 1);
      o = vec2(o + wide * clamp((floors.x - o.x) / wide.x, share - 1, 1 - share));
      wide = vec2(wide * share);
    }
    // Seen from the side it is still a line.
    const all = max(abs(wide.x * deep.y - wide.y * deep.x), 0.001), a = max(all / max(length(deep), 0.001), 0.8), b = max(all / max(length(wide), 0.001), 0.8);
    q = vec2(o + wide * (x * (1 + 0.8 / a)) + deep * (y * (1 + 0.8 / b)));
    l = vec2(x * (a + 0.8), y * (b + 0.8));
    more = a;
    last = b;
    if (kind === FRAME) {
      q = vec2(o + wide * x + deep * y);
      l = vec2(q.x - 824.9, 41.9 + (q.y - 141.45 - 0.585 * (q.x - 481.3)));
      more = 15.9;
      last = 41.9;
    }
  } else if (isLine) {
    const way = vec2(to - o), long = max(length(way), 0.01), ahead = vec2(way / long), wider = r.x + 0.8;
    const along = long / 2 + y * (long / 2 + wider);
    q = vec2(o + ahead * along + vec2(-ahead.y, ahead.x) * (x * wider));
    l = vec2((x * wider) / r.x, along / r.x);
    more = long / r.x;
    last = r.x;
  } else {
    // Of a ring only a part shows: over a head, or below a face.
    const wider = kind === RING ? thick + 0.8 : 0.8, high = kind === RING && r.y > 1.6 && r.y > 3 ? mix(-1, -0.28, side.y) : kind === RING && r.y < 1.6 ? mix(0.35, 1, side.y) : y;
    l = vec2(x * (1 + wider / r.x), high * (1 + wider / r.y));
    q = vec2(o + l * r);
    more = kind === RING ? thick : 0;
    last = min(r.x, r.y);
    if (kind === FACE) {
      // The side of the head where the skin shows.
      more = (l.x * (0.743 * face.x - 0.669 * crown.x) + l.y * (0.743 * face.y - 0.669 * crown.y)) / 52.96;
      last = 0.743 * face.z - 0.669 * crown.z;
    }
  }
  // How far away from there it is taken.
  if (kind === FILL) { const far = o.x + (part < 5.5 ? -13 : part < 6.5 ? -15 : 5.6) - q.x; tint = part > 7.5 ? vec3(0, o.y - 12 - q.y, 0) : vec3(far, far * (part < 6.5 ? 0.585 : -0.585), 0); }
  // Which way the front of the apron looks: to the right as the viewer sees it, and if it is on the other side, 4 more.
  if (kind === APRON) last = (0.7074 * (cosine(face.w) + sin(face.w))) + (cosine(face.w) > sin(face.w) ? 0 : 4);
  return { at: onScreen(q, s), a: vec4(l, kind + 16 * floor(part > -0.5 ? 0 : one.z * 255) + 4096 * (kind === BED ? floor(15 * smoothstep(0.32, 0.64, state.at(vec2(27, 0)).z)) : part > -0.5 && part < 3.5 ? floor(15 * smoothstep(0, 0.2, doorOpen())) : 15), more), b: vec4(isTint ? tint : colourOf(colour), last), hide: !isIn || !fits() };
}, (p) => {
  const s = min(size.x / v.w, size.y / v.h), e = 0.45 / s;
  const code = floor(p.a.z + 0.5), kind = mod(code, 16), dark = mod(floor(code / 16), 256) / 255, shows = floor(code / 4096) / 15;
  const isFill = kind > 11.5, isBed = kind > 10.5 && !isFill, isField = kind > 7.5 && !isBed, isApron = abs(kind - APRON) < 0.5, isFace = abs(kind - FACE) < 0.5, isRing = abs(kind - RING) < 0.5, isBody = isApron || abs(kind - TRUNK) < 0.5;
  const l = vec2(p.a.x, p.a.y), more = p.a.w, last = isApron ? 10.6 : p.b.w;
  // How far it is from the line or the middle, where the edge is at 1.
  const long = kind < 2.5 || isApron ? more : 0, up = clamp(l.y, 0, long);
  const far = length(vec2(l.x, l.y - up)) / (isBody ? 1 - 0.27 * up : 1);
  const d = isField ? min(more - abs(l.x), last - abs(l.y)) : isRing ? more - abs(far - 1) * last : (1 - far) * (isFace ? 14.3 : last);
  const inside = smoothstep(-e, e, d);
  // How far round the body a point is from the middle of the apron.
  const front = p.b.w > 2 ? p.b.w - 4 : p.b.w, round = clamp(l.x / max(1 - 0.27 * up, 0.5), -1, 1);
  const wraps = round * front + sqrt(max(1 - round * round, 0)) * sqrt(max(1 - front * front, 0)) * (p.b.w > 2 ? -1 : 1);
  // The place of the pet looks the same everywhere, and what is behind it looks like the carpet a little further back.
  const out = isFill ? vec2(p.b.x, p.b.y) : vec2(isBed ? -2.5 - 13 * l.x : 0, isBed ? -19 - 15 * l.y : 0), isRug = isBed ? smoothstep(1.02, 0.98, length(vec2(l.x * 1.24 + 0.04, l.y * 1.7 - 0.67))) : 0;
  const much = isBed ? max(isRug, smoothstep(1, 0.8, far) * smoothstep(0.4, 0.2, l.y)) : isApron ? inside * smoothstep(0, 0.12, wraps - mix(0.25, 0.8, smoothstep(0.7, 1, up))) * smoothstep(1.7, 1.6, l.y) : abs(kind - FRAME) < 0.5 ? 1 - inside : isFace ? inside * smoothstep(0.07, 0.13, more + last * sqrt(max(1 - far * far, 0))) : abs(kind - SHADOW) < 0.5 ? 0.42 * smoothstep(1, 0, far) : inside;
  // Round things have light from above, and flat ones an edge.
  const isLit = isApron || (kind > 0.5 && kind < 3.5) ? 1 : 0;
  const deep = length(vec2(l.x - 0.16, (isBody ? 0.225 - 0.66 * l.y : l.y) + 0.4)) / 1.56;
  const own = vec3(mix(vec3(mix(vec3(p.b.x, p.b.y, p.b.z), CREAM, 0.27 * isLit * smoothstep(0.55, 0, deep))), BROWN, isField ? 0.25 * (1 - smoothstep(0.2, 1, d)) : 0.36 * isLit * smoothstep(0.5, 1, deep)));
  const there = mix(scene.sample(vec2(p.uv.x + clamp((out.x * s) / size.x, -0.06, 0.06), p.uv.y - clamp((out.y * s) / size.y, -0.06, 0.06))), state.at(vec2(32, 0)), isRug);
  const c = (kind > 5.5 && kind < 6.5) || kind > 8.5 ? vec3(there.x, there.y, there.z) : vec3(mix(own, DUSK, dark));
  const glow = moves.sample(p.uv, 0).z, warm = max(glow, 0) * 0.6;
  return vec4(vec3(c.x * (1 + glow) + warm, c.y * (1 + glow) + warm * 0.72, c.z * (1 + glow) + warm * 0.28) * (much * shows), much * shows);
});

// ---------- the pet ----------

/** How high the pet is in the air after somebody has clicked on it: two hops, the second one lower. Each begins and ends on the floor. */
const leapt = () => { const joy = state.at(vec2(11, 0)).x; return joy < 0.9 ? mix(9, 5, step2(0.45, joy)) * abs(sin(joy * 6.9813)) : 0; };
/** The outline of the pet that sleeps in the drawing, as three ovals: their middle from PET, and their radii. */
const outline = (n: number) => {
  const which = state.at(vec2(29, 0)).w;
  return which < 0.5 ? (n < 0.5 ? vec4(0.5, -10, 20.4, 16) : vec4(-15.5, -18.5, 3, 3))
    : which < 1.5 ? (n < 0.5 ? vec4(2.5, -8.5, 22, 14) : n < 1.5 ? vec4(-17, -7, 9, 10) : vec4(25.5, -14, 3.5, 5))
    : which < 2.5 ? (n < 0.5 ? vec4(0.5, -9, 16, 10) : n < 1.5 ? vec4(14.5, -6, 7, 7) : vec4(-10, -9, 10, 10))
    : n < 0.5 ? vec4(-0.5, -8.5, 20.4, 15) : n < 1.5 ? vec4(-14, -22, 4, 7) : vec4(-20.4, -17, 7, 4);
};
/** How far inside that a point is. */
const inOutline = (x: number, y: number) => {
  let most = -9;
  for (let n = 0; n < 3; n++) { const o = outline(n); most = max(most, (1 - length(vec2((x - o.x) / o.z, (y - o.y) / o.w))) * min(o.z, o.w)); }
  return most;
};
/** What is under the pet: its rug with the shadow of the drawing, and beyond that what one sees a little further `back`. */
const onRug = (x: number, y: number) => smoothstep(1.02, 0.98, length(vec2(x / 26.5, (y + 4) / 16)));
const under = (back: vec4, x: number, y: number) => {
  const all = mix(back, state.at(vec2(32, 0)), onRug(x, y)), far = length(vec2((x + 2) / 25, (y + 3) / 10));
  return mix(all, vec4(mix(vec3(0.231, 0.129, 0.075), DUSK, evening(PET)), 1), far < 0.6 ? mix(0.45, 0.22, far / 0.6) : 0.55 * max(1 - far, 0));
};
/** Where the pet goes on the floor. It sleeps at the first of these places. */
const spotAt = (n: number) => (n < 0.5 ? vec2(7.05, -7.45) : n < 1.5 ? vec2(8.2, -6) : n < 2.5 ? vec2(6.35, -6.85) : n < 3.5 ? vec2(5.6, -8) : vec2(7.5, -8));
/** How it walks, as in hooks/walk.js: the seconds of a round of its feet, how much of them a foot is in the air, and how long it takes to get going and to stop. */
const CYCLE = 0.55, SWING = 0.42, EASES = 0.45;
/** Its way: how far that is to the right and to the back of the room, how long it is, and how many rounds of its feet it takes. */
const trot = () => {
  const from = state.at(vec2(28, 0)), way = vec2(spotAt(state.at(vec2(27, 0)).x) - vec2(from.x, from.y)), long = length(way);
  return vec4(way, long, max(floor((long / 0.81 + EASES) / CYCLE + 0.5), 1));
};
/** Where it is in the room so many seconds after it has set out. */
const strolled = (t: number) => {
  const from = state.at(vec2(28, 0)), way = trot(), walks = way.w * CYCLE, s = clamp(t, 0, walks), pace = way.z / max(walks - EASES, 0.1);
  const metres = s < EASES ? (pace * s * s) / 2 / EASES : s > walks - EASES ? way.z - (pace * (walks - s) * (walks - s)) / 2 / EASES : pace * (s - EASES / 2);
  return vec2(vec2(from.x, from.y) + vec2(way.x, way.y) * (metres / max(way.z, 0.001)));
};
/** The same in the drawing. */
const petAfter = (t: number) => { const here = strolled(t); return seen(vec3(here.x, here.y, 0)); };
/** Where the pet is at the moment. */
const petNow = () => petAfter(state.at(vec2(27, 0)).y);
/**
 * What the pet does. It stays at home: while it was up, its place was painted empty, and where the app leaves that out it was gone. First
 * where it goes, for how many seconds it has gone there, how much it is up and which way it looks: 1 is to the left. Then where
 * it set out, and whether it has been round already. Last its colours, which are those in the drawing: the light
 * and the dark of the fur, and the paws, that of the rug, and in the last cell that of the floor behind it. The first one also has what kind of pet it is, which the ball next to it tells.
 */
const strolling = (n: number) => {
  if (n > 1.5) {
    // One reads all of them, for the same reason as in `badgeOf`.
    const colourAt = (x: number, y: number) => scene.sample(vec2(onScreen(vec2(x, y), min(size.x / v.w, size.y / v.h)) * 0.5 + 0.5));
    const ball = colourAt(BALL.x, BALL.y), which = ball.z > ball.x ? 2 : ball.y > ball.x ? 3 : ball.y > ball.x * 0.6 ? 1 : 0, isDark = n > 2.5 && n < 3.5;
    let c = n > 7.5 ? colourAt(PET.x, PET.y - 30) : n > 4.5 ? colourAt(466, 472) : colourAt(470, 447);
    const darks = [colourAt(466, 441.5), colourAt(445, 449), colourAt(468, 451), colourAt(479, 462)], paws = [colourAt(454, 456), colourAt(492, 446), colourAt(452, 450)];
    if (n > 2.5 && n < 4.5) c = which < 0.5 ? (isDark ? darks[0] : paws[0]) : which < 1.5 ? (isDark ? darks[1] : paws[1]) : isDark ? (which < 2.5 ? darks[2] : darks[3]) : paws[2];
    return vec4(c.x, c.y, c.z, which);
  }
  const now = state.at(vec2(27, 0)), from = state.at(vec2(28, 0)), home = spotAt(0);
  if (isNew()) return n < 0.5 ? vec4(0, 1, 0, 1) : vec4(home, 0, 0);
  const way = trot(), walks = way.w * CYCLE, isHome = now.x < 0.5, isRest = has(state.at(vec2(2, 0)).z, 256) > 0.5;
  const to = 0;
  const isOther = abs(to - now.x) > 0.5;
  if (n > 0.5) return isOther ? vec4(strolled(now.y), 1, 0) : vec4(from.x, from.y, 0, 0);
  const across = way.x + way.y, side = (isHome && now.y > walks - 0.2) || across < 0 ? 1 : -1;
  return vec4(to, isOther ? (isHome ? -0.5 : 0) : now.y + (isRest ? 0 : dt), clamp(now.z + (isRest ? -dt * 4 : to > 0.5 || now.y < walks ? dt * 2 : -dt * 2), 0, 1), now.w + clamp(side - now.w, -dt * 10, dt * 10));
};

/** How a piece of the pet is painted: an oval, a line, the body on four legs, the one on two, an ear, a leaf, an eye or a shadow. What has fur has 16 more. */
const OVAL = 0, LINE = 1, BODY = 2, EGG = 3, EAR = 4, LEAFY = 5, EYE = 6, SHADE = 7, LEAP = 8, FUR = 16;
/** How far the fur in the middle is on its way from light to dark. */
const MIDDLE = 0.4;
/**
 * The pet of the drawing while it hops, at a point of its place. The rug stays where it is: only what is inside the outline moves, and
 * where the pet has lain is the rug, or the floor behind it. One reads the drawing once, because that is slow.
 */
const leaping = (p: Spot, e: number) => {
  const s = min(size.x / v.w, size.y / v.h), up = leapt(), x = p.a.x, y = p.a.y, inAir = inOutline(x, y + up), hops = inAir > 0, m = moves.sample(p.uv, 0);
  const there = scene.sample(vec2(p.uv.x + clamp(hops ? m.x : (-0.5 * abs(x) * s) / size.x, -0.06, 0.06), p.uv.y + clamp(hops ? m.y - (up * s) / size.y : (16 * s) / size.y, -0.06, 0.06)));
  // What looks like the rug beside the pet stays there as well.
  const own = hops ? mix(1, smoothstep(0.03, 0.09, length(vec4((there - under(state.at(vec2(32, 0)), x, y + up)) * vec4(1, 1, 1, 0)))), onRug(x, y + up)) : 0, c = mix(under(hops ? state.at(vec2(35, 0)) : there, x, y), there, own);
  return vec4(c.x, c.y, c.z, max(smoothstep(0, 2 * e, inAir), smoothstep(-e, e, inOutline(x, y))));
};
/** The pet while it is up, as in hooks/pets.js, piece by piece from back to front, and first the one of the drawing while it hops. */
const strolls = shapes({ count: 4, instances: 31, cover: 0.012, draw: 'strip' }, (vertex, i) => {
  const s = min(size.x / v.w, size.y / v.h), side = corner(vertex), x = 2 * side.x - 1, y = 2 * side.y - 1;
  const now = state.at(vec2(27, 0)), which = state.at(vec2(29, 0)).w, isDog = isNow(which, 1), isPenguin = isNow(which, 2), isBean = isNow(which, 3), isFour = which < 1.5;
  const t = now.y, rounds = trot().w, walks = rounds * CYCLE, here = petAfter(t), isWalking = t > 0 && t < walks ? 1 : 0;
  // It gets up in place of the one in the drawing, and lies down again.
  const shown = smoothstep(0.12, 0.36, now.z), tall = now.z < 0.2 ? 0.62 : now.z < 0.76 ? mix(0.62, 1.05, smoothstep(0.2, 0.76, now.z)) : mix(1.05, 1, smoothstep(0.76, 1, now.z));
  const jumps = leapt();

  if (i < 0.5) {
    const l = vec2(1 + 29 * x, 23 * y - 16);
    return { at: onScreen(vec2(PET + l), s), a: vec4(l, LEAP + 32 * 255, 1), b: vec4(0, 0, 0, 1), hide: jumps < 0.01 || now.z > 0.01 || !fits() };
  }
  let kind = OVAL, tone = 0, colour = vec3(0, 0, 0), c = vec2(0, 0), r = vec2(1, 1), turn = 0, pivot = vec2(0, 0), swing = 0, end = vec2(0, 0), isIn = true, thin = 1, foot = -1;
  const oval = (cx: number, cy: number, rx: number, ry: number) => { c = vec2(cx, cy); r = vec2(rx, ry); };
  const stroke = (ax: number, ay: number, bx: number, by: number, w: number) => {
    kind = LINE;
    c = vec2(ax, ay);
    end = vec2(bx, by);
    r = vec2(w, w);
  };
  const m = i - 1, half = mod(m, 2) < 0.5 ? 1 : -1, blink = fract(time * 0.19) > 0.972 ? 0.2 : 1;
  // It looks round while it stands.
  const looks = (1 - isWalking) * 1.6 * sin(t * 1.4);
  if (m < 0.5) { kind = SHADE; oval(0, 1, isFour ? 19 : 15, isFour ? 7.15 : 5.8); }
  else if (isFour) {
    const isLeg = m < 4.5 || (m > 12.5 && m < 16.5);
    if (isLeg) {
      const n = m < 4.5 ? m - 1 : m - 9, isPaw = mod(n, 2) > 0.5;
      foot = floor(n / 2);
      if (isPaw) { oval(-0.8, -0.3, isDog ? 3.5 : 3.1, isDog ? 2.4 : 2.1); tone = 4; if (foot < 1.5) thin = 0.8; }
      else { stroke(0, -1.5, 0, -10, isDog ? 2.8 : 2.5); tone = foot < 1.5 ? 3 : 2; }
    } else if (m < 8.5) {
      // The tail.
      const n = m - 5;
      pivot = isDog ? vec2(12, -16) : vec2(11.5, -15);
      swing = isDog ? 0.03 + 0.23 * sin(time * (isWalking > 0.5 ? 20 : 11)) : 0.02 + 0.14 * sin(time * 5.2);
      if (isDog) { if (n < 0.5) stroke(0, 0, 4.7, -1.8, 2.4); else if (n < 1.5) stroke(4.7, -1.8, 7.15, -5.5, 2.4); else if (n < 2.5) stroke(7.15, -5.5, 7.5, -10, 2.4); else stroke(7.6, -8.5, 7.5, -10, 2.2); }
      else if (n < 0.5) stroke(0, 0, 6, -1.4, 2.4); else if (n < 1.5) stroke(6, -1.4, 8.2, -6.6, 2.4); else if (n < 2.5) stroke(8.2, -6.6, 6.5, -14, 2.4); else stroke(7.4, -11.5, 6.5, -14, 2.2);
      tone = n < 2.5 ? 2 : 4;
    } else if (m < 9.5) { kind = BODY + FUR; if (isDog) oval(0.5, -14, 15, 7.8); else oval(0.5, -13, 14.2, 7.5); }
    else if (m < 12.5) {
      const n = m - 10;
      tone = 3;
      if (isDog) {
        // A patch on its back, and its collar.
        if (n < 0.5) { oval(8.2, -17, 7.15, 3.6); turn = 0.45; thin = 0.6; }
        else { if (n < 1.5) stroke(-15.5, -14.5, -10.5, -13, 1.3); else stroke(-10.5, -13, -6, -15, 1.3); tone = 0; colour = vec3(0.72, 0.2, 0.18); }
      } else { stroke(5.5 * n - 1, 0.6 * n - 20, 5.5 * n + 0.3, 0.4 * n - 14.5, 0.85); thin = 0.75; }
    } else {
      // The head.
      pivot = vec2((isDog ? -13.5 : -12.5) + 0.5 * looks, (isDog ? -24 : -22) + 0.6 * isWalking * sin(t * 23));
      if (m < 18.5) { oval(5.4 * half, -9.076, 4, 4.7); kind = EAR; tone = 2; turn = 0.27 * half; isIn = !isDog; }
      else if (m < 19.5) { oval(0, 0, isDog ? 10 : 9.6, isDog ? 9 : 8.4); kind = OVAL + FUR; }
      else if (m < 22.5) {
        const n = m - 20;
        tone = 3;
        if (!isDog) { stroke(2.5 * n - 3.5, -7.4, 2.5 * n - 3.5, -5, 0.85); thin = 0.75; }
        else if (n < 0.5) { oval(3, -2, 3.7, 4); thin = 0.7; }
        else { oval(-1.6 + looks, 7.15, 1.9, 2 + 0.4 * sin(time * 11)); tone = 0; colour = vec3(0.9, 0.5, 0.48); isIn = n < 1.5; }
      } else if (m < 23.5) { if (isDog) oval(looks - 1.6, 3.6, 5.4, 4); else oval(looks - 1.6, 2.6, 4.3, 3); tone = 4; }
      else if (m < 24.5) { oval(looks - 1.6, isDog ? 1.3 : 1.8, isDog ? 2.1 : 1, isDog ? 1.5 : 0.6); colour = isDog ? vec3(0.16, 0.1, 0.09) : vec3(0.78, 0.4, 0.35); }
      else if (m < 26.5) { oval((isDog ? 4 : 3.9) * half + looks - 1.6, isDog ? -2.2 : -1.2, 2, 2.2 * blink); kind = EYE; }
      else {
        // The ears of the dog flap a little.
        oval(1.8 * half, 4, 4, 7);
        pivot = vec2(vec2(8.4 * half, -4.5) + pivot);
        swing = (0.17 - 0.07 * isWalking * abs(sin(t * 11.4))) * half;
        tone = 3;
        isIn = isDog && m < 28.5;
      }
    }
  } else {
    if (m < 2.5) { foot = m - 1; if (isPenguin) { oval(0, -0.4, 3.7, 1.9); colour = vec3(0.94, 0.6, 0.24); } else { stroke(0, -6, 0, 0, 1.7); tone = 3; } }
    else if (m < 4.5) {
      // Wings, or arms, which swing.
      const beat = sin((t * 6.2832) / CYCLE) * isWalking;
      tone = 3;
      if (isPenguin) { oval(2.2 * half, 5, 3.3, 5.8); pivot = vec2(8.4 * half, -15); swing = (-0.3 - 0.1 * beat * beat) * half; }
      else { stroke(0, 0, 4 * half, 7, 1.7); pivot = vec2(10.5 * half, -14); swing = 0.24 * beat; }
    } else if (m < 7.5) {
      // The sprout of Mocha.
      isIn = isBean;
      pivot = vec2(1, -31);
      if (m < 5.5) { stroke(0, 3, 0, -1, 0.9); colour = vec3(0.35, 0.48, 0.25); }
      else { oval(0, -6.2, 3.4, 6.2832); kind = LEAFY; colour = vec3(0.48, 0.63, 0.35); swing = (m < 6.5 ? -0.84 : 0.73) + 0.1 * sin(time * 3.9 + m); }
    } else if (m < 9.5) { kind = EGG + FUR; if (isPenguin) oval(0, -15.8, 10.6, 14.2); else oval(0, -16.5, 12.4, 15); isIn = m > 8.5; }
    else if (m < 12.5) {
      const n = m - 10;
      tone = isPenguin ? 4 : 3;
      if (isPenguin) { oval(0, -9, 7, 6.6); isIn = n < 0.5; }
      else if (n < 0.5) stroke(1.5, -31, 0.4, -28, 1); else if (n < 1.5) stroke(0.4, -28, 1, -25.5, 1); else stroke(1, -25.5, -0.5, -22, 1);
    } else {
      // The face looks where it goes.
      pivot = vec2(looks - 2.6 * now.w, isPenguin ? -21.5 : 0);
      if (m < 18.5) { oval(3 * half, 0.4, 3.8, 5); tone = 4; isIn = isPenguin && m > 16.5; }
      else if (m < 19.5) { oval(0, 2.4, 2.2, 1.7); colour = vec3(0.94, 0.6, 0.24); isIn = isPenguin; }
      else if (m < 21.5) { oval((isPenguin ? 5.2 : 7.15) * half, isPenguin ? 2.2 : -11, isPenguin ? 1.5 : 2, isPenguin ? 1 : 1.3); colour = vec3(0.94, 0.55, 0.47); thin = 0.8; }
      else if (m < 24.5) isIn = false;
      else if (m < 26.5) { oval((isPenguin ? 3.5 : 4.6) * half, isPenguin ? -0.6 : -15, isPenguin ? 2 : 2.8, (isPenguin ? 2.2 : 3) * blink); kind = EYE; }
      else if (isPenguin) {
        // Its scarf stays where it is.
        pivot = vec2(0, 0);
        if (m < 28.5) stroke(9 * half, -15, 0, -13, 1.5); else stroke(4.5, -13.5, 6, -7.5, 1.5);
        colour = vec3(0.77, 0.27, 0.24);
      } else { stroke(1.7 * half, -11.5, 0, -10.6, 0.5); colour = vec3(0.29, 0.14, 0.08); isIn = m < 28.5; }
    }
  }

  if (kind === LINE) {
    const way = vec2(end - c);
    c = vec2(mix(c, end, 0.5));
    r = vec2(r.x + length(way) / 2, r.y);
    turn = atan(way.y, way.x);
  }
  // From the piece to the pet, which turns round, leans from one foot to the other and gets up from the floor.
  const l = vec2(x * (r.x + 0.8), y * (r.y + 0.8));
  const a = turn + swing, own = vec2(pivot.x + c.x * cosine(swing) - c.y * sin(swing), pivot.y + c.x * sin(swing) + c.y * cosine(swing));
  let q = vec2(own.x + l.x * cosine(a) - l.y * sin(a), own.y + l.x * sin(a) + l.y * cosine(a));
  let on = here;
  if (foot > -0.5) {
    // Each foot stands still on the floor until it takes the next step.
    const isFar = foot < 1.5, isFront = mod(foot, 2) < 0.5, delay = isFour ? 0.75 - 0.25 * foot : foot / 2;
    const at = isFour ? vec2((isFront ? (isDog ? -9 : -8) + (isFar ? 3 : 0) : (isDog ? 8.5 : 7.5) - (isFar ? 1.5 : 0)) * now.w, isFar ? -2 : 1) : vec2(8 * foot - 4, 0);
    const p = clamp(t / CYCLE, 0, rounds) - delay, k = floor(p), u = clamp((p - k) / SWING, 0, 1);
    const [before, after] = [petAfter(k < 0.5 ? 0 : min(k - 1 + delay + 0.71, rounds) * CYCLE), petAfter(k < -0.5 ? 0 : min(k + delay + 0.71, rounds) * CYCLE)];
    on = vec2(mix(before, after, smoothstep(0, 1, u)) + at);
    on = vec2(on.x, on.y - min(length(vec2(after - before)) / 6, 1) * 3 * sin(3.1416 * u));
    q = vec2(q.x, q.y * tall);
  } else if (m > 0.5) {
    const beat = (t * 6.2832) / CYCLE, lean = isFour ? 0 : 0.1 * isWalking * sin(beat);
    q = vec2(q.x * (isFour ? now.w : 1), q.y * tall - (isFour ? 1.2 * isWalking * abs(sin(beat)) : 0));
    q = vec2(q.x * cosine(lean) - q.y * sin(lean), q.x * sin(lean) + q.y * cosine(lean));
  }
  q = vec2(on.x + q.x, on.y + q.y - (m > 0.5 ? jumps : 0));
  const light = state.at(vec2(29, 0)), shade = state.at(vec2(30, 0)), fur = tone < 2.5 ? mix(light, shade, MIDDLE) : tone < 3.5 ? shade : state.at(vec2(31, 0));
  const paint = tone > 0.5 ? vec3(fur.x, fur.y, fur.z) : vec3(mix(colour, DUSK, evening(here)));
  return { at: onScreen(q, s), a: vec4(l, kind + 32 * floor(255 * thin * shown), r.x), b: vec4(paint, r.y), hide: !isIn || now.z < 0.01 || !fits() };
}, (p) => {
  const s = min(size.x / v.w, size.y / v.h), e = 0.45 / s;
  const code = floor(p.a.z + 0.5), kind = mod(code, 16), isFur = mod(floor(code / 16), 2) > 0.5, shows = floor(code / 32) / 255;
  const l = vec2(p.a.x, p.a.y), r = vec2(p.a.w, p.b.w), one = vec2(l / r), is = (which: number) => abs(kind - which) < 0.5;
  const least = min(r.x, r.y), round = is(BODY) ? 7 : least, out = vec2(abs(l.x) - r.x + round, abs(l.y) - r.y + round);
  const wide = abs(one.x) / (1 + 0.1 * one.y);
  // How far a point is inside.
  const d = is(LINE) || is(BODY) ? round - length(vec2(max(out.x, 0), max(out.y, 0))) - min(max(out.x, out.y), 0)
    : is(EGG) ? (1 - pow(pow(wide, 2.4) + pow(abs(one.y), 2.4), 1 / 2.4)) * 11
    : is(EAR) ? 0.7 - max(0.92 * abs(l.x) - 0.38 * (l.y + 4), l.y - 4)
    : is(LEAFY) ? 3.4 - abs(l.x) - 0.09 * l.y * l.y
    : (1 - length(one)) * least;
  // The fur is light where the lamp shines on it, and dark below.
  const far = length(vec2(one.x / 2 - 0.1, one.y / 2 + 0.22)) / 0.85, light = state.at(vec2(29, 0)), dark = state.at(vec2(30, 0));
  const fur = mix(light, dark, far < 0.5 ? far * 2 * MIDDLE : mix(MIDDLE, 1, clamp(far * 2 - 1, 0, 1)));
  let c = isFur ? vec3(fur.x, fur.y, fur.z) : vec3(p.b.x, p.b.y, p.b.z), much = smoothstep(-e, e, d);
  if (is(EAR)) c = vec3(mix(c, vec3(0.91, 0.65, 0.541), smoothstep(-e, e, -max(0.95 * abs(l.x) - 0.33 * (l.y + 1.3), l.y - 3.1))));
  if (is(LEAFY)) c = vec3(mix(c, vec3(0.353, 0.48, 0.251), smoothstep(e, -e, abs(l.x) - 0.4)));
  if (is(EYE)) {
    // Dark, with a light in it, and golden round that if the fur is dark.
    const isGold = light.y < 0.35 ? 1 : 0, inner = smoothstep(-e, e, (1 - length(vec2(one.x / 0.69, one.y / 0.8))) * 0.69 * least);
    c = vec3(mix(vec3(mix(vec3(0.914, 0.76, 0.353), vec3(0.14, 0.09, 0.08), max(inner, 1 - isGold))), vec3(1, 1, 1), smoothstep(-e, e, 0.23 * r.x - length(vec2(l.x - 0.2 * r.x, l.y + 0.28 * r.x)))));
    much = max(inner, much * isGold);
  }
  if (is(SHADE)) { c = vec3(0.231, 0.129, 0.075); much = mix(0.45, 0, smoothstep(0, 1, length(one))); }
  if (is(LEAP)) { const here = leaping(p, e); c = vec3(here.x, here.y, here.z); much = here.w; }
  const glow = moves.sample(p.uv, 0).z, warm = max(glow, 0) * 0.6;
  return vec4(vec3(c.x * (1 + glow) + warm, c.y * (1 + glow) + warm * 0.72, c.z * (1 + glow) + warm * 0.28) * (much * shows), much * shows);
});

/** The signs over the heads: a piece of paper with a tip, which comes out of it, and on it what the sheet has. */
const work = shapes({ count: 4, instances: 6, cover: 0.02, draw: 'strip' }, (vertex, i) => {
  const seat = SEATS.at(i);
  const c = corner(vertex);
  const out = state.at(vec2(12 + i, 0)).x;
  // It comes out a little too far and goes back.
  const large = smoothstep(0, 1, out) + 0.14 * sin(3.1416 * smoothstep(0.25, 1, out));
  // Whoever needs the user hops twice, and then waits.
  const t = mod(time, 2.6);
  const up = 1.2 + 1.2 * sin(time * 2.6 + i * 1.9) + asks(state.at(vec2(3 + i, 0))) * (5.5 * hop(t / 0.5) + 2.4 * hop((t - 0.5) / 0.44));
  const l = vec2((c.x - 0.5) * 42, c.y * 26 - 22);
  return { at: onScreen(vec2(seat.x + l.x * large, seat.y - TIP - 3 * large - up * moving() + l.y * large), min(size.x / v.w, size.y / v.h)), a: vec4(l, i, 0), hide: out < 0.01 || !fits() };
}, (p) => {
  const e = 0.8 / min(size.x / v.w, size.y / v.h);
  const here = state.at(vec2(3 + floor(p.a.z + 0.5), 0));
  const asked = asks(here);
  const q = vec2(abs(p.a.x), p.a.y + 11);
  // How far a point is out of the paper, and out of its tip.
  const far = length(vec2(max(q.x - 13, 0), max(abs(q.y) - 3, 0))) - 6;
  const tip = max(0.78 * (q.x - 4 + (q.y - 9) * 0.8), 8 - q.y);
  const d = min(far, tip);
  const sheet = signs.sample(vec2((p.a.z + clamp(p.a.x / 32 + 0.5, 0.02, 0.98)) / 6, 0.5 - clamp(q.y / 17, -0.47, 0.47)));
  const inner = mix(paperOf(here), vec3(sheet.x, sheet.y, sheet.z), upTo(q.x, 15, 0.5) * upTo(abs(q.y), 8, 0.4));
  const shown = upTo(d, 0.8 * asked, e);
  return vec4(mix(vec3(inner), vec3(0.886, 0.604, 0.176), asked * (1 - upTo(d, -0.8, e))) * (shown * (1 - 0.3 * state.at(vec2(9, 0)).x)), shown);
});
/** From the floor and back to it, while `t` goes from 0 to 1. */
const hop = (t: number) => (t > 0 && t < 1 ? 4 * t * (1 - t) : 0);

/** Light things in the air: what falls or flies outside, hearts for whoever was clicked on, and the notes of the record player. */
const FLYING = 26, HEARTS = 6, NOTES = 3;
const light = shapes({ count: 4, instances: 35, cover: 0.03, draw: 'strip' }, (vertex, i) => {
  const s = min(size.x / v.w, size.y / v.h);
  const c = corner(vertex);
  const mood = state.at(vec2(2, 0)).z;
  if (i < FLYING) {
    const kind = state.at(vec2(2, 0)).w > 0.5 ? mod(floor(mood / 8), 8) : mod(mood, 8);
    const [r1, r2, r3] = [noise(i + 1), noise(i + 41), noise(i + 83)];
    if (kind > 5.5) {
      // Fireflies wander where the trees are.
      const at = vec2(r1 * 1030 + 16 * sin(time * 0.31 + i * 2.1) + 7 * sin(time * 0.83 + i), 60 + 0.585 * abs(r1 * 1030 - 481) - 70 * r2 + 11 * sin(time * 0.47 + i * 1.7));
      return { at: onScreen(vec2(at.x + (c.x - 0.5) * 22, at.y + (c.y - 0.5) * 22), s), a: vec4(c.x - 0.5, c.y - 0.5, kind, moving() * (0.5 + 0.5 * sin(time * (0.9 + r3 * 0.6) + i * 2.4))), b: vec4(at.x, at.y, 22, 0), hide: i > 9.5 };
    }
    // Rain is quick, snow and petals take their time and sway.
    const isRain = abs(kind - 2) < 0.5 ? 1 : 0;
    const way = fract(r2 + time * mix(0.045 + 0.03 * r3, 0.55 + 0.2 * r3, isRain));
    const at = vec2(-40 + 1110 * r1 + mix(26 * sin(time * 0.6 * (0.7 + r3) + i), -70 * way, isRain), -45 + 680 * way);
    const large = mix(mix(9, 7, abs(kind - 1) < 0.5 ? 1 : 0), 20, isRain);
    return { at: onScreen(vec2(at.x + (c.x - 0.5) * large, at.y + (c.y - 0.5) * large), s), a: vec4(c.x - 0.5, c.y - 0.5, kind, i), b: vec4(at.x, at.y, large, smoothstep(0, 0.08, way) * smoothstep(1, 0.92, way) * moving()), hide: kind < 0.5 || large * s > 45 };
  }
  if (i < FLYING + HEARTS) {
    // Half of them are for the pet, and half for the barista.
    const isPet = mod(i, 2) < 0.5;
    const n = floor((i - FLYING) / 2);
    const way = fract(time * 0.42 + n / 3 + (isPet ? 0 : 0.17));
    const all = state.at(vec2(10, 0));
    const joy = isPet ? all.x : all.y;
    const host = poses.at(vec2(6, 2)), at = vec2((isPet ? petNow().x : host.x) + 13 * sin(n * 2.1 + 0.6) + 4 * sin(time * 2 + i), (isPet ? petNow().y - 21 : host.y - 16) - 42 * way);
    const large = 15 * smoothstep(0, 0.25, way);
    return { at: onScreen(vec2(at.x + (c.x - 0.5) * large, at.y + (c.y - 0.5) * large), s), a: vec4(c.x - 0.5, c.y - 0.5, 8, i), b: vec4(-1000, 0, large, moving() * joy * (1 - smoothstep(0.6, 1, way))), hide: joy < 0.02 };
  }
  const way = fract(time * 0.19 + i / NOTES);
  const at = vec2(301 + 7 * sin(way * 7 + i * 2), 301 - 50 * way);
  return { at: onScreen(vec2(at.x + (c.x - 0.5) * 16, at.y + (c.y - 0.5) * 16), s), a: vec4(c.x - 0.5, c.y - 0.5, 9, i), b: vec4(-1000, 0, 16, moving() * state.at(vec2(10, 0)).z * smoothstep(0, 0.2, way) * (1 - smoothstep(0.6, 1, way))), hide: state.at(vec2(10, 0)).z < 0.02 };
}, (p) => {
  const kind = p.a.z, large = p.b.z;
  const l = vec2(p.a.x * large, p.a.y * large);
  const e = 0.7 / min(size.x / v.w, size.y / v.h);
  const q = vec2(p.b.x + l.x, p.b.y + l.y);
  if (kind > 8.5) {
    // A note.
    const note = max(max(spot(vec2(l.x, l.y * 1.35), vec2(-2.6, 5.4), 2.3, e), line(l, vec2(-0.9, 3.6), vec2(-0.9, -5.5), 0.75, e)), line(l, vec2(-0.9, -5.2), vec2(3.4, -2.6), 0.9, e));
    return vec4(vec3(1, 0.914, 0.79) * note * p.b.w, note * p.b.w);
  }
  if (kind > 7.5) {
    const n = vec2(abs(p.a.x) * 2.3, -p.a.y * 2.3 + 0.12);
    const heart = upTo(length(vec2(n.x, n.y * 1.15 - 0.62 * sqrt(n.x + 0.0001))), 0.78, e * 0.16) * p.b.w;
    return vec4(vec3(0.88, 0.38, 0.48) * heart, heart);
  }
  // The house is in front of them.
  const outside = max(smoothstep(-2, 3, above(q)), max(smoothstep(-2, 3, q.y - lowest(q.x)), max(smoothstep(2, -3, q.x), smoothstep(1028, 1033, q.x))));
  const colour = FLIES.at(kind);
  if (kind > 5.5) {
    const far = length(vec2(p.a.x, p.a.y)) * 2;
    const shine = outside * p.a.w * (0.42 * (1 - smoothstep(0, 1, far)) + 0.9 * upTo(far, 0.13, 0.05));
    return vec4(colour * shine, shine * 0.6);
  }
  if (kind < 1.5) {
    const flake = outside * p.b.w * 0.9 * spot(l, vec2(0, 0), 1.4 + noise(p.a.w) * 1.2, e);
    return vec4(colour * flake, flake);
  }
  if (kind < 2.5) {
    const drop = outside * p.b.w * 0.55 * line(l, vec2(1.4, -7), vec2(-1.4, 7), 0.6, e);
    return vec4(colour * drop, drop);
  }
  // A petal turns in its own plane, and over.
  const turned = time * (0.5 + noise(p.a.w) * 0.8) + p.a.w * 2;
  const t = vec2(l.x * cosine(turned) + l.y * sin(turned), (l.y * cosine(turned) - l.x * sin(turned)) / (0.35 + 0.65 * abs(sin(turned * 1.3))));
  const petal = outside * p.b.w * 0.95 * upTo(abs(t.y) + 0.17 * t.x * t.x, 1.9, e);
  return vec4(mix(colour, vec3(1, 1, 1), 0.45 * noise(p.a.w + 7)) * petal, petal);
});

export default shader({ fps: 60, passes: [state, acts, poses, signs, moves, life, people, strolls, work, light] });
