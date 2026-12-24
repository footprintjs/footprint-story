// scene3dflow — the 3D scene planner as a footprintjs chart, and a run of it.
//
//   read → move → shoot → decide? (fix ⟲ shoot | done → check) → act → collect
//
// WHY a chart of the same steps (the choreographyflow precedent): "why did shot 3 cut", "why does the camera stand higher
// than asked" are then read back from the run's record and not guessed. Each stage runs one step of footprint-story/scene3d's
// SCENE3D_STEPS, the very function planScene3d runs, given the keys it names and writing back the keys it names; `decide`'s
// label is the reason in words, and its `fix` branch loops back to `shoot`. So the plan a run gives equals planScene3d's.
import { flowChart, FlowChartExecutor, decide } from 'footprintjs';
import { explain } from 'footprintjs/explain';
import { deepFreeze } from '../shot/fields.js';
import { SCENE3D_STEPS } from '../scene3d/steps.js';
import { keysOf, put, take, QUIET } from './stages.js';

const named = (name) => SCENE3D_STEPS.find((s) => s.name === name);
/** What a step is given: the intent is the chart's input and is kept there, everything else is its state. */
const given = (s, { reads }) => (reads.includes('intent') ? { ...take(s, reads.filter((k) => k !== 'intent')), intent: s.$getArgs()?.intent } : take(s, reads));
const stageOf = (step) => (s) => { put(s, step.run(given(s, step)), step.writes); };

/** The chart. Its input is {intent} and its result the state's `plan`, so it can be mounted whole in a bigger chart. */
export function scene3dFlow() {
  const read = named('read'), d = named('decide'), check = named('check');
  let chart = flowChart('read', stageOf(read), 'read', { description: read.about });
  for (const name of ['move', 'shoot']) chart = chart.addFunction(name, stageOf(named(name)), name, named(name).about);
  chart = chart.addDeciderFunction('decide', (s) => {
    const out = d.run(take(s, d.reads));
    put(s, out, d.writes);
    return decide(s, [{ when: { decision: { eq: 'fix' } }, then: 'fix', label: out.why }], { branch: 'done', label: out.why });
  }, 'decide', d.about)
    .addFunctionBranch('fix', 'shoot again', (s) => { s.$setValue('replanned', s.$getValue('pass')); }, 'Shoot again from that shot, with its fix taken', { loopTo: 'shoot' })
    .addFunctionBranch('done', 'check', stageOf(check), check.about)
    .end();
  for (const name of ['act', 'collect']) chart = chart.addFunction(name, stageOf(named(name)), name, named(name).about);
  return chart.setLogger(QUIET).build();
}

/** A copy of the intent for the run to keep. */
function keptIntent(intent) {
  try { return structuredClone(intent); } catch (cannot) { named('read').run({ intent }); throw cannot; }
}

/**
 * The planner run as a chart: `intent` as planScene3d takes it; `options.sink` a record sink (footprintjs/sinks · fileSink —
 * the caller closes it), `options.recorders` combined recorders to attach. The run keeps what each stage read and wrote
 * (footprintjs/explain). Gives {plan, snapshot}: the plan, equal to planScene3d's, and the run's snapshot. A scene that
 * cannot be read rejects the run in planScene3d's words, and its record says so. A run keeps its input, so an intent that holds
 * what cannot be kept, such as a function, is refused in those words before there is a run.
 */
export async function runScene3dFlow(intent, options = undefined) {
  const { sink, recorders } = keysOf('runScene3dFlow', options), kept = keptIntent(intent);
  const executor = new FlowChartExecutor(scene3dFlow(), explain(true, sink ? { sink } : {}));
  for (const r of recorders) executor.attachCombinedRecorder(r);
  await executor.run({ input: { intent: kept } });
  const snapshot = executor.getSnapshot();
  return { plan: deepFreeze(structuredClone(snapshot.sharedState.plan)), snapshot };
}
