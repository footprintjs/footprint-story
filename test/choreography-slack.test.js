// Round 4's changes to round 1 (0.44.0, "Changed for callers"): a planned rest carries its own `most`; a duration read
// from samples is a finding only past one sample interval (src/choreography/slack.js); keyword-hold reads size in the world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, ramp, check, said } from './choreographyFrames.js';
import { CHOREOGRAPHY } from '../choreography.js';
import { slackAt, slackOf, past } from '../src/choreography/slack.js';

/** A piece moving 0–1 s and again from 1 + still, so the screen is still for `still` s in between (after the opening). */
const stillFor = (still, rate) => film({ from: 7, to: 9 + still, rate }, (t) => [mark('p', 'piece', [ramp(t, 7, 8, 0, 150) + ramp(t, 8 + still, 9 + still, 0, 150), 400, ramp(t, 7, 8, 0, 150) + ramp(t, 8 + still, 9 + still, 0, 150) + 50, 450])]);

test('P31 rests: a planned rest that reads a text is judged by the reading law; one with no text by round 1\'s 1.0 s', () => {
  const drawn = stillFor(1.15, 30);
  // 'one two' needs 1.0 s from whole; a hold may run that plus the text's entrance (reading.js · readingHoldMost)
  assert.deepEqual(check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'reading', reads: 'one two' }] } }).findings, []);
  assert.deepEqual(check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'a breath' }] } }).findings.map(said), ['the planned rest at 8.0 s (a breath) is still 1.13 s (planned: at most 1.0 s) · fix: shorten it by 0.2 s']);
  const tight = check('rests', { drawn: stillFor(1.6, 30), plan: { plannedRests: [{ at: 8.5, why: 'reading', reads: 'one two' }] } }).findings.map(said);
  assert.deepEqual(tight, ['the planned rest at 8.0 s (reading) is still 1.6 s (planned: at most 1.41 s) · fix: shorten it by 0.2 s']);
  // no caller's number can excuse a still: `most` is not a field of a planned rest
  assert.throws(() => check('rests', { drawn, plan: { plannedRests: [{ at: 8.5, why: 'because', most: 10 }] } }), /plan\.plannedRests\[0\] takes at, why, reads — not "most"/);
});

test('P32 the slack belongs to keyword-hold alone: a hold read short by under one interval is forgiven; a still read long never is', () => {
  assert.deepEqual([slackAt([{ t: 0 }, { t: 0.1 }, { t: 0.15 }], 1), slackOf([{ t: 0 }, { t: 0.1 }, { t: 0.15 }], 0, 2), past(0.02, 1 / 15), past(0.1, 1 / 15)], [0.1, 0.1, false, true]);
  // a key word whole 0.98 s against its 1.00 s need, sampled at 30: within one interval (a read can be shorter than the truth)
  const word = (held) => film({ from: 0, to: 4, rate: 30 }, (t) => [t >= 1 && t < 1 + held ? mark('k', 'keyword', [100, 100, 200, 140]) : null]);
  assert.deepEqual(check('keyword-hold', { drawn: word(0.98 + 1 / 30), plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings, []);
  assert.equal(check('keyword-hold', { drawn: word(0.8), plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings.length, 1);
  // a still read 1.07 s (a real 1.1 s) against the planned 1.0 s, sampled at 15 a second: read ≤ real, so a read past the
  // limit is over it — a warning; 0.44.0's first cut forgave it as inside one interval (S6)
  assert.deepEqual(check('rests', { drawn: stillFor(1.1, 15), plan: { plannedRests: [{ at: 8.5, why: 'a breath' }] } }).findings.map((f) => f.message), ['the planned rest at 8.0 s (a breath) is still 1.07 s (planned: at most 1.0 s)']);
  // the quiet stage's settle: any change before it is a finding, however near
  const enters = (at) => film({ from: 9.5, to: 12, rate: 30 }, (t) => [mark('hero', 'hero', [100 + ramp(t, 10, 11, 0, 150), 400, 240 + ramp(t, 10, 11, 0, 150), 500]), t >= at ? mark('L', 'label', [600, 100, 700, 130]) : null]);
  assert.deepEqual(check('quiet-stage', { drawn: enters(11.12) }).findings.map((f) => f.message), ['"L" enters 0.13 s after "hero" stops; it may enter at 11.15 s']);
  assert.deepEqual(check('quiet-stage', { drawn: enters(11.2) }).findings, []);
  // the opening: a still under 0.5 s is no still stretch (M1, the trial's detector's threshold); 0.5 s or more is
  const open = (still) => film({ from: 0, to: 1.9 + still, rate: 30 }, (t) => [mark('p', 'piece', [ramp(t, 0, 1, 0, 150) + ramp(t, 1 + still, 2 + still, 0, 150), 400, ramp(t, 0, 1, 0, 150) + ramp(t, 1 + still, 2 + still, 0, 150) + 50, 450])]);
  assert.deepEqual(check('rests', { drawn: open(0.3) }).findings, []);
  assert.equal(check('rests', { drawn: open(0.6) }).findings.length, 1);
});

test('keyword-hold reads a word\'s size in the world: a camera push is not the word leaving', () => {
  const view = (t) => ({ z: ramp(t, 2, 3, 1, 2), tx: 0, ty: 0 });
  const drawn = film({ from: 0, to: 5, rate: 30, view }, (t) => { const z = view(t).z; return [t >= 1 && t < 4 ? mark('k', 'keyword', [100 * z, 100 * z, 200 * z, 140 * z]) : null]; });
  assert.deepEqual(check('keyword-hold', { drawn, plan: { keywords: [{ id: 'k', text: 'GO' }] } }).findings, []);
});
