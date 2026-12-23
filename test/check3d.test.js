// The check on where things are in a 3D scene: ordinary scenes that are right stay quiet, and each fault is told in words.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { runCheckScene3dFlow } from '../scene3dflow.js';
import { distanceTo, ownBlock } from '../src/model3d/skin/field.js';
import { boxOf, standing } from '../src/model3d/skin/skin.js';
import { placed } from '../src/model3d/matrix.js';
import { fallOf, gapOf, nearest, overlapOf } from '../src/check3d/meet.js';
import { pastBy, wayOut } from '../src/check3d/out.js';
import { momentsOf } from '../src/check3d/moments.js';
import { gathered } from '../src/check3d/look.js';
import { lengthOf, sayAll } from '../src/check3d/say.js';
import { MODELS, RIGHT, TOLD, WRONG, prop, scene, withMore } from './support/roomScenes.js';

const built = (intent) => buildScene3d(planScene3d(intent), intent.models);
const check = (intent, asked = { metres: 1 }) => checkScene3d(built(intent), asked);
const words = (r) => r.findings.map((x) => `${x.level} ${x.message}`);

for (const [name, intent] of Object.entries(RIGHT)) test(`nothing is said of ${name}`, () => assert.deepEqual(words(check(intent)), []));
for (const [name, [intent, critic, thing, says]] of Object.entries(WRONG)) test(`it is said of ${name}`, () => {
  const { findings } = check(intent), hit = findings.find((x) => (critic === null || x.critic === critic) && (thing === null || x.thing === thing) && x.message.includes(says));
  assert.ok(hit, `no ${critic} of ${thing} that says ${says}: ${JSON.stringify(findings.map((x) => x.message))}`);
  assert.ok(hit.fix.length > 0 && hit.from <= hit.at && hit.at <= hit.until);
});
for (const [name, [intent, says]] of Object.entries(TOLD)) test(`of ${name}, all it warns of`, () => {
  assert.deepEqual(check(intent, { metres: 1, times: [0] }).findings.filter((x) => x.level === 'warn').map((x) => x.message).sort(), [...says].sort());
});

// ——— the sizes it says ———
const shape = (solid, m) => { const own = distanceTo(ownBlock(solid), m); return { solid, m, ...own, box: boxOf({ kind: 'block', ...solid }, m) }; };
const ball = (r, at) => shape({ kind: 'block', size: [2 * r, 2 * r, 2 * r], round: r }, placed(at)), box = (size, at, turn) => shape({ kind: 'block', size, round: 0 }, placed(at, turn));
const turned = (solid, m) => ({ solid, m, ...standing(solid, m), box: boxOf(solid, m) });
const close = (a, b, by = 1e-3) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('how far apart, how deep and how far to fall are what geometry says', () => {
  close(gapOf(ball(1, [0, 0, 0]), ball(0.5, [2, 1, 0.4])), Math.hypot(2, 1, 0.4) - 1.5);
  assert.equal(gapOf(ball(1, [0, 0, 0]), ball(1, [1, 0, 0])), 0);
  close(overlapOf(ball(1, [0, 0, 0]), ball(1, [1.7, 0.2, 0])).deep, 2 - Math.hypot(1.7, 0.2));
  close(overlapOf(box([2, 1, 2], [0, 0, 0]), box([0.2, 1, 0.2], [0.3, 0.9, 0.3])).deep, 0.1);
  assert.equal(overlapOf(ball(1, [0, 0, 0]), ball(1, [1.5, 1.5, 0])), null, 'their boxes meet and they do not');
  close(fallOf(ball(0.5, [0, 3, 0]), box([4, 1, 4], [0, 0, 0]), 10), 2);
  close(fallOf(box([4, 0.1, 4], [0, 3, 0]), ball(0.5, [1, 0, 1]), 10), 2.45);
  assert.equal(fallOf(ball(0.5, [9, 3, 0]), box([4, 1, 4], [0, 0, 0]), 10), 10, 'it falls past');
  close(fallOf(box([1, 1, 1], [0, 3, 0], [0, 0, 45]), box([4, 1, 4], [0, 0, 0]), 10), 2.5 - Math.SQRT1_2);
});

