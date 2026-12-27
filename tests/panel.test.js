// Drives the mod's hooks with a stand-in for Claude Code. Run with: node --test
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { codeOf, direction, languageOf, learnAll, speak, t } from '../hooks/language.js';
import { size } from '../hooks/ink.js';
import { lookOf } from '../hooks/people.js';
import { Scene } from '../hooks/scene.js';
import { way } from '../hooks/moves.js';
import { at, DOOR, SEATS } from '../hooks/plan.js';
import { GAP, HEARS, OPENS, PACE, rise, say, SITS, tables, UNPACKS, waits, walkTo, Ways } from '../hooks/ways.js';
import { VISITOR_LOOKS, VISITORS, visitorOf } from '../hooks/visitors.js';
import { LONGEST, Whole } from '../hooks/whole.js';
import { pageOf } from '../hooks/yours.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = {
  list: async (path) => (await readdir(path)).map((name) => ({ name, kind: 'file' })),
  read: async (path) => readFile(path, 'utf8'),
};
await learnAll({ plugin: { root }, fs: files });
speak('tr');

let copy = 0;

/** What the one drawing behind the conversation would be made of now, from back to front, and what the last one was made of. */
let layers = [], drawnOf = [];
const { draw: drawWhole, show: showWhole } = Whole.prototype;
Whole.prototype.draw = function draw(all, ...rest) {
  drawnOf = all;
  return drawWhole.call(this, all, ...rest);
};
Whole.prototype.show = function show(all, ...rest) {
  layers = all;
  return showWhole.call(this, all, ...rest);
};

/** The seats in which hooks/life.ts shows somebody, by its values. */
const sitting = ({ front, back, dim }) => [0, 1, 2, 3, 4, 5].filter((seat) => {
  const who = dim % 256, isOf = (who >> (seat - 1)) & 1, sign = Math.floor((seat < 3 ? front : back) / 10 ** (seat % 3)) % 10;
  return !seat || (who < 128 ? sign : who < 160 ? isOf : sign && !isOf);
});
/** What hooks/life.ts hears about those who come and go: 0 while nobody does, and 160 or more once they get up. */
const toldOf = ({ dim }) => (dim % 256 >= 128 && dim % 256 < 160 ? 0 : dim % 256);

/** In which seat everybody sits, by their id. */
const seated = () => new Map(guests.flatMap((there, seat) => (seat && Ways.isIn(there) ? [[there.who, seat]] : [])));
let guests = [];
const { shown: shownIn } = Scene.prototype;
Scene.prototype.shown = function shown(...rest) {
  guests = this.guests;
  return shownIn.apply(this, rest);
};

/** A freshly loaded mod, and `fire` to raise an event. */
async function load() {
  const { register } = await import(`../hooks/register.js?copy=${copy++}`);
  const hooks = [];
  register((name, ...rest) => hooks.push({ name, matcher: rest.length > 1 ? rest[0] : {}, run: rest.at(-1) }));

  const app = { panes: [], prompts: [], notes: [], history: [], store: { language: 'tr' }, timers: [], runs: [], photos: [], platform: 'windows', hour: 12, month: 11, seconds: 0, redrawn: [] };
  const element = (type) => (props) => ({ type, props });
  const names = ['Box', 'Text', 'Image', 'Shader', 'Svg', 'Input', 'Markdown', 'Button', 'Select'];
  const $ = {
    clock: {
      now: async () => new Date(2026, app.month, 22, app.hour).getTime() + app.seconds * 1000,
      every() {},
      after(ms, run) {
        const timer = { at: app.seconds + ms / 1000, run };
        app.timers.push(timer);
        return { cancel: () => { app.timers = app.timers.filter((other) => other !== timer); } };
      },
    },
    session: {
      model: async () => 'claude-opus-5-6',
      surfaces: async () => [app.isTerminal ? 'terminal' : 'desktop'],
      messages: async () => app.history,
      info: async () => ({ platform: app.platform }),
      id: async () => 'session-1',
      usage: async () => ({ rateLimits: app.limits ?? [] }),
      send: async (note) => (app.notes.push(note), app.drop ? { isDelivered: false, reason: app.drop } : { isDelivered: true }),
    },
    process: {
      run: async (argv, options) => {
        app.runs.push({ argv, ...options });
        return app.isBroken ? { exitCode: 1, stdout: '', stderr: 'gone\n' } : { exitCode: 0, stdout: JSON.stringify(app.photos), stderr: '' };
      },
    },
    store: { get: async (key) => app.store[key], set: async (key, value) => { app.store[key] = value; } },
    command: { register: async () => {} },
    prompt: { submit: async (prompt) => (app.prompts.push(prompt), app.drop ? { drop: app.drop } : { text: prompt.text }) },
    theme: {
      set: async (theme) => { app.theme = theme; if (app.hasBackdrops) return { isDrawn: true, requestId: 't' }; if (app.isAlone) return { isDrawn: false, requestId: 't', reason: 'no window yet' }; if (!theme.backdrop) return { isDrawn: false, reason: 'nothing draws it' }; app.theme = null; throw new Error('nothing draws it'); },
      clear: async () => { app.theme = null; return { isDrawn: false, reason: 'the theme is cleared' }; },
    },
    audio: { play: async (what) => { app.played = [...(app.played ?? []), what.asset]; } },
    plugin: { name: 'core-caffe', root },
    state: { get: async ({ key }) => { app.reads = [...(app.reads ?? []), key]; return { value: 0, version: 1 }; }, set: async ({ key }) => { app.redrawn.push(key); return { isSet: true, version: 2 }; } },
    env: { get: async (name) => ({ TEMP: 'C:\\Temp' })[name] },
    fs: {
      list: files.list,
      write: async (path, data) => { app.files = { ...app.files, [path]: data }; },
      read: async (path, options) => {
        if (app.isBroken) throw new Error('gone');
        return options?.as === 'bytes' ? { base64: (await readFile(path)).toString('base64') } : readFile(path, 'utf8');
      },
    },
    ui: {
      invalidate() { app.redrawn.push('all'); },
      blit: async (cells) => { app.blits = [...(app.blits ?? []), cells]; return app.panes.length ? {} : { deny: 'not mounted' }; },
      open: async ({ id }) => app.panes.push({ id }),
      close: async () => app.panes.pop(),
      scroll: async (to) => { app.scrolled = [...(app.scrolled ?? []), to]; return {}; },
      focus: async () => ({}),
      toast: async (text) => { app.toasts = [...(app.toasts ?? []), text]; },
      panes: async () => app.panes,
      resolve: () => Object.fromEntries((app.isTerminal ? ['Box', 'Text', 'Input', 'Markdown', 'Button', 'Raster'] : names).map((name) => [name, element(name)])),
    },
  };
  app.fire = (name, event = {}, core = async () => ({})) => {
    const hook = hooks.find((h) => h.name === name && Object.entries(h.matcher).every(([k, v]) => event[k] === v));
    const answer = hook.run($, event, core);
    // Claude would read whatever a command answers, and the café costs no tokens.
    return name === 'command.run' ? answer.then((given) => { assert.deepEqual(given, {}, `/cafe ${event.args ?? ''}`); return given; }) : answer;
  };
  /** Everything the panel holds, as one flat list. */
  app.draw = async (surface = 'desktop', bodyColumns = 70, bodyRows = 40) => {
    const all = [];
    const walk = (node) => {
      all.push(node);
      for (const child of node.props?.children ?? []) walk(child);
    };
    walk(await app.fire('ui.render', { component: 'Pane', requestId: 'core-caffe', surface, props: { bodyColumns, placement: 'dock', scroll: { bodyRows } } }));
    return all;
  };
  /**
   * What lies behind the conversation: hooks/life.ts and the café. The app shows the drawing alone and nothing moves as
   * soon as there is a box around them or a second drawing, so every test that looks there sees to that.
   */
  app.behind = async (viewport = { columns: 107, rows: 45 }) => {
    app.viewport = viewport;
    const isAlone = (all) => {
      assert.deepEqual(all.map(({ type }) => type), ['Shader', 'Svg'], 'one drawing, and nothing around it or beside it');
      return all;
    };
    const all = [];
    const walk = (node) => {
      all.push(node);
      for (const child of node.props?.children ?? []) walk(child);
    };
    walk(await app.fire('ui.render', { component: 'Backdrop', requestId: 't', surface: 'desktop', viewport, props: { plugin: 'core-caffe', scene: 'cafe' } }));
    return isAlone(all);
  };
  /** The row above the prompt with all that is in it, or null where the café has nothing to say. */
  app.above = async (props = {}) => {
    const tree = await app.fire('ui.render', { component: 'AbovePrompt', surface: 'desktop', props: { isWorking: app.isWorking ?? false, bodyColumns: 84, maxRows: 20, hasSurvey: false, ...props } }, async () => null);
    const all = [];
    const walk = (node) => { all.push(node); for (const child of node?.props?.children ?? []) walk(child); };
    walk(tree);
    const find = (key) => all.find((n) => n?.props?.key === key);
    return { tree, find, field: all.find((n) => n?.type === 'Input'), words: all.filter((n) => typeof n === 'string').join(' '), press: async (key) => find(key).props.onPress() };
  };
  /** The same as what it was put together from. */
  app.layers = async (viewport) => (await app.behind(viewport), layers);
  /** Until what moves has come to rest and the new drawing is there. */
  app.settle = async (viewport) => { await app.behind(viewport); await app.wait(1); };
  app.words = async (surface = 'terminal') => (await app.draw(surface)).filter((n) => typeof n === 'string').join('\n');
  app.find = async (key) => (await app.draw()).find((n) => n.props?.key === key);
  app.press = async (key) => (await app.find(key)).props.onPress();
  /** Presses a choice of the design, on the page that has it. */
  app.choose = async (key) => {
    const page = pageOf(key.split('-')[0]);
    if (await app.find(`page-${page}`)) await app.press(`page-${page}`);
    return app.press(key);
  };
  app.write = async (text, key = 'message') => (await app.find(key)).props.onSubmit(text);
  /** Lets time pass, with a new drawing whenever the mod asks for one. */
  app.wait = async (seconds) => {
    const end = app.seconds + seconds;
    const drawAll = async () => {
      if (app.viewport && app.theme?.backdrop) await app.behind(app.viewport);
      await app.draw();
    };
    if (app.redrawn.length && app.viewport) await drawAll();
    app.redrawn = [];
    for (;;) {
      const [due] = app.timers.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at);
      if (!due) break;
      app.timers = app.timers.filter((timer) => timer !== due);
      app.seconds = Math.max(app.seconds, due.at);
      await due.run();
      await drawAll();
    }
    app.seconds = end;
    await drawAll();
  };
  app.svgs = async () => (await app.draw()).filter((n) => n.type === 'Svg').map((n) => n.props.source);
  app.spawn = (agentId, description) => app.fire('agent.spawn', { description, prompt: `${description}, please`, subagentType: 'Explore' }, async () => ({ agentId }));
  return app;
}

test('the café is there as soon as the panel opens, within the limits of the app', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  const all = await app.draw();
  assert.equal(all.filter((n) => /^room-/.test(n.props?.key)).length, 8);
  for (const svg of await app.svgs()) assert.ok(size(svg) <= 131072, `${size(svg)}`);
});

test('every size is one that the app takes, at any width of the panel', async () => {
  const app = await load();
  await app.spawn('one', 'Check tests');
  await app.write('Merhaba');
  for (const [columns, rows] of [[20, 30], [47, 60], [70, 40], [133, 18], [255, 90], [70, undefined]]) {
    for (const { type, props } of await app.draw('desktop', columns, rows)) {
      for (const side of ['width', 'height', 'top', 'left', 'bottom', 'right', 'rows', 'columns']) {
        const size = props?.[side];
        if (size === undefined) continue;
        assert.ok(Number.isInteger(size) || /^([1-9]?\d|100)%$/.test(size), `${type} ${side} ${size} at ${columns}`);
      }
    }
  }
});

test('every way through the café fits in the drawings, whatever comes after it', async () => {
  const { Visit, cheer, lounge, read, rest, search, sip, sulk, think, type, wait } = await import('../hooks/moves.js');
  const { guest, lookOf } = await import('../hooks/people.js');
  SEATS.forEach((seat, i) => {
    const visit = new Visit(seat, 0, i > 0);
    const check = (now) => {
      for (const svg of guest(visit, lookOf(i), now)) {
        assert.ok(size(svg) <= 131072, `${i} at ${now}: ${size(svg)}`);
        assert.doesNotMatch(svg, /undefined|NaN/);
      }
    };
    visit.then(0, [type(seat, i)]);
    check(0);
    let now = 20;
    for (const move of [wait, rest, think, read, search, lounge]) {
      visit.then(now, [move(seat)]);
      check(now);
      now += 7;
    }
    visit.finish(now, [i % 2 ? cheer(seat) : { ...sulk(seat), length: 3.6, loops: false }]);
    check(now);
  });
});

test('nobody jumps: from one moment to the next every part moves only a little', async () => {
  const { Visit, cheer, lounge, read, search, sulk, think, type, wait } = await import('../hooks/moves.js');
  SEATS.forEach((seat, i) => {
    const visit = new Visit(seat, 0, i > 0);
    visit.then(0, [type(seat, i)]);
    [wait, think, read, search, lounge, sulk].forEach((move, k) => visit.then(20 + k * 4, [move(seat)]));
    visit.finish(47, [cheer(seat)]);
    let before = null;
    for (let t = 0; t < visit.end; t += 1 / 60) {
      const { x, y, z, left, right, feet } = visit.pose(t);
      const now = { body: [x, y, z], left, right, foot: feet[0].slice(0, 3), other: feet[1].slice(0, 3) };
      // The body is fastest in the hop onto a stool, hands and feet when they swing.
      for (const [part, spot] of Object.entries(before ? now : {})) {
        const speed = Math.hypot(...spot.map((v, k) => v - before[part][k])) * 60;
        assert.ok(speed < (part === 'body' ? 3.5 : 7), `${part} in seat ${i} at ${t.toFixed(2)}: ${speed.toFixed(1)} m/s`);
      }
      before = now;
    }
  });
});

test('behind the conversation the café is one drawing that moves, because the app plays no more than one', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.spawn('one', 'Check tests');
  for (const seconds of [0, 3, 20]) {
    await app.wait(seconds);
    const all = (await app.behind()).filter((n) => n.type === 'Svg').map((n) => n.props.source);
    assert.equal(all.length, 1);
    assert.doesNotMatch(all[0], /<(animate|set)/, 'hooks/life.ts moves it');
    assert.deepEqual(layers.filter(({ cast }) => cast).map(({ key }) => key).sort(), ['barista', 'guest-0'], 'hooks/life.ts paints the helper');
  }
  // In the panel everything moves again once the café behind the conversation has closed.
  await app.fire('command.run', { command: 'cafe', args: 'off' });
  await app.fire('command.run', { command: 'cafe', args: 'panel' });
  assert.ok((await app.svgs()).some((svg) => svg.includes('<animate')));
});

test('the drawing stays the same while somebody works, and what changes often are numbers', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.wait(60); // the barista has said hello
  const shown = async () => {
    const [shader, svg] = await app.behind();
    assert.deepEqual([shader.type, svg.type], ['Shader', 'Svg']);
    return { source: svg.props.source, ...shader.props.values };
  };
  const first = await shown();
  assert.equal(first.front, 1, 'only Claude is there, and rests');
  for (const seconds of [1, 30, 200]) {
    await app.wait(seconds);
    assert.equal((await shown()).source, first.source, `after ${seconds} seconds`);
  }
  await app.spawn('one', 'Check tests');
  await app.wait(24);
  const second = await shown();
  assert.equal(second.source, first.source, 'nothing is drawn again because somebody has come');
  assert.deepEqual(sitting(second), [0, 2]);
  const seen = new Set();
  const tools = [['Read', { file_path: 'a.js' }], ['Bash', { command: 'npm test' }], ['Edit', { file_path: 'a.js' }], ['Grep', { pattern: 'x' }]];
  for (const [i, [tool, input]] of [...tools, ...tools, ...tools].entries()) {
    await app.fire('tool.call', { agentId: 'one', tool, input, tool_use_id: `${tool}${i}` }, async () => {
      await app.wait(6);
      const now = await shown();
      assert.equal(now.source, second.source, tool);
      seen.add(now.front);
      return {};
    });
  }
  assert.ok(seen.size > 2, `${[...seen]}`);
});

test('helpers walk in through the door and out again, and no new drawing interrupts them', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  const seen = [];
  /** Lets time pass. What hooks/life.ts is told changes with `told`, and `drawing` counts the drawings. */
  const look = async (seconds) => {
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.1);
      const [shader, svg] = await app.behind();
      const last = seen.at(-1);
      const now = { t: app.seconds, told: toldOf(shader.props.values), source: svg.props.source, people: sitting(shader.props.values) };
      if (last?.told !== now.told || last.source !== now.source) seen.push({ ...now, drawing: (last?.drawing ?? 0) + (last?.source !== now.source) });
    }
  };
  const steps = () => seen.splice(0, Infinity).map(({ told, drawing }) => [told, drawing]);
  // The barista has said hello.
  await look(50);
  const { drawing: before } = seen.at(-1);
  steps();
  seen.push({ told: 0, drawing: before, source: (await app.behind())[1].props.source });
  // Two come, and hooks/life.ts lets them in one after the other. They have signs when the last one is there, and nothing is drawn.
  for (const id of ['a', 'b']) await app.spawn(id, `Job ${id}`);
  await look(3);
  assert.equal(seen.length, 2, 'both are told at once');
  const { told, t: from } = seen[1];
  await look(40);
  const sits = seen[2], seats = ['a', 'b'].map((id) => seated().get(id));
  assert.equal(told, say(0, seats));
  assert.deepEqual(sits.people, [0, ...seats].sort());
  const there = from + HEARS + OPENS + Math.max(...[...seats].sort().map((seat, i) => i * GAP + walkTo(seat)));
  assert.ok(sits.t > there && sits.t < there + 0.6, `${sits.t} ${there}`);
  assert.deepEqual(steps().slice(1), [[told, before], [0, before]]);
  seen.push({ told: 0, drawing: 0, source: (await app.behind())[1].props.source });
  // Both have finished. They pack, and then they are told to get up, while their signs stay as they are: hooks/life.ts shows none for them.
  const signsNow = async () => { const { front, back } = (await app.behind())[0].props.values; return seats.map((seat) => Math.floor((seat < 3 ? front : back) / 10 ** (seat % 3)) % 10); };
  for (const id of ['a', 'b']) await app.fire('turn.complete', { agentId: id, turnId: 'x', reason: 'answer', answer: 'ok' });
  await look(6);
  assert.deepEqual([seen.at(-1).told, await signsNow()], [say(1, seats), [7, 7]]);
  const packs = seen[1];
  while (seen.length < 3) await look(0.1);
  assert.deepEqual(await signsNow(), [7, 7]);
  const gone = seen[2].t;
  await look(40);
  assert.deepEqual(await signsNow(), [0, 0]);
  const over = seen[3];
  assert.ok(gone - packs.t > HEARS - 0.05 && gone - packs.t < HEARS + 0.5, `${packs.t} ${gone}`);
  assert.deepEqual(steps().slice(1), [[say(1, seats), 0], [rise(seats), 0], [0, 0]]);
  assert.ok(over.t > gone + Math.max(...[...seats].sort().map((seat, i) => i * GAP + walkTo(seat))) - UNPACKS, 'they are out before anything else comes');
  // One of five has finished on the way in.
  for (const id of ['c', 'd', 'e', 'f', 'g']) await app.spawn(id, `Job ${id}`);
  await look(3);
  await app.fire('turn.complete', { agentId: 'f', turnId: 'x', reason: 'answer', answer: 'ok' });
  await look(60);
  assert.equal((await signsNow()).filter(Boolean).length, 2);
  assert.deepEqual(sitting((await app.behind())[0].props.values).length, 5);
  assert.equal(new Set(steps().map(([, drawing]) => drawing)).size, 1, 'and nothing has been drawn for all that');
});

