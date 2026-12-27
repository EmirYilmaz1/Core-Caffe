// What the user has chosen for their café: the colours of the room, what the barista
// wears, the pet and its fur. The room is one set of drawings. Other colours are made
// by turning those of the soft furniture and the cupboards, and leave wood and light alone.

import { VIEWS } from './cinema.js';
import { t } from './language.js';

/**
 * `soft` is for the armchairs, the rug and the machine, `hard` for the cupboards, the sofa
 * and the small rug: a hue, and how much more colour and light than in the drawings.
 * `bubble` is the paper of the user's messages. The rest of a theme is in hooks/things.js.
 */
export const COLOURS = {
  terracotta: { name: 'Terracotta', dots: ['#d9866a', '#a9b48c'], bubble: '#a5542f' },
  matcha: { name: 'Matcha', dots: ['#a3b562', '#5f8059'], bubble: '#56713a', soft: [76, 0.55, -0.03], hard: [122, 1, -0.14] },
  ocean: { name: 'Ocean', dots: ['#5f9fc4', '#f0b98a'], bubble: '#2c6a8e', soft: [203, 0.6, -0.01], hard: [28, 2, 0.05] },
  lavender: { name: 'Lavender', dots: ['#a58cd0', '#d9a7bf'], bubble: '#6b51a0', soft: [262, 0.5, 0.03], hard: [335, 1.2, 0.05] },
  sakura: { name: 'Sakura', dots: ['#ee9fb4', '#9cc3b0'], bubble: '#b04768', soft: [345, 0.95, 0.08], hard: [155, 0.95, 0.04] },
  midnight: { name: 'Midnight', dots: ['#d9a13b', '#46557a'], bubble: '#33436b', soft: [38, 0.95, 0], hard: [222, 1.4, -0.2] },
  winter: { name: 'Winter', dots: ['#c4574a', '#4f7d63'], bubble: '#9c3b33', soft: [6, 0.95, -0.05], hard: [150, 1.1, -0.18] },
};

/**
 * Whole worlds around the café: colours like those above, with a place outside of their own, and the
 * `outfit` that suits them. `back` and `front` say whose things stand there, if they are not their own,
 * and `thing` what stands in the room all the time, see hooks/extras.js.
 */
export const THEMES = {
  newyear: { name: 'New Year', outfit: 'winter', bubble: '#8f2f45', soft: [350, 0.85, -0.12], hard: [41, 2, -0.02], back: 'winter', front: 'winter', thing: 'tree' },
  autumn: { name: 'Autumn', outfit: 'cap', bubble: '#96491f', soft: [24, 1.1, -0.06], hard: [62, 1.3, -0.12], front: 'terracotta', thing: 'pumpkins' },
  space: { name: 'Space', outfit: 'music', bubble: '#4b449a', soft: [248, 0.75, 0.02], hard: [186, 1.3, -0.06], front: 'midnight' },
  neon: { name: 'Neon city', outfit: 'night', bubble: '#9a3180', soft: [322, 0.85, 0], hard: [196, 1.6, -0.18], front: 'midnight' },
};

export const OUTFITS = {
  classic: { skin: '#c98d62', hair: '#2c2224', shirt: '#f7f0e2', apron: '#6f8a78', band: '#d8ac66' },
  cap: { skin: '#c98d62', hair: '#2c2224', shirt: '#e9d3ae', apron: '#7a4a33', cap: '#b9694c' },
  night: { skin: '#c98d62', hair: '#2c2224', shirt: '#33363f', apron: '#c9a25a', band: '#c9a25a' },
  music: { skin: '#c98d62', hair: '#2c2224', shirt: '#b7a3dc', apron: '#5b4a86', phones: '#f3ead8' },
  winter: { skin: '#c98d62', hair: '#2c2224', shirt: '#fbf7ef', apron: '#b8342f', cap: '#b8342f' },
};

/** How the one looks who the user talks to: Claude, in the first seat. What they wear is also in WEARS of hooks/life.ts. */
export const WEARS = { cap: '#b9694c', bow: '#c4574a', band: '#d8ac66', phones: '#f3ead8', none: null };
export const HAIRS = { chestnut: '#6e3a20', black: '#2c2224', copper: '#b8562c', blond: '#dcae5e', silver: '#b8b3ae', pink: '#e08fb0', blue: '#5a80bd' };
export const SHIRTS = { cream: '#efe0c4', terracotta: '#cf7d5c', mustard: '#dcae5e', sage: '#8da384', ocean: '#6f9cb8', lavender: '#a593cf', rose: '#dd93a5', charcoal: '#57525f' };
export const SKINS = { light: '#f7d3b5', peach: '#f0bd94', honey: '#d99e72', brown: '#a86f49', dark: '#74492f' };

