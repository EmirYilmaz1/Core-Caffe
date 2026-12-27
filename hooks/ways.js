// Who comes in from the street, and who goes. The app plays only one drawing behind the
// conversation, and that one stands still. So hooks/life.ts paints whoever walks, on the graphics
// card, and this tells it who that is. It paints whoever sits there as well, so a helper needs
// no new drawing to come or to go: the app stops the whole café for a moment when it gets one.
// Another AI does, because the drawing tells how they look. Where hooks/life.ts cannot paint,
// the drawing has everybody who sits there. A new one for something else has to wait until
// nobody walks.
//
// Times are seconds on the clock of the scene.

import { way } from './moves.js';
import { DOOR, SEATS } from './plan.js';
import { VISITOR_LOOKS as LOOKS } from './visitors.js';
import { GATHERS } from './whole.js';

/** As in hooks/life.ts: how long the door opens before somebody comes in, metres in a second, how long they take to sit down and unpack or the other way round, how much of that is their laptop, and so many seconds after each other they come through the door. */
export const OPENS = 0.5, PACE = 1.5, SITS = 3.2, UNPACKS = 1.5, GAP = 1.4;
/** A number glides to hooks/life.ts, which believes it once it stands still. That takes so many seconds at most. */
export const HEARS = 2.6;
/**
 * Several who begin to work one after the other come in together: so long after the last one has begun, but not later than so
 * long after the first one. While they walk nobody else sets out, because hooks/life.ts gets no other number then.
 */
const GATHER = 2.5, PATIENCE = 6;
/** So long after the first one has to go others leave together with them. */
const LEAVE = 2;
/** Nobody waits longer than this for a new drawing. The app does not always ask for one, such as while its window is hidden. */
const LOST = 15;
/** So long after somebody must have sat down they sit there for good. */
const SURE = 0.3;
/** So long after a new drawing it is there for sure. Nobody gets up before, or they would be gone at once. */
export const LOADS = 1;

const paths = SEATS.map((seat) => way([DOOR.outside, DOOR.inside, ...seat.way]));
/** How long somebody waits before they get up, if all of these seats `go`: only the first and the third have the same way out. */
export const waits = (seat, go) => (seat === 3 && go.includes(1) ? 1.5 * GAP : 0);
/** How long somebody walks from the door to a seat or back, with getting up or sitting down. */
export const walkTo = (seat) => paths[seat].length / PACE + 0.4 + SITS;

/** The tables of hooks/life.ts: for the seats 1 to 5 where the points of their way begin, how many pieces it has, and how long it is, and all those points in one number each. */
export function tables(step = 0.43, fine = 0.025) {
  const [ways, points] = [[], []];
  for (const [i, path] of paths.slice(1).entries()) {
    // Two seats have the same way.
    const same = paths.slice(1, i + 1).findIndex((one) => `${one.spot(one.length)} ${one.length}` === `${path.spot(path.length)} ${path.length}`);
    if (same >= 0) { ways.push(ways[same]); continue; }
    const n = Math.round(path.length / step);
    ways.push([points.length, n, +path.length.toFixed(2)]);
    for (let i = 0; i <= n; i++) {
      const [x, y] = path.spot((path.length * i) / n);
      points.push(Math.round(x / fine) + 512 * Math.round((1.5 - y) / fine));
    }
  }
  return { ways, points };
}

export const isVisitor = (there) => LOOKS.includes(there.look);
/** What to tell hooks/life.ts: whoever is in these seats comes (0) or goes (1). One of them can look like another AI, and several look as always there. */
export const say = (goes, seats, guests) => {
  if (seats.length === 1) return 1 + 35 * goes + 7 * (seats[0] - 1) + LOOKS.indexOf(guests[seats[0]].look) + 1;
  // Each seat is a bit. Two of them are 3 at least, and all five take the place of the third one alone, so that it stays below 127.
  const all = seats.reduce((sum, seat) => sum + 2 ** (seat - 1), 0);
  return 71 + 28 * goes + (all === 31 ? 4 : all) - 3;
};
/** The same for whoever has packed, and gets up now: a bit for each seat. */
export const rise = (seats) => 160 + seats.reduce((sum, seat) => sum + 2 ** (seat - 1), 0);

export class Ways {
  constructor() {
    this.reset();
  }