test('helpers are in no drawing, so that none is needed when they go, and another AI gets one of its own', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  let drawn = [], source;
  const look = async (seconds) => {
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.2);
      const [, svg] = await app.behind();
      if (source !== svg.props.source) drawn.push(drawnOf.filter(({ cast }) => cast).length - 1);
      source = svg.props.source;
    }
  };
  await look(20);
  await app.spawn('a', 'Job a');
  await look(30);
  drawn = [];
  // The user chooses another colour while a helper is there.
  await app.fire('command.run', { command: 'cafe', args: 'design' });
  await app.choose('colours-ocean');
  await look(20);
  assert.deepEqual([drawn, sitting((await app.behind())[0].props.values).length], [[1], 2]);
  await app.fire('turn.complete', { agentId: 'a', turnId: 'x', reason: 'answer', answer: 'ok' });
  await look(40);
  assert.deepEqual(drawn, [1]);
  assert.deepEqual(sitting((await app.behind())[0].props.values), [0]);
  await app.choose('colours-terracotta');
  await look(10);
});

test('while somebody walks hooks/life.ts gets nothing else that is new, so that the app empties nothing', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  const seen = [];
  /** Lets time pass while all of them do something else every second. */
  const work = async (seconds, ids) => {
    const tools = ['Read', 'Grep', 'Bash', 'Write'];
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      const n = Math.floor(app.seconds);
      for (const [i, agentId] of ids.entries()) app.fire('tool.call', { agentId, tool: tools[(n + i) % 4], input: {}, tool_use_id: `${agentId}${app.seconds}` }, () => new Promise(() => {}));
      await app.wait(0.25);
      const [{ props: { values: { front, back, mood, dim } } }, svg] = await app.behind();
      seen.push({ t: app.seconds, told: toldOf({ dim }), signs: `${front} ${back} ${mood % 256}`, drawn: svg.props.source });
    }
  };
  await work(8, []);
  // Three begin within four seconds, and come in together.
  const ids = [];
  for (const id of ['a', 'b', 'c']) { await app.spawn(id, `Job ${id}`); ids.push(id); await work(2, ids); }
  await work(60, ids);
  const comes = seen.filter(({ told }) => told > 0);
  assert.equal(new Set(comes.map(({ told }) => told)).size, 1, 'all of them at once');
  assert.equal(heard(comes[0].told).seats.length, 3);
  for (const drawn of new Set(comes.map((now) => now.drawn))) assert.equal(new Set(comes.filter((now) => now.drawn === drawn).map(({ signs }) => signs)).size, 1);
  // Afterwards the signs show what they do again.
  assert.ok(new Set(seen.filter(({ t }) => t > comes.at(-1).t).map(({ signs }) => signs)).size > 4);
});

test('a whole afternoon goes by without a new drawing, because everything stops for a moment with each', async () => {
  const app = await load();
  app.hasBackdrops = true;
  app.hour = 13;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { turnId: 't', text: 'Go' });
  const drawn = new Set();
  const look = async (seconds) => { for (const end = app.seconds + seconds; app.seconds < end;) { await app.wait(5); drawn.add((await app.behind())[1].props.source); } };
  await look(60);
  drawn.clear();
  // Helpers come and go, some while others work, and the sun goes down.
  for (let i = 0; i < 12; i++) {
    for (let k = 0; k <= i % 4; k++) await app.spawn(`${i}-${k}`, `Job ${i}`);
    await look(400);
    for (let k = 0; k <= i % 4; k++) await app.fire('turn.complete', { agentId: `${i}-${k}`, turnId: 'x', reason: 'answer', answer: 'ok' });
    await look(1000);
  }
  assert.equal(drawn.size, 1);
  // The board over the door is still there, also in a new drawing for something else.
  await app.fire('command.run', { command: 'cafe', args: 'design' });
  await app.choose('colours-ocean');
  await look(20);
  assert.deepEqual([...drawn].map((svg) => svg.includes('Georgia')), [true, true]);
});

/** Numbers between 0 and 1 that look like chance, and are the same each time. */
const chance = (seed) => () => { seed = (seed * 48271 + 11) % 2147483647; return seed / 2147483647; };

test('on random afternoons everybody gets a seat and leaves', async () => {
  for (let day = 1; day <= 12; day++) {
    const app = await load(), random = chance(day * 7919), viewport = { columns: 140, rows: 50 };
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe', args: '' });
    /** Every set of numbers for hooks/life.ts, with its time. */
    const seen = [];
    const show = async () => { app.redrawn = []; const [{ props }, svg] = await app.behind(viewport); seen.push({ t: app.seconds, source: svg.props.source, ...props.values }); };
    const until = async (end) => {
      for (;;) {
        if (app.redrawn.length) await show();
        const [due] = app.timers.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at);
        if (!due) break;
        app.timers = app.timers.filter((timer) => timer !== due);
        app.seconds = Math.max(app.seconds, due.at);
        await due.run();
      }
      app.seconds = end;
    };
    const use = (tool, id, agentId) => app.fire('tool.call', { tool, input: {}, tool_use_id: id, agentId }, () => new Promise(() => {}));
    await show();
    await until(12);
    await app.fire('turn.start', { text: 'Go' });
    // Up to five helpers, one after the other or at once, with short jobs and long ones, and Claude who needs the user now and then.
    const plan = [], count = 1 + Math.floor(random() * 5);
    for (let i = 0, t = 14; i < count; i++) {
      t += [0.3, 1, 4, 12, 25][Math.floor(random() * 5)];
      plan.push([t, () => app.spawn(`h${i}`, `Job ${i}`)], [t + 0.5, () => { use('Read', `r${i}`, `h${i}`); }]);
      plan.push([t + 1 + random() * 60, () => app.fire('turn.complete', { agentId: `h${i}`, turnId: 'x', reason: 'answer', answer: 'ok' })]);
    }
    for (let i = 0, t = 16; i < 3; i++) {
      t += random() * 14;
      const [from, to] = [t, t += 6 + random() * 10];
      plan.push([from, async () => { use('Bash', `ask${i}`); await app.fire('classic.PermissionRequest', { tool_name: 'Bash', tool_input: {} }); }]);
      plan.push([to, () => app.fire('tool.run', { tool: 'Bash', input: {}, tool_use_id: `ask${i}` })]);
    }
    for (const [t, run] of plan.sort(([a], [b]) => a - b)) { await until(t); await run(); }
    await until(plan.at(-1)[0] + 150);

    const came = new Set(seen.flatMap(({ dim }) => { const told = toldOf({ dim }); return told && !heard(told).goes ? heard(told).seats : []; })), sat = new Set(seen.flatMap(sitting));
    for (const seat of came) assert.ok(sat.has(seat), `day ${day}: whoever came for seat ${seat} sat there`);
    assert.deepEqual([sitting(seen.at(-1)), toldOf(seen.at(-1))], [[0], 0], `day ${day}: everybody is out in the end`);
    stays(seen, `day ${day}`);
  }
});

/**
 * Sees to it that at any moment the app can empty what hooks/life.ts keeps, and nobody is gone from their seat or comes in once
 * more. After any new number it can do so, and until that has arrived nobody knows what it says. So who is there, comes or goes
 * is never new while a sign or what is on the bar is on its way, and nothing else at all is new while somebody walks.
 */
function stays(seen, when) {
  let [whoAt, signsAt, drawnAt] = [-Infinity, -Infinity, -Infinity];
  for (const [i, now] of seen.entries()) {
    const last = seen[i - 1];
    if (!last) continue;
    const isNew = (...keys) => keys.filter((key) => now[key] !== last[key]), at = `${when} at ${now.t.toFixed(1)}: ${toldOf(last)} ${toldOf(now)}`;
    // With a new drawing everything begins anew, and all of its numbers are there at once.
    if (isNew('source').length) {
      const told = toldOf(now);
      assert.ok(!told || heard(told).goes === 1 || now.t > whoAt + HEARS, `drawn ${at}`);
      if (told) assert.ok(heard(told).goes < 2, `drawn ${at}`);
      [whoAt, signsAt, drawnAt] = [-Infinity, -Infinity, now.t];
      continue;
    }
    const isWho = now.dim % 256 !== last.dim % 256, isSign = isNew('front', 'back').length > 0;
    if (isWho) {
      assert.ok(!isSign, `both ${at}`);
      assert.ok(now.t > signsAt + HEARS - 0.05, `signs just before ${at}`);
      if (toldOf(now)) assert.ok(now.t > drawnAt + 0.95, `just drawn ${at}`);
      whoAt = now.t;
    } else if (toldOf(now)) assert.deepEqual(isNew('x', 'y', 'w', 'h', 'front', 'back').concat(heard(toldOf(now)).goes === 1 ? [] : isNew('mood')), [], at);
    if (isSign) {
      assert.ok(now.t > whoAt + HEARS - 0.05, `who just before ${at}`);
      signsAt = now.t;
    }
  }
}

test('four helpers who are called at once come in once, whatever happens while they walk', async () => {
  for (const jobs of ['short', 'long']) {
    const app = await load();
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe', args: '' });
    const seen = [];
    const show = async () => {
      app.redrawn = [];
      const [{ props }, svg] = await app.behind({ columns: 140, rows: 50 });
      seen.push({ t: app.seconds, source: svg.props.source, ...props.values });
    };
    const look = async (seconds) => { for (let i = 0; i < seconds * 5; i++) { await app.wait(0.2); await show(); } };
    const use = (tool, id, agentId) => app.fire('tool.call', { tool, input: {}, tool_use_id: id, agentId }, () => new Promise(() => {}));
    await show();
    await look(15);
    await app.fire('turn.start', { turnId: 'main', text: 'Go' });
    const ids = ['a', 'b', 'c', 'd'];
    for (const id of ids) await app.spawn(id, `Job ${id}`);
    // Each of them does something else every moment, Claude waits for the user, and then ends the turn while they work on.
    for (let i = 0; i < 12; i++) {
      for (const [k, id] of ids.entries()) use(['Read', 'Bash', 'Edit', 'Grep'][(i + k) % 4], `${id}${i}`, id);
      if (i === 3) { use('Bash', 'ask'); await app.fire('classic.PermissionRequest', { tool_name: 'Bash', tool_input: {} }); }
      if (i === 5) await app.fire('classic.PermissionRequest', { agent_id: 'b', tool_name: 'Bash', tool_input: {} });
      if (i === 6) await app.fire('tool.run', { tool: 'Bash', input: {}, tool_use_id: 'ask' });
      if (i === 7) await app.fire('turn.complete', { turnId: 'main', reason: 'answer', answer: 'ok' });
      if (jobs === 'short' && i > 7) await app.fire('turn.complete', { agentId: ids[i - 8], turnId: 'x', reason: i === 9 ? 'error' : 'answer', answer: 'ok' });
      await look(1.5);
    }
    await look(40);
    const ways = seen.map(toldOf).filter((told, i, all) => told && told !== all[i - 1]).map(heard);
    assert.equal(ways.filter(({ goes }) => !goes).length, 1, `${jobs}: they come in once`);
    assert.equal(ways[0].seats.length, 4, jobs);
    stays(seen, jobs);
  }
});

test('whoever finishes a short job before they were at the door still comes in, sits down and goes', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  const people = async () => sitting((await app.behind())[0].props.values);
  /** Lets time pass, and tells what happens: the numbers for hooks/life.ts, how many are in the drawing, and how many signs say that a job is done. */
  const look = async (seconds) => {
    const seen = [];
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.1);
      const [shader, svg] = await app.behind();
      const { dim, front, back } = shader.props.values;
      const signs = [...`${front}`.padStart(3, '0'), ...`${back}`.padStart(3, '0')].map(Number);
      const now = { told: toldOf({ dim }), done: signs.filter((sign) => sign === 7).length, drawn: svg.props.source, people: sitting(shader.props.values).length };
      const last = seen.at(-1);
      if (!last || last.told !== now.told || last.done !== now.done || last.drawn !== now.drawn) seen.push({ t: app.seconds, ...now });
    }
    return seen;
  };
  await look(50);
  const before = (await people()).length;
  // Three jobs of half a second, and the fourth is over before anybody has looked.
  for (const id of ['a', 'b', 'c']) await app.spawn(id, `Job ${id}`);
  await app.wait(0.5);
  await app.spawn('d', 'Job d');
  for (const id of ['a', 'b', 'c', 'd']) await app.fire('turn.complete', { agentId: id, turnId: 'x', reason: 'answer', answer: 'ok' });
  const seen = await look(60);
  const comes = seen.find(({ told }) => told > 0), sits = seen.find(({ done }) => done), goes = seen.find(({ told }) => told && heard(told).goes), last = seen.at(-1);
  const { seats } = heard(comes.told);
  assert.equal(seats.length, 4, 'all four come in together');
  assert.equal(sits.people, before + 4);
  assert.ok(goes.t - sits.t > 3 && goes.t - sits.t < 8, `they sit there for ${goes.t - sits.t} seconds`);
  assert.equal(goes.told, say(1, seats));
  assert.deepEqual([last.told, last.done, last.people], [0, 0, before]);
  assert.equal(new Set(seen.map(({ drawn }) => drawn)).size, 1, 'nothing is drawn again');
  // Their seats are free again, and nobody is left in the café.
  await app.spawn('e', 'Job e');
  await look(24);
  assert.equal((await people()).length, before + 1);
  assert.ok(seated().has('e'));
});

test('what the barista says waits for whoever walks, and what the user asks for does not', async () => {
  /** Two helpers come at `begin`. @returns when there was a new drawing, and with how many people */
  const play = async (begin, asks) => {
    const app = await load();
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe', args: '' });
    const drawings = [];
    const look = async (seconds) => {
      for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
        await app.wait(0.1);
        const { source } = (await app.behind())[1].props;
        if (drawings.at(-1)?.source !== source) drawings.push({ t: app.seconds, source, people: drawnOf.filter(({ cast }) => cast).length });
      }
    };
    await look(begin);
    for (const id of ['a', 'b']) await app.spawn(id, `Job ${id}`);
    await look(4);
    if (asks) await app.fire('command.run', { command: 'cafe', args: asks });
    await look(24);
    return drawings.filter(({ t }) => t > begin);
  };
  // The barista has said hello, and stops saying so while the helpers walk.
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  const [, { props: { source } }] = await app.behind();
  while ((await app.behind())[1].props.source === source) await app.wait(0.5);
  const ends = app.seconds;
  const [first, ...others] = await play(ends - 3);
  assert.deepEqual([first.people, others.length], [2, 0], 'one drawing, once they sit there');
  assert.ok(first.t > ends + 5, `${first.t} ${ends}`);
  // Where nothing else is new there is none for them.
  assert.deepEqual(await play(ends + 10), []);
  // The recipe is there soon, and everybody has a seat at once.
  const [asked, ...more] = await play(ends + 10, 'americano');
  assert.deepEqual([asked.people, more.length], [2, 0]);
  assert.ok(asked.t < ends + 16.5, `${asked.t} ${ends}`);
});

test('nobody gets lost on the way: called again, seen from close, or without a new drawing', () => {
  const at = (scene, t, all, whole = {}) => {
    const now = 1e6 + t * 1000;
    const result = scene.update([{ id: 'main', pose: 'work', kind: 'write' }, ...all, null, null, null].slice(0, 6), now, true);
    scene.shown(now, { isResting: false, drawnAt: -1, ...whole });
    return result;
  };
  const drawn = (t) => ({ drawnAt: 1e3 + t });
  const works = { id: 'a', pose: 'work', kind: 'run' }, done = { ...works, pose: 'done' };
  const start = (canWalk = true) => {
    const scene = new Scene();
    scene.drawnStill(true);
    scene.letWalk(canWalk);
    at(scene, 0, []);
    return scene;
  };
  const isThere = (scene) => scene.seated.has(1);
  // From close nobody walks.
  const close = start(false);
  at(close, 1, [works]);
  assert.ok(isThere(close) && !close.ways.told);
  // Somebody is called again while they still sit there, and does not come in a second time.
  const scene = start();
  at(scene, 1, [works]);
  at(scene, 4, [works]);
  assert.ok(!isThere(scene) && scene.ways.told === 1);
  const there = 4 + HEARS + OPENS + walkTo(1);
  at(scene, there - 1, [works]);
  assert.ok(!isThere(scene), 'still on the way');
  at(scene, there + 0.4, [works]);
  assert.ok(isThere(scene) && !scene.isWaited(1) === false, 'nothing paints them');
  scene.paint(true);
  assert.ok(!scene.isWaited(1), 'and now hooks/life.ts does');
  // Where that cannot be, they are in the drawing.
  scene.paint(false);
  at(scene, there + 1, [works], drawn(there + 1));
  at(scene, there + 5, [done]);
  at(scene, there + 7, [works]);
  at(scene, there + 60, [works]);
  assert.ok(isThere(scene) && scene.ways.told === 0);
  // They pack already, and unpack again.
  at(scene, there + 61, [done]);
  at(scene, there + 63, [done]);
  at(scene, there + 66, [done]);
  assert.deepEqual(heard(scene.ways.told), { goes: 1, seats: [1], look: 0 });
  at(scene, there + 67, [works]);
  assert.ok(isThere(scene) && scene.ways.told === 0);
  // If the app does not ask for a new drawing, the seat is free after a while all the same.
  at(scene, there + 80, [done]);
  at(scene, there + 82, [done]);
  at(scene, there + 85, [done]);
  at(scene, there + 88, [done]);
  assert.ok(!isThere(scene));
  assert.deepEqual(at(scene, there + 103, [done]).gone, []);
  at(scene, there + 104, [done]);
  assert.deepEqual(at(scene, there + 105, [done]).gone, ['a']);
});

test('everybody keeps their seat until they have gone, whoever ends first and whatever comes late', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  /** The seat in which everybody was, by id, and who has left it. */
  const seats = new Map(), out = new Set();
  const look = async (seconds) => {
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.5);
      await app.behind();
      const now = seated();
      for (const [id, key] of now) {
        assert.equal(seats.get(id) ?? key, key, `${id} at ${app.seconds}`);
        assert.ok(!out.has(id), `${id} is back at ${app.seconds}`);
        seats.set(id, key);
      }
      for (const id of seats.keys()) if (!now.has(id)) out.add(id);
    }
  };
  const ends = (agentId) => app.fire('turn.complete', { agentId, turnId: 'x', reason: 'answer', answer: 'ok' });
  for (const id of ['a', 'b', 'c']) { await app.spawn(id, `Job ${id}`); await look(1); }
  await look(35);
  assert.deepEqual([...seats.keys()].sort(), ['a', 'b', 'c']);
  // The second one ends first, and somebody new comes while the first one ends.
  await ends('b');
  await look(2);
  await app.spawn('d', 'Job d');
  await look(3);
  await ends('a');
  await look(45);
  assert.deepEqual([[...out].sort(), [...seats.keys()].sort()], [['a', 'b'], ['a', 'b', 'c', 'd']]);
  // What ends late does not call them back.
  await ends('a');
  await app.fire('classic.PermissionRequest', { agent_id: 'b', tool_name: 'Bash' });
  await app.fire('tool.run', { agentId: 'b', tool: 'Read', tool_use_id: 'late' });
  await look(40);
  assert.deepEqual([...out].sort(), ['a', 'b']);
  // Whoever is woken again comes in and sits where they sat before.
  const last = seats.get('b');
  const before = sitting((await app.behind())[0].props.values);
  await app.fire('turn.start', { agentId: 'b', text: 'Again' });
  for (let i = 0; i < 80; i++) { await app.wait(0.5); await app.behind(); }
  assert.deepEqual(sitting((await app.behind())[0].props.values), [...before, last].sort());
});

/** What hooks/life.ts makes of the number for who comes and goes: the same as in `visit` there. */
function heard(told) {
  if (told >= 160) return { goes: 2, seats: [1, 2, 3, 4, 5].filter((seat) => told & (2 ** (seat - 1))), look: 0 };
  const isOne = told < 70.5, goes = Math.floor((isOne ? (told - 1) / 35 : (told - 71) / 28) + 0.01);
  if (isOne) return { goes, seats: [Math.floor((told - 1 - 35 * goes) / 7) + 1], look: (told - 1) % 7 };
  const n = told - 68 - 28 * goes;
  return { goes, seats: [1, 2, 3, 4, 5].filter((seat) => (n === 4 ? 31 : n) & (2 ** (seat - 1))), look: 0 };
}

