// The planner as a chart: the same plan as planScene3d, and a record that says why.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import { describeChart, flowChart, FlowChartExecutor } from 'footprintjs';
import { fileSink } from 'footprintjs/sinks';
import { controlDepRecorder } from 'footprintjs/trace';
import { planScene3d } from '../scene3d.js';
import { scene3dFlow, runScene3dFlow } from '../scene3dflow.js';
import { whyFromRecord, controlEdges } from '../record.js';
import { RUNS, scenes } from './scene3d-scenes.js';

const rushed = { seconds: 8, cast: [{ name: 'robo' }], props: [{ name: 'card', at: [1.6, 0.8, 0.3], size: [1, 0.7, 0.05] }], shots: [{ at: 0, on: 'robo' }, { at: 2, on: 'card' }, { at: 2.6, on: 'robo' }] };
const stages = (snapshot) => snapshot.commitLog.map((c) => c.runtimeStageId.split('#')[0]);

test('any scene: the chart\'s plan is planScene3d\'s, to the byte', async () => {
  await fc.assert(fc.asyncProperty(scenes, async (intent) => { assert.deepEqual((await runScene3dFlow(intent)).plan, planScene3d(intent)); }), RUNS);
});

test('a scene the camera can mend goes round again, and its record says what was changed and why', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'scene3d-')), file = path.join(dir, 'plan.record.jsonl');
  try {
    const sink = fileSink(file), control = controlDepRecorder(), { plan, snapshot } = await runScene3dFlow(rushed, { sink, recorders: [control] });
    await sink.close();
    assert.deepEqual(stages(snapshot), ['read', 'move', 'shoot', 'decide', 'fix', 'shoot', 'decide', 'done', 'act', 'collect']);
    assert.match(plan.fixes[0], /shot 2 cuts: a comfortable flight takes/);
    const why = await whyFromRecord({ file, control: controlEdges(snapshot.commitLog, control), key: 'camera' });
    assert.match(why, /shoot/);
    assert.match(why, /shoot again: shot 2 cuts: a comfortable flight takes/, `the reason for the second pass is in the record:\n${why}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a scene with nothing to mend goes straight through', async () => {
  const { snapshot } = await runScene3dFlow({ seconds: 2, cast: [{ name: 'robo' }], shots: [{ at: 0, on: 'robo' }] });
  assert.deepEqual(stages(snapshot), ['read', 'move', 'shoot', 'decide', 'done', 'act', 'collect']);
  assert.equal(snapshot.sharedState.why, 'go on: nothing to put right');
});

test('a scene that cannot be read is refused in the planner\'s words, and options it does not know are too', async () => {
  let words; try { planScene3d({ seconds: 2 }); } catch (e) { words = e.message; }
  await assert.rejects(runScene3dFlow({ seconds: 2 }), { message: words });
  const live = { ...rushed, cast: [{ name: () => 'robo' }] };
  try { planScene3d(live); } catch (e) { words = e.message; }
  await assert.rejects(runScene3dFlow(live), { message: words }, 'what a run cannot keep is refused in the same words');
  await assert.rejects(runScene3dFlow(new Proxy(rushed, {})), { name: 'DataCloneError' }, 'and what can be read but not kept, in the copy\'s own');
  await assert.rejects(runScene3dFlow(rushed, { sinks: 1 }), /options are sink, recorders — not "sinks"/);
  await assert.rejects(runScene3dFlow(rushed, []), /not a list/);
  await assert.rejects(runScene3dFlow(rushed, { recorders: 1 }), /recorders are a list/);
});

test('the chart mounts whole in a bigger one: a film\'s chart plans its scene as one step', async () => {
  const film = flowChart('open', (s) => { s.$setValue('board', rushed); }, 'open')
    .addSubFlowChartNext('plan-scene', scene3dFlow(), 'Plan the scene', { inputMapper: (s) => ({ intent: s.board }), outputMapper: (s) => ({ plan: s.plan }) }).build();
  const executor = new FlowChartExecutor(film);
  await executor.run();
  assert.deepEqual(executor.getSnapshot().sharedState.plan, planScene3d(rushed));
});

test('the README\'s drawing and stages are the chart\'s own', () => {
  const file = new URL('../src/scene3dflow/README.md', import.meta.url), readme = readFileSync(file, 'utf8'), own = describeChart(scene3dFlow()).replace(/^# .*\n+/, '').trim();
  const block = /(<!-- chart: .*? -->\n)([\s\S]*?)(\n<!-- \/chart -->)/;
  if (process.env.UPDATE_README) writeFileSync(file, readme.replace(block, (_, open, was, close) => open + own + close));
  else assert.equal(block.exec(readme)?.[2].trim(), own, 'the chart changed: run UPDATE_README=1 node --test test/scene3dflow.test.js');
});
