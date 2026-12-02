// footprint-story/choreographyflow: the choreography check as a footprintjs chart. Its result equals
// checkChoreography's for random records and plans (the two compositions of the check's steps cannot drift), its record
// holds a stage per step with what each read, keeps the drawn record as a summary and its digest, and
// footprint-story/record answers from it why a finding was made. Seeded; FC_RUNS=20000 npm test runs a deep sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fc from 'fast-check';
import { fileSink } from 'footprintjs/sinks';
import { controlDepRecorder } from 'footprintjs/trace';
import { whyFromRecord, controlEdges } from '../record.js';
import { runChoreographyCheck } from '../choreographyflow.js';
import { checkChoreography } from '../choreography.js';
import { recordArb, planArb } from './choreographyArbitrary.js';
import { film, mark, hero, ramp } from './choreographyFrames.js';

const RUNS = Math.ceil((Number(process.env.FC_RUNS) || 300) / 5);
const SEED = 20261202;
const STAGES = ['read', 'quiet-stage', 'labels-clear', 'rest-beside', 'route-shape', 'owner-alpha', 'stray-after-hide', 'home-frame', 'hero-size', 'keyword-hold', 'rests', 'said-again', 'one-name', 'collect'];
/** The drawn critics read the drawing, the plan and the framings; the script critics (round 2) the lines and the glossary. */
const DRAWN_CRITICS = STAGES.slice(1, -3), SCRIPT_CRITICS = STAGES.slice(-3, -1);
const temp = (t) => { const dir = mkdtempSync(path.join(tmpdir(), 'story-choreoflow-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; };
const checked = (input) => { try { return { result: checkChoreography(input) }; } catch (e) { return { words: e.message }; } };

test('runChoreographyCheck equals checkChoreography for random records and plans — or both refuse in the same words', async () => {
  let found = 0;
  await fc.assert(fc.asyncProperty(recordArb(), planArb, fc.boolean(), async (drawn, plan, home) => {
    const input = { drawn, plan, ...(home ? { framings: { home: { z: 1, tx: 0, ty: 0 } } } : {}) }, before = JSON.stringify(input), sync = checked(input);
    if (sync.words) { await assert.rejects(runChoreographyCheck(input), (e) => e.message === sync.words); return; }
    const { result, snapshot } = await runChoreographyCheck(input);
    assert.deepStrictEqual(result, sync.result);
    assert.equal(JSON.stringify(input), before, 'the input is not edited');
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.findings));
    assert.deepEqual(snapshot.commitLog.map((c) => c.runtimeStageId.replace(/#\d+$/, '')), STAGES);
    if (result.findings.length) found += 1;
  }), { numRuns: RUNS, seed: SEED });
  assert.ok(found > RUNS / 4, `most random records find something (${found} of ${RUNS})`);
});

test('the record keeps the drawn record as a summary and its digest, and what each critic read when it wrote', async () => {
  const drawn = film({ from: 9, to: 12.5 }, (t) => [hero(t), mark('b1', 'badge', [600, 300, 620, 320], { alpha: ramp(t, 10.4, 10.6, 0, 1) })]);
  const { result, snapshot } = await runChoreographyCheck({ drawn, plan: { reactions: [{ of: 'hero', mark: 'd9', because: 'it answers the hero' }] } });
  assert.deepEqual(Object.keys(snapshot.sharedState.drawn), ['frames', 'marks', 'from', 'to', 'digest']);
  assert.deepEqual([snapshot.sharedState.drawn.frames, snapshot.sharedState.drawn.marks, snapshot.sharedState.drawn.from, snapshot.sharedState.drawn.to], [106, 212, 9, 12.5]);
  assert.match(snapshot.sharedState.drawn.digest, /^fnv1a32:[0-9a-f]{8}$/);
  // the same record digests the same; one mark changed digests otherwise
  const again = await runChoreographyCheck({ drawn });
  assert.equal(again.snapshot.sharedState.drawn.digest, snapshot.sharedState.drawn.digest);
  const other = await runChoreographyCheck({ drawn: drawn.map((f, k) => (k === 50 ? { ...f, marks: [f.marks[0], { ...f.marks[1], sig: 'b1-red' }] } : f)) });
  assert.notEqual(other.snapshot.sharedState.drawn.digest, snapshot.sharedState.drawn.digest);
  assert.ok(!JSON.stringify(snapshot.commitLog).includes('"marks":['), 'no frame of the drawn record is in the record');
  const rows = Object.fromEntries(snapshot.commitLog.map((c) => [c.runtimeStageId.replace(/#\d+$/, ''), Object.fromEntries(c.trace.map((r) => [r.path, r.readKeys]))]));
  for (const critic of DRAWN_CRITICS) assert.deepEqual(rows[critic][critic], ['drawn', 'plan', 'framings'], critic);
  for (const critic of SCRIPT_CRITICS) assert.deepEqual(rows[critic][critic], ['lines', 'glossary'], critic);
  assert.deepEqual(rows.collect.findings, STAGES.slice(1, -1));
  assert.deepEqual(snapshot.sharedState['quiet-stage'].findings, result.findings.filter((f) => f.critic === 'quiet-stage'));
});

test('why a finding was made, from the record file alone (footprint-story/record)', async (t) => {
  const file = path.join(temp(t), 'check.record.jsonl'), sink = fileSink(file), control = controlDepRecorder();
  const drawn = film({ from: 9, to: 12.5 }, (t2) => [hero(t2), mark('b1', 'badge', [600, 300, 620, 320], { alpha: ramp(t2, 10.4, 10.6, 0, 1) })]);
  let run;
  try { run = await runChoreographyCheck({ drawn }, { sink, recorders: [control] }); } finally { await sink.close(); }
  const why = (await whyFromRecord({ file, control: controlEdges(run.snapshot.commitLog, control), key: 'findings', all: true })).split('\n');
  assert.match(why[0], /^findings = \[\{"critic":"quiet-stage","who":"b1","level":"warn","message":"\\"b1\\" changes while \\"hero\\" travels/);
  assert.ok(why.some((line) => line.includes('collect (collect#13)')), why.join('\n'));
  assert.ok(why.some((line) => line.includes('quiet-stage (quiet-stage#1) ← via quiet-stage')), why.join('\n'));
  assert.ok(why.some((line) => line.includes('read (read#0) ← via drawn')), why.join('\n'));
});

test('runChoreographyCheck\'s options are checked; a refused input rejects in checkChoreography\'s words; a getter is never run', async () => {
  const drawn = film({ from: 0, to: 0.1 }, () => [mark('hero', 'hero', [0, 0, 200, 100])]);
  await assert.rejects(runChoreographyCheck({ drawn }, 'fast'), /runChoreographyCheck's options are \{sink, recorders\}, or none — not string/);
  await assert.rejects(runChoreographyCheck({ drawn }, []), /not a list/);
  await assert.rejects(runChoreographyCheck({ drawn }, { speed: 1 }), /runChoreographyCheck's options are sink, recorders — not "speed"/);
  await assert.rejects(runChoreographyCheck({ drawn }, { recorders: 'all' }), /recorders are a list of combined recorders/);
  let ran = false;
  const sneaky = {};
  Object.defineProperty(sneaky, 'recorders', { get() { ran = true; return []; }, enumerable: true });
  await assert.rejects(runChoreographyCheck({ drawn }, sneaky), /recorders is read as a stored value, and this one is a getter/);
  assert.equal(ran, false);
  const bad = { drawn: [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [{ ...mark('x', 'bogus', [0, 0, 1, 1]) }] }] };
  await assert.rejects(runChoreographyCheck(bad), (e) => e.message === checked(bad).words);
  const plain = await runChoreographyCheck({ drawn }, null);
  assert.deepEqual(plain.result, checkChoreography({ drawn }));
});
