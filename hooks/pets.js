// The pet on the rug: a cat, a dog, a penguin, or Mocha, the coffee bean that Core Caffe
// has for a mascot. Asleep it breathes. Awake, because someone waits for the user, it sits up and
// looks around. Each is drawn around the point where it touches the floor.

import { fur as chosenFur, design, isCalm } from './design.js';
import { CAT, at as spot } from './plan.js';
import { HEART, move, wrap } from './scenery.js';

const fill = (fur) => `<radialGradient id="fur" cx=".6" cy=".28" r=".85"><stop stop-color="${fur[0]}"/><stop offset=".5" stop-color="${fur[1]}"/><stop offset="1" stop-color="${fur[2]}"/></radialGradient>`;
const ears = (colour, dx, dy) => [[-1, -26], [1, 26]].map(([side, angle]) => `<g transform="translate(${dx + side * 5.4} ${dy}) rotate(${angle * 0.6})"><path d="M-3.3 2.500L0-5.5 3.3 2.500Z" fill="${colour}" stroke="${colour}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-1.5 1.600L0-2.8 1.5 1.600Z" fill="#e8a58a"/></g>`);
const scale = (frames) => move('scale', frames);
const SHADE = '<radialGradient id="shade"><stop stop-color="#3b2113" stop-opacity=".45"/><stop offset=".6" stop-color="#3b2113" stop-opacity=".22"/><stop offset="1" stop-color="#3b2113" stop-opacity="0"/></radialGradient>';
/** What a drawing of a pet needs before it. */
export const SHADES = (coat) => fill(coat.fur) + SHADE;
const isDark = ({ fur }) => parseInt(fur[1].slice(1, 3), 16) < 90;
const breathing = (length, wide, high) => scale([[0, '1 1'], [length, `${wide} ${high}`], [length * 2, '1 1']]);

/** Two eyes that blink, `apart` from the middle, or two closed ones. */
function eyes(coat, open, apart, y, size = 1) {
  if (!open) return `<path d="M${-apart - 1.3} ${y + 0.8}q1.300 1.300 2.600 0M${apart - 1.3} ${y + 0.8}q1.300 1.300 2.600 0" fill="none" stroke="${isDark(coat) ? '#f0d9b0' : '#5a2f1a'}" stroke-width=".9" stroke-linecap="round"/>`;
  return [-apart, apart].map((x) => `<g transform="translate(${x} ${y}) scale(${size})"><g>${scale([[0, '1 1'], [2.7, '1 1'], [2.8, '1 .1'], [2.92, '1 1'], [5, '1 1']])}${isDark(coat) ? '<ellipse rx="1.9" ry="2.1" fill="#e9c25a"/>' : ''}<ellipse rx="1.3" ry="1.7" fill="#231714"/><circle cx=".4" cy="-.6" r=".45" fill="#fff"/></g></g>`).join('');
}

