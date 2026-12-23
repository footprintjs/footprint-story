// checkFlow — the check on where things are in a built 3D scene as a footprintjs chart, and a run of it.
//
//   choose → look → again? (more ⟲ look | done → say)
//
// Each stage runs one step of CHECK3D_STEPS, the ones checkScene3d runs, so the report is the same; the run's record says what
// was seen at each moment, and so why a sentence is in the report. The built scene is not on the scope: it is large, it never
// changes, and it is made again from its plan.
import { flowChart, FlowChartExecutor, decide } from 'footprintjs';
import { explain } from 'footprintjs/explain';
import { deepFreeze } from '../shot/fields.js';
import { CHECK3D_STEPS, builtFrom } from '../check3d/steps.js';
import { memoOf } from '../check3d/look.js';
import { keysOf, put, take, QUIET } from './stages.js';

/** The chart. `given` is a built scene, or a function that gives it when the run is there. Its input is {asked}, as checkScene3d takes it, and its result the state's `report`. */
export function checkScene3dFlow(given) {
  const [choose, look, say] = CHECK3D_STEPS;
  let built = null, memo = null;
  const stage = (step) => (s) => { put(s, step.run(take(s, step.reads), built, memo), step.writes); };
  return flowChart('choose', (s) => {
    built = builtFrom(typeof given === 'function' ? given() : given); memo = memoOf();
    put(s, choose.run({ asked: s.$getArgs()?.asked }, built, memo), choose.writes);
  }, 'choose', { description: choose.about })
    .addFunction('look', stage(look), 'look', look.about)
    .addDeciderFunction('again', (s) => decide(s, [{ when: { left: { gt: 0 } }, then: 'more', label: 'there are moments left to look at' }], { branch: 'done', label: 'every moment was looked at' }), 'again', 'Look at the next moment, or say what was seen')
    .addFunctionBranch('more', 'go on', (s) => { s.$setValue('next', s.$getValue('times')[s.$getValue('times').length - s.$getValue('left')]); }, 'The next moment to look at', { loopTo: 'look' })
    .addFunctionBranch('done', 'say', stage(say), say.about)
    .end()
    .setLogger(QUIET).build();
}

/** The check run as a chart: {report, snapshot}, the report equal to checkScene3d's. `options` as runScene3dFlow takes them. */
export async function runCheckScene3dFlow(built, asked = undefined, options = undefined) {
  const { sink, recorders } = keysOf('runCheckScene3dFlow', options), executor = new FlowChartExecutor(checkScene3dFlow(builtFrom(built)), explain(true, sink ? { sink } : {}));
  for (const r of recorders) executor.attachCombinedRecorder(r);
  await executor.run({ input: { asked } });
  const snapshot = executor.getSnapshot();
  return { report: deepFreeze(structuredClone(snapshot.sharedState.report)), snapshot };
}
