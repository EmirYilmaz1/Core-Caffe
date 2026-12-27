// The café behind Claude's own conversation: what the app draws in its whole window,
// under the messages. It takes no pixels there, so the room is made of shapes as well.

import { aroundOf, isNear, lifeOf, signsOf } from './alive.js';
import { palette } from './rows.js';
import { colours, design, lights, settled, still } from './design.js';
import { frameNamed, isClose } from './cinema.js';
import { ball, board, cup, player, signOnBar, special } from './extras.js';
import { direction, fit, spoken, t, widthOf } from './language.js';
import { at, HEIGHT, SEATS, WIDTH } from './plan.js';
import { gardenOf, inLights, sceneOf } from './things.js';
import { chatPlaces, chatter, closedBoard, delivery, jar } from './truck.js';
import { airOf, briefly, doorIn, lightParts, recipeCard, saying, slip, welcome } from './scenery.js';

export const SCENE = 'cafe';

/** Messages lie on solid paper, so that the café never makes them hard to read. */
const paper = { backgroundColor: 'bg-assistant-message', paddingX: 12, paddingY: 8, fontSize: 13, lineHeight: 20, shadow: { y: 1, blur: 6, color: 'rgba(40, 20, 8, 0.18)' } };
/**
 * The app makes the list of sessions, the bar at the top and the prompt box of tinted glass, which
 * lets only a little of the café through. In the colour of the garden they look as if they
 * were clearer. It knows one colour for both modes, and leaves out a dark one in the light.
 */
const glass = () => ({ blur: 0, opacity: 0, tint: gardenOf(design().colours, lights().at(-1)) });
export const theme = () => ({
  // Every word lies on paper, so the café needs no glass over it.
  backdrop: { scene: SCENE, glass: glass() },
  colors: palette(),
  ...(design().mode === 'auto' ? {} : { overrideColorScheme: design().mode }),
  style: {
    UserMessage: { ...paper, backgroundColor: colours().bubble, color: '#ffffff', radius: [12, 12, 4, 12] },
    AssistantMessage: { ...paper, radius: [4, 12, 12, 12] },
    Heading: { fontSize: 14, lineHeight: 21, fontWeight: 'bold' },
    ToolUse: { backgroundColor: 'bg-assistant-message', radius: 7, paddingX: 8, paddingY: 0 },
  },
});

/**
 * A cell of the app in pixels. It counts the column of the conversation in them and not the
 * window, and that column stops growing at some width.
 */
const CELL = [7.17, 20.2];
const WIDEST = 106;
/** What the app has in its window, in pixels: the list of sessions, the bar at the top, and the prompt with the line below it. */
const [LIST, TITLE, FOOT] = [222, 43, 95];
/** How far the house stays from the list and from the edge of the window. */
const EDGE = 20;
/** The part of the drawing that is the house, from its roof to its lowest corner. */
const [ROOF, FLOOR] = [26, 575];

/** The window as far as the app tells, in pixels: most are as wide as screens are, and the drawing has room to spare for the others. */
export function windowOf({ columns, rows } = { columns: 107, rows: 45 }) {
  const [talk, high] = [columns * CELL[0], rows * CELL[1] + TITLE];
  const list = columns >= 72 ? LIST : 0;
  const wide = Math.max(list + talk + 48, columns >= WIDEST ? high * 1.78 : 0);
  const from = list + (wide - list - talk) / 2;
  return { wide, high, list, talk: [from, from + talk] };
}
/** By so many columns and rows the window can differ from the one that the café was drawn for. */
const SLACK = [4, 2];
/**
 * The window to draw for: the one `before` as long as `now` is nearly the same. The café gets another size with another
 * window, and everybody in it, so it does not follow each scroll bar that comes and goes. The panel takes its columns from the
 * conversation, and the window stays as large as it was: while that is `beside` it the café goes on behind it.
 */