function cat(isAwake, coat) {
  const { fur, stripes: stripe, paws } = coat;
  const stripes = (d) => `<path d="${d}" fill="none" stroke="${stripe}" stroke-width="1.7" stroke-linecap="round" opacity=".75"/>`;
  const face = (open) => `<ellipse cy="2.6" rx="4.3" ry="3" fill="${paws}"/><path d="M-1 1.200h2l-1 1.200z" fill="#c8685a"/>${eyes(coat, open, 3.9, -1.2)}`;
  const twitch = (ear) => `<g>${move('rotate', [[0, 0], [4.6, 0], [4.7, -9], [4.82, 0], [4.94, -7], [5.08, 0], [8.4, 0]])}${ear}</g>`;
  if (isAwake) {
    const tail = `<g transform="translate(9 -4)"><g>${move('rotate', [[0, -8], [0.9, 14], [1.8, -8]])}<path d="M0 0C9 1 14-5 11-13" fill="none" stroke="${fur[1]}" stroke-width="5" stroke-linecap="round"/><path d="M11.3-10.500L11-13" stroke="${paws}" stroke-width="4.6" stroke-linecap="round"/></g></g>`;
    const [ear1, ear2] = ears(fur[1], 0, -8.5);
    const head = `<g transform="translate(-1 -25)"><g>${move('translate', [[0, '0 0'], [1.3, '-1.6 .3'], [2.6, '-1.6 .3'], [3.5, '1.8 0'], [5, '1.8 0'], [6, '0 0']])}${ear1}${twitch(ear2)}<ellipse rx="10" ry="8.8" fill="url(#fur)"/>${stripes('M-2.5-7.500v2.400M0-8v2.800M2.5-7.500v2.4')}${face(true)}</g></g>`;
    return `${tail}<g>${scale([[0, '1 1'], [1.1, '1.010 1.030'], [2.2, '1 1']])}<path d="M-10 0C-13-9-7-21 0-21S13-9 10 0Q0 3.5-10 0Z" fill="url(#fur)"/><path d="M-4.5-1C-5-8-3-14-1-14S3.5-8 3-1Z" fill="${paws}" opacity=".9"/><ellipse cx="-4.5" cy="0" rx="3.4" ry="2.2" fill="${paws}"/><ellipse cx="3.5" cy=".4" rx="3.4" ry="2.2" fill="${paws}"/></g>${head}`;
  }
  const [ear1, ear2] = ears(fur[1], 0, -7);
  return `<g>${scale([[0, '1 1'], [1.7, '1.012 1.055'], [3.6, '1 1']])}<path d="M-19-6C-20-17-8-22 3-21S21-13 19-5 6 4-4 3-18 1-19-6Z" fill="url(#fur)"/>${stripes('M-2-20.500q2 3 1.5 5.500M4-20.500q2 3 1.5 5.500M10-18.500q2 2.6 1.5 5')}</g>`
    + `<path d="M17-6C18 3 6 6-2 4.5" fill="none" stroke="${fur[1]}" stroke-width="5.6" stroke-linecap="round"/><g transform="translate(-2 4.5)"><g>${move('rotate', [[0, 0], [5.6, 0], [6, 14], [6.5, -4], [7, 0], [9.4, 0]])}<path d="M1 0Q-3 .3-5.5-1.5" fill="none" stroke="${paws}" stroke-width="5" stroke-linecap="round"/></g></g>`
    + `<g transform="translate(-10 -4.5)"><g>${move('translate', [[0, '0 0'], [1.7, '0 -.6'], [3.6, '0 0']])}${twitch(ear1)}${ear2}<ellipse rx="9.2" ry="7.6" fill="url(#fur)"/>${face(false)}</g></g>`;
}

