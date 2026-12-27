// The parts of the café that need no Claude Code: when something happens, and what it says.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { Beans, timeOf } from '../hooks/beans.js';
import { stuckFor, targetOf, Team, timeOn, untilChange } from '../hooks/team.js';
import { Bill, short } from '../hooks/bill.js';
import { Cinema } from '../hooks/cinema.js';
import { birthdayOf, board, specialOn } from '../hooks/extras.js';
import { speak } from '../hooks/language.js';
import { Napkins } from '../hooks/napkins.js';
import { think } from '../hooks/moves.js';
import { at, DOOR, ROOM, SEATS, WINDOW } from '../hooks/plan.js';
import { coffees, recipeFor } from '../hooks/recipes.js';
import { person } from '../hooks/rig.js';
import { FRESH, hasShower, kindOf, known, untilShower } from '../hooks/weather.js';

const calm = { isWorking: true, isHeld: false };
const HOUR = 60 * 60 * 1000;

test('the lights go down when nobody types, and come back at the first key', () => {
  const cinema = new Cinema();
  cinema.update(0, calm);
  assert.equal(cinema.update(89, calm), 90);
  assert.equal(cinema.isDark, false);
  assert.equal(cinema.update(90, calm), null);
  assert.deepEqual([cinema.isDark, cinema.isDimming(91), cinema.isDimming(96)], [true, true, false]);
  assert.equal(cinema.touch(), true);
  cinema.update(280, calm);
  assert.equal(cinema.isDark, false);
  assert.equal(cinema.touch(), false);
});

test('the lights stay on while Claude waits, and later go down where nobody works', () => {
  const waiting = new Cinema();
  waiting.update(0, calm);
  waiting.update(500, { ...calm, isHeld: true });
  assert.equal(waiting.isDark, false);
  const idle = new Cinema();
  idle.update(0, { ...calm, isWorking: false });
  idle.update(299, { ...calm, isWorking: false });
  assert.equal(idle.isDark, false);
  idle.update(300, { ...calm, isWorking: false });
  assert.equal(idle.isDark, true);
});

test('work that is done in the dark brings the light back, and a cup if it went well', () => {
  for (const isGood of [true, false]) {
    const cinema = new Cinema();
    cinema.update(0, calm);
    cinema.update(90, calm);
    cinema.ended(isGood);
    cinema.update(100, { ...calm, isWorking: false });
    assert.equal(cinema.isDark, false);
    assert.equal(cinema.hasCup, isGood);
    cinema.touch();
    cinema.update(120, { ...calm, isWorking: false });
    assert.equal(cinema.hasCup, false);
  }
  // Whoever is there reads the answer in peace.
  const seen = new Cinema();
  seen.update(0, calm);
  seen.ended(true);
  seen.update(5, calm);
  assert.equal(seen.hasCup, false);
});

test('special days come and go, and a birthday is before all of them', () => {
  const on = (month, day, birthday, year = 2026) => specialOn(new Date(year, month - 1, day, 12).getTime(), birthday);
  assert.deepEqual([[12, 14], [12, 15], [1, 2], [1, 3], [10, 23], [10, 24], [10, 31], [11, 1]].map((date) => on(...date)), [null, 'tree', 'tree', null, null, 'pumpkins', 'pumpkins', null]);
  assert.equal(on(12, 24, [24, 12]), 'cake');
  assert.equal(on(12, 25, [24, 12]), 'tree');
  assert.equal(on(2, 28, [29, 2]), 'cake');
  assert.equal(on(2, 28, [29, 2], 2028), null);
  assert.equal(on(2, 29, [29, 2], 2028), 'cake');
  assert.deepEqual(['14.03', '14/3', ' 1-12 ', '29.02', '31.04', '0.5', '3.13', 'March', ''].map(birthdayOf), [[14, 3], [14, 3], [1, 12], [29, 2], null, null, null, null, null]);
});

test('the weather is one of a few kinds, and an old one is not used', () => {
  const kinds = [0, 3, 45, 61, 73, 95].map(kindOf);
  assert.ok(kinds.includes('rain') && kinds.includes('snow') && kinds.includes('fog'));
  assert.equal(known(null, 0), null);
  assert.equal(known({ kind: 'rain', at: 0 }, FRESH), 'rain');
  assert.equal(known({ kind: 'rain', at: 0 }, 24 * HOUR), null);
  // Without a city: now and then a shower by day, never at night.
  const midnight = new Date(2026, 5, 10).getTime();
  const minutes = Array.from({ length: 24 * 60 }, (_, i) => i).filter((i) => hasShower(midnight + i * 60000));
  assert.ok(minutes.length >= 13 && minutes.length <= 30, `${minutes.length}`);
  assert.ok(minutes.every((i) => i >= 10 * 60 && i < 22.5 * 60));
  assert.ok(untilShower(midnight) > 0);
});

