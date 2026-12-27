// What the café adds to Claude's own conversation: paper under the rows that have none, the
// waiting line, faces, and the one row above the prompt. What the app says stays as it is.

import { colours, design, settled } from './design.js';
import { fit, spoken, t, widthOf } from './language.js';
import { move } from './scenery.js';
import { doing } from './chat.js';
import { stuckFor, timeOn } from './team.js';

/** The colours of the conversation. Each text on its paper has a contrast of 9 to 1 or more. */
const PAPER = {
  day: { 'bg-assistant-message': '#fffaf1', 'text-assistant-message': '#2b241d', 'text-secondary': '#6b6156', 'text-muted': '#6b6156' },
  night: { 'bg-assistant-message': '#2b2521', 'text-assistant-message': '#f2ebe1', 'text-secondary': '#b8ad9e', 'text-muted': '#b8ad9e' },
};
export const palette = () => ({ v: 1, label: 'Core Caffe', inputs: { light: PAPER.day, dark: PAPER.night } });

/** Our own small signs are smaller than what one has to read. */
const SMALL = 'footnote';
const NAPKIN_INK = '#4a3424';
/** What the café says itself lies on it without paper, like the words of the app beside it and in their colours, which follow the light and the dark mode. */
const INK = 'text', RED = 'error';
const napkinPaper = () => ({ light: '#fbf1dd', dark: '#ecdfc6' })[design().mode] ?? '#f5ead3';

// ---------- paper ----------

/**
 * Paper around a row of the app. A box there may have no size, no place and no overflow, or the app
 * leaves out all that the café adds. This colour is one that the app itself has for both modes.
 */
const APP_PAPER = 'userMessageBackground';
export const ground = ({ Box }, row) => Box({ flexDirection: 'column', alignItems: 'flex-start', children: [Box({ borderStyle: 'round', borderColor: APP_PAPER, backgroundColor: APP_PAPER, paddingX: 1, paddingY: 0, children: [row] })] });

/**
 * Our own small signs and buttons: one colour with round corners, which only a box with a border has.
 * The colour is that of the box, and never a drawing below the words: the app would lay it over them.
 */
const pill = ({ Box }, fill, children, more = {}) => Box({ borderStyle: 'round', borderColor: fill, backgroundColor: fill, paddingX: 1, paddingY: 0, columnGap: 1, alignItems: 'center', ...more, children });
/** What the café says itself, as wide as its words. */
const label = ({ Box }, children, more = {}) => Box({ columnGap: 1, alignItems: 'center', alignSelf: 'flex-start', ...more, children });

// ---------- the cup ----------

