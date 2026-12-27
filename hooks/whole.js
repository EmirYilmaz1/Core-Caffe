// The café behind the conversation as one single drawing that stands still. The app puts it on
// the screen once, and hooks/life.ts lets it live on the graphics card. So nothing in it has to
// be drawn again while something moves, and all of its length is there for details.

import { unmoved } from './design.js';
import { size } from './ink.js';
import { Props, UNIT } from './lean.js';

/** What the app takes, and some room for what it adds. */
export const LONGEST = 131072 - 1200;
/** With this much to spare, more details of the room come back: they should not come and go with every guest. */
const SPARE = 4000;
/**
 * The app stops what moves for a moment when it gets a new drawing. So each stays for so many
 * seconds at least, and waits a little for what else changes with it. Then what moves comes to
 * rest, where the drawings have it, and nobody sees the moment.
 */
export const STAYS = 5, GATHERS = 0.8, RESTS = 0.9;
/** Markup without what nobody sees. */
export function squeezed(markup) {
  return markup
    .replace(/\d*\.\d{4,}/g, (number) => `${+Number(number).toFixed(3)}`)
    .replace(/(["\s;,(a-zA-Z-])0\.(\d)/g, '$1.$2')
    .replace(/(\.\d*?[1-9])0+(?=[^\d])/g, '$1')
    .replace(/(\d)\.0+(?=[^\d])/g, '$1')
    .replace(/"#([\da-f])\1([\da-f])\2([\da-f])\3"/g, '"#$1$2$3"')
    .replace(/<g(?! id)[^>]*><\/g>/g, '')
    .replace(/<g>((?:<(?!g)[^>]*>)*)<\/g>/g, '$1')
    // Shapes that differ in nothing are one.
    .replace(/(?:<path d="M[^"]*"\/>){2,}/g, (all) => `<path d="${[...all.matchAll(/d="([^"]*)"/g)].map(([, d]) => d).join('')}"/>`);
}

/** What a drawing defines, as far as it can stand anywhere: it uses nothing else that is defined. */
const definitions = (markup) => [...markup.matchAll(/<(linearGradient|radialGradient|clipPath|filter)\b[^>]*? id="([^"]+)"([^]*?<\/\1>)/g)]
  .filter(([all, , id]) => !id.startsWith('_') && !/url\(#|href=/.test(all)).map(([all, tag, id, rest]) => ({ id, all, what: tag + rest }));

/** The inside of a drawing with names of its own, but for those in `same`, which are defined for all: `drop` is what it says about them. */
function inside(svg, name, same) {
  const [, head, body] = /^\s*<svg([^>]*)>([^]*)<\/svg>\s*$/.exec(svg);
  const scale = 1030 / Number(/viewBox="0 0 ([\d.]+)/.exec(head)?.[1] ?? 1030);
  const own = [...same.values()].reduce((all, { drop }) => all.replace(drop, ''), body).replace(/<defs><\/defs>/g, '')
    .replace(/(\bid="|url\(#|href="#)(?!_)([^")]+)/g, (_, before, id) => before + (same.get(id)?.id ?? name + id));
  return Math.abs(scale - 1) < 1e-6 ? own : `<g transform="scale(${+scale.toFixed(5)})">${own}</g>`;
}

/** What shows by day or at night. */
const SHOWN = '@media (prefers-color-scheme:dark){.v{display:none}}@media (prefers-color-scheme:light){.w{display:none}}';

export class Whole {
  constructor() {
    this.reset();
  }

  reset() {
    /** The drawings that are in it, by their text. @type {Map<string, { short: string, long: number, defines: object[] }>} */
    this.parts = new Map();
    /** Which version of the room was in the last one, from the finest on. */
    this.level = 0;
    /** The last drawing, by what is in it. */
    this.last = { key: '', svg: '', long: 0 };
    /** When it was drawn, when something else began to be different, and when to draw that, in seconds. */
    this.drawnAt = -Infinity;
    this.noticed = null;
    this.due = null;
    /** Since when what moves comes to rest for the next one, and what the user should see at once in this one. */
    this.restsAt = null;
    this.urgent = this.says = '';
    /** Since when the window has had this frame, and the one of the drawing. */
    this.framed = { frame: '', since: -Infinity };
    this.frame = [];
    /** What hooks/life.ts has to know of the drawing: who is in it with their signs, see `signsOf`, and what is around the house. */
    this.signs = [];
    this.around = 0;
  }

  /** Does everything stand still, because another drawing is about to come? */
  get isResting() {
    return this.restsAt !== null;
  }

  part(svg) {
    if (!this.parts.has(svg)) {
      const short = squeezed(unmoved(svg));
      this.parts.set(svg, { short, long: size(short), defines: definitions(short) });
    }
    return this.parts.get(svg);
  }

  /**
   * @param layers from back to front `{ key, svg, light }`, where `light` is 'day' or 'night' if it is only for that
   *   mode of the app, or `{ key, levels }` with the same drawing from fine to rough, or `{ key, stamp, cast }`
   *   for somebody: `cast(props)` gives their markup, and `stamp` changes with it. What `canWait` comes with the next drawing, and is no reason for one
   * @param frame the part of the picture that the window shows
   */
  draw(layers, frame) {
    const all = this.keyOf(layers, frame);
    if (this.last.key === all) return this.last;
    const used = new Set(layers.flatMap(({ svg, levels = [svg] }) => levels).filter(Boolean));
    for (const svg of this.parts.keys()) if (!used.has(svg)) this.parts.delete(svg);

    const props = new Props();
    const people = new Map(layers.filter(({ cast }) => cast).map((layer) => [layer, `<g transform="scale(${1 / UNIT})">${unmoved(layer.cast(props))}</g>`]));
    const looks = unmoved(props.defs);
    const style = layers.some(({ light }) => light) ? SHOWN : '';
    const at = (level) => {
      const drawn = layers.map((layer) => (layer.cast ? null : this.part(layer.svg ?? layer.levels[Math.min(level, layer.levels.length - 1)])));
      // What several drawings define in the same way stands once, before all of them.
      const [seen, shared] = [new Set(), new Map()];
      for (const { id, all: whole, what } of drawn.flatMap((part) => part?.defines ?? [])) {
        if (seen.has(what) && !shared.has(what)) shared.set(what, { id: `y${shared.size.toString(36)}`, all: whole.replace(` id="${id}"`, ` id="y${shared.size.toString(36)}"`) });
        seen.add(what);
      }
      const body = layers.map((layer, i) => {
        if (layer.cast) return people.get(layer);
        const same = new Map(drawn[i].defines.flatMap(({ id, all: whole, what }) => (shared.has(what) ? [[id, { id: shared.get(what).id, drop: whole }]] : [])));
        const markup = inside(drawn[i].short, `x${i.toString(36)}_`, same);
        return layer.light ? `<g class="${layer.light === 'day' ? 'v' : 'w'}">${markup}</g>` : markup;
      }).join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame.join(' ')}" width="${frame[2] * 2}" height="${frame[3] * 2}">${style && `<style>${style}</style>`}<defs>${[...shared.values()].map((one) => one.all).join('')}${looks}</defs>${body}</svg>`;
      return { key: all, svg, long: size(svg), level };
    };
    const levels = Math.max(1, ...layers.map((layer) => layer.levels?.length ?? 1));
    let best = at(Math.min(this.level, levels - 1));
    while (best.long > LONGEST && best.level < levels - 1) best = at(best.level + 1);
    while (best.level > 0 && best.level <= this.level) {
      const finer = at(best.level - 1);
      if (finer.long > LONGEST - SPARE) break;
      best = finer;
    }
    this.level = best.level;
    this.last = best;
    return best;
  }

  /**
   * The drawing to show at the time `t`, in seconds: the last one, or a new one if it is time for it. `due` is when to ask again.
   * @param now `signs` and `around` as they are at the moment. Afterwards `this` has those that fit the drawing.
   *   While the lights are on their way down, `isDimming`, nothing new comes, or the rest of the dark would be there at once.
   *   Somebody walks over it until `heldTo`, and until then only what the user has asked for comes. A window of another size waits, too:
   *   the app opens and closes what is beside the conversation by itself
   *   While they are low, `isLow`, it asks again at once: then hooks/register.js turns them up for it.
   *   `isWaited` if somebody has come or gone who needs a new drawing for it
   * @param urgent what the user has asked for, as words: it does not wait for its turn. Without words it is not urgent
   * @param says what the barista says: that does not wait for its turn either, but for whoever walks
   */
  show(layers, frame, t, { signs, around = 0, isDimming = false, isLow = false, heldTo = -Infinity, isWaited = false }, urgent = '', says = '') {
    const isSame = !isWaited && this.last.key === this.keyOf(layers, frame);
    this.noticed = isSame ? null : Math.min(this.noticed ?? t, t);
    if (this.framed.frame !== `${frame}`) this.framed = { frame: `${frame}`, since: t };
    if (!this.last.svg || t < this.drawnAt) return this.renew(layers, frame, t, { signs, around, urgent, says });
    // While the user drags the edge of the window each moment has another frame. The last one counts.
    const isMoving = `${this.frame}` !== `${frame}`;
    const isAsked = urgent && urgent !== this.urgent;
    const isKept = isDimming || isLow || (t < heldTo && !isAsked);
    const from = isMoving ? this.framed.since : isAsked ? this.noticed : says !== this.says ? this.noticed : Math.max(this.drawnAt + STAYS, this.noticed + GATHERS);
    if (isSame || t < from || isKept) this.restsAt = null;
    else this.restsAt ??= t;
    this.due = isSame ? null : this.isResting ? Math.max(this.restsAt + RESTS, isMoving ? from + GATHERS : 0) : isLow ? t + 0.05 : isKept ? Math.max(from, isDimming ? t + 1 : heldTo) : from;
    if (this.isResting && t >= this.due) return this.renew(layers, frame, t, { signs, around, urgent, says });
    // Whoever needs a new drawing to be there has no sign yet, and whoever is still in it keeps the last one.
    this.signs = isSame ? signs : signs.map((now, i) => (now.isWaited ? this.signs[i] ?? { who: null, sign: 0 } : now));
    if (isSame) Object.assign(this, { around, urgent, says });
    return this.last;
  }

  /** When to ask again, in seconds: for a new drawing. */
  get wakes() {
    return this.due ?? Infinity;
  }

  renew(layers, frame, t, now) {
    Object.assign(this, now, { frame, drawnAt: t, noticed: null, due: null, restsAt: null });
    // It can have the same key and somebody else in it.
    this.last = { ...this.last, key: '' };
    return this.draw(layers, frame);
  }

  keyOf(layers, frame) {
    return `${frame} ${layers.filter(({ canWait }) => !canWait).map(({ key, svg, levels, stamp }) => `${key} ${stamp ?? this.numberOf(svg ?? levels[0])}`).join('|')}`;
  }

  /** Two drawings are the same if their text is. */
  numberOf(svg) {
    this.numbers ??= new Map();
    if (!this.numbers.has(svg)) {
      if (this.numbers.size > 300) this.numbers.clear();
      this.numbers.set(svg, (this.count = (this.count ?? 0) + 1));
    }
    return this.numbers.get(svg);
  }
}
