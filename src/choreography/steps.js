/**
 * The check, as named, pure steps in one list, run in order — the shape of the map's and the intent decider's steps
 * (src/isometric/mapSteps.js, src/human/intents/steps.js). checkChoreography runs the list here, synchronously;
 * footprint-story/choreographyflow runs the same list as a footprintjs chart, so a check leaves a record of what each
 * critic read and found.
 *
 *   checkChoreography({drawn, plan?, framings?, glossary?})
 *     → {findings: [{critic, who, level, message, fix}], notRun: [{critic, message}], measures: {critic: [{who, value, basis}] | null}}
 *   CHECK_STEPS → [{name, about, reads, writes, run(state, held)}, …]:  read → quiet-stage → … → rests → collect
 *
 * `held` is the check's input as read (input.js · readCheck): the drawn record is handed to each step beside the state,
 * never put in it — a film's frames are megabytes, and the record keeps what must be explained, not what was handed in
 * (the mapflow precedent: src/mapflow/README.md). So the `read` step writes `drawn` as a summary — how many frames and
 * marks, its first and last time, and a digest (FNV-1a over its JSON, src/seed/seeded.js) that names the very record
 * judged — and the plan, the framings and the glossary whole. Each critic step reads `drawn`, `plan` and `framings`
 * (its record keeps them) and writes its own key: {measures, findings, notRun}. `collect` reads the ten keys and writes
 * the result. A record with no marks gives `not run: the kit marks nothing (owned(…))` from every critic, never a pass.
 */
import { CHOREOGRAPHY_CRITICS } from './critics/all.js';
import { readCheck, asRead } from './input.js';
import { readFinding } from './finding.js';
import { fnv1a } from '../seed/seeded.js';
import { deepFreeze } from './read.js';
import { CHOREOGRAPHY } from './numbers.js';

export const NOTHING_MARKED = 'not run: the kit marks nothing (owned(…))';

/** The drawn record as the record keeps it: counts, its times, and the digest of the whole. */
function drawnSummary(frames) {
  let h, marks = 0;
  for (const f of frames) { h = fnv1a(JSON.stringify(f), h); marks += f.marks.length; }
  return { frames: frames.length, marks, from: frames[0]?.t ?? null, to: frames.at(-1)?.t ?? null, digest: `fnv1a32:${(h ?? fnv1a('')).toString(16).padStart(8, '0')}` };
}

/** The levels a finding may have, the most severe first: the order findings are listed in when there are too many. */
const SEVERITY = Object.freeze(['warn', 'note']);
const plural = (n, word) => `${n} more ${word}${n === 1 ? '' : 's'}`;

/** A critic's stop note: it reached its work bound (work.js) and says what it judged and what it did not. */
function stopNote(critic, basis) {
  return readFinding({ level: 'note', message: `${critic.name} stopped after ${basis.used} comparisons (the most a critic makes in a check, CHOREOGRAPHY.mostPairs: ${basis.most}): ${basis.judged}; ${basis.unjudged} not judged — not passed`,
    fix: basis.fix }, critic.name, null);
}

/**
 * One critic over the check: its measures, its findings in words, or why it did not run. At most
 * CHOREOGRAPHY.mostFindings findings are listed, the most severe first — every warning before any note — and past them one
 * closing finding says exactly how many more of each level there were (a critic that keeps a list of its own hands its
 * count over as a closing entry, basis.unlisted with its level); the measures of the unlisted are dropped with them. A
 * critic that reached its work bound adds its stop note, always listed: what it did not judge is never hidden.
 */
function judge(critic, state, held) {
  if (!state.drawn.marks) return { measures: null, findings: [], notRun: NOTHING_MARKED };
  const input = asRead({ drawn: held.drawn, plan: state.plan, framings: state.framings, glossary: held.glossary }), measures = critic.measure(input);
  if (!measures) return { measures: null, findings: [], notRun: `not run: ${critic.idleFor(input)}` };
  const most = CHOREOGRAPHY.mostFindings.value, byLevel = Object.fromEntries(SEVERITY.map((l) => [l, { listed: [], more: 0 }])), kept = [], stops = [];
  for (const { who, value, basis } of measures) {
    if (who === null && basis.unlisted) { byLevel[basis.level ?? 'warn'].more += basis.unlisted; kept.push({ who, value, basis }); continue; }
    if (who === null && basis.stopped) { stops.push(stopNote(critic, basis)); kept.push({ who, value, basis }); continue; }
    const f = readFinding(critic.finding(value, who, basis), critic.name, who);
    if (f && byLevel[f.level].listed.length >= most) { byLevel[f.level].more += 1; continue; }   // never more than `most` of a level held
    if (f) byLevel[f.level].listed.push({ f, entry: { who, value, basis } });
    else kept.push({ who, value, basis });
  }
  // the most severe first, up to `most` in all; the rest of each level counted
  const findings = [];
  for (const level of SEVERITY) {
    const { listed } = byLevel[level], room = most - findings.length, shown = listed.slice(0, Math.max(0, room));
    for (const { f, entry } of shown) { findings.push(f); kept.push(entry); }
    byLevel[level].more += listed.length - shown.length;
  }
  const more = SEVERITY.filter((l) => byLevel[l].more);
  if (more.length) {
    const said = more.map((l, i) => plural(byLevel[l].more, i === 0 ? `${critic.name} ${l === 'warn' ? 'warning' : 'note'}` : l === 'warn' ? 'warning' : 'note')).join(' and ');
    findings.push(readFinding({ level: more[0], message: `${said} not listed (the first ${most} are)`, fix: 'fix the listed ones and check again; the fixes of the rest are not worked out' }, critic.name, null));
  }
  findings.push(...stops);
  return { measures: kept, findings, notRun: null };
}

export const CHECK_STEPS = Object.freeze([
  Object.freeze({ name: 'read', about: 'the drawn record (as a summary and its digest), the plan, the framings and the glossary, read', reads: Object.freeze([]), writes: Object.freeze(['drawn', 'plan', 'framings', 'glossary']),
    run: (_, held) => ({ drawn: drawnSummary(held.drawn), plan: held.plan, framings: held.framings, glossary: held.glossary }) }),
  ...CHOREOGRAPHY_CRITICS.map((critic) => Object.freeze({ name: critic.name, about: `the ${critic.name} critic: what it measured, its findings in words, or why it did not run`, reads: Object.freeze(['drawn', 'plan', 'framings']), writes: Object.freeze([critic.name]),
    run: (state, held) => ({ [critic.name]: judge(critic, state, held) }) })),
  Object.freeze({ name: 'collect', about: 'every critic\'s findings in order, the critics that did not run, and their measures', reads: Object.freeze(CHOREOGRAPHY_CRITICS.map((c) => c.name)), writes: Object.freeze(['findings', 'notRun', 'measures']),
    run: (state) => ({
      findings: CHOREOGRAPHY_CRITICS.flatMap((c) => state[c.name].findings),
      notRun: CHOREOGRAPHY_CRITICS.filter((c) => state[c.name].notRun !== null).map((c) => ({ critic: c.name, message: state[c.name].notRun })),
      measures: Object.fromEntries(CHOREOGRAPHY_CRITICS.map((c) => [c.name, state[c.name].measures])),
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
