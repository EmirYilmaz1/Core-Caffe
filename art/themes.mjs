// The things outside of the themes that are drawn here and not modelled: run `node art/themes.mjs`, and it
// writes assets/small-<name>-back.svg for each. They are short enough to be the finest version as well.

import { readFile, writeFile } from 'node:fs/promises';

const file = (name) => new URL(`../assets/small-${name}.svg`, import.meta.url);
const SLOPE = 0.585;
/** The upper edge of the walls: what is lower than that is behind the house. */
const edge = (x) => 25 + SLOPE * Math.abs(x - 481);
const n = (v) => String(+v.toFixed(1));
const poly = (...points) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** Shapes of the same colour are one path. */
function drawing(shapes) {
  const runs = [];
  for (const [fill, d] of shapes) (runs.at(-1)?.fill === fill ? runs.at(-1).all : runs[runs.push({ fill, all: [] }) - 1].all).push(d);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1030 600">${runs.map(({ fill, all }) => `<path fill="${fill}" d="${all.join('')}"/>`).join('')}</svg>\n`;
}

// ---------- the city at night ----------

/** A house with its nearest corner at x: how wide both sides are, and how far it stands over the wall. */
function tower([x, left, right, over], k) {
  const foot = Math.max(edge(x - left), edge(x), edge(x + right)) + 4, top = Math.min(edge(x - left), edge(x + right), edge(x)) - over;
  const [l, r, front] = [[x - left, -left * SLOPE], [x + right, -right * SLOPE], [x, 0]];
  const wall = (a, b, colour) => [colour, poly([a[0], top + a[1]], [b[0], top + b[1]], [b[0], foot], [a[0], foot])];
  const shades = [['#33325f', '#262549', '#46447c'], ['#2c3a63', '#202b4d', '#3d4f80'], ['#3b2f5e', '#2b2247', '#524279']][k % 3];
  const shapes = [wall(l, front, shades[0]), wall(front, r, shades[1]), [shades[2], poly(front.map((v, i) => v + (i ? top : 0)), [r[0], top + r[1]], [x + right - left, top + r[1] + l[1]], [l[0], top + l[1]])]];
  // The windows, some of them lit.
  const lit = { '#ffd98a': [], '#7fe3e8': [], '#ff9ad0': [] };
  const colours = Object.keys(lit);
  for (const [wide, side] of [[left, -1], [right, 1]]) {
    const columns = Math.floor((wide - 5) / 7);
    for (let c = 0; c < columns; c++) for (let row = 0; top + 9 + row * 11 < edge(x + side * wide / 2) + 6; row++) {
      const code = (c * 7 + row * 13 + k * 5 + (side > 0 ? 3 : 0)) % 11;
      if (code > 5) continue;
      const near = 4 + c * 7, y = top + 9 + row * 11;
      const [a, b] = [near, near + 4].map((d) => [x + side * d, y - d * SLOPE]);
      lit[colours[code < 4 ? 0 : code - 3]].push(poly(a, b, [b[0], b[1] + 6], [a[0], a[1] + 6]));
    }
  }
  return [...shapes, ...Object.entries(lit).filter(([, all]) => all.length).map(([colour, all]) => [colour, all.join('')])];
}
/** From the farthest to the nearest. */
const CITY = [[250, 20, 22, 92], [310, 18, 16, 52], [196, 24, 22, 70], [142, 26, 24, 104], [92, 22, 22, 62], [48, 20, 18, 96], [664, 18, 20, 60], [722, 22, 24, 104], [780, 24, 20, 66], [832, 22, 24, 118], [878, 24, 18, 74], [938, 18, 22, 46]];

// ---------- far out in space ----------

