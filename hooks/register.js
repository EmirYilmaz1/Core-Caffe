import { answerOf, TALKS } from './answer.js';
import { choose, colours, design, hostKey, isCalm, isQuiet, lights, repaint, sitQuietly, thingsOf } from './design.js';
import { atHome, languageOf, learnAll, named, speak, spoken, t } from './language.js';
import { behind, cardOf, isFree, isWideWindow, placeOf, pointOf, SCENE, steady, theme } from './behind.js';
import { Bill, short } from './bill.js';
import { Cafe } from './cafe.js';
import { chat, fieldKey } from './chat.js';
import { Cinema, isClose } from './cinema.js';
import { birthdayOf, CLOSING, OPENING, specialOn } from './extras.js';
import { isRecord, Music, play } from './music.js';
import { Napkins } from './napkins.js';
import { ground, helperRow, isNameless, said, napkin, PATIENCE, recipeSlip, slip, slips, strip, took, visit, waitingLine, waitingWords, wayBack } from './rows.js';
import { targetOf, Team, timeOn, untilChange } from './team.js';
import { lookOf } from './people.js';
import { coffees, recipeFor } from './recipes.js';
import { Beans, timeOf } from './beans.js';
import { BELL, DELIVERY } from './truck.js';
import { card, picture, summary, whoIsAt } from './picture.js';
import { Pixels, sizeOf } from './pixels.js';
import { HEIGHT, WIDTH } from './plan.js';
import { finished, isEvening, today } from './receipt.js';
import { Scene } from './scene.js';
import { portrait } from './scenery.js';
import { SILENCE, soundOf } from './sounds.js';
import { apart, isNotice, MAIN, Talk } from './talk.js';
import { isRainy } from './things.js';
import { FIRST_PAGE, yours } from './yours.js';
import { visitorOf, VISITORS } from './visitors.js';
import { Whole } from './whole.js';
import { PAGE, page } from './share.js';
import { FRESH, hasShower, known, placesNamed, untilShower, weatherAt } from './weather.js';
import { capture, dictate, isHere, paste, pick } from './windows.js';

const PANE = 'core-caffe';
/** Tools that are themselves a question to the user. */
const ASKS_USER = new Set(['AskUserQuestion', 'ExitPlanMode']);
const LIGHT_CHECK_MS = 5 * 60 * 1000;
/** A subagent that has finished celebrates, packs up and walks out. Then its seat is free. */
const FAREWELL_MS = 14 * 1000;
/** Another AI that Claude has called stays this long for the next question. */
const LINGER_MS = 25 * 1000;
const WELCOME_MS = 40 * 1000;
/** So long the app may take to connect a window that draws what is behind the conversation. */
const CONNECTS_MS = 4 * 1000;

const cafe = new Cafe();
const talk = new Talk();
const scene = new Scene();
let modelName = 'Claude';
/** The name that the user has given Claude, or ''. */
let ownName = '';
const nameNow = () => ownName || modelName;
/**
 * 'answer' shows a long answer whole, 'all' every message, 'receipt' the jobs of the
 * day and 'design' what the user can choose. Then the panel is as long as it takes.
 */
let browsing = '';
/** Was the panel opened only to choose the design? Then it goes when the user is done. */
let isOnlyDesign = false;
/** The café over what the user scrolls through, as `{ key, top }`. It stays as it is until the design changes. */
let still = null;
/** The page that is open where the user chooses the design. */
let chosenPage = FIRST_PAGE;
/** What is wrong with the birthday that the user has written. */
let wrongDay = '';
/** The user has made the chat larger than the café. */
let isChatLarge = false;
/** When the panel has to be drawn again because someone arrives or leaves. */
let nextMove = null;
/** When the one drawing behind the conversation shows what it has let wait. */
let nextDrawing = null;
/** The drawings of the room, from back to front, as they are in the files and in the colours of the user. */
let walls = null;
let room = null;
/** What the chosen theme has of its own, behind the walls and on the table. */
let things = null;
/** The café as one drawing, for the place behind the conversation, and what it is made of: `{ theme, room, things }`. */
const whole = new Whole();
let small = null;
/** Is the café behind the conversation? Then the next sessions begin with it too. */
let isBehind = false;
/**
 * The app has the café and draws it once a window is there that can. Until then `isWaiting` it is in the panel, which
 * was opened for that if it `isStandIn`. The window has shown it if it `isSeen`.
 */
let isWaiting = false, isStandIn = false, isSeen = false;
let connecting = null;
/** Is the window wide enough for a conversation to leave the ends of the café free? */
let isWide = false;
/** Does the user have the café for the first time? Then the barista says hello. */
let isNew = false;
/** The jobs that were finished today. @type {import('./receipt.js').Day | null} */
let day = null;
/** Does the main conversation work on something the user asked for? */
let hasQuestion = false;
/** Does the session have the sounds of the café, and which: those of the day or of the night? */
let hasSound = false;
let heardLight = '';
/** The window behind which the café was drawn last. */
let viewport;
/** The café as blocks of colour, in a terminal: `{ pixels, light, isRunning }`. */
let blocks = null;
/** How the lights are and from where one sees the café, while nobody types. */
const cinema = new Cinema();
let nextShot = null;
/** Has the user typed something that is not sent yet? And when did they do anything the last time, in milliseconds? */
let hasDraft = false;
let lastInput = 0;
const music = new Music();
/** The record that the player begins with, and how often it has told where the sound is turned on. */
let disc = 'window';
const MUSIC_ENDS = 60 * 60 * 1000;
/** The day and month of the user's birthday, or null. */
let birthday = null;
/** What stands in the café on special days, by name, and the record player, as drawings. */
const stands = {};
/** The place whose weather the café has, the last answer, and what the user is looking for: `{ words, found, problem }`. */
let place = null;
let lastWeather = null;
let search = {};
/** The weather that was drawn last, for the sounds. */
let weather = null;
let nextWeather = null;
/** What the barista says at the moment, the recipe they hold up, and the café opening or closing: each with a `timer`. */
let says = null;
/** Until when a note tells what Claude does, see hooks/answer.js. */
let answersAt = 0;
let recipe = null;
let moment = null;
const bill = new Bill();
const napkins = new Napkins();
/** How the last job of the user ended: 'good', 'cut', or null while there was none or it goes on. */
let outcome = null;
/** The step of Claude as `{ id, tool, target }`, since when the turn goes on, and since when there is no step that has a name, in milliseconds. */
let ownStep = null;
/** All that go on at the same time, by id. The newest is the one that shows. */
const ownSteps = new Map();
let turnSince = null;
let quiet = null;
/** How long a step stays in the line after its end, so that short ones can be read. */
const STEP_STAYS_MS = 1200;
/** The helpers that work at the same time, when their times change, and whether the others show in the conversation of one. */
const team = new Team();
let nextTick = null;
let showsOthers = false;
/** Whose conversation is open, or undefined for the one of Claude. */
let visited;
/** What is left of the usage limit, the timer for the end of the break, and the truck with new beans while it is there. */
const beans = new Beans();
let nextBeans = null;
let truck = null;
/** When the last visit of the wet dog was, and how many there were on that `date`. */
let dogs = null;
/** When something was heard the last time, by its name. */
const heardAt = {};
const FRAME_MS = 100;
/** Until the panel has its new drawing after a press. */
const STAY_MS = 120;
const STIR_MS = 700;
let nextStir = null;
/** Can this computer choose photos and take dictation for the panel? */
let hasTools = false;
/** A line above the field that goes away by itself. */
let notice = null;
/** What is written in each field and not sent yet, by thread. */
const drafts = new Map();
/** Is a window to choose photos open? */
let isPicking = false;
const MOST_PHOTOS = 4;

/** 'claude-opus-5-6' to 'Opus' */
function shortName(model) {
  const family = /opus|sonnet|haiku|fable/i.exec(model ?? '')?.[0].toLowerCase();
  return family ? family[0].toUpperCase() + family.slice(1) : 'Claude';
}

/** In a terminal, which has no light and dark version to follow, the café has the light of the time of day. */
function outside(now) {
  const date = new Date(now);
  const [month, hour] = [date.getMonth(), date.getHours()];
  const [dawn, day, dusk, night] = month >= 3 && month <= 8 ? [5, 7, 19, 21] : [6, 8, 15, 17];
  return hour >= day && hour < dusk ? 'day' : hour >= dawn && hour < night ? 'dusk' : 'night';
}

async function isOpen($) {
  return (await $.ui.panes()).some((pane) => pane.id === PANE);
}

/** A narrow terminal keeps a panel that opened by itself out of sight. Whoever asks for the café then wants to see it, not to close it. */
async function dropUnseen($) {
  const pane = (await $.ui.panes()).find(({ id }) => id === PANE);
  if (pane?.isPlaced === false) await $.ui.close({ id: PANE });
}

/**
 * What changes is drawn again, and nothing else: the app takes its time for every message that the café draws a part of.
 * What draws reads some of the three numbers in `$.state` with `sees`, and is drawn again when one of them changes.
 */
