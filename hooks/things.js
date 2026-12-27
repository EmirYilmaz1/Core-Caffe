// What each theme looks like by day, for the light mode of the app, and by night, for the
// dark one: the ground, the sky, what flies, falls or shines there, and the light on the
// trees. The trees and what stands on the table are assets/things-<theme>-<side>.svg,
// which art/cafe.py models and art/vector.py draws.

import { blend } from './rig.js';
import { dots, isBrief, move, wrap } from './scenery.js';

/** The corners of the picture above the walls, where one sees the sky. */
const [LEFT, RIGHT] = [[0, 0, 330, 250], [640, 0, 1030, 290]];
const n = (v) => +v.toFixed(1);
const loop = (name, values, seconds, delay = 0) => `<animate attributeName="${name}" values="${values.join(';')}" dur="${seconds}s" begin="${-delay}s" repeatCount="indefinite"/>`;
const glowFill = (id, colour, most = 0.9) => `<radialGradient id="${id}"><stop stop-color="${colour}" stop-opacity="${most}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`;
const part = (name, box, body, defs = '') => ({ name, box, svg: wrap(`${defs && `<defs>${defs}</defs>`}${body}`) });
const around = (x, y, r) => [x - r, y - r, x + r, y + r];

const sun = ([x, y], colour, light) => {
  return part('sun', around(x, y, 72), `<circle cx="${x}" cy="${y}" r="70" fill="url(#sun)">${loop('opacity', [0.75, 1, 0.75], 9)}</circle><circle cx="${x}" cy="${y}" r="25" fill="${colour}"/>`, glowFill('sun', light, 0.75));
};
const fullMoon = ([x, y], colour, light, r = 25) => {
  const spots = [[-0.35, -0.2, 0.2], [0.25, 0.3, 0.26], [0.3, -0.4, 0.13], [-0.15, 0.45, 0.1]].map(([a, b, c]) => `<circle cx="${n(x + a * r)}" cy="${n(y + b * r)}" r="${n(c * r)}"/>`).join('');
  return part('moon', around(x, y, 72), `<circle cx="${x}" cy="${y}" r="70" fill="url(#moon)">${loop('opacity', [0.7, 1, 0.7], 11)}</circle><circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/><g fill="${blend(colour, '#7a5a70', 0.28)}" opacity="0.6">${spots}</g>`, glowFill('moon', light, 0.6));
};
const crescent = ([x, y], colour, light, strength = 1) => {
  return part('moon', around(x, y, 62), `<g opacity="${strength}"><circle cx="${x}" cy="${y}" r="60" fill="url(#moon)"/><path d="M${x + 6} ${y - 24}A26 26 0 1 0 ${x + 26} ${y + 12} 21 21 0 1 1 ${x + 6} ${y - 24}Z" fill="${colour}"/></g>`, glowFill('moon', light, 0.35));
};

const STARS = [[24, 40], [62, 92], [96, 22], [150, 40], [196, 86], [236, 30], [300, 58], [330, 18], [600, 30], [642, 62], [712, 26], [790, 84], [846, 26], [872, 118], [1008, 26], [1002, 132]];
const twinkle = ([x, y], i) => `<circle cx="${x}" cy="${y}" r="${n(1.1 + (i % 3) * 0.45)}" opacity="0.8">${i % 2 ? loop('opacity', [0.9, 0.3, 0.9], 3 + (i % 4), i) : ''}</circle>`;
const stars = (count = 16, colour = '#fff6d8') => isBrief() ? [part('stars', [14, 8, 1020, 140], [0, 1, 2].map((k) => { const some = [...STARS.slice(0, count / 2), ...STARS.slice(8, 8 + count / 2)].filter((_, i) => i % 3 === k); return `<g opacity=".85">${k ? loop('opacity', [0.9, 0.3, 0.9], 3 + k * 1.3, k) : ''}${dots(some, 2 + k * 0.8, ` stroke="${colour}"`)}</g>`; }).join(''))] : [STARS.slice(0, 8), STARS.slice(8)].map((some, i) => part(`stars-${i}`, i ? [590, 8, 1020, 140] : [14, 8, 340, 104], `<g fill="${colour}">${some.slice(0, count / 2).map(twinkle).join('')}</g>`));

/** Clouds that hardly move. */
const clouds = (colour, places = [[62, 50, 0.85], [842, 36, 0.6]]) => places.map(([x, y, size], i) => part(`cloud-${i}`, [x - 62 * size, y - 34 * size, x + 82 * size, y + 20 * size],
  `<g>${move('translate', [[0, '0 0'], [30, '16 0'], [60, '0 0']], i * 17)}<path transform="translate(${x} ${y}) scale(${size})" d="M-42 12a13 13 0 0 1 2-26 20 20 0 0 1 36-9 16 16 0 0 1 26 9 13 13 0 0 1 8 26Z" fill="${colour}" opacity="0.8"/></g>`));

