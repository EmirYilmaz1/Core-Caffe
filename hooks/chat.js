// The chat below the café: tabs, bubbles and the field to write in.

import { colours, hostKey, settled } from './design.js';
import { spoken, t } from './language.js';
import { receipt, wordsOf } from './receipt.js';
import { portrait, typing } from './scenery.js';
import { lookOf } from './people.js';
import { MAIN, opening, shorten } from './talk.js';

const ACCENT = '#c9704f';
const LINE = '#8a7a6d';
const ASKS = '#d9a13b';
const WRONG = '#d0695a';

const DOING = [
  [/^(Read|Glob|Grep|LS|NotebookRead)$/, 'Reading files'],
  [/^(Edit|MultiEdit|Write|NotebookEdit)$/, 'Writing files'],
  [/^(Bash|BashOutput|PowerShell|KillShell)$/, 'Running a command'],
  [/^Web(Fetch|Search)$/, 'Searching the web'],
  [/^(Agent|Task)$/, 'Asking a helper'],
];
const known = (tool) => DOING.find(([names]) => names.test(tool))?.[1];
/** What an agent does right now, in words instead of the name of a tool. */
export const doing = (tool) => (tool ? t(known(tool) ?? 'Working') : t('Thinking'));

/** The faces and the dots are drawn once. */
const drawings = new Map();
const drawing = (key, draw) => {
  if (!drawings.has(key)) drawings.set(key, draw());
  return settled(drawings.get(key));
};

/** The small signs before what one can do besides typing, as the app has them in its own field. */
const ICONS = {
  photo: '<rect x="2.500" y="3.500" width="15" height="13" rx="2.500"/><circle cx="7" cy="8" r="1.500"/><path d="M3 14.500l4-3.500 3 2.500 3.500-3.500 4 4"/>',
  paste: '<path d="M7 4H5.500A1.500 1.500 0 0 0 4 5.500v10A1.500 1.500 0 0 0 5.500 17h9a1.500 1.500 0 0 0 1.500-1.500v-10A1.500 1.500 0 0 0 14.500 4H13"/><rect x="7" y="2.500" width="6" height="3" rx="1"/>',
  talk: '<rect x="7.500" y="2.500" width="5" height="9" rx="2.500"/><path d="M4.500 9.500a5.500 5.500 0 0 0 11 0M10 15v2.500"/>',
  share: '<path d="M10 12V2.500M6.500 6L10 2.500 13.500 6M4 10.500v5A1.500 1.500 0 0 0 5.500 17h9a1.500 1.500 0 0 0 1.500-1.500v-5"/>',
};
const icon = (name) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="${ACCENT}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

/** A longer text than this is not for a side panel. */
const LONGEST = 20000;
const MOST_TABS = 3;
const PHOTO_BYTES = 380 * 1024;

/** The key changes when the field has to be empty again without Enter. */
export const fieldKey = ({ id, fields = 0 }) => `message${id === MAIN ? '' : `-${id}`}${fields ? `~${fields}` : ''}`;

/**
 * The parts of the chat, for the elements in `ui` (without `Svg` in a terminal).
 * `width` is in columns and `room` the number of rows for the messages, if it is known.
 * `view` is '' for the latest messages in their frame, 'answer' if one of them is shown
 * whole, 'all' for everything, and 'receipt' for the jobs of `day`. `tools` says what this computer can do besides
 * typing, and `notice` what to tell the user about it. `act` holds what the buttons do.
 */