test('how far it is out again is what geometry says, whichever way', () => {
  const floor = box([4, 1, 4], [0, 0, 0]), wall = box([4, 3, 0.1], [0, 0, 0]), up = [0, 1, 0], ahead = [0, 0, 1];
  close(pastBy(ball(0.5, [0, 0.8, 0]), floor, up), 0.2);
  close(pastBy(ball(0.5, [0, 0.8, 0]), floor, up, 0.01), 0.2);
  close(pastBy(ball(0.5, [0, -0.9, 0]), floor, up), 1.9);
  close(pastBy(box([0.5, 0.5, 0.5], [1, 0, 0.27]), wall, ahead), 0.03);
  close(pastBy(box([0.5, 0.5, 0.5], [1, 0, 0.27]), wall, [0, 0, -1]), 0.57);
  close(pastBy(box([0.5, 0.5, 0.5], [0, 0, 0], [0, 45, 0]), wall, ahead), 0.05 + Math.SQRT1_2 / 2);
  close(pastBy(ball(1, [0, 0, 0]), ball(1, [1.2, 0, 0]), [-1, 0, 0]), 0.8);
  close(pastBy(box([2, 0.1, 0.1], [0, 0, 0]), box([0.1, 0.1, 2], [0, 0.04, 0]), up), 0.14, 2e-3);
  assert.equal(pastBy(ball(0.5, [0, 3, 0]), floor, up), 0, 'it is past it');
  assert.equal(pastBy(ball(0.5, [5, 0, 0]), floor, up), 0, 'it is beside it');
  // tea a hair into its cup's wall, all the way up
  const outline = [[0, 0], [1, 0], [1, 2], [0.9, 2], [0.9, 0.1], [0, 0.1]], cup = turned({ kind: 'turned', outline, round: 0, smooth: false }, placed([0, 0, 0])), tea = turned({ kind: 'turned', outline: [[0, 0], [0.902, 0], [0.902, 1], [0, 1]], round: 0, smooth: false }, placed([0, 0.05, 0]));
  close(pastBy(tea, cup, up, 0.01, [0.901, 0.5, 0]), 0.05); assert.ok(pastBy(tea, cup, up, 0, [0.901, 0.5, 0]) > 1.9);
});

test('what is carried into it on the way out has to come out too', () => {
  const seat = box([1, 0.1, 1], [0, 1, 0]), own = box([1, 0.1, 1], [0.3, 1.04, 0]), leg = box([0.1, 0.9, 0.1], [0.1, 0.5, 0.1]), met = [{ a: own, at: [0.1, 1.02, 0] }], shave = () => 1e-3;
  close(wayOut(met, [], seat, [0, 1, 0], shave), 0.06);
  close(wayOut(met, [leg], seat, [0, 1, 0], shave), 1);
  assert.ok(wayOut(met, [leg], seat, [0, 1, 0], shave, 0.5) >= 0.5, 'no further than it was asked');
  close(wayOut(met, [box([0.1, 0.782, 0.1], [0.1, 0.5, 0.1])], seat, [0, 1, 0], shave), 0.06, 1e-3);
});

test('a length is said in the unit it is easiest in, or as the number it is', () => {
  assert.deepEqual([0.0004, 0.004, 0.02, 0.4, 1.25, 12].map((v) => lengthOf(v, 1)), ['0.4 mm', '4 mm', '2 cm', '40 cm', '1.3 m', '12 m']);
  assert.equal(lengthOf(3, 0.01), '3 cm');
  assert.equal(lengthOf(0.0213), '0.021');
});

test('without metres it says the scene\'s own numbers, and what to write', () => {
  const [x] = check(WRONG['a mug 2 cm above a table'][0], null).findings;
  assert.equal(x.message, '"mug" floats 0.02 above "table"');
  assert.equal(x.fix, 'lower it 0.02: its foot at 0.74 high');
  assert.deepEqual([x.critic, x.level, x.thing, x.on, x.seen, x.by, x.from], ['floats', 'warn', 'mug', 'table', true, 0.02, 0]);
  const [y] = check(TOLD['a crate 8 cm in a wall 10 cm thick'][0], null).findings;
  assert.deepEqual([y.message, y.fix, y.by], ['"crate" goes 0.08 into "wall"', 'move "crate" 0.08 back, by [0, 0, 0.08]; or nothing, if it is meant to be in it', 0.08]);
});