/** The light, middle and dark of the fur, the stripes, and the paws with the tip of the tail and the muzzle. */
export const FURS = {
  ginger: { fur: ['#efab5c', '#dd9141', '#a85f28'], stripes: '#a85f28', paws: '#fbeedb' },
  black: { fur: ['#5a5458', '#37333a', '#1d1a20'], stripes: '#1d1a20', paws: '#e9e4df' },
  white: { fur: ['#fffaf0', '#f1e7d8', '#c9b8a2'], stripes: '#d8c8b2', paws: '#ffffff' },
  grey: { fur: ['#b5b8bf', '#8f949e', '#5f646e'], stripes: '#5f646e', paws: '#f2f0ec' },
  cocoa: { fur: ['#a4775a', '#7d543b', '#4d3022'], stripes: '#4d3022', paws: '#ead7c0' },
  cream: { fur: ['#f7e2bf', '#e8c795', '#b98f5c'], stripes: '#a9764a', paws: '#fffaf0' },
};

/** The pets, see hooks/pets.js, and the fur each has when it comes. Mocha is a name, so it is the same in every language. */
export const PETS = { cat: { name: 'Cat', fur: 'ginger' }, dog: { name: 'Dog', fur: 'cream' }, penguin: { name: 'Penguin', fur: 'black' }, bean: { name: 'Mocha', fur: 'cocoa' } };

