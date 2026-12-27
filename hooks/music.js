// The record player: it makes a piece while the last one plays, so that the music never
// repeats for long. See hooks/records.js for the music itself.

import { piece, RECORDS } from './records.js';
import { base64 } from './pixels.js';

const RATE = 16000;
/** How often one hears a piece before the next one. Its end runs into its beginning. */
const ROUNDS = 2;

export const isRecord = (name) => Object.hasOwn(RECORDS, name ?? '');

/** Makes a piece in small steps, with time for everything else in between. */
async function made($, name, seed) {
  const steps = piece(name, seed);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
    await pause($, 0);
  }
}
function pause($, ms) {
  return new Promise((resolve) => { $.clock.after(ms, resolve); });
}

export class Music {
  /** The record that plays, or null. */
  name = null;
  run = 0;
  sounding = null;

  stop() {
    this.run += 1;
    this.name = null;
    this.sounding?.abort();
    this.sounding = null;
  }
}

/** Puts a record on. The music begins as soon as the first piece is made. Claude Code follows `$` only through functions like this one, not through methods. */
export async function play($, music, name) {
  music.stop();
  music.name = name;
  const mine = music.run;
  let seed = Math.floor(await $.clock.now()) % 1e6;
  let next = await made($, name, seed);
  while (mine === music.run) {
    const before = music.sounding;
    music.sounding = new AbortController();
    $.audio.play({ base64: base64(next), mime: 'audio/wav' }, { shouldLoop: true, gain: 0.5, signal: music.sounding.signal }).catch(() => {});
    before?.abort();
    const seconds = (next.length - 44) / 2 / RATE;
    const began = await $.clock.now();
    seed += 1;
    next = await made($, name, seed);
    await pause($, Math.max(0, seconds * ROUNDS * 1000 - ((await $.clock.now()) - began)));
  }
}
