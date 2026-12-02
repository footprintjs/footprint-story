/**
 * The check, as named, pure steps in one list, run in order — the shape of the map's and the intent decider's steps
 * (src/isometric/mapSteps.js, src/human/intents/steps.js). checkChoreography runs the list here, synchronously;
 * footprint-story/choreographyflow runs the same list as a footprintjs chart, so a check leaves a record of what each
 * critic read and found.
 *
 *   checkChoreography({drawn, plan?, framings?, glossary?, lines?})
 *     → {findings: [{critic, who, level, message, fix}], notRun: [{critic, message}], measures: {critic: [{who, value, basis}] | null}}
 *   CHECK_STEPS → [{name, about, reads, writes, run(state, held)}, …]:  read → quiet-stage → … → rests → said-again → one-name → collect
 *
 * `held` is the check's input as read (input.js · readCheck): the drawn record is handed to each step beside the state,
 * never put in it — a film's frames are megabytes, and the record keeps what must be explained, not what was handed in
 * (the mapflow precedent: src/mapflow/README.md). So the `read` step writes `drawn` as a summary — how many frames and
 * marks, its first and last time, and a digest (FNV-1a over its JSON, src/seed/seeded.js) that names the very record
 * judged — and the plan, the framings, the glossary and the lines whole. Each drawn critic's step reads `drawn`, `plan`
 * and `framings`, each script critic's (R10, round 2) `lines` and `glossary` (its record keeps them), and each
 * writes its own key: {measures, findings, notRun}. `collect` reads the twelve keys and writes the result. A record with
 * no marks gives `not run: the kit marks nothing (owned(…))` from every drawn critic, never a pass; the script critics
 * judge the lines whatever the record holds.
 */
import { CHOREOGRAPHY_CRITICS, SCRIPT_CRITICS, ALL_CRITICS } from './critics/all.js';
import { readCheck, asRead } from './input.js';
import { judgeCritic } from './judge.js';
import { fnv1a } from '../seed/seeded.js';
import { deepFreeze } from './read.js';

export const NOTHING_MARKED = 'not run: the kit marks nothing (owned(…))';

/** The drawn record as the record keeps it: counts, its times, and the digest of the whole. */
function drawnSummary(frames) {
  let h, marks = 0;
  for (const f of frames) { h = fnv1a(JSON.stringify(f), h); marks += f.marks.length; }
  return { frames: frames.length, marks, from: frames[0]?.t ?? null, to: frames.at(-1)?.t ?? null, digest: `fnv1a32:${(h ?? fnv1a('')).toString(16).padStart(8, '0')}` };
}

/**
 * One critic over the check (judge.js · judgeCritic lists its findings). A drawn critic over a record with no marks is
 * not run, never passed; a script critic reads the lines and the glossary, not the drawing, and is judged whatever the
 * record holds.
 */
function judge(critic, state, held) {
  if (!critic.script && !state.drawn.marks) return { measures: null, findings: [], notRun: NOTHING_MARKED };
  return judgeCritic(critic, asRead({ drawn: held.drawn, plan: state.plan, framings: state.framings, glossary: held.glossary, lines: held.lines }));
}

export const CHECK_STEPS = Object.freeze([
  Object.freeze({ name: 'read', about: 'the drawn record (as a summary and its digest), the plan, the framings, the glossary and the script\'s lines, read', reads: Object.freeze([]), writes: Object.freeze(['drawn', 'plan', 'framings', 'glossary', 'lines']),
    run: (_, held) => ({ drawn: drawnSummary(held.drawn), plan: held.plan, framings: held.framings, glossary: held.glossary, lines: held.lines }) }),
  ...CHOREOGRAPHY_CRITICS.map((critic) => Object.freeze({ name: critic.name, about: `the ${critic.name} critic: what it measured, its findings in words, or why it did not run`, reads: Object.freeze(['drawn', 'plan', 'framings']), writes: Object.freeze([critic.name]),
    run: (state, held) => ({ [critic.name]: judge(critic, state, held) }) })),
  ...SCRIPT_CRITICS.map((critic) => Object.freeze({ name: critic.name, about: `the ${critic.name} critic over the script's lines: what it measured, its findings in words, or why it did not run`, reads: Object.freeze(['lines', 'glossary']), writes: Object.freeze([critic.name]),
    run: (state, held) => ({ [critic.name]: judge(critic, state, held) }) })),
  Object.freeze({ name: 'collect', about: 'every critic\'s findings in order, the critics that did not run, and their measures', reads: Object.freeze(ALL_CRITICS.map((c) => c.name)), writes: Object.freeze(['findings', 'notRun', 'measures']),
    run: (state) => ({
      findings: ALL_CRITICS.flatMap((c) => state[c.name].findings),
      notRun: ALL_CRITICS.filter((c) => state[c.name].notRun !== null).map((c) => ({ critic: c.name, message: state[c.name].notRun })),
      measures: Object.fromEntries(ALL_CRITICS.map((c) => [c.name, state[c.name].measures])),
    }) }),
]);

/** The keys a step is handed: only those it names. */
export const pick = (state, keys) => Object.fromEntries(keys.map((k) => [k, state[k]]));

/** The check, run: every step in order over the read input (see the module's header). Frozen plain data. */
export function checkChoreography(input) {
  const held = readCheck(input), state = {};
  for (const step of CHECK_STEPS) Object.assign(state, step.run(pick(state, step.reads), held));
  return deepFreeze(structuredClone(pick(state, ['findings', 'notRun', 'measures'])));
}
