// Who is in the café and what they work on. No drawing and no Claude Code API here.

/** Seat 0 belongs to the main conversation, the others to subagents, in this order: the first one is next to the door and shows in any window, and the last ones lie behind the conversation. */
const FOR_AGENTS = [2, 3, 1, 5, 4];
export const SEATS = FOR_AGENTS.length + 1;

/** @typedef {'idle'|'thinking'|'tool'|'waiting'|'done'|'failed'} State */

export class Cafe {
  constructor() {
    this.main = newAgent('', 0);
    /** @type {Map<string, ReturnType<typeof newAgent>>} */
    this.agents = new Map();
    /** The seat that everybody had who has been here, by id. */
    this.places = new Map();
  }

  /** No id means the main conversation. A subagent seen for the first time takes a seat, and keeps it until it goes home. */
  agent(id) {
    if (!id) return this.main;
    if (!this.agents.has(id)) this.sit(newAgent(id, -1));
    return this.agents.get(id);
  }

  /** The same, but nobody comes in for that: what ends late does not call anybody back who has gone home. */
  known(id) {
    return id ? this.agents.get(id) : this.main;
  }

  /** Whoever comes back sits where they sat before, if nobody else does now. */
  sit(agent) {
    const last = this.places.get(agent.id);
    agent.seat = this.isFree(last) ? last : FOR_AGENTS.find((seat) => this.isFree(seat)) ?? -1;
    this.agents.set(agent.id, agent);
    if (agent.seat > 0) this.places.set(agent.id, agent.seat);
  }

  isFree(seat) {
    return seat > 0 && ![...this.agents.values()].some((agent) => agent.seat === seat);
  }

  spawned(id, name, task) {
    const agent = this.agent(id);
    Object.assign(agent, { name, task });
    if (agent.state === 'idle') agent.state = 'thinking';
  }

  /** Claude calls another AI for help. It comes in, or goes on if it is still here. */
  visitorCalled(who, { name, look }, call, task) {
    const agent = this.agent(who);
    Object.assign(agent, { name, look, task: task || agent.task });
    agent.calls.set(call, { tool: who, isWaiting: false, isQuestion: false });
    settle(agent);
  }

  /** The other AI has answered. It stays a while, because Claude often asks again. */
  visitorAnswered(who, call) {
    const agent = this.agents.get(who);
    if (agent?.calls.delete(call) && !agent.calls.size) agent.state = 'idle';
  }

  /** @returns whether the visitor goes home now */
  visitorLeaves(who) {
    const agent = this.agents.get(who);
    if (agent?.state !== 'idle') return false;
    agent.state = 'done';
    return true;
  }

  /** A subagent that has finished goes home, unless it was woken again. Whoever waits takes the seat. */
  left(id) {
    const agent = this.agents.get(id);
    if (!agent || !isOver(agent)) return;
    this.agents.delete(id);
    const next = [...this.agents.values()].find((a) => a.seat < 0 && !isOver(a));
    if (next) this.sit(next);
  }

  turnStarted(id, text) {
    const agent = this.agent(id);
    agent.calls.clear();
    agent.isOnBreak = false;
    agent.state = 'thinking';
    // Texts that start with a tag are notices from Claude Code, not questions.
    if (text && !text.startsWith('<') && (!id || !agent.task)) agent.task = text;
  }

  turnEnded(id, reason) {
    const agent = this.known(id);
    if (!agent) return;
    agent.calls.clear();
    agent.state = { answer: 'done', aborted: id ? 'done' : 'idle' }[reason] ?? 'failed';
  }

  /** Nothing goes on until the usage limit renews. Whoever was stopped by it stays, closes the laptop and waits. */
  takesBreak() {
    for (const agent of [this.main, ...this.agents.values()]) {
      if (agent.state !== 'failed') continue;
      agent.state = 'idle';
      agent.isOnBreak = true;
    }
  }

  /** The break is over. @returns the ids of those who go home now */
  breakEnds() {
    const waiting = [...this.agents.values()].filter((agent) => agent.isOnBreak && agent.state === 'idle');
    for (const agent of waiting) agent.state = 'done';
    for (const agent of [this.main, ...this.agents.values()]) agent.isOnBreak = false;
    return waiting.map(({ id }) => id);
  }

  /** @param {boolean} needsUser whether the call itself is a question to the user */
  toolStarted(id, call, tool, needsUser) {
    const agent = this.agent(id);
    agent.calls.set(call, { tool, isWaiting: needsUser, isQuestion: needsUser });
    settle(agent);
  }

  /** The hook that reports a permission dialog names the tool, not the call. */
  permissionAsked(id, tool) {
    const agent = this.known(id);
    if (!agent) return;
    const call = [...agent.calls.values()].find((c) => c.tool === tool && !c.isWaiting);
    if (call) call.isWaiting = true;
    settle(agent);
  }

  /** Permission was given and the tool is running now. */
  toolRunning(id, call) {
    const agent = this.known(id);
    if (!agent || isOver(agent)) return;
    const open = agent.calls.get(call);
    if (open) open.isWaiting = false;
    settle(agent);
  }

  toolFinished(id, call) {
    const agent = this.known(id);
    if (agent?.calls.delete(call)) settle(agent);
  }

  /** What to draw: one entry per seat, null where no agent sits. */
  view() {
    const everyone = [this.main, ...this.agents.values()];
    const guests = Array.from({ length: SEATS }, (_, seat) => {
      const agent = everyone.find((a) => a.seat === seat);
      return agent ? describe(agent) : null;
    });
    const states = everyone.map(({ state }) => state);
    return {
      guests,
      working: states.filter((s) => s === 'thinking' || s === 'tool').length,
      waiting: states.filter((s) => s === 'waiting').length,
      standing: everyone.filter((a) => a.seat < 0 && !isOver(a)).length,
    };
  }

  seatOf(id) {
    return this.agents.get(id)?.seat ?? -1;
  }

  /** What one agent does now, or null if it is not here any more. */
  doing(id) {
    const agent = id ? this.agents.get(id) : this.main;
    return agent ? describe(agent) : null;
  }
}

function newAgent(id, seat) {
  return { id, seat, name: '', task: '', look: null, state: /** @type {State} */ ('idle'), calls: new Map() };
}

/** What the work with a tool looks like. */
const KINDS = [
  [/^(Read|Grep|Glob|LS|NotebookRead)$/, 'read'],
  [/^(Bash|PowerShell|BashOutput|TaskOutput|Agent|Task)$/, 'run'],
  [/^(WebSearch|WebFetch|ToolSearch)$/, 'search'],
];

const isOver = (agent) => agent.state === 'done' || agent.state === 'failed';

function settle(agent) {
  const calls = [...agent.calls.values()];
  agent.state = calls.some((c) => c.isWaiting) ? 'waiting' : calls.length ? 'tool' : 'thinking';
}

function describe({ id, name, task, look, state, calls, isOnBreak }) {
  const open = [...calls.values()];
  const call = open.find((c) => c.isWaiting) ?? open.at(-1);
  // Whoever has a look of their own is another AI, and Claude waits for its answer.
  const kind = !call ? 'think' : look ? 'run' : KINDS.find(([names]) => names.test(call.tool))?.[1] ?? 'write';
  const pose = state === 'thinking' || state === 'tool' ? 'work' : state === 'idle' && isOnBreak ? 'pause' : state;
  return { id, name, task, look, state, pose, kind, tool: call?.tool ?? '', isQuestion: Boolean(call?.isQuestion) };
}
