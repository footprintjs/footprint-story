// Where a lens on someone is sharp, and where their face is: at the eyes, and wherever the model's own dials have taken the head.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readModel } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { checkShot, frameOf, sceneProblems } from '../shot.js';
import { pointIn } from '../src/model3d/matrix.js';
import { cameraAt } from '../src/scene3d/shoot.js';
import { sceneAt } from '../src/scene3d/things.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261223), numRuns: Number(process.env.FC_RUNS ?? 60) };
const near = (a, b, by = 1e-6, why = '') => [].concat(a).forEach((v, i) => assert.ok(Math.abs(v - [].concat(b)[i]) <= by, `${a} is not ${b} ${why}`));
/** A head, a ball of its own colour, on a back that bows from the waist and a neck that nods; 2 tall, in halves of a metre. */
const someone = (face = { at: 3.4, r: 0.6, on: 'head' }) => ({
  unit: 0.5, paints: { skin: { colour: '#b9764f' }, light: { colour: '#ffffff' } }, dials: { bow: 0, nod: 0, far: 0 }, body: { neck: [0, 2.8, 0], ...(face ? { face } : {}) },
  parts: [{ box: [1, 1, 1], at: [0, 0.5, 0], paint: 'skin' }, { name: 'back', at: [0, 1, 0], moves: [{ by: 'bow', turn: [90, 0, 0] }, { by: 'far', at: [0, 1, 2] }], parts: [{ box: [1, 1.8, 0.6], at: [0, 0.9, 0], paint: 'skin' }, { name: 'head', hole: { at: [0, 0.6, 0.6], r: 0, edge: 'light', wide: 0.02 }, moves: [{ by: 'nod', turn: [40, 0, 0], show: 0.5, hole: 0.05 }], parts: [{ ball: 0.6, at: [0, 0.6, 0], paint: 'light' }] }] }],
});
const film = (more = {}, model = someone()) => planScene3d({ seconds: 10, models: { some: model }, cast: [{ name: 'ana', model: 'some', idle: 0, ...more.cast }], props: more.props ?? [], acts: [{ look: 'ahead', at: 0 }, ...(more.acts ?? [])].map((a) => ({ who: 'ana', ...a })), shots: more.shots ?? [{ at: 0, on: 'ana.face', from: 'front', size: 'close' }] });
const faceAt = (plan, t) => sceneAt(plan, plan.moves, t, ['ana.face']).things.find((x) => x.name === 'ana.face');
/** Where the drawing has the middle of the head at t. */
const headDrawn = (plan, model, t) => { const built = buildScene3d(plan, { some: model }), ball = built.objects.find((o) => o.paint.endsWith('/light')); return pointIn(drawScene3d(built, t).at[ball.name], ball.solids[0].m.slice(9)); };

test('a face goes where the part it is on is drawn: bowed, nodding, turned round, on the way somewhere', () => {
  const model = someone(), plan = film({ cast: { at: [1, 0, 2], turn: 40, height: 1.7 }, acts: [{ at: 1, set: { bow: 0.5 }, seconds: 1 }, { at: 3, set: { nod: 1, bow: 0.2 }, seconds: 1 }, { at: 5, to: [-1, 0, 1], by: 'glide', seconds: 2 }, { at: 6, set: { far: 1 }, seconds: 1 }, { at: 8, turn: 200, seconds: 1 }] }, model);
  for (const t of [0.95, 1.5, 2.5, 3.4, 4.5, 7.5, 8.5, 9.5]) near(faceAt(plan, t).at, headDrawn(plan, model, t), 2e-3, `at ${t}`);
});

test('a face that is on nothing is where it was, and an author who says where the head is has it there', () => {
  const acts = [{ at: 0, set: { bow: 1 } }], still = film({ acts }, someone({ at: 3.4, r: 0.6 })), told = film({ acts, cast: { head: { at: 0.5 } } });
  near(faceAt(still, 5).at, [0, 1.7, 0]); assert.equal('on' in still.cast[0].head, false);
  near(faceAt(told, 5).at, [0, told.cast[0].height * 0.5, 0]);
  assert.ok(film({ acts }).cast[0].head.on.way.every((n) => Object.keys(n).every((k) => ['at', 'turn', 'grow', 'show', 'moves', 'm', 'parent'].includes(k))), 'no more of the model is in the plan than the way to its head');
});

test('a camera that follows a face keeps it in the picture as it goes down, and one that does not is told', () => {
  const acts = [{ at: 3, set: { bow: 0.6 }, seconds: 1 }], shot = { at: 0, on: 'ana.face', from: 'front', size: 'close' };
  const held = film({ acts, shots: [shot] }).findings, followed = film({ acts, shots: [{ ...shot, follow: true }] }).findings;
  assert.ok(held.some((x) => ['cut-off', 'off-frame'].includes(x.critic) && /follow: true/.test(x.fix)), JSON.stringify(held));
  assert.deepEqual(followed, []);
});

test('someone looks at where a face is, not at where it would be', () => {
  const two = (bow) => { const plan = planScene3d({ seconds: 6, models: { some: someone() }, cast: [{ name: 'ana', model: 'some', at: [0, 0, 0] }, { name: 'bo', at: [0, 0, 3], turn: 180 }], acts: [{ who: 'ana', at: 0, set: { bow } }, { who: 'bo', at: 1, look: 'ana' }], shots: [{ at: 0, on: ['ana', 'bo'] }] }), { head, eyes } = poseAt(plan, 4).cast.bo; return head.pitch + eyes.pitch; };
  assert.ok(two(1) < two(0) - 10, `${two(1)} against ${two(0)}`);
});

