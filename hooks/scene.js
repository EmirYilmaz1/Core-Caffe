// Who does what in the café at the moment, as drawings. A drawing keeps its text until
// something changes for that figure, because the app starts a new text from the beginning.

import { design, hostKey, isCalm } from './design.js';
import { barista, baristaPose, baristaStill, restOf, roundLength, WAVE } from './barista.js';
import { chat, cheer, lounge, read, rest, search, sip, sulk, think, type, Visit, wait } from './moves.js';
import { guest, guestStill, lookOf } from './people.js';
import { happyPet, JOY, pet, stirringPet } from './pets.js';
import { at as spot, BACK_TO_FRONT, NAPS, SEATS } from './plan.js';
import { door, hello, sign } from './scenery.js';
import { trip, walkingPet, wetDog } from './walk.js';
import { isVisitor, Ways } from './ways.js';

/** Seconds between two people in the door. */
const GAP = 1.4;
/** Until a new drawing is on the screen, in seconds. */
const LAG = 0.06;

/** Tools can be quicker than people: at least this many seconds of one kind of work. */
const HOLD = 4;
const WORK = new Set(['think', 'write', 'read', 'search', 'run']);
/** Seconds between two sips of someone at work, and between two walks of the pet. The first ones come earlier. */
const THIRST = [70, 95, 80, 110];
const NAP = [75, 210, 260, 230];
const stateOf = (agent) => (agent?.pose === 'work' ? agent.kind : agent?.pose);
/** For so many seconds a sign says that a job is done. Then whoever stays has a coffee. As in hooks/life.ts. */
const DONE = 10;

const doing = {
  idle: (seat) => [rest(seat)],
  think: (seat) => [think(seat)],
  write: (seat, i) => [type(seat, i)],
  read: (seat) => [read(seat)],
  search: (seat) => [search(seat)],
  run: (seat) => [lounge(seat)],
  waiting: (seat) => [wait(seat)],
  // Neighbours on a bench turn to each other.
  pause: (seat, i) => [chat(seat, i === 0 || i === 1 ? -1 : 1)],
  done: (seat) => [cheer(seat), rest(seat)],
  coffee: (seat) => [sip(seat), rest(seat)],
  failed: (seat) => [sulk(seat)],
};

export class Scene {
  constructor() {
    this.lag = LAG;
    this.stamps = 0;
    this.ways = new Ways();
    this.isBeside = false;
    this.canWalk = true;
    this.reset();
  }

  /** From now on the scene is one drawing that stands still: films are not made, and hooks/ways.js knows who walks over it. */
  drawnStill(isStill) {
    this.isStill = isStill;
  }
  get isCalm() {
    return this.isStill || isCalm();
  }

  /** The panel opens: everybody is where they are supposed to be. */
  reset() {
    /** @type {Array<{ who: string, look: object, state: string, visit: Visit, films: string[], sign: string, isLeaving: boolean, isTold: boolean } | null>} */
    this.guests = SEATS.map(() => null);
    this.isNew = true;
    this.lastEntry = -Infinity;
    this.round = null;
    this.streets = {};
    /** Where the pet is, on its way until `there`, happy until `joy`, and since when it sits up or lies as it does. */
    this.pet = { isAwake: null, turned: -Infinity, nap: 0, walks: 0, next: null, trip: null, start: 0, there: -Infinity, joy: -Infinity, wave: -Infinity };
    this.hello = { until: -Infinity, svg: '' };
    /** The dog that has come in out of the rain: what it does when, as `{ key, from, to, draw, places }`. */
    this.dog = [];
    this.doors = [];
    this.ways.reset();
  }

  /** Seconds on the clock of the scene, for a time in milliseconds. */
  at(now) {
    return (now - (this.begin ?? now)) / 1000;
  }