/** Whole cafés, to begin with. Everything in them can be changed on its own afterwards. */
export const CAFES = {
  sunny: { name: 'Sunny corner', colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger' },
  cabin: { name: 'Winter cabin', colours: 'winter', outfit: 'winter', pet: 'penguin', fur: 'black' },
  night: { name: 'Night café', colours: 'midnight', outfit: 'night', pet: 'cat', fur: 'black' },
  seaside: { name: 'Seaside', colours: 'ocean', outfit: 'cap', pet: 'dog', fur: 'cream' },
  blossom: { name: 'Cherry blossom', colours: 'sakura', outfit: 'classic', pet: 'cat', fur: 'white' },
  tea: { name: 'Tea garden', colours: 'matcha', outfit: 'classic', pet: 'bean', fur: 'cocoa' },
  field: { name: 'Lavender field', colours: 'lavender', outfit: 'music', pet: 'cat', fur: 'grey' },
};
/** Every café has a version for the light and for the dark mode of the app. With `auto` the drawings follow it by themselves. */
export const MODES = { auto: { name: 'Automatic' }, light: { name: 'Light' }, dark: { name: 'Dark' } };

/** Do the lights go down while nobody types, and does the café show what day it is? */
export const SWITCH = { on: { name: 'On' }, off: { name: 'Off' } };

const chosen = { colours: 'terracotta', wear: 'cap', hair: 'chestnut', shirt: 'cream', skin: 'peach', outfit: 'classic', pet: 'cat', fur: 'ginger', mode: 'auto', cinema: 'on', view: 'whole', special: 'on' };
const ALL = { colours: { ...COLOURS, ...THEMES }, wear: WEARS, hair: HAIRS, shirt: SHIRTS, skin: SKINS, outfit: OUTFITS, pet: PETS, fur: FURS, mode: MODES, cinema: SWITCH, view: VIEWS, special: SWITCH };

/** Takes what is known of some choices, such as those kept from the last session. */
export function choose(choices) {
  const before = chosen.pet;
  // In an earlier version Claude was a boy with a cap or a girl with a bow.
  if (choices?.host === 'girl') choices = { wear: 'bow', ...choices };
  for (const [what, all] of Object.entries(ALL)) if (Object.hasOwn(all, choices?.[what] ?? '')) chosen[what] = choices[what];
  if (chosen.pet !== before && !choices.fur) chosen.fur = PETS[chosen.pet].fur;
  return { ...chosen };
}
export const design = () => chosen;
export const colours = () => ALL.colours[chosen.colours];
/** Whose drawings stand outside, and in front in the room: `{ from, isModelled, hasFine }`, see `THEMES`. */
export function thingsOf() {
  const { back = chosen.colours, front = chosen.colours } = colours();
  const of = (from) => ({ from, isModelled: Object.hasOwn(COLOURS, from), hasFine: Object.hasOwn(COLOURS, from) || from === 'autumn' });
  return { back: of(back), front: of(front) };
}
/** The look of Claude, with these choices or with those of the user. */
export const host = ({ wear = chosen.wear, hair = chosen.hair, shirt = chosen.shirt, skin = chosen.skin } = {}) => ({ skin: SKINS[skin], hair: HAIRS[hair], shirt: SHIRTS[shirt], ...(WEARS[wear] ? { [wear]: WEARS[wear] } : {}) });
/** Changes with the look of Claude. */
export const hostKey = () => ['wear', 'hair', 'shirt', 'skin'].map((what) => chosen[what]).join(' ');
export const outfit = () => OUTFITS[chosen.outfit];
export const fur = () => FURS[chosen.fur];
let isHeld = false;
/** Does the user sit at the quiet table? There one lamp burns, and the café around it is dark, silent and still. That is for now, and not kept. */
let isThere = false;
export const isQuiet = () => isThere;
export const sitQuietly = (isGoing) => { isThere = isGoing; };
/** Does nothing move? */
export const isCalm = () => isHeld || isQuiet();
/** Everything that `draw` draws stands still, for the café whose movements come from hooks/life.ts. */
export const still = (draw) => { const before = isHeld; isHeld = true; try { return draw(); } finally { isHeld = before; } };
/** The versions of the café to draw: `day` for the light mode, `night` for the dark one, or both. */
export const lights = () => ({ light: ['day'], dark: ['night'] })[chosen.mode] ?? ['day', 'night'];
/** A drawing of one version. If there are both, it shows only while the app has that mode, which no mod can ask for. */
export const shownIn = (svg, light) => (chosen.mode !== 'auto' ? svg : svg.replace(/^(<svg[^>]*>)([^]*)<\/svg>\s*$/, (_, head, body) => `${head}<style>@media (prefers-color-scheme:${light === 'day' ? 'dark' : 'light'}){.v{display:none}}</style><g class="v">${body}</g></svg>`));
/** A drawing without anything that moves. */
export const unmoved = (svg) => (svg.includes('<animate') ? svg.replace(/<(animate|animateTransform|animateMotion|set)\b[^>]*\/>/g, '').replaceAll('<g transform="scale(0)">', '<g>') : svg);
/** A drawing as the user wants it: as it is, or without anything that moves. */
export const settled = (svg) => (isCalm() ? unmoved(svg) : svg);
export const petName = () => t(PETS[chosen.pet].name);

function toHsl([r, g, b]) {
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [light, range] = [(most + least) / 2, most - least];
  if (!range) return [0, 0, light];
  const hue = most === r ? ((g - b) / range + 6) % 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return [hue * 60, range / (1 - Math.abs(2 * light - 1)), light];
}
function fromHsl([hue, colour, light]) {
  const range = colour * Math.min(light, 1 - light);
  return [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return light - range * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
}

const other = ([, colour, light], [hue, more, lighter]) => fromHsl([hue, Math.min(1, colour * more), Math.max(0, Math.min(1, light + lighter))]);

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** A drawing of the room in the colours of the user. The ids of its shapes say what they are, see art/vector.py. */
export function repaint(svg) {
  const { soft, hard } = colours();
  if (!soft) return svg;
  return svg.replace(/<linearGradient id="[sh]\d+".*?<\/linearGradient>|<(?:path|ellipse) id="[sh]\d+a?" fill="#[0-9a-f]{6}"/g, (shape) => {
    const to = /id="s/.test(shape) ? soft : hard;
    return shape.replace(/#[0-9a-f]{6}/g, (hex) => `#${other(toHsl(parse(hex)), to).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`);
  });
}

const tints = new Map();
/** A colour of the terracotta café in those that the user has chosen: `soft` or `hard`, see COLOURS. For the café of the terminal. */
export function tinted(hex, which) {
  const to = colours()[which];
  if (!to) return hex;
  const key = `${chosen.colours} ${which} ${hex}`;
  if (!tints.has(key)) tints.set(key, `#${other(toHsl(parse(hex)), to).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`);
  return tints.get(key);
}
