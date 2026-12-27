// What the work has cost in tokens, as the API itself reports it. Nothing here is an estimate.

import { spoken } from './language.js';

/** The tokens that are new in a request: what was sent, what was kept for later and what came back. */
const fresh = (usage) => (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.output_tokens ?? 0);

const EMPTY = () => ({ fresh: 0, helpers: 0, again: 0 });

export class Bill {
  /** Of the job that runs, of the last one, and of all since the session began. `again` was read from the cache, which costs much less. */
  job = EMPTY();
  last = null;
  session = EMPTY();

  begin() {
    this.job = EMPTY();
    this.last = null;
  }

  /** @param isHelper whether somebody else than the main conversation used them */
  add(usage, isHelper = false) {
    if (!usage) return;
    for (const sum of [this.job, this.session]) {
      sum.fresh += fresh(usage);
      if (isHelper) sum.helpers += fresh(usage);
      sum.again += usage.cache_read_input_tokens ?? 0;
    }
    // Someone who finishes after Claude has answered still belongs to that job.
    if (this.last) this.last = { ...this.job };
  }

  /** Claude has stopped: the bill can be written. */
  close() {
    this.last = this.job.fresh ? { ...this.job } : null;
  }
}

/** Languages whose short form can be misread: in Turkish `B` is a thousand or a billion. */
const WRITTEN_OUT = new Set(['tr']);
/** A number as short as the language of the café writes it, such as 42K. */
export function short(number) {
  try {
    return new Intl.NumberFormat(spoken(), { notation: 'compact', compactDisplay: WRITTEN_OUT.has(spoken()) ? 'long' : 'short', ...(number < 1e4 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: number < 1e6 ? 0 : 1 }) }).format(number);
  } catch {
    return number < 1000 ? `${number}` : `${Math.round(number / 1000)}K`;
  }
}