  /**
   * Brings everybody into the state that `agents` has for their seat (null for nobody):
   * `{ id, pose, kind, look }`, where `kind` is that of the work, and no `look` means that of the seat. `now` is in milliseconds.
   * @returns the ids of those who have left, and in how many milliseconds to come back
   */
  update(agents, now, isBusy) {
    this.begin ??= now;
    const t = (now - this.begin) / 1000;
    const gone = [];
    const later = [];
    for (const i of SEATS.keys()) {
      const last = this.guests[i];
      // Whoever is called again before they have got up just stays, or is still on the way in.
      if (this.isStill && last?.isLeaving && !last.isOut && last.who === agents[i]?.id && !isOver(agents[i].pose)) {
        Object.assign(last, { isLeaving: false, leaves: undefined });
        last.visit.end = Infinity;
      }
      if (this.guests[i]?.visit.end <= t) {
        gone.push(this.guests[i].who);
        this.guests[i] = null;
      }
      const there = this.guests[i];
      // Somebody else who gets this seat waits until it is free.
      const agent = gone.includes(agents[i]?.id) || (there && agents[i] && agents[i].id !== there.who) ? null : agents[i];
      const next = i === 0 && stateOf(agent) === 'done' && (there?.state === 'coffee' || (there?.state === 'done' && t >= there.since + DONE)) ? 'coffee' : stateOf(agent);
      if (agent && !there) this.enter(i, agent, t);
      else if (there && !there.isLeaving && there.state !== next && WORK.has(there.state) && WORK.has(next) && t < there.since + HOLD) later.push(there.since + HOLD);
      else if (there && !there.isLeaving && there.state !== next) this.change(i, next, t);
      else if (there && !there.isTold && there.visit.settled + 0.5 < t && !there.isLeaving) {
        // The way in is over. Without it nobody comes in twice if the app starts the drawing again.
        this.draw(i, t);
      }
      if (i === 0 && this.guests[0]?.state === 'done') later.push(this.guests[0].since + DONE);
    }
    if (this.isStill) {
      const opens = this.ways.update(this.guests, t, later);
      if (opens !== null) this.doors = [...this.doors.filter(([, to]) => to > t), [opens + 0.3, opens + 1.9]];
    }
    this.drink(t, later);
    this.stroll(t, later);
    this.serve(isBusy, t, later);
    if (this.hello.until > t) later.push(this.hello.until);
    if (this.dog.at(-1)?.to <= t) this.dog = [];
    for (const { from, to } of this.dog) if (to > t) later.push(from > t ? from : to);
    this.isNew = false;
    const times = [...later, ...this.guests.flatMap((there) => (!there ? [] : there.isLeaving ? [there.visit.end] : there.isTold ? [] : [there.visit.settled + 0.5]))].filter(Number.isFinite);
    return { gone, next: times.length ? Math.max(50, (Math.min(...times) - t) * 1000 + 30) : null };
  }

  /** Is somebody still here, or about to come in? */
  has(id) {
    return this.guests.some((there) => there?.who === id);
  }

  /** Now and then someone at work takes a sip of coffee. */
  drink(t, later) {
    if (this.isCalm) return;
    this.guests.forEach((there, i) => {
      if (!there?.isTold || there.isLeaving || !SEATS[i].mug || !WORK.has(there.state)) return;
      there.sips ??= 0;
      there.nextSip ??= t + THIRST[i % THIRST.length] / 2;
      if (t >= there.nextSip) {
        there.nextSip = t + THIRST[(i + ++there.sips) % THIRST.length];
        there.visit.then(t + this.lag, [sip(SEATS[i]), ...doing[there.state](SEATS[i], i)]);
        this.draw(i, t);
      }
      later.push(there.nextSip);
    });
  }

  /** Now and then the pet finds another place to lie. */
  stroll(t, later) {
    if (this.isCalm) return;
    const now = this.pet;
    now.next ??= t + NAP[0];
    if (t >= now.next && t >= now.joy) {
      const from = NAPS[now.nap];
      // Always by way of its rug, where all ways begin.
      now.nap = now.nap ? 0 : 1 + (now.walks % (NAPS.length - 1));
      now.walks += now.nap ? 0 : 1;
      const to = NAPS[now.nap];
      now.trip = trip([from.place, ...[...from.way].reverse(), ...to.way, to.place], { gait: ['cat', 'dog'].includes(design().pet) ? 'four' : 'two' });
      now.start = t + this.lag;
      now.there = now.start + now.trip.length;
      now.next = now.there + NAP[1 + ((now.walks + now.nap) % 3)];
      now.svg = null;
    }
    later.push(now.next, ...[now.there, now.joy].filter((time) => time > t));
  }

