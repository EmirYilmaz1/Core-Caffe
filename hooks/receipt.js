// The receipt of the day: which jobs were finished, for a look back in the evening, and what the last one took.

import { direction, fit, isRightToLeft, spoken, t } from './language.js';
import { shorten } from './talk.js';
import { short } from './bill.js';

const HOUR = 60 * 60 * 1000;
/** Whoever works past midnight still gets the receipt of the day before. */
const DAY_BEGINS = 4;
const EVENING = 18;
const MOST_JOBS = 200;
const MOST_LINES = 12;

/** @typedef {{ time: number, name: string }} Job */
/** @typedef {{ date: string, jobs: Job[], isSeen: boolean }} Day */

const dateOf = (now) => {
  const day = new Date(now - DAY_BEGINS * HOUR);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].join('-');
};

/** What was kept, if it is from today. @returns {Day} */
export const today = (kept, now) => (kept?.date === dateOf(now) ? kept : { date: dateOf(now), jobs: [], isSeen: false });

/** The day with one more finished job. @returns {Day} */
export const finished = (day, name, now) => ({ ...day, jobs: [...day.jobs, { time: now, name: shorten(name, 80) }].slice(-MOST_JOBS), isSeen: false });

export function isEvening(now) {
  const hour = new Date(now).getHours();
  return hour >= EVENING || hour < DAY_BEGINS;
}

/** A date as the language of the café writes it. */
function written(date) {
  try {
    return new Intl.DateTimeFormat(spoken(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return date.toDateString();
  }
}

/**
 * What the receipt says: the lines of the jobs, and what is above and below them.
 * @param bill what the last job took, `{ fresh, helpers, again }`, if that is known
 * @param isLate is it time for a good evening?
 */
export function wordsOf({ date, jobs }, bill = null, isLate = true) {
  const [year, month, day] = date.split('-').map(Number);
  const clock = (time) => [new Date(time).getHours(), new Date(time).getMinutes()].map((n) => `${n}`.padStart(2, '0')).join(':');
  const shown = jobs.slice(-MOST_LINES);
  return {
    title: 'core caffe',
    date: written(new Date(year, month - 1, day)),
    earlier: jobs.length > shown.length ? t('Earlier jobs: {n}', { n: jobs.length - shown.length }) : '',
    lines: shown.map(({ time, name }) => [clock(time), name]),
    total: t('Jobs: {n}', { n: jobs.length }),
    // What is read again from the cache costs far less, so it is not in the sum.
    bill: bill ? [[t('This job'), short(bill.fresh)], ...(bill.helpers ? [[t('Of that, helpers'), short(bill.helpers)]] : []), ...(bill.again ? [[t('Read again, not in the sum'), short(bill.again)]] : [])] : [],
    thanks: jobs.length >= 10 ? t('A busy day. Well done!') : isLate ? t('Enjoy, and have a good evening!') : '',
  };
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The receipt as it comes out of the printer. */
export function receipt(day, cost = null, isLate = true) {
  const { title, date, earlier, lines, total, bill, thanks } = wordsOf(day, cost, isLate);
  const [WIDE, LINE, SIDE] = [300, 21, 22];
  const out = [];
  let y = 40;
  // `x` is from where the lines begin: the right in a language that is written from there.
  const isMirrored = isRightToLeft();
  const text = (words, x, { size = 12.5, anchor = 'start', more = '' } = {}) => {
    const way = direction(words);
    // For words from right to left, 'start' is on the right.
    const side = anchor === 'middle' || isMirrored === Boolean(way) ? anchor : anchor === 'start' ? 'end' : 'start';
    out.push(`<text x="${isMirrored ? WIDE - x : x}" y="${y}" font-size="${size}" text-anchor="${side}"${way} ${more}>${escape(words)}</text>`);
  };
  const rule = () => { out.push(`<path d="M${SIDE} ${y - 4}H${WIDE - SIDE}" stroke="#b7a48d" stroke-dasharray="4 3.4"/>`); y += 18; };
  text(title, WIDE / 2, { size: 23, anchor: 'middle', more: 'font-weight="700" fill="#a5502f"' });
  y += 21;
  text(date, WIDE / 2, { size: 11.5, anchor: 'middle', more: 'fill="#8a7461"' });
  y += 19;
  rule();
  if (earlier) { text(earlier, SIDE, { more: 'fill="#8a7461"' }); y += LINE; }
  for (const [time, name] of lines) {
    text(time, SIDE, { more: 'fill="#8a7461"' });
    text(fit(name, 13.8, WIDE - 2 * SIDE - 48), SIDE + 48);
    y += LINE;
  }
  rule();
  text(t('Total').toLocaleUpperCase(spoken()), SIDE, { size: 14, more: 'font-weight="700"' });
  text(total, WIDE - SIDE, { size: 14, anchor: 'end', more: 'font-weight="700"' });
  y += LINE;
  if (bill.length) {
    rule();
    text(t('Tokens').toLocaleUpperCase(spoken()), SIDE, { size: 11.5, more: 'fill="#8a7461"' });
    y += LINE;
    for (const [i, [name, number]] of bill.entries()) {
      const more = i ? 'fill="#8a7461"' : 'font-weight="700"';
      text(fit(name, 13.8, WIDE - 2 * SIDE - 70), SIDE, { more });
      text(number, WIDE - SIDE, { anchor: 'end', more });
      y += LINE;
    }
  }
  y += thanks ? 9 : -9;
  if (thanks) text(thanks, WIDE / 2, { size: 11.5, anchor: 'middle', more: 'fill="#8a7461"' });
  y += 20;
  const high = y + 14;
  const teeth = Array.from({ length: WIDE / 10 }, () => 'l-5 6l-5-6').join('');
  const paper = `M0 8H${WIDE}V${y}${teeth}Z`;
  const seconds = (0.5 + lines.length * 0.09).toFixed(2);
  const print = `<animateTransform attributeName="transform" type="translate" values="0 ${-high};0 0" dur="${seconds}s" calcMode="spline" keyTimes="0;1" keySplines=".3 .1 .4 1" fill="freeze"/>`;
  const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${high}" width="${WIDE}" height="${high}"><defs><clipPath id="slot"><rect y="8" width="${WIDE}" height="${high}"/></clipPath></defs>`
    + `<g clip-path="url(#slot)"><g>${print}<path d="${paper}" fill="#fdf7ea" stroke="#d9c9b0" stroke-width="1"/><g font-family="Consolas, Menlo, 'Courier New', monospace" fill="#3b2a20">${out.join('')}</g></g></g>`
    + `<rect x="0" y="3" width="${WIDE}" height="7" rx="3.5" fill="#4a3226"/></svg>`;
  return { source, width: WIDE, height: high, alt: [title, date, ...lines.map((line) => line.join(' ')), `${t('Total')} ${total}`, ...bill.map((line) => line.join(' ')), thanks].filter(Boolean).join('\n') };
}
