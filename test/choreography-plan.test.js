// Round 4's case table (docs/design/2026-12-choreography.md §9), a test a row: the planners from an author's intent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planChoreography, planSchedule, planRests, planCallouts, planRoutes, planFrame, PLANNERS, SPRING_ROLES, choreographyAt, checkChoreography, CHOREOGRAPHY } from '../choreography.js';
import { readFeel, settleTime } from '../motion.js';
import { kit as workedKit, intent as workedIntent } from './support/plan-worked.mjs';
import { rowKit, rowIntent } from './support/plan-kits.mjs';
import { drawPlan } from './support/plan-drawer.mjs';

const warns = (findings) => findings.filter((f) => f.level === 'warn');
const said = (findings, who) => findings.filter((f) => f.who === who).map((f) => `${f.message} · fix: ${f.fix}`);
/** Home's zoom for a row kit's plan (the plate margin is 6 frame px, so 6 ÷ zoom in the world). */
const homeZoom = (c) => { const b = c.callouts[0].box, p = c.callouts[0].plate; return 6 / (b[1] - p[1]); };
const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('P1 the worked film: the plan the design shows, one note, one pass, no warning', () => {
  const plan = planChoreography(workedIntent, workedKit);
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.movers[0].ways[0].points));
  assert.deepEqual(warns(plan.findings), []);
  assert.deepEqual(plan.findings.map((f) => [f.planner, f.who, f.level]), [['schedule', 'opening', 'note']]);
  assert.deepEqual(plan.decisions, { passes: 1, taken: [], reported: [], label: 'clean in one pass' });
  const r4 = (t) => Number(t.toFixed(4));
  assert.deepEqual(plan.movers.map((m) => [m.id, m.from, m.to, m.routes, m.reverse, r4(m.leaves), r4(m.arrives)]), [
    ['hero', 'a', 'b', ['a→b'], [false], 6.5, 7.9], ['hero', 'b', 'c', ['b→c'], [false], 8.5375, 9.4], ['hero', 'c', 'd', ['c→d'], [false], 14.2, 15.6], ['reply', 'd', 'c', ['c→d'], [true], 17.2, 18.4]]);
  close(plan.movers[0].still, 7.9 + settleTime(SPRING_ROLES.hero)); close(plan.movers[0].settles, plan.movers[0].still + 0.15);
  assert.match(plan.movers[1].why, /^waits 0\.14 s for its own landing, on its phrase \(8\.40–9\.40 s\)/);
  assert.deepEqual(plan.stands.map((s) => [s.piece, s.stop, s.box, s.side, s.moved]), [
    ['hero', 'a', [246, 318, 386, 402], 'right', null], ['hero', 'b', [666, 296, 806, 380], 'right', { side: 'up', by: 22 }], ['hero', 'c', [1086, 398, 1226, 482], 'right', null],
    ['hero', 'd', [1234, 398, 1374, 482], 'left', null], ['reply', 'd', [1314, 420, 1374, 460], 'left', null], ['reply', 'c', [1086, 420, 1146, 460], 'right', null]]);
  assert.equal(plan.stands[1].why, 'right of "b", the side its route leaves by, 22 px up: device "crate" lies under that side\'s place');
  // each plate is its text box grown by the critic's margin: 6 FRAME px, so 6 ÷ home's zoom (1.1) in the world
  assert.deepEqual(plan.callouts.map((c) => [c.id, c.side, c.step, c.plate]), [['name-a', 'below', 0, [139.5455, 434.5455, 220.4545, 475.4545]], ['name-b', 'below', 0, [563.5455, 434.5455, 636.4545, 475.4545]], ['name-c', 'below', 0, [984.5455, 514.5455, 1055.4545, 555.4545]],
    ['name-d', 'below', 0, [1402.5455, 514.5455, 1477.4545, 555.4545]], ['tag-old', 'below', 0, [1102.5455, 496.5455, 1209.4545, 533.4545]], ['tag-new', 'below', 1, [1062.5455, 520.5455, 1249.4545, 557.4545]], ['berth', 'above', 0, [939.5455, 302.5455, 1100.4545, 365.4545]]]);
  assert.deepEqual(plan.callouts[0].pointer, [[180, 434.5455], [180, 420]]);
  assert.ok(plan.callouts.every((c) => c.placed && c.clear));
  assert.equal(plan.callouts.at(-1).pointer, null);
  assert.deepEqual(plan.routes.map((r) => [r.id, r.bends, r.detour, r.points.length, r.clear]), [['a→b', 0, 1, 2, true], ['b→c', 1, 1.0531, 7, true], ['c→d', 0, 1, 2, true]]);
  assert.match(plan.routes[1].why, /^one bend, an elbow 200 px out of "b\.out", rounded \(radius 40, 4 stretches\): detour 1\.05 \(at most 1\.25\); nearer ways fail: passes under device "crate"$/);
  assert.deepEqual(plan.framings, { home: { z: 1.1, tx: -91, ty: -70 }, 'close-c': { z: 2.07, tx: -1465.61, ty: -520.1 } });
  assert.deepEqual(plan.pushes.map((p) => [p.framing, p.at, p.inSeconds, p.until, p.backEnd]), [['close-c', 10.4, 1.91, 13.6, 15.51]]);
  // every still stretch a record may read past 0.5 s (its seen length plus CHOREOGRAPHY.sampleMargin) is a planned rest;
  // the old label is read while the camera pushes in (a camera move is motion), the new one during the close's hold
  assert.deepEqual(plan.plannedRests.map((r) => [r.why, r.reads ?? null]), [['after hero travels to b, before hero travels to c (0.42 s)', null], ['after hero travels to c, before name-a leaves (0.42 s)', null],
    ['reading "to: Quay, berth 4" (0.38 s)', 'to: Quay, berth 4'], ['after hero travels to d, before hero leaves (0.48 s)', null], ['after reply travels to c, to the film\'s end (0.78 s)', null]]);
  assert.deepEqual(plan.checkInput.plan.moments, [{ at: 10.4, until: 15.51, why: 'the change at the yard' }]);
  assert.deepEqual(plan.checkInput.plan.keywords, [{ id: 'berth', text: 'BERTH 4' }]);
  assert.deepEqual(Object.keys(plan.checkInput.plan), ['movers', 'reactions', 'plannedRests', 'routes', 'keywords', 'moments', 'film']);
  const e = plan.emphasis.find((x) => x.kind === 'change');
  assert.deepEqual([e.out, e.struck, e.in].map((t) => Number(t.toFixed(4))), [10.0375, 11.45, 12.2]);
  assert.deepEqual(plan.emphasis.find((x) => x.kind === 'hero-size'), { kind: 'hero-size', piece: 'hero', width: 184.8, needs: 170, why: '140 px × home zoom 1.1 × 1.2 at 1080p' });
});