  /** A wet dog comes in from the street, shakes itself, gets warm next to the lamp and goes again. */
  letDogIn(now) {
    // Behind the conversation it would take two new drawings, and everything would stop for them.
    if (isCalm() || this.isStill || this.dog.length) return;
    const start = this.at(now) + this.lag + 0.5;
    const [door, mat, warm] = [[9.17, -0.3], [9.2, -1.5], [8.85, -6.1]];
    let from = start;
    const part = (key, seconds, places, draw) => { const begin = from; from += seconds; return { key: `dog-${key}-${start.toFixed(1)}`, from: begin, to: from, places, draw: (t) => draw(Math.max(0, t + this.lag - begin)) }; };
    const sits = (seconds) => part('sits', seconds, [warm], () => wetDog.sits(warm));
    const between = [[9.25, -3.6], [9, -5.3]];
    const [inside, there, back] = [trip([door, mat], { from: null, to: 'sits' }), trip([mat, ...between, warm], { from: 'sits', to: 'sits' }), trip([warm, ...[...between].reverse(), mat, door], { from: 'sits', to: null })];
    const walks = (key, way) => ({ ...part(key, way.length, way.points, (since) => wetDog.walks(way, since)), way });
    this.doors = [[start - 0.3, start + 0.9]];
    this.dog = [walks('in', inside), part('shakes', wetDog.shaking, [mat], () => wetDog.shakes(mat)), walks('goes', there), sits(16), walks('out', back)];
    this.doors.push([from - 1.1, from + 0.2]);
  }
  /** Where the dog is at a time on the clock of the scene, for a terminal: `{ x, y, step, side, shake }` or null, where `step` goes from 0 to 1 for each round of its feet, and `side` is -1 if it goes to the left. */
  dogAt(t) {
    const here = this.dog.find(({ from, to }) => t >= from && t < to);
    if (!here) return null;
    const { places: [place], way, from } = here;
    const [x, y] = way ? way.at(t - from) : place;
    const [ahead] = way ? spot(...way.at(t - from + 0.2)) : [0];
    const walked = way ? t - from - way.begins : -1;
    return { x, y, step: walked > 0 && walked < way.walks ? (walked / way.cycle) % 1 : null, side: ahead < spot(x, y)[0] ? -1 : 1, shake: here.key.startsWith('dog-shakes') ? Math.sin(t * 26) * 3 : 0 };
  }

  /** Whoever is there and is no guest: `{ key, draw, box }`. */
  visitors(now) {
    const t = this.at(now);
    const here = this.dog.find(({ from, to }) => from <= t + this.lag && t < to);
    if (!here) return [];
    const boxes = here.places.map((place) => spot(...place));
    const [xs, ys] = [0, 1].map((k) => boxes.map((point) => point[k]));
    here.svg ??= here.draw(t);
    return [{ key: here.key, draw: () => here.svg, box: [Math.min(...xs) - 50, Math.min(...ys) - 66, Math.max(...xs) + 50, Math.max(...ys) + 26] }];
  }

  /** Somebody has clicked on the pet or on the barista. @returns whether there is anything to see */
  greet(who, now) {
    const t = this.at(now);
    // In the drawing that stands still hooks/life.ts sees the press itself.
    if (who === 'pet' && this.isStill) return false;
    if (who === 'pet') {
      if (t < this.pet.there || t < this.pet.joy) return false;
      this.pet.joy = t + this.lag + JOY;
      return true;
    }
    if (t < this.hello.until || !this.round) return false;
    this.hello = { until: t + this.lag + WAVE, svg: hello() };
    // Someone who still finishes something else has no hand free.
    if (this.isCalm || t < this.round.start) return true;
    const { isBusy, start } = this.round;
    const before = { isBusy, isWaving: true, now: (t + this.lag - start) % roundLength(isBusy) };
    this.round = { isBusy, start: t + this.lag + restOf(before), before: { ...this.round, before: null }, from: t + this.lag, after: before, pose: baristaPose(isBusy, before), film: () => barista(isBusy, before) };
    return true;
  }

