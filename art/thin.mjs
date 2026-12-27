// What is too thin for art/small.py: with few signs it leaves out the cord of one lamp or another, and each version of the room
// another one, so that they came and went whenever the drawing changed. Run `node art/thin.mjs` after art/small.py: it adds them
// to all four versions of the room as lines and circles, the same in each.

import { readFile, writeFile } from 'node:fs/promises';

const view = JSON.parse(await readFile(new URL('../assets/view.json', import.meta.url), 'utf8'));
/** The versions of the room are drawn 1.5 times as large as the café, and the places here are those in a picture of twice its size. */
const LARGE = 1.5, n = (v) => String(+(v * LARGE / 2).toFixed(1));
const at = ([x, y]) => `${n(x)} ${n(y)}`;

/** Each lamp: where its arm leaves the roof, where the cord begins to hang, and the middle of the globe. */
const LAMPS = [
  [[681, 243], [756.5, 286.7], [756.5, 328]],
  [[1091.5, 152.5], [1022.5, 192.5], [1022.5, 227.5]],
  [[1237, 238], [1168.5, 278.7], [1168.5, 316.5]],
  [[218.5, 513], [242, 526.5], [242, 553]],
  [[1590.5, 445], [1555.7, 465.5], [1555.7, 493]],
  [[1845.5, 594.5], [1821.5, 607.5], [1821.5, 634]],
];
const GLOBE = 16.2;
/** What the plant on the left wall hangs from. */
const STRING = [[361, 456.5], [361, 497]];

/** A circle on the wall with the door, as one sees it: its middle and its size in metres. */
const onWall = ([x, y], size) => {
  const [side, up] = [view.x.map((v) => v * 2 * size), view.z.map((v) => v * 2 * size)];
  const point = (a, b) => at([x + side[0] * a + up[0] * b, y + side[1] * a + up[1] * b]);
  const k = 0.552;
  return `M${point(1, 0)}C${point(1, k)} ${point(k, 1)} ${point(0, 1)} ${point(-k, 1)} ${point(-1, k)} ${point(-1, 0)} ${point(-1, -k)} ${point(-k, -1)} ${point(0, -1)} ${point(k, -1)} ${point(1, -k)} ${point(1, 0)}Z`;
};
const CLOCK = [1702, 579];

const thin = [
  `<path d="${LAMPS.map(([roof, corner, globe]) => `M${at(roof)}L${at(corner)}V${n(globe[1] - GLOBE)}`).join('')}" fill="none" stroke="#71452a" stroke-width="1.700"/>`,
  `<path d="M${at(STRING[0])}V${n(STRING[1][1])}" stroke="#b08b6d" stroke-width="1.200"/>`,
  ...LAMPS.map(([, , [x, y]]) => `<circle cx="${n(x)}" cy="${n(y)}" r="12.300" fill="#f8f4ef"/>`),
  `<path d="${LAMPS.map(([, , [x, y]]) => `M${at([x - 4.6, y - 17])}h6.9l-1.200 4.200h-4.500Z`).join('')}" fill="#93867a"/>`,
  `<path d="${onWall([CLOCK[0] + 2.4, CLOCK[1] + 0.8], 0.166)}${onWall(CLOCK, 0.166)}" fill="#7f4e2e"/>`,
  `<path d="${onWall(CLOCK, 0.138)}" fill="#e2d0bd"/>`,
  `<path d="M${at([CLOCK[0], CLOCK[1] - 8])}V${n(CLOCK[1] + 1)}l3 3.300" fill="none" stroke="#71452a" stroke-width="1.200"/>`,
].join('').replace(/(\d)00"/g, '$1"').replace(/(\.\d)00/g, '$1');

for (let i = 1; i < 5; i++) {
  const file = new URL(`../assets/small-room-${i}.svg`, import.meta.url), svg = await readFile(file, 'utf8');
  if (!svg.includes(thin)) await writeFile(file, svg.replace(/<\/svg>\s*$/, (end) => `${thin}${end}`));
}