export function chat(ui, { talk, cafe, width, room, view, day, bill, isLate, tools, notice }, act) {
  const { Box, Text, Button, Select, Svg, Image, Markdown, Input } = ui;
  const isNarrow = width < 50;
  const words = (value, props = {}) => Text({ ...props, children: [value] });
  const button = (key, label, onPress) => Button({ key, label, plain: true, onPress });
  const thread = talk.current;
  const isMain = thread.id === MAIN;
  const agent = cafe.doing(isMain ? '' : thread.id);

  /** As much of a text as fits next to its question. */
  const most = room ? Math.max(220, Math.min(700, Math.round((room - 7) * (width - 14) * 0.7))) : 700;

  function long(exchange, text, draw) {
    const start = opening(text, most);
    if (start === text) return [draw(text)];
    const whole = text.length > LONGEST ? `${text.slice(0, LONGEST)}\n\n${t('The rest is in the main chat.')}` : text;
    return [draw(exchange.isWhole ? whole : start), button(`more-${exchange.id}`, exchange.isWhole ? t('Show less') : t('Show more'), () => act.unfold(exchange))];
  }

  // All pictures of a panel together may not be larger than 2 MB, and the café takes
  // most of that. The latest ones come first, the others are only named.
  let bytes = PHOTO_BYTES;
  const latest = [thread.photos, ...thread.exchanges.map(({ photos }) => photos).reverse()].flat();
  const visible = new Set(latest.filter(({ png }) => png && Image && (bytes -= png.length * 0.75) > 0));
  const photo = (one, columns) => {
    if (!visible.has(one)) return words(`▣ ${shorten(one.name, 30)}`, { dimColor: true });
    const wide = Math.max(2, Math.min(columns, Math.ceil(one.width / 8)));
    return Image({ source: { png: one.png }, columns: wide, rows: Math.max(1, Math.ceil((wide * one.height) / one.width / 2)), alt: one.name });
  };

  const right = (key, ...children) => Box({ key, marginTop: 1, marginLeft: Math.ceil(width * (isNarrow ? 0.1 : 0.2)), flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, children });
  const fromUser = (exchange) => right(`question-${exchange.id}`,
    ...(exchange.photos.length ? [Box({ columnGap: 1, flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'flex-end', children: exchange.photos.map((one) => photo(one, isNarrow ? 12 : 18)) })] : []),
    Box({
      borderStyle: 'round', borderColor: colours().bubble, backgroundColor: colours().bubble, paddingX: 1, flexDirection: 'column',
      children: long(exchange, exchange.question, (text) => words(text, { color: '#ffffff', wrap: 'wrap' })),
    }),
    ...(exchange.status === 'queued' && (agent?.pose === 'work' || agent?.pose === 'waiting') ? [words(t('Waiting for its turn'), { dimColor: true })] : []));

  const fromClaude = (key, children, props = {}) => {
    const bubble = Box({ borderStyle: 'round', borderColor: LINE, paddingX: 1, flexDirection: 'column', flexShrink: 1, ...props, children });
    const face = Svg && !isNarrow && [Box({ width: 4, flexShrink: 0, children: [Svg({ source: drawing(`face-${faceOf(thread.id)}-${faceOf(thread.id) ? '' : hostKey()}`, () => portrait(lookOf(faceOf(thread.id)))), alt: thread.name, width: 32, height: 32 })] })];
    return Box({ key, marginTop: 1, marginRight: isNarrow ? 0 : Math.ceil(width * 0.06), columnGap: 1, alignItems: 'flex-start', flexShrink: 0, children: [...(face || []), bubble] });
  };
  /** The guest at the table has the same face here. */
  const faceOf = (id) => (id === MAIN ? 0 : (thread.seat ??= Math.max(1, cafe.seatOf(id))));
  const card = (key, colour, title, text, ...more) => fromClaude(key, [words(title, { bold: true }), ...(text ? [words(text, { wrap: 'wrap' })] : []), ...more], { borderColor: colour });

  function reply(exchange) {
    const key = `answer-${exchange.id}`;
    const again = button(`again-${exchange.id}`, t('Send again'), () => act.again(exchange));
    const name = isMain ? 'Claude' : thread.name;
    switch (exchange.status) {
      case 'answered':
        return [fromClaude(key, exchange.answer.trim() ? long(exchange, exchange.answer, (text) => Markdown({ text })) : [words(t('Done'), { dimColor: true })])];
      case 'refused':
        return [card(key, WRONG, t('Not sent'), /nobody has sent input since/i.test(exchange.reason) ? t('You stopped Claude. Write in the main chat, then send this again.') : '', again)];
      case 'failed':
        return [card(key, WRONG, t('Something went wrong'), t('The answer broke off.'), ...(exchange.sent ? [again] : []))];
      case 'stopped':
        return [Box({ key, marginTop: 1, flexShrink: 0, children: [words(t('Stopped'), { dimColor: true })] })];
      case 'open':
        if (agent?.state === 'waiting') {
          return agent.isQuestion
            ? [card(key, ASKS, t('Claude has a question'), t('Answer it in the main chat.'))]
            : [card(key, ASKS, t('Needs your permission'), `${name}: ${doing(agent.tool)}. ${t('Allow it in the main chat.')}`)];
        }
        return [fromClaude(key, [Box({ columnGap: 1, alignItems: 'center', children: [...(Svg ? [Svg({ source: drawing('typing', typing), alt: t('Working'), width: 36, height: 16 })] : []), words(doing(agent?.tool), { dimColor: true })] })])];
      default:
        return [];
    }
  }

  const all = thread.exchanges;
  const shown = view === 'all' ? all : all.slice(-3);
  const centred = (child) => Box({ justifyContent: 'center', flexShrink: 0, children: [child] });
  const messages = view === 'receipt' ? slip() : [
    ...(isMain || !thread.task ? [] : [words(`${t('Job')}: ${shorten(thread.task, 240)}`, { dimColor: true, wrap: 'wrap' })]),
    ...(all.length > shown.length ? [centred(button('older', t('Show earlier messages'), act.browse))] : []),
    ...(all.length ? [] : [centred(words(isMain ? t('Write something, and Claude answers here.') : t('Nothing written yet.'), { dimColor: true }))]),
    ...shown.flatMap((exchange) => [...(exchange.question ? [fromUser(exchange)] : []), ...reply(exchange)]),
    ...(view ? [Box({ marginTop: 1, justifyContent: 'center', flexShrink: 0, children: [button('latest', t('Back to the latest'), act.latest)] })] : []),
  ];

  const tool = (key, label, onPress) => Button({
    key, label, plain: true, onPress,
    ...(Svg ? { children: [Box({ columnGap: 1, alignItems: 'center', children: [Svg({ source: drawing(`icon-${key}`, () => icon(key)), alt: ' ', width: 18, height: 18 }), Text({ children: [label] })] })] } : {}),
  });
  const toolRow = !tools ? [] : [Box({
    key: 'tools', columnGap: 2, flexWrap: 'wrap', flexShrink: 0,
    children: [
      tool('photo', t('Add photo'), act.pick),
      tool('paste', t('Paste photo'), act.paste),
      tool('talk', t('Dictate'), act.dictate),
      tool('share', t('Share the café'), act.share),
    ],
  })];
  const waiting = thread.photos.length === 0 ? [] : [Box({
    key: 'photos', columnGap: 2, flexShrink: 0, alignItems: 'flex-end',
    children: [
      ...thread.photos.map((one, i) => Box({ flexDirection: 'column', flexShrink: 1, children: [photo(one, 8), button(`remove-${i}`, t('Remove'), () => act.remove(one))] })),
      button('send', t('Send'), act.sendDraft),
    ],
  })];

  const field = Input({
    // Each thread has a field of its own, so what is half written stays where it belongs.
    key: fieldKey(thread),
    placeholder: isMain ? t('Write to Claude') : `${t('Message')}: ${shorten(thread.name, 24)}`,
    submitLabel: t('Send'),
    ...(room && room >= 14 ? { rows: 2 } : {}),
    // While the user scrolls through the messages, the field may not pull the panel to itself.
    ...(view ? {} : { autoFocus: true }),
    onInput: act.draft,
    onSubmit: act.send,
  });
  const below = [
    ...(!isMain && thread.isOver ? [Box({ columnGap: 2, children: [words(t('This job is done. Write to go on.'), { dimColor: true }), button('close', t('Close'), () => act.close(thread.id))] })] : []),
    ...waiting,
    ...(notice ? [words(notice, { dimColor: true, wrap: 'wrap' })] : []),
    ...toolRow,
    field,
  ];
  return { tabs: tabs(), messages, below };

  function slip() {
    let paper;
    if (Svg) {
      const { source, width: wide, height, alt } = drawing(`receipt-${spoken()}-${day.date}-${day.jobs.length}-${bill?.fresh}-${bill?.again}-${isLate}`, () => receipt(day, bill, isLate));
      paper = Svg({ source, width: wide, height, alt });
    } else {
      const { title, date, earlier, lines, total, bill: tokens, thanks } = wordsOf(day, bill, isLate);
      const row = (left, end, props = {}) => Box({ justifyContent: 'space-between', columnGap: 2, children: [words(left, { wrap: 'truncate-end', ...props }), words(end, { dimColor: true })] });
      paper = Box({
        borderStyle: 'round', borderColor: LINE, paddingX: 2, flexDirection: 'column', width: Math.min(width, 44),
        children: [words(title, { bold: true, color: ACCENT }), words(date, { dimColor: true }), ...(earlier ? [words(earlier, { dimColor: true })] : []), ...lines.map(([time, name]) => row(name, time)), row(t('Total'), total, { bold: true }), ...tokens.map(([name, number], i) => row(name, number, { bold: !i })), words(thanks, { dimColor: true })],
      });
    }
    return [Box({ key: 'receipt', marginTop: 1, justifyContent: 'center', flexShrink: 0, children: [paper] }), Box({ marginTop: 1, justifyContent: 'center', flexShrink: 0, children: [button('latest', t('Close'), act.latest)] })];
  }

  function tabs() {
    const others = [...talk.threads.values()].filter(({ id }) => id !== MAIN);
    if (!others.length) return null;
    const isWaiting = ({ id }) => cafe.doing(id === MAIN ? '' : id)?.state === 'waiting';
    const label = (t) => `${isWaiting(t) ? '! ' : t.isUnread && t.id !== thread.id ? '● ' : ''}${t.id === MAIN ? 'Claude' : shorten(t.name, 14)}`;
    // The open one always shows. Then those that wait for the user, then the newest.
    const order = [...others].reverse().sort((a, b) => (b.id === thread.id) - (a.id === thread.id) || isWaiting(b) - isWaiting(a));
    const fit = Math.max(1, Math.min(MOST_TABS - 1, Math.floor((width - 14) / 17)));
    const near = new Set(order.slice(0, fit));
    const visible = [talk.threads.get(MAIN), ...others.filter((t) => near.has(t))];
    const rest = order.slice(fit);
    return Box({
      columnGap: 3, flexShrink: 0,
      children: [
        ...visible.map((one) => (one.id === thread.id ? words(label(one), { bold: true, underline: true, color: ACCENT }) : Button({ key: `tab-${one.id}`, label: label(one), plain: true, dimColor: true, onPress: () => act.show(one.id) }))),
        ...(rest.length ? [Select({ key: 'more-tabs', label: `+${rest.length}`, options: [{ value: '', label: t('Others') }, ...rest.map((one) => ({ value: one.id, label: label(one) }))], value: '', onSelect: (id) => id && act.show(id) })] : []),
      ],
    });
  }
}
