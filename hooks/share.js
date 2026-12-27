// A postcard of the café to send to others: the room, whoever is there and the pet, with a
// stamp and a greeting. It has no names, no labels and nothing of the conversation.

import { ground } from './behind.js';
import { still } from './design.js';
import { special } from './extras.js';
import { isRightToLeft, spoken, t } from './language.js';
import { pet } from './pets.js';
import { at, CAT, HEIGHT, WIDTH } from './plan.js';
import { Scene } from './scene.js';
import { air, backdrop } from './scenery.js';
import { inLight, sceneOf } from './things.js';

/** The size of the card in pixels. The picture has twice as many. */
export const PAGE = [1400, 980];
/** The picture on it: left, top, wide and high. */
const VIEW = [28, 28, 1344, 834];

/** The café fills most of the picture, with some of its ground around it. */
const high = (WIDTH * 1.06 * VIEW[3]) / VIEW[2];
const FRAME = [-WIDTH * 0.03, (HEIGHT - high) / 2 - 12, WIDTH * 1.06, high];

const INK = '#5b3a29', PAPER = '#fbf4e6', RED = '#b9583a';
const place = ([left, top, wide, tall]) => `left:${left}px;top:${top}px;width:${wide}px;height:${tall}px`;
const image = (svg, box) => `<img style="${place(box)}" src="data:image/svg+xml,${encodeURIComponent(svg).replaceAll("'", '%27')}">`;

/** A stamp with the pet of the café, on paper with teeth. */
function stamp() {
  const [x, y] = at(...CAT, 0);
  const teeth = [];
  for (let i = 0; i <= 10; i++) teeth.push([i * 12, 0], [i * 12, 144]);
  for (let i = 1; i < 12; i++) teeth.push([0, i * 12], [120, i * 12]);
  const paper = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 132 156" width="132" height="156"><defs><mask id="teeth"><rect width="120" height="144" fill="#fff"/>${teeth.map(([u, v]) => `<circle cx="${u}" cy="${v}" r="4" fill="#000"/>`).join('')}</mask></defs><g mask="url(#teeth)"><rect width="120" height="144" fill="#fffaf0"/><rect x="11" y="11" width="98" height="122" fill="#f0c9a4"/><circle cx="60" cy="70" r="42" fill="#fbe6c6"/></g></svg>`;
  const animal = still(() => pet(true)).replace(/viewBox="[^"]*"( width="[^"]*" height="[^"]*")?/, `viewBox="${x - 30} ${y - 48} 60 60" width="96" height="96"`);
  return image(paper, [0, 0, 132, 156]) + image(animal, [18, 24, 96, 96]);
}
/** The mark of the post office with the day, in an `ink` that shows on what is under it. */
function mark(now, ink) {
  const date = new Date(now), two = (v) => `${v}`.padStart(2, '0');
  const day = [two(date.getDate()), two(date.getMonth() + 1), date.getFullYear()].join('.');
  const wave = (y) => `<path d="M8 ${y}q14-9 28 0t28 0 28 0 28 0"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 130" width="270" height="130" style="left:-186px;top:52px"><g transform="rotate(-9 135 65)" fill="none" stroke="${ink}" stroke-width="2.6" opacity=".62">${[42, 56, 70, 84].map(wave).join('')}<circle cx="190" cy="64" r="54"/><circle cx="190" cy="64" r="37"/><g fill="${ink}" stroke="none" font-family="Segoe UI,sans-serif" font-weight="700" text-anchor="middle"><text x="190" y="69" font-size="13">${day}</text><path id="arc" d="M144.5 64a45.5 45.5 0 0 1 91 0" fill="none"/><text font-size="12" letter-spacing="2.5"><textPath href="#arc" startOffset="71">CORE CAFFÈ</textPath></text></g></g></svg>`;
}

/**
 * One page for the browser that takes the picture. All of it is in the page itself.
 * @param light `day` or `night`
 * @param thing what stands in the room today, as `{ name, svg }`, or null
 */
export function page({ room, things, guests, now, isAwake, light, thing = null }) {
  // Everybody is in their place, also those who are on their way in the café. Nobody waits for anything on a card.
  const scene = new Scene();
  scene.update(guests.map((guest) => (guest?.pose === 'waiting' ? { ...guest, pose: 'work', kind: 'think' } : guest)), now, true);
  const look = sceneOf(things.theme, light, now);
  const sky = (depth) => look[depth]().map(({ svg }) => svg);
  const layers = [
    ground(look), ...sky('far'), inLight(things.back, look), ...sky('near'), scene.door(light, look, now),
    ...room, backdrop(light, look), ...(thing ? [special(thing.name, thing.svg)] : []), things.front,
    ...scene.barista, ...scene.people.map(({ svg }) => svg), pet(isAwake), air(light, look),
  ].flat();
  const framed = (svg) => svg.replace(/viewBox="0 0 ([\d.]+) [\d.]+"( width="[\d.]+" height="[\d.]+")?/, (_, width) => `viewBox="${FRAME.map((v) => (v * width) / WIDTH).join(' ')}" width="${VIEW[2]}" height="${VIEW[3]}"`);
  const images = layers.map((svg) => image(framed(svg), [0, 0, VIEW[2], VIEW[3]])).join('');
  const hello = t('Greetings from the café');
  return `<!DOCTYPE html><html lang="${spoken()}"><meta charset="utf-8"><title>Core Caffe</title><style>`
    + `body{margin:0;overflow:hidden}main{position:relative;width:${PAGE[0]}px;height:${PAGE[1]}px;overflow:hidden;background:${PAPER};color:${INK}}img,svg,section{position:absolute;display:block}`
    + `section.view{overflow:hidden;border-radius:6px}p{position:absolute;margin:0;white-space:nowrap;line-height:${PAGE[1] - VIEW[1] - VIEW[3]}px;top:${VIEW[1] + VIEW[3]}px}`
    + `.hello{left:52px;font:italic 600 46px "Segoe Script","Segoe Print","Bradley Hand",cursive,"Segoe UI",sans-serif}.name{right:52px;font:700 24px "Segoe UI",system-ui,sans-serif;letter-spacing:3px;color:${RED}}.hello,.name{line-height:${PAGE[1] - VIEW[1] - VIEW[3]}px}</style>`
    + `<main><section class="view" style="${place(VIEW)}">${images}</section><section style="${place([PAGE[0] - 186, 50, 132, 156])};transform:rotate(3deg);filter:drop-shadow(0 3px 5px rgba(40,20,10,.35))">${mark(now, light === 'day' ? INK : PAPER)}${stamp()}<section style="${place([6, 6, 120, 144])};overflow:hidden">${mark(now, INK).replace('left:-186px;top:52px', 'left:-192px;top:46px')}</section></section>`
    + `<p class="hello" dir="${isRightToLeft() ? 'rtl' : 'ltr'}">${hello}</p><p class="name">core caffè</p></main></html>`;
}