test('P2 a go on a 1.1 s phrase fills it; on a 4 s phrase it travels travelMost and lands early', () => {
  const at = (phrase) => planSchedule(rowIntent({ beats: [{ go: 'hero', to: 's1', at: phrase }] }), rowKit()).movers[0];
  const a = at([1, 2.1]), b = at([1, 5]);
  assert.deepEqual([a.leaves, a.arrives, a.travel], [1, 2.1, 1.1]);
  close(b.travel, CHOREOGRAPHY.travelMost.value);
  assert.match(b.why, /: 2\.5 s \(at least 0\.60 s, at most 2\.50\)/);
});

test('P3 a phrase too short for its move: a warning, and the move keeps its least time', () => {
  const s = planSchedule(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [1, 1.3] }] }), rowKit());
  assert.deepEqual(said(s.findings, 'hero'), ['"hero" needs 0.60 s to reach "s1"; its phrase lasts 0.3 s, so it lands 0.3 s after it ends · fix: name a longer phrase in at, or a stop nearer']);
  close(s.movers[0].travel, 0.6);
  // an author's own seconds faster than it may travel is said too
  const fast = planSchedule(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [1, 3], seconds: 0.3 }] }), rowKit());
  assert.match(said(fast.findings, 'hero')[0], /^"hero" is asked to reach "s1" in 0\.3 s, faster than it may travel \(it needs 0\.60 s\) · fix: seconds: 0\.60 or more/);
});

test('P4 two movers asked at once, ungrouped: the second waits and warns; grouped, one mover', () => {
  const kit = rowKit({ pieces: { helper: { role: 'piece', size: [60, 40] } } }), pieces = [{ id: 'hero', starts: 's0' }, { id: 'helper', starts: 's0' }];
  const s = planSchedule(rowIntent({ pieces, beats: [{ go: 'hero', to: 's1', at: [5, 6] }, { go: 'helper', to: 's1', at: [5.2, 6] }] }), kit);
  assert.deepEqual(said(s.findings, 'helper'), ['"helper" cannot leave inside its phrase (5.20–6.00 s): "hero" travels until 6.64 s · fix: name them in one breath, \'(hero helper)\', or a later phrase']);
  assert.ok(s.movers[1].leaves >= s.movers[0].settles - 1e-9, 'one mover at a time');
  const g = planSchedule(rowIntent({ pieces, groups: '(hero helper)', beats: [{ go: ['hero', 'helper'], to: 's1', at: [5, 6] }] }), kit);
  assert.deepEqual(g.movers.map((m) => [m.id, m.pieces]), [['hero helper', ['hero', 'helper']]]);
  close(g.movers[0].still, 6 + settleTime(SPRING_ROLES.hero));   // the slower spring of the two (hero 0.49 s, piece 0.38 s)
  // a list in a go is the group itself (M2): no intent.groups needed, and checkInput carries it for the critics
  const listed = planChoreography(rowIntent({ pieces, beats: [{ go: ['hero', 'helper'], to: 's1', at: [6.5, 7.5] }] }), kit);
  assert.deepEqual([listed.movers[0].id, listed.checkInput.plan.groups], ['hero helper', '(hero helper)']);
  assert.throws(() => planSchedule(rowIntent({ pieces: [...pieces, { id: 'third', starts: 's0' }], beats: [{ go: ['hero', 'helper'], to: 's1', at: [5, 6] }, { go: 'hero', to: 's0', at: [7, 8] }, { go: ['hero', 'third'], to: 's1', at: [9, 10] }] }), rowKit({ pieces: { helper: { role: 'piece', size: [60, 40] }, third: { role: 'piece', size: [60, 40] } } })),
    /beats\[2\]\.go: "hero" and "third" go together, but "hero" and "helper" are one group in beats\[0\] — a piece moves with one group/);
});

