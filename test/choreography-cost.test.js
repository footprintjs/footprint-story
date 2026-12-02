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

// ---- the work bound (work.js): at the real bounds a check ends, and says how far it got --------------------------
import { routeShape, quietStage } from '../choreography.js';

const MOST = CHOREOGRAPHY.mostPairs.value;
/** The critic's stop entry from a measure, and the check's stop note. */
const stopOf = (measured) => measured.find((m) => m.who === null && m.basis.stopped);
const stopNote = (input, critic) => checkChoreography(input).findings.find((f) => f.critic === critic && f.message.includes(' stopped after '));

test(`route-shape at the plan's bounds — 1,024 routes of 256 points, all in one region — stops within mostPairs (${MOST}) plus one pair's work, and its note gives the exact count`, () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const plan = { routes: Array.from({ length: 1024 }, (_, i) => ({ id: `r${i}`, from: 'a', to: 'b', points: Array.from({ length: 256 }, () => [Math.round(rnd() * 1000), Math.round(rnd() * 800)]), width: 3 })) };
  const drawn = [frame([mark('x', 'device', [0, 0, 10, 10])])];
  let compared = 0;
  const measured = routeShape.measure({ drawn, plan }, { count: () => { compared += 1; } }), stop = stopOf(measured);
  // one pair of routes: each of 255 stretches looked up in the other's index (its slice) and tested — at most 2 × 255 × 255
  assert.ok(compared <= MOST + 2 * 255 * 255, `${compared} comparisons`);
  assert.equal(stop.value, compared, 'the stop entry counts every comparison');
  const note = stopNote({ drawn, plan }, 'route-shape');
  assert.equal(note.level, 'note');
  assert.ok(note.message.startsWith(`route-shape stopped after ${compared} comparisons (the most a critic makes in a check, CHOREOGRAPHY.mostPairs: ${MOST}): the crossings of `) && note.message.endsWith('not judged — not passed'), note.message);
  assert.equal(note.fix, 'check fewer routes at once');
  // an ordinary plan — 1,024 routes of 256 points, each in a lane of its own — is checked whole, far under the bound
  const lanes = { routes: Array.from({ length: 1024 }, (_, i) => ({ id: `l${i}`, from: 'a', to: 'b', points: Array.from({ length: 256 }, (_, k) => [4 * k, 10 * i]), width: 3 })) };
  let few = 0;
  assert.equal(stopOf(routeShape.measure({ drawn, plan: lanes }, { count: () => { few += 1; } })), undefined);
  assert.ok(few < MOST / 10, `${few} comparisons`);
});

for (const [critic, measureOf, marks, slackName] of [
  ['labels-clear', labelsClear, () => layouts.stacked.labels(), 'one frame'],
  ['rest-beside', restBeside, () => layouts.stacked.rest(), 'one frame'],
]) {
  test(`${critic} at 4,096 marks a frame over enough frames to pass the bound stops within mostPairs plus ${slackName}'s work, and its note gives the exact count`, () => {
    const m = marks();
    let one = 0;
    measureOf.measure({ drawn: [frame(m)] }, { count: () => { one += 1; } });
    const frames = Math.ceil(MOST / one) + 3, drawn = Array.from({ length: frames }, (_, k) => frame(m, k));
    let compared = 0;
    const stop = stopOf(measureOf.measure({ drawn }, { count: () => { compared += 1; } }));
    assert.ok(stop, 'it stopped');
    assert.ok(compared <= MOST + one, `${compared} comparisons, one frame ${one}`);
    assert.equal(stop.value, compared);
    const note = stopNote({ drawn }, critic);
    assert.match(note.message, new RegExp(`^${critic} stopped after ${compared} comparisons \\(the most a critic makes in a check, CHOREOGRAPHY.mostPairs: ${MOST}\\): frames 0 to \\d+ of ${frames} judged \\(to \\d+\\.00 s\\); the frames from \\d+\\.00 s on not judged — not passed$`));
  });
}

test('quiet-stage counts each flight against each change in its window: 1,500 pieces moving at once stop at the bound with a note', () => {
  const drawn = Array.from({ length: 41 }, (_, k) => { const t = 10 + k / 30, x = Math.min(1, Math.max(0, (t - 10.2) / 0.5)) * 100; return frame(Array.from({ length: 1500 }, (_, i) => mark(`p${i}`, 'piece', [i + x, i, i + x + 10, i + 10])), t); });
  let compared = 0;
  const stop = stopOf(quietStage.measure({ drawn }, { count: () => { compared += 1; } }));
  assert.ok(stop && compared <= MOST + 1500, `${compared} comparisons`);
  assert.match(stopNote({ drawn }, 'quiet-stage').message, /^quiet-stage stopped after \d+ comparisons .*: \d+ of 1500 flights judged; the flights from 10\.2 s on not judged — not passed$/);
});

test('the list is the most severe first: 1,000 pieces moving together and a record that ends mid-flight list warnings until they run out, and the closing line counts each level', () => {
  const drawn = Array.from({ length: 30 }, (_, k) => { const t = 10 + k / 30, x = Math.max(0, t - 10.2) * 200; return frame(Array.from({ length: 1000 }, (_, i) => mark(`p${i}`, 'piece', [i + x, i, i + x + 10, i + 10])), t); });
  const quiet = checkChoreography({ drawn }).findings.filter((f) => f.critic === 'quiet-stage');
  assert.deepEqual(quiet.slice(0, 100).map((f) => f.level), Array(100).fill('warn'));
  assert.equal(quiet.length, 101);
  assert.deepEqual([quiet[100].level, quiet[100].message], ['warn', '998900 more quiet-stage warnings and 1000 more notes not listed (the first 100 are)']);
});