test('every number for who comes and goes says one thing', () => {
  const all = new Set();
  const tell = (goes, seats, look) => {
    const told = say(goes, seats, seats.map(() => null).concat(Array(6).fill({ look: VISITOR_LOOKS[look - 1] })));
    assert.ok(told > 0 && told < 127, `${told}`);
    assert.deepEqual(heard(told), { goes, seats, look });
    all.add(told);
  };
  let count = 0;
  for (const goes of [0, 1]) {
    for (let mask = 1; mask < 32; mask++) {
      const seats = [1, 2, 3, 4, 5].filter((seat) => mask & (2 ** (seat - 1)));
      for (let look = 0; look <= (seats.length > 1 ? 0 : VISITOR_LOOKS.length); look++, count++) tell(goes, seats, look);
    }
  }
  assert.equal(all.size, count);
});

test('hooks/life.ts knows the same ways as the café', async () => {
  const source = await readFile(new URL('../hooks/life.ts', import.meta.url), 'utf8');
  const table = (name) => JSON.parse(new RegExp(`const ${name} = table\\((.*)\\);`).exec(source)[1]);
  const { ways, points } = tables();
  assert.deepEqual([table('WAYS'), table('WAY')], [ways, points]);
  assert.match(source, new RegExp(`OPENS = ${OPENS}, PACE = ${PACE}, SITS = ${SITS}, GAP = ${GAP};`));
  assert.match(source, new RegExp(`UNPACKS = ${UNPACKS};`));
  table('CHAIRS').forEach(([x, y, yaw, hips], i) => { const seat = SEATS[i]; for (const [a, b] of [[x, seat.x], [y, seat.y], [yaw, seat.yaw], [hips, seat.hips]]) assert.ok(Math.abs(a - b) < 0.001); });
  // Everybody wears the same there as in the drawing: the seats, the other AIs, and Claude, whose colours it reads from there.
  const { host, OUTFITS, WEARS } = await import('../hooks/design.js');
  const number = (hex) => (hex ? parseInt(hex.slice(1), 16) : 0);
  const [looks, wears] = [table('LOOKS'), table('WEARS')];
  assert.deepEqual([looks.length, wears.length], [18, 18]);
  const worn = ({ cap, phones, band, bow }) => [number(cap ?? phones ?? band ?? bow), cap ? 1 : phones ? 2 : band ? 3 : bow ? 4 : 0];
  [host({ wear: 'cap' }), ...[...SEATS.keys()].slice(1).map(lookOf), ...VISITOR_LOOKS, host({ wear: 'bow' }), ...Object.values(OUTFITS)].forEach((look, i) => {
    // The barista has the skin and the hair of the first one from the street.
    assert.deepEqual(i < 13 ? looks[i] : [looks[1][0], looks[1][1], looks[i][2]], i === 0 || i === 12 ? [0, 0, 0] : [look.skin, look.hair, look.shirt].map(number));
    assert.deepEqual(wears[i], worn(look));
  });
  for (const [wear, row] of Object.entries({ cap: 0, band: 1, none: 2, phones: 3, bow: 12 })) assert.deepEqual(wears[row], worn(host({ wear })), wear);
  assert.equal(Object.keys(WEARS).length, 5);
  // The last ones are what the barista can wear, and the sign on the bar has the colour of their apron.
  assert.deepEqual(table('APRONS'), Object.values(OUTFITS).map(({ apron }) => number(apron)));
  assert.ok(source.includes(`APRONS.at(clamp(look - ${looks.length - table('APRONS').length}, 0, ${table('APRONS').length - 1}))`), 'and everybody gets their own');
});

test('nobody walks over the pet, over the furniture or into the tree of the holidays', () => {
  const [PET, TREE] = [[7.05, -7.45], [10.45, -2.85]];
  /** How far somebody is from a box in the room. */
  const off = ([x, y], [x0, x1, y0, y1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
  const furniture = { bar: [2.12, 2.8, -7.6, -4.52], sofa: [5.75, 8.15, -5.05, -4.21], table: [6.3, 8.25, -1.8, -1.2], coffee: [6.6, 7.3, -6.3, -5.6], lamp: [8.45, 8.55, -4.4, -4.3], coats: [3.25, 3.4, -4.2, -4], plant: [2.3, 2.7, -11.55, -11.15] };
  const round = { basket: [5.35, -4.75, 0.21], side: [4.97, -5.48, 0.17] };
  SEATS.slice(1).forEach((seat, i) => {
    const path = way([DOOR.outside, DOOR.inside, ...seat.way]);
    for (let d = 1.4; d < path.length; d += 0.05) {
      const [x, y] = path.spot(d);
      const [right, down] = at(x, y);
      assert.ok(Math.hypot(x - PET[0], y - PET[1]) > 1.2, `seat ${i + 1} and the pet at ${x}, ${y}`);
      assert.ok(Math.hypot(x - TREE[0], y - TREE[1]) > 1, `seat ${i + 1} and the tree at ${x}, ${y}`);
      // Whoever is painted over the drawing is also not in front of the tree while they are behind it.
      const [middle, top] = at(...TREE, 2.05);
      const wide = Math.max(0, Math.min(1, (down - top) / 75)) * 32;
      assert.ok(x - y > TREE[0] - TREE[1] || down < top || Math.abs(right - middle) > wide + 7, `seat ${i + 1} shows over the tree at ${x}, ${y}`);
      for (const [name, box] of Object.entries(furniture)) assert.ok(off([x, y], box) > 0.17, `seat ${i + 1} and the ${name} at ${x}, ${y}`);
      for (const [name, [cx, cy, r]] of Object.entries(round)) assert.ok(Math.hypot(x - cx, y - cy) - r > 0.17, `seat ${i + 1} and the ${name} at ${x}, ${y}`);
    }
  });
});

test('a new drawing stops the motion for a moment, so changes come together and not too often', () => {
  const whole = new Whole();
  const frame = [0, 0, 100, 100];
  const layer = (key, svg = key) => ({ key, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1030 600"><path d="M${svg.length} 0h9"/></svg>` });
  const sits = (who, sign, isWaited = false) => ({ who, sign, isWaited });
  const show = (t, names, signs = [], asked = '') => whole.show(names.map((name) => layer(name)), frame, t, { signs }, asked).svg;
  const first = show(0, ['a'], [sits('one', 2), sits(null, 0)]);
  // The signs are numbers and go on. Somebody who needs a new drawing has none before that.
  assert.equal(show(1, ['a', 'bb'], [sits('one', 5), sits('two', 3, true)]), first);
  assert.deepEqual(whole.signs.map(({ sign }) => sign), [5, 0]);
  assert.deepEqual([whole.due, whole.isResting], [5, false]);
  // First everything comes to rest, so that nobody sees the motion stop.
  assert.equal(show(5, ['a', 'bb'], [sits('one', 5), sits('two', 3, true)]), first);
  assert.deepEqual([whole.due, whole.isResting], [5.9, true]);
  const second = show(5.9, ['a', 'bb'], [sits('one', 5), sits('two', 3)]);
  assert.notEqual(second, first);
  assert.deepEqual([whole.due, whole.isResting, ...whole.signs.map(({ sign }) => sign)], [null, false, 5, 3]);
  // After a long time the next one waits only a little, for what comes at the same moment.
  assert.equal(show(60, ['a'], [sits('one', 5), sits(null, 0, true)]), second);
  assert.deepEqual([whole.due, whole.signs[1].sign], [60.8, 3]);
  // If it is as before, everything moves again.
  assert.equal(show(60.9, ['a'], [sits('one', 5), sits(null, 0, true)]), second);
  assert.ok(whole.isResting);
  assert.equal(show(61, ['a', 'bb']), second);
  assert.deepEqual([whole.due, whole.isResting], [null, false]);
  // What the user has asked for does not wait for its turn.
  show(70, ['a']);
  show(70.8, ['a']);
  const third = show(71.7, ['a']);
  show(72, ['a', 'ccc'], [], 'a colour');
  assert.ok(whole.isResting);
  const fourth = show(72.9, ['a', 'ccc'], [], 'a colour');
  assert.notEqual(fourth, third);
  // While the lights go down nothing new comes, because the rest of the dark would be there at once.
  const dims = (t, isDimming) => whole.show([layer('a')], frame, t, { signs: [], isDimming }).svg;
  assert.equal(dims(100, true), fourth);
  assert.equal(dims(103, true), fourth);
  assert.deepEqual([whole.due, whole.isResting], [104, false]);
  dims(104, false);
  assert.notEqual(dims(104.9, false), fourth);
});

test('a step draws the rows and the café again, but none of the messages', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  await app.wait(10);
  app.redrawn = [];
  for (let i = 0; i < 5; i++) await app.fire('tool.call', { tool: 'Read', tool_use_id: `c${i}` });
  assert.ok(app.redrawn.length >= 10 && app.redrawn.every((key) => key === 'rows'), `${app.redrawn}`);
  await app.wait(1);
  assert.equal(app.redrawn.filter((key) => key === 'scene').length, 1, 'the café shows several steps at once');
  // Another language or design is for the messages as well.
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  assert.ok(app.redrawn.includes('all'));
  speak('tr');
});

test('of several steps at the same time the newest one that still goes on is named', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  const begin = (tool, id, more) => { let end; app.fire('tool.call', { tool, tool_use_id: id, ...more }, () => new Promise((done) => { end = done; })); return () => end({}); };
  const line = async () => {
    const words = [];
    const walk = (node) => { if (typeof node === 'string') words.push(node); for (const child of node?.props?.children ?? []) walk(child); };
    walk(await app.fire('ui.render', { component: 'Spinner', surface: 'desktop', props: { word: 'Working', message: null, suffix: '…', mode: 'tool-use' } }));
    return words.join(' ');
  };
  const first = begin('Bash', 'a', { command: 'npm test' });
  await app.wait(0.1);
  const second = begin('Read', 'b', { file_path: 'x.ts' });
  await app.wait(0.1);
  assert.match(await line(), /x\.ts/);
  second();
  await app.wait(0.1);
  assert.match(await line(), /npm test/);
  first();
  await app.wait(0.1);
  assert.match(await line(), /npm test/, 'the last one stays for a moment');
  await app.wait(2);
  assert.doesNotMatch(await line(), /npm test/);
  speak('tr');
});

test('hooks/life.ts moves what is there: it knows the same places as hooks/plan.js', async () => {
  const { at, BAR, CANDLES, FLOOR_LAMP, GLOBES } = await import('../hooks/plan.js');
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  const table = (name) => JSON.parse(new RegExp(`const ${name} = table\\((.*)\\);`).exec(life)[1]);
  const isNear = (row, point, most = 0.11) => assert.ok(point.every((v, k) => Math.abs(row[k] - v) <= most), `${row} is not ${point}`);
  assert.equal(table('SEATS').length, SEATS.length);
  table('SEATS').forEach((row, i) => isNear(row, at(SEATS[i].x, SEATS[i].y, SEATS[i].hips)));
  const lamps = table('LAMPS');
  [...GLOBES, FLOOR_LAMP, ...CANDLES].forEach((point, i) => isNear(lamps[i], at(...point)));
  // The barista works where the one in the panel does. At the bar they stand nearer to the sign.
  assert.ok(life.includes(`where < 0.5 ? ${BAR.counter[0]} : ${BAR.mill[0]}, where < 0.5 ? -4.78 : where < 1.5 ? ${BAR.mill[1]} : ${BAR.machine[1]}`));
  isNear(/SIGN = vec2\(([\d.]+), ([\d.]+)\)/.exec(life).slice(1).map(Number), at(2.8, -5.3, 0.45));
  assert.equal(Number(/k < (\d+); k\+\+\) \{\n\s+const lamp/.exec(life)[1]), lamps.length);
});

test('films go on: what is over stays as it was at its end', async () => {
  const { goneOn } = await import('../hooks/lean.js');
  const fade = '<animate attributeName="opacity" values="0;1" dur="2s" begin="1s" fill="freeze"/>';
  assert.equal(goneOn(fade, 0), fade);
  assert.match(goneOn(fade, 2.5), / begin="-1.5s"/);
  // The app would not begin with one that has ended before.
  assert.match(goneOn(fade, 60), / begin="-1.98s"/);
  assert.match(goneOn('<animate dur="4s" repeatCount="indefinite"/>', 9), / begin="-1s"/);
});

test('a wide conversation covers neither Claude nor the first helper', async () => {
  const { frameOf } = await import('../hooks/behind.js');
  const { at } = await import('../hooks/plan.js');
  // The app measures the column of the conversation in cells of 7.17 to 20.2 pixels. This is a window of 1456 pixels, one of 1837 and one of 1207.
  for (const [rows, wide, most] of [[38, 1456, 768], [49, 1837, 768], [31, 1207, 676]]) {
    const [x, y, across, down] = frameOf({ columns: 107, rows });
    const high = 43 + rows * 20.2;
    // The app shows all of a drawing, in the middle of the window.
    const scale = Math.min(wide / across, high / down);
    const toPixel = (value) => wide / 2 + (value - x - across / 2) * scale;
    const from = 222 + (wide - 222 - 768) / 2;
    // The answers of Claude leave some of the column free.
    const talk = [from, from + most];
    for (const seat of rows < 38 ? [SEATS[0]] : [SEATS[0], SEATS[3]]) {
      const [middle] = at(seat.x, seat.y);
      const [left, right] = [toPixel(middle - 18), toPixel(middle + 18)];
      assert.ok(left >= 222 && right <= wide && (right <= talk[0] + 3 || left >= talk[1] - 3), `${rows}: ${left.toFixed()} to ${right.toFixed()}, next to ${talk}`);
    }
    // The whole house is next to the list, below the bar at the top, and at most its lowest corner is behind the prompt.
    assert.ok(toPixel(0) >= 230 && toPixel(1030) <= wide - 8);
    const toDown = (value) => high / 2 + (value - y - down / 2) * scale;
    assert.ok(toDown(26) >= 43 && toDown(575) <= high - 60, `${rows}: ${toDown(26).toFixed()} to ${toDown(575).toFixed()} of ${high.toFixed()}`);
  }

  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.behind();
  // The panel does not show the same café a second time.
  assert.ok(!(await app.draw()).some((n) => /^room-/.test(n.props?.key)));
  await app.behind({ columns: 90, rows: 45 });
  assert.ok((await app.draw()).some((n) => /^room-/.test(n.props?.key)));
});

test('the sign shows what kind of work it is, and does not flicker with quick tools', async () => {
  const app = await load();
  await app.draw();
  const sign = async () => (await app.draw()).find((n) => n.props?.key === 'sign-0')?.props.children[0].props.source;
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  const thinks = await sign();
  let finish;
  app.fire('tool.call', { tool: 'Read', tool_use_id: 'c' }, () => new Promise((done) => { finish = done; }));
  assert.equal(await sign(), thinks);
  await app.wait(5);
  const reads = await sign();
  assert.notEqual(reads, thinks);
  finish({});
  await app.fire('classic.PermissionRequest', { tool_name: 'None' });
  assert.equal(await sign(), reads);
  await app.wait(5);
  assert.notEqual(await sign(), reads);
});

test('nothing is drawn again while nothing changes, so the motion never restarts', async () => {
  const app = await load();
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  const before = await app.svgs();
  await app.fire('tool.call', { tool: 'Read', tool_use_id: 'c' }, async () => assert.deepEqual(await app.svgs(), before));
  assert.deepEqual(await app.svgs(), before);
});

test('one guest sits there, and a subagent comes in through the door, works and leaves', async () => {
  const app = await load();
  const guests = async () => [...new Set((await app.draw()).flatMap((n) => (n.props?.key?.startsWith('guest-') ? [n.props.key.split('-')[1]] : [])))];
  const door = async () => (await app.find('street-day')).props.children[0].props.source;
  assert.deepEqual(await guests(), ['0']);
  const shut = await door();
  await app.spawn('one', 'Check tests');
  assert.deepEqual((await guests()).sort(), ['0', '2']);
  assert.notEqual(await door(), shut);
  await app.wait(20);
  assert.equal(await door(), shut);
  await app.fire('turn.complete', { agentId: 'one', turnId: 'x', reason: 'answer', answer: 'ok' });
  assert.deepEqual((await guests()).sort(), ['0', '2']);
  await app.wait(22);
  assert.deepEqual(await guests(), ['0']);
});

test('those who were there before the panel opened are in their seats', async () => {
  const app = await load();
  await app.spawn('one', 'Check tests');
  await app.fire('command.run', { command: 'cafe' });
  const street = async (of) => (await of.find('street-day')).props.children[0].props.source;
  assert.equal(await street(app), await street(await load()));
  assert.ok(app.timers.every(({ at }) => at > app.seconds + 30), 'nobody is on the way');
});

test('the card over a guest names the task and what they do', async () => {
  const app = await load();
  await app.fire('turn.start', { turnId: 't', text: 'Fix the login page' });
  await app.spawn('one', 'Check tests');
  await app.fire('tool.call', { tool: 'Grep', tool_use_id: 'c', agentId: 'one' }, async () => {
    const words = await app.words('desktop');
    assert.match(words, /Opus \(ana sohbet\)\nFix the login page\nDüşünüyor/);
    assert.match(words, /Check tests\nCheck tests, please\nDosya okuyor/);
  });
});

test('the barista never leaves: each drawing has them at the bar, where hooks/life.ts begins and ends', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  const drawing = async () => (await app.behind()).find((n) => n.type === 'Svg').props.source;
  const { HOME, baristaStill } = await import('../hooks/barista.js');
  assert.doesNotMatch(await drawing(), /class="r"|prefers-reduced-motion/);
  const hasThem = () => layers.filter(({ key, cast }) => key === 'barista' && cast === baristaStill).length;
  assert.equal(hasThem(), 1);
  await app.spawn('one', 'Check tests');
  await drawing();
  assert.equal(hasThem(), 1);
  const life = await readFile(new URL('../hooks/life.ts', import.meta.url), 'utf8');
  const [, x, y] = life.match(/const post = .*?vec3\(where < 0\.5 \? ([\d.]+) : [^,]*, where < 0\.5 \? (-[\d.]+) :/);
  assert.deepEqual([+x, +y], HOME);
  assert.doesNotMatch(life, /DUCKS|RISES/);
  // What they wear is on the front of the bar.
  const { OUTFITS } = await import('../hooks/design.js');
  const sign = layers.find(({ key }) => key.startsWith('sign-'));
  assert.ok(sign.svg.includes(OUTFITS[sign.key.slice(5)].apron));
});

test('the door is shut again before somebody has reached their seat, also the one next to it', async () => {
  const life = await readFile(new URL('../hooks/life.ts', import.meta.url), 'utf8');
  const [, most, before] = life.match(/const shut = min\(([\d.]+), long - ([\d.]+)\);/), { DOOR } = await import('../hooks/plan.js');
  assert.match(life, /\(1 - smoothstep\(shut - 1\.2, shut, d\)\) : isLeaving \? smoothstep\(shut, shut - 1, d\)/);
  for (const [i, [, , long]] of tables().ways.entries()) {
    const shut = Math.min(most, long - before);
    assert.ok(shut < long, `seat ${i + 1}`);
    assert.ok(shut - 1.2 > DOOR.outside[1], `seat ${i + 1}: nobody is in the way of the door`);
  }
});

test('whoever sits there begins to work, also before they have a sign, and nobody does on the way', async () => {
  const life = await readFile(new URL('../hooks/life.ts', import.meta.url), 'utf8');
  const plain = (code) => code.replaceAll(/: (number|vec4)\b/g, '');
  const [kinds] = life.match(/const SITS_THERE = 0[^;]*;/), [wanted] = life.match(/const wanted = [^]*?\n};/);
  const { ways } = tables();
  // Nobody has a sign yet. `here` is what the shader knows of them: for how many seconds they come (1), sit (2) or go (3).
  const make = new Function('here', 'now', 'signOf', 'walkOf', `const OPENS = ${OPENS}, SITS = ${SITS}, time = now, vec2 = (x) => x, mod = (a, b) => ((a % b) + b) % b, { abs } = Math;
    const state = { at: (cell) => (cell > 18 ? here : { z: 0 }) }; ${kinds} const isNow = (what, one) => abs(what - one) < 0.5; ${plain(wanted)} return { wanted, SITS_THERE, TYPES };`);
  for (let seat = 1; seat < 6; seat++) {
    const walk = ways[seat - 1][2] / PACE + 0.4, there = OPENS + walk + SITS;
    const does = (seconds, what) => make({ x: seconds, y: what }, 0, () => 0, () => walk);
    const [comes, sits, goes, nobody] = [does(there - 0.1, 1), does(there + 0.1, 1), does(1, 3), does(0, 0)];
    assert.equal(sits.wanted(seat, 0, 0), sits.TYPES, `seat ${seat}`);
    for (const one of [comes, goes, nobody]) assert.equal(one.wanted(seat, 0, 0), one.SITS_THERE, `seat ${seat}`);
  }
});

test('nobody grows or shrinks: a window that hardly changes keeps the café, and whoever is in the drawing is as tall as who is painted', async () => {
  const { frameOf, steady } = await import('../hooks/behind.js');
  const wide = { columns: 107, rows: 35 };
  // A scroll bar comes and goes, or a line more.
  for (const [columns, rows] of [[105, 35], [103, 37], [107, 33], [110, 36]]) assert.equal(steady({ columns, rows }, wide), wide, `${columns} x ${rows}`);
  assert.deepEqual(steady({ columns: 90, rows: 35 }, wide), { columns: 90, rows: 35 });
  assert.deepEqual(steady(wide, undefined), wide);
  assert.equal(steady(undefined, wide), undefined);
  // It is the drawing that the window gets, and what is pressed in it.
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.spawn('a', 'a');
  await app.settle(wide);
  await app.wait(40);
  const frameIn = async (viewport) => /viewBox="([^"]+)"/.exec((await app.behind(viewport)).at(-1).props.source)[1];
  assert.equal(await frameIn({ columns: 105, rows: 36 }), frameOf(wide).join(' '));
  await app.fire('command.run', { command: 'cafe', args: 'design' });
  await app.choose('colours-ocean');
  for (let i = 0; i < 20; i++) { await app.behind(wide); await app.wait(0.2); }
  // Everybody is a little slimmer there, but not lower, and their head is as wide as it is.
  const { source } = (await app.behind(wide))[1].props;
  const all = [...source.matchAll(/scale\((0?\.\d+) 1\)/g)].map(([, x]) => Number(x)), heads = [...source.matchAll(/scale\((1\.\d+) 1\)/g)].map(([, x]) => Number(x));
  assert.equal(all.length, 1);
  assert.equal(heads.length, 1);
  all.forEach((x, i) => assert.ok(Math.abs(x * heads[i] - 1) < 0.01));
});