test('P5–P6 a label or a spot asked during a flight enters at the settle; past its phrase, a warning naming the mover', () => {
  const kit = rowKit({ measured: { n: [40, 20] } });
  const s = planSchedule(rowIntent({ labels: [{ id: 'n', of: 's1', text: 'Hi' }], beats: [{ go: 'hero', to: 's1', at: [5, 6] }, { show: 'n', at: [6.0, 7.0] }, { spot: 's1', at: [6.0, 7.0], until: [9, 9.5] }] }), kit);
  const n = s.showings.find((x) => x.id === 'n'), spot = s.showings.find((x) => x.kind === 'spot');
  close(n.enters, s.movers[0].settles); close(spot.enters, s.movers[0].settles);
  assert.match(n.why, /^enters at 6\.64 s \(asked 6\.00 s: it waits for the settle\)/);
  assert.deepEqual(warns(s.findings), []);
  const late = planSchedule(rowIntent({ labels: [{ id: 'n', of: 's1', text: 'Hi' }], beats: [{ go: 'hero', to: 's1', at: [5, 6] }, { show: 'n', at: [6.0, 6.3] }] }), kit);
  assert.deepEqual(said(late.findings, 'n'), ['"n" cannot enter while its phrase is said: "hero" travels until 6.64 s (its phrase 6.00–6.30 s, beats[1]) · fix: name a later phrase, or move beats[0] earlier']);
});

test('P7 a go asked while a label enters, or inside a change, waits for it; past its phrase, a warning', () => {
  const kit = rowKit({ measured: { n: [40, 20], o: [80, 20], w: [80, 20] } });
  const s = planSchedule(rowIntent({ labels: [{ id: 'n', of: 's1', text: 'Hi' }], beats: [{ show: 'n', at: 1 }, { go: 'hero', to: 's1', at: [1.1, 3] }] }), kit);
  close(s.movers[0].leaves, 1 + 0.4125);
  assert.match(s.movers[0].why, /^waits 0\.31 s for "n" to finish/);
  const c = planSchedule(rowIntent({ labels: [{ id: 'o', of: 'hero', text: 'old' }, { id: 'w', of: 'hero', text: 'new' }], beats: [{ change: 'hero', stop: 's0', from: 'o', to: 'w', beats: [1, 2.5, 3] }, { go: 'hero', to: 's1', at: [2, 2.4] }] }), kit);
  const done = c.changes[0].done;
  assert.ok(c.movers[0].leaves >= done - 1e-9, 'the piece rests through its change');
  assert.match(said(c.findings, 'hero')[0], /^"hero" cannot leave inside its phrase \(2\.00–2\.40 s\)/);
});

test('P8 beats written out of time order are planned in time order; each why names its written index', () => {
  const s = planSchedule(rowIntent({ n: 3, beats: [{ go: 'hero', to: 's2', at: [5, 6] }, { go: 'hero', to: 's1', at: [1, 2] }] }), rowKit({ n: 3 }));
  assert.deepEqual(s.movers.map((m) => [m.beat, m.to]), [[1, 's1'], [0, 's2']]);
});

test('P9 a key word whose until comes before it has been read is held by the reading law', () => {
  const s = planSchedule(rowIntent({ beats: [{ keyword: 'k', text: 'ONE TWO THREE FOUR', on: 's0', at: 1, until: 2.2 }] }), rowKit({ measured: { k: [200, 40] } }));
  const k = s.showings.find((x) => x.id === 'k');
  close(k.leaves, k.whole + 1.2);
  assert.match(k.why, /held to be read: 1\.20 s from whole \(the reading law\), past its until/);
});

test('P10 a change whose "struck" phrase ends before the old label has read: a warning, and the strike waits', () => {
  const s = planSchedule(rowIntent({ labels: [{ id: 'o', of: 'hero', text: 'to: there' }, { id: 'w', of: 'hero', text: 'to: here' }], beats: [{ change: 'hero', stop: 's0', from: 'o', to: 'w', beats: [[1, 1.2], [1.6, 2.0], [3, 3.2]] }] }), rowKit({ measured: { o: [80, 20], w: [80, 20] } }));
  assert.deepEqual(said(s.findings, 'o'), ['the old label "to: there" reads 0.59 s whole by the end of its "struck" phrase (needs 1.00) · fix: move "struck" 0.42 s later']);
  const old = s.showings.find((x) => x.id === 'o');
  close(old.struck, old.whole + 1);
});

