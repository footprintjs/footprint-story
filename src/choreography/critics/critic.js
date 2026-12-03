/**
 * A choreography critic, the shape of footprint-story/human's (src/human/critics/contact.js):
 *
 *   { name, limit, idle, measure(input) → [{who, value, basis}, …] | null, finding(value, who, basis) → {level, message, fix} | null }
 *
 * `measure` (input, {count?}: a test's counter of box comparisons) reads the check's input (input.js · readCheck: a caller's own input is read first, a read one is not read
 * twice) and gives one entry per thing it judged — a label against a device, a route, a flight — or null when there was
 * nothing to judge, which reaches the check as `not run` with the critic's `idleFor(input)` words (its `idle`, unless its
 * reasons differ by input); a record with no marks at all is nothing to judge for every critic. A thing it could not
 * judge — a key word cut by the record's end — is never silently passed: it is a `note` finding, or, when nothing could be
 * judged, `not run`. `finding` turns one entry into
 * words — `message` naming the mark, `fix` in the author's own keys — or null when the value is within `limit`.
 *
 * WHY a list where a human critic gives one number: a move is one subject, a drawn record holds many (every label,
 * every route); one entry each keeps "which one, and how far over" in the record.
 */
import { readCheck } from '../input.js';
import { CHOREOGRAPHY } from '../numbers.js';

export function defineCritic({ name, limit, idle, idleFor = undefined, measure, finding }) {
  return Object.freeze({ name, limit, idle, finding,
    // why it did not run, for this input (a critic whose reasons differ gives idleFor; the rest say `idle`)
    idleFor: (input) => (idleFor ? idleFor(readCheck(input)) : idle),
    measure: (input, options = undefined) => {
    const read = readCheck(input);
    if (!read.drawn.some((f) => f.marks.length)) return null;   // the kit marks nothing: not run, never a pass (design §3)
    const got = measure(read, { count: options?.count });
    return got && got.length ? Object.freeze(got) : null;
  } });
}

/**
 * The findings a critic keeps whole, at most CHOREOGRAPHY.mostFindings, each the worst seen of its key; past them only
 * counted (`more`), so a frame of thousands of faults neither builds thousands of entries nor works out their fixes.
 * `offer(key, make)`: `make(was)` builds the entry (`was` the one kept, or null) and `worse(a, b)` says a beats b.
 * `closing(level)` is the entry that says how many more were found: {who: null, value: n, basis: {unlisted: n, level}}
 * (steps.js counts it with the closing finding's others of that level), or nothing when none were.
 */
export function keeper(worse, most = CHOREOGRAPHY.mostFindings.value) {
  const kept = new Map(), more = new Set();
  return {
    offer(key, make) {
      const was = kept.get(key);
      if (was) { const e = make(was); if (worse(e, was)) kept.set(key, e); return; }
      if (kept.size < most) kept.set(key, make(null)); else more.add(key);
    },
    has: (key) => kept.has(key) || more.has(key),
    isKept: (key) => kept.has(key),
    entries: () => [...kept.values()],
    more: () => more.size,
    closing: (level = 'warn') => (more.size ? [{ who: null, value: more.size, basis: { unlisted: more.size, level } }] : []),
  };
}

/** A warning: {level: 'warn', message, fix} (decision 7: drawn checks warn). */
export const warn = (message, fix) => Object.freeze({ level: 'warn', message, fix });
/** A note: something the critic could not judge, said so — {level: 'note', message, fix}. */
export const note = (message, fix) => Object.freeze({ level: 'note', message, fix });

/** Whether a mark is seen at all (an alpha of one 8-bit level or more). */
export const seen = (m) => m.alpha >= CHOREOGRAPHY.seen.value;
/** The safe area the plan narrowed, else StoryReel's. */
export const safeOf = (plan) => plan.safe ?? CHOREOGRAPHY.safe.value;

/** A number for each name, so a pair of names is one number: `number(a) * PAIR + number(b)` (a record's names are fewer
 *  than 2^22, CHOREOGRAPHY.mostAllMarks) — a key no name can collide with, and cheap to count by the million. */
export function namer() { const ids = new Map(); return (id) => ids.get(id) ?? (ids.set(id, ids.size), ids.size - 1); }
export const PAIR = 2 ** 22;

/**
 * A script critic (R10, round 2): the same shape, but it reads the script's lines and the glossary, never the drawing —
 * so a record with no marks does not stop it, and it can be judged with no drawn record at all (script.js · saidAgain,
 * oneName). `script: true` tells the check's steps so. Its input is already read (input.js or script.js).
 */
export function defineScriptCritic({ name, limit, idle, idleFor = undefined, measure, finding }) {
  return Object.freeze({ name, limit, idle, finding, script: true,
    idleFor: (input) => (idleFor ? idleFor(input) : idle),
    measure: (input, options = undefined) => {
      const got = measure(input, { count: options?.count });
      return got && got.length ? Object.freeze(got) : null;
    } });
}

/**
 * The entries a script critic lists, at most CHOREOGRAPHY.mostFindings of each level kept whole, the rest only counted —
 * so a script that says "the the the …" a hundred thousand times neither builds a hundred thousand entries nor words them.
 * `add(level, make)`: `make()` builds the entry, and is called only for one that is kept — so what a kept entry quotes
 * (a phrase cut from a caller's words) is never worked out for the hundred thousand that are only counted. `entries()`
 * gives the kept ones then a closing entry per level that had more ({who: null, value: n, basis: {unlisted: n, level}},
 * which the listing counts with the closing finding).
 */
export function capped(most = CHOREOGRAPHY.mostFindings.value) {
  const kept = { warn: 0, note: 0 }, more = { warn: 0, note: 0 }, out = [];
  return {
    add(level, make) { if (kept[level] < most) { kept[level] += 1; out.push(make()); } else more[level] += 1; },
    entries: () => [...out, ...['warn', 'note'].filter((l) => more[l]).map((l) => ({ who: null, value: more[l], basis: { unlisted: more[l], level: l } }))],
  };
}