async function redrawRows($) {
  try {
    await $.state.set({ plugin: 'core-caffe', key: 'rows' }, Math.random());
  } catch {
    redrawAll($); // An older Claude Code, or something is just being drawn.
  }
}
async function redrawScene($) {
  try {
    await $.state.set({ plugin: 'core-caffe', key: 'scene' }, Math.random());
  } catch {
    redrawAll($);
  }
}
async function redrawPane($) {
  try {
    await $.state.set({ plugin: 'core-caffe', key: 'pane' }, Math.random());
  } catch {
    redrawAll($);
  }
}
const seesPane = async ($) => { try { await $.state.get({ plugin: 'core-caffe', key: 'pane' }); } catch { /* It is drawn again with everything. */ } };
const seesRows = async ($) => { try { await $.state.get({ plugin: 'core-caffe', key: 'rows' }); } catch { /* It is drawn again with everything. */ } };
const seesScene = async ($) => { try { await $.state.get({ plugin: 'core-caffe', key: 'scene' }); } catch { /* It is drawn again with everything. */ } };
/** The café and its rows. */
function redraw($) {
  redrawRows($);
  redrawScene($);
}
/**
 * All that, and the panel too while the user scrolls in it. There it is not drawn again for what happens in the café,
 * because a new drawing can take the user back to the top: only when the user presses something there.
 */
function redrawFor($) {
  redraw($);
  redrawPane($);
}
/** Somebody has written: this belongs in the chat, also while the user reads there. */
function redrawTalk($) {
  redraw($);
  if (browsing && browsing !== 'design') redrawPane($);
}
/** The messages of the app as well: for another design, language, model or conversation. */
const redrawAll = ($) => $.ui.invalidate('ui.render');
/** One step follows the other quickly. The rows say so at once, and the café a little later, for several of them. */
function stir($) {
  redrawRows($);
  nextStir ??= $.clock.after(STIR_MS, () => {
    nextStir = null;
    redrawScene($);
  });
}

/** The user has done something: the lights go on. */
function touched($, now) {
  lastInput = now;
  if (cinema.touch()) redraw($);
}

/** Gives the user's words to Claude, or to the subagent whose tab is open. */
function send($, thread, exchange) {
  const isMain = thread === MAIN;
  const sent = isMain
    ? $.prompt.submit({ text: exchange.sent, asUser: true }).then(({ drop }) => drop)
    : $.session.send({ to: { agentId: thread }, text: exchange.sent }).then(({ isDelivered, reason }) => (isDelivered ? undefined : reason));
  // Nobody waits for this: it is over only when Claude begins to read.
  sent.catch((error) => error.message || 'failed').then((reason) => {
    if (reason === undefined) return;
    talk.refused(exchange, String(reason));
    redrawTalk($);
  });
}