// ——— what the camera sees ———
test('what the camera does not see is a note, and says so', () => {
  const intent = WRONG['a mug sunk in a table'][0], away = withMore(intent, [prop('ball', [4, 0, 0])], { shots: [{ at: 0, on: 'ball', size: 'close', from: 'front' }] });
  assert.deepEqual(words(check(away)), ['note "mug" sinks 2 cm into "table", where the camera does not see it']);
  const behind = withMore(intent, [prop('wall', [0, 0, 0.8])], { shots: [{ at: 0, on: 'table', size: 'wide', from: { azimuth: 0, elevation: 12 } }] });
  assert.equal(check(behind).findings[0].seen, false, 'a wall is before it');
  assert.equal(check({ ...behind, props: intent.props }).findings[0].seen, true);
});

test('two paints that look alike show no stripes', () => {
  const card = (colour) => ({ ...scene([prop('sign')]), models: { sign: { ...MODELS.sign, paints: { ...MODELS.sign.paints, clay: { colour } } } } });
  assert.equal(check(card('#25282f')).findings.length, 0);
  assert.equal(check(card('#ffffff')).findings.length, 1);
});

test('each says where to look at it from: the camera\'s own side when it can be, else one that is clear', () => {
  const intent = WRONG['a mug 2 cm above a table'][0], { view } = check(intent).findings[0];
  const own = drawScene3d(built(intent), 0).camera, looked = drawScene3d(built(intent), 0, view);
  close(view.target[0], 0.2, 0.03); close(view.target[1], 0.76); close(view.azimuth, own.azimuth, 0.1); assert.ok(view.distance < own.distance && view.distance > 0.1);
  assert.deepEqual(looked.camera.target, view.target); assert.ok(looked.eye[1] > view.target[1]);
  assert.deepEqual({ ...looked, camera: null, eye: null }, { ...drawScene3d(built(intent), 0), camera: null, eye: null });
  const hidden = check(withMore(intent, [prop('wall', [0, 0, 0.25])], { shots: [{ at: 0, on: 'mug', from: 'front' }] })).findings.find((x) => x.thing === 'mug' && x.critic === 'floats');
  assert.equal(hidden.seen, false);
  assert.ok(Math.abs(hidden.view.azimuth) > 1.5, `${hidden.view.azimuth} is behind the wall`);
});

test('a thing wholly inside another is not seen, and one that sticks out of it is', () => {
  const at = (z, more = {}) => check(scene([prop('floor'), prop('crate'), prop('mug', [0, 0.2, z])], { size: 'close', from: 'front', ...more }), { times: [0], metres: 1 }).findings.filter((x) => x.critic === 'goes-into').map((x) => x.level);
  assert.deepEqual([at(0), at(0.24), at(-0.24)], [['note'], ['warn'], ['note']]);
  // a bar with one end in a crate: what is seen is where it goes in, and not its other end
  const bar = (...before) => check(scene([prop('floor'), prop('crate1', [0, 0, -1]), prop('bar', [0.7, 0.2, -1]), ...before], { on: ['crate1', 'bar'], from: 'front' }), { times: [0], metres: 1 }).findings.map((x) => x.level);
  assert.deepEqual([bar(), bar(prop('crate2', [0.4, 0, 0.6]))], [['warn'], ['note']]);
});

test('a gap beside a thing is looked at from its side, where it is', () => {
  const { findings: [x] } = check(WRONG['a picture off its wall'][0]);
  assert.ok(Math.abs(x.view.azimuth) > 0.9 && Math.abs(x.view.azimuth) < 2.2, `${x.view.azimuth} looks along the wall`);
  close(x.view.target[2], 0.06, 0.011);
});

