// Other AIs that Claude calls for help, through their own command lines or MCP servers.
// They come into the café while such a call runs. Nothing is read but the call itself.

// The agent of Cursor is Grok Build since the end of 2026, and answers to both names.
const CURSOR = { skin: '#e2ab80', hair: '#4a2f22', shirt: '#f7f0e2', cap: '#33363f' };

export const VISITORS = {
  gpt: { name: 'GPT', look: { skin: '#e2ab80', hair: '#23262b', shirt: '#2f9a80', cap: '#1f6f5e' } },
  gemini: { name: 'Gemini', look: { skin: '#f0bd94', hair: '#6e3a20', shirt: '#8e7be0', phones: '#f4c64e' } },
  deepseek: { name: 'DeepSeek', look: { skin: '#c98d62', hair: '#1f2433', shirt: '#4a7df0', cap: '#2f54c4' } },
  kimi: { name: 'Kimi', look: { skin: '#f0c7a2', hair: '#1d2340', shirt: '#2f3654', band: '#f3ead8' } },
  copilot: { name: 'Copilot', look: { skin: '#f0c7a2', hair: '#a8693a', shirt: '#33363f', phones: '#b7a3dc' } },
  cursor: { name: 'Cursor', look: CURSOR },
  grok: { name: 'Grok', look: CURSOR },
};
/** Everybody who looks different, in the order of the tables in hooks/life.ts. */
export const VISITOR_LOOKS = [...new Set(Object.values(VISITORS).map(({ look }) => look))];

/** Whose model this is, by a part of its name. */
const MODELS = [['gpt', /codex|openai|\bgpt/i], ['gemini', /gemini/i], ['deepseek', /deepseek|\bdsh\b/i], ['kimi', /kimi|moonshot/i], ['copilot', /copilot/i], ['cursor', /cursor/i], ['grok', /grok|\bxai\b/i]];
const ownerOf = (name) => MODELS.find(([, pattern]) => pattern.test(name))?.[0];

/** Does the first word after the program show that it does something else than ask the AI? */
const isNot = (others) => (rest) => !new RegExp(`^(?:${others}|help|update|upgrade|doctor|--version|-[vV]|--help|-h)(?=\\s|[;&|]|$)`).test(rest);
/** Without one of these options the program would talk to the user. */
const PRINTS = /(?:^|\s)(?:-p|--print|--prompt|--single)(?=[\s=]|$)/, HELPS = /(?:^|\s)(?:--help|-h|--version)(?=\s|$)/;
const isPrinted = (rest) => PRINTS.test(rest) && !HELPS.test(rest.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, ''));
/** The programs that ask an AI something, and with which words behind them they do. */
const PROGRAMS = {
  codex: { who: 'gpt', asks: isNot('login|logout|mcp|mcp-server|app-server|app|completion|features|debug|sandbox|apply|a|cloud|plugin') },
  gemini: { who: 'gemini', asks: isNot('extensions|mcp|skills|hooks|-l|--list-extensions|--list-sessions|--delete-session') },
  kimi: { who: 'kimi', asks: isNot('login|logout|mcp|acp|web|server|app|info|term|vis|export|migrate|import-sessions|install-desktop|install-app|provider|plugin') },
  'kimi-cli': { who: 'kimi', asks: isNot('login|logout|mcp|acp|web|info|term|vis|export|plugin') },
  // DeepSeek's own program, and one that others have made
  dsh: { who: 'deepseek', asks: (rest) => /(?:^|\s)headless(?=\s|$)/.test(rest) && !/(?:^|\s)(?:--help|-h)(?=\s|$)/.test(rest) },
  deepseek: { who: 'deepseek', asks: (rest) => /^(?:exec\s|(?:.*\s)?(?:-p|--prompt)\s)/.test(rest) },
  // DeepSeek on the user's own computer
  ollama: { who: 'deepseek', asks: (rest) => /^run\s+(?:-\S+\s+)*\S*deepseek/i.test(rest) },
  copilot: { who: 'copilot', asks: isPrinted },
  'cursor-agent': { who: 'cursor', asks: isPrinted },
  // Others have a program with this name, too. This one gets a question.
  agent: { who: 'cursor', asks: (rest) => isPrinted(rest) && Boolean(asked(rest)) },
  grok: { who: 'grok', asks: isPrinted },
};
const PROGRAM = new RegExp(`(^|[;&|(\\n]|/c\\s)\\s*(?:\\w+=\\S*\\s+|(?:nohup|time|call|npx|bunx|uvx|-y|--yes|gh|timeout\\s+\\S+)\\s+|&\\s*)*["']?(?:[^\\s"';|&()]*[\\\\/])?(${Object.keys(PROGRAMS).join('|')}|gemini-cli)(?:@[\\w.-]+)?(?:\\.cmd|\\.exe|\\.ps1)?["']?(?=\\s|$)([^\\n]*)`, 'g');
/** The plugin that OpenAI made for Claude Code runs Codex through a script of its own. */
const PLUGIN = /codex-companion\.mjs["']?\s+(?:task|review|adversarial-review)\b([^\n]*)/;

/** The longest text between quotes is what the AI was asked. */
function asked(words) {
  const quoted = [...words.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'/g)].map(([, a, b]) => (a ?? b).replace(/\\(["\\$`])/g, '$1').trim());
  const longest = quoted.sort((a, b) => b.length - a.length)[0] ?? '';
  // One word is a setting, and what begins with $ is a name for something else.
  return /\s/.test(longest) && !longest.startsWith('$') ? longest : '';
}

/**
 * Who comes along with a call of a tool, and what they were asked.
 * @param e the event of the call: the tool, and its arguments beside it
 * @returns {{ who: keyof typeof VISITORS, task: string } | null}
 */
export function visitorOf(e) {
  if (e.tool.startsWith('mcp__')) {
    const [, server, name = ''] = e.tool.split('__');
    // Some servers pass a question on to the model that the call names.
    const who = ownerOf(server) ?? (typeof e.model === 'string' ? ownerOf(e.model) : undefined);
    if (!who || /status|list|cancel|config|help|ping|version/i.test(name)) return null;
    return { who, task: [e.prompt, e.task, e.message, e.question].find((words) => typeof words === 'string') ?? '' };
  }
  if ((e.tool !== 'Bash' && e.tool !== 'PowerShell') || typeof e.command !== 'string') return null;
  // Claude's own words for the command are shorter than the question.
  const words = typeof e.description === 'string' ? e.description : '';
  const plugin = PLUGIN.exec(e.command);
  if (plugin) return { who: 'gpt', task: words || asked(plugin[1]) };
  // What a command writes or passes on as a text of several lines is no command.
  const command = e.command.replace(/@(['"])\r?\n[\s\S]*?\n\1@/g, "''").replace(/(<<-?\s*(["']?)(\w+)\2[^\n]*)\n[\s\S]*?\n\s*\3(?=\s|$)/g, '$1');
  for (const [, before, program, after] of command.matchAll(PROGRAM)) {
    const { who, asks } = PROGRAMS[program === 'gemini-cli' ? 'gemini' : program];
    const rest = after.trim();
    // Without any words it would talk to the user, unless something is passed on to it.
    if (rest ? asks(rest) : before === '|') return { who, task: words || asked(rest) };
  }
  return null;
}
