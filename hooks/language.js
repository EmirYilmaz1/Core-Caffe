// The café speaks the language in which the user writes. Its own words are in the folder
// `languages`, one file for each. A language that is missing there is English.

/** @typedef {{ name: string, commonWords: Set<string>, ownLetters: RegExp | null, texts: Record<string, string> }} Language */
/** @type {Map<string, Language>} */
const languages = new Map();
let language = 'en';

/** Adds a language from the text of its file. */
export function learn(code, file) {
  const { name, commonWords, ownLetters, texts } = JSON.parse(file);
  languages.set(code, { name, commonWords: new Set(commonWords), ownLetters: ownLetters ? new RegExp(`[${ownLetters}]`, 'gu') : null, texts });
}

/** Reads all languages. One with a mistake in its file is left out. */
export async function learnAll($) {
  const folder = `${$.plugin.root}/languages`;
  const files = (await $.fs.list(folder)).map(({ name }) => name).filter((name) => name.endsWith('.json')).sort();
  await Promise.all(files.map((name) => $.fs.read(`${folder}/${name}`).then((file) => learn(name.slice(0, -5), file)).catch(() => {})));
}

export const spoken = () => language;
/** @returns whether the café knows this language */
export function speak(code) {
  const isKnown = code === 'en' || languages.has(code);
  if (isKnown) language = code;
  return isKnown;
}

/** One of the café's texts, which are in English in the code, with `values` in place of `{names}`. */
export const t = (text, values = {}) => (languages.get(language)?.texts[text] ?? text).replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all);

const OTHER_CODES = { no: 'nb', nn: 'nb', iw: 'he', in: 'id' };
/** The language of a locale such as `pt-BR`, or null if the café does not know it. */
export function codeOf(locale) {
  if (/^zh-(?:.*hant|tw|hk|mo)/i.test(locale)) return languages.has('zh-TW') ? 'zh-TW' : null;
  const base = locale.toLowerCase().split(/[-_]/)[0];
  const code = OTHER_CODES[base] ?? base;
  return languages.has(code) ? code : null;
}

/** The language that the computer is set to. */
export function atHome() {
  try {
    return codeOf(new Intl.DateTimeFormat().resolvedOptions().locale) ?? 'en';
  } catch {
    return 'en';
  }
}

/** A language by its code or its own name, as the user types it. */
export function named(words) {
  const wanted = words.trim().toLowerCase();
  const found = [...languages].find(([code, { name }]) => code.toLowerCase() === wanted || name.toLowerCase() === wanted);
  return found?.[0] ?? null;
}

/** The language in which the user wrote this, or null if it does not show. */
export function languageOf(text) {
  // What is in code or between quotes is often not the user's own.
  const own = text.replace(/```[\s\S]*?(?:```|$)|`[^`]*`|"[^"]*"|https?:\S+/g, ' ').slice(0, 2000).replace(/İ/g, 'i').toLowerCase();
  const words = new Set(own.match(/[\p{L}\p{M}]+/gu));
  const points = [...languages].map(([code, { commonWords, ownLetters }]) => {
    const letters = ownLetters ? new Set(own.match(ownLetters)).size : 0;
    return { code, points: [...words].filter((word) => commonWords.has(word)).length + Math.min(3, letters) };
  });
  const most = Math.max(0, ...points.map((one) => one.points));
  const best = points.filter((one) => one.points === most).map(({ code }) => code);
  if (most < 2 || (best.length > 1 && most < 3)) return null;
  // Neighbours such as Danish and Norwegian can look the same in a short text.
  return [language, atHome()].find((code) => best.includes(code)) ?? best[0];
}

/** For the `<text>` of a drawing: the attribute for words that run from right to left. */
export const direction = (words) => (/^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufefc]/u.test(words) ? ' direction="rtl"' : '');
export const isRightToLeft = () => direction(t('Helper')) !== '';

const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;
/** About how wide words are in a drawing, where letters have this size. */
export const widthOf = (words, size) => [...words].reduce((sum, letter) => sum + (/\p{M}/u.test(letter) ? 0 : WIDE.test(letter) ? 1 : 0.55), 0) * size;
/** As much of the words as fits. */
export function fit(words, size, most) {
  const line = words.replace(/\s+/g, ' ').trim();
  if (widthOf(line, size) <= most) return line;
  const letters = [...line];
  while (letters.length > 1 && widthOf(letters.join(''), size) + size > most) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}
/** Has every letter of these words one cell in a terminal, in the order in which it is written? */
export const isSimple = (words) => !direction(words) && ![...words].some((letter) => /\p{M}/u.test(letter) || WIDE.test(letter));