export function register(on) {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'cafe', description: 'Open the café behind the conversation. "/cafe off" closes it, "/cafe design" chooses its colours, the barista, the pet and how much moves, "/cafe postcard" makes a picture of it to share, and "/cafe americano" tells how to make one', argumentHint: '[off | design | postcard | panel | a coffee | a language]', immediate: true });
    // Nothing else draws a quiet café again when it gets dark. Drawings that are the same go on moving.
    $.clock.every(LIGHT_CHECK_MS, async () => {
      redraw($);
      if (isBehind && hasSound && heardLight !== soundLight(await $.clock.now())) await wear($);
    });
    await learnAll($).catch(() => {});
    speak((await $.store.get('language').catch(() => null)) ?? atHome());
    choose(await $.store.get('design').catch(() => null));
    lastInput = await $.clock.now();
    const kept = (key) => $.store.get(key).catch(() => null);
    birthday = birthdayOf(await kept('birthday'));
    ownName = shortened(await kept('name'));
    place = (await kept('place')) ?? null;
    lastWeather = place && ((await kept('weather')) ?? null);
    dogs = (await kept('dogs')) ?? null;
    team.isHidden = Boolean(await kept('hidesTeam'));
    napkins.recall((await kept('napkins'))?.[await $.session.id().catch(() => null)] ?? {});
    beans.recall(await kept('break'), await $.session.id().catch(() => null), lastInput);
    beans.read(await limitsNow($));
    waitForBeans($, lastInput);
    // The panel can still be open from before.
    hasTools = await isHere($).catch(() => false);
    // Before the first message the app may not know the model yet. The name of the last time saves the café a new drawing.
    modelName = shortName(await $.session.model().catch(() => null));
    if (modelName === 'Claude') modelName = (await kept('model')) ?? modelName;
    const wants = (key) => $.store.get(key).catch(() => false);
    if (await isTerminal($)) {
      if (await wants('isInTerminal')) {
        await openPane($, false);
        await openCafe($);
      }
    } else if (await wants('isBehind')) await putBehind($);
    return next(e);
  });

  // It never answers with a `text`: that would stand in the conversation, and Claude would read it and use up tokens.
  on('command.run', { command: 'cafe' }, async ($, e) => {
    touched($, await $.clock.now());
    const language = named(e.args ?? '');
    const wanted = asked(e.args);
    if (wanted && !language) {
      await showRecipe($, wanted);
      return {};
    }
    if (language) {
      await $.store.set('hasChosenLanguage', true);
      await speakFromNow($, language);
      return {};
    }
    // The quiet table by its name, and back from there with it, or with what opens the café.
    const words = (e.args ?? '').trim().toLowerCase();
    const wantsTable = ['quiet', 'focus', t('Quiet table').toLowerCase()].includes(words);
    if ((wantsTable || (isQuiet() && !words)) && (isBehind || (await isOpen($)))) {
      await changeTable($);
      return {};
    }
    if (['postcard', 'share', t('Postcard').toLowerCase()].includes(words)) {
      share($, true);
      return {};
    }
    const wantsDesign = /^\s*design\s*$/i.test(e.args ?? '');
    if (wantsDesign) isNew = false;
    const wantsPanel = wantsDesign || /^\s*panel\s*$/i.test(e.args ?? '');
    const isText = await isTerminal($);
    if (/^\s*(?:off|close|kapat|kapa)\s*$/i.test(e.args ?? '')) {
      // Whoever opens it again comes into the café.
      if (isQuiet()) await changeTable($);
      const wasBehind = isBehind || isWaiting;
      isBehind = isWaiting = false;
      connecting?.cancel?.();
      await $.store.set(isText ? 'isInTerminal' : 'isBehind', false);
      if (await isOpen($)) await $.ui.close({ id: PANE });
      if (wasBehind) await closeCafe($);
      await liven($);
      redrawAll($);
      announce($, t('The café is closed. /cafe opens it again.'));
      return {};
    }
    // The café may already be there, or not have been drawn so far: /cafe never takes it away.
    if (!wantsPanel && (isBehind || isWaiting)) {
      const set = await wear($);
      if (set?.isDrawn) {
        if (isWaiting) await moveBehind($);
        redraw($);
        announce($, t('The café is open, behind the conversation. /cafe off closes it.'));
        return {};
      }
      if (set) {
        waitForWindow($);
        announce($, t(WAITS), { timeoutMs: 15000 });
        return {};
      }
      isBehind = isWaiting = false;
    }
    let isRefused = false;
    // Known before the first drawing, so that it has the welcome.
    isNew = !wantsPanel && !isText && !(await $.store.get('isWelcomed').catch(() => true));
    if (!wantsPanel && !isText && !(await isOpen($))) isRefused = !(await putBehind($));
    if (!wantsPanel && isBehind) {
      await $.store.set('isBehind', true);
      if (isNew) await greet($);
      if (!isDrawn) {
        waitForWindow($);
        announce($, t(WAITS), { timeoutMs: 15000 });
        return {};
      }
      announce($, t('The café is open, behind the conversation. /cafe off closes it.'));
      return {};
    }
    isNew = false;
    isStandIn = false;
    if (isText) await dropUnseen($);
    if (wantsDesign && (await isOpen($))) {
      browsing = 'design';
      redrawFor($);
      return {};
    }
    if (isText) await $.store.set('isInTerminal', !(await isOpen($)));
    // Ask, because the user can also close the panel without this command.
    if (await isOpen($)) {
      if (isText && blocks?.isRunning && !isCalm() && !moment) {
        const now = await $.clock.now();
        begin($, { key: `close-${now}`, start: now, isClosing: true }, 2.4, () => $.ui.close({ id: PANE }));
        scene.greet('barista', now);
        tell($, t('See you!'), 2.4);
      } else await $.ui.close({ id: PANE });
      return {};
    }
    await openPane($, !isText || wantsDesign, wantsDesign ? 'design' : '');
    isOnlyDesign = wantsDesign && isBehind;
    if (isText) await openCafe($);
    if (!isBehind && !isWaiting) {
      // Older apps know no sounds, and the café does without.
      hasSound = await sing($);
    }
    // Whoever wanted it behind the conversation should know why it is somewhere else.
    if (isRefused) announce($, t('The café cannot be drawn behind the conversation here, so it is in the panel.'), { timeoutMs: 10000 });
    return {};
  });

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e);
    [browsing, isOnlyDesign, isStandIn, still, chosenPage] = ['', false, false, null, FIRST_PAGE];
    redrawScene($);
    if (hasSound && !isBehind && !isWaiting) {
      hasSound = false;
      await $.theme.clear().catch(() => {});
    }
    return closed;
  });

  on('turn.start', async ($, e, next) => {
    if (!e.agentId && e.text && !isNotice(e.text)) {
      touched($, await $.clock.now());
      bill.begin();
      team.begin();
      outcome = null;
    }
    if (!e.agentId && e.text && !isNotice(e.text)) await follow($, apart(e.text).question);
    if (e.text) backgroundOver($, e.text);
    cafe.turnStarted(e.agentId, apart(e.text ?? '').question);
    talk.turnStarted(e.agentId, e.text);
    if (!e.agentId) {
      hasQuestion = Boolean(e.text) && !isNotice(e.text);
      [turnSince, ownStep] = [await $.clock.now(), null];
      ownSteps.clear();
      const before = modelName;
      modelName = shortName(await $.session.model());
      if (before !== modelName) {
        await $.store.set('model', modelName).catch(() => {});
        redrawAll($);
      }
    }
    redrawTalk($);
    return next(e);
  });

  on('turn.complete', async ($, e, next) => {
    cafe.turnEnded(e.agentId, e.reason);
    talk.turnEnded(e.agentId, e.reason, e.answer);
    bill.add(e.usage, Boolean(e.agentId));
    if (e.agentId) team.ended(e.agentId, e.reason === 'answer', await $.clock.now());
    if (!e.agentId) {
      bill.close();
      if (hasQuestion) outcome = e.reason === 'answer' ? 'good' : 'cut';
      quiet = turnSince = ownStep = null;
      ownSteps.clear();
      cinema.ended(e.reason === 'answer');
      // The limit was raised, or renewed before its time.
      if (e.reason === 'answer' && beans.break) await newBeans($, true);
    }
    if (beans.break) cafe.takesBreak();
    if (e.reason === 'answer') {
      const { name, task } = cafe.doing(e.agentId) ?? {};
      if (e.agentId || hasQuestion) await record($, name || task).catch(() => {});
      if (e.agentId) ring($, 'assets/bell.wav', 0.6);
    }
    if (e.agentId) {
      farewell($, e.agentId);
    }
    redrawTalk($);
    return next(e);
  });

  on('agent.spawn', async ($, e, next) => {
    const spawned = await next(e);
    if (spawned.agentId) {
      const name = e.description || e.subagentType;
      cafe.spawned(spawned.agentId, name, e.prompt);
      talk.spawned(spawned.agentId, name, e.prompt);
      team.joined(spawned.agentId, { name, seat: Math.max(1, cafe.seatOf(spawned.agentId)), parent: e.parentAgentId }, await $.clock.now());
      redrawTalk($);
    }
    return spawned;
  });

  on('tool.call', async ($, e, next) => {
    cafe.toolStarted(e.agentId, e.tool_use_id, e.tool, ASKS_USER.has(e.tool));
    team.steps(e.agentId, e.tool, targetOf(e), await $.clock.now());
    const own = e.agentId ? null : (ownStep = { id: e.tool_use_id, tool: e.tool, target: targetOf(e) });
    if (own) ownSteps.set(own.id, own);
    stir($);
    try {
      return await next(e);
    } finally {
      cafe.toolFinished(e.agentId, e.tool_use_id);
      team.goesOn(e.agentId);
      if (own) {
        ownSteps.delete(own.id);
        const another = [...ownSteps.values()].at(-1);
        if (ownStep === own && another) ownStep = another;
        else if (ownStep === own) {
          $.clock.after(STEP_STAYS_MS, () => {
            if (ownStep !== own) return;
            ownStep = null;
            redrawRows($);
          });
        }
      }
      stir($);
    }
  });

  on('classic.PermissionRequest', async ($, e, next) => {
    cafe.permissionAsked(e.agent_id, e.tool_name);
    if (e.agent_id) team.asksFor(e.agent_id, e.tool_name, targetOf(e.tool_input ?? {}));
    redraw($);
    return next(e);
  });

  on('tool.run', async ($, e, next) => {
    if (!ASKS_USER.has(e.tool)) {
      const wasAsking = cafe.view().waiting > 0;
      cafe.toolRunning(e.agentId, e.tool_use_id);
      team.goesOn(e.agentId);
      if (wasAsking) redraw($);
    }
    // Here and not at the call, so that nobody comes in before the user has allowed it.
    const visitor = visitorOf(e);
    if (!visitor) return next(e);
    cafe.visitorCalled(visitor.who, VISITORS[visitor.who], e.tool_use_id, visitor.task);
    team.joined(visitor.who, { name: VISITORS[visitor.who].name, who: visitor.who }, await $.clock.now());
    redraw($);
    let task;
    try {
      const done = await next(e);
      task = done.result?.backgroundTaskId;
      return done;
    } finally {
      if (task) inBackground.set(task, { who: visitor.who, call: e.tool_use_id });
      else answered($, visitor.who, e.tool_use_id);
    }
  });

  // Claude Code tells Claude when a command in the background has ended.
  on('session.receive', async ($, e, next) => {
    if (e.text) backgroundOver($, e.text);
    return next(e);
  });

  on('classic.StopFailure', async ($, e, next) => {
    if (e.error === 'rate_limit') {
      beans.refused(await $.clock.now(), !e.agent_id);
      beans.read(await limitsNow($));
      await outOfBeans($);
    }
    return next(e);
  });

  try {
    // Claude Code tells how much of the usage limit is gone. The café asks nobody for it.
    on('session.measure', async ($, e, next) => {
      if (e.changed.includes('rateLimits')) {
        beans.read(e.rateLimits);
        await outOfBeans($);
        const left = beans.warning(await $.clock.now());
        if (left !== null) tell($, t('The beans are running low: {n}% of the usage limit left.', { n: left }), 12);
        redraw($);
      }
      return next(e);
    });
  } catch {
    // An older Claude Code has no numbers for the jar.
  }

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.props.plugin !== $.plugin.name || e.props.scene !== SCENE) return next(e);
    await seesScene($);
    try {
      const tree = await drawBehind($, e);
      isSeen = true;
      // The window is there now.
      if (isWaiting) $.clock.after(1, () => moveBehind($));
      if (!isNoted) await note($, e, 'drawn');
      return tree;
    } catch (error) {
      await note($, e, String(error?.stack ?? error).slice(0, 600));
      throw error;
    }
  });

  // One row above the prompt: how it stands, and the napkin with notes for later. They go to Claude only when the user presses the button.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    await seesRows($);
    if (e.props.hasSurvey || !(isBehind || (await isOpen($).catch(() => false)))) return next(e);
    const ui = $.ui.resolve(e);
    const now = await $.clock.now();
    const act = rowActions($);
    const surface = {
      width: e.props.bodyColumns, isText: e.surface === 'terminal' || !ui.Svg, team, time: now,
      faceOf: (one) => (one.who ? visitorFace(one.who) : faceOf(one.seat)),
      open: (one) => (one.who ? null : () => act.visit(one.id)),
    };
    const column = (...rows) => ui.Box({ flexDirection: 'column', rowGap: surface.isText ? 0 : 'sm', children: rows.filter(Boolean) });
    tick($, now);
    const all = () => slips(ui, team, now, surface);
    if (visited !== e.props.view?.agentId) {
      visited = e.props.view?.agentId;
      // Each reply there has the face and the name of the helper.
      redrawAll($);
    }
    if (visited) return column(showsOthers && all(), visit(ui, team, team.member(visited), now, act, surface));
    showsOthers = false;
    // A question speaks for itself, and only a helper's name is missing there. Whoever writes a note at that moment may finish it.
    const open = napkins.isOpen ? napkin(ui, napkins, act, surface) : null;
    const isWriting = Boolean(open && napkins.draft.trim());
    if (cafe.doing('')?.state === 'waiting') return isWriting ? open : next(e);
    if (team.asking.length) return column(isWriting && open, ...team.asking.map((one) => slip(ui, one, now, { ...surface, face: surface.faceOf(one) })), isQuiet() && wayBack(ui, act, surface));
    const isWorking = !beans.break && !beans.isBack && (e.props.isWorking || team.working.length > 0);
    const row = strip(ui, napkins, {
      limit: beans.break && timeOf(beans.break.until, now), isCut: Boolean(beans.break?.isUnfinished), isBack: beans.isBack,
      isWorking, isQuiet: isQuiet(), outcome, tokens: bill.last && short(bill.last.fresh), helpers: team.members.length,
    }, act, surface);
    const read = recipe && isBehind && !cardOf(recipe, viewport, viewNow(cafe.view())) ? recipeSlip(ui, recipe, act, surface) : null;
    if (!row && !open && !read) return next(e);
    return column(isWorking && team.members.length > 1 && !team.isHidden && all(), read, open, row);
  });

  // What a command says lies on the café without paper. Nothing else in it changes.
  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    const ui = isBehind && e.surface !== 'terminal' ? $.ui.resolve(e) : null;
    if (!ui?.Svg) return next(e);
    return ground(ui, await next(e));
  });

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    await seesRows($);
    if (!isBehind && !blocks?.isRunning) return next(e);
    const now = await $.clock.now();
    // In the conversation of a helper it is their step that counts.
    const one = visited && team.member(visited);
    const [job, since] = one ? [one.step, one.since] : [ownStep, turnSince ?? now];
    const isTeam = !visited && team.working.length > 0 && (!ownStep || /^(Agent|Task)$/.test(ownStep.tool));
    if (job || isTeam || !isNameless(e.props)) quiet = null;
    else if (!quiet) {
      quiet = now;
      $.clock.after(PATIENCE * 1000 + 50, () => redrawRows($));
    }
    const words = waitingWords(e.props, { step: job, since: quiet, isTeam, isAsking: team.asking.length > 0, time: now });
    const ui = isBehind && e.surface !== 'terminal' ? $.ui.resolve(e) : null;
    // A terminal has a line of its own that moves and names each step. The café only says something where that does not.
    if (!ui?.Svg) return next(quiet ? { ...e, props: { ...e.props, message: words } } : e);
    // The row above the prompt says already who waits for the user.
    if (team.asking.length) return ui.Box({ children: [] });
    const time = timeOn({ since }, now);
    return waitingLine(ui, words, time ? took(time) : '');
  });

  // A face shows where a reply begins.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!isBehind || e.surface === 'terminal') return next(e);
    const ui = $.ui.resolve(e);
    if (!ui.Svg) return next(e);
    const one = visited && team.member(visited);
    return said(ui, await next(e), e.props.isFirstOfReply && (one ? { face: faceOf(one.seat), name: one.name } : { face: faceOf(0), name: nameNow() }), e.viewport?.columns ?? viewport?.columns, e.props.text);
  });
  // A helper who has finished reports with the face they had in the café.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const helper = e.props.origin?.kind === 'task-notification' && team.known.get(e.props.task?.id);
    if (!isBehind || !helper || e.props.isExpanded || e.surface === 'terminal') return next(e);
    const ui = $.ui.resolve(e);
    if (!ui.Svg) return next(e);
    const { status, durationMs } = e.props.task;
    const how = status === 'completed' ? t('Done') : status === 'killed' ? t('Stopped') : t('Something went wrong');
    return helperRow(ui, faceOf(helper.seat), `${helper.name}: ${how}`, durationMs ? took(durationMs) : '');
  });

  // While something is typed and not sent the lights stay on. This says whether, and never what.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    if (Boolean(e.props.isDraft) !== hasDraft) {
      hasDraft = Boolean(e.props.isDraft);
      // Not now: nothing else can be drawn again while something is being drawn.
      $.clock.after(1, async () => touched($, await $.clock.now()));
    }
    return next(e);
  });

  try {
    // Every key of the prompt comes by here. The café only notices that there was one, and never reads what is typed.
    on('prompt.edit', async ($, e, next) => {
      const box = await next(e);
      touched($, await $.clock.now());
      return box;
    });
  } catch {
    // An older Claude Code does without.
  }

  try {
    // The pet and the barista like to be noticed.
    on('ui.pointer', async ($, e, next) => {
      if (e.scene !== SCENE) return next(e);
      const now = await $.clock.now();
      const view = cafe.view();
      const [x, y] = pointOf(e, viewport, viewNow(view));
      const who = whoIsAt([x, y], view, scene.petAt(now, view.waiting > 0), true, beans.left(now) !== null);
      touched($, now);
      const card = recipe && cardOf(recipe, viewport, viewNow(view));
      if (card && isIn(card.box, x, y)) hideRecipe($);
      else if (who === 0) speakUp($, view, now);
      else if (who === 'record') await turnRecord($, music.name ? null : disc);
      else if (who === 'jar') tell($, aboutBeans(now), 10, true);
      else if (who && scene.greet(who, now)) redraw($);
      return next(e);
    });
  } catch {
    // An older Claude Code knows no clicks on a backdrop. Everything else works there.
  }

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE) return next(e);
    // Where the user scrolls, nothing changes by itself.
    await Promise.all(browsing ? [seesPane($)] : [seesPane($), seesScene($), seesRows($)]);
    const ui = $.ui.resolve(e);
    const { Box, Text, Button } = ui;
    const words = (value, props = {}) => Text({ ...props, children: [value] });
    const now = await $.clock.now();
    const isDesigning = browsing === 'design';
    day = today(day, now);
    const isReceiptDue = isEvening(now) && day.jobs.length > 0;
    const view = { ...cafe.view(), hasReceipt: isReceiptDue && !day.isSeen };
    const act = actions($);
    // A terminal has no drawings, so everyone at work gets a line there.
    const hasPictures = e.surface !== 'terminal' && Boolean(ui.Svg);
    const width = Math.max(20, Math.min(255, Math.floor(e.props.bodyColumns)));
    // The user sees each choice behind the conversation, if the café is there.
    const size = layout(width, e.props, !(isBehind && (isWide || isDesigning)));

    let top;
    /** Does a terminal show the café itself, next to the conversation? Then it needs no chat of its own. */
    let isAlone = false;
    if (hasPictures && size.columns) {
      const key = JSON.stringify([design(), isQuiet(), size.columns, browsing]);
      if (browsing && still?.key === key) top = still.top;
      else {
        try {
          top = Box({ key: 'cafe', justifyContent: 'center', flexShrink: 0, children: [await draw($, ui, view, size.columns)] });
          still = { key, top };
        } catch (error) {
          // An error here would leave the pane empty. Say what is wrong instead.
          top = words(`${t('The café could not be drawn')}: ${error.message}`);
        }
      }
    } else if (!hasPictures) {
      // Three lines go below the café, or the choices for it.
      const all = size.rows ?? 24, rows = all - (isDesigning ? 13 : 3);
      isAlone = Boolean(ui.Raster) && width >= 40 && rows >= 12;
      if (isAlone) {
        lookOutside($, now);
        letDogIn($, view, now);
        lightsNow($, view, now);
      }
      top = Box({ flexDirection: 'column', flexShrink: 0, children: [
        ...(isAlone ? [await drawBlocks($, ui, view, width, rows).catch((error) => words(`${t('The café could not be drawn')}: ${error.message}`))] : []),
        // The names are in the picture. What is said about them takes the lines that are left, whoever needs the user first.
        ...[...view.guests.keys()].filter((seat) => view.guests[seat] && !(isAlone && isDesigning))
          .sort((a, b) => (view.guests[b].state === 'waiting') - (view.guests[a].state === 'waiting') || a - b)
          .slice(0, isAlone ? Math.max(1, all - sizeOf(width, rows).rows - 2) - (says && !isBehind ? 1 : 0) : undefined)
          .map((seat) => words(card(seat, view, nameNow()).filter(Boolean).join(' · '), { wrap: 'truncate-end' })),
      ] });
    }

    // What the barista says and shows, where there is no café behind the conversation.
    const spokenWords = isBehind ? [] : [
      ...(says ? [words(`☕ ${says.text}`, { bold: true, wrap: 'wrap' })] : []),
      ...(recipe ? [Box({ key: 'recipe', flexDirection: 'column', marginTop: 1, flexShrink: 0, children: [words(`☕ ${recipe.name}`, { bold: true }), ...recipe.steps.map((step, i) => words(`${i + 1}. ${step}`, { wrap: 'wrap' })), Button({ key: 'recipe-close', label: t('Close'), plain: true, onPress: () => hideRecipe($) })] })] : []),
    ];
    if (isDesigning) {
      const choices = yours(hasPictures ? ui : { ...ui, Svg: null }, { page: chosenPage, width, turnTo: act.turnTo, choose: act.choose, close: act.done, share: hasTools ? act.share : null, mainName: nameNow(), hasViews: hasPictures ? isWide : undefined, record: music.name, birthday, wrongDay, ownName, modelName, place, search, ...act.extras });
      return Box({ flexDirection: 'column', children: [...(top ? [top] : []), ...spokenWords, Box({ key: 'yours', flexDirection: 'column', children: choices })] });
    }
    const { tabs, messages, below } = chat(hasPictures ? ui : { ...ui, Svg: null }, { talk, cafe, width, room: size.messages, view: browsing, day, bill: bill.last, isLate: isEvening(now), tools: hasTools && hasPictures, notice: notice?.text }, act);
    // In a terminal the buttons have a line of their own, and the frame that it gives them.
    const plain = hasPictures ? { plain: true } : {};
    const status = Box({
      ...(isAlone ? { flexDirection: 'column' } : { justifyContent: 'space-between', columnGap: 2 }), flexShrink: 0,
      children: [words([summary(view), beans.left(now) !== null && aboutBeans(now), bill.last && t('This job: {n} tokens', { n: short(bill.last.fresh) })].filter(Boolean).join(' · '), { dimColor: true, wrap: 'truncate-end' }), Box({
        columnGap: 3, flexShrink: 0,
        children: [
          ...(isReceiptDue && browsing !== 'receipt' ? [Button({ key: 'receipt', label: t('Receipt'), ...plain, onPress: act.receipt })] : []),
          Button({ key: 'design', label: t('Your café'), ...plain, onPress: act.design }),
          ...(size.canResize && !isAlone ? [Button({ key: 'size', label: isChatLarge ? t('Larger café') : t('Larger chat'), ...plain, onPress: act.resize })] : []),
        ],
      })],
    });
    if (isAlone && browsing !== 'receipt') return Box({ flexDirection: 'column', children: [top, ...spokenWords, status] });
    // In a frame of a fixed height the field stays at the bottom. The oldest messages leave at the top.
    const isFixed = Boolean(size.rows) && !browsing;
    return Box({
      flexDirection: 'column', ...(isFixed ? { height: size.rows, overflow: 'hidden' } : {}),
      children: [
        ...(top ? [top] : []),
        status,
        ...spokenWords,
        ...(tabs ? [tabs] : []),
        Box({ key: 'messages', flexDirection: 'column', ...(isFixed ? { flexGrow: 1, flexShrink: 1, minHeight: 0, overflow: 'hidden', justifyContent: 'flex-end' } : {}), children: messages }),
        Box({ key: 'below', marginTop: 1, flexDirection: 'column', flexShrink: 0, children: below }),
      ],
    });
  });
}

