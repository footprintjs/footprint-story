/**
 * The script checks on their own (R10, round 2): a film's script, judged before any voice is recorded — no drawn record
 * needed. The same critics checkChoreography runs when it is handed `lines`, listed by the same rule (judge.js).
 *
 *   saidAgain(lines, { window?, least?, rules? })   → {findings, notRun, measures}   the same run of words said again
 *   oneName(lines, glossary, { rules? })            → {findings, notRun, measures}   a thing called by a name not its own
 *
 *   lines     [{id?, text, at?, words?, slots?}] (lines.js)
 *   window    seconds, above 0 and at most 600 (CHOREOGRAPHY.saidAgainWindow, 8, unless given)
 *   least     a whole number of words, 2 to 32 (CHOREOGRAPHY.saidAgainLeast, 3, unless given)
 *   rules     the strategy the voice says the lines by (footprint-story · autoRules(…)); the library's defaults unless given
 *   glossary  {thing: [name, …]} or {thing: {names: [name, …], not: [name, …]}} (glossary.js)
 *
 * The result has checkChoreography's shape, for the one critic: findings in words with their fix, `notRun` with the true
 * reason when there was nothing to judge, and the measures. Bad input is refused naming the line and the field.
 */
import { readLines } from './lines.js';
import { readGlossary } from './glossary.js';
import { namesOf } from './names.js';
import { DEFAULT_RULES } from './said.js';
import { judgeCritic } from './judge.js';
import { saidAgainCritic } from './critics/saidAgain.js';
import { oneNameCritic } from './critics/oneName.js';
import { asRead } from './input.js';
import { refuse, shown, isRecord, onlyKeys, stored, readNumber, guarded, deepFreeze } from './read.js';
import { CHOREOGRAPHY } from './numbers.js';

/** The longest window, and the run's bounds. Ours: a window past ten minutes is not "again"; 2 words is the least that is a
 *  phrase (one word said again is a name, not a wording fault) and 32 keeps the search's cost (repeats.js) small. */
export const SAID_BOUNDS = Object.freeze({ window: 600, least: [2, 32] });

function readOptions(options, keys, who) {
  if (options === undefined || options === null) return {};
  if (!isRecord(options)) refuse(`${who}'s options are {${keys.join(', ')}}, every key optional — not ${shown(options)}`);
  onlyKeys(options, keys, who);   // "saidAgain takes window, least, rules — not …"
  const out = Object.fromEntries(keys.map((k) => [k, stored(options, k, `${who}'s ${k}`)]));
  if (out.rules !== undefined && !(isRecord(out.rules) && typeof stored(out.rules, 'apply', `${who}'s rules.apply`) === 'function')) refuse(`${who}'s rules are a strategy {name, apply(pieces)}, as footprint-story · autoRules(…) makes — not ${shown(out.rules)}`);
  return out;
}

/** One critic's result, in checkChoreography's shape. */
function resultOf(critic, input) {
  const { measures, findings, notRun } = judgeCritic(critic, input);
  return deepFreeze(structuredClone({ findings, notRun: notRun === null ? [] : [{ critic: critic.name, message: notRun }], measures: { [critic.name]: measures } }));
}

/** The same run of `least` or more words spoken again within `window` seconds (see the module's header). */
export function saidAgain(lines, options = undefined) {
  const input = guarded('saidAgain', () => {
    const o = readOptions(options, ['window', 'least', 'rules'], 'saidAgain');
    const window = o.window === undefined ? CHOREOGRAPHY.saidAgainWindow.value : readNumber(o.window, 'saidAgain\'s window, in seconds,', { lo: 0, above: true, hi: SAID_BOUNDS.window });
    const [lo, hi] = SAID_BOUNDS.least, least = o.least === undefined ? CHOREOGRAPHY.saidAgainLeast.value : o.least;
    if (!(Number.isInteger(least) && least >= lo && least <= hi)) refuse(`saidAgain's least is a whole number of words from ${lo} to ${hi} — not ${shown(least)}`);
    return asRead({ lines: readLines(lines, 'lines', o.rules ?? DEFAULT_RULES), said: Object.freeze({ window, least }) });
  });
  return resultOf(saidAgainCritic, input);
}

/** A thing called by a name on its not-list, a name two things share, a thing never named (see the module's header). */
export function oneName(lines, glossary, options = undefined) {
  const input = guarded('oneName', () => {
    const o = readOptions(options, ['rules'], 'oneName'), rules = o.rules ?? DEFAULT_RULES;
    const read = asRead({ lines: lines === undefined || lines === null ? null : readLines(lines, 'lines', rules), glossary: guarded('the glossary', () => readGlossary(glossary)) });
    if (read.glossary) namesOf(read.glossary, rules);   // every name said, or refused, before judging
    return read;
  });
  return resultOf(oneNameCritic, input);
}