const leaf = (colour) => `<path d="M-3.500 0Q0-3 3.500 0 0 3-3.500 0Z" fill="${colour}"/>`;
/** Something that falls slowly and sways, `i` of those in a corner. */
function falling(draw, turn, [left, top, right, bottom], i, count) {
  const x = left + ((i + 0.5) / count) * (right - left - 24);
  const long = 9 + ((i * 5) % 4) * 1.5;
  const at = (share, sway) => `${n(x + sway)} ${n(top - 8 + share * (bottom - top + 16))}`;
  const spin = turn ? `<animateTransform attributeName="transform" type="rotate" values="${i * 40};${i * 40 + turn};${i * 40}" dur="${n(long * 0.6)}s" repeatCount="indefinite"/>` : '';
  // `transform` is where it is when nothing moves.
  return `<g transform="translate(${at(((i * 37) % 100) / 100, 8)})"><animateTransform attributeName="transform" type="translate" values="${[0, 14, 4, 20, 10].map((sway, k) => at(k / 4, sway)).join(';')}" dur="${long}s" begin="-${n((i * 3.7) % long)}s" repeatCount="indefinite"/><g transform="rotate(${i * 40})">${spin}${draw(i)}</g></g>`;
}
const fall = (count, draw, turn = 0) => [LEFT, RIGHT].map((box, k) => part(`fall-${k}`, box, Array.from({ length: count }, (_, i) => falling(draw, turn, box, i, count)).join('')));
/** Thin threads of rain, slow for rain, that keep to the sky and the garden. */
const rain = (colour) => [LEFT, RIGHT].map(([left, top, right, bottom], k) => part(`fall-${k}`, [left, top, right, bottom], `<g stroke="${colour}" stroke-width="1.300" stroke-linecap="round">${Array.from({ length: 14 }, (_, i) => {
  const x = left + 14 + ((i * 0.618) % 1) * (right - left - 28);
  // The walls rise towards the middle of the café.
  const end = top - 10 + (k ? 0.34 : 0.4) * (bottom - top) + ((k ? x - left : right - x) / (right - left)) * (bottom - top) * 0.55;
  const long = 1.5 + (i % 4) * 0.3;
  return `<g opacity="0">${loop('opacity', [0, 0.65, 0.65, 0], long, i * 0.71)}<path d="M0 0l-3 12"><animateTransform attributeName="transform" type="translate" values="${n(x)} ${top - 12};${n(x - (end - top) * 0.25)} ${n(end)}" dur="${long}s" begin="-${n(i * 0.71)}s" repeatCount="indefinite"/></path></g>`;
}).join('')}</g>`));
const snow = (count, colour) => fall(count, (i) => `<circle r="${n(1.5 + (i % 3) * 0.6)}" fill="${colour}"/>`);
const leaves = (count, colours) => fall(count, (i) => leaf(colours[i % colours.length]), 200);

/** Small lights that wander among the trees. */
const fireflies = (colour, places) => places.map(([x, y], i) => part(`firefly-${i}`, [x - 24, y - 24, x + 34, y + 24],
  `<g transform="translate(${x} ${y})">${move('translate', [[0, `${x} ${y}`], [3, `${x + 14} ${y - 10}`], [6, `${x + 20} ${y + 6}`], [9, `${x + 4} ${y + 10}`], [12, `${x} ${y}`]], i * 2.3)}<g>${loop('opacity', [0.15, 1, 0.5, 1, 0.15], 3.4 + (i % 3), i)}<circle r="8" fill="url(#fly)"/><circle r="1.500" fill="#fffbe0"/></g></g>`, glowFill('fly', colour)));

const butterflies = (colours, places) => places.map(([x, y], i) => part(`butterfly-${i}`, [x - 18, y - 30, x + 52, y + 24],
  `<g transform="translate(${x} ${y})">${move('translate', [[0, `${x} ${y}`], [2, `${x + 14} ${y - 14}`], [4, `${x + 30} ${y - 4}`], [6, `${x + 18} ${y + 8}`], [8, `${x} ${y}`]], i * 3)}<g><animateTransform attributeName="transform" type="scale" values="1 1;0.3 1;1 1" dur="0.45s" repeatCount="indefinite"/><path transform="scale(1.500)" d="M0 0C-3-8-10-7-8-1-9 3-4 6 0 1 4 6 9 3 8-1 10-7 3-8 0 0Z" fill="${colours[i % colours.length]}"/></g><path d="M0-4.500V5" stroke="#5a4038" stroke-width="1.600" stroke-linecap="round"/></g>`));

const gulls = (colour) => part('gulls', [370, 6, 440, 54], [[388, 34, 0], [408, 22, 1]].map(([x, y, i]) => `<g transform="translate(${x} ${y})">${move('translate', [[0, `${x} ${y}`], [4, `${x + 16} ${y - 8}`], [8, `${x} ${y}`]], i * 2)}<path d="M-9-3Q-4-7 0 0 4-7 9-3" fill="none" stroke="${colour}" stroke-width="1.800" stroke-linecap="round"/></g>`).join(''));