test('the pet strolls where nothing is in its way, and the ball tells which one it is', async () => {
  const { CAT } = await import('../hooks/plan.js');
  const { BALLS } = await import('../hooks/extras.js');
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  const spots = [.../const spotAt = .*/.exec(life)[0].matchAll(/vec2\(([-\d.]+), ([-\d.]+)\)/g)].map((m) => [+m[1], +m[2]]);
  assert.deepEqual(spots[0], CAT);
  assert.equal(spots.length, 5);
  // From one place to the next, and straight home from everywhere, because a new drawing has it there.
  const things = { table: [6.6, 7.3, -6.3, -5.6], sofa: [5.75, 8.15, -5.05, -4.21], book: [5.2, 5.5, -7.1, -6.8], plant: [8.75, 9.25, -7.25, -6.75], seat: [4.6, 5.5, -6.5, -5.2] };
  const guests = SEATS.slice(1).map((seat) => way([DOOR.outside, DOOR.inside, ...seat.way]));
  spots.forEach((from, i) => {
    for (const to of [spots[(i + 1) % 5], spots[0]]) for (let k = 0; k <= 1; k += 0.02) {
      const [x, y] = [0, 1].map((n) => from[n] + (to[n] - from[n]) * k);
      for (const [name, [x0, x1, y0, y1]] of Object.entries(things)) assert.ok(Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) > 0.1, `${name} at ${x.toFixed(2)}, ${y.toFixed(2)}`);
      for (const path of guests) for (let d = 1.4; d < path.length; d += 0.2) assert.ok(Math.hypot(path.spot(d)[0] - x, path.spot(d)[1] - y) > 0.6, `somebody walks by at ${x.toFixed(2)}, ${y.toFixed(2)}`);
    }
  });
  // As `strolling` reads the ball, by day and at night.
  for (const dark of [0, 0.46]) Object.entries(BALLS).forEach(([kind, hex], i) => {
    const [r, g, b] = [1, 3, 5].map((k, n) => (parseInt(hex.slice(k, k + 2), 16) / 255) * (1 - dark) + [0.27, 0.125, 0.06][n] * dark);
    assert.equal(b > r ? 2 : g > r ? 3 : g > r * 0.6 ? 1 : 0, i, `${kind} ${dark}`);
  });
});

test('whoever presses on Claude gets an answer as a note, and nothing in the café is drawn again for it', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  const wide = { columns: 107, rows: 35 };
  for (let i = 0; i < 60; i++) { await app.wait(1); await app.behind(wide); }
  const { frameOf } = await import('../hooks/behind.js');
  const [left, top, across, down] = frameOf(wide);
  const [x, y] = at(SEATS[0].x, SEATS[0].y, SEATS[0].hips);
  app.toasts = [];
  /** Presses on Claude, and tells what they say then: a second press while they do brings nothing. */
  const press = async () => {
    const event = { scene: 'cafe', type: 'click', x: Math.round(((x - left) / across) * 64) / 64, y: Math.round(((y - 10 - top) / down) * 64) / 64 };
    await app.fire('ui.pointer', event);
    await app.fire('ui.pointer', event);
    const [says, ...more] = app.toasts.splice(0);
    assert.deepEqual(more, []);
    await app.wait(8.5);
    return says;
  };
  const look = async () => JSON.stringify((await app.behind(wide)).map(({ props: { values, source } }) => [values, source]));
  const before = await look();
  assert.match(await press(), /^Claude: Kahvemi içiyorum/);
  assert.equal(await look(), before, 'the café goes on as it was');

  // At work: what they do and with what, for how long, and with whom.
  await app.fire('turn.start', { turnId: 't', text: 'Fiyatları düzelt' });
  await app.spawn('a', 'Testler');
  let ends;
  const step = app.fire('tool.call', { tool: 'Bash', input: { command: 'npm test' }, command: 'npm test', tool_use_id: 'b' }, () => new Promise((resolve) => { ends = resolve; }));
  await app.wait(125);
  assert.match(await press(), /Komut çalıştırıyorum · .*2 dk.* · .*1 yardımcı/i);
  // It asks for something.
  await app.fire('classic.PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'npm test' } });
  assert.match(await press(), /Senden bir izin bekliyorum/);
  ends({});
  await step;
  await app.fire('turn.complete', { agentId: 'a', turnId: 'x', reason: 'answer', answer: 'ok' });
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'ok' });
  assert.match(await press(), /Kahvemi içiyorum.*✓ Fiyatları düzelt/);
});

test('the pet never leaves its place behind the conversation', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  const { CAT, NAPS } = await import('../hooks/plan.js');
  assert.deepEqual(NAPS[0].place, CAT);
  let where = null;
  const look = async (seconds) => {
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.5);
      await app.behind();
      const { svg } = (await app.layers()).find(({ key }) => key.startsWith('pet-'));
      assert.equal(svg, where ??= svg);
    }
  };
  await look(150);
  for (let i = 0; i < 3; i++) await app.spawn(`a${i}`, `Job ${i}`);
  await look(40);
  for (let i = 0; i < 3; i++) await app.fire('turn.complete', { agentId: `a${i}`, turnId: 'x', reason: 'answer', answer: 'ok' });
  await look(60);
});

test('nothing but the lights puts out the lights, also while a number is on its way in the app', async () => {
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  const [, half, step] = /const level = \(\) => floor\(\(v\.dim \+ ([\d.]+)\) \/ (\d+)\)/.exec(life).map(Number);
  // All of them get up.
  const most = rise([1, 2, 3, 4, 5]);
  for (let on = 0; on <= most; on += 0.25) for (const lights of [0, 1, 2, 3]) assert.equal(Math.floor((step * lights + on + half) / step), lights);
  assert.ok(3 * step + most <= 1023);
});

test('the lights are on before somebody comes and before each new drawing, and go down again', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Go' });
  const seen = [];
  const look = async (seconds) => {
    for (const end = app.seconds + seconds; app.seconds < end - 0.001;) {
      await app.wait(0.1);
      const [{ props: { values: { dim } } }, svg] = await app.behind();
      seen.push({ t: app.seconds, isLow: dim >= 256, told: toldOf({ dim }), drawn: svg.props.source });
    }
  };
  await look(50);
  seen.length = 0;
  await look(120);
  assert.ok(seen.at(-1).isLow, 'nobody has typed for a while');
  await app.spawn('a', 'Job a');
  await look(40);
  assert.ok(seen.some(({ told }) => told));
  await look(110);
  assert.ok(seen.at(-1).isLow);
  await app.fire('turn.complete', { agentId: 'a', turnId: 'x', reason: 'answer', answer: 'ok' });
  await look(130);
  assert.ok(seen.at(-1).isLow);
  let drawings = 0;
  seen.forEach((now, i) => {
    assert.ok(!(now.told && now.isLow), `somebody walks in the dark at ${now.t}`);
    if (!i || now.drawn === seen[i - 1].drawn) return;
    drawings++;
    assert.ok(seen.slice(Math.max(0, i - 7), i + 1).every(({ isLow }) => !isLow), `${now.t}`);
  });
  assert.equal(drawings, 0, 'nobody who comes or goes is drawn');
});

test('ten seconds after a job is done the sign has a coffee, until the next one begins', async () => {
  for (const isBehind of [true, false]) {
    const app = await load();
    app.hasBackdrops = isBehind;
    if (isBehind) await app.fire('command.run', { command: 'cafe', args: '' });
    const first = async () => {
      if (isBehind) return (await app.behind())[0].props.values.front % 10;
      const all = JSON.stringify(await app.draw());
      return all.includes('M-5-11l4 4 7-8') ? 7 : all.includes('M-6.500-11.500H4V-8') ? 0 : 1;
    };
    await app.wait(50);
    await app.fire('turn.start', { turnId: 't', text: 'go' });
    await first();
    await app.wait(5);
    assert.ok((await first()) > 0);
    await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'ok' });
    await first();
    await app.wait(9);
    assert.equal(await first(), 7, `the job is done, ${isBehind}`);
    await app.wait(2);
    assert.equal(await first(), 0, `a coffee, ${isBehind}`);
    await app.wait(300);
    assert.equal(await first(), 0);
    await app.fire('turn.start', { turnId: 'u', text: 'go on' });
    await first();
    await app.wait(1);
    assert.ok((await first()) > 0);
    await app.fire('turn.complete', { turnId: 'u', reason: 'answer', answer: 'ok' });
    await first();
    await app.wait(5);
    assert.equal(await first(), 7, 'the next one is done as well');
  }
  // hooks/life.ts waits as long by itself, while its numbers stay as they are.
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  assert.match(life, /isNow\(said, 7\) && state\.at\(vec2\(i \+ 9, 0\)\)\.y > KINDS/);
  assert.match(life, /KINDS = 10,/);
});

test('whoever goes out together does not walk through each other', async () => {
  const paths = SEATS.map((seat) => way([DOOR.outside, DOOR.inside, ...seat.way]));
  for (let all = 1; all < 32; all++) {
    const go = [1, 2, 3, 4, 5].filter((seat) => (all >> (seat - 1)) & 1);
    /** Where somebody is after so many seconds, from the moment when their feet are on the floor until they are at the door. */
    const at = (seat, t) => { const gone = (t - waits(seat, go)) * PACE; return gone >= 0 && gone < paths[seat].length - 0.6 ? paths[seat].spot(paths[seat].length - gone) : null; };
    for (let t = 0; t < 20; t += 0.05) {
      const here = go.map((seat) => at(seat, t)).filter(Boolean);
      here.forEach(([x, y], i) => here.slice(0, i).forEach(([u, v]) => assert.ok(Math.hypot(x - u, y - v) > 0.9, `${go} after ${t.toFixed(2)} s`)));
    }
  }
  // hooks/life.ts lets the same one wait.
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  assert.match(life, /GAP \* \(isNow\(k, 3\) \? 1\.5 \* mod\(now, 2\) : 0\)/);
  assert.equal(waits(3, [1, 3]), 1.5 * GAP);
});

test('the café behind the conversation stays as large as it is when the panel opens beside it', async () => {
  const { steady } = await import('../hooks/behind.js');
  const app = await load();
  app.hasBackdrops = true;
  const [wide, beside] = [{ columns: 107, rows: 35 }, { columns: 58, rows: 35 }];
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  await app.spawn('a', 'Job a');
  await app.behind(wide);
  for (let i = 0; i < 60; i++) { await app.wait(1); await app.behind(wide); }
  const frame = async (viewport) => { for (let i = 0; i < 12; i++) { await app.behind(viewport); await app.wait(1); } return /viewBox="([^"]+)"/.exec((await app.behind(viewport)).at(-1).props.source)[1]; };
  const people = () => layers.filter(({ cast }) => cast).length;
  const [before, all] = [await frame(wide), people()];
  await app.fire('command.run', { command: 'cafe', args: 'design' });
  assert.equal(app.panes.length, 1);
  assert.equal(await frame(beside), before);
  assert.equal(people(), all, 'nobody has gone or comes in again');
  // Another size of the window counts at once, also then.
  assert.notDeepEqual(steady({ columns: 58, rows: 25 }, wide, true), wide);
  assert.notEqual(steady(beside, wide), wide);
  await app.fire('ui.close', { id: 'core-caffe' });
  app.panes.pop();
  assert.equal(await frame(wide), before);
  assert.notEqual(await frame(beside), before, 'a window that is really so narrow');
});

test('the pointer finds everyone, and nobody lies on top of anybody else', async () => {
  const app = await load();
  for (const id of 'abcde') await app.spawn(id, id);
  const all = await app.draw();
  const zones = all.filter((n) => n.type === 'Box' && n.props.key?.startsWith('zone-'));
  assert.equal(new Set(zones.map((z) => z.props.key)).size, zones.length);
  const found = new Set(zones.map((z) => z.props.key.split('-')[1]));
  assert.deepEqual([...found].sort(), ['0', '1', '2', '3', '4', '5', 'barista', 'pet']);
  for (const zone of zones) assert.equal(zone.props.children[0].props.hover.display, 'flex');
  // Side by side the columns fill at most the picture, and so do the pieces of each.
  const total = (boxes, side) => boxes.reduce((sum, box) => sum + parseFloat(box.props[side] ?? 0), 0);
  const strips = all.find((n) => n.type === 'Box' && n.props.children?.some((c) => c.props?.children?.some?.((z) => z.props?.key?.startsWith('zone-'))));
  assert.ok(total(strips.props.children, 'width') <= 100);
  for (const strip of strips.props.children) assert.ok(total(strip.props.children ?? [], 'height') <= 100);
});

test('the café has a light and a dark version, and draws both only if the app may show both', async () => {
  const { choose } = await import('../hooks/design.js');
  try {
    const app = await load();
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe' });
    const keys = async () => (await app.layers()).flatMap(({ key }) => (/^(ground|light|far|near)-/.test(key) ? [key] : []));
    const both = await app.behind();
    const [day, night] = ['day', 'night'].map((light) => layers.find(({ key }) => key === `ground-${light}`));
    assert.ok(day && night);
    const drawings = JSON.stringify(both);
    assert.ok(drawings.includes('prefers-color-scheme:dark') && drawings.includes('prefers-color-scheme:light'));
    assert.equal(app.theme.overrideColorScheme, undefined);
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    for (const [mode, light, other] of [['dark', 'night', 'day'], ['light', 'day', 'night']]) {
      await app.choose(`mode-${mode}`);
      assert.equal(app.theme.overrideColorScheme, mode);
      await app.settle();
      const shown = await keys();
      assert.ok(shown.some((key) => key.includes(light)) && !shown.some((key) => key.includes(other)));
      assert.ok(!JSON.stringify(await app.behind()).includes('prefers-color-scheme'));
    }
  } finally {
    choose({ mode: 'auto' });
  }
});

test('a message from the panel goes to Claude, and the answer comes back', async () => {
  const app = await load();
  await app.write('  Merhaba  ');
  assert.deepEqual(app.prompts, [{ text: 'Merhaba', asUser: true }]);
  assert.match(await app.words('desktop'), /\nMerhaba$/);
  await app.fire('turn.start', { turnId: 't', text: 'Merhaba' });
  assert.match(await app.words(), /\nMerhaba\nDüşünüyor/);
  await app.write('Bir şey daha');
  assert.match(await app.words(), /Bir şey daha\nSırasını bekliyor/);
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'Selam!' });
  const all = await app.draw();
  assert.deepEqual(all.filter((n) => n.type === 'Markdown').map((n) => n.props.text), ['Selam!']);
  const texts = all.filter((n) => typeof n === 'string');
  assert.equal(texts.filter((text) => text === 'Merhaba').length, 2, 'the bubble, and the card over the guest');
});

test('two messages with the same words each get an answer', async () => {
  const app = await load();
  for (const answer of ['Bir', 'İki']) {
    await app.write('Say');
    await app.fire('turn.start', { turnId: answer, text: 'Say' });
    await app.fire('turn.complete', { turnId: answer, reason: 'answer', answer });
  }
  assert.deepEqual((await app.draw()).filter((n) => n.type === 'Markdown').map((n) => n.props.text), ['Bir', 'İki']);
});

test('an empty message is not sent, and a refused one goes again only when the user wants', async () => {
  const app = await load();
  await app.write('   ');
  assert.equal(app.prompts.length, 0);
  app.drop = 'not now';
  await app.write('Hey');
  await new Promise(setImmediate);
  assert.match(await app.words(), /Mesaj gitmedi/);
  assert.equal(app.prompts.length, 1);
  app.drop = undefined;
  const again = (await app.draw()).find((n) => n.props?.label === 'Tekrar gönder');
  await again.props.onPress();
  assert.equal(app.prompts.length, 2);
  assert.doesNotMatch(await app.words(), /Mesaj gitmedi/);
});

test('each subagent has a tab, and what is written there goes to that one only', async () => {
  const app = await load();
  assert.equal(await app.find('more-tabs'), undefined);
  await app.spawn('one', 'Testler');
  await app.spawn('two', 'Dokümanlar');
  assert.ok(await app.find('message'), 'the open tab does not change by itself');
  await app.press('tab-one');
  assert.equal(await app.find('message'), undefined);
  assert.match(await app.words(), /Görev: Testler, please/);
  await app.write('Hızlan', 'message-one');
  assert.deepEqual(app.notes, [{ to: { agentId: 'one' }, text: 'Hızlan' }]);
  assert.equal(app.prompts.length, 0);
  await app.fire('turn.complete', { agentId: 'one', turnId: 'x', reason: 'answer', answer: 'Hepsi geçti' });
  await app.wait(30);
  assert.deepEqual((await app.draw()).filter((n) => n.type === 'Markdown').map((n) => n.props.text), ['Hepsi geçti']);
  await app.press('close');
  assert.ok(await app.find('message'));
  assert.equal(await app.find('tab-one'), undefined);
});

test('a long answer shows its beginning, and the rest when asked', async () => {
  const app = await load();
  const long = Array.from({ length: 40 }, (_, i) => `${i}. ${'kelime '.repeat(18)}`).join('\n\n');
  await app.write('Anlat');
  await app.fire('turn.start', { turnId: 't', text: 'Anlat' });
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: long });
  const answer = async () => (await app.draw()).find((n) => n.type === 'Markdown').props.text;
  assert.ok(long.startsWith(await answer()));
  assert.ok((await answer()).length < 1000);
  const more = (await app.draw()).find((n) => n.props?.label === 'Devamını göster');
  await more.props.onPress();
  assert.equal(await answer(), long);
  await app.press('latest');
  assert.ok((await answer()).length < 1000);
});