function dog(isAwake, coat) {
  const { fur, stripes: patch, paws } = coat;
  const NOSE = '#2a1b18';
  const ear = (side, angle, frames) => `<g transform="translate(${side * 8.8} -5) scale(${side * 0.92} .92) rotate(${angle})"><g>${move('rotate', frames)}<path d="M-2.500-1.500C2-4 6.500-1 6.500 5 6.500 10 4 13 1.500 12-1.500 11-3 4-2.500-1.500Z" fill="${fur[2]}"/></g></g>`;
  const quiet = [[0, 0], [1.7, 1.5], [3.6, 0]];
  const muzzle = `<ellipse cy="3.600" rx="5.400" ry="4" fill="${paws}"/><ellipse cy="1.300" rx="2.100" ry="1.500" fill="${NOSE}"/>`;
  const spotted = `<ellipse cx="4.200" cy="-2" rx="3.700" ry="4" fill="${patch}" opacity=".7"/>`;
  if (isAwake) {
    const wag = `<g transform="translate(8 -4)"><g>${move('rotate', [[0, -16], [0.17, 16], [0.34, -16]])}<path d="M0 0C6 0 10-4 10-11" fill="none" stroke="${fur[1]}" stroke-width="5" stroke-linecap="round"/><path d="M10-9.500V-11" stroke="${paws}" stroke-width="4.600" stroke-linecap="round"/></g></g>`;
    const flap = [[0, 0], [0.3, -6], [0.6, 0]];
    const tongue = `<g transform="translate(.8 6)"><g>${scale([[0, '1 1'], [0.22, '1 1.300'], [0.44, '1 1']])}<path d="M-1.900 0h3.800v2.600a1.900 1.900 0 0 1-3.800 0z" fill="#e57f7c"/></g></g>`;
    const head = `<g transform="translate(-1 -26)"><g>${move('rotate', [[0, 0], [1.2, -9], [2.8, -9], [3.6, 7], [5.2, 7], [6, 0]])}<ellipse rx="10.400" ry="9.200" fill="url(#fur)"/>${spotted}${tongue}${muzzle}${eyes(coat, true, 4.1, -2.2, 1.1)}${ear(-1, 8, flap)}${ear(1, 8, flap)}</g></g>`;
    return `${wag}<g>${breathing(0.44, 1.008, 1.018)}<path d="M-11 0C-14-9-8-22 0-22S14-9 11 0Q0 3.500-11 0Z" fill="url(#fur)"/><path d="M-5-1C-6-9-4-16-1-16S4-9 3.500-1Z" fill="${paws}" opacity=".9"/><ellipse cx="-5" rx="3.800" ry="2.400" fill="${paws}"/><ellipse cx="4" cy=".4" rx="3.800" ry="2.400" fill="${paws}"/></g><path d="M-8.500-18.500Q-1-14 7-18.500" fill="none" stroke="#b8342f" stroke-width="2.600" stroke-linecap="round"/><circle cx="-1" cy="-14.800" r="1.900" fill="#e9c25a"/>${head}`;
  }
  const tail = `<g transform="translate(17 -6)"><g>${move('rotate', [[0, 0], [5, 0], [5.2, -14], [5.4, 4], [5.6, -14], [5.8, 4], [6, 0], [9.4, 0]])}<path d="M0 0C5 1 9-1 9-6" fill="none" stroke="${fur[1]}" stroke-width="4.800" stroke-linecap="round"/><path d="M9-5V-6" stroke="${paws}" stroke-width="4.400" stroke-linecap="round"/></g></g>`;
  const body = `<g>${breathing(1.8, 1.01, 1.05)}<path d="M-17-5C-18-15-7-19 4-18.500S21-13 20-5 8 3.500-4 3-16 1-17-5Z" fill="url(#fur)"/><path d="M1-18.500C8-19 16-15 18-10 13-6 3-8 1-18.500Z" fill="${patch}" opacity=".6"/><ellipse cx="13" cy="1.500" rx="5" ry="2.800" fill="${paws}"/></g>`;
  const front = `<ellipse cx="-17" cy="3.600" rx="4.600" ry="2.500" fill="${paws}"/><ellipse cx="-7" cy="4.600" rx="4.600" ry="2.500" fill="${paws}"/>`;
  return `${tail}${body}${front}<g transform="translate(-12 -4.500)"><g>${move('translate', [[0, '0 0'], [1.8, '0 -.6'], [3.6, '0 0']])}<ellipse rx="10" ry="8" fill="url(#fur)"/>${spotted}${muzzle}${eyes(coat, false, 4.1, -2.2)}${ear(-1, 14, quiet)}${ear(1, 14, quiet)}</g></g>`;
}