const oval = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0Z`;
/** The curve from a to d with b and c in between, up to t. */
function upTo([a, b, c, d], t) {
  const mix = (p, q) => p.map((v, i) => v + (q[i] - v) * t);
  const [ab, bc, cd] = [mix(a, b), mix(b, c), mix(c, d)], [abc, bcd] = [mix(ab, bc), mix(bc, cd)];
  return [a, ab, abc, mix(abc, bcd)];
}
/** A hill of moon dust behind the wall, with craters. */
function hill([x, wide, high]) {
  const y = edge(x), foot = Math.max(edge(x - wide), edge(x + wide)) + 6;
  const back = [[x - wide, foot], [x - wide * 0.7, y - high], [x + wide * 0.6, y - high * 1.3], [x + wide, foot]];
  const curve = (points) => `C${points.map((point) => point.map(n).join(' ')).join(' ')}`;
  // The light lies along the back of the hill itself, and is widest in the middle.
  const from = back[0], light = upTo(back, 0.72), deep = high * 0.42, top = upTo(back, 0.5)[3][1];
  return [
    ['#8b83b8', `M${back[0].map(n).join(' ')}${curve(back.slice(1))}Z`],
    ['#a59dcb', `M${from.map(n).join(' ')}${curve(light.slice(1))}${curve([[light[2][0], light[2][1] + deep], [light[1][0] + wide * 0.12, light[1][1] + deep], from])}Z`],
    ['#6f679f', oval(x - wide * 0.12, top + high * 0.34, wide * 0.15, high * 0.11) + oval(x + wide * 0.3, top + high * 0.56, wide * 0.09, high * 0.07) + oval(x - wide * 0.42, top + high * 0.72, wide * 0.08, high * 0.06)],
  ];
}
/** The rocket that has brought everybody. */
function rocket(x, y) {
  const at = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n(x + Number(a))} ${n(y + Number(b))}`);
  return [
    ['#c4574a', at('M-13 -34C-26 -22 -28 -6 -26 4L-12 -8ZM13 -34C26 -22 28 -6 26 4L12 -8Z')],
    ['#e9e4f2', at('M0 -112C-17 -92 -19 -50 -13 -8L13 -8C19 -50 17 -92 0 -112Z')],
    ['#c9c1de', at('M0 -112C17 -92 19 -50 13 -8L4 -8C9 -50 9 -88 0 -112Z')],
    ['#c4574a', at('M0 -112C-8 -103 -12 -93 -14 -83C-6 -79 6 -79 14 -83C12 -93 8 -103 0 -112Z')],
    ['#a8473d', at('M0 -112C8 -103 12 -93 14 -83C10 -81 8 -80 5 -80C6 -92 4 -103 0 -112Z')],
    ['#5b5488', at('M-10 -8L10 -8L7 0L-7 0Z') + oval(x, y - 60, 8, 8)],
    ['#8fe0ee', oval(x, y - 60, 5.6, 5.6)],
    ['#d9674f', at('M-2.5 -34L2.5 -34L3 6L-3 6Z')],
  ];
}
const SPACE = [...hill([300, 74, 34]), ...hill([680, 80, 44]), ...rocket(196, 196), ...hill([214, 92, 34]), ...hill([92, 86, 46]), ...hill([800, 92, 44]), ...hill([916, 82, 30])];

// ---------- the trees in autumn ----------

/** The trees of the terracotta café, with leaves that have turned: green becomes gold, orange and red. */
function turned(svg) {
  let i = 0;
  return svg.replace(/#[0-9a-f]{6}/g, (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    if (g < r * 0.88 || g < b * 1.15) return hex;
    const light = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const [red, green, blue] = [[1.75, 0.92, 0.32], [1.8, 0.72, 0.28], [1.7, 1.12, 0.34]][i++ % 3];
    return `#${[red, green, blue].map((share) => Math.min(255, Math.round(share * light * 285)).toString(16).padStart(2, '0')).join('')}`;
  });
}

await writeFile(file('neon-back'), drawing(CITY.flatMap(tower)));
await writeFile(file('space-back'), drawing(SPACE));
for (const more of ['', '-fine']) await writeFile(file(`autumn-back${more}`), turned(await readFile(file(`terracotta-back${more}`), 'utf8')));
