// R7 · hero-size and keyword-hold: the design's case table rows 28–31, and a control each. A width at 1080p is the
// frame's width × 1.2; a key word is held 0.3 s a word, at least 1 s (StoryReel's reading law, decision 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, ramp, said, check } from './choreographyFrames.js';

const heroOf = (width, view = { z: 1, tx: 0, ty: 0 }) => film({ from: 61.9, to: 62.1, view }, () => [mark('hero', 'hero', [700, 400, 700 + width, 500])]);
/** A key word that fades in over 0.1 s from `at`, is whole for `held` s, and fades out over 0.08 s; frames at 50 a second. */
const keyword = (at, held, extra = {}) => film({ from: at - 0.5, to: at + held + 0.6, rate: 50 }, (t) => {
  const a = Math.min(ramp(t, at, at + 0.1, 0, 1), ramp(t, at + 0.1 + held, at + 0.18 + held, 1, 0));
  return [mark('hero', 'hero', [700, 400, 900, 500]), a > 0 ? mark('K', 'keyword', [720, 360, 860, 390], { alpha: a, ...extra }) : null];
});

test('case 28 · hero-size: the hero 142 px wide in the frame (170 px at 1080p) — pass', () => {
  const r = check('hero-size', { drawn: heroOf(142) });
  assert.deepEqual(r.findings, []);
  assert.ok(Math.abs(r.measures[0].value - 170.4) < 1e-9);
});

test('case 29 · hero-size: the hero 126 px wide in the frame (151 px at 1080p) — warn, with the zoom that reaches 170', () => {
  const r = check('hero-size', { drawn: heroOf(126, { z: 0.63, tx: 0, ty: 0 }) });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.startsWith('the hero is 151 px wide') && r.findings[0].message.endsWith('(needs 170)'), r.findings[0].message);
  // 0.63 × 170 ÷ 151.2 = 0.708…, rounded up
  assert.equal(said(r.findings[0]), 'the hero is 151 px wide at 61.9 s (needs 170) · fix: camera zoom 0.71 or more there');
});

test('case 30 · keyword-hold: one word, whole on screen 0.62 s — warn: needs 1.00, the reading law\'s least', () => {
  const r = check('keyword-hold', { drawn: keyword(13, 0.62), plan: { keywords: [{ id: 'K', text: 'LANDS' }] } });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.includes('held 0.62 s (needs 1.00: the reading law, at least 1 s)'), r.findings[0].message);
  // whole from 13.1 s, when its fade-in ends: held to 14.1 s it reads
  assert.equal(said(r.findings[0]), '"LANDS" held 0.62 s (needs 1.00: the reading law, at least 1 s) · fix: hold it to 14.10 s');
});

test('case 31 · keyword-hold: four words, whole on screen 1.30 s — pass (needs 1.20)', () => {
  const r = check('keyword-hold', { drawn: keyword(20, 1.3), plan: { keywords: [{ id: 'K', text: 'IT LANDS RIGHT HERE' }] } });
  assert.deepEqual(r.findings, []);
  assert.ok(Math.abs(r.measures[0].basis.need - 1.2) < 1e-12 && Math.abs(r.measures[0].value - 1.3) < 1e-9);
  const short = check('keyword-hold', { drawn: keyword(20, 1.1), plan: { keywords: [{ id: 'K', text: 'IT LANDS RIGHT HERE' }] } });
  assert.deepEqual(short.findings.map((f) => f.message), ['"IT LANDS RIGHT HERE" held 1.1 s (needs 1.20: the reading law, 0.3 s a word)']);
});

test('control · hero-size finds its fault rebuilt as plain data: the hero shrinks as the camera pulls back to the wide view', () => {
  const view = (t) => ({ z: ramp(t, 30, 31, 1, 0.5), tx: 0, ty: 0 });
  const r = check('hero-size', { drawn: film({ from: 29.5, to: 31.5, view }, (t) => [mark('hero', 'hero', [700, 400, 700 + 200 * view(t).z, 500])]) });
  assert.deepEqual(r.findings.map(said), ['the hero is 120 px wide at 31.0 s (needs 170) · fix: camera zoom 0.71 or more there']);
});

test('control · keyword-hold finds its fault rebuilt as plain data: a key word that grows in and is gone in 0.7 s, named by its mark when the plan does not spell it; one cut by the record\'s end is a note, never a pass', () => {
  const grows = film({ from: 4.5, to: 6.5, rate: 50 }, (t) => { const s = ramp(t, 5, 5.2, 0.2, 1); const a = ramp(t, 5.9, 6, 1, 0); return [a > 0 && t >= 5 ? mark('K', 'keyword', [800 - 70 * s, 380 - 15 * s, 800 + 70 * s, 380 + 15 * s], { alpha: a }) : null]; });
  assert.deepEqual(check('keyword-hold', { drawn: grows }).findings.map(said), ['"K" held 0.7 s (needs 1.00: the reading law, at least 1 s) · fix: hold it to 6.20 s']);
  // cut by the record's end — with a showing that is not, so the critic ran: the cut one is a note naming the word and the end
  const two = film({ from: 1, to: 6.5, rate: 50 }, (t) => [t >= 1.5 && t < 3.2 ? mark('W', 'keyword', [100, 100, 200, 130]) : null, ...(grows.find((f) => Math.abs(f.t - t) < 1e-9)?.marks ?? [])]).slice(0, 226);   // ends at 5.5 s, while K is whole
  const cut = check('keyword-hold', { drawn: two, plan: { keywords: [{ id: 'K', text: 'SO IT LANDS' }] } });
  assert.deepEqual(cut.findings.map((f) => [f.level, said(f)]), [['note', '"SO IT LANDS" is still shown when the record ends, so how long it is held is not known (seen whole 0.3 s; it needs 1.00) · fix: check a record that runs until it leaves']]);
  assert.equal(cut.measures.find((m) => m.who === 'K').basis.cut, 'end');
});