const ORANGE = '#f0983c', penguinFoot = `<ellipse cy="-.4" rx="3.700" ry="1.900" fill="${ORANGE}"/>`;
/** On its way `walks` moves its face to where it goes, and its feet are not part of it. The same goes for Mocha. */
function penguin(isAwake, coat, walks = null) {
  const { fur, paws } = coat;
  const face = `<path d="M0-3C-2.500-6.500-7.500-4-6.500.5-5.500 4.500-2 5.500 0 5.500S5.500 4.500 6.500.5C7.500-4 2.500-6.500 0-3Z" fill="${paws}"/><path d="M-2.200 1.600Q0 .2 2.200 1.600 1.200 4 0 4.200-1.200 4-2.200 1.600Z" fill="${ORANGE}"/>${[-5.2, 5.2].map((x) => `<ellipse cx="${x}" cy="2.200" rx="1.500" ry="1" fill="#f3a08c" opacity=".8"/>`).join('')}`;
  // The face is light on every coat, so the eyes are always dark.
  const eyesOf = (open) => eyes({ fur: ['', '#ffffff'] }, open, 3.5, -0.6, 1.05);
  const wing = (side, frames) => `<g transform="translate(${side * 8.4} -15) scale(${side} 1)"><g>${move('rotate', frames)}<path d="M-1.500 0C3-1 6 4 5.500 10 3 10.500 0 7-1.500 3Z" fill="${fur[2]}"/></g></g>`;
  if (isAwake) {
    const flap = walks === null ? [[0, -8], [0.16, -62], [0.32, -8], [0.48, -62], [0.64, -8], [2.6, -8]] : [[0, -30], [0.28, -38], [0.56, -30]];
    return `${walks === null ? [-4, 4].map((x) => `<g transform="translate(${x} 0)">${penguinFoot}</g>`).join('') : ''}<g>${walks === null ? move('rotate', [[0, -4], [0.65, 4], [1.3, -4]]) : ''}${wing(-1, flap)}${wing(1, flap)}<path d="M0-30C7.500-30 9.500-24 9.500-19 11.500-14 11-1.500 0-1.500S-11.500-14-9.500-19C-9.500-24-7.500-30 0-30Z" fill="url(#fur)"/><path d="M0-15.500C6-15.500 7.500-10 7-7 6.500-3.500 3.500-2.300 0-2.300S-6.500-3.500-7-7C-7.500-10-6-15.500 0-15.500Z" fill="${paws}"/><g transform="translate(0 -21.500)"><g>${walks ?? ''}${face}${eyesOf(true)}</g></g><path d="M-8.800-15Q0-11.500 8.800-15" fill="none" stroke="#c4453c" stroke-width="3" stroke-linecap="round"/><path d="M4.500-13.500L6-7.500" stroke="#c4453c" stroke-width="3" stroke-linecap="round"/></g>`;
  }
  return `<ellipse cx="17" cy="-1" rx="4" ry="1.900" transform="rotate(-24 17 -1)" fill="${ORANGE}"/><ellipse cx="14.500" cy="1.800" rx="4" ry="1.900" fill="${ORANGE}"/><g>${breathing(1.8, 1.012, 1.05)}<path d="M-12-6C-10-16 2-17 9-12.500 15-9 18-4 15-.5 11 3.500-6 4-11 2-14 1-13-3-12-6Z" fill="url(#fur)"/><path d="M-11 2C-6 4 11 3.500 15-.5 8 .8-4 .5-11-1.500Z" fill="${paws}"/><path d="M-1-9C5-10 10-6 12-2 7-1.500 1-3.500-1-9Z" fill="${fur[2]}"/></g>`
    + `<g transform="translate(-10 -6.500)"><g>${move('translate', [[0, '0 0'], [1.8, '0 -.6'], [3.6, '0 0']])}<path d="M6 5.500Q0 10-6.500 6.500" fill="none" stroke="#c4453c" stroke-width="3" stroke-linecap="round"/><ellipse rx="9" ry="8" fill="url(#fur)"/><g transform="translate(-1 1)">${face}${eyesOf(false)}</g></g></g>`;
}