test('P11–P12 still stretches: a long one is a note; a reading hold is a planned rest that names what is read', () => {
  const s = planFrame(rowIntent({ n: 3, beats: [{ go: 'hero', to: 's1', at: [6.2, 7.2] }, { go: 'hero', to: 's2', at: [10, 11] }] }), rowKit({ n: 3 }));
  assert.match(said(s.findings, s.findings.find((f) => f.who?.startsWith('still at 7'))?.who)[0], /^the plan leaves the screen still 2\.\d+ s from 7\.\d+ s \(after hero travels to s1, before hero travels to s2\): the rests critic warns unless the kit moves something there/);
  const r = planFrame(rowIntent({ labels: [{ id: 'n', of: 's0', text: 'one two three four' }], beats: [{ go: 'hero', to: 's1', at: [6.2, 7] }, { show: 'n', at: 8 }, { go: 'hero', to: 's0', at: [9.6, 10.6] }] }), rowKit({ measured: { n: [200, 20] } }));
  // a reading hold names what is read; the critic computes its limit from the reading law (never a number of ours)
  const hold = r.plannedRests.find((x) => x.why.startsWith('reading'));
  assert.deepEqual([hold.reads, Object.keys(hold)], ['one two three four', ['at', 'why', 'reads']]);
});

test('P13 stands: on the port side; a device under it moves it to the nearest side with room; a badge left under 90 % moves it too', () => {
  const plain = planRests(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [1, 2] }] }), rowKit());
  assert.deepEqual(plain.stands.map((s) => [s.stop, s.side, s.box, s.moved]), [['s0', 'right', [246, 318, 386, 402], null], ['s1', 'left', [394, 318, 534, 402], null]]);
  const badge = planRests(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [6.5, 8] }] }), rowKit({ extra: { bdg: { role: 'badge', owner: 's0', box: [250, 330, 290, 370] } } }));
  assert.deepEqual(badge.stands[0].moved, { side: 'right', by: 40 });   // 40 px right leaves the badge 90 % seen; down needs 48
  assert.match(badge.stands[0].why, /its badge "bdg" lies under that side's place/);
});

test('P14 no room beside a stop inside the safe area: a warning naming the stop and the blocker', () => {
  const kit = rowKit({ n: 2, extra: { wall: { role: 'device', box: [0, 0, 2000, 299] }, wall2: { role: 'device', box: [0, 421, 2000, 900] }, wall3: { role: 'device', box: [241, 299, 2000, 421] }, wall4: { role: 'device', box: [0, 299, 119, 421] } } });
  const r = planRests(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [6.5, 8] }] }), kit);
  assert.equal(r.stands[0].clear, false);
  assert.deepEqual(said(r.findings, 'hero')[0], 'no room beside stop "s0" for "hero" inside the safe area: device "wall3" is in the way · fix: move device "wall3" or the stop, or make "hero" smaller');
});

test('P15 a name below its stop, clear; a device under that place sends it to the next side in the order', () => {
  const lab = { labels: [{ id: 'n', of: 's1', text: 'Name' }], beats: [{ show: 'n', at: 1 }] };
  const a = planCallouts(rowIntent(lab), rowKit({ measured: { n: [60, 24] } }));
  assert.deepEqual([a.callouts[0].side, a.callouts[0].pointer], ['below', [[600, 434 + 6 - 6 / homeZoom(a)], [600, 420]]]);
  const b = planCallouts(rowIntent(lab), rowKit({ measured: { n: [60, 24] }, extra: { dev: { role: 'device', box: [560, 430, 640, 480] } } }));
  assert.equal(b.callouts[0].side, 'above');
  assert.match(b.callouts[0].why, /^above "s1": the first place clear \(1 tried before it\)$/);
});

test('P16 every side blocked at all 20 places: a warning naming each side\'s blocker, placed where it overlaps least', () => {
  const kit = rowKit({ measured: { n: [60, 24] }, extra: { big: { role: 'device', box: [300, 100, 900, 299] }, big2: { role: 'device', box: [300, 421, 900, 700] }, l: { role: 'device', box: [300, 299, 539, 421] }, r: { role: 'device', box: [661, 299, 900, 421] } } });
  const c = planCallouts(rowIntent({ labels: [{ id: 'n', of: 's1', text: 'Name' }], beats: [{ show: 'n', at: 1 }] }), kit);
  assert.equal(c.callouts[0].clear, false);
  assert.deepEqual(said(c.findings, 'n'), ['label "n" has no clear place within 116 px of "s1": below device "big2", above device "big", right device "r", left device "l" · fix: a shorter label, or move what is in the way']);
});

