// How much of the usage limit is left, as beans in a jar, and the break when there are none.
// All numbers are those that Claude Code reports. Where it reports none there is no jar.

import { spoken } from './language.js';

/** The windows that a subscription has. A gateway's own estimate is not one of them. */
const WINDOWS = new Set(['five_hour', 'seven_day']);
/** From here on a refusal means that the window is used up, in percent. */
const FULL = 99;
/** What is left when the barista says something about it, in percent. */
const LOW = [20, 5];
/** Milliseconds in which a refusal and the numbers that explain it belong together. */
const TOGETHER = 60 * 1000;
/** A break can end while nobody is there. The unfinished work is offered for so long after it. */
const REMEMBERED = 24 * 60 * 60 * 1000;

export class Beans {
  /** What was reported last: `{ kind, used, until }`, with `until` in milliseconds or null. */
  windows = [];
  refusedAt = -Infinity;
  /** The break: since when, until when, and whether it stopped the main conversation's work. @type {{ at: number, until: number, isUnfinished: boolean } | null} */
  break = null;
  /** The limit has renewed, and there is work to go on with. */
  isBack = false;
  /** What the barista has warned of, as `kind until level`. */
  told = new Set();

  read(limits = []) {
    this.windows = limits.filter(({ kind, percentUsed }) => WINDOWS.has(kind) && Number.isFinite(percentUsed))
      .map(({ kind, percentUsed, resetsAt }) => ({ kind, used: percentUsed, until: Date.parse(resetsAt) || null }));
  }

  /** The window with the least left. One that has renewed since it was reported is full again. */
  fullest(now) {
    const open = this.windows.map((window) => (window.until && window.until <= now ? { ...window, used: 0, until: null } : window));
    return open.sort((a, b) => b.used - a.used || (b.until ?? 0) - (a.until ?? 0))[0] ?? null;
  }

  /** How many percent are left, or null if nothing was reported. */
  left(now) {
    if (this.break) return 0;
    const window = this.fullest(now);
    return window && Math.max(0, Math.min(100, Math.round(100 - window.used)));
  }

  /** Claude was refused because of a limit. */
  refused(now, isMain) {
    this.refusedAt = now;
    this.wasMain = isMain;
  }

  /**
   * Is it time for a break? Only if Claude was refused, and a window that is used up says why and until when.
   * Some refusals pass after a minute, and some limits are not reported at all: then everything stays open.
   * @returns whether the break begins
   */
  runsOut(now) {
    if (now - this.refusedAt > TOGETHER) return false;
    const window = this.fullest(now);
    if (!window?.until || window.used < FULL) return false;
    const isNew = !this.break;
    this.break = { at: this.break?.at ?? now, until: window.until, isUnfinished: Boolean(this.break?.isUnfinished || this.wasMain) };
    this.isBack = false;
    return isNew;
  }

  /** @returns whether the break is over by now */
  isOver(now) {
    return Boolean(this.break) && now >= this.break.until;
  }

  /** The break ends: its time has come, or Claude has answered before that. */
  end(hasAnswered = false) {
    this.isBack = Boolean(this.break?.isUnfinished) && !hasAnswered;
    this.break = null;
    this.refusedAt = -Infinity;
  }

  /** A break that began before this session did, or before the app was closed. */
  recall(kept, session, now) {
    if (!kept?.until || !(kept.until > now - REMEMBERED)) return;
    const isUnfinished = Boolean(kept.isUnfinished) && kept.session === session;
    if (kept.until > now) this.break = { at: kept.at, until: kept.until, isUnfinished };
    else this.isBack = isUnfinished;
  }

  /** How many percent are left, if the barista should say so now: each level once in a window. */
  warning(now) {
    const window = this.fullest(now);
    if (!window || this.break) return null;
    const left = this.left(now);
    const levels = LOW.filter((level) => left <= level && !this.told.has(`${window.kind} ${window.until} ${level}`));
    if (!levels.length || left <= 0) return null;
    for (const level of levels) this.told.add(`${window.kind} ${window.until} ${level}`);
    return left;
  }
}

/** A time as the user's language writes it, with the day if it is not within the next hours. */
export function timeOf(until, now) {
  const isSoon = until - now < 20 * 60 * 60 * 1000;
  const parts = { hour: '2-digit', minute: '2-digit', ...(isSoon ? {} : { weekday: 'short' }) };
  try {
    return new Intl.DateTimeFormat(spoken(), parts).format(until);
  } catch {
    return new Intl.DateTimeFormat('en', parts).format(until);
  }
}