test('every coffee has its recipe, by its own name and in the language of the café', async () => {
  const { texts } = JSON.parse(await readFile(new URL('../languages/tr.json', import.meta.url), 'utf8'));
  assert.ok(texts['Turkish coffee']);
  speak('tr');
  for (const words of ['americano', 'Americano', 'cafe-americano', 'flat white', 'cold brew']) assert.ok(recipeFor(words)?.steps.length >= 3, words);
  assert.equal(recipeFor(''), null);
  assert.equal(recipeFor('design'), null);
  assert.equal(coffees().length, 10);
});

test('the bill has only what the API reported, and helpers who finish later belong to it', () => {
  const bill = new Bill();
  bill.begin();
  bill.add(undefined);
  bill.close();
  assert.equal(bill.last, null);
  bill.add({ input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 850, cache_read_input_tokens: 90000 });
  bill.close();
  assert.deepEqual(bill.last, { fresh: 1000, helpers: 0, again: 90000 });
  bill.add({ input_tokens: 0, output_tokens: 500 }, true);
  assert.equal(bill.last.helpers, 500);
  assert.equal(bill.last.fresh, 1500);
  bill.begin();
  assert.equal(bill.last, null);
  assert.equal(bill.session.fresh, 1500);
  speak('en');
  assert.equal(short(42600), '43K');
  speak('tr');
});

test('napkin notes become one message, and stay until it has arrived', () => {
  const napkins = new Napkins();
  napkins.isOpen = true;
  napkins.add('  ');
  assert.equal(napkins.notes.length, 0);
  assert.equal(napkins.isOpen, false);
  napkins.add(' Renk mavi olsun ');
  assert.equal(napkins.hand().text, 'Renk mavi olsun');
  napkins.notes.forEach((note) => { note.isOut = false; });
  napkins.add('Test\nekle');
  const first = napkins.hand();
  assert.equal(first.text, '1. Renk mavi olsun\n2. Test\n   ekle');
  assert.equal(napkins.waiting.length, 0);
  assert.equal(napkins.kept.notes.length, 2, 'on their way they are still kept');
  first.back();
  assert.equal(napkins.waiting.length, 2);
  napkins.remove(napkins.waiting[0]);
  napkins.hand().gone();
  assert.deepEqual(napkins.kept, { notes: [], draft: '' });
  napkins.recall({ notes: ['a', 'b'], draft: 'yarım' });
  assert.deepEqual(napkins.kept, { notes: ['a', 'b'], draft: 'yarım' });
});

test('the slips of the helpers say what each does, and never what is in it', () => {
  assert.equal(targetOf({ file_path: 'C:\\Users\\me\\shop\\prices.ts', content: 'secret' }), 'prices.ts');
  assert.equal(targetOf({ command: 'npm test\nrm x' }), 'npm test');
  assert.equal(targetOf({ command: 'a'.repeat(80) }).length, 40);
  assert.equal(targetOf({ content: 'secret' }), '');
  const team = new Team();
  for (let i = 0; i < 8; i++) team.joined(`h${i}`, { name: `Job ${i}`, seat: 1 }, 1000 * i);
  team.joined('below', { name: 'x', parent: 'h1' }, 0);
  assert.equal(team.members.length, 8);
  assert.equal(team.member('h1').more, 1);
  assert.equal(team.shown.others, 3);
  // Whoever needs the user is always there, and nobody changes places.
  team.asksFor('h7', 'Bash', 'npm audit');
  assert.deepEqual(team.shown.some.map(({ id }) => id), ['h0', 'h1', 'h2', 'h3', 'h7']);
  team.goesOn('h7');
  team.ended('h0', true, 9000);
  team.ended('h2', false, 9000);
  assert.deepEqual([team.member('h0').state, team.member('h2').state, team.working.length], ['done', 'failed', 6]);
  assert.equal(timeOn(team.member('h0'), 99000), 0);
  assert.equal(timeOn(team.member('h1'), 26000), 20000);
  team.steps('h1', 'Read', 'tr.json', 0);
  assert.equal(stuckFor(team.member('h1'), 4 * 60000), 0);
  assert.equal(stuckFor(team.member('h1'), 5 * 60000), 5 * 60000);
  assert.equal(untilChange([], 0), null);
  assert.ok(untilChange([{ since: 0 }], 4000) <= 6100);
  team.begin();
  assert.equal(team.members.length, 6);
});

const NOW = Date.UTC(2026, 11, 22, 12);
const limits = (five, seven = 40, hours = 2) => [
  { kind: 'five_hour', percentUsed: five, resetsAt: new Date(NOW + hours * HOUR).toISOString() },
  { kind: 'seven_day', percentUsed: seven, resetsAt: new Date(NOW + 90 * HOUR).toISOString() },
  { kind: 'spend_limit', percentUsed: 100 },
];