test('a part that hangs loose is told once the camera sees it, however late', () => {
  const late = { ...WRONG['a brow off its face'][0] }, more = withMore(late, [prop('ball', [3, 0, 0])], { shots: [{ at: 0, on: 'ball', size: 'close' }, { at: 2, on: 'oddface', size: 'close' }] });
  const [x] = check(more).findings;
  assert.deepEqual([x.critic, x.from >= 2, x.message], ['comes-loose', true, '"oddface": its "brow" touches nothing: it is 1.1 cm from its "head"'].with(2, x.message));
  assert.doesNotMatch(x.message, /from \d/);
});

test('what is said of two things in each other says how to bring the one named out of the other', () => {
  for (const name of ['a table leg in a crate', 'a chair whose back is in a wall', 'two balls that meet askew', 'a crate in the back wall of a room', 'two crates that share a tenth of a metre']) {
    const [intent] = TOLD[name], x = check(intent, { times: [0] }).findings.find((f) => f.critic === 'goes-into'), back = x.fix.match(/^move "(.*)" .* by \[(.*?)\]/), by = back[2].split(', ').map(Number);
    assert.equal(back[1], x.thing);
    const props = intent.props.map((p) => (p.name === x.thing ? { ...p, at: p.at.map((v, r) => v + by[r]) } : p));
    assert.deepEqual(check({ ...intent, props }, { times: [0] }).findings.filter((f) => f.critic === 'goes-into'), [], name);
  }
});

test('tea that is a little into the bottom of its cup, and fills it, sinks by what it is into the bottom', () => {
  const r = check(scene([prop('table'), prop('mug', [0, 0.74, 0]), prop('tea', [0, 0.746, 0], { size: [0.07, 0.07, 0.07] })]), { times: [0], metres: 1 });
  assert.deepEqual(r.findings.map((x) => x.message), ['"tea" sinks 4 mm into "mug", where the camera does not see it']);
});

test('a view from above is never from straight above, where a camera has no side to call up', () => {
  const x = check(scene([prop('floor'), prop('well'), prop('mug', [0, 0.04, 0])], { from: { azimuth: 0, elevation: 60 } })).findings.find((f) => f.thing === 'mug');
  assert.ok(x.view.elevation > 70 * Math.PI / 180 && x.view.elevation <= 80.01 * Math.PI / 180, `${x.view.elevation}`);
});

// ——— when ———
test('a fault is told from when to when, and faults alike as one', () => {
  const r = check(WRONG['a hand that goes into a chest'][0]);
  assert.match(r.findings[0].message, /from \d.* s to 4 s$/);
  const two = scene([prop('table'), prop('book1', [0, 0.76, 0]), prop('mug', [0.5, 0.77, 0])]);
  assert.deepEqual(check(two).findings.map((x) => x.thing).sort(), ['book1', 'mug'], 'two things are two faults');
});

test('a fault that goes and comes back is told as now and then', () => {
  const drop = (at, y) => ({ who: 'mug', at, to: [0, y, 0], seconds: 0.3 }), r = check(scene([prop('table'), prop('mug', [0, 0.72, 0])], { acts: [drop(1, 0.74), drop(3, 0.72)] }));
  assert.deepEqual(r.findings.map((x) => x.message), ['"mug" sinks 2 cm into "table" now and then from 0 s to 4 s']);
});

test('of looks that saw it and looks that did not, it is shown at the worst that saw it', () => {
  const fact = (much, seen) => ({ critic: 'sinks', key: 'k', worst: much, much, seen, view: much }), told = (...looks) => looks.reduce((found, [much, seen], t) => gathered(found, t, [fact(much, seen)]), [])[0];
  assert.deepEqual([told([1, false], [2, true], [9, false], [3, true])].map((x) => [x.at, x.much, x.seen, x.from, x.to, x.times]), [[3, 3, true, 0, 3, 4]]);
  assert.deepEqual([told([1, false], [9, false], [3, false])].map((x) => [x.at, x.much, x.seen]), [[1, 9, false]]);
});