test('the start of an answer never ends inside code', async () => {
  const { opening } = await import('../hooks/talk.js');
  const code = `Bak:\n\n\`\`\`js\n${'x();\n\n'.repeat(80)}\`\`\`\n\n${'son '.repeat(300)}`;
  assert.equal((opening(code, 300).match(/```/g) ?? []).length % 2, 0);
});

test('the panel begins with what was said before it opened', async () => {
  const app = await load();
  app.history = [
    { role: 'user', text: 'Selam', toolUses: [] },
    { role: 'assistant', text: 'Bakıyorum', toolUses: [] },
    { role: 'user', text: '<system-reminder>x</system-reminder>', toolUses: [] },
    { role: 'assistant', text: 'Buldum', toolUses: [] },
  ];
  await app.fire('command.run', { command: 'cafe' });
  const words = await app.words();
  assert.match(words, /Selam/);
  assert.doesNotMatch(words, /system-reminder/);
  assert.deepEqual((await app.draw()).filter((n) => n.type === 'Markdown').map((n) => n.props.text), ['Buldum']);
});

test('the field is the last thing in a frame as high as the panel', async () => {
  const app = await load();
  await app.write('Merhaba');
  const [root, ...rest] = await app.draw('desktop', 70, 40);
  assert.equal(root.props.height, 40);
  assert.equal(root.props.children.at(-1).props.children.at(-1).type, 'Input');
  const cafe = (all) => all.find((n) => n.props?.key === 'street-day');
  const wide = (all) => all.find((n) => n.props?.children?.includes(cafe(all))).props.width;
  const before = wide([root, ...rest]);
  await app.press('size');
  assert.ok(wide(await app.draw()) < before);
  assert.equal(app.store.isChatLarge, true);
});

test('a permission dialog wakes the cat, until the tool runs', async () => {
  const app = await load();
  const asleep = await app.svgs();
  await app.fire('tool.call', { tool: 'Bash', tool_use_id: 'c' }, async () => {
    await app.fire('classic.PermissionRequest', { tool_name: 'Bash' });
    assert.match(await app.words(), /Seni bekliyor/);
    const cat = async () => (await app.find('pet')).props.children[0].props.source;
    const awake = await cat();
    assert.ok(!asleep.includes(awake));
    await app.fire('tool.run', { tool: 'Bash', tool_use_id: 'c' });
    assert.match(await app.words(), /Komut çalıştırıyor/);
    assert.notEqual(await cat(), awake);
  });
});

test('a sixth subagent waits at the door until somebody has left', async () => {
  const app = await load();
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) await app.spawn(id, `job ${id}`);
  assert.match(await app.words(), /1 kişi kapıda bekliyor/);
  await app.fire('turn.complete', { agentId: 'b', turnId: 'x', reason: 'answer', answer: 'ok' });
  await app.wait(60);
  const words = await app.words();
  assert.match(words, /job f/);
  assert.doesNotMatch(words, /kapıda bekliyor/);
});

test('a turn that begins with a notice shows its answer, but no question', async () => {
  const app = await load();
  const answers = async () => (await app.draw()).filter((n) => n.type === 'Markdown').map((n) => n.props.text);
  await app.fire('turn.start', { turnId: 't', text: '<task-notification>done</task-notification>' });
  assert.match(await app.words(), /Düşünüyor/);
  assert.doesNotMatch(await app.words(), /task-notification/);
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'Üç iş de bitti.' });
  assert.deepEqual(await answers(), ['Üç iş de bitti.']);
  await app.fire('turn.start', { turnId: 'u', text: '<task-notification>done</task-notification>' });
  await app.fire('turn.complete', { turnId: 'u', reason: 'answer', answer: '' });
  assert.deepEqual(await answers(), ['Üç iş de bitti.']);
});

test('a waiting message is not mistaken for part of another one', async () => {
  const app = await load();
  await app.write('test');
  await app.fire('turn.start', { turnId: 't', text: 'test et bakalım' });
  const words = await app.words();
  assert.match(words, /\ntest\nSırasını/);
  assert.match(words, /\ntest et bakalım\n/);
});

const CAT = { path: 'C:\\Resimler\\kedi ğüş.png', name: 'kedi ğüş.png', png: 'iVBORw0KGgo=', width: 160, height: 120 };

test('photos wait above the field, and go to Claude as paths', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  app.photos = [CAT, { ...CAT, path: 'C:\\b.webp', name: 'b.webp', png: '', width: 0, height: 0 }];
  await app.press('photo');
  assert.equal(app.runs[0].argv[0], 'powershell.exe');
  assert.doesNotMatch(app.runs[0].stdin, /[^\x00-\x7f]/);
  // With a whole number first, PowerShell rounds the other one too.
  assert.doesNotMatch(app.runs[0].stdin, /::(Min|Max)\(\d+,/);
  assert.ok((await app.draw()).some((n) => n.type === 'Image' && n.props.alt === CAT.name));
  assert.match(await app.words('desktop'), /b\.webp/);
  await app.press('remove-1');
  await app.write('Bu ne?');
  assert.deepEqual(app.prompts, [{ text: `Bu ne?\n\nPhoto: ${CAT.path}`, asUser: true }]);
  await app.fire('turn.start', { turnId: 't', text: app.prompts[0].text });
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'Bir kedi.' });
  const all = await app.draw();
  assert.equal(all.filter((n) => n.type === 'Image').length, 1, 'the photo in the bubble');
  assert.equal(all.filter((n) => typeof n === 'string' && n.includes('Resimler')).length, 0);
  assert.deepEqual(all.filter((n) => n.type === 'Markdown').map((n) => n.props.text), ['Bir kedi.']);
});

test('a photo alone can be sent, with the button too', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  app.photos = [CAT];
  await app.press('paste');
  await app.press('send');
  assert.equal(app.prompts[0].text, `Bu fotoğrafa bak\n\nPhoto: ${CAT.path}`);
  await app.press('paste');
  (await app.draw()).find((n) => n.type === 'Input').props.onInput('Peki bu?');
  await app.press('send');
  assert.match(app.prompts[1].text, /^Peki bu\?/);
});

test('a picture of the café has everybody in it, and nothing of the conversation', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('turn.start', { text: 'my secret plan' });
  await app.spawn('a', 'another secret');
  await app.press('share');
  const [[path, page]] = Object.entries(app.files);
  assert.match(path, /^C:\\Temp\\core-caffe-\d+\.html$/);
  const { argv, env, stdin } = app.runs.at(-1);
  assert.equal(argv[0], 'powershell.exe');
  assert.match(stdin, /^[\x00-\x7f]*$/);
  assert.deepEqual([env.CORE_CAFFE_PAGE, env.CORE_CAFFE_WIDE, env.CORE_CAFFE_HIGH], [path, '1400', '980']);
  const drawn = decodeURIComponent(page);
  assert.doesNotMatch(drawn, /secret|Opus|script|https?:(?!\/\/www\.w3\.org)/);
  assert.ok(page.match(/<img /g).length > 15);
  assert.match(drawn, /Kafeden sevgiler/);
  assert.match(await app.words('desktop'), /Resim kopyalandı/);
  app.isBroken = true;
  await app.press('share');
  assert.match(await app.words('desktop'), /Resim çekilemedi: gone/);
});

test('one command makes a postcard, and a note says so where no panel is open', async () => {
  const app = await load();
  for (const args of ['postcard', 'Kartpostal']) {
    const before = app.runs.length;
    await app.fire('command.run', { command: 'cafe', args });
    await new Promise((done) => setTimeout(done, 50));
    assert.ok(app.runs.slice(before).some(({ env }) => env?.CORE_CAFFE_WIDE === '1400'), args);
  }
  assert.equal(app.toasts.filter((text) => /Resim kopyalandı/.test(text)).length, 2);
  const other = await load();
  other.platform = 'macos';
  await other.fire('command.run', { command: 'cafe', args: 'postcard' });
  await new Promise((done) => setTimeout(done, 50));
  assert.equal(other.runs.length, 0);
  assert.deepEqual(other.toasts, ["Kartpostal şimdilik yalnızca Windows'ta çalışıyor."]);
});

test('one click makes a whole café, and every theme has its own things', async () => {
  const { CAFES, choose, COLOURS } = await import('../hooks/design.js');
  try {
    const app = await load();
    app.hour = 12;
    app.month = 5;
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    assert.deepEqual(Object.values(CAFES).map(({ colours }) => colours).sort(), Object.keys(COLOURS).sort());
    const [backs, fronts] = [new Set(), new Set()];
    for (const [name, { name: _, ...choices }] of Object.entries(CAFES)) {
      await app.choose(`whole-${name}`);
      assert.deepEqual(app.store.design, { ...choices, wear: 'cap', hair: 'chestnut', shirt: 'cream', skin: 'peach', mode: 'auto', cinema: 'on', view: 'whole', special: 'on' });
      const layers = new Map((await app.draw()).map((n) => [n.props?.key, n.props?.children?.[0]?.props?.source]));
      backs.add(layers.get('back-day'));
      assert.notEqual(layers.get('back-day'), layers.get('back-night'), name);
      fronts.add(layers.get('front'));
      const svgs = await app.svgs();
      for (const svg of svgs) assert.ok(size(svg) <= 131072, name);
      // It is June, but not in the cabin.
      assert.equal(svgs.some((svg) => svg.includes('#b9c6d6')), name === 'cabin');
    }
    assert.equal(backs.size, 7);
    assert.equal(fronts.size, 7);
  } finally {
    choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger', cinema: 'on', view: 'whole', special: 'on' });
  }
});

test('Claude looks as the user likes, and has the name of the model or another one', async () => {
  const { choose, HAIRS, SHIRTS, SKINS } = await import('../hooks/design.js');
  try {
    const app = await load();
    // In an earlier version there was a boy or a girl.
    app.store = { language: 'tr', design: { host: 'girl' } };
    await app.fire('session.start');
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    await app.press('page-main');
    assert.match(await app.words('desktop'), /\nOpus\n/);
    const claude = async () => (await app.draw()).filter((n) => n.props?.key?.startsWith('guest-0')).map((n) => n.props.children[0].props.source).join('');
    assert.ok((await claude()).includes('#c4574a'));
    await app.choose('wear-none');
    assert.ok(!(await claude()).includes('#c4574a'));
    for (const [what, all] of Object.entries({ hair: HAIRS, shirt: SHIRTS, skin: SKINS })) {
      const [name, before] = [Object.keys(all).at(-1), await claude()];
      await app.choose(`${what}-${name}`);
      assert.equal(app.store.design[what], name);
      assert.notEqual(await claude(), before, what);
    }
    await app.write('  Kahveci\n<b>  ', 'name');
    assert.equal(app.store.name, 'Kahveci <b>');
    assert.match(await app.words('desktop'), /\nKahveci <b>\n/);
    app.hasBackdrops = true;
    const next = await load();
    Object.assign(next, { store: app.store, hasBackdrops: true });
    await next.fire('session.start');
    await next.fire('command.run', { command: 'cafe', args: '' });
    await next.settle({ columns: 107, rows: 35 });
    const [, { props: { source } }] = await next.behind({ columns: 107, rows: 35 });
    assert.ok(source.includes('Kahveci &lt;b&gt;'));
    isWithinRules(source);
    // What hooks/life.ts reads there is plain, so that it paints the same colours.
    for (const colour of [Object.values(HAIRS).at(-1), Object.values(SHIRTS).at(-1), Object.values(SKINS).at(-1)]) assert.match(source, new RegExp(`<rect[^>]*fill="${colour}"`));
    await app.write('', 'name');
    assert.match(await app.words('desktop'), /\nOpus\n/);
  } finally {
    choose({ wear: 'cap', hair: 'chestnut', shirt: 'cream', skin: 'peach' });
  }
});

test('the pet and the barista react to a press, wherever it lands', async () => {
  const { at, BAR, CAT } = await import('../hooks/plan.js');
  const { frameOf } = await import('../hooks/behind.js');
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  const viewport = { columns: 107, rows: 45 };
  const click = async ([x, y]) => {
    const [left, top, wide, high] = frameOf(viewport);
    await app.fire('ui.pointer', { scene: 'cafe', type: 'click', x: (x - left) / wide, y: (y - top) / high });
  };
  const HOST = 512;
  await app.wait(10);
  const source = (await app.behind(viewport)).at(-1).props.source;
  const glad = async () => (await app.behind(viewport))[0].props.values.mood & HOST;
  await click([500, 20]);
  assert.equal(await glad(), 0);
  // The app tells the shader about every press, and the mod only about those that the conversation does not cover.
  const life = await readFile(`${root}hooks/life.ts`, 'utf8');
  const [x, y] = /const PET = vec2\((\d+), (\d+)\)/.exec(life).slice(1).map(Number);
  assert.ok(Math.hypot(x - at(...CAT)[0], y - at(...CAT)[1]) < 8 && /of pointers/.test(life));
  await click(at(...CAT, 0.2));
  assert.equal(await glad(), 0, 'nobody has to be asked for it');
  await click(at(...BAR.counter, 1));
  assert.equal(await glad(), HOST);
  assert.equal((await app.behind(viewport)).at(-1).props.source, source, 'nothing is drawn again for it');
  await app.wait(5);
  assert.equal(await glad(), 0);
});

test('the pet finds other places, those at work drink, and at the quiet table both stay as they are', async () => {
  const { sitQuietly } = await import('../hooks/design.js');
  const { NAPS } = await import('../hooks/plan.js');
  const live = () => {
    const scene = new Scene();
    const [naps, cups] = [new Set(), new Set()];
    for (let now = 0; now < 45 * 60e3;) {
      const { next } = scene.update([{ id: 'main', pose: 'work', kind: 'write' }], now, true);
      const pet = scene.petAt(now, false);
      const svg = pet.draw();
      assert.ok(size(svg) < 131072 && !/NaN|undefined/.test(svg));
      naps.add(pet.places.at(-1).join());
      for (const { svg: film } of scene.people) {
        assert.ok(size(film) < 131072);
        cups.add(film);
      }
      now += Math.min(next ?? 60e3, 60e3);
    }
    return { naps: naps.size, films: cups.size };
  };
  const { naps, films } = live();
  assert.equal(naps, NAPS.length);
  assert.ok(films > 10);
  try {
    sitQuietly(true);
    assert.deepEqual(live(), { naps: 1, films: 1 });
  } finally {
    sitQuietly(false);
  }
});

test('a pet walks with its feet on the floor, and nothing of it jumps', async () => {
  const { trip, walkingPet } = await import('../hooks/walk.js');
  const { NAPS } = await import('../hooks/plan.js');
  const { FURS } = await import('../hooks/design.js');
  for (const [kind, gait, count] of [['cat', 'four', 4], ['dog', 'four', 4], ['penguin', 'two', 2], ['bean', 'two', 2]]) {
    for (const { way: between, place } of NAPS.slice(1)) {
      const way = trip([NAPS[0].place, ...between, place], { gait });
      const svg = walkingPet(way, 0, kind, FURS.ginger);
      assert.ok(size(svg) < 60000 && !/NaN|undefined/.test(svg));
      const tracks = [...svg.matchAll(/type="translate" values="([^"]+)" dur="([\d.]+)s"/g)].filter(([, , dur]) => Math.abs(dur - way.length) < 0.01).map(([, values]) => values.split(';').map((v) => v.split(' ').map(Number)));
      const steps = (track) => track.slice(1).map((v, i) => Math.hypot(v[0] - track[i][0], v[1] - track[i][1]));
      const feet = tracks.filter((track) => steps(track).filter((far) => far < 0.01).length > track.length / 3 && steps(track).reduce((sum, far) => sum + far, 0) > 50);
      assert.equal(feet.length, count, `${kind}: every foot stands still for a good part of the way`);
      for (const track of tracks) assert.ok(Math.max(...steps(track)) < 10, `${kind}: ${Math.max(...steps(track))}`);
    }
  }
});

test('a theme takes the whole café somewhere else and leaves the pet alone', async () => {
  const { choose, design, THEMES } = await import('../hooks/design.js');
  const { sceneOf } = await import('../hooks/things.js');
  try {
    const app = await load();
    app.hour = 21;
    app.month = 5;
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    await app.choose('pet-dog');
    const shapeOf = async (what) => / d="([^"]{30,})"/.exec(await files.read(`${root}assets/small-special-${what}.svg`))[1].slice(0, 30);
    const things = { tree: await shapeOf('tree'), pumpkins: await shapeOf('pumpkins') };
    const rooms = new Set();
    for (const [name, { outfit, thing }] of Object.entries(THEMES)) {
      await app.choose(`themes-${name}`);
      assert.deepEqual([design().colours, design().outfit, design().pet], [name, outfit, 'dog']);
      app.seconds += 60;
      await app.settle({ columns: 107, rows: 35 });
      const { source } = (await app.behind({ columns: 107, rows: 35 })).find((n) => n.type === 'Svg').props;
      isWithinRules(source);
      rooms.add(source);
      // It is June, and the tree and the pumpkins are there all the same.
      for (const [what, shape] of Object.entries(things)) assert.equal(source.includes(shape), thing === what, `${name}: ${what}`);
    }
    assert.equal(rooms.size, Object.keys(THEMES).length);
    // Another colour is a café without a theme.
    await app.choose('colours-ocean');
    assert.equal(design().colours, 'ocean');
    // What is rain elsewhere is snow in the new year, and there is no weather in space.
    const night = new Date(2026, 5, 12, 21).getTime();
    assert.deepEqual(['newyear', 'space', 'neon'].map((name) => sceneOf(name, 'night', night, 'rain').weather), ['snow', undefined, 'rain']);
  } finally {
    choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger' });
  }
});

test('every theme sounds different by day and by night, within the limits of the app', async () => {
  const { soundOf } = await import('../hooks/sounds.js');
  const { COLOURS, THEMES } = await import('../hooks/design.js');
  const all = Object.keys({ ...COLOURS, ...THEMES }).flatMap((theme) => ['day', 'night'].map((light) => soundOf(theme, light)));
  assert.equal(new Set(all.map((sound) => JSON.stringify(sound))).size, 22);
  const isIn = (value, low, high) => value === undefined || (value >= low && value <= high);
  for (const { ambience, cues } of all) {
    assert.ok(ambience.layers.length <= 8);
    for (const layer of [...ambience.layers, ...Object.values(cues).flatMap(({ layers }) => layers)]) {
      const { gain, pan, tremolo, filter, scatter, attack, release, glide, step, notes = [] } = layer;
      assert.ok(isIn(gain, 0, 0.3) && isIn(pan, -1, 1) && isIn(tremolo?.hz, 0.05, 30) && isIn(tremolo?.depth, 0, 1), JSON.stringify(layer));
      assert.ok(isIn(filter?.hz, 20, 10000) && isIn(filter?.to, 20, 10000) && isIn(scatter, 0.02, 10) && isIn(attack, 0.002, 2), JSON.stringify(layer));
      assert.ok(isIn(release, 0.01, 4) && isIn(glide, -24, 24) && isIn(step, 0, 2) && notes.length <= 16, JSON.stringify(layer));
      // A noise has no pitch. The app refuses the whole theme for that.
      assert.ok(!notes.length || !['white', 'pink', 'brown', 'crackle'].includes(layer.wave), JSON.stringify(layer));
      assert.ok(notes.every((note) => (typeof note === 'number' ? isIn(note, 20, 10000) : /^[A-G][#b]?\d$/.test(note))));
    }
  }
});

test('an empty clipboard and a failed script are told, and the line goes away', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  await app.press('paste');
  assert.match(await app.words('desktop'), /Panoda resim yok/);
  await app.wait(6);
  assert.doesNotMatch(await app.words('desktop'), /Panoda resim yok/);
  await app.draw();
  app.isBroken = true;
  await app.press('photo');
  assert.match(await app.words('desktop'), /Fotoğraf eklenemedi: gone/);
  await app.press('talk');
  assert.match(await app.words('desktop'), /Win \+ H’ye bas/);
});

test('all pictures together stay below the limit of the app', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  app.photos = Array.from({ length: 4 }, (_, i) => ({ ...CAT, path: `C:\\${i}.png`, png: 'A'.repeat(106000) }));
  await app.press('photo');
  await app.write('Bak');
  await app.press('photo');
  const pictures = (await app.draw()).filter((n) => n.type === 'Image');
  assert.ok(pictures.length >= 4);
  assert.ok(pictures.reduce((sum, n) => sum + n.props.source.png.length * 0.75, 0) < 2 * 1024 * 1024);
});

test('the photo and microphone buttons are only there on Windows', async () => {
  const app = await load();
  app.platform = 'macos';
  await app.fire('command.run', { command: 'cafe' });
  assert.equal(await app.find('photo'), undefined);
  assert.equal(app.runs.length, 0);
});

test('drawings that do not load leave words and the message field', async () => {
  const app = await load();
  app.isBroken = true;
  const all = await app.draw();
  assert.ok(all.includes('Kafe çizilemedi: gone'));
  assert.ok(all.some((n) => n.type === 'Input'));
});

test('the command closes an open panel, and leaves the panes of others alone', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe' });
  assert.equal(app.panes.length, 1);
  await app.fire('command.run', { command: 'cafe' });
  assert.equal(app.panes.length, 0);
  assert.equal(await app.fire('ui.render', { component: 'Pane', requestId: 'other' }, async () => 'theirs'), 'theirs');
});

test('the café goes behind the conversation, and stays on for the next session', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('session.start');
  assert.equal(app.theme, undefined);
  await app.fire('command.run', { command: 'cafe', args: '' });
  assert.equal(app.panes.length, 0);
  assert.equal(app.theme.backdrop.scene, 'cafe');
  assert.ok(app.theme.sound && app.theme.style.AssistantMessage.backgroundColor);

  const next = await load();
  next.hasBackdrops = true;
  next.store = app.store;
  await next.fire('session.start');
  assert.equal(next.theme.backdrop.scene, 'cafe');
  // Whoever types /cafe wants to see it, and in a new session it is there already.
  await next.fire('command.run', { command: 'cafe', args: '' });
  await next.wait(5);
  assert.equal(next.theme.backdrop.scene, 'cafe');
  assert.equal(next.store.isBehind, true);
  await next.fire('command.run', { command: 'cafe', args: 'off' });
  // First the lamps go out.
  await next.wait(6);
  assert.equal(next.theme, null);
  assert.equal(next.store.isBehind, false);
});

test('the panel opens on request, and where nothing draws a backdrop', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe', args: 'panel' });
  assert.equal(app.panes.length, 1);
  const older = await load();
  await older.fire('command.run', { command: 'cafe', args: '' });
  assert.equal(older.panes.length, 1);
});

test('while no window is connected the café waits in the panel, and moves behind the conversation by itself', async () => {
  /** The café is asked for before the window is there. */
  const begin = async (store = {}) => {
    const app = await load();
    app.isAlone = true;
    Object.assign(app.store, store);
    return app;
  };
  const connect = async (app) => { app.isAlone = false; app.hasBackdrops = true; await app.behind(); await app.wait(0.1); };
  // The window comes at once: nobody ever sees the panel.
  const quick = await begin();
  await quick.fire('command.run', { command: 'cafe', args: '' });
  assert.match(quick.toasts.at(-1), /Pencere/);
  await quick.wait(1);
  await connect(quick);
  await quick.wait(10);
  assert.deepEqual([quick.panes.length, quick.theme.backdrop.scene, quick.store.isBehind], [0, 'cafe', true]);
  // It takes longer: the panel has the café until then, and goes when it is no longer needed.
  const slow = await begin();
  await slow.fire('command.run', { command: 'cafe', args: '' });
  await slow.wait(5);
  assert.deepEqual([slow.panes.length, slow.theme.backdrop.scene], [1, 'cafe'], 'the app still has the theme');
  // Whoever asks again does not take it away.
  slow.toasts = [];
  await slow.fire('command.run', { command: 'cafe', args: '' });
  assert.match(slow.toasts.at(-1), /Pencere/);
  await slow.wait(5);
  assert.deepEqual([slow.panes.length, slow.theme.backdrop.scene], [1, 'cafe']);
  await connect(slow);
  assert.deepEqual([slow.panes.length, slow.theme.backdrop.scene], [0, 'cafe']);
  assert.ok((await slow.behind()).some(({ type }) => type === 'Shader'));
  // Closed while it waits, it does not come back.
  const off = await begin();
  await off.fire('command.run', { command: 'cafe', args: '' });
  await off.wait(5);
  await off.fire('command.run', { command: 'cafe', args: 'off' });
  await off.wait(10);
  assert.deepEqual([off.panes.length, off.theme, off.store.isBehind], [0, null, false]);
  // The next session begins with it, also if the window is late and the user asks for it meanwhile.
  const next = await begin({ isBehind: true });
  await next.fire('session.start');
  assert.equal(next.theme.backdrop.scene, 'cafe');
  await next.fire('command.run', { command: 'cafe', args: '' });
  await next.wait(1);
  await connect(next);
  await next.wait(10);
  assert.deepEqual([next.panes.length, next.theme.backdrop.scene], [0, 'cafe']);
});

/** What the app takes behind the conversation, and nothing else may be in a drawing that it plays. */
const PLAYED = new Set(['animate', 'animateMotion', 'animateTransform', 'set', 'circle', 'clipPath', 'defs', 'ellipse', 'filter', 'g', 'line', 'linearGradient', 'path', 'polygon', 'radialGradient', 'rect', 'stop', 'style', 'svg', 'text', 'tspan', 'use', 'feGaussianBlur', 'feColorMatrix', 'feOffset', 'feMerge', 'feMergeNode']);
function isWithinRules(svg) {
  assert.ok(size(svg) <= 131072, `${size(svg)} characters`);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|data:|base64|\\|<image|feImage|foreignObject|@font-face|@import|<!|<\?|&(?!amp;|lt;|gt;|quot;|apos;)/);
  assert.doesNotMatch(svg, /(?:url\(|href=")(?!#)/);
  for (const [, tag] of svg.matchAll(/<(\w+)/g)) assert.ok(PLAYED.has(tag), tag);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, 'every name stands for one thing');
  for (const [, id] of svg.matchAll(/(?:url\(#|href="#)([^")]+)/g)) assert.ok(ids.includes(id), `${id} is missing`);
  const count = (pattern) => (svg.match(pattern) ?? []).length;
  const cut = count(/<(?:pattern|mask|clipPath|marker)\b/g);
  assert.ok(count(/<fe/g) <= 512 && cut <= 256);
  let [depth, deepest] = [0, 0];
  for (const [tag] of svg.matchAll(/<[^>]+>/g)) {
    if (tag.startsWith('</')) depth--;
    else { deepest = Math.max(deepest, depth + 1); if (!tag.endsWith('/>')) depth++; }
  }
  assert.equal(depth, 0);
  assert.ok(deepest <= 128 && deepest * Math.min(cut + count(/<use\b/g), ids.length) <= 4096, `${deepest} levels`);
}

test('what lies behind the conversation is within the rules of the app', async () => {
  const app = await load();
  app.hasBackdrops = true;
  app.hour = 20;
  await app.fire('command.run', { command: 'cafe', args: '' });
  await app.fire('turn.start', { text: 'Testleri düzelt' });
  await app.fire('agent.spawn', { description: 'A & B <test>', prompt: 'Bak' }, async () => ({ agentId: 'a' }));
  await app.fire('turn.start', { agentId: 'a', text: 'Bak' });
  await app.wait(25);
  const all = await app.behind();
  isWithinRules(all[1].props.source);
  assert.equal(await app.fire('ui.render', { component: 'Backdrop', props: { plugin: 'other', scene: 'cafe' } }, async () => 'theirs'), 'theirs');
});

test('the one drawing is short enough in every café, however many come and go at once', async () => {
  const { choose, COLOURS, THEMES } = await import('../hooks/design.js');
  try {
    for (const colours of Object.keys({ ...COLOURS, ...THEMES })) {
      const app = await load();
      app.hasBackdrops = true;
      choose({ colours });
      await app.fire('command.run', { command: 'cafe', args: '' });
      await app.fire('turn.start', { text: 'Testleri düzelt' });
      const helpers = ['a', 'b', 'c', 'd', 'e'];
      for (const id of helpers) { await app.spawn(id, `Job ${id}`); await app.fire('turn.start', { agentId: id, text: 'Look' }); }
      let longest = 0;
      const look = async (seconds) => {
        for (const end = app.seconds + seconds; app.seconds < end;) {
          const due = Math.min(end, ...app.timers.map(({ at }) => at));
          const ready = app.timers.filter(({ at }) => at <= due);
          app.timers = app.timers.filter(({ at }) => at > due);
          app.seconds = Math.max(app.seconds + 0.01, due);
          for (const { run } of ready) await run();
          const [svg] = (await app.behind({ columns: 107, rows: 38 })).filter((n) => n.type === 'Svg').map((n) => n.props.source);
          longest = Math.max(longest, size(svg));
          if (ready.length) isWithinRules(svg);
        }
      };
      await look(40);
      const people = async () => sitting((await app.behind({ columns: 107, rows: 38 }))[0].props.values).length;
      assert.equal(await people(), 6, 'everybody is there');
      for (const id of helpers) await app.fire('turn.complete', { agentId: id, turnId: 'x', reason: 'answer', answer: 'ok' });
      await look(90);
      assert.equal(await people(), 1, 'and has gone again');
      assert.ok(longest <= LONGEST, `${colours}: ${longest} characters`);
    }
  } finally {
    choose({ colours: 'terracotta' });
  }
});

test('the room loses its details where guests need the space, and has them again once there is enough', () => {
  const whole = new Whole();
  const room = (words) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1030 600"><text>${words}</text></svg>`;
  const [svg, less] = [room('all of it '.repeat(6000)), room('less of it '.repeat(4000))];
  let t = 0;
  const shows = (long) => {
    t += 100;
    const guest = { key: 'guest', stamp: `${t}`, cast: () => `<text>${'x'.repeat(long)}</text>` };
    const { svg: drawn } = whole.draw([{ key: 'room', levels: [svg, less] }, guest], [0, 0, 1030, 600]);
    assert.ok(size(drawn) <= LONGEST);
    return drawn.includes('less of it') ? 'less' : drawn.includes('all of it') ? 'all' : 'none';
  };
  assert.equal(shows(50000), 'all');
  assert.equal(shows(72000), 'less');
  assert.equal(shows(68000), 'less'); // it would fit, but only just
  assert.equal(shows(50000), 'all');
});

test('the lamps, the clock and the string of the plant are the same in every version of the room', async () => {
  const thin = await Promise.all([1, 2, 3, 4].map(async (i) => {
    const all = (await files.read(`${root}assets/small-room-${i}.svg`)).split('<path ');
    return all.slice(all.findIndex((one) => one.includes('stroke="#71452a"')), all.length).join('<path ');
  }));
  // Run `node art/thin.mjs` after art/small.py.
  assert.equal(thin[0].match(/<circle /g).length, 6);
  assert.equal(new Set(thin).size, 1);
});

test('every special moment fits in the one drawing as well', async () => {
  const { behind, coveredBy } = await import('../hooks/behind.js');
  const { choose, repaint } = await import('../hooks/design.js');
  const small = async (name) => repaint(await files.read(`${root}assets/small-${name}.svg`));
  choose({ colours: 'winter' }); // the one with the most in it
  const ranges = Object.fromEntries([.../const v = values\((.*)\);/.exec(await readFile(`${root}hooks/life.ts`, 'utf8'))[1].matchAll(/(\w+): \[(-?\d+), (\d+)\]/g)].map(([, key, low, high]) => [key, [Number(low), Number(high)]]));
  assert.equal(Object.keys(ranges).length, 8);
  try {
    const element = (type) => (props) => ({ type, props });
    const [front, back, fine, player, van, tree, ...room] = await Promise.all(['winter-front', 'winter-back', 'winter-back-fine', 'record-player', 'bean-truck', 'special-tree', 'room-1', 'room-2', 'room-3', 'room-4'].map(small));
    const viewport = { columns: 107, rows: 38 };
    const now = new Date(2026, 11, 22, 21).getTime();
    const steps = ['Fincanı sıcak suyla ısıt, sonra boşalt.', '18 gram kahveyi ince öğüt ve bastır.', '30 saniyede 36 gram espresso çek.', 'Üzerine 120 ml sıcak su ekle.', 'Karıştır ve hemen iç.'];
    const moments = [
      ...['rain', 'snow', 'fog', 'cloudy'].map((weather) => ({ weather })),
      { weather: 'rain', hasDog: true }, { recipe: { name: 'Americano', steps } }, { says: 'Üç iş bitti, iki dosya değişti. Ellerine sağlık!' },
      { moment: { key: 'o', isClosing: false }, truck: van, beans: 100 }, { moment: { key: 'c', isClosing: true } },
      { pose: 'pause', pause: { words: 'Çekirdek bitti', time: 'Tazesi 18:30’da' }, beans: 0 }, { pose: 'waiting' }, { pose: 'failed' },
      { shot: { view: 'claude', isDark: true } }, { shot: { view: 'bar' } },
      { weather: 'rain', shot: { view: 'window' } }, { shot: { view: 'afar' } },
    ];
    for (const { shot, pose = 'work', hasDog, ...more } of moments) {
      const scene = new Scene();
      const whole = new Whole();
      const state = { work: 'working', pause: 'idle' }[pose] ?? pose;
      const guests = Array.from({ length: 6 }, (_, i) => ({ id: i ? `g${i}` : 'main', name: `Yardımcı ${i}`, state, pose, kind: 'write', task: 'x' }));
      const name = Object.keys({ ...more, ...shot }).join(' ') + pose;
      scene.drawnStill(true);
      scene.leaveRoom(coveredBy(viewport));
      scene.update(guests, now, true);
      if (hasDog) scene.letDogIn(now);
      for (const seconds of [0, 1, 4, 12, 30]) {
        const time = now + seconds * 1000;
        scene.update(guests, time, true);
        const { props: { values, children: [{ props: { source } }] } } = behind({ Shader: element('Shader'), Svg: element('Svg') }, {
          room, things: { theme: 'winter', back: [fine, fine, back], front }, scene, whole, now: time, viewport, mainName: 'Opus 5.6',
          view: { guests, waiting: pose === 'waiting' ? 6 : 0, working: 1, standing: 0, isNew: false }, shot: { view: 'whole', isDark: false, isDimming: false, hasCup: true, ...shot },
          more: { weather: null, special: { name: 'tree', svg: tree }, record: { svg: player, plays: true }, beans: 45, hasBill: true, ...more },
        });
        assert.ok(size(source) <= LONGEST, `${name}: ${size(source)} characters`);
        for (const [key, value] of Object.entries(values)) assert.ok(value >= ranges[key][0] && value <= ranges[key][1], `${name}: ${key} is ${value}`);
        isWithinRules(source);
      }
    }
  } finally {
    choose({ colours: 'terracotta' });
  }
});

test('the row above the prompt says how it stands, with one slip for each helper', async () => {
  const app = await load();
  app.hasBackdrops = true;
  assert.equal((await app.above()).tree, null, 'the app keeps its row while there is no café');
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  assert.equal((await app.above()).tree, null, 'and in a new session');
  app.isWorking = true;
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  assert.match((await app.above()).words, /napkin/);
  await app.spawn('a', 'Check tests');
  app.fire('tool.call', { agentId: 'a', tool: 'Read', tool_use_id: 'r', file_path: '/home/someone/secret/prices.ts' }, () => new Promise(() => {}));
  let row = await app.above();
  assert.match(row.words, /Check tests Reading files: prices\.ts/);
  assert.doesNotMatch(row.words, /secret|0 sec/);
  assert.equal(row.find('team'), undefined, 'one has room in the row itself');
  await app.spawn('b', 'Translate');
  row = await app.above();
  assert.deepEqual(row.find('team').props.children[0].props.children.map((n) => n.props.key), ['slip-a', 'slip-b']);
  await row.press('team-hide');
  row = await app.above();
  assert.equal(row.find('team'), undefined);
  assert.match(row.words, /2 at work/);
  await app.fire('classic.PermissionRequest', { agent_id: 'b', tool_name: 'Bash', tool_input: { command: 'npm audit' } });
  row = await app.above();
  assert.match(row.words, /Translate Asks for your permission: npm audit/, 'also while they are hidden');
  assert.doesNotMatch(row.words, /Check tests/);
  assert.equal((await app.above({ hasSurvey: true })).tree, null);
});

test('what the café writes in the conversation is easy to read, by day and at night', async () => {
  const { colours } = await import('../hooks/design.js');
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  app.isWorking = true;
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  await app.spawn('a', 'Check tests');
  await app.spawn('b', 'Translate');
  await app.wait(20);
  await app.fire('turn.complete', { agentId: 'b', turnId: 'x', reason: 'error' });
  const bright = (hex) => hex.match(/[\da-f]{2}/g).map((c) => parseInt(c, 16) / 255).map((c) => (c <= 0.04 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const seen = [];
  const check = (node, paper) => {
    if (!node?.props) return;
    const { position, overflow, backgroundColor = paper, color, children = [] } = node.props;
    // The app lays a drawing over the words that stand on it, and leaves out what cuts something off.
    assert.ok(!position && !overflow, `${node.type} has ${position ?? overflow}`);
    if (node.type === 'Text' && !backgroundColor) {
      // Without paper it has the colours of the app, which follow its light and dark mode.
      assert.ok(['text', 'error'].includes(color), `${children}: ${color}`);
      seen.push(...children);
    } else if (node.type === 'Text') {
      const [dark, light] = [bright(color), bright(backgroundColor)].sort((x, y) => x - y);
      // A few bold words on a button may stand out less than what one has to read.
      assert.ok((light + 0.05) / (dark + 0.05) > (backgroundColor === colours().bubble ? 4.5 : 7), `${children}: ${color} on ${backgroundColor}`);
      seen.push(...children);
    }
    for (const child of [children].flat()) check(child, backgroundColor);
  };
  check((await app.above()).tree);
  await (await app.above()).press('team-hide');
  check((await app.above()).tree);
  check(await app.fire('ui.render', { component: 'Spinner', surface: 'desktop', props: { word: '3 subagents working', message: null, suffix: '…', mode: 'requesting' } }));
  check(await app.fire('ui.render', { component: 'UserMessage', surface: 'desktop', props: { origin: { kind: 'task-notification' }, task: { id: 'b', status: 'failed', durationMs: 7000 } } }));
  // Every recipe, and the list of them.
  await app.behind({ columns: 60, rows: 30 });
  for (const args of ['americano', 'menu']) {
    const before = seen.length;
    await app.fire('command.run', { command: 'cafe', args });
    check((await app.above({ bodyColumns: 120 })).tree);
    assert.ok(seen.length > before + 3, args);
    await (await app.above({ bodyColumns: 120 })).press('recipe-close');
  }
  await app.behind();
  // The conversation of a helper, a permission, an open napkin with a note, the quiet table, the end of a job, and the break.
  check((await app.above({ view: { agentId: 'a' } })).tree);
  check((await app.above()).tree);
  await app.fire('classic.PermissionRequest', { agent_id: 'a', tool_name: 'Bash', tool_input: { command: 'npm audit' } });
  check((await app.above()).tree);
  await app.fire('turn.complete', { agentId: 'a', turnId: 'y', reason: 'answer', answer: 'ok' });
  await app.wait(5);
  await (await app.above()).press('napkin');
  await (await app.above()).field.props.onSubmit('Make it blue');
  await (await app.above()).press('napkin');
  check((await app.above()).tree);
  await (await app.above()).press('napkin');
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  check((await app.above()).tree);
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'ok', usage: { input_tokens: 1000, output_tokens: 11000 } });
  app.isWorking = false;
  check((await app.above()).tree);
  app.limits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(2026, 11, 22, 14).toISOString() }];
  await app.fire('classic.StopFailure', { error: 'rate_limit' });
  await app.behind({ columns: 60, rows: 30 });
  await (await app.above({ bodyColumns: 120 })).press('recipes');
  check((await app.above({ bodyColumns: 120 })).tree);
  for (const words of ['Check tests', 'Could not finish', '1 at work · 1 finished', 'Waiting for the helpers…', 'Translate: Something went wrong', 'Asks for your permission: npm audit', 'Make it blue', 'Back to the café', 'Coffee recipes', '2. Americano']) assert.ok(seen.includes(words), `${words} is not in ${seen.join(' | ')}`);
});

test('a napkin keeps notes until the job is done, and only a button sends them', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  app.isWorking = true;
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  for (const text of ['Make it blue', 'Check the table']) {
    await (await app.above()).press('napkin');
    await (await app.above()).field.props.onSubmit(text);
    assert.equal((await app.above()).field, undefined, 'Enter closes it');
  }
  await (await app.above()).press('napkin');
  assert.match((await app.above()).words, /Make it blue[^]*Check the table/);
  await (await app.above()).press('napkin');
  assert.equal(app.prompts.length, 0);
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'ok', usage: { input_tokens: 1000, output_tokens: 11000 } });
  app.isWorking = false;
  let row = await app.above();
  assert.match(row.words, /Ready\. This job: 12K tokens/);
  app.drop = 'busy';
  await row.press('send');
  await new Promise(setImmediate);
  row = await app.above();
  assert.ok(row.find('send'), 'what did not arrive is still there');
  app.drop = undefined;
  await row.press('send');
  await new Promise(setImmediate);
  assert.match(app.prompts.at(-1).text, /1\. Make it blue\n2\. Check the table/);
  assert.equal(app.prompts.at(-1).asUser, true);
  assert.equal((await app.above()).find('send'), undefined);
});

