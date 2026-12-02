// R1 · quiet-stage: the design's case table rows 1–9 (docs/design/2026-12-choreography.md §6), and a control: the fault
// the critic exists for, rebuilt as plain data. Frames at 30 a second unless said; boxes in frame px at 1600 × 900.
import test from 'node:test';
import assert from 'node:assert/strict';
import { quietStage } from '../choreography.js';
import { film, mark, unowned, hero, ramp, said, check } from './choreographyFrames.js';

const WINDOW = { from: 9, to: 12.5 };
const quiet = (input) => check('quiet-stage', input);

test('case 1 · quiet-stage: the hero moves 5 px a frame over 10.0–11.0 s and nothing else changes — pass', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), mark('b1', 'badge', [600, 300, 620, 320]), mark('d1', 'device', [800, 200, 900, 300])]) });
  assert.deepEqual(r.findings, []);
  assert.equal(r.notRun, null);
  const flight = r.measures.find((m) => m.basis.change === null);
  assert.deepEqual([flight.who, flight.basis.open, flight.basis.last, flight.basis.changes], ['hero', 10, 11, 0]);
  assert.ok(Math.abs(flight.basis.settled - 11.15) < 1e-12, 'settled 0.15 s after the last moving frame');
});

test('case 2 · quiet-stage: as 1, badge "b1" alpha 0 → 1 over 10.4–10.6 s — warn, and the case table\'s words', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), mark('b1', 'badge', [600, 300, 620, 320], { alpha: ramp(t, 10.4, 10.6, 0, 1) })]) });
  assert.equal(r.findings.length, 1);
  const [f] = r.findings;
  assert.deepEqual([f.critic, f.who, f.level], ['quiet-stage', 'b1', 'warn']);
  // the case table shortens the fix; section 4's full words end "… with a reason"
  assert.ok(said(f).startsWith('"b1" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero"'), said(f));
  assert.equal(said(f), '"b1" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero" with a reason');
});

test('case 3 · quiet-stage: as 2, with the reaction {of: "hero", mark: "b1", because: "lights as it lands"} — pass, and the record keeps the reason', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), mark('b1', 'badge', [600, 300, 620, 320], { alpha: ramp(t, 10.4, 10.6, 0, 1) })]), plan: { reactions: [{ of: 'hero', mark: 'b1', because: 'lights as it lands' }] } });
  assert.deepEqual(r.findings, []);
  assert.deepEqual(r.measures.find((m) => m.basis.change === null).basis.reactions, [{ mark: 'b1', because: 'lights as it lands' }]);
});

test('case 4 · quiet-stage: as 1, label "L" enters at 11.05 s (frames at 20 a second, so 11.05 s is a frame) — warn: it may enter at 11.15 s', () => {
  const r = quiet({ drawn: film({ ...WINDOW, rate: 20 }, (t) => [hero(t), t >= 11.05 - 1e-9 ? mark('L', 'label', [300, 200, 380, 230]) : null]) });
  assert.equal(r.findings.length, 1);
  assert.ok(said(r.findings[0]).startsWith('"L" enters 0.05 s after "hero" stops; it may enter at 11.15 s'), said(r.findings[0]));
  assert.equal(r.findings[0].fix, 'start it at 11.15 s or later, or declare it a reaction of "hero" with a reason');
});

test('case 5 · quiet-stage: as 1, an unowned mark\'s alpha changes at 10.5 s — warn: something drawn outside any mark changes at its box', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), unowned([500, 600, 540, 640], { alpha: t >= 10.5 - 1e-9 ? 0.4 : 0.8 })]) });
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].who, null);
  assert.equal(said(r.findings[0]), 'something drawn outside any mark changes at [500, 600, 540, 640] · fix: draw it inside owned(…) so the check can name it');
});

test('case 6 · quiet-stage: the group (a b); a and b move together — pass (without the group, each is found moving in the other\'s flight)', () => {
  const at = (t) => { const x = ramp(t, 10, 11, 0, 150); return [mark('a', 'piece', [100 + x, 100, 160 + x, 160]), mark('b', 'piece', [100 + x, 300, 160 + x, 360])]; };
  const grouped = quiet({ drawn: film(WINDOW, at), plan: { groups: '(a b)' } });
  assert.deepEqual(grouped.findings, []);
  assert.deepEqual(grouped.measures.filter((m) => m.basis.change === null).map((m) => m.basis.movers), [['a', 'b']]);
  const apart = quiet({ drawn: film(WINDOW, at) });
  assert.deepEqual(apart.findings.map((f) => [f.who, f.message]), [['b', '"b" moves while "a" travels (10.0–11.0 s, settled 11.15 s)'], ['a', '"a" moves while "b" travels (10.0–11.0 s, settled 11.15 s)']]);
});