  /** In how many seconds the street door opens, if somebody has just set out, or null. */
  doorOpens(now) {
    const t = this.at(now);
    const soon = [...this.guests.flatMap((there) => there?.visit.passages ?? []).map(([from]) => from), ...this.doors.map(([from]) => from)].filter((from) => from > t && from < t + 3);
    return soon.length ? Math.max(0, Math.min(...soon) - t - 0.3) : null;
  }

  /** Does the barista greet the user right now? */
  greeting(now) {
    return this.at(now) < this.hello.until;
  }

  /** The pet: how it is drawn, and the places the drawing covers. It is awake while someone waits for the user. */
  petAt(now, isAwake) {
    const t = this.at(now);
    const { nap, trip: way, start, there, joy } = this.pet;
    const { place } = NAPS[nap];
    if (t < there) return { key: `trip-${start.toFixed(2)}`, places: way.points, draw: () => walkingPet(way, Math.max(0, t + this.lag - start)) };
    // Where nothing moves it does not change how it lies either.
    if (!this.isStill && isAwake !== this.pet.isAwake) [this.pet.isAwake, this.pet.turned] = [isAwake, this.pet.isAwake === null ? -Infinity : t];
    if (t < joy) return { key: `joy-${joy.toFixed(2)}`, places: [place], draw: () => happyPet(place, isAwake) };
    const { turned } = this.pet;
    if (turned > Math.max(there, joy)) return { key: `${isAwake}-${nap}-${turned.toFixed(2)}`, places: [place], draw: () => stirringPet(isAwake, place) };
    return { key: `${isAwake}-${nap}`, places: [place], draw: () => pet(isAwake, undefined, undefined, { place }) };
  }

  enter(i, agent, t) {
    const isWalking = !this.isCalm && !this.isNew && i > 0;
    const start = isWalking ? Math.max(t + this.lag, this.lastEntry + GAP) : t;
    if (isWalking) this.lastEntry = start;
    const visit = new Visit(SEATS[i], start, isWalking);
    this.guests[i] = { who: agent.id, look: agent.look ?? lookOf(i), state: stateOf(agent), since: t, visit, films: [], sign: '', isLeaving: false, isTold: !isWalking };
    // Over the drawing that stands still they walk another way, see hooks/ways.js.
    if (this.doWalkOver && !this.isNew && i > 0) this.guests[i].comes = true;
    if (i > 0 && isOver(agent.pose)) this.finish(i, agent.pose, t);
    else {
      visit.then(start, doing[stateOf(agent)](SEATS[i], i));
      this.draw(i, t);
    }
  }

  change(i, pose, t) {
    const there = this.guests[i];
    there.state = pose;
    there.since = t;
    if (i > 0 && (!pose || isOver(pose))) {
      this.finish(i, pose, t);
      return;
    }
    there.visit.then(t + this.lag, doing[pose](SEATS[i], i));
    this.draw(i, t);
  }

  /** Subagents go home when their work is over. */
  finish(i, pose, t) {
    const there = this.guests[i];
    const seat = SEATS[i];
    const last = { done: [cheer(seat)], failed: [{ ...sulk(seat), length: 3.6, loops: false }] }[pose] ?? [];
    if (!there.visit.plan.length) there.visit.then(t, [type(seat, i)]);
    if (this.isCalm) {
      // Nobody walks. After a moment the chair is empty.
      if (last.length) there.visit.then(t, last);
      const stays = last.length ? (this.isStill ? 4 : 5) : 0;
      const isOutside = there.comes && there.from === undefined;
      if (!this.doWalkOver || (isOutside && !last.length)) there.visit.end = there.comes ? t : t + stays;
      // Whoever has finished before they were at their table still comes in, sits there for a moment and goes.
      else if (isOutside || there.from !== undefined) Object.assign(there, { leaves: Infinity, stays });
      else there.leaves = t + stays;
    } else there.visit.finish(t + this.lag, last);
    there.isLeaving = true;
    this.draw(i, t);
  }

