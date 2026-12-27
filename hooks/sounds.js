// How the café sounds. The desktop app makes these itself from tones and noise, once the
// user turns on sound with the speaker button at the top of the session.

/** In every café: the room, people who talk far away, a piano in the next room, and cups on saucers. */
const ROOM = [
  { wave: 'brown', drone: true, gain: 0.12, filter: { type: 'lowpass', hz: 420 }, tremolo: { hz: 0.07, depth: 0.25 } },
  { wave: 'pink', drone: true, gain: 0.03, filter: { type: 'bandpass', hz: 480, to: 850 }, tremolo: { hz: 2.3, depth: 0.35 } },
  { wave: 'triangle', notes: ['C4', 'E4', 'G4', 'A4', 'D4', 'E5', 'G3'], scatter: 0.28, gain: 0.07, attack: 0.03, release: 3.2, filter: { type: 'lowpass', hz: 900 } },
  { wave: 'sine', notes: ['C3', 'G2', 'A2', 'F2'], scatter: 0.1, gain: 0.08, attack: 0.3, release: 3.6 },
  { wave: 'bell', notes: ['E6', 'G6', 'A6', 'B6', 'D7'], scatter: 0.07, gain: 0.03, release: 0.35, pan: -0.45 },
];

// What one hears from outside, through the walls: never louder than the room.
/** Small birds: short whistles that go up or down. */
const birds = (often = 0.22, pan = 0.4) => ({ wave: 'sine', notes: [2350, 2600, 2900, 3150, 3500], scatter: often, glide: 4, gain: 0.02, attack: 0.02, release: 0.13, pan });
const crickets = (gain = 0.014) => ({ wave: 'sine', notes: [4150, 4210], drone: true, gain, tremolo: { hz: 17, depth: 1 }, pan: 0.5 });
const breeze = (gain, hz = 500, to = 900) => ({ wave: 'pink', drone: true, gain, filter: { type: 'bandpass', hz, to }, tremolo: { hz: 0.06, depth: 0.7 } });
const chimes = (often, gain = 0.03) => ({ wave: 'bell', notes: ['D5', 'F5', 'G5', 'A5', 'C6', 'D6'], scatter: often, gain, release: 2.6, pan: 0.45 });
const waves = (gain, hz) => ({ wave: 'white', drone: true, gain, filter: { type: 'lowpass', hz, to: hz * 2 }, tremolo: { hz: 0.1, depth: 0.85 } });