test('P17 the decide loop: a stand found on another piece\'s way is moved on pass 2, and the record says so', () => {
  // the helper waits beside s1 on the side it leaves by — right on the way the hero rides through s1; pass 1 places stands
  // before any way is known, the check finds it, decide takes the fix, pass 2 moves it off the way
  const kit = rowKit({ n: 3, pieces: { helper: { role: 'piece', size: [60, 40] } } });
  const plan = planChoreography(rowIntent({ n: 3, pieces: [{ id: 'hero', starts: 's0' }, { id: 'helper', starts: 's1' }], beats: [{ go: 'hero', to: 's2', at: [6.5, 8.5] }, { go: 'helper', to: 's2', at: [10, 11] }] }), kit);
  assert.equal(plan.decisions.passes, 2);
  assert.deepEqual(plan.decisions.taken.map((t) => [t.who, t.fix, t.pass, t.cleared]), [['helper', 'its next side', 1, true], ['hero', 'its next side', 1, true]]);
  assert.equal(plan.decisions.taken[0].finding, '"helper" stands at "s1" on the way of "hero" (6.50–8.99 s)');
  assert.deepEqual(plan.decisions.taken[0].tried, { box: [666, 340, 726, 380] });
  assert.equal(plan.decisions.label, '2 of 2 fixes cleared on pass 2');
  const helper = plan.stands.find((x) => x.piece === 'helper');
  assert.deepEqual(helper.moved, { side: 'up', by: 62 });
  assert.match(helper.why, /62 px up: the way of "hero" lies under that side's place$/);
  assert.deepEqual(warns(plan.findings), []);
});

test('P18 a fix that does not clear on pass 2 is reported with both tries (the decide step itself)', async () => {
  const { decideFixes } = await import('../src/choreography/planners/decide.js');
  const f = { planner: 'check', critic: 'way', who: 'n', level: 'warn', message: 'label "n" lies on the way of "hero"', fix: 'its next place', at: 1, fixable: true };
  const base = { schedule: { findings: [] }, placeFindings: [], routeFindings: [], frameFindings: [], stands: [] };
  const first = decideFixes({ ...base, pass: 1, callouts: [{ id: 'n', enters: 0, gone: null, place: 0, side: 'below', step: 0, plate: [0, 0, 1, 1] }], checkFindings: [f] });
  assert.equal(first.decision, 'fix');
  const second = decideFixes({ ...base, pass: 2, fixes: first.fixes, decisions: first.decisions, callouts: [{ id: 'n', enters: 0, gone: null, place: 1, side: 'above', step: 0, plate: [0, 2, 1, 3] }], checkFindings: [f] });
  assert.equal(second.decision, 'done');
  assert.equal(second.decisions.taken[0].cleared, false);
  assert.deepEqual(second.decisions.reported[0].tries.map((t) => [t.pass, t.place.side]), [[1, 'below'], [2, 'above']]);
  assert.equal(second.decisions.label, '0 of 1 fix cleared on pass 2; 1 reported');
});

test('P19 routes: ports facing each other give a straight way; a device on it, an elbow round-1 reads as one bend', () => {
  const plain = planRoutes(rowIntent(), rowKit());
  assert.deepEqual(plain.routes[0].points, [[240, 360], [540, 360]]);
  const bentKit = rowKit({ extra: { dev: { role: 'device', box: [360, 355, 420, 400] } } });
  bentKit.things.s1 = { role: 'stop', box: [540, 380, 660, 500], ports: { in: [540, 440] } };
  const bent = planRoutes(rowIntent(), bentKit);
  assert.match(bent.routes[0].why, /^one bend, an elbow \d+ px before "s1\.in", rounded/);
  // ports level with each other and a device between: no one-bend way exists (every elbow is the straight line)
  assert.equal(planRoutes(rowIntent(), rowKit({ extra: { dev: { role: 'device', box: [360, 340, 420, 380] } } })).routes[0].clear, false);
  assert.equal(bent.routes[0].bends, 1);
  assert.ok(bent.routes[0].points.length >= 6, 'a rounded bend in 4 or more stretches');
  const drawn = [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [{ id: 's0→s1', owner: null, role: 'route', box: [240, 355, 540, 445], alpha: 1, kind: 'path', sig: 'r' }, ...[bent.routes[0].points[0], bent.routes[0].points.at(-1)].map((p, i) => ({ id: `p${i}`, owner: 's0→s1', role: 'part', box: [p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], alpha: 1, kind: 'path', sig: 'p' }))] }];
  const r = checkChoreography({ drawn, plan: { routes: bent.routes.map(({ id, from, to, points, width }) => ({ id, from, to, points, width })) } });
  assert.deepEqual(r.findings.filter((f) => f.critic === 'route-shape'), []);
});

test('P20–P21 no one-bend way clears a device, or one must cross an earlier route: a warning, the least-bad kept', () => {
  const blocked = planRoutes(rowIntent(), rowKit({ extra: { dev: { role: 'device', box: [250, 100, 530, 700] } } }));
  assert.equal(blocked.routes[0].clear, false);
  assert.equal(said(blocked.findings, 's0→s1')[0], 'route "s0→s1": no way with one bend passes — the straight way: passes under device "dev"; the 9 elbows out of "s0.out": all lie on the straight line, so they bend nowhere; the 9 elbows before "s1.in": all lie on the straight line, so they bend nowhere; the two square corners: all lie on the straight line, so they bend nowhere · fix: move a port of "s0" or "s1", or what is in the way');
  const kit = rowKit({ n: 2 });
  kit.things.t0 = { role: 'stop', box: [330, 100, 400, 170], ports: { out: [365, 170] } };
  kit.things.t1 = { role: 'stop', box: [330, 560, 400, 630], ports: { in: [365, 560] } };
  const crossed = planRoutes({ pieces: [{ id: 'hero', starts: 's0' }], routes: [{ from: 's0', to: 's1' }, { from: 't0', to: 't1' }], beats: [] }, kit);
  assert.match(said(crossed.findings, 't0→t1')[0], /crosses route "s0→s1"/);
});