/** Light on or in the trees: it flickers a little. */
const glows = (name, colour, places, most = 0.8) => places.map(([x, y, r], i) => part(`${name}-${i}`, around(x, y, r), `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g)">${loop('opacity', [1, 0.72, 0.95, 0.65, 1], 5 + (i % 3), i * 1.3)}</circle>`, glowFill('g', colour, most)));
/** Small coloured lamps, in the box of a tree each. */
const lamps = (trees) => isBrief() ? [part('lamps', [80, 80, 780, 230], [0, 1, 2].map((k) => `<g>${loop('opacity', [1, 0.45, 1], 2.4 + k * 0.7, k)}${trees.flat().filter((_, i) => i % 3 === k).map(([x, y, colour]) => `<use href="#fir" x="${x}" y="${y}" fill="${colour}"/>`).join('')}</g>`).join(''), '<g id="fir"><circle r="6" opacity=".28"/><circle r="2"/><circle r="1.3" fill="#fff" opacity=".6"/></g>')] : trees.map((points, k) => {
  const [xs, ys] = [0, 1].map((i) => points.map((point) => point[i]));
  return part(`lamps-${k}`, [Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) + 8, Math.max(...ys) + 8], points.map(([x, y, colour], i) => `<g>${loop('opacity', [1, 0.45, 1], 2.4 + (i % 4) * 0.6, i * 0.7)}<circle cx="${x}" cy="${y}" r="6" fill="${colour}" opacity="0.28"/><circle cx="${x}" cy="${y}" r="2" fill="${blend(colour, '#ffffff', 0.45)}"/></g>`).join(''));
});
/** Paper lanterns on a string. */
const lanterns = (places) => isBrief() ? [part('lantern', [0, 40, 1030, 300], [...new Set(places.map(([, , colour = '#ff9a6a']) => colour))].map((colour, k) => {
  const [first, ...rest] = places.filter(([, , own = '#ff9a6a']) => own === colour);
  const lantern = `<g id="lantern${k}">${move('rotate', [[0, -4], [2.6, 4], [5.2, -4]], k)}<circle cy="20" r="27" fill="url(#lit)"/><path d="M0-2v12" stroke="#4a2c2a"/><ellipse cy="20" rx="8.5" ry="10" fill="${blend(colour, '#fff2d0', 0.45)}"/><path d="M-8 17h16M-8 23h16" stroke="${colour}"/><path d="M-4 10h8M-4 30h8" stroke="#5a3230" stroke-width="2"/></g>`;
  return `<g transform="translate(${first[0]} ${first[1] - 20})">${lantern}</g>${rest.map(([x, y]) => `<use href="#lantern${k}" x="${x}" y="${y - 20}"/>`).join('')}`;
}).join(''), glowFill('lit', '#ffa868', 0.7))] : places.map(([x, y, colour = '#ff9a6a'], i) => part(`lantern-${i}`, [x - 28, y - 30, x + 28, y + 34],
  `<g>${move('rotate', [[0, `-3 ${x} ${y - 20}`], [2.6, `3 ${x} ${y - 20}`], [5.2, `-3 ${x} ${y - 20}`]], i)}<circle cx="${x}" cy="${y}" r="27" fill="url(#lit)"/><path d="M${x} ${y - 22}v12" stroke="#4a2c2a" stroke-width="1"/><ellipse cx="${x}" cy="${y}" rx="8.500" ry="10" fill="${blend(colour, '#fff2d0', 0.45)}"/><path d="M${x - 8} ${y - 3}h16M${x - 8} ${y + 3}h16" stroke="${colour}" stroke-width="1"/><path d="M${x - 4} ${y - 10}h8M${x - 4} ${y + 10}h8" stroke="#5a3230" stroke-width="2"/></g>`, glowFill('lit', colour, 0.7)));

/** Northern lights: curtains of light that breathe. They end in points and fade upwards, so nobody sees where they are cut. */
const aurora = () => [
  ['M-190 60C-60 100 40 20 150 62S330 96 430 30C330 40 250-20 150-26S-60 10-190 60Z', 'north', [-196, -40, 436, 110], 0],
  ['M590 22C700 78 800 36 900 74S1100 92 1230 50C1100 20 1000-10 900-22S700-30 590 22Z', 'north', [584, -40, 1236, 110], 5],
  ['M-120 104C0 124 90 66 190 92S300 104 350 74C290 72 250 46 190 40S0 60-120 104Z', 'west', [-126, 20, 356, 124], 8],
  ['M700 70C800 112 900 84 980 108S1120 122 1190 96C1120 84 1050 62 980 56S800 40 700 70Z', 'west', [694, 30, 1196, 130], 3],
].map(([curtain, fill, box, delay], k) => part(`aurora-${k}`, box, `<path d="${curtain}" fill="url(#${fill})">${loop('opacity', [0.55, 1, 0.55], 13 + k * 2, delay)}</path>`,
  '<linearGradient id="north" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8a6be0" stop-opacity="0"/><stop offset="0.6" stop-color="#5fd6b0" stop-opacity="0.3"/><stop offset="0.9" stop-color="#8ff0c0" stop-opacity="0.6"/><stop offset="1" stop-color="#c8ffe0" stop-opacity="0.15"/></linearGradient><linearGradient id="west" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a07be8" stop-opacity="0"/><stop offset="0.8" stop-color="#a07be8" stop-opacity="0.4"/><stop offset="1" stop-color="#62d8c4" stop-opacity="0.1"/></linearGradient>'));