const BODY = '<path d="M3 9h10v3.500a4.500 4.500 0 0 1-4.500 4.500h-1A4.500 4.500 0 0 1 3 12.500zM13 10.500h1.500a2 2 0 0 1 0 4H13"/>';
const CUPS = {
  /** Claude works. */
  steams: () => `${BODY}<g>${move('translate', [[0, '0 .6'], [1.6, '0 -.8'], [3.2, '0 .6']])}<path d="M6 6.500c-1-1.200 1-2 0-3.500M10 6.500c-1-1.200 1-2 0-3.500"/></g>`,
  /** The answer is there. */
  ready: () => `${BODY}<path d="M8 7C5 4.800 5.200 2.300 6.700 2.200 7.500 2.100 8 3 8 3s.5-.9 1.300-.8C10.800 2.300 11 4.800 8 7Z" fill="#e2654f" stroke="none"/>`,
  /** Nothing in it: the limit, or a job that broke off. */
  lies: () => `<g transform="rotate(78 9 11)">${BODY}</g>`,
};
/** It is drawn in the colour of the words beside it: dark by day and light by night. */
const LINE = { light: '#2b241d', dark: '#f7eee2' };
const cup = ({ Svg }, how, words, size) => Svg({ source: settled(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke-width="1.700" stroke-linecap="round">${design().mode === 'auto' ? `<style>@media (prefers-color-scheme:dark){.c{stroke:${LINE.dark}}}</style>` : ''}<g class="c" stroke="${LINE[design().mode] ?? LINE.light}">${CUPS[how]()}</g></svg>`), alt: words, width: size, height: size });

// ---------- while Claude works ----------

const LINES = ['Grinding the beans…', 'Frothing the milk…', 'Heating the water…'];
/** After so many seconds without a step that has a name nobody should think that it hangs. */
export const PATIENCE = 20;

/** Does the app have nothing to say but that Claude works? */
export const isNameless = ({ word, message, mode }) => !message && (/^working$/i.test(word ?? '') || mode === 'thinking' || mode === 'requesting');
/**
 * What happens now, for the line while Claude works.
 * @param props what the app would say
 * @param now `{ step, since, isTeam, isAsking, time }`: the step of Claude as `{ tool, target }` or null, since when
 *   there is nothing to say, in milliseconds, whether only helpers work, and whether one waits for the user
 */
export function waitingWords(props, { step, since, isTeam, isAsking, time }) {
  if (isAsking) return `${t('Waits for you')}…`;
  if (isTeam) return `${t('Waiting for the helpers')}…`;
  if (step) return `${doing(step.tool)}${step.target ? `: ${step.target}` : '…'}`;
  if (!isNameless(props)) return props.message || `${props.word}${props.suffix ?? ''}`;
  return time - since >= PATIENCE * 1000 ? `${t('Thinking')}…` : t(LINES[Math.floor(since / 1000) % LINES.length]);
}

/** The line while Claude works, in place of the one of the app: a cup, what happens now, and for how long already. It lies on the café like the words of the app beside it, in their colour, and has no paper. */
export const waitingLine = (ui, words, time) => ui.Box({ columnGap: 1, alignItems: 'center', children: [
  cup(ui, 'steams', ' ', 18),
  ui.Text({ size: SMALL, weight: 'semibold', color: INK, wrap: 'truncate-end', children: [words] }),
  ...(time ? [ui.Text({ size: SMALL, color: INK, children: [time] })] : []),
] });

// ---------- faces ----------

/** A face with a name, before the first words of a reply. */
const nameTag = (ui, face, name) => label(ui, [ui.Svg({ source: face, alt: ' ', width: 20, height: 20 }), ui.Text({ size: SMALL, bold: true, color: INK, children: [name] })]);
/**
 * A message of Claude, as wide as its words, which leaves a quarter of the row to the café. `who` is
 * there where a reply begins, and `columns` how wide the conversation is. The message stands in a box
 * that is as wide as the row and only has room inside: so its longest line, such as one of code,
 * never makes it wider.
 */
export const said = (ui, message, who, columns = 107, text = '') => ui.Box({
  flexDirection: 'column', rowGap: 'xs', paddingRight: Math.round(!text.includes('\n') && widthOf(text, 13) + 32 <= columns * 7.17 ? 0 : columns * (columns < 72 ? 0.1 : 0.26)),
  children: [...(who ? [nameTag(ui, who.face, who.name)] : []), message],
});
const AMBER = { fill: '#fff3d6', edge: '#e8a83e', ink: '#4a3424' };
const GOOD = '#4c9a63';

/** What a helper does now, in a few words. `failed` ones say so in the colour of the app for errors. */
function wordsFor(one, now) {
  if (one.state === 'done') return t('Done');
  if (one.state === 'failed') return t('Could not finish');
  if (one.state === 'asks') return `${t('Asks for your permission')}: ${one.asks}`;
  if (one.who) return t('Waiting for the answer');
  const about = one.step?.target ? `: ${one.step.target}` : '';
  const long = stuckFor(one, now);
  if (long) return `${t('On the same step for {time}', { time: took(Math.floor(long / 60000) * 60000) })}${about}`;
  return `${doing(one.step?.tool)}${about}`;
}

/** One helper: face, name, what they do and for how long. A press opens what they have written, where there is something. */
export function slip(ui, one, now, { face, open, note = '', isText = false, isShort = false }) {
  const { Box, Text, Button, Svg } = ui;
  const isAsking = one.state === 'asks';
  const words = (value, props = {}) => Text({ ...(isText ? {} : { color: isAsking ? AMBER.ink : INK }), size: SMALL, wrap: 'truncate-end', ...props, children: [value] });
  const pale = isText ? { dimColor: true } : {};
  const line = Box({
    columnGap: 1, alignItems: 'center', ...(isShort ? {} : { width: '100%' }), minWidth: 0,
    children: [
      ...(isText ? [] : [Svg({ source: face, alt: ' ', width: 20, height: 20 })]),
      Box({ flexShrink: 0, children: [words(isText ? one.name : fit(one.name, 14, 150), { bold: true })] }),
      ...(one.more ? [words(`+${one.more}`, pale)] : []),
      Box({ flexGrow: 1, flexShrink: 1, minWidth: 0, children: [words(note || wordsFor(one, now), one.state === 'failed' ? { color: RED, bold: true } : {})] }),
      Box({ flexShrink: 0, columnGap: 1, children: [...(timeOn(one, now) < 5000 ? [] : [words(took(timeOn(one, now)), pale)]), ...(one.state === 'done' ? [(isText ? words('✓', { bold: true, color: GOOD }) : Svg({ source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="14" height="14"><circle cx="7" cy="7" r="7" fill="${GOOD}"/><path d="M4 7.200l2.200 2.200L10 5.200" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/></svg>`, alt: '✓', width: 14, height: 14 }))] : [])] }),
    ],
  });
  const row = open ? Button({ key: `helper-${one.id}`, label: `${one.name}: ${wordsFor(one, now)}`, plain: true, onPress: open, children: [line] }) : line;
  if (isText) return row;
  if (isAsking) return Box({ width: '100%', paddingX: 1, paddingY: 0, borderStyle: 'round', borderColor: AMBER.edge, backgroundColor: AMBER.fill, children: [row] });
  return label(ui, [row], isShort ? {} : { width: '100%', alignSelf: 'auto' });
}

