// What Claude in the café says when the user presses on them: what they do, how the last job
// ended, or what they need. The app shows it as a short note. A bubble in the café would need a
// second drawing there, and then the app stops everything that moves.

import { t } from './language.js';
import { took } from './rows.js';
import { shorten } from './talk.js';
import { timeOn } from './team.js';

/** For how many seconds the note stays. Until then another press brings no second one. */
export const TALKS = 8;

const STEPS = [
  [/^(Read|Glob|Grep|LS|NotebookRead)$/, () => t('I am reading files')],
  [/^(Edit|MultiEdit|Write|NotebookEdit)$/, () => t('I am writing files')],
  [/^(Bash|BashOutput|PowerShell|KillShell)$/, () => t('I am running a command')],
  [/^Web(Fetch|Search)$/, () => t('I am searching the web')],
  [/^(Agent|Task)$/, () => t('I am working with a helper')],
];
const doing = (tool) => (tool ? (STEPS.find(([names]) => names.test(tool))?.[1] ?? (() => t('I am working on it')))() : t('I am thinking'));

/**
 * The sentence, and what stands small below it.
 * @param view see `Cafe.view`
 * @param more the `target` of the step, `since` when the job goes on in milliseconds, how the last one ended as in
 *   `outcome` of hooks/register.js, and the `pause` at the usage limit as `{ words, time }`
 */
export function answerOf(view, now, { target = '', since = null, outcome = null, pause = null } = {}) {
  const [me, ...others] = view.guests;
  const isWorking = me.state === 'thinking' || me.state === 'tool';
  const helpers = view.working - (isWorking ? 1 : 0);
  const team = helpers > 0 ? [t('Helpers: {n}', { n: helpers })] : [];
  if (me.state === 'waiting') return [me.isQuestion ? t('I have a question for you') : t('I need your permission'), ...(target && !me.isQuestion ? [target] : []), ...team];
  const asks = others.find((one) => one?.state === 'waiting');
  if (asks) return [t('Waits for you'), asks.name || t('Helper')];
  if (pause) return [pause.words, pause.time];
  if (isWorking) {
    const passed = since === null ? 0 : timeOn({ since }, now);
    const long = [...(passed ? [took(passed)] : []), ...team].join(' · ');
    return [doing(me.tool), ...(me.tool && target ? [target] : []), ...(long ? [long] : [])];
  }
  if (helpers > 0) return [t('Waiting for the helpers'), ...team];
  const last = me.state === 'failed' ? t('Something went wrong') : outcome === 'cut' ? t('Stopped halfway.') : outcome === 'good' && me.task ? `✓ ${shorten(me.task, 60)}` : '';
  return [t('I am having my coffee. What is next?'), ...(last ? [last] : [])];
}