/** The beam of the lighthouse goes round: wide to one side, gone, wide to the other. */
const LAMP = [755, 88];
const beam = () => {
  const [x, y] = LAMP;
  const ray = (side, delay) => `<g transform="translate(${x} ${y})"><g opacity="0">${loop('opacity', [0, 0.85, 0, 0, 0], 8, delay)}<path d="M0 0L${side * 215}-46V34Z" fill="url(#ray${side > 0 ? 'r' : 'l'})"/></g></g>`;
  const fill = (id, from, to) => `<linearGradient id="${id}" x1="${from}" y1="0" x2="${to}" y2="0"><stop stop-color="#ffeeb8" stop-opacity="0.75"/><stop offset="1" stop-color="#ffeeb8" stop-opacity="0"/></linearGradient>`;
  return [part('beam', [x - 216, y - 48, x + 216, y + 36], ray(1, 0) + ray(-1, 4), fill('rayr', 0, 1) + fill('rayl', 1, 0)), ...glows('lamp', '#ffe2a0', [[x, y, 40]], 1)];
};

/** Broad beams of sunlight through leaves. */
const rays = (colour) => part('rays', [760, -60, 1060, 290], `<g fill="url(#beams)">${[0, 1, 2].map((i) => `<path d="M${1010 - i * 62} -60h30L${872 - i * 76} 290h-58Z">${loop('opacity', [0.35, 0.8, 0.35], 9 + i * 2, i * 3)}</path>`).join('')}</g>`, `<linearGradient id="beams" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${colour}" stop-opacity="0"/><stop offset="0.35" stop-color="${colour}" stop-opacity="0.65"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>`);
/** What falls or flies in fine weather only, and what hangs in a sky without clouds. */
const FINE = /^(fall|butterfly|firefly|rays|gulls)/, CLEAR = /^(sun|moon|stars|cloud|rays|shooting|aurora)/;
const mist = (colour, strength = 0.85, all = [[110, 226, 150, 26], [250, 176, 110, 20], [742, 172, 130, 22]]) => all.map(([x, y, rx, ry], i) => part(`mist-${i}`, [x - rx - 14, y - ry, x + rx + 14, y + ry], `<g>${move('translate', [[0, '-10 0'], [16, '10 0'], [32, '-10 0']], i * 9)}<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#mist)"/></g>`, glowFill('mist', colour, strength)));
/** Thick, soft and between all the trees. */
const fog = (colour) => mist(colour, 0.62, [[120, 205, 250, 62], [300, 120, 220, 50], [770, 160, 250, 60], [905, 214, 190, 46], [640, 74, 190, 40]]);
const shootingStar = () => part('shooting', [820, 0, 1020, 90], `<g opacity="0">${loop('opacity', [0, 0, 1, 0, 0], 16, 3)}<path d="M0 0L34-13" stroke="#fff6d8" stroke-width="1.600" stroke-linecap="round"><animateTransform attributeName="transform" type="translate" values="1000 14;1000 14;890 58;850 74;850 74" dur="16s" begin="-3s" repeatCount="indefinite"/></path></g>`);

/** Rockets of the new year as they open over the garden: sparks around a point, with a light behind them. */
const fireworks = (all) => all.map(([x, y, r, colour], k) => part(`firework-${k}`, around(x, y, r * 1.5), `<g>${loop('opacity', [1, 0.35, 0.85, 1], 3.4 + k * 0.7, k)}<circle cx="${x}" cy="${y}" r="${n(r * 1.45)}" fill="url(#burst)"/><g fill="none" stroke="${colour}" stroke-linecap="round">${[[0.34, 0.8, 1.5, 0], [0.96, 1, 2.6, 0], [0.2, 0.52, 1.1, 0.5]].map(([from, to, wide, turn]) => `<path stroke-width="${wide}" d="${Array.from({ length: 12 }, (_, i) => {
  const a = ((i + turn) / 12) * 2 * Math.PI;
  return `M${n(x + r * from * Math.cos(a))} ${n(y + r * from * Math.sin(a))}L${n(x + r * to * Math.cos(a))} ${n(y + r * to * Math.sin(a) + 1)}`;
}).join('')}"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="2" fill="#fffbe8"/></g>`, glowFill('burst', colour, 0.34)));

