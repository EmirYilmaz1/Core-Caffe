// What was said: one thread with Claude, and one with each subagent. No drawing and no
// Claude Code API here.

import { t } from './language.js';

export const MAIN = 'main';
/** How much is kept of a thread, and how many threads of finished subagents. */
const EXCHANGES = 30;
const FINISHED = 8;

export const shorten = (text, length) => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > length ? `${line.slice(0, length - 1)}…` : line;
};

/** A photo goes to Claude as a line with its path, which Claude opens with its own tool. */
const PHOTO = /^(?:Fotoğraf|Photo): (.+)$/gm;
const look = () => t('Look at this photo');
export const withPhotos = (text, photos) => [text || look(), ...(photos.length ? ['', ...photos.map(({ path }) => `Photo: ${path}`)] : [])].join('\n');
/** The words of the user again, and the photos by name. */
export function apart(text) {
  const photos = [...text.matchAll(PHOTO)].map(([, path]) => ({ path: path.trim(), name: path.trim().split(/[\\/]/).at(-1), png: '', width: 0, height: 0 }));
  return { question: photos.length ? text.replace(PHOTO, '').trim() : text, photos };
}

/** Claude Code tells Claude some things itself. Those texts start with a tag. */
export const isNotice = (text) => text.trimStart().startsWith('<');

/** Is `part` in `text` as whole lines? */
function findLines(text, part) {
  for (let i = text.indexOf(part); i >= 0; i = text.indexOf(part, i + 1)) {
    const end = i + part.length;
    if (/^$|\n$/.test(text.slice(0, i)) && /^\s*(\n|$)/.test(text.slice(end))) return i;
  }
  return -1;
}

/**
 * A question and what became of it. `sent` is the text as Claude got it.
 * @typedef {{ id: number, question: string, sent: string, photos: import('./windows.js').Photo[], answer: string, reason: string,
 *   status: 'queued'|'open'|'answered'|'merged'|'refused'|'failed'|'stopped', isWhole: boolean }} Exchange
 */

export class Talk {
  constructor() {
    this.count = 0;
    /** @type {Map<string, { id: string, name: string, task: string, exchanges: Exchange[], photos: Exchange['photos'], isUnread: boolean, isOver: boolean }>} */
    this.threads = new Map();
    this.open = MAIN;
    this.thread(MAIN).name = 'Claude';
  }

  get current() {
    return this.threads.get(this.open);
  }

  thread(id = MAIN) {
    if (!this.threads.has(id)) this.threads.set(id, { id, name: t('Helper'), task: '', exchanges: [], photos: [], isUnread: id !== MAIN, isOver: false });
    return this.threads.get(id);
  }

  add(id, exchange) {
    const thread = this.thread(id);
    const full = { id: ++this.count, question: '', sent: exchange.question ?? '', photos: [], answer: '', reason: '', status: 'open', isWhole: false, ...exchange };
    thread.exchanges = [...thread.exchanges, full].slice(-EXCHANGES);
    return full;
  }

  /** What was said before the panel was there: `{ role, text }`, oldest first. */
  remember(messages, most = 10) {
    const main = this.thread(MAIN);
    if (main.exchanges.length) return;
    const isWords = ({ text }) => Boolean(text.trim()) && !isNotice(text);
    for (const message of messages.filter(isWords)) {
      const last = main.exchanges.at(-1);
      if (message.role === 'user') this.add(MAIN, { ...apart(message.text), sent: message.text, status: 'merged' });
      // Of all that Claude writes on the way, the last words are the answer.
      else if (last) Object.assign(last, { answer: message.text, status: 'answered' });
    }
    main.exchanges = main.exchanges.slice(-most);
  }

  spawned(id, name, task) {
    Object.assign(this.thread(id), { name, task });
  }

  /** The user wrote in the panel. Whoever it is for may still be busy with something else. */
  asked(id, question) {
    const thread = this.thread(id);
    const { photos } = thread;
    thread.photos = [];
    return this.add(id, { question: question || look(), sent: withPhotos(question, photos), photos, status: 'queued' });
  }

  refused(exchange, reason) {
    Object.assign(exchange, { status: 'refused', reason });
  }

  again(exchange) {
    Object.assign(exchange, { status: 'queued', reason: '', answer: '' });
  }

  turnStarted(agentId, text) {
    const thread = this.thread(agentId);
    thread.isOver = false;
    // Several messages can enter in one turn. Each part of the text belongs to one of them.
    let rest = text ?? '';
    const entered = thread.exchanges.filter(({ status, sent }) => {
      const place = status === 'queued' ? findLines(rest, sent) : -1;
      if (place < 0) return false;
      rest = rest.slice(0, place) + rest.slice(place + sent.length);
      return true;
    });
    for (const exchange of entered) exchange.status = 'merged';
    if (entered.length) entered.at(-1).status = 'open';
    else if (!agentId && text && !isNotice(text)) this.add(MAIN, { ...apart(text), sent: text });
    // Nobody asked, but there will be an answer: a subagent has a task, or the main
    // conversation goes on because a subagent has finished.
    else this.add(thread.id, {});
  }

  turnEnded(agentId, reason, answer) {
    const thread = this.thread(agentId);
    thread.isOver = Boolean(agentId);
    const pending = thread.exchanges.filter(({ status }) => status === 'open' || (agentId && status === 'queued'));
    const last = pending.at(-1);
    if (!last) return;
    // A subagent can read a message while it works, and then answers everything at once.
    for (const exchange of pending) exchange.status = 'merged';
    if (!agentId && !last.question && !answer?.trim() && reason === 'answer') {
      thread.exchanges = thread.exchanges.filter((exchange) => exchange !== last);
      return;
    }
    last.answer = answer ?? '';
    last.status = reason === 'aborted' ? 'stopped' : reason === 'answer' ? 'answered' : 'failed';
    if (thread.id !== this.open) thread.isUnread = true;
    if (agentId) this.tidy();
  }

  /** Keeps only the latest threads of finished subagents, those not read yet for longest. */
  tidy() {
    const over = [...this.threads.values()].filter((t) => t.isOver && t.id !== this.open).sort((a, b) => a.isUnread - b.isUnread);
    for (const { id } of over.slice(0, Math.max(0, over.length - FINISHED))) this.threads.delete(id);
  }

  show(id) {
    if (!this.threads.has(id)) return;
    this.open = id;
    this.current.isUnread = false;
  }

  close(id) {
    if (id === MAIN) return;
    this.threads.delete(id);
    if (this.open === id) this.show(MAIN);
  }
}

/** The start of a long text, up to the end of a paragraph if there is one, and never inside code. */
export function opening(text, most) {
  if (text.length <= most * 1.3) return text;
  const isInCode = (part) => (part.match(/^```/gm) ?? []).length % 2 === 1;
  let end = text.lastIndexOf('\n\n', most);
  while (end > 0 && isInCode(text.slice(0, end))) end = text.lastIndexOf('\n\n', end - 1);
  if (end > most * 0.25) return text.slice(0, end);
  if (isInCode(text.slice(0, most))) {
    // It begins with code: all of that, or nothing before it.
    const close = text.indexOf('\n```', most);
    return close > 0 && close < most * 4 ? text.slice(0, close + 4) : text;
  }
  const space = text.lastIndexOf(' ', most);
  return `${text.slice(0, space > most * 0.5 ? space : most)}…`;
}
