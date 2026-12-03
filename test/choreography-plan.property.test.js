// Round 4's properties, seeded (no verdict by chance: every run must hold, none is counted against a threshold).
// P39: a plan drawn by the tests' own reference drawer from choreographyAt, at 15, 30 and 60 a second, passes every round-1
// critic — or the plan's own findings name the same thing (planners and critics cannot drift apart).
// The chart: runChoreographyFlow gives planChoreography's plan, or both refuse in one set of words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planChoreography, checkChoreography } from '../choreography.js';
import { runChoreographyFlow } from '../choreographyflow.js';
import { drawPlan } from './support/plan-drawer.mjs';
import { filmArb } from './support/plan-films.mjs';

/**
 * Whether the plan's own findings say why a critic warned: one about the same entry (who), or — for a still stretch, which
 * names no entry — the schedule's own note on that stretch (the opening, or a stretch starting within a second of it).
 */
function excused(f, plan) {
  if (f.who !== null && plan.findings.some((p) => p.who === f.who)) return true;
  if (f.critic !== 'rests') return false;
  if (/ in the opening /.test(f.message)) return plan.findings.some((p) => p.who === 'opening');
  const at = Number(/ at (\d+(?:\.\d+)?) s/.exec(f.message)?.[1]);
  return plan.findings.some((p) => typeof p.who === 'string' && p.who.startsWith('still at ') && Math.abs(Number(p.who.slice(9, -2)) - at) <= 1);
}

test('P39 a plan drawn from choreographyAt at 15, 30 and 60 a second passes every round-1 critic, or its own findings say why', () => {
  fc.assert(fc.property(filmArb, ({ intent, kit, ends }) => {
    const plan = planChoreography(intent, kit);
    for (const fps of [15, 30, 60]) {
      const r = checkChoreography({ drawn: drawPlan(plan, kit, { fps, to: ends }), ...plan.checkInput });
      const loose = r.findings.filter((f) => f.level === 'warn' && !excused(f, plan));
      assert.deepEqual(loose.map((f) => `${fps}/s ${f.critic} ${f.who}: ${f.message}`), []);
    }
  }), { numRuns: 24, seed: 20261202 });
});

test('the chart equals the call: runChoreographyFlow gives planChoreography\'s plan, for seeded films', async () => {
  await fc.assert(fc.asyncProperty(filmArb, async ({ intent, kit }) => {
    const { plan, snapshot } = await runChoreographyFlow(intent, kit);
    assert.deepEqual(plan, planChoreography(intent, kit));
    assert.equal(snapshot.sharedState.decisions.passes, plan.decisions.passes);
  }), { numRuns: 8, seed: 4242 });
});

test('the chart refuses in planChoreography\'s words, and keeps its options honest', async () => {
  const bad = { pieces: [{ id: 'hero', starts: 'z' }], beats: [] }, kit = { things: { a: { role: 'stop', box: [0, 0, 10, 10] } }, pieces: { hero: { role: 'hero', size: [10, 10] } } };
  let words = null;
  try { planChoreography(bad, kit); } catch (e) { words = e.message; }
  await assert.rejects(runChoreographyFlow(bad, kit), { message: words });
  await assert.rejects(runChoreographyFlow(bad, kit, { style: 1 }), /runChoreographyFlow's options are sink, recorders — not "style"/);
  await assert.rejects(runChoreographyFlow(bad, kit, []), /runChoreographyFlow's options are \{sink, recorders\}, or none — not a list/);
  await assert.rejects(runChoreographyFlow(bad, kit, { recorders: 3 }), /recorders are a list/);
  const getter = {}; Object.defineProperty(getter, 'sink', { get() { return null; }, enumerable: true });
  await assert.rejects(runChoreographyFlow(bad, kit, getter), /a getter \(code, never run\)/);
});

test('the chart\'s record: decide is a decider whose label is the reason; a second pass loops back to place', async () => {
  const { rowKit, rowIntent } = await import('./support/plan-kits.mjs');
  const kit = rowKit({ n: 3, pieces: { helper: { role: 'piece', size: [60, 40] } } });
  const intent = rowIntent({ n: 3, pieces: [{ id: 'hero', starts: 's0' }, { id: 'helper', starts: 's1' }], beats: [{ go: 'hero', to: 's2', at: [6.5, 8.5] }, { go: 'helper', to: 's2', at: [10, 11] }] });
  const { plan, snapshot } = await runChoreographyFlow(intent, kit);
  assert.equal(plan.decisions.passes, 2);
  assert.equal(snapshot.sharedState.replanned, 2);
  assert.deepEqual(plan, planChoreography(intent, kit));
});
