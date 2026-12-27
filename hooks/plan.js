// The room, in metres, as art/cafe.py builds it, and how it lies in the picture.
// x runs along the right wall, y (negative) along the left one, z is up.

export const WIDTH = 1030;
export const HEIGHT = 600;

/** From view.json, which art/cafe.py writes: the room's corner and its axes in pixels. */
const VIEW = { origin: [481.3, 141.45], x: [37.45, 21.91], y: [37.45, -21.9], z: [0, -42.95] };

/** Pixels in a metre. */
export const SCALE = VIEW.x[0] * Math.SQRT2;

/** Where an offset in the room points in the picture. */
export const aim = ([x, y, z]) => [x * VIEW.x[0] + y * VIEW.y[0], x * VIEW.x[1] + y * VIEW.y[1] + z * VIEW.z[1]];

/** Where a point of the room is in the picture. */
export const at = (x, y, z = 0) => {
  const [right, down] = aim([x, y, z]);
  return [VIEW.origin[0] + right, VIEW.origin[1] + down];
};

/** How far a point is towards the viewer. */
export const near = ([x, y, z]) => (x - y) * 0.5717 + z * 0.5831;

const SIDE = Math.PI / 2;
const rad = (degrees) => (degrees * Math.PI) / 180;

/** The ways through the room. Nobody walks over the pet, which lies in front of the coffee table, or into what stands there on special days. */
const PAST_THE_SOFA = [[8.75, -0.65], [8.3, -0.76], [8.5, -1.3], [8.5, -2.8], [8.2, -3.72], [6.2, -3.85]];
const PAST_THE_BAR = [[4.9, -4], [3.6, -4.5], [3.2, -5.4], [3.2, -7.3], [2.7, -8.9], [2.2, -9.8], [1.5, -9.97], [0.92, -9.97]];

/**
 * Seats: where one sits and which way they face, how high their hips are and
 * where the laptop goes (height, and how far ahead), where the mug stands (ahead,
 * left, height), and the way there from the door. The last point of the way is
 * in front of or next to the seat. Seat 0 is the main conversation's. The first four
 * are on the benches along the walls, where a conversation in the middle covers nobody.
 */
const onBench = { hips: 0.55, desk: 0.795, reach: 0.6, mug: [0.72, 0.24, 0.745] };
export const SEATS = [
  { ...onBench, x: 12.7, y: -0.62, yaw: -SIDE, way: [[9.2, -1.5], [9.6, -2.1], [11.6, -2.05], [11.82, -1.5], [11.9, -0.92]] },
  { ...onBench, x: 0.62, y: -9.1, yaw: 0, way: [...PAST_THE_SOFA, ...PAST_THE_BAR] },
  { ...onBench, x: 10.95, y: -0.62, yaw: -SIDE, way: [[9.55, -1.05], [9.9, -1.13], [10.2, -0.92]] },
  { ...onBench, x: 0.62, y: -10.85, yaw: 0, way: [...PAST_THE_SOFA, ...PAST_THE_BAR] },
  { x: 4.55, y: -1.86, yaw: rad(-65), hips: 0.53, desk: 0.625, reach: 0.33, way: [...PAST_THE_SOFA, [5.15, -3.2], [4.8, -2.42]] },
  { x: 4.72, y: -6.03, yaw: rad(-15), hips: 0.53, desk: 0.625, reach: 0.33, way: [...PAST_THE_SOFA, [4.95, -4.15], [4.74, -4.75], [5.15, -5.13], [5.45, -5.55], [5.37, -6.12]] },
];
/** Farther seats first, so that whoever is nearer covers them. */
export const BACK_TO_FRONT = [4, 1, 5, 3, 2, 0];