test('in the evening the receipt of the day is ready, and a bell rings for a finished helper', async () => {
  const app = await load();
  app.hour = 19;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('agent.spawn', { description: 'Testleri çalıştır', prompt: 'Bak' }, async () => ({ agentId: 'a' }));
  await app.fire('turn.start', { agentId: 'a', text: 'Bak' });
  await app.fire('turn.complete', { agentId: 'a', reason: 'answer', answer: 'Tamam' });
  assert.deepEqual(app.played, ['assets/bell.wav']);
  assert.equal(app.store.day.jobs.length, 1);
  await app.press('receipt');
  assert.ok((await app.draw()).some((n) => n.type === 'Svg' && /Testleri/.test(n.props.source)));
  await app.fire('ui.close', { id: 'core-caffe' });
  assert.equal(app.theme, null);
});

test('in a terminal the café moves in blocks, and opens by itself the next time', async () => {
  const app = await load();
  app.isTerminal = true;
  await app.fire('session.start');
  assert.equal(app.panes.length, 0);
  await app.fire('command.run', { command: 'cafe', args: '' });
  assert.equal(app.panes.length, 1);
  await app.fire('turn.start', { text: 'Testleri düzelt' });
  const raster = (await app.draw('terminal', 80, 45)).find((n) => n.type === 'Raster').props;
  assert.ok(raster.columns === 80 && raster.rows <= 42 && raster.rows >= 36);
  const cells = new Uint32Array(new Uint8Array(Buffer.from(raster.cells, 'base64')).buffer);
  assert.equal(cells.length, raster.columns * raster.rows * 3);
  for (let i = 0; i < cells.length; i += 3) {
    assert.ok(cells[i] >= 0x20 && cells[i] <= 0xffff, 'one printable character');
    assert.ok(cells[i + 1] <= 0x01000000 && cells[i + 2] <= 0x01000000, 'a colour');
  }
  await app.wait(2);
  assert.ok(app.blits.length > 10);
  assert.notEqual(app.blits.at(-1).cells, app.blits[0].cells);
  assert.equal(app.blits[0].columns, raster.columns);

  const next = await load();
  Object.assign(next, { isTerminal: true, store: app.store });
  await next.fire('session.start');
  assert.equal(next.panes.length, 1);
  await next.fire('command.run', { command: 'cafe', args: '' });
  assert.equal(next.panes.length, 0);
  assert.equal(next.store.isInTerminal, false);

  // A narrow terminal keeps what opens by itself out of sight. The first /cafe then shows it.
  const narrow = await load();
  Object.assign(narrow, { isTerminal: true, store: { ...app.store, isInTerminal: true } });
  await narrow.fire('session.start');
  narrow.panes[0].isPlaced = false;
  await narrow.fire('command.run', { command: 'cafe', args: '' });
  assert.deepEqual([narrow.panes.length, narrow.panes[0].isPlaced, narrow.store.isInTerminal], [1, undefined, true]);
});

