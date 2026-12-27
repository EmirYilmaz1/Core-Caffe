// The record player: slow, soft music in C that is made while it plays, so it never repeats
// and belongs to nobody else. No file, no library. All notes are from C major, so the piano
// of the café's own background sound (C, D, E, G, A) never clashes with them.

const RATE = 16000;
const TAU = 2 * Math.PI;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (name) => 440 * 2 ** ((NOTE[name[0]] + 12 * (Number(name[1]) + 1) - 69) / 12);

const CHORDS = {
  C: ['C2', 'E3', 'G3', 'B3', 'D4'], Am: ['A1', 'E3', 'G3', 'C4', 'E4'], F: ['F2', 'E3', 'A3', 'C4', 'G4'],
  G: ['G1', 'D3', 'G3', 'B3', 'E4'], Dm: ['D2', 'F3', 'A3', 'C4', 'E4'], Em: ['E2', 'D3', 'G3', 'B3', 'D4'],
};
/** Each record has its pace and its ways through the chords. All pieces of a record have the same length. */
export const RECORDS = {
  window: { bpm: 72, swing: 0.09, hasDrums: true, ways: ['F Em Am C', 'F Em Dm G', 'C Am Dm G', 'Am F C G', 'Dm G C Am'] },
  rain: { bpm: 66, swing: 0.11, hasDrums: true, ways: ['Am F C G', 'Am Dm F G', 'F C Dm Am', 'Dm Am F G'] },
  late: { bpm: 60, swing: 0.06, hasDrums: false, ways: ['C Am Dm G', 'F C Am G', 'C F Dm G', 'Am Em F G'] },
};
/** What the tune is made of, from low to high. */
const SCALE = ['G4', 'A4', 'C5', 'D5', 'E5', 'G5'];

/** Numbers by chance that are the same for the same seed. */
function chance(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Takes off what is higher than `cut`. It goes round twice, so that the end fits the beginning. */
function low(x, cut) {
  const k = 1 - Math.exp((-TAU * cut) / RATE);
  let [a, b] = [0, 0];
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < x.length; i++) {
      a += k * (x[i] - a);
      b += k * (a - b);
      if (round) x[i] = b;
    }
  }
  return x;
}

/**
 * Makes piece number `seed` of a record, seven or eight bars whose end runs into their beginning.
 * It stops at every `yield`, so that the café can do something else in between.
 * @returns the bytes of a mono WAV of 16 bits, below 1 MiB
 */