export const DOOR = { left: 8.75, right: 9.6, top: 1.95, outside: [9.17, 1.35], inside: [9.17, -0.5] };
export const WINDOW = { left: 6.4, right: 8.1, low: 0.95, high: 2.05 };
/** The main room, and how far it goes on along each wall: `left` and `right` are [along x, along -y], as LEFT and RIGHT in art/cafe.py. */
export const ROOM = { wide: 10, depth: 8.2, top: 2.4, left: [3.1, 11.9], right: [13.7, 3.1] };
/** Where the pet lies down: on its rug, in the sun from the window, and at the benches on both sides. */
export const CAT = [7.05, -7.45];
export const NAPS = [
  { place: CAT, way: [] },
  // The way there from its rug. The last one goes behind what stands there on special days.
  { place: [7.3, -2.45], way: [[8.9, -6.2], [9.25, -4.6], [8.8, -3.2]] },
  { place: [2.6, -10.3], way: [[5.4, -8.1], [3.7, -8.7]] },
  { place: [12.1, -2.75], way: [[9, -6.2], [9.4, -4.2], [9.65, -2.6], [10.1, -2.1], [11.4, -2.15]] },
];
export const GLOBES = [[1.05, -3.8, 1.95], [1.75, -0.95, 2.02], [3.7, -0.95, 1.98], [8.42, -0.5, 2.1], [0.35, -9.97, 2.12], [11.82, -0.35, 2.12]];
export const FLOOR_LAMP = [8.5, -4.35, 1.45];
/** The flames of the candles on the tables. */
export const CANDLES = [[1.56, -9.32, 0.9], [1.56, -11.07, 0.9], [11.17, -1.56, 0.9], [12.92, -1.56, 0.9]];
/** What the lamps light on the floor: x, y and size. */
export const POOLS = [[1.4, -4, 1.1], [1.75, -1.6, 0.9], [4.4, -1.8, 1.1], [8.2, -1.6, 1], [8.3, -4.7, 1.1], [6.6, -6.2, 1.4], [1.3, -10, 1.2], [11.8, -1.4, 1.2]];

/** Where the barista stands, and the points the hands go to. */
export const BAR = {
  counter: [1.84, -5.35], mill: [1, -4.86], machine: [1, -6.6],
  chute: [0.56, -4.78, 1.02], cup: [0.6, -6.6, 0.95], spout: [0.6, -6.6, 1.1],
  serve: [2.24, -5.5, 0.86], cloth: [2.24, -5.2, 0.88],
  cupsOnMachine: [0.36, -6.8, 1.5],
};

const box = (x0, y0, z0, x1, y1, z1) => ({ x: [x0, x1], y: [y0, y1], points: [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => at(x, y, z)))) });
const drum = (x, y, r, z0, z1, r1 = r) => ({
  x: [x - r, x + r], y: [y - r, y + r],
  points: Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).flatMap((a) => [at(x + r * Math.cos(a), y + r * Math.sin(a), z0), at(x + r1 * Math.cos(a), y + r1 * Math.sin(a), z1)]),
});

/** Furniture that people walk or stand behind, as outlines in the picture. */
export const FURNITURE = [
  box(6.3, -1.8, 0.7, 8.25, -1.2, 0.75), // the table at the window
  box(5.94, -3.42, 0, 6.06, -1.7, 0.64), // the end of the wall next to the library
  box(5.75, -4.43, 0.1, 8.15, -4.21, 0.85), // the sofa: back and arms
  box(5.75, -5.05, 0.1, 5.93, -4.25, 0.57),
  box(7.97, -5.05, 0.1, 8.15, -4.25, 0.57),
  box(5.93, -5.04, 0.1, 7.97, -4.3, 0.43),
  drum(8.5, -4.35, 0.22, 1.28, 1.62, 0.13), // the floor lamp
  box(8.485, -4.365, 0, 8.515, -4.335, 1.3),
  drum(6.95, -5.95, 0.44, 0.31, 0.36), // the coffee table
  drum(6.8, -0.8, 0.19, 0.42, 0.47), // stools
  drum(7.75, -0.8, 0.19, 0.42, 0.47),
  ...[[1.42, -9.1], [1.42, -10.85], [10.95, -1.42], [12.7, -1.42]].flatMap(([x, y]) => [drum(x, y, 0.36, 0.7, 0.745), drum(x, y, 0.035, 0, 0.7), drum(x, y, 0.22, 0, 0.03)]), // the tables at the benches
  box(2.12, -7.6, 0, 2.8, -4.52, 0.86), // the bar, and the pastry case on it
  box(2.2, -7.08, 0.86, 2.78, -6.12, 1.29),
].map(({ points, ...where }) => ({ ...where, outline: hull(points) }));