/** A planet: `[x, y, r]` in two colours, with bands, and a ring around it if that has a colour. */
const planet = (name, [x, y, r], [light, dark], ring) => {
  const half = (sweep) => ring ? `<path transform="rotate(-18 ${x} ${y})" d="M${x - r * 1.85} ${y}A${r * 1.85} ${r * 0.5} 0 0 ${sweep} ${x + r * 1.85} ${y}" fill="none" stroke="${ring}" stroke-width="${n(r * 0.17)}" opacity=".85"/>` : '';
  return part(name, around(x, y, r * 2.1), `<circle cx="${x}" cy="${y}" r="${n(r * 1.9)}" fill="url(#${name}h)"/>${half(1)}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${name})"/><g clip-path="url(#${name}c)" fill="${dark}" opacity=".32"><ellipse cx="${x}" cy="${n(y - r * 0.35)}" rx="${r}" ry="${n(r * 0.13)}"/><ellipse cx="${n(x + r * 0.2)}" cy="${n(y + r * 0.3)}" rx="${r}" ry="${n(r * 0.17)}"/></g>${half(0)}`,
    `<linearGradient id="${name}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><clipPath id="${name}c"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>${glowFill(`${name}h`, light, 0.3)}`);
};
/** Signs of light on the houses of the city: a frame with a line or a cup in it. */
const signs = (all) => all.map(([x, y, w, h, colour, isCup], k) => part(`sign-${k}`, [x - 30, y - 30, x + w + 30, y + h + 30], `<g>${loop('opacity', [1, 0.86, 1, 0.8, 1], 4 + k, k)}<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2 + 24}" ry="${h / 2 + 24}" fill="url(#neon)"/><g fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#1b1638"/>${isCup ? `<path d="M${x + w / 2 - 6} ${y + h / 2 - 3}h10v5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zm10 1h2a2 2 0 0 1 0 5h-2.500M${x + w / 2 - 3} ${y + h / 2 - 7}v-2M${x + w / 2 + 1} ${y + h / 2 - 7}v-2"/>` : `<path d="M${x + w / 2} ${y + 6}v.01${Array.from({ length: Math.floor((h - 14) / 9) }, (_, i) => `M${x + 4} ${y + 13 + i * 9}h${w - 8}`).join('')}"/>`}</g></g>`, glowFill('neon', colour, 0.5)));

const FIRS = [[[104, 150, '#ff8a6a'], [128, 178, '#ffd36a'], [92, 206, '#7fd8ff'], [138, 222, '#ff9ad0'], [112, 116, '#ffd36a']], [[196, 118, '#7fd8ff'], [214, 146, '#ff8a6a'], [188, 170, '#ffd36a'], [226, 178, '#a5f0a0']], [[740, 92, '#ffd36a'], [760, 124, '#ff9ad0'], [728, 150, '#7fd8ff'], [764, 166, '#ff8a6a']]];

/**
 * For each theme by day and by night: the `ground` near the house and far away, the `sky`
 * in the window, the `tint` of the trees and how much of it, the `shade` in the corners of
 * the house at night, what is `far` behind the trees and what is `near`, in front of them, and
 * what `flies` around the house where hooks/life.ts plays.
 */