/** All helpers in two columns, or in one where there is little room. */
export function slips(ui, team, now, { faceOf, open, width, isText }) {
  const { Box } = ui;
  const columns = width < 60 ? 1 : 2;
  const { some } = team.shown;
  const all = some.map((one) => Box({ key: `slip-${one.id}`, width: columns === 1 ? '100%' : '50%', flexShrink: 1, minWidth: 0, children: [slip(ui, one, now, { face: faceOf(one), open: open(one), isText })] }));
  const rows = Array.from({ length: Math.ceil(all.length / columns) }, (_, i) => all.slice(i * columns, (i + 1) * columns));
  return Box({ key: 'team', flexDirection: 'column', rowGap: isText ? 0 : 'xs', children: rows.map((row, i) => Box({ key: `team-${i}`, columnGap: columns === 1 ? 0 : 1, children: columns === 2 && row.length === 1 ? [...row, Box({ key: 'none', width: '50%', flexShrink: 1, minWidth: 0, children: [] })] : row })) });
}

/** All helpers in one line: their faces, and how many still work. */
function crowd(ui, team, { faceOf, isText }, show) {
  const { Box, Text, Button, Svg } = ui;
  const [works, others] = [team.working.length, team.members.length - team.working.length];
  const words = [works && t('{n} at work', { n: works }), others && t('{n} finished', { n: others })].filter(Boolean).join(' · ');
  const line = Box({ columnGap: 1, alignItems: 'center', children: [...(isText ? [] : team.shown.some.slice(0, 5).map((one) => Svg({ source: faceOf(one), alt: ' ', width: 20, height: 20 }))), Text({ size: SMALL, bold: true, ...(isText ? {} : { color: INK }), children: [words] })] });
  const button = Button({ key: 'team-show', label: words, plain: true, onPress: show, children: [line] });
  return isText ? button : label(ui, [button]);
}

/** A helper who has finished, with the face they had in the café. */
export const helperRow = (ui, face, words, time) => label(ui, [ui.Svg({ source: face, alt: ' ', width: 20, height: 20 }), ui.Text({ size: SMALL, color: INK, wrap: 'truncate-end', children: [words] }), ...(time ? [ui.Text({ size: SMALL, color: INK, children: [time] })] : [])]);

/** How long something took, as the language of the café writes it. */
export function took(ms) {
  const seconds = Math.round(ms / 1000);
  const parts = seconds >= 3600 ? [[Math.floor(seconds / 3600), 'hour'], [Math.floor(seconds / 60) % 60, 'minute']] : seconds >= 60 ? [[Math.floor(seconds / 60), 'minute'], [seconds % 60, 'second']] : [[seconds, 'second']];
  return parts.filter(([value], i) => value || !i).map(([value, unit]) => measured(value, unit)).join(' ');
}
function measured(value, unit) {
  try {
    return new Intl.NumberFormat(spoken(), { style: 'unit', unit, unitDisplay: 'short' }).format(value).replace(/\.$/, '');
  } catch {
    return `${value} ${unit[0]}`;
  }
}

// ---------- the row above the prompt ----------

/** About how many cells some words take in a button or a tag. */
const cells = (words) => Math.ceil(widthOf(words, 14) / 8) + 3;