  draw(i, t) {
    const there = this.guests[i];
    const { visit, state } = there;
    const from = t + this.lag;
    // Made when someone asks for it. A terminal never does.
    there.films = null;
    there.stamp = ++this.stamps;
    there.film = () => (this.isCalm ? guest(visit, there.look, visit.still, true) : guest(visit, there.look, from));
    there.isTold = visit.settled <= from;
    const seated = Math.max(0, visit.seated - from);
    // On the way out the sign goes when the laptop is packed.
    const until = there.isLeaving && !this.isCalm ? Math.max(0, visit.packing - from) : Infinity;
    there.sign = !state || state === 'idle' || state === 'pause' ? '' : sign(SEATS[i], state, [seated, until], this.isBeside);
  }

  /** The café speaks another language now. Only the sign of those who wait for the user has words. */
  translate() {
    this.guests.forEach((there, i) => {
      if (there?.state === 'waiting' && !there.isLeaving) there.sign = sign(SEATS[i], 'waiting', [0, Infinity], this.isBeside);
    });
  }

  /** Is there a conversation in the middle of the window, so that the sign with words has no room? */
  leaveRoom(isBeside) {
    if (isBeside === this.isBeside) return;
    this.isBeside = isBeside;
    this.translate();
  }

  /** Can hooks/life.ts show who walks? Not in an app without shaders, and not where the window shows only a part of the café: there they would be too large. */
  letWalk(canWalk) {
    this.canWalk = canWalk;
  }

  /** Does hooks/life.ts paint whoever is there, also those who are not in the drawing? */
  paint(isPainted) {
    this.isPainted = isPainted && !isCalm();
  }

  /** Is whoever sits there in the drawing? Not a helper whom hooks/life.ts paints anyway, or it would take another drawing without them when they go. */
  isDrawn(seat) {
    const there = this.guests[seat];
    return Ways.isIn(there) && (!seat || !this.isPainted || isVisitor(there));
  }

  /** Does somebody in this seat need a new drawing, to be seen or to be gone? The first one always is in it. */
  isWaited(seat) {
    if (!seat) return false;
    return this.ways.isWaited(this.guests, seat) || (!this.isPainted && Ways.isIn(this.guests[seat]) && !this.ways.inDrawing[seat]);
  }
  get isAnyWaited() {
    return this.guests.some((_, seat) => this.isWaited(seat));
  }

  /** Does somebody who comes or goes walk over the drawing that stands still, see hooks/ways.js? */
  get doWalkOver() {
    return this.isStill && this.canWalk && !isCalm();
  }

  /** The one the user talks to looks different now. */
  meet(now) {
    if (!this.guests[0]) return;
    this.guests[0].look = lookOf(0);
    this.draw(0, this.at(now));
  }

  /** The barista has changed clothes, and begins a new round. */
  redress() {
    this.round = null;
  }

  serve(isBusy, t, later) {
    const round = this.round;
    if (this.isCalm) {
      if (round?.isBusy !== isBusy) this.round = { isBusy, start: t, from: t, pose: () => baristaPose(isBusy)(BEST[isBusy]), film: () => barista(isBusy, null, BEST[isBusy]) };
      return;
    }
    if (!round) {
      this.round = { isBusy, start: t, from: t, pose: baristaPose(isBusy), film: () => barista(isBusy) };
      return;
    }
    if (round.isBusy === isBusy) return;
    // First the hand goes down.
    if (this.hello.until > t) {
      later.push(this.hello.until);
      return;
    }
    // What the barista is doing now: maybe still the round before the last change.
    const current = t < round.start && round.before ? round.before : round;
    const length = roundLength(current.isBusy);
    const before = { isBusy: current.isBusy, now: (t + this.lag - current.start) % length };
    this.round = { isBusy, start: t + this.lag + restOf(before), before: current, from: t + this.lag, after: before, pose: baristaPose(isBusy, before), film: () => barista(isBusy, before) };
  }