const menu = () => ({ name: t('Coffee recipes'), steps: coffees() });
/** The recipe, or the list of them, that somebody has asked for after `/cafe`. */
const asked = (args = '') => (/^\s*(?:recipes?|menu|coffees?)\s*$/i.test(args) ? menu() : recipeFor(args));
const faces = new Map();
function faceOf(seat) {
  const key = `${seat} ${seat ? '' : hostKey()}`;
  if (!faces.has(key)) faces.set(key, portrait(lookOf(seat)));
  return faces.get(key);
}

const visitorFace = (who) => {
  if (!faces.has(who)) faces.set(who, portrait(VISITORS[who].look));
  return faces.get(who);
};

/** Draws again when the time of a helper changes, and not more often. */
function tick($, now) {
  nextTick?.cancel?.();
  const wait = untilChange([...team.working, ...(turnSince === null ? [] : [{ since: turnSince }])], now);
  nextTick = wait === null ? null : $.clock.after(wait, () => redrawRows($));
}

/** What the buttons of the row above the prompt do. */
function rowActions($) {
  const keep = async () => {
    const session = await $.session.id().catch(() => null);
    const all = (await $.store.get('napkins').catch(() => null)) ?? {};
    const rest = Object.entries(all).filter(([key]) => key !== session).slice(-MOST_NAPKINS);
    const { notes, draft } = napkins.kept;
    await $.store.set('napkins', Object.fromEntries(notes.length || draft ? [...rest, [session, { notes, draft }]] : rest)).catch(() => {});
  };
  const then = (change) => async (...args) => {
    change(...args);
    touched($, await $.clock.now());
    redraw($);
    await keep();
  };
  const submit = (text, why, isTaken, isRefused) => {
    $.prompt.submit({ text, asUser: true, consent: why }).then(({ drop }) => drop, () => 'failed').then(async (drop) => {
      if (drop === undefined) isTaken();
      else isRefused();
      redraw($);
      await keep();
    });
  };
  return {
    toggle: then(() => { napkins.isOpen = !napkins.isOpen; }),
    draft: async (text) => {
      napkins.draft = text;
      touched($, await $.clock.now());
      await keep();
    },
    add: then((text) => napkins.add(text)),
    remove: then((note) => napkins.remove(note)),
    send: then(() => {
      const { text, back, gone } = napkins.hand();
      napkins.isOpen = false;
      if (text) submit(text, 'Pressed "Send notes"', gone, back);
    }),
    hideTeam: () => fold($, true),
    showTeam: () => fold($, false),
    wholeTeam: then(() => { team.showsAll = true; }),
    toggleOthers: then(() => { showsOthers = !showsOthers; }),
    // The app moves its window for the press itself only, so nothing comes before the call.
    visit: (agentId) => look($, { agentId }),
    back: () => look($, {}),
    recipes: then(() => { showRecipe($, menu()).catch(() => {}); }),
    recipeRead: () => hideRecipe($),
    quiet: async () => {
      touched($, await $.clock.now());
      await changeTable($);
    },
    // Only this. The notes stay where they are.
    goOn: then(() => {
      beans.isBack = false;
      submit(t('Go on where you left off.'), 'Pressed "Continue"', () => forgetBreak($), () => { beans.isBack = true; });
    }),
    leave: then(() => {
      beans.isBack = false;
      forgetBreak($);
    }),
    bill: async () => {
      if (!(await isOpen($))) await openPane($, true);
      browsing = 'receipt';
      if (day) day = { ...day, isSeen: true };
      redraw($);
    },
  };
}
/** A short word from the café that the app shows for a moment. Claude does not see it. */
async function announce($, text, options) {
  try {
    await (options ? $.ui.toast(text, options) : $.ui.toast(text));
  } catch {
    // An older Claude Code has none.
  }
}
const MOST_NAPKINS = 12;
async function fold($, isHidden) {
  team.isHidden = isHidden;
  redraw($);
  await $.store.set('hidesTeam', isHidden).catch(() => {});
}
/** Shows the conversation of a helper, or Claude's own. */
async function look($, view) {
  try {
    const { deny } = await $.ui.view(view);
    if (!deny) showsOthers = false;
    else announce($, t('This conversation cannot be opened now.'));
  } catch {
    // An older Claude Code: its own list of tasks shows them.
  }
  redraw($);
}