  reset() {
    /**
     * Before hooks/life.ts gets something new here its other numbers have to stand still: since when they do, how often that
     * has begun, and who gets up next, as `{ at, number }`.
     */
    this.hushed = null;
    this.era = (this.era ?? 0) + 1;
    this.up = null;
    this.drawnAt = -Infinity;
    /** What hooks/life.ts gets at the moment, since when, and from when on it has nothing to say any more. */
    this.told = 0;
    this.toldAt = -Infinity;
    this.ends = Infinity;
    /** Until when somebody goes who is not in the drawing any more. */
    this.goes = -Infinity;
    /** When everybody who comes in has sat down. */
    this.arrives = null;
    /** Who is in the last drawing, by their seat. */
    this.inDrawing = [];
  }

  /** Does somebody sit there? They are in the next drawing then. */
  static isIn = (there) => Boolean(there) && !there.comes && !there.isOut;

  tell(number, t) {
    this.told = number;
    this.toldAt = t;
    this.ends = Infinity;
    this.hushed = null;
  }

  /** Must the signs stay as they are, because hooks/life.ts hears who comes or goes, or is about to? */
  holds(t) {
    return this.told > 0 || this.hushed !== null || t < this.toldAt + HEARS;
  }

  /** From when on somebody can set out who wants to. The signs stand still from now on, once they have shown what is new since the last time. */
  hush(t, later) {
    if (this.told) return Infinity;
    if (t < this.toldAt + HEARS) {
      later.push(this.toldAt + HEARS);
      return Infinity;
    }
    if (this.hushed === null) [this.hushed, this.era] = [t, this.era + 1];
    return Math.max(this.hushed, this.drawnAt) + HEARS;
  }

  /** Whoever has packed gets up. */
  stand(t) {
    [this.told, this.toldAt, this.up] = [this.up.number, t, null];
  }

  /**
   * Sends everybody on their way. A guest who `comes` is not in the drawing yet, and `from` when until `there` they walk. One with
   * a time `leaves` packs their laptop from then on (`packs`), and is not in the next drawing (`isOut`). Whoever has finished
   * before they were here `leaves` at Infinity, until they sit in the drawing. From then on they stay for so many seconds as `stays` says.
   * @param later gets the times when to ask again
   * @returns when the door opens now, or null
   */
  update(guests, t, later) {
    for (const there of guests) {
      if (there?.from !== undefined && !there.comes && t > there.there + LOST) { this.sits(there, t); this.ends = t; }
      if (there?.isOut && t > there.out + LOST) { there.visit.end = t; this.ends = t; }
      there && (there.asks ??= t);
    }
    const seatsOf = (test) => [...guests.keys()].filter((seat) => guests[seat] && test(guests[seat]));
    // Whoever is called again before they have got up stays, and the others go.
    const packing = seatsOf(({ packs, isOut }) => packs !== undefined && !isOut), stay = packing.filter((seat) => guests[seat].leaves === undefined);
    if (stay.length) {
      const others = packing.filter((seat) => !stay.includes(seat));
      for (const seat of stay) guests[seat].packs = undefined;
      for (const seat of others) guests[seat].packs = t;
      this.tell(others.length ? say(1, others, guests) : 0, t);
    }
    if (this.up && t >= this.up.at) this.stand(t);
    if (this.told && t >= this.ends) this.tell(0, t);

    const walking = guests.filter((there) => there?.comes && there.from !== undefined);
    const isLeaving = guests.some((there) => there?.packs !== undefined);
    // Those who sit already have to be drawn before the next ones come.
    const isLate = guests.some((there) => there?.from !== undefined);
    let come = isLeaving || isLate ? [] : seatsOf((there) => there.comes && there.from === undefined && (!there.isLeaving || there.leaves === Infinity));
    // They go when nobody comes in.
    let go = seatsOf(({ packs, leaves }) => Number.isFinite(leaves) && packs === undefined).sort((a, b) => guests[a].leaves - guests[b].leaves);
    if (isLeaving || isLate) go = [];
    const isSoon = go.length && t >= guests[go[0]].leaves - HEARS;
    let opens = null;
    if (!come.length && !isSoon) this.hushed = null;
    const free = come.length || isSoon ? this.hush(t, later) : Infinity;
    if (come.length) {
      come.sort((a, b) => guests[a].asks - guests[b].asks);
      const start = Math.max(Math.min(guests[come.at(-1)].asks + GATHER, guests[come[0]].asks + PATIENCE), free);
      if (t < start) later.push(start);
      else {
        go = [];
        // Another AI comes alone, because it looks like nobody else.
        come = isVisitor(guests[come[0]]) ? [come[0]] : come.filter((seat) => !isVisitor(guests[seat])).sort((a, b) => a - b);
        this.tell(say(0, come, guests), t);
        come.forEach((seat, i) => Object.assign(guests[seat], { from: t, there: t + HEARS + i * GAP + OPENS + walkTo(seat) }));
        walking.push(...come.map((seat) => guests[seat]));
        opens = t + HEARS / 2;
      }
    }
    // All of them are drawn at once, when the last one has sat down.
    const inside = guests.filter((there) => there?.from !== undefined);
    this.arrives = inside.length ? Math.max(...inside.map((there) => there.there)) : null;
    const isDrawn = walking.some(isVisitor), ready = this.arrives + (isDrawn ? -GATHERS : SURE);
    if (walking.length && t < ready) later.push(ready);
    else if (isDrawn) for (const there of walking) there.comes = false;
    else if (walking.length) {
      for (const there of walking) this.sits(there, t);
      this.arrives = null;
      this.tell(0, t);
    }

    if (go.length) {
      const start = isSoon ? Math.max(guests[go[0]].leaves, free) : guests[go[0]].leaves - HEARS;
      if (t < start) later.push(start);
      else {
        go = isVisitor(guests[go[0]]) ? [go[0]] : go.filter((seat) => !isVisitor(guests[seat]) && guests[seat].leaves <= t + LEAVE).sort((a, b) => a - b);
        this.tell(say(1, go, guests), t);
        for (const seat of go) guests[seat].packs = t;
      }
    }
    for (const seat of seatsOf(({ packs, isOut }) => packs !== undefined && !isOut)) {
      if (t >= guests[seat].packs + HEARS) Object.assign(guests[seat], { isOut: true, out: t });
      else later.push(guests[seat].packs + HEARS);
    }
    if (guests.some((there) => there?.isOut || (there?.from !== undefined && !there.comes))) later.push(t + LOST);
    // Whoever is in the drawing has to wait for one without them.
    const out = seatsOf(({ isOut }) => isOut);
    if (out.length && !out.some((seat) => this.inDrawing[seat])) {
      opens = this.leave(guests, out, t) - 0.3;
      later.push(t + 0.1);
    }
    if (this.up) later.push(this.up.at);
    if (this.told && this.ends < Infinity) later.push(Math.max(this.ends, t + 0.1));
    return opens;
  }

