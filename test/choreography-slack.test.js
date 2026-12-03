// Round 4's changes to round 1 (0.44.0, "Changed for callers"): a planned rest carries its own `most`; a duration read
// from samples is a finding only past one sample interval (src/choreography/slack.js); keyword-hold reads size in the world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, ramp, check, said } from './choreographyFrames.js';
import { CHOREOGRAPHY } from '../choreography.js';
import { slackAt, slackOf, past } from '../src/choreography/slack.js';

/** A piece moving 0–1 s and again from 1 + still, so the screen is still for `still` s in between (after the opening). */
const stillFor = (still, rate) => film({ from: 7, to: 9 + still, rate }, (t) => [mark('p', 'piece', [ramp(t, 7, 8, 0, 150) + ramp(t, 8 + still, 9 + still, 0, 150), 400, ramp(t, 7, 8, 0, 150) + ramp(t, 8 + still, 9 + still, 0, 150) + 50, 450])]);

test('P31 rests: a planned rest is judged by its own most, else round 1\'s 1.0 s', () => {
  const drawn = stillFor(1.15, 30);
  assert.deepEqual(check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'reading', most: 1.2 }] } }).findings, []);
  assert.deepEqual(check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'reading' }] } }).findings.map(said), ['the planned rest at 8.0 s (reading) is still 1.13 s (planned: at most 1.0 s) · fix: shorten it by 0.2 s']);
  const tight = check('rests', { drawn: stillFor(1.4, 30), plan: { plannedRests: [{ at: 8.5, why: 'reading', most: 1.2 }] } }).findings.map(said);
  assert.deepEqual(tight, ['the planned rest at 8.0 s (reading) is still 1.4 s (planned: at most 1.2 s) · fix: shorten it by 0.2 s']);
  assert.throws(() => check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'reading', most: 11 }] } }), /plan\.plannedRests\[0\]\.most is a number above 0 to 10 — not 11/);
});

test('P32 a duration read from samples is a finding only past one sample interval', () => {
  assert.deepEqual([slackAt([{ t: 0 }, { t: 0.1 }, { t: 0.15 }], 1), slackOf([{ t: 0 }, { t: 0.1 }, { t: 0.15 }], 0, 2), past(0.02, 1 / 15), past(0.1, 1 / 15)], [0.1, 0.1, false, true]);
  // a still of 1.02 s against the planned 1.0 s, sampled at 15 a second: within one interval (1/15 s)
  assert.deepEqual(check('rests', { drawn: stillFor(1.0, 15), plan: { plannedRests: [{ at: 8.5, why: 'a breath' }] } }).findings, []);
  // a key word whole 0.98 s against its 1.00 s need, sampled at 30: within one interval
  const word = (held) => film({ from: 0, to: 4, rate: 30 }, (t) => [t >= 1 && t < 1 + held ? mark('k', 'keyword', [100, 100, 200, 140]) : null]);
  assert.deepEqual(check('keyword-hold', { drawn: word(0.98 + 1 / 30), plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings, []);
  assert.equal(check('keyword-hold', { drawn: word(0.8), plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings.length, 1);
  // the quiet stage's settle: a label entering 0.02 s before the settle (inside one interval) is no finding; 0.10 s before still is
  const enters = (at) => film({ from: 9.5, to: 12, rate: 30 }, (t) => [mark('hero', 'hero', [100 + ramp(t, 10, 11, 0, 150), 400, 240 + ramp(t, 10, 11, 0, 150), 500]), t >= at ? mark('L', 'label', [600, 100, 700, 130]) : null]);
  assert.deepEqual(check('quiet-stage', { drawn: enters(11.14) }).findings, []);
  assert.deepEqual(check('quiet-stage', { drawn: enters(11.05) }).findings.map((f) => f.message), ['"L" enters 0.07 s after "hero" stops; it may enter at 11.15 s']);
});

test('keyword-hold reads a word\'s size in the world: a camera push is not the word leaving', () => {
  const view = (t) => ({ z: ramp(t, 2, 3, 1, 2), tx: 0, ty: 0 });
  const drawn = film({ from: 0, to: 5, rate: 30, view }, (t) => { const z = view(t).z; return [t >= 1 && t < 4 ? mark('k', 'keyword', [100 * z, 100 * z, 200 * z, 140 * z]) : null]; });
  assert.deepEqual(check('keyword-hold', { drawn, plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings, []);
  assert.ok(CHOREOGRAPHY.plannedRestMost.value === 10);
});