test('the jar shows what is left of the fullest limit, and nothing where nothing is reported', () => {
  const beans = new Beans();
  assert.equal(beans.left(NOW), null);
  beans.read(limits(62.5));
  assert.equal(beans.left(NOW), 38);
  beans.read(limits(10, 90));
  assert.equal(beans.left(NOW), 10);
  // The short limit has renewed since then.
  beans.read(limits(95, 40));
  assert.equal(beans.left(NOW + 3 * HOUR), 60);
});

test('the barista warns once on each level', () => {
  const beans = new Beans();
  const told = [70, 81, 85, 96, 97, 100].map((used) => (beans.read(limits(used)), beans.warning(NOW)));
  assert.deepEqual(told, [null, 19, null, 4, null, null]);
});

test('a break needs a refusal and a limit that is used up', () => {
  const beans = new Beans();
  beans.read(limits(100));
  assert.equal(beans.runsOut(NOW), false);
  // Too many requests in a minute is no reason to close.
  const quick = new Beans();
  quick.read(limits(50));
  quick.refused(NOW, true);
  assert.equal(quick.runsOut(NOW), false);
  beans.refused(NOW, true);
  assert.equal(beans.runsOut(NOW), true);
  assert.equal(beans.runsOut(NOW), false);
  assert.equal(beans.left(NOW), 0);
  assert.equal(beans.break.until, NOW + 2 * HOUR);
  assert.equal(beans.isOver(NOW + HOUR), false);
  assert.equal(beans.isOver(NOW + 2 * HOUR), true);
  beans.end();
  assert.equal(beans.isBack, true);
});

test('the break is still there after the app was closed, and only its own session goes on', () => {
  const kept = { at: NOW, until: NOW + HOUR, isUnfinished: true, session: 'a' };
  const recall = (session, now) => { const beans = new Beans(); beans.recall(kept, session, now); return beans; };
  assert.equal(recall('a', NOW).break.isUnfinished, true);
  assert.equal(recall('b', NOW).break.isUnfinished, false);
  assert.equal(recall('a', NOW + 2 * HOUR).isBack, true);
  assert.equal(recall('b', NOW + 2 * HOUR).isBack, false);
  assert.equal(recall('a', NOW + 48 * HOUR).isBack, false);
});

test('the time has its day if it is far away', () => {
  speak('en');
  assert.match(timeOf(NOW + HOUR, NOW), /^\d\d:\d\d/);
  assert.match(timeOf(NOW + 90 * HOUR, NOW), /^\w{3}/);
  speak('tr');
});

test('a face stays within its head and a raised arm begins under it, from every side', () => {
  const look = { skin: '#efc09a', hair: '#a8693a', shirt: '#8fa3ad' };
  for (let yaw = 0; yaw < 6.3; yaw += 0.1) {
    const pose = { ...think(SEATS[0]).at(1), yaw };
    const items = person(look, pose, { isSeated: true });
    const head = items.find(({ key }) => key === 'head');
    for (const { key, v } of head.items.filter(({ key }) => /^(eye|mouth|cheek)/.test(key))) assert.ok(Math.hypot(...v) <= 13, `${key} at ${yaw.toFixed(1)}`);
    for (const { key, near } of items.filter(({ key }) => /^upper/.test(key))) assert.ok(near < head.near, `${key} at ${yaw.toFixed(1)}`);
  }
  assert.ok(person(look, think(SEATS[0]).at(1), { isSeated: true }).some(({ key }) => key.startsWith('upper')));
});

test('the board over the door stays on the wall in every language, with all of its word', async () => {
  const folder = new URL('../languages/', import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith('.json'))) {
    const word = /"Open": "([^"]+)"/.exec(await readFile(new URL(file, folder), 'utf8'))[1];
    const svg = board(word);
    assert.ok(svg.includes(`>${word}</text>`), file);
    const plates = [...svg.matchAll(/matrix\(37\.45 21\.91 0 42\.95 (\S+) (\S+)\)"><rect x="(\S+)" y="(\S+)" width="(\S+)" height="(\S+)"/g)];
    assert.ok(plates.length, file);
    for (const [, right, down, x, y, wide, tall] of plates) {
      const left = +right + 37.45 * x, end = left + 37.45 * wide;
      // The edge of the wall falls to the right as steeply as the board.
      const edge = at(0, 0, ROOM.top)[1] + ((left - at(0, 0)[0]) * 21.91) / 37.45;
      assert.ok(+down + 21.91 * x + 42.95 * y > edge, `${file} is over the edge`);
      assert.ok(+down + 21.91 * x + 42.95 * (+y + +tall) < edge + 42.95 * (ROOM.top - DOOR.top), `${file} is over the open door`);
      assert.ok(left > at(WINDOW.right, 0)[0] && end < at(DOOR.right + 0.5, 0)[0], `${file} is too wide`);
    }
  }
});