// ---------- the usage limit ----------

/** The jar on the bar, and the pause while it is empty. */
function larder(now) {
  const left = beans.left(now);
  return {
    // In steps, so that it is not drawn again for each percent.
    beans: left === null ? null : Math.ceil(left / 5) * 5,
    pause: beans.break && { words: t('Out of beans'), time: t('Fresh at {time}', { time: timeOf(beans.break.until, now) }) },
  };
}
function aboutBeans(now) {
  if (beans.break) return t('Out of beans: the usage limit renews at {time}.', { time: timeOf(beans.break.until, now) });
  return t('Beans: {n}% of the usage limit left', { n: beans.left(now) });
}

async function limitsNow($) {
  try {
    return (await $.session.usage()).rateLimits;
  } catch {
    return []; // an older Claude Code
  }
}

/** Claude was refused. If the limit is the reason, the café takes a break until it renews. */
async function outOfBeans($) {
  const now = await $.clock.now();
  if (!beans.runsOut(now)) return;
  cafe.takesBreak();
  await $.store.set('break', { ...beans.break, session: await $.session.id().catch(() => null) }).catch(() => {});
  waitForBeans($, now);
  if (isBehind || blocks?.isRunning) {
    scene.greet('barista', now);
    tell($, aboutBeans(now), 14);
  }
  redraw($);
}
/** Only the session whose work was stopped has something to remember. */
async function forgetBreak($) {
  const kept = await $.store.get('break').catch(() => null);
  if (kept && kept.session === (await $.session.id().catch(() => null))) await $.store.set('break', null).catch(() => {});
}

/** Looks again when the limit renews. A computer that slept in the meantime looks at once. */
function waitForBeans($, now) {
  nextBeans?.cancel?.();
  nextBeans = null;
  if (!beans.break) return;
  nextBeans = $.clock.after(Math.max(1000, Math.min(beans.break.until - now + 2000, 10 * 60 * 1000)), async () => {
    const time = await $.clock.now();
    if (beans.isOver(time)) await newBeans($);
    else waitForBeans($, time);
  });
}

/** Whoever has finished keeps their seat as long as they are on their way in or still sit there. Where nobody draws them that does not count for long. */
function farewell($, id, times = 1) {
  $.clock.after(FAREWELL_MS, () => {
    if (times < 4 && scene.has(id)) return farewell($, id, times + 1);
    cafe.left(id);
    redraw($);
  });
}

/** The truck comes, somebody rings, and the lamps go on. The work goes on only when the user says so. */
async function newBeans($, hasAnswered = false) {
  beans.end(hasAnswered);
  // The recipes were for the time without beans.
  recipe = null;
  nextBeans?.cancel?.();
  if (!beans.isBack) await forgetBreak($);
  for (const id of cafe.breakEnds()) {
    $.clock.after(FAREWELL_MS, () => {
      cafe.left(id);
      redraw($);
    });
  }
  const now = await $.clock.now();
  if ((isBehind || blocks?.isRunning) && !isCalm()) {
    begin($, { key: `open-${now}`, start: now, isClosing: false }, OPENING, () => {});
    const mine = { key: `${now}` };
    truck = mine;
    $.clock.after(DELIVERY * 1000, () => {
      if (truck === mine) truck = null;
      redraw($);
    });
  }
  $.clock.after(isCalm() ? 0 : BELL * 1000, () => {
    ring($, 'assets/bell.wav', 0.6);
    tell($, t('Fresh beans are here!'), 8);
  });
  redraw($);
}

/** The language of the last message that showed one. */
let heard = '';
/** Speaks the language in which the user writes, unless they have chosen one. */
async function follow($, words) {
  const found = languageOf(words);
  if (!found) return;
  const remembers = (key) => $.store.get(key).catch(() => null);
  // Later it takes two messages, because one can be something that was pasted.
  const isSure = heard === found || !(await remembers('language'));
  heard = found;
  if (isSure && found !== spoken() && !(await remembers('hasChosenLanguage'))) await speakFromNow($, found);
  else if (isSure && !(await remembers('language'))) await $.store.set('language', found).catch(() => {});
}

async function speakFromNow($, language) {
  speak(language);
  scene.translate();
  await $.store.set('language', language).catch(() => {});
  redrawAll($);
}

/** Commands of visitors that go on in the background, by the id of their task. */
const inBackground = new Map();

function backgroundOver($, text) {
  for (const [task, { who, call }] of inBackground) {
    if (!isNotice(text) || !text.includes(task)) continue;
    inBackground.delete(task);
    answered($, who, call);
  }
}

/** Another AI has answered. If nobody asks it again, it packs up and goes home. */
function answered($, who, call) {
  cafe.visitorAnswered(who, call);
  if (cafe.doing(who)?.state === 'idle') $.clock.now().then((now) => { team.ended(who, true, now); redraw($); });
  redraw($);
  $.clock.after(LINGER_MS, () => {
    if (!cafe.visitorLeaves(who)) return;
    redraw($);
    $.clock.after(FAREWELL_MS, () => {
      cafe.left(who);
      redraw($);
    });
  });
}

/** How the café, if the panel `hasCafe`, and the chat share its rows. `rows` is null if there is no fixed height. */
function layout(width, { placement, scroll }, hasCafe) {
  const rows = placement === 'inline' || !scroll?.bodyRows ? null : scroll.bodyRows;
  // A cell is at least about twice as tall as it is wide.
  const columnsFor = (height) => Math.min(width, Math.floor((height * 2 * WIDTH) / HEIGHT));
  if (!rows) return { rows, columns: hasCafe ? width : 0, messages: null, canResize: false };
  const FIELD = 4 + (hasTools ? 1 : 0) + (talk.current.photos.length ? 4 : 0), STATUS = 1, tabs = talk.threads.size > 1 ? 1 : 0;
  const hasTalk = talk.current.exchanges.length > 0;
  const free = rows - STATUS - tabs - FIELD;
  const wanted = !hasTalk ? free - 3 : Math.round(rows * (isChatLarge ? 0.3 : 0.72));
  // The messages keep eight rows. A café that would be tiny is left out.
  const height = Math.min(wanted, free - (hasTalk ? 8 : 3));
  const columns = height < 8 || !hasCafe ? 0 : columnsFor(height);
  return { rows, columns, messages: free - (columns ? Math.min(height, Math.ceil((columns * HEIGHT) / WIDTH / 2)) : 0), canResize: hasTalk && hasCafe };
}