  /** Does somebody in one of these seats need a new drawing, because they are in it no more, or because only there one sees who they are? */
  isWaited(guests, seat) {
    const there = Ways.isIn(guests[seat]) ? guests[seat] : null, drawn = this.inDrawing[seat];
    return drawn ? drawn !== there?.who : Boolean(there) && isVisitor(there);
  }

  /** Somebody who came in is in the drawing now. */
  sits(there, t) {
    Object.assign(there, { from: undefined, comes: false });
    if (there.leaves === Infinity) there.leaves = t + HEARS + there.stays;
  }

  /** Until when the drawing must stay as it is, because somebody walks over it. What rests for the next one is a new number, too. */
  get heldTo() {
    return Math.max(this.goes, (this.arrives ?? -Infinity) + 2 * SURE, this.toldAt + HEARS);
  }

  /** The drawing comes to rest for the next one. If the user has asked for that, people are still on the way. Then they sit in it already. */
  rests(guests) {
    for (const there of guests) if (there?.from !== undefined) there.comes = false;
  }

  /** There is a new drawing. @returns when the door opens for whoever goes, or null */
  drawn(guests, t, isDrawn = () => true) {
    this.drawnAt = t;
    // When the window has another size there is a new drawing at once. Whoever was still on the way sits in the next one.
    for (const there of guests) if (there?.from !== undefined) this.sits(there, t);
    this.arrives = null;
    this.inDrawing = guests.map((there, seat) => (Ways.isIn(there) && isDrawn(seat) ? there.who : null));
    const go = [...guests.keys()].filter((seat) => guests[seat]?.isOut);
    if (!go.length) {
      if (this.told && !guests.some((there) => there?.packs !== undefined)) [this.ends, this.goes, this.up] = [t, -Infinity, null];
      return null;
    }
    return this.leave(guests, go, t, LOADS);
  }

  /** Their laptops are packed. They get up after so many seconds, as soon as hooks/life.ts has heard it, and go out. @returns when the door opens */
  leave(guests, go, t, after = 0) {
    this.up = { at: t + after, number: rise(go) };
    if (!after) this.stand(t);
    this.goes = this.ends = t + after + HEARS + Math.max(...go.map((seat) => waits(seat, go) + walkTo(seat))) - UNPACKS + 1;
    // Their seats are free.
    for (const seat of go) guests[seat].visit.end = t;
    return t + after + walkTo(go[0]) - UNPACKS - 1.4;
  }
}