/** What each theme has of its own, by day and by night. */
const OUTSIDE = {
  terracotta: { day: [birds(), breeze(0.02)], night: [crickets(), breeze(0.015)] },
  // The wind around the house, and the fire that keeps it out
  winter: {
    day: [breeze(0.07, 260, 620), { wave: 'crackle', drone: true, gain: 0.035, filter: { type: 'lowpass', hz: 2600 }, pan: -0.3 }],
    night: [breeze(0.1, 180, 520), { wave: 'crackle', drone: true, gain: 0.05, filter: { type: 'lowpass', hz: 2200 }, pan: -0.3 }, { wave: 'bell', notes: ['G5', 'C6', 'E6'], scatter: 0.03, gain: 0.02, release: 3, pan: 0.5 }],
  },
  // A small stream, and a bamboo pipe that knocks on a stone
  matcha: {
    day: [{ wave: 'white', drone: true, gain: 0.016, filter: { type: 'bandpass', hz: 1100, to: 1700 }, tremolo: { hz: 3.1, depth: 0.4 }, pan: 0.4 }, { wave: 'triangle', notes: ['A4', 'B4'], scatter: 0.05, glide: -5, gain: 0.05, release: 0.12, pan: 0.45 }, birds(0.12)],
    night: [{ wave: 'white', drone: true, gain: 0.014, filter: { type: 'bandpass', hz: 900, to: 1400 }, tremolo: { hz: 2.7, depth: 0.4 }, pan: 0.4 }, { wave: 'triangle', notes: ['G4', 'A4'], scatter: 0.04, glide: -5, gain: 0.045, release: 0.12, pan: 0.45 }, crickets(0.01)],
  },
  // The sea, with gulls by day and a ship far away by night
  ocean: {
    day: [waves(0.075, 480), { wave: 'triangle', notes: [1150, 1300, 1420], scatter: 0.07, glide: -5, gain: 0.018, attack: 0.05, release: 0.45, pan: 0.5 }],
    night: [waves(0.085, 340), { wave: 'sine', notes: ['D2', 'E2'], scatter: 0.02, gain: 0.07, attack: 0.8, release: 3.6, pan: 0.6 }],
  },
  // Bees over the lavender
  lavender: { day: [{ wave: 'triangle', notes: [196, 203], drone: true, gain: 0.01, tremolo: { hz: 0.23, depth: 1 }, pan: 0.5 }, birds(0.15), breeze(0.025)], night: [crickets(0.012), breeze(0.02), chimes(0.03, 0.02)] },
  sakura: { day: [chimes(0.16), breeze(0.03, 700, 1300), birds(0.1)], night: [chimes(0.09, 0.025), breeze(0.025, 500, 900), crickets(0.007)] },
  // Snow, and bells far away
  newyear: { day: [breeze(0.05, 260, 620), chimes(0.12, 0.022)], night: [breeze(0.06, 180, 520), { wave: 'crackle', drone: true, gain: 0.04, filter: { type: 'lowpass', hz: 2200 }, pan: -0.3 }, chimes(0.2, 0.026)] },
  // Dry leaves, and a fire
  autumn: { day: [breeze(0.05, 700, 1500), birds(0.09)], night: [breeze(0.04, 400, 900), { wave: 'crackle', drone: true, gain: 0.04, filter: { type: 'lowpass', hz: 2400 }, pan: -0.3 }, crickets(0.007)] },
  // A deep hum, and signals from far out
  space: {
    day: [{ wave: 'sine', notes: ['C2', 'G2'], drone: true, gain: 0.05, tremolo: { hz: 0.08, depth: 0.6 } }, { wave: 'sine', notes: ['C6', 'E6', 'G6'], scatter: 0.05, gain: 0.014, attack: 0.06, release: 2.4, pan: 0.5 }],
    night: [{ wave: 'sine', notes: ['A1', 'E2'], drone: true, gain: 0.055, tremolo: { hz: 0.06, depth: 0.6 } }, { wave: 'sine', notes: ['A5', 'E6', 'B5'], scatter: 0.05, gain: 0.014, attack: 0.08, release: 3, pan: 0.5 }],
  },
  // The streets below, and rain on the roofs at night
  neon: {
    day: [{ wave: 'brown', drone: true, gain: 0.07, filter: { type: 'lowpass', hz: 260 }, tremolo: { hz: 0.09, depth: 0.5 } }, breeze(0.02)],
    night: [{ wave: 'brown', drone: true, gain: 0.06, filter: { type: 'lowpass', hz: 220 }, tremolo: { hz: 0.08, depth: 0.5 } }, { wave: 'white', drone: true, gain: 0.02, filter: { type: 'bandpass', hz: 2400, to: 3600 }, tremolo: { hz: 0.2, depth: 0.3 } }, { wave: 'crackle', drone: true, gain: 0.03, filter: { type: 'lowpass', hz: 3400 }, pan: 0.4 }],
  },
  // An owl in the wood
  midnight: { day: [breeze(0.03, 400, 700), birds(0.08)], night: [crickets(0.012), breeze(0.025, 300, 600), { wave: 'sine', notes: ['G4', 'F#4'], scatter: 0.04, glide: -2, gain: 0.035, attack: 0.09, release: 0.7, pan: 0.6 }] },
};

/** A theme cannot go without anything, and this is what nobody hears. */
export const SILENCE = { cues: { ask: { layers: [{ wave: 'sine', notes: ['C4'], gain: 0 }] } } };

const CUES = {
  // The bell on the counter
  done: { reverb: 0.3, layers: [{ wave: 'bell', notes: ['G5', 'C6'], step: 0.13, gain: 0.26, release: 1.3 }] },
  // Somebody raises a hand
  ask: { reverb: 0.2, layers: [{ wave: 'bell', notes: ['E5', 'A5', 'E5', 'A5'], step: 0.16, gain: 0.24, release: 0.6 }] },
  error: { reverb: 0.2, layers: [{ wave: 'triangle', notes: ['G4', 'E4'], step: 0.2, gain: 0.22, release: 0.7 }] },
  // A cup on wood
  send: { layers: [{ wave: 'sine', notes: ['D4'], gain: 0.18, release: 0.09, glide: -7 }, { wave: 'bell', notes: ['B6'], gain: 0.04, release: 0.2 }] },
  // Keys, softly, as one hears them from the next table
  tool: { layers: [{ wave: 'triangle', notes: ['C4', 'A3', 'B3'], step: 0.085, gain: 0.05, attack: 0.002, release: 0.03, filter: { type: 'lowpass', hz: 1500 } }] },
  // A finger on a glass, higher on the right
  click: { reverb: 0.3, layers: [{ wave: 'bell', notes: ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'], gain: 0.07, release: 0.7 }] },
};

/**
 * The sound of a café with this theme, by `day` or by `night`.
 * `isRaining` is about the weather outside.
 * @returns {import('claude-code').ThemeSound}
 */
export const soundOf = (theme, light, isRaining = false) => ({ ambience: { reverb: 0.35, layers: [...ROOM, ...(isRaining ? inRain(OUTSIDE[theme][light]) : OUTSIDE[theme][light])] }, cues: CUES });
/** Birds, crickets and a light wind are silent in the rain, and one hears the drops on the window. */
const inRain = (layers) => [...layers.filter((layer) => ![birds().notes, crickets().notes].some((notes) => String(notes) === String(layer.notes)) && layer.wave !== 'pink'), { wave: 'crackle', drone: true, gain: 0.03, filter: { type: 'lowpass', hz: 3000 }, pan: 0.4 }];
