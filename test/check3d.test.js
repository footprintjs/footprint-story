// The check on where things are in a 3D scene: ordinary scenes that are right stay quiet, and each fault is told in words.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { runCheckScene3dFlow } from '../scene3dflow.js';
import { distanceTo, ownBlock } from '../src/model3d/skin/field.js';
import { boxOf } from '../src/model3d/skin/skin.js';
import { placed } from '../src/model3d/matrix.js';
import { fallOf, gapOf, liftOf, overlapOf } from '../src/check3d/meet.js';
import { momentsOf } from '../src/check3d/moments.js';
import { lengthOf } from '../src/check3d/say.js';
import { MODELS, RIGHT, WRONG, prop, scene } from './support/roomScenes.js';

const built = (intent) => buildScene3d(planScene3d(intent), intent.models);
const check = (intent, asked = { metres: 1 }) => checkScene3d(built(intent), asked);
const words = (r) => r.findings.map((x) => `${x.level} ${x.message}`);

for (const [name, intent] of Object.entries(RIGHT)) test(`nothing is said of ${name}`, () => assert.deepEqual(words(check(intent)), []));
for (const [name, [intent, critic, thing, says]] of Object.entries(WRONG)) test(`it is said of ${name}`, () => {
  const { findings } = check(intent), hit = findings.find((x) => (critic === null || x.critic === critic) && (thing === null || x.thing === thing) && x.message.includes(says));
  assert.ok(hit, `no ${critic} of ${thing} that says ${says}: ${JSON.stringify(findings.map((x) => x.message))}`);
  assert.ok(hit.fix.length > 0 && hit.from <= hit.at && hit.at <= hit.until);
});

// ——— the sizes it says ———
const shape = (solid, m) => { const { far, sure } = distanceTo(ownBlock(solid), m); return { solid, m, far, sure, box: boxOf({ kind: 'block', ...solid }, m) }; };
const ball = (r, at) => shape({ kind: 'block', size: [2 * r, 2 * r, 2 * r], round: r }, placed(at)), box = (size, at, turn) => shape({ kind: 'block', size, round: 0 }, placed(at, turn));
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
  close(liftOf(ball(0.5, [0, 0.8, 0]), box([4, 1, 4], [0, 0, 0])), 0.2);
  close(fallOf(box([1, 1, 1], [0, 3, 0], [0, 0, 45]), box([4, 1, 4], [0, 0, 0]), 10), 2.5 - Math.SQRT1_2);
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
});

// ——— what the camera sees ———
test('what the camera does not see is a note, and says so', () => {
  const intent = WRONG['a mug sunk in a table'][0], away = { ...intent, props: [...intent.props, prop('ball', [4, 0, 0])], shots: [{ at: 0, on: 'ball', size: 'close', from: 'front' }] };
  assert.deepEqual(words(check(away)), ['note "mug" sinks 2 cm into "table", where the camera does not see it']);
  const behind = { ...intent, props: [...intent.props, prop('wall', [0, 0, 0.8])], shots: [{ at: 0, on: 'table', size: 'wide', from: { azimuth: 0, elevation: 12 } }] };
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
  const hidden = check({ ...intent, props: [...intent.props, prop('wall', [0, 0, 0.25])], shots: [{ at: 0, on: 'mug', from: 'front' }] }).findings.find((x) => x.thing === 'mug' && x.critic === 'floats');
  assert.equal(hidden.seen, false);
  assert.ok(Math.abs(hidden.view.azimuth) > 1.5, `${hidden.view.azimuth} is behind the wall`);
});

// ——— when ———
test('a fault is told from when to when, and faults alike as one', () => {
  const r = check(WRONG['a hand that goes into a chest'][0]);
  assert.match(r.findings[0].message, /from \d.* s to 4 s$/);
  const two = scene([prop('table'), prop('book1', [0, 0.76, 0]), prop('mug', [0.5, 0.77, 0])]);
  assert.deepEqual(check(two).findings.map((x) => x.thing).sort(), ['book1', 'mug'], 'two things are two faults');
});

test('it looks as the scene begins and ends, as each thing comes to rest, and often enough between', () => {
  const plan = planScene3d(RIGHT['a mug taken from the table to the floor']), { times, every } = momentsOf(plan);
  for (const t of [0, 1.8, 2.8, 3.999]) assert.ok(times.includes(t), `${t} of ${times}`);
  assert.ok(every <= 0.5 && every === Math.max(...[...times, 4].map((t, i) => t - (times[i - 1] ?? 0))).valueOf().toFixed(3) * 1);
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
  for (const [asked, says] of [[[], /takes \{times/], [{ time: 1 }, /"time"/], [{ times: [] }, /times must be/], [{ times: [5] }, /each from 0 to the scene's 4/], [{ times: [NaN] }, /times must be/], [{ most: 0 }, /most must be/], [{ metres: -1 }, /metres must be/]]) assert.throws(() => checkScene3d(b, asked), says);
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