/** A button on paper of its own, and in the colour of the café if it `isMain`. */
function button(ui, key, words, onPress, isMain, isText) {
  if (isText) return ui.Button({ key, label: words, onPress, ...(isMain ? {} : { plain: true }) });
  const [fill, ink] = isMain ? [colours().bubble, '#ffffff'] : [napkinPaper(), NAPKIN_INK];
  return ui.Button({ key, label: words, plain: true, onPress, children: [pill(ui, fill, [ui.Text({ size: SMALL, bold: true, color: ink, children: [words] })], { paddingY: 'xs' })] });
}
/** The way back from the quiet table, alone in a row. */
export const wayBack = (ui, act, { isText }) => ui.Box({ key: 'strip', justifyContent: 'flex-end', children: [button(ui, 'quiet', t('Back to the café'), act.quiet, true, isText)] });

/**
 * One row that says how it stands, on the left, with what one can do about it on the right.
 * @param now `{ limit, isCut, isBack, isWorking, outcome, tokens }`: until when the limit is out as words,
 *   whether that stopped a job, whether it has renewed, and how the last job ended: 'good', 'cut' or null.
 *   `helpers` is how many there were, and `isQuiet` says that the user sits at the quiet table
 * @returns the row, or null when there is nothing to say
 */
export function strip(ui, napkins, now, act, surface) {
  const { width, isText, team, time } = surface;
  const { Box, Text, Button } = ui;
  const { limit, isCut, isBack, isWorking, isQuiet, outcome, tokens, helpers } = now;
  const count = napkins.waiting.length;
  const press = (key, words, onPress, kind) => button(ui, key, words, onPress, kind === 'main', isText);
  const tag = (how, words) => (isText ? Text({ bold: true, wrap: 'truncate-end', children: [`☕ ${words}`] })
    : label(ui, [cup(ui, how, ' ', 18), Text({ size: SMALL, weight: 'semibold', color: INK, wrap: 'truncate-end', children: [words] })], { alignSelf: 'auto', flexShrink: 1, minWidth: 0 }));
  const onNapkin = () => press('napkin', count ? t('On the napkin: {n}', { n: count }) : t('Write on a napkin'), act.toggle);

  // The way to the quiet table, and back from there. Only where Claude itself asks something the app has the row for its question.
  const table = isQuiet ? ['quiet', t('Back to the café'), act.quiet, 'main'] : isText && width < 90 ? null : ['quiet', t('Quiet table'), act.quiet];

  let left = null, right = [], spare = [];
  if (limit) {
    left = ['lies', isCut ? t('The limit is reached, the job is half done. It renews around {time}.', { time: limit }) : t('The limit is reached. It renews around {time}.', { time: limit })];
    right = [['recipes', t('Coffee recipes'), act.recipes], ['napkin']];
    spare = ['recipes'];
  } else if (isBack) {
    left = ['lies', t('The limit has renewed, fresh beans are here.')];
    right = [...(count ? [['napkin']] : []), ['leave', t('Not now'), act.leave], ['continue', t('Continue'), act.goOn, 'main']];
  } else if (isWorking) {
    // One helper has room in the row itself. More are above it, or in one line.
    const { members } = team;
    const isOne = members.length === 1;
    const { others } = team.shown;
    const folded = members.length > 1 && team.isHidden;
    return Box({
      key: 'strip', columnGap: 1, justifyContent: 'space-between', alignItems: 'center',
      children: [
        ...(isOne ? [Box({ flexGrow: 1, flexShrink: 1, minWidth: 0, children: [slip(ui, members[0], time, { isShort: true, face: surface.faceOf(members[0]), open: surface.open(members[0]), isText })] })]
          : folded ? [crowd(ui, team, surface, act.showTeam)]
            : members.length ? [Box({ columnGap: 1, children: [press('team-hide', t('Hide'), act.hideTeam), ...(others ? [press('team-all', t('+{n} more', { n: others }), act.wholeTeam)] : [])] })] : [Box({ children: [] })]),
        Box({ columnGap: 1, flexShrink: 0, children: [...(table ? [press(...table)] : []), onNapkin()] }),
      ],
    });
  } else if (outcome) {
    const isGood = outcome === 'good';
    const short = isGood ? t('Ready.') : t('Stopped halfway.');
    left = [isGood ? 'ready' : 'lies', tokens ? `${short} ${t('This job: {n} tokens', { n: tokens })}${helpers ? ` · ${t('Helpers: {n}', { n: helpers })}` : ''}` : short, short];
    if (count) right = [['read', t('Read the notes'), act.toggle], ['send', t('Send notes: {n}', { n: count }), act.send, 'main']];
    else if (table && !isQuiet) right = [table];
    spare = ['read', 'tokens', 'quiet'];
  } else if (count) right = [['read', t('Read the notes'), act.toggle], ['send', t('Send notes: {n}', { n: count }), act.send, 'main']];
  else if (!isQuiet) return null;
  if (isQuiet) right = [table, ...right];

  // What does not fit goes, the least important first.
  const wide = () => (left ? cells(left[1]) + 3 : 0) + right.reduce((sum, [key, words]) => sum + 1 + cells(words ?? (count ? t('On the napkin: {n}', { n: count }) : t('Write on a napkin'))), 0);
  for (const one of spare) {
    if (wide() <= width) break;
    if (one === 'tokens') left[1] = left[2];
    else right = right.filter(([key]) => key !== one);
  }
  const says = left && tag(left[0], left[1]);
  return Box({
    key: 'strip', columnGap: 1, justifyContent: 'space-between', alignItems: 'center',
    children: [
      left ? (outcome && !limit && !isBack && tokens && !isText ? Button({ key: 'bill', label: left[1], plain: true, onPress: act.bill, children: [says] }) : says) : Box({ children: [] }),
      Box({ columnGap: 1, flexShrink: 0, children: right.map(([key, words, onPress, kind]) => (key === 'napkin' ? onNapkin() : press(key, words, onPress, kind))) }),
    ],
  });
}