function bean(isAwake, coat, walks = null) {
  const { fur, stripes: crease } = coat;
  const leaf = (angle, frames) => `<g transform="rotate(${angle})"><g>${move('rotate', frames)}<path d="M0 0C-4.500-3-4.500-9 0-12.500 4.500-9 4.500-3 0 0Z" fill="#7da35a"/><path d="M0-1V-10" stroke="#5a7d40" stroke-width=".8" stroke-linecap="round"/></g></g>`;
  const sprout = (length) => `<path d="M0 3Q-.5 0 0-1" fill="none" stroke="#5a7d40" stroke-width="1.800" stroke-linecap="round"/>${leaf(-48, [[0, -5], [length, 6], [length * 2, -5]])}${leaf(42, [[0, 6], [length, -4], [length * 2, 6]])}`;
  const cheeks = (y) => [-7.2, 7.2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="1.300" fill="#ec8a72" opacity=".75"/>`).join('');
  const smile = (y) => `<path d="M-1.700 ${y}q1.700 1.700 3.400 0" fill="none" stroke="${isDark(coat) ? '#f0d9b0' : '#4a2415'}" stroke-width="1" stroke-linecap="round"/>`;
  const limb = (d) => `<path d="${d}" fill="none" stroke="${fur[2]}" stroke-width="3.400" stroke-linecap="round"/>`;
  if (isAwake) {
    const wave = `<g transform="translate(10.500 -15)"><g>${move('rotate', [[0, 0], [0.25, -26], [0.5, 0], [0.75, -26], [1, 0], [3.2, 0]])}${limb('M0 0Q5-2 6.500-8')}</g></g>`;
    const swing = (side) => `<g transform="translate(${side * 10.5} -14)"><g>${move('rotate', [[0, 14], [0.28, -14], [0.56, 14]])}${limb(`M0 0Q${side * 4.5} 2 ${side * 4} 7`)}</g></g>`;
    return `${walks === null ? limb('M-4-3V0') + limb('M4-3V0') : ''}<g>${walks === null ? move('translate', [[0, '0 0'], [0.5, '0 -1.500'], [1, '0 0']]) + limb('M-10.500-14Q-15-12-14.500-7') + wave : swing(-1) + swing(1)}<g transform="translate(1 -31)">${sprout(0.8)}</g>`
      + `<path d="M0-31.500C9-31.500 13-23 12.500-15S6-1.500 0-1.500-12-7-12.500-15-9-31.500 0-31.500Z" fill="url(#fur)"/><path d="M1.500-31C-3.500-28.500 4.500-25.500-.5-22" fill="none" stroke="${crease}" stroke-width="2" stroke-linecap="round"/><g>${walks ?? ''}${eyes(coat, true, 4.6, -15, 1.45)}${cheeks(-11.2)}${smile(-11.5)}</g></g>`;
  }
  return `${limb('M10 0Q15 1 17-1')}${limb('M6 2Q11 4 14 3')}<g>${breathing(1.8, 1.012, 1.05)}<g transform="translate(-15 -13) rotate(-38)">${sprout(1.8)}</g>`
    + `<path d="M-17-8C-17-17-7-20 2-19S18-14 17.500-6 8 4-2 4-17 1-17-8Z" fill="url(#fur)"/><path d="M1-18.500C5-14.500 9-17.500 13-12.500" fill="none" stroke="${crease}" stroke-width="2" stroke-linecap="round"/><g transform="translate(-5.500 -5) rotate(-6)">${eyes(coat, false, 4.6, -1.6)}${cheeks(1.8)}${smile(1.4)}</g></g>`;
}

const DRAWN = { cat, dog, penguin, bean };

/** The pet that the user has chosen, or the one of that `kind`, with that `coat`. `jump` moves it up and down, and `above` is drawn over it. An `isBare` one is a part of another drawing. */
export function pet(isAwake, kind = design().pet, coat = chosenFur(), { place = CAT, jump = '', above = '', isBare = false } = {}) {
  const [x, y] = spot(...place, 0).map((v) => +v.toFixed(1));
  const drawn = `<ellipse cx="${x - 2}" cy="${y + 1}" rx="${isAwake ? 17 : 25}" ry="${isAwake ? 7 : 10}" fill="url(#shade)"/><g transform="translate(${x} ${y})"><g>${jump}${DRAWN[kind](isAwake, coat)}</g>${above}</g>`;
  return isBare ? drawn : wrap(`<defs>${SHADES(coat)}</defs>${drawn}`);
}

/** Four legs: where each foot is under the body of someone who looks to the left, and when in a round it takes its step. */
const legs = (coat, [front, back], wide) => [[front + 3, -2, 0.75, true], [back - 1.5, -2, 0.5, true], [front, 1, 0.25, false], [back, 1, 0, false]].map(([x, y, delay, isFar]) => ({
  home: [x, y], delay, isFar,
  art: `<path d="M0-1.500V-10" stroke="${coat.fur[isFar ? 2 : 1]}" stroke-width="${wide}" stroke-linecap="round"/><ellipse cx="-.8" cy="-.3" rx="${wide * 0.62}" ry="${wide * 0.42}" fill="${coat.paws}"/>${isFar ? `<ellipse cx="-.8" cy="-.3" rx="${wide * 0.62}" ry="${wide * 0.42}" fill="${coat.fur[2]}" opacity=".35"/>` : ''}`,
}));
const steps = (art) => [-4, 4].map((x, i) => ({ home: [x, 0], delay: i / 2, isFar: true, art }));
/**
 * What of each pet goes how when it walks, for hooks/walk.js: its `feet` move by themselves,
 * `behind`, `body(looks)` and `head` go along. Those with a `sway` lean from one foot to the other.
 */
export const walkers = {
  cat: (coat) => {
    const { fur, stripes, paws } = coat;
    const lines = (d) => `<path d="${d}" fill="none" stroke="${stripes}" stroke-width="1.700" stroke-linecap="round" opacity=".75"/>`;
    return {
      shade: 19, feet: legs(coat, [-8, 7.5], 5),
      behind: `<g transform="translate(11.500 -15)"><g>${move('rotate', [[0, -7], [0.6, 9], [1.2, -7]])}<path d="M0 0C8 1 10-6 6.500-14" fill="none" stroke="${fur[1]}" stroke-width="4.800" stroke-linecap="round"/><path d="M7.400-11.500L6.500-14" stroke="${paws}" stroke-width="4.400" stroke-linecap="round"/></g></g>`,
      body: () => `<path d="M-13.500-11C-14.500-18-8-20.500 0-20S14.500-19.500 14.500-11.500C14.500-6 8-5.500 0-5.500S-13-6-13.500-11Z" fill="url(#fur)"/>${lines('M-1-19.800q1.800 2.600 1.300 5.200M4.500-19.700q1.800 2.600 1.300 5.200M10-18.500q1.600 2.200 1.200 4.600')}`,
      head: `<g transform="translate(-12.500 -22)"><g>${move('translate', [[0, '0 0'], [0.15, '-.4 .5'], [0.3, '0 0']])}${ears(fur[1], 0, -7.6).join('')}<ellipse rx="9.600" ry="8.400" fill="url(#fur)"/>${lines('M-3.500-7v2.300M-1-7.600v2.700M1.500-7v2.300')}<g transform="translate(-1.600 0)"><ellipse cy="2.600" rx="4.300" ry="3" fill="${paws}"/><path d="M-1 1.200h2l-1 1.200z" fill="#c8685a"/>${eyes(coat, true, 3.9, -1.2)}</g></g></g>`,
    };
  },
  dog: (coat) => {
    const { fur, stripes, paws } = coat;
    const ear = (side, angle) => `<g transform="translate(${side * 8.4} -4.500) scale(${side * 0.9} .9) rotate(${angle})"><g>${move('rotate', [[0, 0], [0.15, -8], [0.3, 0]])}<path d="M-2.500-1.500C2-4 6.500-1 6.500 5 6.500 10 4 13 1.500 12-1.500 11-3 4-2.500-1.500Z" fill="${fur[2]}"/></g></g>`;
    return {
      shade: 20, feet: legs(coat, [-9, 8.5], 5.6),
      behind: `<g transform="translate(12 -16)"><g>${move('rotate', [[0, -12], [0.15, 14], [0.3, -12]])}<path d="M0 0C5 0 8-4 7.500-10" fill="none" stroke="${fur[1]}" stroke-width="4.800" stroke-linecap="round"/><path d="M7.700-8.500L7.500-10" stroke="${paws}" stroke-width="4.400" stroke-linecap="round"/></g></g>`,
      body: () => `<path d="M-14.500-12C-15.500-20-8-22 0-21.500S15.500-20.500 15.500-12.500C15.500-6.500 8-6 0-6S-14-6.500-14.500-12Z" fill="url(#fur)"/><path d="M1-21.300C8-22 14-19 15-14 10-11 2-13 1-21.300Z" fill="${stripes}" opacity=".6"/>`,
      head: `<path d="M-15.500-14.500Q-10-11-6-15" fill="none" stroke="#b8342f" stroke-width="2.600" stroke-linecap="round"/><g transform="translate(-13.500 -24)"><g>${move('translate', [[0, '0 0'], [0.15, '-.3 .6'], [0.3, '0 0']])}<ellipse rx="10" ry="8.800" fill="url(#fur)"/><ellipse cx="3" cy="-2" rx="3.700" ry="4" fill="${stripes}" opacity=".7"/><g transform="translate(-1.600 0)"><path d="M-1.900 6h3.800v2.600a1.900 1.900 0 0 1-3.800 0z" fill="#e57f7c"/><ellipse cy="3.600" rx="5.400" ry="4" fill="${paws}"/><ellipse cy="1.300" rx="2.100" ry="1.500" fill="#2a1b18"/>${eyes(coat, true, 4.1, -2.2, 1.1)}</g>${ear(-1, 10)}${ear(1, 6)}</g></g>`,
    };
  },
  penguin: (coat) => ({ shade: 15, sway: 6, feet: steps(penguinFoot), body: (looks) => penguin(true, coat, looks) }),
  bean: (coat) => ({ shade: 16, sway: 5, feet: steps(`<path d="M0-6V0" stroke="${coat.fur[2]}" stroke-width="3.400" stroke-linecap="round"/>`), body: (looks) => bean(true, coat, looks) }),
};

const slide = (values, more) => `<animateTransform attributeName="transform" type="translate" values="${values}" ${more}/>`;
const UP = '.2 .6 .4 1', DOWN = '.6 0 .8 .4';

/** Seconds that it takes to sit up, or to lie down again. */
const RISES = 0.5;
/** One pose and then another, from some second on: the first one goes while the second one takes its place, so that it does not jump. */
function changing(first, second, place, begin, isUp) {
  const [x, y] = spot(...place, 0).map((v) => +v.toFixed(1));
  const later = (seconds) => `begin="${(begin + seconds).toFixed(2)}s"`;
  const part = (markup, seen, [from, to], sizes) => `<g opacity="${seen[0]}"><animate attributeName="opacity" values="${seen.join(';')}" ${later(from)} dur="${(to - from).toFixed(2)}s" fill="freeze"/><g transform="translate(${x} ${y})"><g><animateTransform attributeName="transform" type="scale" values="${sizes.join(';')}" keyTimes="0;.6;1" ${later(0)} dur="${RISES}s" fill="freeze"/><g transform="translate(${-x} ${-y})">${markup}</g></g></g></g>`;
  return part(second, [0, 1], [0.06, 0.18], isUp ? ['1 .62', '1 1.05', '1 1'] : ['1 1.16', '1 .96', '1 1']) + part(first, [1, 0], [0.16, 0.32], isUp ? ['1 1', '1 1.1', '1 1.16'] : ['1 1', '1 .68', '1 .62']);
}

/** The pet where it was asleep and sits up, because somebody waits for the user, or lies down again. */
export function stirringPet(isAwake, place) {
  if (isCalm()) return pet(isAwake, undefined, undefined, { place });
  const pose = (how) => pet(how, undefined, undefined, { place, isBare: true });
  return wrap(`<defs>${SHADES(chosenFur())}</defs>${changing(pose(!isAwake), pose(isAwake), place, 0, isAwake)}`);
}

/** Seconds that the pet is happy when somebody clicks on it: it jumps for joy, and hearts go up. If it was asleep, it sits up before and lies down after it. */
export const JOY = 3.6;
export function happyPet(place, isAwake) {
  const isAsleep = !isAwake && !isCalm();
  const from = isAsleep ? 0.3 : 0;
  const jump = slide('0 0;0 -9;0 0;0 -6;0 0;0 0', `keyTimes="0;.09;.18;.25;.32;1" calcMode="spline" keySplines="${UP};${DOWN};${UP};${DOWN};0 0 1 1" begin="${from}s" dur="2.6s" fill="freeze"`);
  const hearts = [[-13, -36, 1, 0.1], [3, -44, 1.35, 0.35], [16, -34, 0.9, 0.7]].map(([dx, dy, size, begin]) => {
    const time = `begin="${(from + begin).toFixed(2)}s" dur="2.3s" fill="freeze"`;
    return `<g transform="translate(${dx} ${dy})"><g opacity="${isCalm() ? 1 : 0}"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.65;1" ${time}/>${slide('0 6;0 -16', time)}<path transform="scale(${size})" d="${HEART}" fill="#e0607a" stroke="#fffaf0" stroke-width="1"/></g></g>`;
  }).join('');
  if (!isAsleep) return pet(true, undefined, undefined, { place, jump, above: hearts });
  const [x, y] = spot(...place, 0).map((v) => +v.toFixed(1));
  const [lies, sits] = [false, true].map((how) => pet(how, undefined, undefined, { place, jump: how ? jump : '', isBare: true }));
  return wrap(`<defs>${SHADES(chosenFur())}</defs>${changing(changing(lies, sits, place, 0, true), lies, place, JOY - RISES - 0.05, false)}<g transform="translate(${x} ${y})">${hearts}</g>`);
}
