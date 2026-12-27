// The weather outside: that of the place the user has typed, from Open-Meteo.com. Without a
// place nothing is asked, and the café has a short shower of its own now and then.

const SEARCH = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const MINUTE = 60 * 1000;
/** How old an answer may be until the café asks again, and until it does without. */
export const FRESH = 30 * MINUTE;
const STALE = 180 * MINUTE;

/** What the numbers of the World Meteorological Organization look like through a window. */
export function kindOf(code) {
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51 && code <= 99) return 'rain';
  return code === 0 || code === 1 ? 'clear' : null;
}

/** One decimal is about 11 km: enough for the weather, and not an address. */
const rough = (degrees) => Math.round(degrees * 10) / 10;

async function ask($, address) {
  const { ok, status, text } = await $.http.fetch(address);
  if (!ok) throw new Error(`answer ${status}`);
  return JSON.parse(text);
}

/** Places with a name, at most three: `{ name, more, latitude, longitude }`. */
export async function placesNamed($, words, language) {
  const name = words.trim();
  if (name.length < 2) return [];
  const { results } = await ask($, `${SEARCH}?name=${encodeURIComponent(name)}&count=3&language=${encodeURIComponent(language)}&format=json`);
  return (Array.isArray(results) ? results : []).filter((found) => Number.isFinite(found?.latitude) && Number.isFinite(found?.longitude)).slice(0, 3).map((found) => ({
    name: String(found.name).slice(0, 60),
    more: [found.admin1, found.country].filter(Boolean).join(', ').slice(0, 80),
    latitude: rough(found.latitude), longitude: rough(found.longitude),
  }));
}

/** The weather there now, as `{ kind, at }`. */
export async function weatherAt($, { latitude, longitude }, now) {
  const { current } = await ask($, `${FORECAST}?latitude=${latitude}&longitude=${longitude}&current=weather_code,cloud_cover`);
  const kind = kindOf(current?.weather_code);
  if (!kind) throw new Error('no weather in the answer');
  return { kind, at: now };
}

/** What the last answer still says, or null if it is too old. */
export const known = (last, now) => (last && now - last.at < STALE && now >= last.at - MINUTE ? last.kind : null);

/** How long a shower of the café's own takes, and from when to when it can come, in minutes of the day. */
const [LONG, FIRST, LAST] = [14, 10 * 60, 22 * 60];
/** The minutes of the day at which it rains on the café: twice on some days, once on others. The same for the whole day. */
export function showersOf(now) {
  const date = new Date(now);
  let seed = (date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate()) >>> 0;
  const next = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) >>> 0;
    return (seed >>> 8) / 2 ** 24;
  };
  next();
  return Array.from({ length: next() < 0.5 ? 1 : 2 }, () => Math.floor(FIRST + next() * (LAST - FIRST - LONG)));
}
export function hasShower(now) {
  const date = new Date(now);
  const minute = date.getHours() * 60 + date.getMinutes();
  return showersOf(now).some((start) => minute >= start && minute < start + LONG);
}
/** In how many milliseconds a shower of the café begins or ends the next time, today. */
export function untilShower(now) {
  const date = new Date(now);
  const passed = (date.getHours() * 60 + date.getMinutes()) * MINUTE + (now % MINUTE);
  const times = showersOf(now).flatMap((start) => [start, start + LONG]).map((minute) => minute * MINUTE - passed).filter((ms) => ms > 0);
  return times.length ? Math.min(...times) : null;
}