async function draw($, ui, view, columns) {
  await furnish($);
  return picture(ui, { scene, now: await everyone($, view), room, things, view, mainName: nameNow(), columns });
}

/** Brings the figures up to date, for the panel or the backdrop. @returns the time that they are in */
async function everyone($, view) {
  const now = await $.clock.now();
  const { gone, next } = scene.update(view.guests, now, view.working > 0);
  listen($, now);
  if (music.name && now - lastInput > MUSIC_ENDS) music.stop();
  for (const id of gone) if (id) cafe.left(id);
  nextMove?.cancel?.();
  // Someone who was called again on the way out comes back in.
  const soon = gone.some((id) => id && cafe.seatOf(id) >= 0) ? 50 : next;
  nextMove = soon === null ? null : $.clock.after(soon, () => redrawScene($));
  return now;
}

const ROOMS = [1, 2, 3, 4, 5, 6, 7, 8];
async function furnish($) {
  walls ??= await Promise.all(ROOMS.map((n) => $.fs.read(`${$.plugin.root}/assets/room-${n}.svg`)));
  room ??= walls.map(repaint);
  const theme = design().colours;
  if (things?.theme === theme) return;
  // What is not modelled is small enough as it is.
  const [back, front] = await Promise.all(Object.entries(thingsOf()).map(([side, { from, isModelled }]) => $.fs.read(`${$.plugin.root}/assets/${isModelled ? 'things' : 'small'}-${from}-${side}.svg`)));
  things = { theme, back, front };
}

/** The same drawings with less in them, so that all of the café can be one: each from the finest to the roughest, and one of the same step together. */
async function furnishSmall($) {
  const theme = design().colours;
  if (small?.theme === theme) return;
  const read = (name) => $.fs.read(`${$.plugin.root}/assets/small-${name}.svg`);
  const { back: outer, front: inner } = thingsOf();
  const [front, back, fine, ...walls] = await Promise.all([`${inner.from}-front`, `${outer.from}-back`, `${outer.from}-back${outer.hasFine ? '-fine' : ''}`, ...[1, 2, 3, 4].map((n) => `room-${n}`)].map(read));
  small = { theme, room: walls.map(repaint), things: { theme, back: [fine, fine, back], front } };
}

/** Makes a postcard of the café, for the user to show around. Where no panel is open a short note of the app says how it went. */
async function share($, isAsked = false) {
  if (isPicking) return;
  isPicking = true;
  const says = (text, seconds) => { say($, text, seconds); if (isAsked) announce($, text); };
  try {
    hasTools ||= await isHere($).catch(() => false);
    if (!hasTools) return void says(t('Postcards only work on Windows for now.'), 12);
    says(t('Taking the picture'), 90);
    await furnish($);
    const now = await $.clock.now();
    const { guests, waiting } = cafe.view();
    const name = standsThere(now);
    const thing = name && { name, svg: await stand($, `special-${name}`) };
    const light = design().mode === 'auto' ? (outside(now) === 'day' ? 'day' : 'night') : lights()[0];
    await capture($, page({ room, things, guests, now, isAwake: waiting > 0, light, thing }), PAGE);
    says(t('The picture is copied. Paste it anywhere. It is also saved in your pictures.'), 20);
  } catch (error) {
    says(`${t('The picture could not be taken')}: ${error.message}`, 12);
  } finally {
    isPicking = false;
  }
}

/** The user makes the café their own: `{ colours, hair, outfit, pet, fur, mode }` and so on, or some of them. */
async function redecorate($, choices) {
  const [before, look] = [{ ...design() }, hostKey()];
  const now = choose(choices);
  if (before.colours !== now.colours) room = null;
  if (look !== hostKey()) scene.meet(await $.clock.now());
  if (before.outfit !== now.outfit) scene.redress();
  redrawAll($);
  // The user's messages have the colours of the café, and the app its light or dark mode.
  if ((isBehind || isWaiting) && (before.colours !== now.colours || before.mode !== now.mode)) await wear($);
  else if (hasSound && before.colours !== now.colours) await sing($);
  await $.store.set('design', now).catch(() => {});
}

/** The record that played before the user went to the quiet table. */
let paused = null;
/** The user goes to the quiet table, or comes back from there: one lamp burns, and the café around it is dark, silent and still. Only the café, and nothing else on the computer. */
async function changeTable($) {
  sitQuietly(!isQuiet());
  // In the panel the drawings begin anew, without what moves in them or with it.
  if (!isBehind) scene.reset();
  if (isQuiet()) {
    paused = music.name;
    music.stop();
    says?.timer.cancel?.();
    says = null;
  } else if (paused) {
    play($, music, paused).catch(() => music.stop());
    paused = null;
  }
  if (isBehind || isWaiting) await wear($);
  else if (hasSound) await sing($);
  redrawAll($);
}

/** Does this session run in a terminal? There the café opens by itself once the user has asked for it. */
async function isTerminal($) {
  try {
    const all = await $.session.surfaces();
    return all.includes('terminal') && !all.includes('desktop');
  } catch {
    return false;
  }
}

async function openPane($, focus, view = '') {
  // Behind the conversation everybody goes on with what they do.
  if (!isBehind) scene.reset();
  [browsing, isOnlyDesign, still, wrongDay] = [view, false, null, ''];
  hasTools = await isHere($).catch(() => false);
  await catchUp($);
  try {
    isChatLarge = Boolean(await $.store.get('isChatLarge'));
    const messages = await $.session.messages();
    if (Array.isArray(messages)) talk.remember(messages);
  } catch {
    // Without them the panel begins with an empty chat.
  }
  await $.ui.open({ id: PANE, title: 'Core Caffe', rows: 30, columns: 70, ...(focus ? { focus: true } : {}) });
}

/** The café in pixels, two in a character. From then on it moves by itself. */
async function drawBlocks($, { Raster }, view, width, rows) {
  const now = await everyone($, view);
  const light = design().mode === 'auto' ? outside(now) : lights()[0];
  const size = sizeOf(width, rows);
  if (blocks?.key !== JSON.stringify([design(), light, size])) blocks = { key: JSON.stringify([design(), light, size]), isRunning: blocks?.isRunning ?? false, pixels: new Pixels(light, size) };
  blocks.names = view.guests.map((seen, seat) => (seat ? seen?.name : nameNow()));
  if (!blocks.isRunning) {
    blocks.isRunning = true;
    $.clock.after(FRAME_MS, () => step($));
  }
  blocks.cells = blocks.pixels.draw(scene, scene.at(now), { ...roundAbout(now), names: blocks.names });
  return Raster({ key: 'cafe', ...size, cells: blocks.cells });
}

/** What a terminal shows besides the people. Its lights go down in a few steps, so that it has less to write. */
function roundAbout(now) {
  const [since, steps] = [now / 1000 - cinema.since, 5];
  let down = isQuiet() ? 1 : cinema.isDark ? Math.min(1, Math.ceil((since / 6) * steps) / steps) : 0;
  if (moment) {
    const share = Math.min(1, (now - moment.start) / 1000 / moment.seconds);
    down = Math.max(down, Math.ceil((moment.isClosing ? share * 1.4 : 1 - share) * steps) / steps);
  }
  if (beans.break) down = Math.max(down, 0.7);
  return { dim: down, isQuiet: isQuiet(), special: standsThere(now), plays: Boolean(music.name), isRaining: weather === 'rain' };
}

/** What stands in the room today: that of a special day, or of the theme. */
const standsThere = (now) => (design().special === 'on' ? specialOn(now, birthday) : null) ?? colours().thing ?? null;

/** Shows the next moment, as long as the panel is there. */
async function step($) {
  const { pixels } = blocks;
  const now = await $.clock.now();
  const cells = pixels.draw(scene, scene.at(now), { ...roundAbout(now), names: blocks.names });
  // What has not changed is not written again.
  const { deny } = cells === blocks.cells ? {} : await $.ui.blit({ requestId: PANE, key: 'cafe', columns: pixels.columns, rows: pixels.rows, cells }).catch(() => ({ deny: 'gone' }));
  // A panel that has just changed its size takes no old frame, and the next drawing goes on.
  blocks.cells = deny ? null : cells;
  if (deny) blocks.isRunning = false;
  else $.clock.after(isCalm() ? 1000 : FRAME_MS, () => step($));
}

async function catchUp($) {
  day = (await $.store.get('day').catch(() => null)) ?? null;
}

/** No mod can ask the app for its light or dark mode. Without a choice of the user it sounds like the time of day. */
const soundLight = (now) => (design().mode === 'auto' ? (outside(now) === 'day' ? 'day' : 'night') : lights()[0]);
async function sound($) {
  heardLight = soundLight(await $.clock.now());
  return soundOf(design().colours, heardLight, weather === 'rain' && isRainy(design().colours));
}

/** The sounds alone, for the café in the panel. A theme with nothing in it is refused, so the quiet table has a silent one. @returns whether the app takes them */
const sing = async ($) => $.theme.set({ sound: isQuiet() ? SILENCE : await sound($) }).then(() => true, () => false);

/** Gives the app the look and the sounds of the café. @returns its answer, or null */
async function wear($) {
  // An app that knows no sounds or message styles may still know backdrops. At the quiet table there are no sounds.
  const { colors: _, ...plain } = theme();
  const heard = isQuiet() ? [] : [await sound($)];
  for (const look of [...heard.map((one) => ({ ...theme(), sound: one })), theme(), ...heard.map((one) => ({ ...plain, sound: one })), plain, { backdrop: { scene: SCENE } }]) {
    const set = await $.theme.set(look).catch((error) => { whyNot = String(error?.message ?? error); return null; });
    hasSound = Boolean(set && look.sound);
    if (set) {
      whyNot = set.reason ?? '';
      isDrawn = Boolean(set.isDrawn);
      return set;
    }
  }
  return null;
}