test('a lens on a face is sharp at the eyes, not in the middle of the head, and so is one on the body', () => {
  for (const [on, r] of [['ana.face', 0.3], ['ana', 0.3]]) {
    const { camera } = poseAt(film({ shots: [{ at: 0, on, from: 'front', size: 'close' }] }), 1);
    near(camera.focus, camera.distance - 0.7 * r, 2e-4, on);
  }
  const plan = film({ shots: [{ at: 0, on: 'ana', focus: 'ana.face', from: 'front', size: 'close' }] }); assert.deepEqual(plan.findings, []);
  assert.ok(poseAt(film({ props: [{ name: 'cup', size: [0.1, 0.1, 0.1], at: [0, 0, 1] }], shots: [{ at: 0, on: 'cup', from: 'front' }] }), 1).camera.focus === poseAt(film({ props: [{ name: 'cup', size: [0.1, 0.1, 0.1], at: [0, 0, 1] }], shots: [{ at: 0, on: 'cup', from: 'front' }] }), 1).camera.distance, 'a thing with no eyes is sharp in its middle');
});

test('what is sharp stays sharp as a held camera creeps in or out', () => {
  for (const drift of ['in', 'out']) for (const shot of [{ on: 'ana.face' }, { on: 'ana', focus: 'cup' }]) {
    const plan = film({ props: [{ name: 'cup', size: [0.1, 0.1, 0.1], at: [0.3, 0, 1.2] }], shots: [{ at: 0, from: 'front', size: 'medium', drift, ...shot }] }), depth = (t) => { const c = cameraAt(plan.camera, plan, t); return c.distance - c.focus; };
    for (const t of [2, 5, 9.9]) near(depth(t), depth(0), 1e-9, `${drift} ${JSON.stringify(shot)} at ${t}`);
    assert.notEqual(cameraAt(plan.camera, plan, 9.9).distance, cameraAt(plan.camera, plan, 0).distance);
  }
});

test('the shot door: a ball looked at before its middle, one thing, several, and as the focus', () => {
  const ball = (name, at, more = {}) => ({ name, at, r: 1, ...more }), one = (things, shot) => frameOf({ from: 'front', ...shot }, { things });
  const plain = one([ball('a', [0, 0, 0])], { on: 'a' }), eyes = one([ball('a', [0, 0, 0], { near: 0.7 })], { on: 'a' });
  assert.equal(plain.focus, undefined); assert.deepEqual({ ...eyes, focus: undefined }, { ...plain, focus: undefined }); near(eyes.focus, plain.distance - 0.7);
  const two = [ball('a', [-1, 0, 0], { near: 0.6 }), ball('b', [1, 0, 0], { near: 0.2 })], both = one(two, { on: ['a', 'b'] }); near(both.focus, both.distance - 0.4, 1e-9, 'half way between');
  near(one([ball('a', [0, 0, 0]), ball('c', [0, 0, 2], { near: 0.5 })], { on: 'a', focus: 'c' }).focus, plain.distance - 2.5);
  assert.equal(one([ball('a', [0, 0, 0], { near: 0.7 })], { on: 'a', focus: 'all' }).focus, undefined);
  // the check reads it the same way: sharp where the camera was put by it, soft when the lens is on its middle
  const scene = { things: [ball('a', [0, 0, 0], { near: 0.7 })] }, close = frameOf({ on: 'a', from: 'front', size: 1.2 }, scene);
  assert.ok(checkShot(scene, close, [1920, 1080], { on: 'a' }).blur < 1e-3); assert.ok(checkShot(scene, { ...close, focus: close.distance }, [1920, 1080], { on: 'a' }).blur > 0.5);
  assert.deepEqual(sceneProblems({ things: [{ name: 'a', at: [0, 0, 0], near: 1 }, ball('b', [0, 0, 0], { near: 2 }), ball('c', [0, 0, 0], { near: -1 })] }).map((p) => p.at), ['things[0].near', 'things[1].near', 'things[2].near']);
});

test('what a face cannot be on is told in words', () => {
  const refused = (face, more = {}) => { try { readModel({ ...someone(face), ...more }); return ''; } catch (e) { return e.message; } }, face = (on) => ({ at: 3.4, r: 0.6, on });
  assert.match(refused(face('hat')), /face\.on "hat" is not a part of this model/);
  const { parts } = someone(); assert.match(refused(face('back'), { parts: [...parts, { name: 'back', ball: 1, paint: 'skin' }] }), /"back" is the name of 2 parts/);
  assert.equal(refused(face('head'), { parts: [...parts, { name: 'head', ball: 0.2, paint: 'skin' }] }), '', 'a head is often in several pieces');
  assert.match(refused(face('leg left upper'), { parts: [...parts, { name: 'leg left upper', ball: 0.2, paint: 'skin' }] }), /in a limb/);
  assert.match(refused(face('bud'), { parts: [...parts, { name: 'bud', grow: 0, moves: [{ by: 'far', grow: 1 }], parts: [{ ball: 1, paint: 'skin' }] }] }), /next to nothing with its dials at rest/);
  assert.match(refused(face(4)), /face\.on/);
});

test('any dials, place and turn: the camera has the face where the drawing has it', () => {
  const share = fc.integer({ min: 0, max: 20 }).map((v) => v / 20), place = fc.integer({ min: -20, max: 20 }).map((v) => v / 10), model = someone();
  fc.assert(fc.property(share, share, share, place, place, fc.integer({ min: -180, max: 180 }), fc.integer({ min: 5, max: 40 }), (bow, nod, far, x, z, turn, tall) => {
    const plan = film({ cast: { at: [x, 0, z], turn, height: tall / 10, set: { bow, nod, far } } }, model);
    near(faceAt(plan, 3).at, headDrawn(plan, model, 3), 2e-3);
  }), RUNS);
});
