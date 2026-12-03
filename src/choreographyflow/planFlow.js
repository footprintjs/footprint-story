// planFlow — the choreography planners as a footprintjs chart, and a run of it.
//
//   const { plan, snapshot } = await runChoreographyFlow(intent, kit, { sink, recorders })
//     read → schedule → place → route → frame → emphasise → check → decide? (fix ⟲ place | done → collect)
//
// WHY a chart of the same functions (the mapflow precedent, docs/design/2026-11-map-flow.md): a run's record is the
// director's notes (design §2) — "why does this label sit below", "why did this word enter at 41.3 s" are walked back
// from stage to stage. Each stage runs one step of footprint-story/choreography's PLAN_STEPS — the very function
// planChoreography runs — handed the keys it names (each read through the scope, so the record keeps what it read when it
// wrote) and writing back the keys it names. The run's input is {planIntent, planKit} (input keys are read-only in a run). `decide` is a decider whose label is the decision's reason (the run's control
// edge carries the words); its `fix` branch loops back to `place` (a loopTo), at most once, because the step itself ends
// on its second pass. The plan a run gives equals planChoreography's for the same intent and kit (a seeded property test).
import { flowChart, FlowChartExecutor, decide } from 'footprintjs';
import { PLAN_STEPS } from '../choreography/planners/steps.js';
import { deepFreeze } from '../choreography/read.js';

const QUIET = Object.freeze({ info() {}, log() {}, debug() {}, error() {}, warn: (...args) => console.warn(...args) });
const RUN_KEYS = Object.freeze(['sink', 'recorders']);
const named = (name) => PLAN_STEPS.find((s) => s.name === name);
const take = (s, keys) => Object.fromEntries(keys.map((k) => [k, s.$getValue(k)]));
const put = (s, state, keys) => { for (const k of keys) s.$setValue(k, state[k]); };
const stageOf = (step) => (s) => { put(s, step.run(take(s, step.reads)), step.writes); };

/** The chart: a stage per step, `decide` choosing to place again or to collect. */
export function choreographyFlow() {
  const read = named('read');
  let chart = flowChart('read', (s) => { const { planIntent, planKit } = s.$getArgs() ?? {}; put(s, read.run({ args: { intent: planIntent, kit: planKit } }), read.writes); }, 'read', read.about);
  for (const name of ['schedule', 'place', 'route', 'frame', 'emphasise', 'check']) chart = chart.addFunction(name, stageOf(named(name)), name, named(name).about);
  const d = named('decide'), collect = named('collect');
  return chart.addDeciderFunction('decide', (s) => {
    const out = d.run(take(s, d.reads));
    put(s, out, d.writes);
    const label = out.decisions.label;
    return decide(s, [{ when: { decision: { eq: 'fix' } }, then: 'fix', label }], { branch: 'done', label });
  }, 'decide', d.about)
    .addFunctionBranch('fix', 'place again', (s) => { s.$setValue('replanned', s.$getValue('pass')); }, 'pass 2: place again with the drawn ways and the fixes taken', { loopTo: 'place' })
    .addFunctionBranch('done', 'collect', stageOf(collect), collect.about)
    .end()
    .setLogger(QUIET).build();
}

/**
 * The planners run as a chart: `intent` and `kit` as planChoreography takes them; `options.sink` a record sink
 * (footprintjs/sinks · fileSink — the caller closes it), `options.recorders` combined recorders to attach. Run with
 * `writeProvenance: 'reads-prefix'`. Gives {plan, snapshot}: the plan (frozen plain data, equal to planChoreography's)
 * and the run's snapshot. A refusal rejects the run in planChoreography's words.
 */
export async function runChoreographyFlow(intent, kit, options = undefined) {
  if (options !== undefined && options !== null && (typeof options !== 'object' || Array.isArray(options))) throw new TypeError(`runChoreographyFlow's options are {${RUN_KEYS.join(', ')}}, or none — not ${Array.isArray(options) ? 'a list' : typeof options}`);
  for (const k of Object.keys(options ?? {})) if (!RUN_KEYS.includes(k)) throw new TypeError(`runChoreographyFlow's options are ${RUN_KEYS.join(', ')} — not ${JSON.stringify(k)}`);
  const own = (k) => { const d = options ? Object.getOwnPropertyDescriptor(options, k) : undefined; if (d && !('value' in d)) throw new TypeError(`runChoreographyFlow's ${k} is read as a stored value, and this one is a getter (code, never run) — give the value itself`); return d?.value; };
  const sink = own('sink'), recorders = own('recorders') ?? [];
  if (!Array.isArray(recorders)) throw new TypeError('runChoreographyFlow\'s recorders are a list of combined recorders (controlDepRecorder(), …)');
  // read here first, as planChoreography reads it: a refusal has its words, and the run's input is plain data
  named('read').run({ args: { intent, kit } });
  // the run's input keys are read-only in a run, so they are named apart from the state's `intent` and `kit`
  const args = { planIntent: structuredClone(intent), planKit: structuredClone(kit) };
  const executor = new FlowChartExecutor(choreographyFlow(), { writeProvenance: 'reads-prefix', ...(sink ? { sink } : {}) });
  for (const r of recorders) executor.attachCombinedRecorder(r);
  await executor.run({ input: args });
  const snapshot = executor.getSnapshot();
  return { plan: deepFreeze(structuredClone(snapshot.sharedState.plan)), snapshot };
}
