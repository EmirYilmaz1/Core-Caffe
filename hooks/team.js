// The helpers that work at the same time, and the other AIs that Claude has called: who does
// what, since when, and whether somebody needs the user. How they look is in hooks/rows.js.

/** Milliseconds after which the same step is worth a word. */
const LONG_STEP = 5 * 60 * 1000;
/** More than so many are not all shown. */
export const MOST = 6;
/** For how many of those who have finished before to remember the face. */
const REMEMBERED = 200;

const lastPart = (path) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? '';
/** What a call is about, in a few words out of its arguments: a file without its folder, a command, or what somebody looks for. Never what is in it. */
export function targetOf(e) {
  const text = [e.file_path, e.notebook_path].filter((v) => typeof v === 'string').map(lastPart)[0]
    ?? [e.command, e.pattern, e.query, e.url, e.path].find((v) => typeof v === 'string') ?? '';
  const line = text.trim().split('\n')[0].replace(/\s+/g, ' ');
  return line.length > 40 ? `${line.slice(0, 39)}…` : line;
}

export class Team {
  /** In the order in which they came: `{ id, name, seat, who, since, state, step, asks, ended, more }`. `who` is another AI. */
  members = [];
  /** Everybody of this session who can still report, by id. */
  known = new Map();
  /** Is there one line for all of them, and are more than MOST shown? */
  isHidden = false;
  showsAll = false;
  /** Whose helper is whose. */
  parents = new Map();

  /** The user has given a new job. Whoever still works on the last one stays. */
  begin() {
    this.members = this.members.filter(({ state }) => state === 'works' || state === 'asks');
    this.showsAll = false;
  }

  joined(id, { name, seat = 1, who = null, parent = null }, now) {
    const above = parent && this.members.find((one) => one.id === (this.parents.get(parent) ?? parent));
    if (above) {
      this.parents.set(id, above.id);
      above.more += 1;
      return;
    }
    const there = this.members.find((one) => one.id === id);
    if (there) Object.assign(there, { state: 'works', since: now, ended: null });
    else this.members.push({ id, name, seat, who, since: now, state: 'works', step: null, asks: '', ended: null, more: 0 });
    this.known.set(id, { name, seat, who });
    if (this.known.size > REMEMBERED) this.known.delete(this.known.keys().next().value);
  }

  member(id) {
    return id ? this.members.find((one) => one.id === id) : undefined;
  }

  /** A new step. Between two steps the last one stays, so that the line is quiet. */
  steps(id, tool, target, now) {
    const one = this.member(id);
    if (one) Object.assign(one, { state: 'works', step: { tool, target, since: now }, asks: '' });
  }

  asksFor(id, tool, target) {
    const one = this.member(this.parents.get(id) ?? id);
    if (one) Object.assign(one, { state: 'asks', asks: target || tool });
  }

  goesOn(id) {
    const one = this.member(this.parents.get(id) ?? id);
    if (one?.state === 'asks') Object.assign(one, { state: 'works', asks: '' });
  }

  ended(id, isGood, now) {
    const above = this.member(this.parents.get(id));
    if (above) above.more = Math.max(0, above.more - 1);
    this.parents.delete(id);
    const one = this.member(id);
    if (one) Object.assign(one, { state: isGood ? 'done' : 'failed', ended: now, asks: '' });
  }

  get working() {
    return this.members.filter(({ state }) => state === 'works' || state === 'asks');
  }

  get asking() {
    return this.members.filter(({ state }) => state === 'asks');
  }

  /** Those to show, and how many more there are. Their order never changes. */
  get shown() {
    const { members } = this;
    if (members.length <= MOST || this.showsAll) return { some: members, others: 0 };
    const first = [...this.asking, ...this.working.filter(({ state }) => state !== 'asks'), ...members].filter((one, i, all) => all.indexOf(one) === i).slice(0, MOST - 1);
    return { some: members.filter((one) => first.includes(one)), others: members.length - first.length };
  }
}

/** How long somebody has been there, in steps in which the drawing changes: ten seconds, then minutes. */
export const timeOn = ({ since, ended }, now) => {
  const seconds = Math.max(0, ((ended ?? now) - since) / 1000);
  return (seconds < 60 ? Math.floor(seconds / 10) * 10 : Math.floor(seconds / 60) * 60) * 1000;
};
/** Milliseconds until one of these times changes, or null if nobody works. */
export function untilChange(working, now) {
  const waits = working.map(({ since }) => { const passed = now - since; const step = passed < 60000 ? 10000 : 60000; return step - (((passed % step) + step) % step); });
  return waits.length ? Math.max(200, Math.min(...waits) + 30) : null;
}
/** Has the step not changed for long? @returns since how many milliseconds, or 0 */
export const stuckFor = ({ step, state }, now) => (state === 'works' && step && now - step.since >= LONG_STEP ? now - step.since : 0);