/** The café behind the conversation, as the app's window needs it. */
async function drawBehind($, e) {
  scene.drawnStill(true);
  await furnishSmall($);
  const now = await $.clock.now();
  day = today(day, now);
  const view = { ...cafe.view(), hasReceipt: isEvening(now) && day.jobs.length > 0 && !day.isSeen, isNew };
  viewport = steady(e.viewport, viewport, await isOpen($).catch(() => false));
  isWide = isWideWindow(viewport);
  scene.leaveRoom(isWide);
  await everyone($, view);
  lookOutside($, now);
  letDogIn($, view, now);
  const shot = lightsNow($, view, now);
  const ui = $.ui.resolve(e);
  scene.letWalk(Boolean(ui.Shader) && !isClose(shot.view));
  const name = standsThere(now);
  const [thing, player, cargo] = await Promise.all([name && `special-${name}`, 'record-player', truck && 'bean-truck'].map((file) => file && stand($, file)));
  const more = {
    weather, special: name && { name, svg: thing }, record: { svg: player, plays: Boolean(music.name) },
    says: says?.text, recipe, moment, ...larder(now), truck: truck && cargo, hasBill: Boolean(bill.last),
  };
  const tree = behind(ui, { scene, now, ...small, whole, view, mainName: nameNow(), viewport, shot, more });
  nextDrawing?.cancel?.();
  nextDrawing = Number.isFinite(whole.wakes) ? $.clock.after(Math.max(20, whole.wakes * 1000 - now + 20), () => redrawScene($)) : null;
  return tree;
}

/** Remembers on this computer only how the last drawing behind the conversation went, to find out why it is not seen. */
let isNoted = false;
async function note($, e, how) {
  isNoted = true;
  await $.store.set('lastBehind', { at: new Date(await $.clock.now()).toISOString(), how, viewport: e.viewport, surface: e.surface, size: whole.last.long, level: whole.last.level }).catch(() => {});
}

/** Why the app does not draw the café behind the conversation, in its own words. */
let whyNot = '';
/** Did the app say that a window draws it? */
let isDrawn = false;

/** Without the café behind the conversation the one in the panel moves again. */
async function liven($) {
  scene.drawnStill(false);
  scene.reset();
  await catchUp($);
}

/** Puts the café behind the conversation. False where nothing draws it, such as in a terminal. */
async function putBehind($) {
  scene.reset();
  whole.reset();
  await catchUp($);
  // Before the first drawing, which then has the board at the door already.
  await openCafe($, true);
  isSeen = isWaiting = false;
  // Without a window that draws it the app keeps it until there is one, also at the start of a session.
  isBehind = Boolean(await wear($));
  if (!isBehind) {
    await $.store.set('lastBehind', { at: new Date(await $.clock.now()).toISOString(), how: whyNot }).catch(() => {});
    await leaveBehind($);
  }
  redrawAll($);
  return isBehind;
}

/** Nothing is behind the conversation, and what was about to be said there is not said. */
async function leaveBehind($) {
  isBehind = false;
  moment?.timer.cancel?.();
  says?.timer.cancel?.();
  moment = says = null;
  await liven($);
}

const WAITS = 'The café opens behind the conversation as soon as this window is connected. Until then it is in the panel. If it stays there, close the Claude app and open it again.';
/** The window can be there a moment later. If it is not, the panel shows the café until it is. */
function waitForWindow($) {
  isSeen = false;
  connecting?.cancel?.();
  connecting = $.clock.after(CONNECTS_MS, async () => {
    connecting = null;
    if (isSeen || !(isBehind || isWaiting)) return;
    if (isBehind) await leaveBehind($);
    isWaiting = true;
    if (!(await isOpen($))) {
      await openPane($, false);
      isStandIn = true;
    }
    redrawAll($);
  });
}

/** The window is there: the café moves out of the panel to where it belongs. */
async function moveBehind($) {
  if (!isWaiting) return;
  [isWaiting, isBehind] = [false, true];
  scene.reset();
  whole.reset();
  if (isStandIn && (await isOpen($))) await $.ui.close({ id: PANE });
  isStandIn = false;
  await openCafe($, true);
  redrawAll($);
}

/** One of the drawings that are there at times. */
async function stand($, name) {
  return (stands[name] ??= await $.fs.read(`${$.plugin.root}/assets/small-${name}.svg`));
}

/** Brings the lights and the view up to date, and comes back when they change the next time. */
function lightsNow($, view, now) {
  const time = now / 1000;
  // Whoever comes or goes has light. A new drawing has all of it, so it goes on before that one comes.
  const isMoving = isBehind && (scene.ways.told > 0 || whole.noticed !== null);
  const next = cinema.update(time, {
    isWorking: view.working > 0,
    isHeld: design().cinema === 'off' || isMoving || view.waiting > 0 || hasDraft || isNew || Boolean(moment) || browsing === 'design',
  });
  nextShot?.cancel?.();
  nextShot = next === null ? null : $.clock.after(Math.max(20, (next - time) * 1000 + 20), () => redrawScene($));
  // During the break the light stays low, whatever the user does.
  return { view: viewNow(view), isDark: cinema.isDark || Boolean(beans.break), isDimming: cinema.isDimming(time), isLow: cinema.isDark, hasCup: cinema.hasCup, isCalled: view.waiting > 0 };
}
/** From where one sees the café: as the user wants it, but nobody who needs them is out of sight. */
function viewNow(view) {
  const wanted = design().view;
  if (!isClose(wanted)) return wanted;
  const isSeen = isWide && view.guests.every((seen, i) => !['waiting', 'failed'].includes(seen?.state) || isFree(placeOf(i), viewport, wanted));
  return isSeen ? wanted : 'whole';
}

/** The barista says something, for some seconds. At the quiet table only what the user `hasAsked` for. */
function tell($, text, seconds, hasAsked = false) {
  if (isQuiet() && !hasAsked) return;
  // Behind the conversation the words would be in the drawing, and everything stops for a moment when a new one comes, and again when they go.
  if (isBehind) return void announce($, text, { timeoutMs: seconds * 1000 });
  says?.timer.cancel?.();
  const mine = { text };
  mine.timer = $.clock.after(seconds * 1000, () => {
    if (says === mine) says = null;
    redraw($);
  });
  says = mine;
  redraw($);
}

/** Claude says what they do, in a note of the app. Nothing is drawn in the café for it. */
function speakUp($, view, now) {
  if (now < answersAt) return;
  answersAt = now + TALKS * 1000;
  const [first, ...rest] = answerOf(view, now, { target: ownStep?.target, since: turnSince, outcome, pause: larder(now).pause });
  announce($, `${nameNow()}: ${[first, ...rest].join(' · ')}`, { timeoutMs: TALKS * 1000 });
}
const isIn = ([left, top, right, bottom], x, y) => x >= left && x <= right && y >= top && y <= bottom;

/** The barista holds up how a coffee is made. Where no café is behind the conversation the panel shows it. */
async function showRecipe($, wanted) {
  recipe = wanted;
  if (!isBehind && !(await isOpen($))) await openPane($, false);
  redrawFor($);
}
function hideRecipe($) {
  recipe = null;
  redrawFor($);
}

/** Puts a record on, or with null stops the music. */
async function turnRecord($, name) {
  if (!isRecord(name)) music.stop();
  else {
    disc = name;
    play($, music, name).catch(() => music.stop());
    const hints = (await $.store.get('soundHints').catch(() => 0)) ?? 0;
    if (hints < 3) {
      await $.store.set('soundHints', hints + 1).catch(() => {});
      tell($, t('No music? Press the speaker at the top.'), 8);
    }
  }
  redrawFor($);
}

/** A name as it fits below a chair: in one line, and short. */
const shortened = (words) => [...`${words ?? ''}`.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 16).join('').trim();
async function setBirthday($, words) {
  const isEmpty = !words.trim();
  const found = birthdayOf(words);
  wrongDay = !found && !isEmpty ? t('Write the day and the month, such as 14.03') : '';
  if (wrongDay) return redrawPane($);
  birthday = found;
  await $.store.set('birthday', found ? found.join('.') : '').catch(() => {});
  return redrawFor($);
}

/** Looks for a place by its name. Only then, and for its weather afterwards, the café asks somebody else. */
async function findPlace($, words) {
  search = { words };
  try {
    const found = await placesNamed($, words, spoken());
    search = { words, found, problem: found.length ? '' : t('No such place found') };
  } catch {
    search = { words, problem: t('No such place found') };
  }
  redrawPane($);
}
async function setPlace($, found) {
  [place, lastWeather, search] = [found, null, {}];
  await $.store.set('place', found).catch(() => {});
  await $.store.set('weather', null).catch(() => {});
  nextWeather?.cancel?.();
  nextWeather = null;
  redrawFor($);
}

