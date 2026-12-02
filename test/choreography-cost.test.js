// What a check costs, counted in box comparisons (never timed), and what it lists: a drawn record is a kit's input, and
// a frame of thousands of marks must neither stall a check nor bury its findings. The counter is injected the way
// owners.js's is (critic.measure(input, {count})).
import test from 'node:test';
import assert from 'node:assert/strict';
import { labelsClear, restBeside, checkChoreography, CHOREOGRAPHY } from '../choreography.js';
import { mark } from './choreographyFrames.js';

const N = 4096;
const frame = (marks, t = 0) => ({ t, view: { z: 1, tx: 0, ty: 0 }, marks });
const meets = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
const grow = (b, m) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
/** The most of `others` any one of `boxes` meets, by trying every pair (the test's own count, independent of the code). */
const mostMet = (boxes, others) => Math.max(...boxes.map((a) => others.filter((b) => b !== a && meets(a, b)).length));

const layouts = {
  // a row of labels, each with a device lying over its right end (a few marks near each)
  row: { labels: () => Array.from({ length: N / 2 }, (_, i) => [mark(`L${i}`, 'label', [100 * i, 100, 100 * i + 80, 124]), mark(`D${i}`, 'device', [100 * i + 60, 90, 100 * i + 95, 140])]).flat(),
    rest: () => Array.from({ length: N / 2 }, (_, i) => [mark(`S${i}`, 'stop', [200 * i, 300, 200 * i + 100, 400]), mark(`P${i}`, 'piece', [200 * i + 50, 320, 200 * i + 150, 420])]).flat() },
  // the reviewer's probe: every label stacked 2 px under the last, every piece 1 px under the last over a stack of stops
  stacked: { labels: () => Array.from({ length: N }, (_, i) => mark(`L${i}`, 'label', [100, 100 + 2 * i, 180, 124 + 2 * i])),
    rest: () => Array.from({ length: N / 2 }, (_, i) => [mark(`S${i}`, 'stop', [600, 300 + i, 700, 400 + i]), mark(`P${i}`, 'piece', [650, 320 + i, 750, 420 + i])]).flat() },
};

for (const [name, layout] of Object.entries(layouts)) {
  test(`labels-clear at 4,096 marks in a frame (${name}) compares boxes at most 4·n·(k + 1) times — k the most marks one plate meets — and lists at most mostFindings`, () => {
    const marks = layout.labels(), plates = marks.filter((m) => m.role === 'label').map((m) => grow(m.box, 6));
    const k = mostMet(plates, [...plates, ...marks.filter((m) => m.role === 'device').map((m) => m.box)]);
    let compared = 0;
    const measured = labelsClear.measure({ drawn: [frame(marks)] }, { count: () => { compared += 1; } });
    assert.ok(compared <= 4 * N * (k + 1), `${compared} comparisons for n = ${N}, k = ${k}`);
    const kept = measured.filter((m) => m.who !== null);
    assert.ok(kept.length <= CHOREOGRAPHY.mostFindings.value * 2, 'over a thing, and past the safe area: each kept to its own list');
  });
  test(`rest-beside at 4,096 marks in a frame (${name}) compares boxes at most 4·n·(k + 1) times — k the most marks one piece meets`, () => {
    const marks = layout.rest(), pieces = marks.filter((m) => m.role === 'piece').map((m) => m.box);
    const k = mostMet(pieces, marks.map((m) => m.box));
    let compared = 0;
    restBeside.measure({ drawn: [frame(marks)] }, { count: () => { compared += 1; } });
    assert.ok(compared <= 4 * N * (k + 1), `${compared} comparisons for n = ${N}, k = ${k}`);
  });
}

test('a thousand pieces moving at once: quiet-stage lists 100 findings and one closing finding with the exact count of the rest (999,000 in all)', () => {
  const drawn = Array.from({ length: 41 }, (_, k) => { const t = 10 + k / 30, x = Math.min(1, Math.max(0, (t - 10.2) / 0.5)) * 100; return frame(Array.from({ length: 1000 }, (_, i) => mark(`p${i}`, 'piece', [i + x, i, i + x + 10, i + 10])), t); });
  const r = checkChoreography({ drawn }), quiet = r.findings.filter((f) => f.critic === 'quiet-stage');
  assert.equal(quiet.length, CHOREOGRAPHY.mostFindings.value + 1);
  assert.deepEqual(quiet.at(-1), { critic: 'quiet-stage', who: null, level: 'warn', message: '998900 more quiet-stage warnings not listed (the first 100 are)', fix: 'fix the listed ones and check again; the fixes of the rest are not worked out' });
  // the measures keep each flight's summary and the listed changes, never the 998,900 others
  assert.ok(r.measures['quiet-stage'].length <= 1000 + CHOREOGRAPHY.mostFindings.value + 1);
  assert.equal(r.measures['quiet-stage'].filter((m) => m.basis.change === null).reduce((sum, m) => sum + m.basis.changes, 0), 999000, 'every flight counts its own changes exactly');
});

test('a critic with no list of its own is capped by the check: 300 parts brighter than their owner give 100 findings and "200 more"', () => {
  const marks = [mark('route-1', 'route', [0, 0, 600, 4], { alpha: 0.1 }), ...Array.from({ length: 300 }, (_, i) => mark(`plug-${i}`, 'part', [2 * i, 0, 2 * i + 2, 4], { owner: 'route-1', alpha: 0.9 }))];
  const owner = checkChoreography({ drawn: [frame(marks)] }).findings.filter((f) => f.critic === 'owner-alpha');
  assert.equal(owner.length, 101);
  assert.equal(owner.at(-1).message, '200 more owner-alpha warnings not listed (the first 100 are)');
});

test('labels stacked 2 px apart — the reviewer\'s probe, 512 marks on two identical frames — list 100 findings and count the rest exactly', () => {
  const marks = Array.from({ length: 512 }, (_, i) => mark(`L${i}`, 'label', [100, 100 + 2 * i, 180, 124 + 2 * i]));
  const r = checkChoreography({ drawn: [frame(marks, 0), frame(marks, 1)] }), found = r.findings.filter((f) => f.critic === 'labels-clear');
  // plates 36 px tall, 2 px apart: each meets the next 17; 495 × 17 + (16 + 15 + … + 1) = 8,551 pairs; and the plates past
  // the safe area's bottom edge (700 px): plate bottoms at 130 + 2i, past it for labels 286 to 511, 226 of them
  const pairs = Array.from({ length: 512 }, (_, i) => Math.min(17, 511 - i)).reduce((a, b) => a + b, 0), past = 512 - 286;
  assert.equal(pairs, 8551);
  assert.equal(found.length, 101);
  assert.equal(found.at(-1).message, `${pairs + past - 100} more labels-clear warnings not listed (the first 100 are)`);
});