const outline = (points) => `M${points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
/** The opening of the front door in the picture. */
export const doorwayPoints = [at(DOOR.left, 0), at(DOOR.right, 0), at(DOOR.right, 0, DOOR.top), at(DOOR.left, 0, DOOR.top)];
export const doorway = outline(doorwayPoints);
const cuts = new Map();

/** Which furniture gets in front of someone on their way, given all the places they pass. */
export const obstacles = (places) =>
  new Set(FURNITURE.flatMap(({ outline: o }, i) => {
    const [xs, ys] = [0, 1].map((k) => o.map((p) => p[k]));
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return places.some(([x, y]) => isBehind(x, y, FURNITURE[i]) && at(x, y).every((v, k) => (k ? v > top - 8 && v < bottom + 90 : v > left - 34 && v < right + 34))) ? [i] : [];
  }));

const isBehind = (x, y, { x: [x0, x1], y: [y0, y1] }) => x <= x1 && y >= y0 && (x < x0 || y > y1);

/** The outlines of the furniture in front of someone at x, y. */
export const inFront = (x, y) => FURNITURE.filter((thing) => isBehind(x, y, thing)).map(({ outline: o }) => o);

/**
 * Cuts off what someone at x, y has furniture (of those `among`) in front of, or the
 * wall as long as they are outside. Gives the same function while the same things are
 * in front.
 */
export function cutFor(x, y, among, isOver = false) {
  const isOutside = y > 0.02;
  const hidden = [...among].filter((i) => isBehind(x, y, FURNITURE[i]));
  const key = `${isOutside}-${isOver}-${hidden}`;
  if (!cuts.has(key)) {
    const cut = (markup) => {
      const inner = hidden.reduce((all, i) => `<g clip-path="url(#cut${i})">${all}</g>`, markup);
      return isOutside ? `<g clip-path="url(#door)">${inner}</g>` : inner;
    };
    cuts.set(key, Object.assign(cut, { hidden, isOutside }));
  }
  return cuts.get(key);
}

/** What is left of the picture beside the piece of furniture with this number, or the opening of the `door`. */
export const hole = (which) => {
  if (which === 'door') return doorway;
  const { outline: all } = FURNITURE[which];
  const [xs, ys] = [0, 1].map((k) => all.map((p) => Math.round(p[k])));
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  // The foot of a table is as good as straight, and its round top does with half of its corners.
  if (right - left < 8) return `M0 0H${WIDTH}V${HEIGHT}H0ZM${left} ${Math.min(...ys)}H${right}V${Math.max(...ys)}H${left}Z`;
  const [first, ...rest] = (all.length > 14 ? all.filter((_, i) => i % 2 === 0) : all).map((p) => p.map(Math.round));
  return `M0 0H${WIDTH}V${HEIGHT}H0ZM${first.join(' ')}L${rest.map((p) => p.join(' ')).join(' ')}Z`;
};
/** The shapes that `cutFor` cuts along, as far as `markup` uses them. A pixel is `unit` units there. */
export const cutters = (markup, unit) =>
  (markup.includes('#door') ? `<clipPath id="door"><path transform="scale(${unit})" d="${doorway}"/></clipPath>` : '')
  + FURNITURE.map(({ outline: o }, i) => (markup.includes(`#cut${i})`) ? `<clipPath id="cut${i}"><path transform="scale(${unit})" clip-rule="evenodd" d="M0 0H${WIDTH}V${HEIGHT}H0Z${outline(o)}"/></clipPath>` : '')).join('');

/** The smallest outline around some points. */
function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