export function steady(now, before, beside = false) {
  const isNear = now && before && ['columns', 'rows'].every((side, i) => Math.abs(now[side] - before[side]) <= SLACK[i] || (beside && side === 'columns' && now.columns < before.columns));
  return isNear ? before : now;
}
/** Is the window wide enough for a conversation to leave the ends of the café free? */
export const isWideWindow = (viewport) => { const { list, talk: [from] } = windowOf(viewport); return from - list >= 90; };

/** In steps of two, which is how exactly hooks/life.ts gets numbers that can be large. */
const inSteps = (frame) => frame.map((v) => 2 * Math.round(v / 2));
/** The part of the drawing that the window shows: the whole café, and what lies around it, or one of the VIEWS of hooks/cinema.js. */
export function frameOf(viewport, view = 'whole') {
  const { wide, high, list } = windowOf(viewport);
  const named = frameNamed(view);
  if (named) return inSteps([...named, (named[2] / wide) * high]);
  // Next to the list of sessions, and above the prompt where there is room.
  const scale = Math.min((wide - list - 2 * EDGE) / WIDTH, (high - TITLE) / (FLOOR - ROOF + 10));
  const free = Math.max(0, high - TITLE - FOOT - (FLOOR - ROOF) * scale);
  return inSteps([WIDTH / 2 - (list + (wide - list) / 2) / scale, ROOF - (TITLE + 4 + free * 0.6) / scale, wide / scale, high / scale]);
}

/** Which part of the drawing, from left to right, the conversation covers. Undefined in a window that is too narrow for anything else. */
export function coveredBy(viewport, view = 'whole') {
  if (!isWideWindow(viewport)) return undefined;
  const [x, , across] = frameOf(viewport, view);
  const { wide, talk } = windowOf(viewport);
  return talk.map((side) => Math.round(x + (side / wide) * across));
}

/** Is all of a box of the drawing next to the list of sessions and the conversation, where nothing covers it? */
export function isFree([left, top, right, bottom], viewport, view = 'whole') {
  const [x, y, wide, high] = frameOf(viewport, view);
  const { wide: pixels, ...app } = windowOf(viewport);
  const [list, from, to] = [app.list, ...app.talk].map((side) => side / pixels);
  const [a, b] = [(left - x) / wide, (right - x) / wide];
  return top >= y && bottom <= y + high && ((a >= list && b <= from) || (a >= to && b <= 1));
}
/**
 * A recipe in the free strip between the list of sessions and the conversation, at the top of the
 * window: `{ svg, box }`, or null if the strip is too narrow to read anything there.
 */
export function cardOf(recipe, viewport, view = 'whole') {
  const [x, y, across] = frameOf(viewport, view);
  const { wide, list, talk } = windowOf(viewport);
  const strip = talk[0] - list;
  if (strip < 200) return null;
  return recipeCard(recipe, { left: list + 10, top: TITLE + 12, wide: Math.min(360, strip - 20), scale: across / wide, from: [x, y] });
}
/** The place of a guest in the drawing, with their sign. */
export const placeOf = (seat, more = 0) => { const [x, y] = at(SEATS[seat].x, SEATS[seat].y, SEATS[seat].hips); return [x - 21 - more, y - 52 - more, x + 21 + more, y + 22 + more]; };

/** Where in the drawing somebody has clicked, from 0 to 1 across the window. */
export function pointOf({ x, y }, viewport, view) {
  const [left, top, wide, high] = frameOf(viewport, view);
  return [left + x * wide, top + y * high];
}