export function* piece(name, seed) {
  const { bpm, swing, hasDrums, ways } = RECORDS[name];
  const next = chance(seed + 1);
  const pick = (all) => all[Math.floor(next() * all.length)];
  const chords = `${pick(ways)} ${pick(ways)}`.split(' ').slice(0, bpm < 70 ? 7 : 8).map((chord) => CHORDS[chord]);
  const beat = 60 / bpm;
  const size = Math.round(chords.length * 4 * beat * RATE);
  const tracks = { keys: new Float32Array(size), bass: new Float32Array(size), drums: new Float32Array(size), lead: new Float32Array(size) };
  const kicks = [];

  /** Adds a sound of `seconds` at a beat. What goes past the end goes on at the beginning. */
  const put = (track, at, seconds, gain, sound) => {
    const late = Math.abs((at % 1) - 0.5) < 0.01 ? swing : 0;
    const start = Math.floor((at + late) * beat * RATE);
    const count = Math.floor(seconds * RATE);
    for (let i = 0; i < count; i++) track[(start + i) % size] += gain * sound(i / RATE);
  };
  /** An electric piano: a sine with a bell in it that fades quickly, and a slow tremble. */
  const key = (track, at, note, long, gain, bright) => {
    const [f, seconds, turn] = [TAU * hz(note), long * beat + 1.2, next() * 6];
    put(track, at, seconds, gain, (t) => {
      const phase = f * (t + 0.0033 * Math.sin(3.456 * t + turn) / TAU);
      const s = Math.sin(phase + 0.9 * bright * Math.exp(-3 * t) * Math.sin(phase)) + 0.12 * bright * Math.exp(-9 * t) * Math.sin(4 * phase);
      return s * Math.exp(-1.1 * t) * Math.min(1, t / 0.012, (seconds - t) / 1.2) * (1 + 0.12 * Math.sin(26.4 * t));
    });
  };
  const bass = (at, note, long, gain) => {
    const [f, seconds] = [TAU * hz(note), long * beat + 0.15];
    put(tracks.bass, at, seconds, gain, (t) => (Math.sin(f * t) + 0.34 * Math.sin(2 * f * t)) * Math.min(1, t / 0.015, (seconds - t) / 0.15) * Math.exp(-0.7 * t));
  };
  const noise = () => next() * 2 - 1;

  let step = 2;
  for (const [bar, [root, ...notes]] of chords.entries()) {
    const b = bar * 4;
    const again = pick([2.5, 2.5, 2]);
    notes.forEach((note, i) => {
      key(tracks.keys, b + i * 0.03, note, 2.4, 0.19, 1);
      key(tracks.keys, b + again + i * 0.02, note, 1.2, 0.1, 0.6);
    });
    bass(b, root, 1.7, 0.33);
    bass(b + again, root, 1.1, 0.26);
    if (hasDrums) {
      for (const [at, gain] of [[b, 0.55], [b + again, 0.42]]) {
        kicks.push(at);
        put(tracks.drums, at, 0.32, gain, (t) => Math.sin(TAU * (48 * t + 2.9 * (1 - Math.exp(-28 * t)))) * Math.exp(-13 * t) * Math.min(1, t / 0.003));
      }
      // A brush more than a stick.
      for (const at of [b + 1, b + 3]) put(tracks.drums, at, 0.26, 0.13, (t) => (noise() + 0.35 * Math.sin(1162 * t)) * Math.exp(-19 * t) * Math.min(1, t / 0.006));
      for (let at = 0; at < 4; at += 0.5) {
        let last = 0;
        put(tracks.drums, b + at, 0.07, (at % 1 ? 0.03 : 0.045) * (0.7 + next() * 0.4), (t) => { const n = noise(); const out = n - last; last = n; return out * Math.exp(-70 * t); });
      }
    }
    // Two or three notes that go up and down in small steps, and a bar of rest now and then.
    if (next() > 0.3) {
      let at = b + pick([0.5, 1, 1.5, 2]);
      for (let n = 1 + Math.floor(next() * 3); n > 0 && at < b + 4; n--) {
        step = Math.max(0, Math.min(SCALE.length - 1, step + pick([-2, -1, -1, 1, 1, 2])));
        const long = pick([1, 1, 1.5, 2]);
        key(tracks.lead, at, SCALE[step], long, 0.15, 0.5);
        at += long;
      }
    }
    yield;
  }

  const { keys, lead, drums } = tracks;
  const echo = lead.slice();
  [0.33, 0.11, 0.036].forEach((gain, k) => {
    const back = Math.floor((k + 1) * 0.75 * beat * RATE);
    for (let i = 0; i < size; i++) echo[(i + back) % size] += lead[i] * gain;
  });
  low(keys, 3000); yield;
  low(echo, 3400); low(tracks.bass, 700); yield;
  low(drums, 5600);
  // The dust on the record.
  const dust = new Float32Array(size);
  for (let i = 0; i < size; i++) dust[i] = noise() * 0.006;
  for (let n = (size / RATE) * 7; n > 0; n--) dust[Math.floor(next() * size)] += noise() * next() ** 3 * 0.5;
  low(dust, 4200); yield;
  // The room makes way for the kick.
  const room = new Float32Array(size).fill(1);
  for (const at of kicks) for (let i = 0, start = Math.floor(at * beat * RATE); i < 0.3 * RATE; i++) room[(start + i) % size] *= 1 - 0.28 * Math.exp((-11 * i) / RATE);
  let most = 0;
  for (let i = 0; i < size; i++) {
    keys[i] = (keys[i] * 0.95 + echo[i] + tracks.bass[i]) * room[i] + drums[i] + dust[i];
    most = Math.max(most, Math.abs(keys[i]));
  }
  yield;
  const file = new DataView(new ArrayBuffer(44 + size * 2));
  [0x52494646, 0x57415645, 0x666d7420, 0x64617461].forEach((word, i) => file.setUint32([0, 8, 12, 36][i], word));
  [[4, 36 + size * 2], [16, 16], [24, RATE], [28, RATE * 2], [40, size * 2]].forEach(([at, v]) => file.setUint32(at, v, true));
  [[20, 1], [22, 1], [32, 2], [34, 16]].forEach(([at, v]) => file.setUint16(at, v, true));
  const level = 0.5 / Math.tanh(1.5);
  for (let i = 0; i < size; i++) file.setInt16(44 + i * 2, Math.round(Math.tanh((keys[i] / most) * 1.5) * level * 32767), true);
  return new Uint8Array(file.buffer);
}