test('in a terminal every seat has its place, its name and its sign, whoever sits, walks or waits', async () => {
  const { Pixels, sizeOf } = await import('../hooks/pixels.js');
  const text = (cells, columns) => {
    const all = new Uint32Array(Uint8Array.from(Buffer.from(cells, 'base64')).buffer);
    return Array.from({ length: all.length / 3 / columns }, (_, row) => Array.from({ length: columns }, (_, i) => String.fromCodePoint(all[(row * columns + i) * 3])).join('').replaceAll('▀', ' ')).join('\n');
  };
  const NAMES = ['Opus', 'Tests', 'Prices', 'Search', 'Words', 'Check'];
  for (const [columns, rows] of [[64, 22], [64, 21], [44, 17], [100, 36], [190, 60]]) {
    const scene = new Scene();
    const size = sizeOf(columns, rows);
    assert.ok(size.columns <= columns && size.rows <= rows);
    const cafe = new Pixels('night', size);
    let last = '';
    for (let t = 0; t <= 40; t += 0.5) {
      scene.update(NAMES.map((name, i) => (i && t < i ? null : { id: name, pose: i === 2 ? 'waiting' : 'work', kind: 'run' })), t * 1000, true);
      last = text(cafe.draw(scene, scene.at(t * 1000), { names: NAMES }), size.columns);
      assert.equal(last.split('\n').length, size.rows);
    }
    for (const name of NAMES) assert.match(last, new RegExp(name.slice(0, 4)), `${columns} ${name}`);
    assert.match(last, /ihtiyacım|need you/);
    assert.match(last, /core caffè/);
  }
});

test('GPT comes in while Claude runs Codex, stays for the next question and goes home', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe', args: 'panel' });
  await app.draw();
  let end;
  const call = { tool: 'Bash', tool_use_id: 'c', command: 'codex exec --full-auto "Review the login page"', };
  const running = app.fire('tool.run', call, () => new Promise((resolve) => { end = () => resolve({ result: {} }); }));
  await app.wait(12);
  let words = await app.words('desktop');
  assert.match(words, /GPT\nReview the login page\nÇalışıyor/);
  end();
  await running;
  await app.wait(5);
  assert.match(await app.words('desktop'), /GPT\nReview the login page\nKahvesini içiyor/);
  await app.wait(60);
  words = await app.words('desktop');
  assert.doesNotMatch(words, /GPT/);
});

test('a visitor in the background works until the notice that it has ended', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe', args: 'panel' });
  await app.fire('tool.run', { tool: 'Bash', tool_use_id: 'c', command: 'kimi --print -p "Look for typos"', run_in_background: true }, async () => ({ result: { backgroundTaskId: 'b12' } }));
  await app.wait(120);
  assert.match(await app.words('desktop'), /Kimi\nLook for typos\nÇalışıyor/);
  await app.fire('session.receive', { text: '<task-notification><task-id>b12</task-id></task-notification>', origin: { kind: 'task-notification' } });
  await app.wait(60);
  assert.doesNotMatch(await app.words('desktop'), /Kimi/);
});

test('only a call that asks another AI something brings it in', () => {
  const who = (command, tool = 'Bash') => visitorOf({ tool, command })?.who;
  for (const command of ['codex exec "a b"', 'cd app && codex exec - < task.md', 'npx -y @openai/codex exec "a b"', '"C:\\Tools\\codex.cmd" exec "a b"', 'cat x | codex exec -', 'OPENAI=1 codex review', 'node "/p/codex-companion.mjs" task "fix it now"', 'cmd /c codex exec "a b"']) assert.equal(who(command), 'gpt', command);
  assert.equal(who('& codex exec "a b"', 'PowerShell'), 'gpt');
  assert.equal(who('kimi --print -p "a b"'), 'kimi');
  assert.equal(who('kimi -p "a b" --output-format stream-json'), 'kimi');
  for (const command of ['gemini -p "a b"', 'gemini -m pro --prompt "a b"', 'cat notes.md | gemini', 'npx @google/gemini-cli -p "a b"', "@'\nlook at this\n'@ | gemini.cmd -p \"a b\""]) assert.equal(who(command), 'gemini', command);
  for (const command of ['dsh headless "a b"', 'npx @deepseek-ai/dsh --profile headless "a b"', 'echo "a b" | dsh --profile headless', 'deepseek exec "a b"', 'ollama run deepseek-r1:8b "a b"']) assert.equal(who(command), 'deepseek', command);
  for (const command of ['copilot -p "a b" --allow-all-tools', 'copilot --model gpt-5.2 --prompt="a b"', 'npx -y @github/copilot -s -p "a b"', 'gh copilot -p "a b"']) assert.equal(who(command), 'copilot', command);
  for (const command of ['cursor-agent -p "a b"', 'cat x | cursor-agent --print --output-format text "a b"', 'agent -p --force "a b"']) assert.equal(who(command), 'cursor', command);
  for (const command of ['grok -p "a b"', 'grok --no-auto-update -p "a b" --output-format json', "grok --single 'a -h b'"]) assert.equal(who(command), 'grok', command);
  for (const command of ['copilot', 'copilot login', 'copilot -p --help', 'gh pr list', 'cursor .', 'cursor-agent update --channel grok', 'agent -p 8080', 'ssh-agent -p "a b"', 'grok login', 'grok mcp list', 'grep -p "copilot -p" x', 'git log --grep "grok -p"']) assert.equal(who(command), undefined, command);
  for (const [tool, name] of [['mcp__copilot__ask', 'copilot'], ['mcp__cursor-agent__run', 'cursor'], ['mcp__grok__chat', 'grok']]) assert.deepEqual(visitorOf({ tool, prompt: 'Hi' }), { who: name, task: 'Hi' });
  for (const command of ['gemini mcp list', 'gemini --version', 'gemini', 'dsh web', 'dsh plugin add x', 'dsh headless --help', 'ollama run llama4 "a b"', 'ollama pull deepseek-r1', "cat > notes.md <<'EOF'\ngemini -p hello\nEOF", "Set-Content a.md @'\ncodex exec hello\n'@"]) assert.equal(who(command), undefined, command);
  assert.equal(visitorOf({ tool: 'mcp__deepseek__chat', message: 'Hi' }).who, 'deepseek');
  assert.equal(visitorOf({ tool: 'mcp__gemini-cli__ask-gemini', prompt: 'Hi' }).who, 'gemini');
  assert.equal(visitorOf({ tool: 'mcp__router__chat', model: 'google/gemini-3-pro', prompt: 'Hi' }).who, 'gemini');
  assert.equal(visitorOf({ tool: 'mcp__router__chat', model: 'mistral', prompt: 'Hi' }), null);
  for (const command of ['codex --version', 'which codex', 'where.exe codex', 'codex login', 'ls ~/.codex', 'grep codex notes.md', 'echo "use codex exec"', 'kimi --help', 'npm i -g @openai/codex', 'codex']) assert.equal(who(command), undefined, command);
  assert.deepEqual(visitorOf({ tool: 'mcp__codex__codex', prompt: 'Look at this' }), { who: 'gpt', task: 'Look at this' });
  assert.equal(visitorOf({ tool: 'Read', file_path: 'codex' }), null);
});

test('the café follows the language in which the user writes', async () => {
  try {
    const app = await load();
    app.store = {};
    speak('en');
    await app.fire('command.run', { command: 'cafe', args: 'panel' });
    assert.match(await app.words('desktop'), /The café is quiet/);
    const say = (text) => app.fire('turn.start', { turnId: 't', text });
    await say('bu sayfayi duzelt lutfen');
    assert.equal(app.store.language, 'tr');
    assert.match(await app.words('desktop'), /ana sohbet/);
    // One text in another language can be something that was pasted.
    await say('Bitte mach die Seite schöner, sie ist nicht gut');
    assert.match(await app.words('desktop'), /ana sohbet/);
    await say('Und jetzt mach das auch für die andere Seite');
    assert.match(await app.words('desktop'), /Hauptchat/);
    await app.fire('command.run', { command: 'cafe', args: 'Français' });
    await say('bu sayfayi duzelt lutfen');
    await say('bu sayfayi duzelt lutfen');
    assert.match(await app.words('desktop'), /chat principal/);
  } finally {
    speak('tr');
  }
});

test('every language is recognised and has every text of the café', async () => {
  const wanted = {
    tr: 'bu sayfayi duzelt lutfen', en: 'Please fix the page and make this better', de: 'Kannst du bitte die Seite ändern', fr: 'Peux-tu corriger la page pour moi', es: '¿Puedes arreglar esta página por favor?',
    pt: 'Você pode corrigir esta página para mim, por favor? Não está boa', it: 'Puoi correggere questa pagina per favore, non è bella', nl: 'Kun je deze pagina voor mij maken, het is niet goed', pl: 'Czy możesz poprawić tę stronę? Proszę, to jest ważne',
    cs: 'Můžeš prosím opravit tuto stránku? Děkuji, řekni proč', sk: 'Môžeš prosím opraviť túto stránku? Ďakujem, ako sa to robí pre mňa', hu: 'Kérlek javítsd ki ezt az oldalt, köszönöm, hogy segítesz', ro: 'Te rog repară această pagină pentru că nu este bună', el: 'Μπορείς να φτιάξεις τη σελίδα;',
    bg: 'Моля, искам да оправиш това, защото не е добре, ъгълът', ru: 'Пожалуйста, сделай это для меня, мы ждём', uk: 'Будь ласка, зроби це для мене, її треба', hr: 'Molim te, možeš li ovo popraviti, zašto ne radi, hvala', sr: 'Молим те, можеш ли ово да поправиш, хвала, њему',
    sv: 'Kan du göra det för mig och varför är det inte klart', nb: 'Kan du gjøre noe med det, takk, hei, jeg vil gjerne lage noe', fi: 'Voitko korjata tämän, kiitos, mutta miksi se ei toimi', ar: 'هل يمكن أن تصلح هذه الصفحة من فضلك', fa: 'لطفا این صفحه را برای من درست کن', he: 'אפשר לתקן את העמוד בבקשה', ur: 'کیا آپ اس صفحے کو ٹھیک کر سکتے ہیں',
    hi: 'कृपया इस पेज को ठीक करें', bn: 'দয়া করে এই পেজটি ঠিক করুন', id: 'Tolong perbaiki halaman ini untuk saya, kenapa tidak bisa', ms: 'Boleh awak betulkan ini untuk saya, macam mana nak buat', vi: 'Bạn có thể sửa trang này cho tôi được không', th: 'ช่วยแก้หน้านี้ให้หน่อย', zh: '请帮我把这个页面改一下', 'zh-TW': '請幫我把這個頁面改一下', ja: 'このページを直してください', ko: '이 페이지를 고쳐 주세요',
  };
  const known = JSON.parse(await files.read(`${root}/languages/en.json`)).texts;
  const used = new Set();
  for (const { name } of await files.list(`${root}/hooks`)) for (const [, text] of (await files.read(`${root}/hooks/${name}`)).matchAll(/\bt\('([^']+)'/g)) used.add(text);
  for (const text of used) assert.ok(text in known, `languages/en.json misses: ${text}`);
  try {
    for (const { name } of await files.list(`${root}/languages`)) {
      const code = name.slice(0, -5);
      const { texts } = JSON.parse(await files.read(`${root}/languages/${name}`));
      assert.deepEqual(Object.keys(texts), Object.keys(known), code);
      for (const [text, words] of Object.entries(texts)) assert.equal(words.includes('{n}'), text.includes('{n}'), `${code}: ${text}`);
      speak('en');
      if (code !== 'da') assert.equal(languageOf(wanted[code]), code, wanted[code]);
      // Signs, labels and the receipt can be drawn in it.
      speak(code);
      const { wordsOf, receipt } = await import('../hooks/receipt.js');
      const day = { date: '2026-12-22', jobs: [{ time: 0, name: 'Check tests' }], isSeen: false };
      assert.ok(!wordsOf(day).date.includes('undefined'));
      assert.equal(/direction="rtl"/.test(receipt(day).source), ['ar', 'fa', 'he', 'ur'].includes(code), code);
    }
    speak('ar');
    assert.equal(direction(t('I need you!')), ' direction="rtl"');
    assert.deepEqual(['pt-BR', 'zh-Hant-HK', 'zh-CN', 'no', 'xx'].map(codeOf), ['pt', 'zh-TW', 'zh', 'nb', null]);
    assert.equal(languageOf('ok'), null);
    assert.equal(languageOf('```\nder die das und\n```'), null);
  } finally {
    speak('tr');
  }
});

test('without beans the café takes a break, and a truck brings new ones when the limit renews', async () => {
  const app = await load();
  app.hasBackdrops = true;
  const window = { columns: 107, rows: 35 };
  const above = () => app.above({ bodyColumns: 120 });
  const now = new Date(2026, 11, 22, 12).getTime();
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.wait(50);
  const has = async (key) => (await app.settle(window), await app.layers(window)).some((layer) => layer.key.startsWith(key));
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  app.limits = [{ kind: 'five_hour', percentUsed: 100, resetsAt: new Date(now + 3600e3).toISOString() }];
  await app.fire('classic.StopFailure', { error: 'rate_limit' });
  assert.match((await above()).words, /The limit is reached, the job is half done/);
  assert.ok(await has('closed'));
  assert.equal((await app.behind(window))[0].props.values.dim >> 8, 1, 'the light is low');
  // The barista has no room beside the conversation, so the recipes lie above the prompt.
  await (await above()).press('recipes');
  assert.match((await above()).words, /Coffee recipes[^]*Close[^]*1\. /);
  await (await above()).press('recipe-close');
  assert.doesNotMatch((await above()).words, /1\. /);
  // In a wider window they are in the café itself.
  await app.behind({ columns: 107, rows: 50 });
  await (await above()).press('recipes');
  assert.doesNotMatch((await above()).words, /1\. /);
  await app.settle({ columns: 107, rows: 50 });
  assert.ok(layers.some(({ key }) => key === 'recipe'));
  app.limits = [];
  await app.wait(3606 - app.seconds);
  assert.ok(await has('truck'));
  assert.ok(!(await has('closed')));
  await app.wait(30);
  assert.ok(!(await has('truck')));
  const row = await above();
  assert.match(row.words, /The limit has renewed/);
  assert.doesNotMatch(row.words, /1\. /, 'the recipes were for the time without beans');
  assert.equal(app.prompts.length, 0, 'nothing goes on by itself');
  await row.press('continue');
  assert.equal(app.prompts.length, 1);
});

test('one click leads to the quiet table and one back, and there the café keeps still', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.wait(15);
  const dim = async () => Math.floor((await app.behind())[0].props.values.dim / 256);
  app.isWorking = true;
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  assert.equal(await dim(), 0);
  const kept = JSON.stringify(app.store);
  await (await app.above()).press('quiet');
  assert.equal(await dim(), 2);
  assert.equal(app.theme.sound, undefined, 'the app has no sounds of the café');
  app.played = [];
  // Somebody who needs the user has a light on the table and no sound, and the barista says nothing.
  app.fire('tool.call', { tool: 'Bash', tool_use_id: 'b' }, () => new Promise(() => {}));
  await app.fire('classic.PermissionRequest', { tool_name: 'Bash' });
  await app.wait(1);
  assert.equal((await app.above()).words, '', 'the question of the app speaks for itself');
  const [{ props: { values } }, { props: { source } }] = await app.behind();
  assert.equal(values.dim >> 8, 3, 'the lamp calls');
  assert.doesNotMatch(source, /<animate/);
  assert.deepEqual(app.played, []);
  assert.equal(JSON.stringify(app.store), kept, 'the next session begins in the café');
  await app.fire('turn.complete', { turnId: 't', reason: 'answer', answer: 'ok' });
  app.isWorking = false;
  let row = await app.above();
  assert.match(row.words, /Back to the café/);
  assert.equal(await dim(), 2);
  // So it is for a helper, also where nobody sees them, and the way back stays there.
  await app.spawn('a', 'Check tests');
  app.fire('tool.call', { agentId: 'a', tool: 'Bash', tool_use_id: 'c' }, () => new Promise(() => {}));
  await app.wait(0.1);
  await app.fire('classic.PermissionRequest', { agent_id: 'a', tool_name: 'Bash', tool_input: { command: 'ls' } });
  await app.wait(1);
  assert.equal((await app.behind({ columns: 80, rows: 45 }))[0].props.values.dim >> 8, 3);
  row = await app.above();
  assert.match(row.words, /Asks for your permission[^]*Back to the café/);
  await app.fire('turn.complete', { agentId: 'a', turnId: 'x', reason: 'answer', answer: 'ok' });
  assert.deepEqual(app.played, []);
  await row.press('quiet');
  assert.equal(await dim(), 0);
  // The same with a word.
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  assert.equal(await dim(), 2);
  await app.fire('command.run', { command: 'cafe' });
  assert.equal(await dim(), 0, 'the café itself is never quiet');
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  await app.fire('command.run', { command: 'cafe', args: 'off' });
  await app.fire('command.run', { command: 'cafe' });
  assert.equal(await dim(), 0, 'and neither is one that opens again');
});

