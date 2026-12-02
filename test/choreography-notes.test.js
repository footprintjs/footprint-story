// What a critic could not judge is said — a `note`, or `not run` with its true reason — never a silent pass (design §3:
// "not run" must never look like "passed"). One test per critic that has such a case.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, hero, ramp, said, check } from './choreographyFrames.js';

test('keyword-hold: a key word shown 0.3 s in a record of 5.0–5.3 s — not run, every showing being cut (the reviewer\'s probe)', () => {
  const r = check('keyword-hold', { drawn: film({ from: 5, to: 5.3 }, () => [mark('K', 'keyword', [100, 100, 200, 130])]) });
  assert.deepEqual(r.findings, []);
  assert.equal(r.notRun, 'not run: every showing of a key word is cut by the record\'s ends before it has held long enough, so how long each is held is not known');
  // one cut that already held long enough read: judged, and it passes
  const long = check('keyword-hold', { drawn: film({ from: 5, to: 6.5 }, () => [mark('K', 'keyword', [100, 100, 200, 130])]) });
  assert.deepEqual([long.findings, long.notRun], [[], null]);
  assert.ok(r.all.notRun.some((n) => n.critic === 'keyword-hold'), 'listed among the critics that did not run');
});

test('keyword-hold: a showing cut by the record\'s start, beside one that is judged, is a note naming the word and the end', () => {
  const drawn = film({ from: 5, to: 8 }, (t) => [t < 5.5 ? mark('A', 'keyword', [100, 100, 200, 130]) : null, t >= 6 && t < 7.5 ? mark('B', 'keyword', [300, 100, 400, 130]) : null]);
  const r = check('keyword-hold', { drawn, plan: { keywords: [{ id: 'A', text: 'FIRST' }] } });
  assert.deepEqual(r.findings.map((f) => [f.level, said(f)]), [['note', '"FIRST" is already shown when the record starts, so how long it is held is not known (seen whole 0.47 s; it needs 1.00) · fix: check a record that starts before it enters']]);
});

test('quiet-stage: a record that ends before the mover settles says a change after its end is not seen', () => {
  const r = check('quiet-stage', { drawn: film({ from: 9, to: 11.1 }, (t) => [hero(t)]) });
  // the record's end and the settle are compared, so both are said to a hundredth
  assert.deepEqual(r.findings.map((f) => [f.level, said(f)]), [['note', 'the record ends at 11.10 s, before "hero" settles (11.15 s): a change after its end is not seen · fix: check a record that runs to 11.15 s or later']]);
  const at1105 = check('quiet-stage', { drawn: film({ from: 9, to: 11.05, rate: 20 }, (t) => [hero(t)]) });
  assert.equal(at1105.findings[0].message, 'the record ends at 11.05 s, before "hero" settles (11.15 s): a change after its end is not seen');
  assert.deepEqual(check('quiet-stage', { drawn: film({ from: 9, to: 11.2 }, (t) => [hero(t)]) }).findings, [], 'a record that runs past the settle has nothing to say');
});

test('owner-alpha: a part whose owner is drawn in no frame is a note; owned marks never drawn beside their owner give the true not-run reason', () => {
  const orphan = check('owner-alpha', { drawn: film({ from: 1, to: 1.1 }, () => [mark('plug-a', 'part', [0, 0, 8, 8], { owner: 'route-9', alpha: 0.9 })]) });
  assert.deepEqual(orphan.findings.map((f) => [f.level, said(f)]), [['note', 'part "plug-a" is owned by "route-9", which is drawn in no frame, so whether it fades with its owner is not known · fix: draw "route-9" as a mark (owned(…, {id: "route-9"})), or leave the owner out']]);
  const apart = check('owner-alpha', { drawn: [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('route-9', 'route', [0, 0, 100, 4])] }, { t: 0.1, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('plug-a', 'part', [0, 0, 8, 8], { owner: 'route-9' })] }] });
  assert.equal(apart.notRun, 'not run: no owned mark is drawn in a frame with its owner');
  assert.equal(check('owner-alpha', { drawn: film({ from: 1, to: 1.1 }, () => [mark('d', 'device', [0, 0, 8, 8])]) }).notRun, 'not run: no mark is drawn with an owner');
});

test('stray-after-hide: an owner drawn in no frame is a note — when it hides cannot be seen', () => {
  const r = check('stray-after-hide', { drawn: film({ from: 1, to: 2 }, (t) => [mark('plug-a', 'part', [0, 0, 8, 8], { owner: 'route-9', alpha: ramp(t, 1.2, 1.5, 1, 0) })]) });
  assert.deepEqual(r.findings.map((f) => [f.level, f.message]), [['note', '"route-9" owns 1 mark but is drawn in no frame, so when it hides is not seen']]);
});

test('rests: a stillness cut by the record\'s end short of its limit is a note — it may run on; past its limit already, a warning', () => {
  const ends = (stillFrom) => film({ from: 10, to: 12 }, (t) => [mark('hero', 'hero', [100 + 30 * Math.min(t, stillFrom), 400, 240 + 30 * Math.min(t, stillFrom), 500])]);
  assert.deepEqual(check('rests', { drawn: ends(11.7) }).findings.map((f) => [f.level, said(f)]), [['note', 'the record ends on a still screen (0.3 s from 11.7 s): how long it rests is not known (at most 0.5 s) · fix: check a record that runs past the stillness']]);
  assert.deepEqual(check('rests', { drawn: ends(11) }).findings.map((f) => f.level), ['warn']);
});

test('quiet-stage: a record that starts with the hero already travelling says a change before its start is not seen — the twin of the end note (the reviewer\'s probe: from 10.5 s)', () => {
  const r = check('quiet-stage', { drawn: film({ from: 10.5, to: 12 }, (t) => [hero(t), mark('d1', 'device', [800, 200, 900, 300], { sig: t > 10.7 && t < 10.8 ? 'lit' : 'dark' })]) });
  assert.deepEqual(r.findings.map((f) => [f.level, f.message]), [
    ['warn', '"d1" changes while "hero" travels (10.5–11.0 s, settled 11.15 s)'],
    ['note', 'the record starts at 10.50 s with "hero" already travelling: a change before its start is not seen']]);
  assert.equal(r.findings[1].fix, 'check a record that starts before "hero" leaves');
  // started and ended inside one flight: one note says both
  const both = check('quiet-stage', { drawn: film({ from: 10.5, to: 10.9 }, (t) => [hero(t)]) });
  assert.deepEqual(both.findings.map(said), ['the record starts at 10.50 s with "hero" already travelling: a change before its start is not seen; the record ends at 10.90 s, before "hero" settles (11.05 s at the earliest: it is still moving at the record\'s end): a change after its end is not seen · fix: check a record that starts before "hero" leaves and runs until "hero" has settled']);
});
