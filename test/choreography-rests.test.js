// R9 · rests: the design's case table rows 32–33, and a control. A planned rest lasts at most 1.0 s, an unplanned one
// at most 0.5 s, and the opening 6 s hold none. Frames at 100 a second here, so every stretch below starts and ends on one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, said, check } from './choreographyFrames.js';

/** A hero moving 1 px a frame except in the holds [[from, to], …]: there it stands still and nothing changes. Under a
 *  moving `view` the frame boxes move with the camera, as a recording canvas would draw them. */
const moving = (from, to, holds, view = () => ({ z: 1, tx: 0, ty: 0 })) => film({ from, to, rate: 100, view }, (t) => {
  const held = holds.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(t, b) - a), 0), x = 100 * (t - from - held), { z, tx, ty } = view(t);
  const on = ([x0, y0, x1, y1]) => [x0 * z + tx, y0 * z + ty, x1 * z + tx, y1 * z + ty];
  return [mark('hero', 'hero', on([100 + x, 400, 240 + x, 500])), mark('d', 'device', on([1200, 200, 1300, 300]))];
});
const rests = (input) => check('rests', input);

test('case 32 · rests: a planned rest of 0.9 s and an unplanned still of 1.07 s at 101.2 s — warn on the second only', () => {
  const r = rests({ drawn: moving(95, 104, [[97, 97.9], [101.2, 102.27]]), plan: { plannedRests: [{ at: 97, why: 'let the stop be read' }] } });
  assert.deepEqual(r.findings.map(said), ['still 1.07 s at 101.2 s, not a planned rest (unplanned: at most 0.5 s; planned: 1.0 s) · fix: shorten the hold before it by 0.6 s, or start the fade sooner']);
  const planned = r.measures.find((m) => m.basis.planned !== null);
  assert.deepEqual([planned.basis.from, planned.basis.planned], [97, 'let the stop be read']);
  assert.ok(Math.abs(planned.value - 0.9) < 1e-9);
});

test('case 33 · rests: a still of 0.6 s at 2.0 s, inside the first 6 s — warn: still 0.6 s in the opening', () => {
  const r = rests({ drawn: moving(0, 5, [[2, 2.6]]) });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.startsWith('still 0.6 s in the opening'), r.findings[0].message);
  assert.equal(said(r.findings[0]), 'still 0.6 s in the opening (at 2.0 s; the first 6 s hold no still stretch of 0.5 s or more) · fix: start the next change sooner, or move the rest past 6 s');
});

test('control · rests finds its fault rebuilt as plain data: a planned rest held past its limit; a camera that pans over a still scene is motion; a pause shorter than the settle in the opening is not a rest', () => {
  const r = rests({ drawn: moving(40, 46, [[42, 43.2]]), plan: { plannedRests: [{ at: 42, why: 'the beat after the landing' }] } });
  assert.deepEqual(r.findings.map(said), ['the planned rest at 42.0 s (the beat after the landing) is still 1.2 s (planned: at most 1.0 s) · fix: shorten it by 0.2 s']);
  const panned = rests({ drawn: moving(20, 22, [[20, 22]], (t) => ({ z: 1, tx: -10 * (t - 20), ty: 0 })) });
  assert.deepEqual(panned.findings, []);
  const settle = rests({ drawn: moving(1, 3, [[2, 2.1]]) });
  assert.deepEqual(settle.findings, [], '0.1 s is inside the settle gap');
});
