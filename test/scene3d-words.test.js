import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';

const board = { paints: { p: { colour: '#888888' } }, parts: [{ box: [0.4, 0.05, 0.4], at: [0, 0.025, 0], paint: 'p' }] };

// Each thing asks what it is on where that was and where it is, and so on down: asked anew every time, this pile takes 2^64 steps and the test never ends.
test('a pile as high as a scene may be is planned, posed and drawn, and goes along with its lowest', { timeout: 60_000 }, () => {
  const models = { board }, n = 64, props = Array.from({ length: n }, (_, i) => ({ name: `b${i}`, model: 'board', at: i ? { on: `b${i - 1}` } : [0, 0, 0] }));
  const plan = planScene3d({ seconds: 4, models, props, acts: [{ who: 'b0', at: 1, to: [1, 0, 0], seconds: 1 }], shots: [{ at: 0, on: 'b63' }] }), top = (t) => poseAt(plan, t).props.b63.at;
  assert.deepEqual(top(0), [0, 3.15, 0]);
  assert.deepEqual(top(3), [1, 3.15, 0]);
  const built = buildScene3d(plan, models), [name] = built.objects.filter((o) => o.thing === 'b63').map((o) => o.name), at = (t) => drawScene3d(built, t).at[name].slice(9);
  assert.ok(Math.hypot(...at(3).map((v, i) => v - at(0)[i] - [1, 0, 0][i])) < 1e-3);
});