/** The open napkin: all notes, a field for one more, and what becomes of them. */
export function napkin({ Box, Text, Button, Input }, napkins, act, { isText }) {
  const ink = isText ? {} : { color: NAPKIN_INK };
  const words = (value, props = {}) => Text({ ...ink, ...props, children: [value] });
  const button = (key, label, onPress) => Button({ key, label, plain: true, onPress, ...(isText ? {} : { children: [words(label, { underline: true })] }) });
  return Box({
    key: 'napkin-open', flexDirection: 'column', paddingX: 1, ...(isText ? {} : { borderStyle: 'round', borderColor: napkinPaper(), backgroundColor: napkinPaper(), rowGap: 'xs' }),
    children: [
      ...napkins.waiting.map((note) => Box({
        key: `note-${note.id}`, justifyContent: 'space-between', columnGap: 2,
        children: [Box({ flexShrink: 1, minWidth: 0, children: [words(note.text, { wrap: 'wrap' })] }), button(`remove-${note.id}`, t('Remove'), () => act.remove(note))],
      })),
      Input({ key: `napkin-field-${napkins.field}`, placeholder: t('Write what comes to mind'), value: napkins.draft, autoFocus: true, onInput: act.draft, onSubmit: act.add }),
      Box({ justifyContent: 'space-between', columnGap: 2, children: [words(t('Claude does not see it now. You send it when the job is done.'), { wrap: 'wrap' }), button('napkin-close', t('Close'), act.toggle)] }),
    ],
  });
}

/** How a coffee is made, where the barista has no room to hold it up beside the conversation. */
export function recipeSlip({ Box, Text, Button }, { name, steps }, act, { isText }) {
  const words = (value, props = {}) => Text({ ...(isText ? {} : { color: NAPKIN_INK }), wrap: 'wrap', ...props, children: [value] });
  return Box({
    key: 'recipe', flexDirection: 'column', paddingX: 1, ...(isText ? {} : { borderStyle: 'round', borderColor: napkinPaper(), backgroundColor: napkinPaper() }),
    children: [
      Box({ justifyContent: 'space-between', columnGap: 2, children: [words(`☕ ${name}`, { bold: true }), Button({ key: 'recipe-close', label: t('Close'), plain: true, onPress: act.recipeRead, ...(isText ? {} : { children: [words(t('Close'), { underline: true })] }) })] }),
      ...steps.map((step, i) => words(`${i + 1}. ${step}`)),
    ],
  });
}

/** The conversation of a helper is open: who that is, and the way back. */
export function visit(ui, team, one, now, act, surface) {
  const { Box, Text, Button } = ui;
  const others = team.members.length - 1;
  const press = (key, words, onPress, isMain) => button(ui, key, words, onPress, isMain, surface.isText);
  return Box({
    key: 'strip', columnGap: 1, justifyContent: 'space-between', alignItems: 'center',
    children: [
      one ? Box({ flexGrow: 1, flexShrink: 1, minWidth: 0, children: [slip(ui, one, now, { isShort: true, face: surface.faceOf(one), isText: surface.isText, note: t('What you write here goes to them') })] }) : Box({ children: [] }),
      Box({ columnGap: 1, flexShrink: 0, children: [...(others > 0 ? [press('team-others', t('{n} others', { n: others }), act.toggleOthers)] : []), press('team-back', t('Back to Claude'), act.back, true)] }),
    ],
  });
}