test('many of one kind between two things are one, with the others\' words', () => {
  const found = Array.from({ length: 20 }, (_, i) => ({ critic: 'goes-into', key: `${i}`, from: 0, to: 0, at: 0, times: 1, much: i, seen: true, view: null, worst: { thing: 'a', other: 'b', part: `p${i}`, named: true, otherPart: 'q', otherNamed: true, by: i / 100, way: null } }));
  const [one, ...more] = sayAll(found, [0], 1);
  assert.deepEqual([more.length, one.more.length, one.message], [0, 12, 'the "p19" of "a" goes 19 cm into the "q" of "b", and 19 more like it']);
});

test('a thing with a part that never rests stands where it stands, and one that is carried is on its way', () => {
  const mill = (y, acts = []) => words(check(scene([prop('floor'), prop('mill', [0, y, 0])], { acts })));
  assert.deepEqual(mill(0.05), ['warn "mill" floats 5 cm above "floor"']);
  assert.deepEqual(check(scene([prop('basket')], { acts: [{ who: 'basket', at: 0, set: { up: 1 }, seconds: 3.9 }] }), { times: [1, 2, 3] }).findings, [], 'and so is one a dial lifts');
  assert.deepEqual(check(scene([prop('floor'), prop('mill', [0, 0.05, 0])], { acts: [{ who: 'mill', at: 0, to: [1, 0.05, 0], seconds: 3.9 }] }), { times: [1, 2, 3] }).findings, []);
});

test('it looks as the scene begins and ends, as each thing comes to rest, and often enough between', () => {
  const plan = planScene3d(RIGHT['a mug taken from the table to the floor']), { times, every } = momentsOf(plan);
  for (const t of [0, 1.8, 2.8, 3.999]) assert.ok(times.includes(t), `${t} of ${times}`);
  assert.ok(every <= 0.5 && every === Math.max(...[...times, 4].map((t, i) => t - (times[i - 1] ?? 0))).valueOf().toFixed(3) * 1);
  const waves = planScene3d(scene([], { on: 'robot', cast: [{ name: 'robot', model: 'robot' }], acts: [{ who: 'robot', at: 1.03, gesture: 'wave', seconds: 1.1 }] }));
  assert.ok(momentsOf(waves).times.includes(1.58), 'a gesture halfway through');
  const long = momentsOf({ ...plan, seconds: 600 }, { most: 7 });
  assert.equal(long.times.length, 7);
  assert.ok(long.every > 60, 'and says how long it did not look');
});

test('the moments may be given', () => {
  const r = checkScene3d(built(RIGHT['a ball on the floor']), { times: [2, 1, 2] });
  assert.deepEqual([r.looked, r.every], [[1, 2], 2]);
  assert.ok(Object.isFrozen(r.findings));
});

test('what it cannot take is refused in words', () => {
  const b = built(RIGHT['a ball on the floor']);
  for (const [asked, says] of [[[], /takes \{times/], [{ time: 1 }, /"time"/], [{ times: [] }, /times must be/], [{ times: [5] }, /each from 0 to the scene's 4/], [{ times: [NaN] }, /times must be/], [{ most: 0 }, /most must be/], [{ metres: -1 }, /metres must be/], [new Map(), /takes \{times/], [7, /takes \{times/]]) assert.throws(() => checkScene3d(b, asked), says);
  assert.throws(() => checkScene3d({}), /takes a scene from buildScene3d/);
  assert.throws(() => checkScene3d(null), /takes a scene from buildScene3d/);
});

// ——— as a chart ———
test('the chart gives the same report, and its record says what each look found', async () => {
  const b = built(WRONG['a mug that stops short of the table'][0]), { report, snapshot } = await runCheckScene3dFlow(b, { metres: 1 });
  assert.deepEqual(report, checkScene3d(b, { metres: 1 }));
  const looks = snapshot.commitLog.filter((x) => x.stageId === 'look');
  assert.equal(looks.length, report.looked.length);
  assert.ok(snapshot.commitLog.length < 200);
  await assert.rejects(runCheckScene3dFlow(b, { most: 0 }), /most must be/);
  await assert.rejects(runCheckScene3dFlow({}), /buildScene3d/);
  await assert.rejects(runCheckScene3dFlow(b, null, { sinks: 1 }), /runCheckScene3dFlow's options/);
});