test('P22 stops that fit only under the hero floor: a warning; home still holds the stops', () => {
  const f = planFrame(rowIntent({ n: 5, beats: [] }), rowKit({ n: 5, gap: 600, hero: [100, 60] }));
  assert.match(said(f.findings, 'hero')[0], /^every stop fits the safe area only at home zoom 0\.\d\d or less; "hero" needs 1\.42 or more to stay 170 px wide at 1080p · fix: draw "hero" \d\.\d× wider, or make the film a drill-down$/);
});

test('P23 a label that fits only outside the room takes its next place inside; none, P16\'s warning', () => {
  // a plate 200 px tall fits neither below nor above inside the room home gives two stops; it takes the right side
  const c = planCallouts(rowIntent({ labels: [{ id: 'n', of: 's0', text: 'Name' }], beats: [{ show: 'n', at: 1 }] }), rowKit({ measured: { n: [60, 200] } }));
  assert.deepEqual([c.callouts[0].side, c.callouts[0].clear], ['right', true]);
  assert.match(c.callouts[0].why, /^right "s0": the first place clear \(2 tried before it\)$/);
});

test('P24 an overview\'s close with no why: a warning, no push; a drill-down\'s: pushed in and back', () => {
  const beats = [{ close: 's1', at: 52, until: 55 }];
  const o = planFrame(rowIntent({ beats }), rowKit());
  assert.deepEqual(said(o.findings, 'camera'), ['the camera would leave "home" at 52.00 s on no named moment (an overview) · fix: name the moment (why), or stay']);
  assert.deepEqual(o.pushes, []);
  const d = planFrame(rowIntent({ beats, film: 'drill-down' }), rowKit());
  assert.deepEqual(d.pushes.map((p) => [p.framing, p.at, p.until]), [['close-s1', 52, 55]]);
  assert.deepEqual(d.moments, [{ at: 52, until: d.pushes[0].backEnd, why: 'a close on "s1"' }]);
});

test('P25 readFeel reads {zeta, hz}; settleTime serves it; bad values refused', () => {
  const f = readFeel({ zeta: 0.5, hz: 3 });
  close(f.k, 355.3058); close(f.d, 18.8496);
  assert.equal(settleTime({ zeta: 0.5, hz: 3 }), 0.4875);
  assert.throws(() => readFeel({ zeta: 0, hz: 3 }), /a feel's zeta is its damping ratio, above 0 and at most 4/);
  assert.throws(() => readFeel({ zeta: 0.5, hz: NaN }), /a feel's hz is its natural frequency, above 0 and at most 60 — not NaN/);
  assert.throws(() => readFeel({ zeta: 0.5, hz: 3, k: 1 }), /a feel by damping is \{zeta, hz\} alone/);
  assert.deepEqual(Object.keys(SPRING_ROLES), ['hero', 'piece', 'device', 'text']);
  assert.equal(PLANNERS.route['one-bend'], planRoutes);
  assert.equal(PLANNERS.frame.home, planFrame);
});

test('P26 hostile: an unknown stop, a go no route joins, a beat with two verbs — refused naming the entry and the field', () => {
  const kit = rowKit();
  assert.throws(() => planChoreography(rowIntent({ pieces: [{ id: 'hero', starts: 'z' }] }), kit), /intent\.pieces\[0\]\.starts names "z": no stop of the kit is called that \(stops: s0, s1\)/);
  assert.throws(() => planChoreography(rowIntent({ routes: [], beats: [{ go: 'hero', to: 's1', at: 1 }] }), kit), /beats\[0\]: no chain of routes joins "s0" to "s1"/);
  assert.throws(() => planChoreography(rowIntent({ beats: [{ go: 'hero', show: 'x', at: 1 }] }), kit), /beats\[0\] has 2 verbs, go and show — one verb a beat/);
  assert.throws(() => planChoreography(rowIntent({ beats: [{ go: 'hero', to: 'z', at: 1 }] }), kit), /beats\[0\]\.to names "z": no stop of the kit is called that/);
  assert.throws(() => planChoreography(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [3, 1] }] }), kit), /beats\[0\]\.at is a moment \(seconds, 0 or more\) or a phrase \[start, end\] with start ≤ end — not \[3, 1\]/);
});