test('the café in the panel is silent at the quiet table as well', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe', args: 'panel' });
  await app.spawn('a', 'Check tests');
  const { sound } = app.theme;
  assert.ok(sound.ambience);
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  assert.ok(!app.theme.sound.ambience && Object.values(app.theme.sound.cues).every(({ layers }) => layers.every(({ gain }) => gain === 0)));
  app.played = [];
  await app.fire('turn.complete', { agentId: 'a', turnId: 'x', reason: 'answer', answer: 'ok' });
  assert.deepEqual(app.played, []);
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  assert.deepEqual(app.theme.sound, sound);
});

test('in a terminal only the lamp next to Claude burns at the quiet table', async () => {
  const app = await load();
  app.isTerminal = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.spawn('a', 'Check tests');
  const cells = async () => {
    const { props } = (await app.draw('terminal', 100, 40)).find(({ type }) => type === 'Raster');
    const all = new Uint32Array(Uint8Array.from(Buffer.from(props.cells, 'base64')).buffer);
    const light = (from, to) => {
      let [sum, count] = [0, 0];
      for (let i = 0; i < all.length / 3; i++) {
        const [x, colour] = [(i % props.columns) / props.columns, all[i * 3 + 2]];
        if (x >= from && x < to && i / props.columns > props.rows * 0.6 && colour < 1 << 24) { sum += ((colour >> 16) & 255) + ((colour >> 8) & 255) + (colour & 255); count++; }
      }
      return sum / count;
    };
    // Claude sits in front on the left.
    return [light(0.5, 1), light(0, 0.2)];
  };
  const [room, table] = await cells();
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
  const [dark, lit] = await cells();
  assert.ok(dark < room * 0.55 && lit > table * 0.6, `${[room, dark, table, lit]}`);
  await app.fire('command.run', { command: 'cafe', args: 'quiet' });
});

test('at the quiet table nothing in the panel moves, and guests still come, work and go', async () => {
  const { sitQuietly } = await import('../hooks/design.js');
  try {
    const app = await load();
    await app.fire('command.run', { command: 'cafe' });
    await app.fire('command.run', { command: 'cafe', args: 'quiet' });
    const guests = async () => new Set((await app.draw()).map((n) => n.props?.children?.length && /^guest-(\d)/.exec(n.props.key)?.[1]).filter(Boolean)).size;
    const drawn = async () => (await app.draw()).filter((n) => n.type === 'Svg').map((n) => n.props.source).join('');
    await app.fire('turn.start', { turnId: 't', text: 'go' });
    await app.spawn('one', 'Check tests');
    app.fire('tool.call', { tool: 'Bash', tool_use_id: 'b' }, () => new Promise(() => {}));
    await app.fire('classic.PermissionRequest', { tool_name: 'Bash' });
    assert.equal(await guests(), 2);
    assert.deepEqual((await drawn()).match(/<animate[^>]*>|<set[^>]*>|scale\(0\)|NaN|undefined/g), null);
    await app.fire('turn.complete', { agentId: 'one', turnId: 'x', reason: 'answer', answer: 'ok' });
    assert.equal(await guests(), 2);
    await app.wait(20);
    assert.equal(await guests(), 1);
  } finally {
    sitQuietly(false);
  }
});

test('the sign of someone who waits has words in the panel, in the language of the user, and none in the one drawing', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  app.fire('tool.call', { tool: 'Bash', tool_use_id: 'b' }, () => new Promise(() => {}));
  await app.fire('classic.PermissionRequest', { tool_name: 'Bash' });
  await app.wait(10);
  const [life, drawing] = await app.behind();
  assert.equal(life.props.values.front % 10, 8, 'it is painted over the drawing');
  assert.doesNotMatch(drawing.props.source, /I need you!/);

  const other = await load();
  await other.fire('command.run', { command: 'cafe' });
  await other.fire('turn.start', { turnId: 't', text: 'go' });
  other.fire('tool.call', { tool: 'Bash', tool_use_id: 'b' }, () => new Promise(() => {}));
  await other.fire('classic.PermissionRequest', { tool_name: 'Bash' });
  const sign = async (language) => (await other.fire('command.run', { command: 'cafe', args: language }), await other.draw()).filter((n) => n.type === 'Svg').map((n) => n.props.source).join('');
  assert.match(await sign('en'), /I need you!/);
  assert.doesNotMatch(await sign('tr'), /I need you!/);
  assert.match(await sign('ja'), /あなたの出番です/);
  await other.fire('command.run', { command: 'cafe', args: 'en' });
});

test('a long sign at the edge goes aside, and its tip stays over the head', async () => {
  const { signAside, signHalf } = await import('../hooks/scenery.js');
  const { WIDTH } = await import('../hooks/plan.js');
  assert.equal(signAside(WIDTH / 2), 0);
  for (const x of [40, WIDTH - 40]) {
    assert.ok(x + signAside(x) - signHalf() >= 0 && x + signAside(x) + signHalf() <= WIDTH);
    assert.ok(Math.abs(signAside(x)) < signHalf() - 6);
  }
});

test('everybody in a wide window has a sign, also between the messages, and the row above the prompt says who waits', async () => {
  const app = await load();
  app.hasBackdrops = true;
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe', args: 'en' });
  await app.fire('turn.start', { turnId: 't', text: 'go' });
  for (let i = 1; i <= 5; i++) { await app.spawn(`h${i}`, `No. ${i} <b>`); await app.wait(8); }
  await app.wait(60);
  const signs = async (viewport) => { const { front, back } = (await app.behind(viewport))[0].props.values; return [front, back].flatMap((three) => [three % 10, Math.floor(three / 10) % 10, Math.floor(three / 100)]); };
  assert.ok((await signs()).every((sign) => sign > 1), `${await signs()}`);
  const window = { columns: 107, rows: 35 }; // as wide as the one of a small laptop
  await app.settle(window);
  assert.ok((await signs(window)).every((sign) => sign > 1));
  // A narrow window has nothing beside the messages but its right end.
  const narrow = { columns: 80, rows: 45 };
  await app.settle(narrow);
  assert.deepEqual((await signs(narrow)).map((sign) => sign > 1), [true, false, true, false, false, false]);
  app.fire('tool.call', { agentId: 'h4', tool: 'Bash', tool_use_id: 'b' }, () => new Promise(() => {}));
  await app.wait(0.1);
  await app.fire('classic.PermissionRequest', { agent_id: 'h4', tool_name: 'Bash', tool_input: { command: 'ls' } });
  await app.wait(1);
  assert.match((await app.above({ isWorking: true })).words, /No\. 4 <b>[^]*Asks for your permission: ls/);
});

test('the barista says hello once, to someone who has the café for the first time', async () => {
  const app = await load();
  app.hasBackdrops = true;
  const says = async () => (await app.layers()).some(({ key }) => key === 'welcome');
  await app.fire('command.run', { command: 'cafe' });
  assert.ok(await says());
  await app.wait(45);
  assert.ok(!(await says()));
  await app.fire('command.run', { command: 'cafe' });
  await app.fire('command.run', { command: 'cafe' });
  assert.ok(!(await says()));
});

test('the user makes the café their own, and it is still so in the next session', async () => {
  const { choose, COLOURS, FURS, OUTFITS, PETS, THEMES } = await import('../hooks/design.js');
  try {
    const app = await load();
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe' });
    const drawn = async () => (await app.behind()).filter((n) => n.type === 'Svg').map((n) => n.props.source).join('');
    const before = await drawn();
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    await app.choose('colours-ocean');
    assert.equal(app.theme.style.UserMessage.backgroundColor, COLOURS.ocean.bubble);
    await app.choose('outfit-winter');
    await app.settle();
    const withCat = await drawn();
    await app.choose('pet-dog');
    await app.settle();
    assert.notEqual(await drawn(), withCat);
    assert.equal(app.store.design.fur, PETS.dog.fur);
    await app.choose('fur-black');
    await app.settle();
    const after = await drawn();
    assert.ok(!before.includes(FURS.black.fur[1]) && after.includes(FURS.black.fur[1]));
    assert.notEqual(before.length, 0);
    assert.notEqual(before, after);
    assert.deepEqual(app.store.design, { colours: 'ocean', wear: 'cap', hair: 'chestnut', shirt: 'cream', skin: 'peach', outfit: 'winter', pet: 'dog', fur: 'black', mode: 'auto', cinema: 'on', view: 'whole', special: 'on' });

    const kept = app.store;
    choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger', cinema: 'on', view: 'whole', special: 'on' });
    const next = await load();
    next.store = kept;
    next.hasBackdrops = true;
    await next.fire('session.start');
    assert.equal(next.theme.style.UserMessage.backgroundColor, COLOURS.ocean.bubble);
    for (const colours of Object.keys(COLOURS)) {
      choose({ colours });
      const again = await load();
      for (const svg of (await again.behind()).filter((n) => n.type === 'Svg')) assert.ok(size(svg.props.source) <= 131072);
    }
    assert.deepEqual(choose({ colours: 'constructor', outfit: 'none', fur: null }).outfit, 'winter');
    assert.ok(Object.keys(OUTFITS).length > 3);

    // In a terminal too every choice shows, by day and by night, and in no more pairs of colours than it can paint.
    const { Pixels, sizeOf } = await import('../hooks/pixels.js');
    const pictures = new Set();
    let count = 0;
    for (const choice of [...Object.keys(PETS).map((pet) => ({ pet })), ...Object.keys({ ...COLOURS, ...THEMES }).map((colours) => ({ colours })), ...Object.keys(OUTFITS).slice(1).map((outfit) => ({ outfit })), { wear: 'bow' }, { hair: 'pink' }]) {
      choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger', wear: 'cap', hair: 'chestnut' });
      choose(choice);
      const scene = new Scene();
      scene.update([{ id: 'main', pose: 'work', kind: 'write' }], 0, true);
      for (const light of ['day', 'dusk', 'night']) {
        const cells = new Pixels(light, sizeOf(64, 22)).draw(scene, 1, { special: 'tree', isRaining: true });
        const all = new Uint32Array(Uint8Array.from(Buffer.from(cells, 'base64')).buffer);
        assert.ok(new Set(Array.from({ length: all.length / 3 }, (_, i) => `${all[i * 3 + 1]} ${all[i * 3 + 2]}`)).size < 1024);
        pictures.add(cells);
        count++;
      }
    }
    // The cat and terracotta are the same café.
    assert.equal(pictures.size, count - 3);
  } finally {
    choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger', cinema: 'on', view: 'whole', special: 'on' });
  }
});

test('the page of the choices has a board in the app, and names nothing twice', async () => {
  const app = await load();
  await app.fire('command.run', { command: 'cafe', args: 'design' });
  await app.choose('themes-space');
  const filled = async () => (await app.draw()).filter((n) => /^card-(whole|themes)-/.test(n.props?.key) && n.props.backgroundColor === '#b9583a').map((n) => n.props.key);
  assert.deepEqual(await filled(), ['card-themes-space']);
  // A theme is not one of the whole cafés.
  await app.press('page-whole');
  assert.deepEqual(await filled(), []);
  const said = async (surface, word) => (await app.words(surface)).split('\n').filter((line) => line.replace('✓ ', '') === word).length;
  for (const surface of ['desktop', 'terminal']) assert.equal(await said(surface, t('Ready-made cafés')), 1, surface);
  assert.ok(await app.find('board'));
  assert.ok(!(await app.draw('terminal')).some((n) => n.props?.key === 'board'));
  await app.choose('whole-sunny');
});

test('who scrolls in the panel stays where they are', async () => {
  const { choose } = await import('../hooks/design.js');
  /** Is the panel drawn again when the café or its rows change? */
  const isLive = async (app) => {
    app.reads = [];
    await app.draw();
    assert.ok(app.reads.includes('pane'));
    return app.reads.includes('scene') || app.reads.includes('rows');
  };
  const isRedrawn = (app) => app.redrawn.some((key) => ['pane', 'all'].includes(key));
  try {
    // Where the café is behind the conversation, only the choices are in the panel.
    const app = await load();
    app.hasBackdrops = true;
    await app.fire('command.run', { command: 'cafe' });
    await app.behind({ columns: 60, rows: 40 });
    await app.fire('command.run', { command: 'cafe', args: 'design' });
    assert.equal(await isLive(app), false);
    const all = await app.draw();
    assert.ok(!all.some((n) => n.type === 'Input' && n.props.autoFocus) && !all.some((n) => ['cafe', 'below'].includes(n.props?.key)));
    app.redrawn = [];
    await app.fire('turn.start', { turnId: 't', text: 'Merhaba' });
    await app.fire('tool.call', { tool: 'Bash', input: { command: 'ls' }, toolUseId: 'x' });
    await app.spawn('a', 'Testler');
    await app.wait(20);
    assert.ok(!isRedrawn(app));
    // A choice is drawn. The user scrolls on, and neither the café nor another drawing takes them back to what they pressed.
    const keysOf = async () => (await app.draw()).map((n) => n.props?.key).filter(Boolean);
    for (const key of ['whole-cabin', 'themes-newyear', 'colours-matcha', 'mode-dark', 'outfit-winter', 'wear-bow', 'hair-blond', 'pet-dog', 'fur-black', 'cinema-off', 'record-rain', 'record-off']) {
      await app.choose(key);
      const keys = await keysOf();
      await app.wait(0.2);
      app.redrawn = [];
      await app.wait(5);
      assert.ok(!isRedrawn(app), key);
      await app.press(key);
      assert.ok(isRedrawn(app));
      assert.deepEqual(await keysOf(), keys, key);
      // The page is short enough for the panel, so nobody has to scroll at all.
      assert.ok(keys.filter((one) => one.startsWith('yours-') && !['yours-pages', 'yours-close'].includes(one)).length <= 3, key);
    }
    assert.equal(app.scrolled, undefined);
    await app.press('page-people');
    assert.ok(await app.find('outfit-winter'));
    await app.press('page-days');
    await app.write('99.99', 'birthday');
    assert.ok((await app.words('desktop')).includes(t('Write the day and the month, such as 14.03')));
    // The panel was there only for this.
    await app.press('latest');
    assert.equal(app.panes.length, 0);

    // In the panel the café stands still over the choices, until there is another choice.
    const other = await load();
    await other.fire('command.run', { command: 'cafe', args: 'panel' });
    assert.equal(await isLive(other), true);
    await other.press('design');
    assert.equal(await isLive(other), false);
    const before = await other.svgs();
    other.seconds += 30;
    assert.deepEqual(await other.svgs(), before);
    await other.choose('pet-dog');
    assert.notDeepEqual(await other.svgs(), before);
    await other.press('latest');
    assert.equal(other.panes.length, 1);
    assert.equal(await isLive(other), true);

    // The same for a long answer, but what Claude writes then does come.
    const long = 'Bir cümle daha. '.repeat(200);
    await other.write('Anlat');
    await other.fire('turn.start', { turnId: 't', text: 'Anlat' });
    await other.fire('turn.complete', { turnId: 't', reason: 'answer', answer: long });
    const more = (await other.draw()).find((n) => n.props?.key?.startsWith('more-'));
    await more.props.onPress();
    assert.equal(await isLive(other), false);
    assert.ok(!(await other.draw()).some((n) => n.props?.autoFocus));
    other.scrolled = [];
    await other.wait(0.2);
    assert.equal(other.scrolled.at(-1).block, 'start');
    other.redrawn = [];
    await other.fire('turn.start', { turnId: 'u', text: 'Devam' });
    assert.ok(isRedrawn(other));
  } finally {
    choose({ colours: 'terracotta', outfit: 'classic', pet: 'cat', fur: 'ginger', cinema: 'on', view: 'whole', special: 'on' });
  }
});

test('the panels of the app take the colour of each garden, and what the café adds has round corners', async () => {
  const { theme } = await import('../hooks/behind.js');
  const { choose, COLOURS, THEMES } = await import('../hooks/design.js');
  const { said, strip } = await import('../hooks/rows.js');
  const bright = (hex) => [0.2126, 0.7152, 0.0722].reduce((sum, share, i) => {
    const value = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return sum + share * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  }, 0);
  try {
    for (const colours of Object.keys({ ...COLOURS, ...THEMES })) {
      for (const mode of ['auto', 'dark', 'light']) {
        choose({ colours, mode });
        const { tint } = theme().backdrop.glass;
        // The app leaves out a colour that does not suit its mode.
        assert.ok(/^#[0-9a-f]{6}$/.test(tint) && (mode === 'light' ? bright(tint) >= 0.179 : bright(tint) <= 0.179), `${colours} ${mode}: ${tint}`);
      }
    }
  } finally {
    choose({ colours: 'terracotta', mode: 'auto' });
  }

  const ui = Object.fromEntries(['Box', 'Text', 'Svg', 'Button'].map((type) => [type, (props) => ({ type, props })]));
  const boxes = (node) => (!node?.props ? [] : [...(node.type === 'Box' ? [node.props] : []), ...[node.props.children ?? []].flat().flatMap(boxes)]);
  const reply = said(ui, 'words', { face: '<svg/>', name: 'Opus' });
  assert.equal(reply.props.children.length, 2);
  assert.deepEqual(said(ui, 'words', false).props.children, ['words']);
  const team = { members: [], working: [], shown: { some: [], others: 0 } };
  const row = strip(ui, { waiting: [{}] }, { outcome: 'good', tokens: '36' }, {}, { width: 100, isText: false, team, time: 0 });
  const filled = [...boxes(reply), ...boxes(row)].filter(({ backgroundColor }) => backgroundColor);
  // Only what one can press has paper. The words lie on the café itself.
  assert.equal(filled.length, 2);
  for (const { borderStyle, borderColor, backgroundColor, paddingY } of filled) assert.ok(borderStyle === 'round' && borderColor === backgroundColor && (paddingY === 0 || paddingY === 'xs'));
});

test('no box around a row of the app has what the app refuses there', async () => {
  const { ground, said } = await import('../hooks/rows.js');
  const ui = Object.fromEntries(['Box', 'Text', 'Svg'].map((type) => [type, (props) => ({ type, props })]));
  const row = { type: 'engine', ref: 'x' };
  const over = (node, boxes = []) => (node === row ? [boxes] : [node.props?.children ?? []].flat().flatMap((child) => over(child, [...boxes, node.props])));
  for (const tree of [ground(ui, row), said(ui, row, { face: '<svg/>', name: 'Opus' }), said(ui, row, false)]) {
    const found = over(tree);
    assert.equal(found.length, 1);
    for (const props of found[0]) for (const refused of ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'flexBasis', 'overflow', 'position', 'display']) assert.ok(!(refused in props), refused);
  }
});
