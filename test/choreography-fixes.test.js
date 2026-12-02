// Every fix a critic prints, applied exactly as printed, clears its finding — or the fix says it cannot promise to.
// A fix is a number an author types; one that does not clear its own finding sends them round in a loop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, ramp, said, check } from './choreographyFrames.js';

const still = (marks) => film({ from: 5, to: 5.1 }, () => marks);
const STEP = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
/** A box moved as a fix says ("move it 38 px left", "rest it 28 px to the right"). */
function moveBy(fix, box) {
  const m = /(?:move|rest) (?:it|"[^"]+") (\d+) px (?:to the )?(up|right|down|left)/.exec(fix);
  assert.ok(m, fix);
  const [dx, dy] = STEP[m[2]].map((v) => v * Number(m[1]));
  return [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy];
}

test('labels-clear: the nearest clear side, applied as printed, leaves the label over nothing (cases 10, 11, 12 and the README\'s example)', () => {
  const scenes = [
    { marks: [mark('D', 'device', [156, 80, 260, 160]), mark('L', 'label', [100, 100, 188, 124])], who: 'L' },
    { marks: [mark('L1', 'label', [100, 100, 180, 124]), mark('L2', 'label', [184, 100, 264, 124])], who: 'L1' },
    { marks: [mark('hero', 'hero', [400, 400, 540, 500]), mark('K', 'keyword', [420, 380, 520, 410]), mark('D', 'device', [500, 370, 600, 420])], who: 'K', plan: { keywords: [{ id: 'K', rides: 'hero' }] } },
    // the README's and the design's example: 38 % of the plate over the device, 46 px up the nearest clear side
    { marks: [mark('box-2', 'device', [144, 108, 260, 220]), mark('name-2', 'label', [100, 100, 188, 148])], who: 'name-2', expect: 'label "name-2" lies over device "box-2" (38 % of the plate) · fix: place it as a callout (callout: true), or move it 46 px up, the nearest clear side' },
  ];
  for (const { marks, who, plan, expect } of scenes) {
    const [f] = check('labels-clear', { drawn: still(marks), plan }).findings;
    if (expect) assert.equal(said(f), expect);
    const moved = marks.map((m) => (m.id === who ? { ...m, box: moveBy(f.fix, m.box) } : m));
    assert.deepEqual(check('labels-clear', { drawn: still(moved), plan }).findings, [], `${who} after "${f.fix}"`);
  }
});

test('labels-clear: when the label or what it lies over moves, the fix says it is for the frame where it lies over most, and to check again', () => {
  const drawn = film({ from: 5, to: 6 }, (t) => [mark('D', 'device', [156, 80, 260, 160]), mark('L', 'label', [100 + ramp(t, 5, 6, 0, 20), 100, 188 + ramp(t, 5, 6, 0, 20), 124])]);
  const [f] = check('labels-clear', { drawn }).findings;
  // at 6.0 s the plate [114, 94, 214, 130] has 58 of its 100 px over the device: up 50 px clears it there (left needs 58)
  assert.equal(said(f), 'label "L" lies over device "D" (58 % of the plate) · fix: place it as a callout (callout: true), or move it 50 px up, the nearest clear side where it lies over most (6.0 s) — it moves, so check again');
});

test('rest-beside: the nearest side with room, applied as printed, leaves the stop and its badge 90 % visible (case 14 and the control\'s landing)', () => {
  const scenes = [[mark('S', 'stop', [600, 300, 700, 400]), mark('hero', 'hero', [662, 280, 802, 420])],
    [mark('S2', 'stop', [700, 300, 800, 400]), mark('S2-badge', 'badge', [760, 290, 800, 310], { owner: 'S2' }), mark('d', 'device', [830, 250, 1000, 450]), mark('hero', 'hero', [730, 280, 830, 380])]];
  for (const marks of scenes) {
    const [f] = check('rest-beside', { drawn: still(marks) }).findings;
    const moved = marks.map((m) => (m.id === 'hero' ? { ...m, box: moveBy(f.fix, m.box) } : m));
    assert.deepEqual(check('rest-beside', { drawn: still(moved) }).findings, [], `after "${f.fix}"`);
  }
});

test('keyword-hold: held to the time the fix prints, the key word reads (case 30)', () => {
  const word = (until) => film({ from: 12.5, to: 15, rate: 50 }, (t) => [t >= 13 && t < until ? mark('K', 'keyword', [720, 360, 860, 390], { alpha: ramp(t, 13, 13.1, 0, 1) }) : null]);
  const [f] = check('keyword-hold', { drawn: word(13.72 + 1e-9), plan: { keywords: [{ id: 'K', text: 'LANDS' }] } }).findings;
  assert.equal(f.fix, 'hold it to 14.10 s');
  assert.deepEqual(check('keyword-hold', { drawn: word(14.1 + 1e-9), plan: { keywords: [{ id: 'K', text: 'LANDS' }] } }).findings, []);
});

test('route-shape: the stroke width the fix prints, at that zoom, is wide enough (case 19)', () => {
  const route = (width) => ({ id: 'a→b', from: 'a.out', to: 'b.in', points: [[100, 300], [700, 300]], width });
  const view = { z: 0.7, tx: 100, ty: 50 }, at = (x, y) => [x * 0.7 + 100, y * 0.7 + 50];
  const drawn = film({ from: 2, to: 2.2, view }, () => [mark('a→b', 'route', [...at(100, 300), ...at(700, 300)]), mark('pa', 'part', [...at(100, 300).map((v) => v - 4), ...at(100, 300).map((v) => v + 4)], { owner: 'a→b' }), mark('pb', 'part', [...at(700, 300).map((v) => v - 4), ...at(700, 300).map((v) => v + 4)], { owner: 'a→b' })]);
  const [f] = check('route-shape', { drawn, plan: { routes: [route(2.5)] } }).findings;
  const width = Number(/^width ([\d.]+) at this zoom$/.exec(f.fix)[1]);
  assert.equal(width, 3.6);
  assert.deepEqual(check('route-shape', { drawn, plan: { routes: [route(width)] } }).findings, []);
});