test('P27 hostile: a NaN size, a getter, 5,000 beats, a port far off, a coordinate past the bound', () => {
  assert.throws(() => planChoreography(rowIntent(), rowKit({ hero: [NaN, 10] })), /kit\.pieces\.hero\.size is a point \[x, y\]/);
  const kit = rowKit(), getter = rowIntent();
  Object.defineProperty(getter, 'film', { get() { throw new Error('ran'); }, enumerable: true });
  assert.throws(() => planChoreography(getter, kit), /intent\.film is read as a stored value, and this one is a getter \(code, never run\)/);
  assert.throws(() => planChoreography(rowIntent({ beats: Array.from({ length: 5000 }, () => ({ show: 'x', at: 1 })) }), kit), /intent\.beats holds at most 4096 — not 5000/);
  const far = rowKit(); far.things.s1.ports.in = [5000, 360];
  assert.throws(() => planChoreography(rowIntent(), far), /kit\.things\.s1\.ports\.in lies \d+ px from its stop's box: a port is on its face, at most 64 px off \(CHOREOGRAPHY\.portReach\)/);
  const huge = rowKit(); huge.things.s1.box = [1e9, 0, 1e9 + 10, 10];
  assert.throws(() => planChoreography(rowIntent(), huge), /kit\.things\.s1\.box/);
});

test('P28 hostile: owners in a ring are refused; __proto__ and constructor are ids like any other', () => {
  assert.throws(() => planChoreography(rowIntent(), rowKit({ extra: { x: { role: 'badge', owner: 'y', box: [0, 0, 1, 1] }, y: { role: 'badge', owner: 'x', box: [0, 0, 1, 1] } } })), /kit\.things: "x" → "y" → "x" own each other in a ring/);
  const kit = { things: { ['__proto__']: { role: 'stop', box: [100, 300, 220, 420], ports: { out: [220, 360] } }, constructor: { role: 'stop', box: [600, 300, 720, 420], ports: { in: [600, 360] } } }, pieces: { hero: { role: 'hero', size: [140, 84] } } };
  Object.defineProperty(kit.things, '__proto__', { value: kit.things['__proto__'] ?? { role: 'stop', box: [100, 300, 220, 420], ports: { out: [220, 360] } }, enumerable: true });
  const plan = planChoreography({ pieces: [{ id: 'hero', starts: '__proto__' }], routes: [{ from: '__proto__', to: 'constructor' }], beats: [{ go: 'hero', to: 'constructor', at: [6.5, 8] }] }, kit);
  assert.equal(plan.movers[0].to, 'constructor');
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.getPrototypeOf(plan.framings), Object.prototype);
});

test('P30 the worked plan drawn by the tests\' own reference drawer passes every round-1 critic but what its findings name', () => {
  const plan = planChoreography(workedIntent, workedKit);
  for (const fps of [15, 30, 60]) {
    const r = checkChoreography({ drawn: drawPlan(plan, workedKit, { fps, to: 19.4 }), ...plan.checkInput });
    assert.deepEqual(warns(r.findings).map((f) => f.message), ['still 6.0 s in the opening (at 0.0 s; the first 6 s hold no still stretch of 0.5 s or more)'], `${fps} a second`);
    assert.ok(plan.findings.some((f) => f.who === 'opening'), 'the plan said so itself');
  }
});

test('P33 labels live in the world: one carried out of the safe area by a close, or under 16 px at 1080p, is the frame\'s warning', () => {
  const beats = [{ show: ['n0', 'n1'], at: 0.5 }, { close: 's1', at: 7, until: 10, why: 'the far stop' }];
  const f = planFrame(rowIntent({ labels: [{ id: 'n0', of: 's0', text: 'A' }, { id: 'n1', of: 's1', text: 'B' }], beats }), rowKit({ measured: { n0: [50, 24], n1: [50, 24] } }));
  assert.match(said(f.findings, 'n0')[0], /^label "n0" lies outside the safe area (under|on the way to) "close-s1" \(7\.00–\d+\.\d\d s\) · fix: hide it before the close, or frame wider$/);
  const small = planFrame(rowIntent({ labels: [{ id: 'n0', of: 's0', text: 'A' }], beats: [{ show: 'n0', at: 0.5 }] }), rowKit({ measured: { n0: [50, 8] } }));
  assert.match(said(small.findings, 'n0')[0], /^label "n0" is \d+ px tall at 1080p under "home" \(needs 16\)/);
});

test('P34 pieces enter and leave: shown at a stop mid-film, waiting out another\'s flight; a go before its show is refused', () => {
  const kit = rowKit({ n: 3, pieces: { ans: { role: 'piece', size: [50, 30] } } });
  const pieces = [{ id: 'hero', starts: 's0' }, { id: 'ans', starts: 's2', hidden: true }];
  const s = planSchedule(rowIntent({ n: 3, pieces, beats: [{ go: 'hero', to: 's1', at: [6, 7] }, { show: 'ans', stop: 's2', at: [6.5, 8] }] }), kit);
  const ans = s.showings.find((x) => x.id === 'ans');
  close(ans.enters, s.movers[0].settles);
  assert.equal(ans.stop, 's2');
  assert.throws(() => planSchedule(rowIntent({ n: 3, pieces, beats: [{ go: 'ans', to: 's1', at: [2, 3] }, { show: 'ans', stop: 's2', at: 5 }] }), kit), /beats\[0\] asks "ans" to go at 2 s, but it is shown only at 5 s \(beats\[1\]\) — show it first/);
  const plan = planChoreography(rowIntent({ n: 3, pieces, beats: [{ show: 'ans', stop: 's2', at: 6.2 }, { go: 'ans', to: 's1', at: [7, 8] }] }), kit);
  assert.deepEqual(plan.stands.filter((x) => x.piece === 'ans').map((x) => x.stop), ['s2', 's1']);
  assert.deepEqual(plan.pieces.find((p) => p.id === 'ans').shown.map((x) => x.enters), [6.2]);
});