test('case 7 · quiet-stage: the hero drifts 0.1 px a frame — pass, and it is not a mover', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => { const x = (t - 9) * 3; return [mark('hero', 'hero', [100 + x, 400, 240 + x, 500]), mark('b1', 'badge', [600, 300, 620, 320], { alpha: ramp(t, 10.4, 10.6, 0, 1) })]; }) });
  assert.deepEqual(r.findings, []);
  assert.deepEqual(r.measures, [{ who: null, value: 0, basis: { change: null, flights: 0 } }], 'no flight: nothing travels');
});

test('case 8 · quiet-stage: as 1, badge "b2" keeps its box and alpha and its colour changes (sig differs) at 10.5 s — warn', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), mark('b2', 'badge', [600, 300, 620, 320], { sig: t >= 10.5 - 1e-9 ? 'b2-red' : 'b2-grey' })]) });
  assert.equal(r.findings.length, 1);
  assert.equal(said(r.findings[0]), '"b2" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero" with a reason');
});

test('case 9 · quiet-stage: as 1, device "d1" moves 3 px a frame from 10.5 s, its sig equal (a pure move) — warn: a move is a change', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => { const x = ramp(t, 10.5, 10.8, 0, 27); return [hero(t), mark('d1', 'device', [800 + x, 200, 900 + x, 300])]; }) });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.startsWith('"d1" moves while "hero" travels'), r.findings[0].message);
  assert.equal(said(r.findings[0]), '"d1" moves while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero" with a reason');
});

test('control · quiet-stage finds its fault rebuilt as plain data: a device pulses and a cable fades in while the hero flies; its own plug rides with it; the camera pans', () => {
  // the camera pans 2 px a frame the whole time: no mark that stands still in the world reads as changed
  const view = (t) => ({ z: 0.8, tx: -60 * (t - 9), ty: 10 });
  const world = (box, t) => [box[0] * 0.8 - 60 * (t - 9), box[1] * 0.8 + 10, box[2] * 0.8 - 60 * (t - 9), box[3] * 0.8 + 10];
  const drawn = film({ from: 19, to: 23, view }, (t) => {
    const x = ramp(t, 20, 21.5, 0, 600);
    return [mark('hero', 'hero', world([100 + x, 400, 240 + x, 500], t)), mark('hero-shadow', 'part', world([110 + x, 500, 230 + x, 510], t), { owner: 'hero' }),
      mark('d4', 'device', world([900, 100, 1000, 200], t), { sig: t > 20.8 && t < 21 ? 'd4-bright' : 'd4' }), mark('w2', 'route', world([300, 600, 900, 610], t), { alpha: ramp(t, 21, 21.4, 0, 1) }),
      mark('stop-1', 'stop', world([1200, 380, 1280, 460], t))];
  });
  const r = quiet({ drawn });
  assert.deepEqual(r.findings.map((f) => [f.who, f.message.split(' (')[0]]), [['d4', '"d4" changes while "hero" travels'], ['w2', '"w2" changes while "hero" travels']]);
  // and the critic called alone, on the caller's own input, measures the same
  assert.deepEqual(quietStage.measure({ drawn }).filter((m) => m.basis.change !== null).map((m) => m.who), ['d4', 'w2']);
});

test('a mark named "#unowned-0" changing beside an unowned mark that changes: both are found — names and unowned marks are kept apart (the reviewer\'s probe)', () => {
  const r = quiet({ drawn: film(WINDOW, (t) => [hero(t), mark('#unowned-0', 'badge', [600, 300, 620, 320], { alpha: t >= 10.5 - 1e-9 ? 0.5 : 1 }), unowned([500, 600, 540, 640], { alpha: t >= 10.5 - 1e-9 ? 0.4 : 0.8 })]) });
  assert.deepEqual(r.findings.map(said), ['"#unowned-0" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero" with a reason',
    'something drawn outside any mark changes at [500, 600, 540, 640] · fix: draw it inside owned(…) so the check can name it']);
});
