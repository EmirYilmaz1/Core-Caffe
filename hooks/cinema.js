// What the café does while nobody types: the lights go down. It is about when, and about which
// part of the café shows. No drawing here.

/** Seconds without the user until the lights go down, while somebody works and while nobody does, and that they take. */
const QUIET = { work: 90, rest: 300 }, DIMS = 5;

/** The parts of the café one can look at: left, top and width in the picture. The height is that of the window. */
export const VIEWS = {
  whole: { name: 'Whole café' },
  bar: { name: 'At the bar', frame: [120, 130, 500] },
  window: { name: 'At the window', frame: [330, 110, 520] },
  afar: { name: 'From afar', frame: [-185, -190, 1330] },
};
export const frameNamed = (name) => VIEWS[name]?.frame;
/** Views where furniture lies behind the list of sessions, and where not everybody is in the picture. */
export const isClose = (name) => !['whole', 'afar'].includes(name);

export class Cinema {
  constructor() {
    this.reset();
  }

  reset() {
    /** 'awake', 'down' with the lights, or 'finished' and bright until the user comes back. */
    this.phase = 'awake';
    this.since = -Infinity;
    this.quietSince = null;
    this.isWorking = false;
    this.isTouched = false;
    this.hasCup = false;
    this.hasEnded = null;
  }

  get isDark() {
    return this.phase === 'down';
  }

  /** The user has done something. @returns whether that changes the picture */
  touch() {
    this.isTouched = true;
    return this.phase !== 'awake';
  }

  /** An answer of the main conversation. Whoever begins to read it keeps the light. `isGood` puts a cup on the bar. */
  ended(isGood) {
    this.hasEnded = { isGood };
  }

  /**
   * @param t the time in seconds
   * @param {{ isWorking: boolean, isHeld: boolean }} now `isHeld` keeps the lights on
   * @returns when to look again, in seconds, or null
   */
  update(t, { isWorking, isHeld }) {
    // Whoever has just come to work has light at first.
    if (this.quietSince === null || (isWorking && !this.isWorking)) this.quietSince = t;
    this.isWorking = isWorking;
    if (this.isTouched || isHeld) Object.assign(this, { isTouched: false, quietSince: t, phase: 'awake', hasCup: false, hasEnded: null });
    if (this.hasEnded) {
      this.quietSince = t;
      if (this.isDark) Object.assign(this, { phase: 'finished', hasCup: this.hasEnded.isGood });
      this.hasEnded = null;
    }
    if (this.phase !== 'awake' || isHeld) return null;
    const due = this.quietSince + (isWorking ? QUIET.work : QUIET.rest);
    if (t < due) return due;
    Object.assign(this, { phase: 'down', since: t });
    return null;
  }

  /** Are the lights on their way down? */
  isDimming(t) {
    return this.isDark && t < this.since + DIMS;
  }
}