  /** When the street door opens for whoever comes or goes, from the time `t` on. */
  passages(t) {
    return [...this.guests.flatMap((there) => there?.visit.passages ?? []), ...this.doors].filter(([, to]) => to + 1 > t).sort(([a], [b]) => a - b);
  }

  /** The street door. */
  door(light, look, now) {
    const t = (now - this.begin) / 1000;
    const passages = this.passages(t);
    const key = `${light} ${passages.map(([from]) => from.toFixed(2))}`;
    if (this.streets[light]?.key !== key || this.streets[light].look !== look) this.streets[light] = { key, look, svg: door(light, look, passages, t + this.lag) };
    return this.streets[light].svg;
  }

  get barista() {
    return (this.round.films ??= this.round.film());
  }

  /**
   * The barista and the guests for hooks/whole.js: `cast(props)` gives the markup of one, and a `stamp` changes with it.
   * All of them are there always in the same way: what they do and their signs are what hooks/life.ts paints. It paints the
   * helpers in any case, so they are not in the drawing, see `isDrawn`.
   */
  get casts() {
    return {
      bar: { key: 'barista', stamp: design().outfit, cast: baristaStill },
      people: BACK_TO_FRONT.flatMap((i) => {
        const there = this.guests[i];
        return this.isDrawn(i) ? [{ key: `guest-${i}`, stamp: `${there.who} ${i ? '' : hostKey()}`, canWait: i > 0, cast: (props) => guestStill(SEATS[i], there.look, props) }] : [];
      }),
    };
  }

  /** The guests, back to front. `isSeated` is false for someone on the way. */
  get people() {
    return BACK_TO_FRONT.flatMap((i) => (this.guests[i] ? (this.guests[i].films ??= this.guests[i].film()) : []).map((svg, k) => ({ key: `guest-${i}-${k}`, svg, seat: i, isSeated: this.guests[i].isTold && !this.guests[i].isLeaving })));
  }

  /** In the one drawing that stands still whoever has finished sits there as they did at work. Only their sign changes. */
  isDone(there) {
    return this.isStill && isOver(there.state);
  }

  /** The seats of those who have arrived and are not on their way out. */
  get seated() {
    return new Set(this.guests.flatMap((there, i) => (Ways.isIn(there) && there.isTold && (!there.isLeaving || this.isDone(there)) ? [i] : [])));
  }

  /** Until when the drawing must stay as it is, in milliseconds. */
  heldTo(now) {
    return now + (this.ways.heldTo - this.at(now)) * 1000;
  }

  /** What the drawing (hooks/whole.js) does at the moment: it is new, or comes to rest for the next one. */
  shown(now, whole) {
    if (whole.isResting) this.ways.rests(this.guests, this.at(now));
    if (whole.drawnAt !== now / 1000 || whole.drawnAt === this.drawnAt) return;
    this.drawnAt = whole.drawnAt;
    // Then it is time to see who has a free seat, or who comes next.
    whole.due = whole.drawnAt + 0.1;
    const opens = this.ways.drawn(this.guests, this.at(now), (seat) => this.isDrawn(seat));
    if (opens !== null) this.doors.push([opens, opens + 1.6]);
  }

  get signs() {
    return this.guests.flatMap((there, i) => (there?.sign ? [{ key: `sign-${i}`, svg: there.sign, seat: i, isWide: there.state === 'waiting' }] : []));
  }
}

/** The second of a round of the barista, making coffee or not, that shows best what they do. */
const BEST = { true: 9, false: 2 };
const isOver = (pose) => pose === 'done' || pose === 'failed';