const SCENES = {
  terracotta: {
    day: { ground: ['#fdf0d6', '#f0d0a0'], sky: ['#ffe9b8', '#fffaf0'], far: (at) => [sun(at, '#ffd77a', '#ffe3a0'), ...clouds('#fffaf0')], near: () => butterflies(['#f3a24f', '#fffdf5'], [[176, 118], [820, 150]]) },
    night: { flies: 'gold', ground: ['#46293a', '#21142b'], sky: ['#3a2350', '#a0566a'], tint: ['#2c1838', 0.5], shade: '#2a1030', far: (at) => [fullMoon(at, '#ffd29a', '#ff9f5a', 30), ...stars(12)], near: () => [...glows('tree', '#ffb45a', [[135, 168, 66], [246, 112, 50]], 0.42), ...fireflies('#ffe07a', [[70, 236], [196, 196], [812, 172], [870, 232], [292, 96]])] },
  },
  winter: {
    day: { flies: 'snow', ground: ['#e6f1fa', '#a9cbe8'], sky: ['#cfe4f5', '#f7fbff'], hasSnow: true, far: (at) => [sun(at, '#fff7dc', '#ffffff'), ...clouds('#f6fbff')], near: () => snow(13, '#ffffff') },
    night: { flies: 'snow', ground: ['#24375c', '#0e1730'], sky: ['#13264a', '#3f7f94'], tint: ['#1a2c56', 0.42], shade: '#101a3c', hasSnow: true, far: () => [...aurora(), ...stars(16)], near: () => [...lamps(FIRS), ...snow(8, '#dfeaff')] },
  },
  matcha: {
    day: { flies: 'green', ground: ['#f3f6dc', '#bfd692'], sky: ['#e4f0c0', '#fdfff2'], far: (at) => [sun(at, '#fff0a8', '#fbf6c0'), rays('#fffbd0')], near: () => leaves(4, ['#8fa64a', '#c3d183']) },
    night: { flies: 'lime', ground: ['#23392f', '#0d1a17'], sky: ['#12302f', '#3f6b56'], tint: ['#0f2b2a', 0.48], shade: '#0a2420', far: (at) => [crescent(at, '#f3f2c4', '#dff0a8'), ...stars(10, '#eefbd8')], near: () => [...glows('stone', '#d8f08a', [[128, 236, 60], [722, 170, 50]], 0.4), ...fireflies('#d8ff7a', [[60, 200], [118, 150], [206, 170], [280, 100], [700, 96], [800, 170], [880, 220]])] },
  },
  ocean: {
    day: { ground: ['#e2f5f3', '#8fd0e4'], sky: ['#aee3f2', '#f2fdff'], far: (at) => [sun(at, '#ffe58f', '#fff4c0'), ...clouds('#ffffff', [[58, 40, 0.85], [872, 146, 0.6]]), gulls('#5f8ba0')] },
    night: { ground: ['#1f4260', '#0a1a30'], sky: ['#0f2a4a', '#3c6f94'], tint: ['#0f2746', 0.48], shade: '#08203c', far: (at) => [fullMoon(at, '#f2f6ff', '#a8cdf5'), ...stars(14, '#eaf4ff')], near: beam },
  },
  lavender: {
    day: { flies: 'violet', ground: ['#f7effc', '#cdb8ea'], sky: ['#e3d3f7', '#fff8fd'], far: (at) => [sun(at, '#fff0c4', '#ffe9f2'), ...clouds('#fffaff', [[60, 32, 0.8], [840, 146, 0.8]])], near: () => [...butterflies(['#9b7bd8', '#f0a8c8'], [[232, 150], [830, 190]]), ...leaves(3, ['#a98ade', '#ffffff'])] },
    night: { flies: 'gold', ground: ['#3b2b5c', '#170f2b'], sky: ['#231746', '#7f5aa6'], tint: ['#241748', 0.5], shade: '#1c0f3a', far: (at) => [crescent(at, '#f7e6ff', '#c9a0ff'), ...stars(16, '#f6ecff')], near: () => [...glows('balloon', '#ffc27a', [[170, 104, 62]], 0.75), ...fireflies('#e0b0ff', [[84, 236], [250, 176], [812, 176], [876, 236]])] },
  },
  sakura: {
    day: { flies: 'pink', ground: ['#fff0f3', '#f4bccb'], sky: ['#ffdbe4', '#fffafb'], far: (at) => [sun(at, '#fff1cf', '#ffe6ea'), ...clouds('#fffafb')], near: () => leaves(7, ['#e77f9c', '#ffffff']) },
    night: { flies: 'pink', ground: ['#4d2a48', '#1f1029'], sky: ['#2c1742', '#96527e'], tint: ['#4a2358', 0.36], shade: '#2c0f34', far: (at) => [fullMoon(at, '#ffeaf0', '#ffb0cc'), ...stars(10, '#ffeef4')], near: () => [...glows('bloom', '#ff9ec0', [[130, 180, 78], [255, 122, 60], [738, 124, 60]], 0.42), ...lanterns([[196, 152], [62, 236, '#ffb46a'], [800, 152], [686, 72, '#ffb46a']]), ...leaves(5, ['#ffb8d0', '#ffe3ec'])] },
  },
  // The night of the new year, with rockets over the snow.
  newyear: {
    day: { flies: 'snow', ground: ['#fbeef0', '#e3c3cc'], sky: ['#f6dfe4', '#fffafa'], hasSnow: true, far: (at) => [sun(at, '#ffeec2', '#fff7e4'), ...clouds('#fffafa')], near: () => [...lamps(FIRS), ...snow(11, '#ffffff')] },
    night: { flies: 'snow', ground: ['#43203a', '#1a0d20'], sky: ['#26123a', '#8a4460'], tint: ['#2c1838', 0.34], shade: '#220c28', hasSnow: true, far: () => [...stars(14), ...fireworks([[946, 82, 46, '#ffd98a'], [1012, 176, 27, '#ff9ab4'], [862, 30, 25, '#9fe3d8'], [58, 74, 40, '#ffd98a'], [24, 178, 25, '#ff9ab4'], [330, 20, 22, '#ffb27a']])], near: () => [...lamps(FIRS), ...snow(8, '#ffeef2')] },
  },
  autumn: {
    day: { flies: 'gold', ground: ['#fcebd2', '#e8b57a'], sky: ['#fbd9a0', '#fff6e4'], far: (at) => [sun(at, '#ffcf70', '#ffe0a0'), ...clouds('#fff4e2')], near: () => leaves(6, ['#d9772f', '#e8a63c', '#b9482c']) },
    night: { flies: 'gold', ground: ['#4d2a1e', '#21120f'], sky: ['#3a1f2e', '#b0603c'], tint: ['#331a1e', 0.46], shade: '#2a120c', far: (at) => [fullMoon(at, '#ffc27a', '#ff9440', 34), ...stars(10)], near: () => [...glows('tree', '#ff9a4a', [[135, 168, 66], [246, 112, 50]], 0.4), ...fireflies('#ffd07a', [[70, 236], [196, 196], [812, 172], [870, 232]])] },
  },
  // On a moon far out, with another world in the sky.
  space: {
    day: { flies: 'gold', ground: ['#f1edfb', '#c3bcec'], sky: ['#cfc6f6', '#fdeef6'], tint: ['#e3dcf7', 0.5], far: () => [...stars(16, '#ffffff'), planet('ringed', [946, 100, 34], ['#ffd9b8', '#eaa3a8'], '#f4c98e'), planet('blue', [54, 78, 24], ['#cdeefa', '#8fb8ea']), planet('small', [846, 34, 9], ['#ffffff', '#cfc3ee'])] },
    night: { flies: 'gold', ground: ['#2a2452', '#0b0919'], sky: ['#120e2c', '#5a4a9a'], tint: ['#1c1740', 0.22], shade: '#140e34', far: () => [...stars(16), planet('ringed', [946, 100, 34], ['#ffcf9a', '#c8688a'], '#f0bd84'), planet('blue', [54, 78, 24], ['#9fe0f0', '#3f6fc0']), planet('small', [846, 34, 9], ['#f3ecff', '#a99ad8']), shootingStar()] },
  },
  // A big city after dark, in the rain. By day it is the pink hour before.
  neon: {
    day: { flies: 'pink', ground: ['#fdeaf1', '#d3bfee'], sky: ['#ffc9d8', '#fff0e0'], tint: ['#f2cfe4', 0.56], far: (at) => [sun(at, '#ffb48a', '#ffd0c0'), ...clouds('#fff4f7')] },
    night: { flies: 'rain', ground: ['#2d1f4d', '#0e0a1f'], sky: ['#1c1440', '#8a3f86'], shade: '#180c30', far: (at) => [fullMoon(at, '#ffd9ee', '#ff8ad0', 20), ...stars(8)], near: () => signs([[842, 92, 15, 48, '#ff7ac6'], [884, 172, 24, 24, '#6fe6ee', true], [728, 60, 13, 40, '#6fe6ee'], [118, 118, 14, 46, '#ff7ac6'], [30, 178, 24, 24, '#ffcf6a', true]]) },
  },
  midnight: {
    // Not night yet, and not day: the hour before the sun comes up.
    day: { ground: ['#fbe9ea', '#b7bfe8'], sky: ['#c3c8f0', '#ffe3dc'], tint: ['#b3bde6', 0.42], far: (at) => [crescent(at, '#ffffff', '#ffffff', 0.9), ...stars(6, '#ffffff')], near: () => mist('#f6ecf6') },
    night: { ground: ['#2b2b45', '#0f1020'], sky: ['#1d2a4d', '#3d4f7f'], tint: ['#141a33', 0.15], shade: '#1d1026', far: (at) => [crescent(at, '#fdf0c4', '#fdf0c4'), ...stars(16), shootingStar()] },
  },
};