test('P35–P37 a go over a chain of routes, either way; two chains of equal length: the shorter, then the earlier', () => {
  const kit = rowKit({ n: 4 });
  const s = planSchedule(rowIntent({ n: 4, beats: [{ go: 'hero', to: 's3', at: [1, 1.5] }] }), kit);
  assert.deepEqual(s.movers[0].routes, ['s0→s1', 's1→s2', 's2→s3']);
  assert.match(said(s.findings, 'hero')[0], /^"hero" needs 1\.57 s to reach "s3"/);
  const back = planSchedule(rowIntent({ n: 4, pieces: [{ id: 'hero', starts: 's2' }], beats: [{ go: 'hero', to: 's0', at: [1, 3] }] }), kit);
  assert.deepEqual([back.movers[0].routes, back.movers[0].reverse], [['s1→s2', 's0→s1'], [true, true]]);
  assert.throws(() => planSchedule(rowIntent({ routes: [{ from: 's0', to: 's1', oneWay: true }], pieces: [{ id: 'hero', starts: 's1' }], beats: [{ go: 'hero', to: 's0', at: 1 }] }), kit), /no chain of routes joins "s1" to "s0" \(a oneWay route is ridden only from its from to its to\)/);
  // a square of four stops: two two-route chains from s0 to s3, the earlier routes win when the distances tie
  const sq = { things: { s0: { role: 'stop', box: [100, 100, 200, 200], ports: { a: [200, 150], b: [150, 200] } }, s1: { role: 'stop', box: [600, 100, 700, 200], ports: { a: [600, 150], b: [650, 200] } }, s2: { role: 'stop', box: [100, 500, 200, 600], ports: { a: [150, 500], b: [200, 550] } }, s3: { role: 'stop', box: [600, 500, 700, 600], ports: { a: [650, 500], b: [600, 550] } } }, pieces: { hero: { role: 'hero', size: [60, 40] } } };
  const routes = [{ from: 's0.b', to: 's2.a' }, { from: 's2.b', to: 's3.b' }, { from: 's0.a', to: 's1.a' }, { from: 's1.b', to: 's3.a' }];
  assert.deepEqual(planSchedule({ pieces: [{ id: 'hero', starts: 's0' }], routes, beats: [{ go: 'hero', to: 's3', at: [1, 3] }] }, sq).movers[0].routes, ['s0→s2', 's2→s3']);
});

test('P38 choreographyAt: a flight\'s middle, its run past, a label\'s entrance, a push half way', () => {
  const plan = planChoreography(workedIntent, workedKit), m = plan.movers[0];
  const mid = choreographyAt(plan, (m.leaves + m.arrives) / 2).pieces.find((p) => p.id === 'hero');
  assert.equal(mid.travelling, true);
  close((mid.box[0] + mid.box[2]) / 2, 316 + (m.length / 2), 1e-6);   // half the way by arc length: the minimum-jerk law's middle, still on the first stretch
  const past = choreographyAt(plan, m.arrives + 0.1).pieces.find((p) => p.id === 'hero'), end = plan.stands[1].box;
  assert.ok(Math.hypot((past.box[0] + past.box[2]) / 2 - (end[0] + end[2]) / 2, (past.box[1] + past.box[3]) / 2 - (end[1] + end[3]) / 2) <= CHOREOGRAPHY.runPast.value + 1e-9);
  assert.deepEqual(choreographyAt(plan, m.still).pieces.find((p) => p.id === 'hero').box, end);
  const label = choreographyAt(plan, 6.1).labels.find((l) => l.id === 'name-a');
  assert.ok(label.alpha > 0 && label.alpha < 1);
  const push = choreographyAt(plan, 10.4 + 1.89 / 2);
  assert.equal(push.camera, 'close-c');
  assert.ok(push.view.z > 1.1 && push.view.z < 2.06);
  assert.deepEqual(choreographyAt(plan, 20).view, plan.framings.home);
  const t = choreographyAt(plan, 11.5), tag = t.labels.find((l) => l.id === 'tag-old');
  assert.ok(tag.struck > 0, 'struck from 11.45 s');
  assert.deepEqual(t.change, [{ piece: 'hero', stop: 'c', phase: 'struck', strike: t.change[0].strike }]);
  assert.deepEqual(choreographyAt(plan, 3), choreographyAt(plan, 3), 'pure');
  assert.throws(() => choreographyAt(plan, -1), /choreographyAt's t is a time on the film in seconds, 0 or more — not -1/);
  assert.throws(() => choreographyAt({}, 1), /choreographyAt samples a plan planChoreography made: the plan has no framings/);
  const edited = structuredClone(plan); delete edited.movers[0].ways;
  assert.throws(() => choreographyAt(edited, 1), /choreographyAt samples a plan planChoreography made: plan\.movers\[0\] has no ways/);
  // exactly at its stand at `still`, and continuous into it
  assert.deepEqual(choreographyAt(plan, m.still).pieces.find((p) => p.id === 'hero').box, end);
  const before = choreographyAt(plan, m.still - 1e-3).pieces.find((p) => p.id === 'hero').box;
  assert.ok(Math.hypot(before[0] - end[0], before[1] - end[1]) < 1e-5);
});
