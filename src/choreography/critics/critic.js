/**
 * A choreography critic, the shape of footprint-story/human's (src/human/critics/contact.js):
 *
 *   { name, limit, idle, measure(input) → [{who, value, basis}, …] | null, finding(value, who, basis) → {level, message, fix} | null }
 *
 * `measure` reads the check's input (input.js · readCheck: a caller's own input is read first, a read one is not read
 * twice) and gives one entry per thing it judged — a label against a device, a route, a flight — or null when there was
 * nothing to judge, which reaches the check as `not run` with the critic's `idle` words; a record with no marks at all
 * is nothing to judge for every critic. `finding` turns one entry into
 * words — `message` naming the mark, `fix` in the author's own keys — or null when the value is within `limit`.
 *
 * WHY a list where a human critic gives one number: a move is one subject, a drawn record holds many (every label,
 * every route); one entry each keeps "which one, and how far over" in the record.
 */
import { readCheck } from '../input.js';
import { CHOREOGRAPHY } from '../numbers.js';

export function defineCritic({ name, limit, idle, measure, finding }) {
  return Object.freeze({ name, limit, idle, finding, measure: (input) => {
    const read = readCheck(input);
    if (!read.drawn.some((f) => f.marks.length)) return null;   // the kit marks nothing: not run, never a pass (design §3)
    const got = measure(read);
    return got && got.length ? Object.freeze(got) : null;
  } });
}

/** A warning: {level: 'warn', message, fix} (decision 7: drawn checks warn). */
export const warn = (message, fix) => Object.freeze({ level: 'warn', message, fix });

/** Whether a mark is seen at all (an alpha of one 8-bit level or more). */
export const seen = (m) => m.alpha >= CHOREOGRAPHY.seen.value;
/** The safe area the plan narrowed, else StoryReel's. */
export const safeOf = (plan) => plan.safe ?? CHOREOGRAPHY.safe.value;