/** How far the sun is on its way over the café, or the moon, from 0 to 1. Outside their hours they stay at the end. */
const wayOf = (light, hour) => {
  const [rise, long] = light === 'night' ? [17, 14] : [7, 12];
  const since = (hour - rise + 24) % 24;
  return since <= long ? since / long : since < (24 + long) / 2 ? 1 : 0;
};
/** Greys for the sky in the window, by day and by night. */
const GREY = { cloudy: [['#c3ced6', '#e6eaec'], ['#1f2840', '#3a4560']], rain: [['#9fb1bf', '#c9d3da'], ['#1c2436', '#364257']], fog: [['#dfe3e4', '#f1f2f0'], ['#3a4256', '#566074']], snow: [['#c9d6e2', '#eef4f9'], ['#1a2742', '#47587a']] };
/** What is behind and in front of the trees, and the sky, in the weather outside. */
function outside(scene, at, weather, isDay) {
  const [far, near] = [() => scene.far(at), () => scene.near?.() ?? []];
  if (!weather) return { far, near };
  const sky = GREY[weather] ? { sky: GREY[weather][isDay ? 0 : 1] } : {};
  const heavy = isDay ? '#d5dde2' : '#4a546c';
  const overcast = () => [...far().filter(({ name }) => !CLEAR.test(name)), ...clouds(heavy, [[62, 50, 0.95], [250, 26, 0.6], [720, 30, 0.65], [880, 44, 1]])];
  const still = () => near().filter(({ name }) => !FINE.test(name));
  const base = { weather, hasSnow: weather === 'snow' || Boolean(scene.hasSnow), far, near, ...sky };
  // The garden is a little paler without the sun.
  const ground = isDay ? scene.ground.map((colour) => blend(colour, '#c3ced2', 0.42)) : scene.ground;
  if (weather === 'rain') return { ...base, flies: 'rain', ground, far: overcast, near: () => [...still(), ...rain(isDay ? '#7d98ab' : '#a9c4d8')] };
  if (weather === 'snow') return { ...base, flies: 'snow', far: overcast, near: () => [...still(), ...snow(12, isDay ? '#ffffff' : '#dfeaff')] };
  if (weather === 'fog') return { ...base, ground, far: overcast, near: () => [...still(), ...fog(isDay ? '#ffffff' : '#8f9ab4')].filter(({ name }, i, all) => all.findIndex((other) => other.name === name) === i) };
  // What falls from the trees still falls under a sky full of clouds.
  return { ...base, ground, far: overcast };
}
/** Does it rain there when it rains outside? Two cafés are in the mountains, where that falls as snow, and in space there is no weather. */
export const isRainy = (theme) => !['winter', 'newyear', 'space'].includes(theme);
const scenes = new Map();