/** What the weather is, and when to look at it again. It is decoration, so nobody hears about a problem. */
function lookOutside($, now) {
  const before = weather;
  weather = place ? known(lastWeather, now) : hasShower(now) ? 'rain' : null;
  if (before !== weather && [before, weather].includes('rain') && hasSound) wear($).catch(() => {});
  if (nextWeather) return;
  const wait = place ? (lastWeather ? Math.max(0, FRESH - (now - lastWeather.at)) : 0) : untilShower(now);
  if (wait === null) return;
  nextWeather = $.clock.after(wait + 50, async () => {
    nextWeather = null;
    if (!isBehind && !blocks?.isRunning) return;
    if (place) {
      const time = await $.clock.now();
      // Another session may have asked in the meantime.
      const kept = (await $.store.get('weather').catch(() => null)) ?? null;
      const asked = place;
      const answer = kept && time - kept.at < FRESH && time >= kept.at ? kept : await weatherAt($, place, time).catch(() => null);
      if (asked !== place) return;
      if (answer) lastWeather = answer;
      // Without an answer the old one stays for a while, and the café asks again later.
      else lastWeather = { kind: known(lastWeather, time), at: time, isMissing: true };
      if (answer && answer !== kept) await $.store.set('weather', answer).catch(() => {});
    }
    redraw($);
  });
}

/** Once or twice on a day with rain, while everything is quiet, a wet dog comes in to get warm. */
function letDogIn($, view, now) {
  if (weather !== 'rain' || isCalm() || view.waiting || moment || recipe || hasDraft || now - lastInput < 20 * 1000) return;
  const date = new Date(now).toDateString();
  const today = dogs?.date === date ? dogs : { date, count: 0, last: -Infinity };
  if (today.count >= 2 || now - today.last < 3 * 60 * 60 * 1000) return;
  dogs = { date, count: today.count + 1, last: now };
  scene.letDogIn(now);
  $.store.set('dogs', dogs).catch(() => {});
  redraw($);
}

/** One short sound, if the café has any. At the quiet table it has none. */
function ring($, asset, gain) {
  if (hasSound && !isQuiet()) $.audio.play({ asset }, { gain }).catch(() => {});
}

/** Sounds of what happens: the street for a moment when the door opens, and the coffee machine. */
function listen($, now) {
  const heard = (name, asset, gain, seconds, delay = 0) => {
    if (now - (heardAt[name] ?? -Infinity) < seconds * 1000) return;
    heardAt[name] = now;
    if (delay) $.clock.after(delay * 1000, () => ring($, asset, gain));
    else ring($, asset, gain);
  };
  if (!hasSound || isCalm()) return;
  const opens = scene.doorOpens(now);
  if (opens !== null) heard('door', 'assets/door.wav', 0.3, 12, opens);
  if (scene.round?.isBusy) heard('machine', 'assets/machine.wav', 0.16, 150);
}

/**
 * The lamps come on one by one, and somebody turns the board at the door round. Everything else goes on meanwhile.
 * With `isOne` the café is one drawing, where the board and the first words come and go together.
 */
async function openCafe($, isOne = false) {
  const now = await $.clock.now();
  moment?.timer.cancel?.();
  moment = null;
  cinema.reset();
  const isLate = !isNew && now - ((await $.store.get('greetedAt').catch(() => 0)) ?? 0) > 4 * 60 * 60 * 1000;
  const isBirthday = design().special === 'on' && specialOn(now, birthday) === 'cake';
  const seconds = isBirthday ? 40 : 8;
  if (!isCalm()) begin($, { key: `open-${now}`, start: now, isClosing: false }, isOne && isLate ? seconds : OPENING, () => {});
  if (!isLate) return;
  await $.store.set('greetedAt', now).catch(() => {});
  const greeting = () => tell($, isBirthday ? t('Happy birthday!') : greetingAt(new Date(now).getHours()), seconds);
  if (isOne || isCalm()) return greeting();
  $.clock.after(OPENING * 1000, () => {
    if ((isBehind || blocks?.isRunning) && !isNew) greeting();
  });
}
const greetingAt = (hour) => {
  if (hour >= 5 && hour < 11) return t('Good morning! The first coffee is ready.');
  if (hour >= 11 && hour < 17) return t('Good to see you!');
  return hour >= 17 && hour < 22 ? t('Good evening!') : t('It is late. A herbal tea?');
};

/** The barista turns off the lights and waves, and then the café is gone. */
async function closeCafe($) {
  music.stop();
  const gone = async () => {
    hasSound = false;
    says = null;
    await $.theme.clear().catch(() => {});
  };
  if (isCalm()) return gone();
  const now = await $.clock.now();
  begin($, { key: `close-${now}`, start: now, isClosing: true }, CLOSING, () => (isBehind || isWaiting ? undefined : gone()));
  scene.greet('barista', now);
  return undefined;
}
function begin($, what, seconds, end) {
  moment?.timer.cancel?.();
  const mine = { ...what, seconds };
  moment = mine;
  mine.timer = $.clock.after(seconds * 1000, async () => {
    if (moment === mine) moment = null;
    await end();
    redraw($);
  });
  redraw($);
}

/** The barista says hello, once and for a while. */
async function greet($) {
  isNew = true;
  await $.store.set('isWelcomed', true);
  $.clock.after(WELCOME_MS, () => {
    isNew = false;
    redraw($);
  });
}

/** Puts a finished job on the receipt of the day. Another session may have added to it. */
async function record($, name) {
  if (!name) return;
  const now = await $.clock.now();
  day = finished(today(await $.store.get('day'), now), name, now);
  await $.store.set('day', day);
}

/** What the buttons and the field do. */
function actions($) {
  const then = (change) => (...args) => {
    change(...args);
    redrawFor($);
  };
  const latest = then(() => {
    browsing = '';
    for (const exchange of talk.current.exchanges) exchange.isWhole = false;
  });
  /** A longer or shorter panel begins at the top in some apps. What was pressed is where the user looks. */
  const stayAt = (key, block = 'nearest') => $.clock.after(STAY_MS, () => $.ui.scroll({ in: PANE, to: { key }, block }).catch(() => {}));
  return {
    resize: then(() => {
      isChatLarge = !isChatLarge;
      $.store.set('isChatLarge', isChatLarge).catch(() => {});
    }),
    browse: then(() => { browsing = 'all'; }),
    design: then(() => { browsing = 'design'; }),
    turnTo: (name) => {
      chosenPage = name;
      return redrawPane($);
    },
    // The panel is as long as before, and the user scrolls on at once: to take them to what they pressed would take them back.
    choose: (choices) => redecorate($, choices),
    done: () => {
      if (!isOnlyDesign) return latest();
      browsing = '';
      return $.ui.close({ id: PANE });
    },
    extras: {
      turnRecord: (name) => turnRecord($, name),
      setBirthday: (words) => setBirthday($, words),
      setName: (words) => {
        ownName = shortened(words);
        $.store.set('name', ownName).catch(() => {});
        return redrawAll($);
      },
      findPlace: (words) => findPlace($, words),
      setPlace: (found) => setPlace($, found),
    },
    receipt: then(() => {
      browsing = 'receipt';
      day = { ...day, isSeen: true };
      $.store.set('day', day).catch(() => {});
    }),
    latest,
    unfold: (exchange) => {
      exchange.isWhole = !exchange.isWhole;
      if (browsing !== 'all') browsing = exchange.isWhole ? 'answer' : '';
      redrawFor($);
      // The panel is longer or shorter now. Where it cannot scroll by itself, the user does.
      stayAt(`answer-${exchange.id}`, exchange.isWhole ? 'start' : 'nearest');
    },
    show: then((id) => {
      browsing = '';
      talk.show(id);
    }),
    close: then((id) => talk.close(id)),
    again: then((exchange) => {
      talk.again(exchange);
      send($, talk.open, exchange);
    }),
    draft: (value) => { drafts.set(talk.open, value); },
    send: then((value) => submit(value)),
    sendDraft: then(() => {
      submit(drafts.get(talk.open) ?? '');
      // Enter empties the field, this button does not.
      const thread = talk.current;
      thread.fields = (thread.fields ?? 0) + 1;
      $.ui.focus({ requestId: PANE, key: fieldKey(thread) }).catch(() => {});
    }),
    remove: then((photo) => {
      const thread = talk.current;
      thread.photos = thread.photos.filter((other) => other !== photo);
    }),
    pick: () => add(false),
    paste: () => add(true),
    share: () => share($, true),
    dictate: async () => {
      await $.ui.focus({ requestId: PANE, key: fieldKey(talk.current) }).catch(() => {});
      say($, t('Speak now, then press Enter. If nothing opened, press Win + H.'), 30);
      await dictate($).catch(() => say($, t('Speak now, then press Enter. If nothing opened, press Win + H.'), 30));
    },
  };

  function submit(value) {
    const text = value.trim();
    if (!text && !talk.current.photos.length) return;
    browsing = '';
    say($, '');
    drafts.delete(talk.open);
    send($, talk.open, talk.asked(talk.open, text));
  }

  /** Photos go to the tab where the button was pressed, also if another one is open by then. */
  async function add(isCopied) {
    const thread = talk.current;
    const most = MOST_PHOTOS - thread.photos.length;
    if (most <= 0) return say($, t('No more than {n} photos', { n: MOST_PHOTOS }));
    if (isPicking) return undefined;
    isPicking = true;
    say($, isCopied ? '' : t('Choose photos'), 600);
    try {
      const photos = await (isCopied ? paste($, most) : pick($, most));
      thread.photos = [...thread.photos, ...photos];
      return say($, isCopied && !photos.length ? t('No picture on the clipboard. Copy one first.') : '');
    } catch (error) {
      return say($, `${t('The photo could not be added')}: ${error.message}`, 12);
    } finally {
      isPicking = false;
    }
  }
}

/** Shows a line above the field for some seconds, or takes it away. */
function say($, text, seconds = 5) {
  notice?.timer?.cancel?.();
  const mine = text ? { text } : null;
  notice = mine;
  if (mine) {
    mine.timer = $.clock.after(seconds * 1000, () => {
      if (notice === mine) say($, '');
    });
  }
  redrawTalk($);
}