/** What lies around the café. */
export function ground({ ground: [near, far] }) {
  const [x, y] = at(5, -4.1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="900"><stop stop-color="${near}"/><stop offset="1" stop-color="${far}"/></radialGradient><radialGradient id="s"><stop stop-color="#1d0f08" stop-opacity="0.5"/><stop offset="0.6" stop-color="#1d0f08" stop-opacity="0.22"/><stop offset="1" stop-color="#1d0f08" stop-opacity="0"/></radialGradient></defs>`
    + `<path d="M-3e3-3e3h7e3v7e3h-7e3z" fill="url(#g)"/><ellipse cx="${x}" cy="${y + 60}" rx="590" ry="290" fill="url(#s)"/></svg>`;
}
/** The colour of the list of sessions and of the bar at the top goes on a little beside them, over the sky, so that nobody sees where they end. */
const edge = ({ left, top }, colour) => {
  const fades = (id, [from, to], more) => `<linearGradient id="${id}"${more}><stop offset="${((from + 3000) / (to + 3000)).toFixed(4)}" stop-color="${colour}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><defs>${fades('l', left, '')}${fades('t', top, ' x2="0" y2="1"')}</defs><path d="M-3e3-3e3H${left[1]}V4e3H-3e3z" fill="url(#l)"/><path d="M-3e3-3e3H4e3V${top[1]}H-3e3z" fill="url(#t)"/></svg>`;
};

export const clean = (words) => words.replace(/[\p{C}]/gu, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Who sits where, below everyone in `seated`. What they do is on their signs, which hooks/life.ts paints over the drawing, so that it stays the same. */
export function labels(view, mainName, seated, size = 1) {
  const taken = [];
  const tags = view.guests.flatMap((seen, i) => {
    if (!seen || !seated.has(i)) return [];
    const name = fit(i === 0 ? mainName : seen.name || t('Helper'), 9.5, 96);
    const [x, y] = at(SEATS[i].x, SEATS[i].y, 0);
    const wide = widthOf(name, 9.5) + 14;
    const left = Math.max(4, Math.min(WIDTH - wide - 4, x - wide / 2));
    let top = y + 12;
    // Neighbours on the sofa: the next label goes below the one that is there.
    for (const other of taken) if (left < other.right + 3 && left + wide > other.left - 3 && Math.abs(top - other.top) < 20) top = other.top + 21;
    taken.push({ left, right: left + wide, top });
    const line = (y, size, more, words) => `<text x="${(wide / 2).toFixed(1)}" y="${y}" font-size="${size}"${direction(words)} ${more}>${clean(words)}</text>`;
    const middle = (left + wide / 2).toFixed(1);
    const spot = size === 1 ? `translate(${left.toFixed(1)} ${top.toFixed(1)})` : `translate(${middle} ${top.toFixed(1)}) scale(${size.toFixed(3)}) translate(${(-wide / 2).toFixed(1)} 0)`;
    return [`<g transform="${spot}"><rect width="${wide.toFixed(1)}" height="15.5" rx="7" fill="#2b1c14" fill-opacity="0.92"/>${line(11, 9.5, 'font-weight="700" fill="#ffe9c9"', name)}</g>`];
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}"><g text-anchor="middle" font-family="system-ui, 'Segoe UI', sans-serif">${tags.join('')}</g></svg>`;
}

/** Drawings by what they show. */
const drawings = new Map();
const once = (key, draw) => {
  if (drawings.size > 260) drawings.clear(); // someone drags the edge of the window
  if (!drawings.has(key)) drawings.set(key, draw());
  return drawings.get(key);
};

/** Nobody has touched anything: all of the café, with its lights on. */
const PLAIN = { view: 'whole', isDark: false, isDimming: false, hasCup: false, isCalled: false };

/** What moves too much to stand still in the drawing. hooks/life.ts has its own. */
const ALIVE = /^(fall|firefly|butterfly|shooting)/;

/**
 * One drawing that stands still, and hooks/life.ts, which lets it live.
 * @param room the drawings of the empty room, from the finest to the roughest, like `things.back`
 * @param shot from where one sees it, how the lights are, see hooks/cinema.js, and whether somebody needs the user
 * @param more what is there at times: the `weather`, `special` and `record` as `{ name, svg }` and `{ svg, plays }`,
 *   what the barista `says`, a `recipe` as a card, the `moment` when the café opens or closes, how many of the
 *   `beans` are left in percent, the `pause` without any as `{ words, time }`, and the `truck` with new ones as a drawing
 * @param whole see hooks/whole.js
 * @returns one element without anything around it or beside it, or the app shows the drawing alone and nothing moves any more
 */
export function behind({ Svg, Shader }, { whole, ...options }) {
  const { things: { theme }, scene, now, shot = PLAIN, more = {} } = options;
  scene.paint(Boolean(Shader) && isNear(frameOf(options.viewport, shot.view)));
  const { layers, frame, seen } = still(() => briefly(() => compose(options)));
  const { svg } = whole.show(layers, frame, now / 1000, { signs: signsOf(scene, seen), around: aroundOf(theme, now, more.weather), isDimming: shot.isDimming, isLow: shot.isLow, heldTo: scene.heldTo(now) / 1000, isWaited: scene.isAnyWaited }, asked(options), more.says ?? '');
  scene.shown(now, whole);
  const drawing = Svg({ source: svg, alt: ' ' });
  const life = Shader && lifeOf(whole, { scene, now, shot, moment: more.moment, plays: more.record?.plays });
  // Where nothing plays it, such as for someone who wants less motion, the drawing alone is a café as well.
  return life ? Shader({ module: './life.ts', values: life, children: [drawing] }) : drawing;
}

/** What the user has asked for: that shows soon in the one drawing. */
const asked = ({ more = {} }) => `${JSON.stringify(design())} ${spoken()} ${more.recipe?.name}`;

/** Everything in the café, from back to front: `{ key, svg, light }` and so on, see `Whole.draw`. */
function compose({ room, things, scene, view, mainName, now, viewport, shot = PLAIN, more = {} }) {
  const frame = frameOf(viewport, shot.view);
  const { weather, special: thing, record, says, recipe, moment, hasBill, beans = null, pause, truck } = more;
  /** A slip of paper on the bar. What it says is in the row above the prompt. */
  const hasSlip = hasBill || view.hasReceipt;
  const { theme } = things;
  const { mode } = design();
  const layer = (key, svg, light) => ({ key, svg: settled(svg), light });
  const fixed = (key, draw) => once(key, () => layer(key, draw()));
  /** The same place in each version of the café: `draw` gives a drawing, or parts of one, for a light and how the theme looks in it. */
  const lookOf = (light) => sceneOf(theme, light, now, weather);
  const isBoth = lights().length > 1;
  const each = (name, draw, stampOf = ({ stamp }) => `${stamp} ${mode}`) => lights().flatMap((light) => once(`${name} ${lookOf(light).key} ${mode}`, () => {
    const drawn = draw(light, lookOf(light));
    const all = typeof drawn === 'string' ? [drawn] : drawn.filter(({ name: part }) => !ALIVE.test(part)).map(({ svg }) => svg);
    return all.map((svg, i) => ({ ...layer(`${name.split(' ')[0]}-${light}${i ? `-${i}` : ''}`, svg, isBoth ? light : undefined), stamp: stampOf(lookOf(light)), canWait: i > 0 }));
  }));
  /** Each light that is drawn, with the class that shows it in one drawing with both. */
  const looks = lights().map((light) => [isBoth ? { day: 'v', night: 'w' }[light] : '', light, lookOf(light)]);
  const keys = looks.map(([, , { key }]) => key), stamp = `${looks.map(([, , look]) => look.stamp)} ${mode}`;
  /** What changes with the hour or the weather comes with the next drawing, and is no reason for one: the app stops everything that moves for it. */
  const later = (key, drawn) => ({ ...drawn, key, stamp });
  /** The same drawing from fine to rough. */
  const fine = (key, all, draw = (svg) => svg) => ({ key, levels: all.map((svg, i) => fixed(`${key} ${i}`, () => draw(svg)).svg) });
  const petAt = scene.petAt(now, false);
  const near = isClose(shot.view);
  const card = recipe && cardOf(recipe, viewport, shot.view);
  const { wide: pixels, list } = windowOf(viewport);
  const inFrame = (from, side) => (v) => Math.round(from + (v / pixels) * side);
  const beside = list ? { left: [list, list + 170].map(inFrame(frame[0], frame[2])), top: [TITLE, TITLE + 46].map(inFrame(frame[1], frame[2])) } : null;
  /** Labels are never smaller than in a picture as large as the café. */
  const size = 1.2 * (near ? frame[2] / frameOf(viewport)[2] : Math.max(1, frame[2] / windowOf(viewport).wide));
  // The messages lie on paper, so names and signs can be there between them. In a narrow window there is nothing between them but the right end.
  const seen = (seat) => (near ? isFree(placeOf(seat), viewport, shot.view) : isWideWindow(viewport) || seat === 0 || seat === 2);
  // Where the replies begin they would cut a name in two, so that one is only above the prompt.
  const [start] = (!near && coveredBy(viewport, shot.view)) || [-Infinity];
  const isNamed = (seat) => seen(seat) && Math.abs(at(SEATS[seat].x, SEATS[seat].y)[0] - start) > 32;
  const names = () => labels({ ...view, guests: view.guests.map((guest, i) => (isNamed(i) && scene.isDrawn(i) ? guest : null)) }, mainName, scene.seated, size);
  // What the barista says stands between the list of sessions and the conversation, where there is room for it.
  const strip = start - inFrame(frame[0], frame[2])(list);
  const aside = strip > 100 && start < 250 ? { x: start - 18, most: Math.min(190, strip - 56) } : {};
  const { casts } = scene;
  const layers = [
    ...each('ground', (light, look) => ground(look)),
    ...each('far', (light, look) => look.far()),
    // The app has its own colour for the list by day, unless the user has chosen the light mode.
    ...(beside ? each(`edge ${frame}`, (light) => edge(beside, light === 'day' && isBoth ? '#f2f1ec' : gardenOf(theme, light)), () => `${frame} ${stamp} ${beside.left} ${beside.top}`) : []),
    later('back', fine(`back ${theme} ${keys}`, things.back, (svg) => inLights(svg, looks))),
    ...each('near', (light, look) => look.near()),
    later('street', fixed(`street ${keys}`, () => doorIn(looks))),
    fine(`room-${design().colours}`, room),
    ...each('light', lightParts),
    fixed(`front-${things.theme}`, () => things.front),
    fixed(`sign-${design().outfit}`, signOnBar),
    casts.bar,
    // A few beans less are no reason for a new drawing, and neither is a cup or the arm of the record player.
    ...(record ? [{ ...fixed(`record-${record.plays}`, () => player(record.svg, record.plays)), canWait: true }] : []),
    ...(beans === null ? [] : [{ ...fixed(`jar-${beans}`, () => jar(beans)), canWait: true }]),
    ...(shot.hasCup ? [{ ...fixed(`cup-${hasSlip}`, () => cup(hasSlip)), canWait: true }] : []),
    ...casts.people,
    fixed(`ball-${design().pet}`, ball),
    fixed(`pet-${petAt.key}-${design().pet}-${design().fur}`, petAt.draw),
    ...scene.visitors(now).map(({ key, draw }) => layer(key, draw())),
    ...(thing ? [fixed(`special-${thing.name}`, () => special(thing.name, thing.svg))] : []),
    later('air', fixed(`air ${keys}`, () => airOf(looks))),
    ...(truck ? [fixed('truck', () => delivery(truck))] : []),
    // A helper is no reason for a new drawing. Their name could only be in one, and would need another one to go, so only whoever is drawn has it.
    fixed(`named ${mainName} ${isNamed(0)}`, () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1030 600"></svg>'),
    { ...layer('labels', names()), canWait: true },
    ...(hasSlip ? [{ ...fixed('slip', () => slip('')), canWait: true }] : []),
    ...(card ? [] : view.isNew ? [layer('welcome', welcome(aside))] : says ? [layer('says', saying(says, aside))] : []),
    ...(pause ? chatPlaces(scene.seated).map((place, i) => fixed(`chat-${i}-${place}`, () => chatter(place, i))) : []),
    ...(pause && !moment ? [fixed(`closed-${pause.words}-${pause.time}`, () => closedBoard(pause.words, pause.time))] : []),
    ...(moment?.isClosing || pause ? [] : [{ ...fixed(`board-${spoken()}`, () => board(t('Open'))), canWait: true }]),
    ...(card ? [layer('recipe', card.svg)] : []),
  ];
  return { layers, frame, seen };
}