/**
 * How a theme looks in one of its versions, and at what time: it is the same object for
 * half an hour. By day the sun moves, the light turns golden towards the evening
 * (`gold`, 0 to 1), and the lamps come on one by one (`lamps`, how many of all).
 */
export function sceneOf(theme, light, now, weather = null) {
  const date = new Date(now);
  const hour = date.getHours() + Math.floor(date.getMinutes() / 30) / 2;
  const kind = theme === 'space' ? null : weather === 'rain' && !isRainy(theme) ? 'snow' : weather;
  const key = `${theme} ${light} ${hour} ${kind}`;
  if (!scenes.has(key)) {
    const scene = SCENES[theme][light];
    const way = wayOf(light, hour);
    // Low at both ends, high in the middle, and always where the sky is free.
    const at = [Math.round(872 + way * 116), Math.round(122 - Math.sin(Math.PI * way) * 62)];
    const isDay = light === 'day';
    const gold = isDay ? Math.max(0, (Math.abs(way - 0.5) - 0.24) / 0.26) : 0;
    const [near, far] = scene.ground;
    // The hour and the weather move the sun a little. That is no reason to draw the café behind the conversation again.
    scenes.set(key, {
      ...scene, key, stamp: `${theme} ${light}`, light, way, gold,
      ground: gold ? [blend(near, '#ffb877', gold * 0.2), blend(far, '#f0925a', gold * 0.24)] : scene.ground,
      lamps: isDay ? Math.max(0, Math.min(1, way > 0.5 ? (way - 0.66) / 0.25 : (0.12 - way) / 0.12)) : 1,
      ...outside(scene, at, kind, isDay),
    });
  }
  return scenes.get(key);
}

/** A theme by `day` or `night` as it is written above. */
export const skyOf = (theme, light) => SCENES[theme][light];
/** The colour next to the house, whatever the weather. */
export const gardenOf = (theme, light) => SCENES[theme][light].ground[0];

/** The trees in the light of the hour. The dark of the evening lies on the house only. */
export function inLight(svg, { tint, gold }) {
  const lit = tint ? svg.replace(/#[0-9a-f]{6}/g, (hex) => blend(hex, ...tint)) : svg;
  return gold ? lit.replace(/#[0-9a-f]{6}/g, (hex) => blend(hex, '#ff9a4a', gold * 0.13)) : lit;
}

/** The colour matrix that does what `inLight` does, or null if that is nothing. */
function matrixOf({ tint, gold }) {
  const steps = [tint, gold ? ['#ff9a4a', gold * 0.13] : null].filter(Boolean);
  if (!steps.length) return null;
  let [keep, add] = [1, [0, 0, 0]];
  for (const [colour, share] of steps) {
    const to = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255);
    keep *= 1 - share;
    add = add.map((v, k) => v * (1 - share) + to[k] * share);
  }
  const f = (v) => +v.toFixed(3);
  return add.map((v, k) => [0, 1, 2].map((i) => (i === k ? f(keep) : 0)).concat(0, f(v)).join(' ')).concat('0 0 0 1 0').join(' ');
}

/** The trees once, for one light or for both of them, each with its colours: `looks` is a list of [class, light, look]. */
export function inLights(svg, looks) {
  const [, head, body] = /^\s*(<svg[^>]*>)([^]*)<\/svg>\s*$/.exec(svg);
  const all = looks.map(([name, , look], i) => ({ name, id: `tint${i}`, matrix: matrixOf(look) }));
  const filters = all.filter(({ matrix }) => matrix).map(({ id, matrix }) => `<filter id="${id}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values="${matrix}"/></filter>`).join('');
  const shown = all.map(({ name, id, matrix }) => `<g${name ? ` class="${name}"` : ''}${matrix ? ` filter="url(#${id})"` : ''}><use href="#trees"/></g>`).join('');
  return `${head}<defs><g id="trees">${body}</g>${filters}</defs>${shown}</svg>`;
}
