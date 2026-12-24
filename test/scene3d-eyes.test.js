// Where a lens on someone is sharp, and where their face is: at the eyes, and wherever the model's own dials have taken the head.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readModel } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { checkShot, frameOf, sceneProblems } from '../shot.js';
import { pointIn, wayIn } from '../src/model3d/matrix.js';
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

/** How deep in the picture the eyes of the head that is drawn are, by the drawing itself: a light ball whose own +z is ahead. */
const eyesDrawn = (plan, model, t, tall = 1) => {
  const built = buildScene3d(plan, { some: model }), ball = built.objects.find((o) => o.paint.endsWith('/light')), frame = drawScene3d(built, t), m = frame.at[ball.name], at = pointIn(m, ball.solids[0].m.slice(9)), { camera, eye } = frame;
  const ce = Math.cos(camera.elevation), into = [-ce * Math.sin(camera.azimuth), -Math.sin(camera.elevation), -ce * Math.cos(camera.azimuth)], along = (v) => v[0] * into[0] + v[1] * into[1] + v[2] * into[2], ahead = [m[6], m[7], m[8]], faces = Math.abs(along(ahead)) / Math.hypot(...ahead);
  return { frame, depth: along(at.map((v, i) => v - eye[i])) - 0.3 * tall * 0.7 * Math.max(0.5, faces) };
};
const low = [0.2, 0.7, 0.5];

test('the lens is on the eyes that are drawn, though a look has turned the head, which the plan does not count', () => {
  const off = [];
  for (const [on, more] of [['ana.face', {}], ['ana', {}], ['ana', { focus: 'ana.face' }], ['ana.face', { follow: true }]]) for (const from of [{ azimuth: 0, elevation: 0 }, { azimuth: 50, elevation: 20 }, { azimuth: 170, elevation: 5 }]) {
    // what its dials do to a face the plan counts, so a lens that is held on one stays; one that goes with it, or is on all of someone, is on the eyes
    const nods = more.follow || !more.focus && on === 'ana' ? [{ at: 1, set: { nod: 0.4 }, seconds: 0.5 }] : [], model = someone(), plan = film({ acts: [{ at: 1, look: low }, ...nods], shots: [{ at: 0, on, from, size: 'close', ...more }] }, model), { frame, depth } = eyesDrawn(plan, model, 4), planned = poseAt(plan, 4).camera;
    near(frame.camera.focus, depth, 3e-3, `${on} from ${from.azimuth}`); off.push(Math.abs(planned.focus - frame.camera.focus));
    assert.deepEqual({ ...frame.camera, focus: 0 }, { ...planned, focus: 0 }, 'nothing else of the camera is touched');
  }
  assert.ok(Math.max(...off) > 0.08, `${off}`);
});

test('a lens that is held stays where it is held: who walks out of it goes soft, as the plan says', () => {
  // the camera waits where the walk ends, three metres behind where it starts
  const model = someone(), plan = film({ acts: [{ at: 1, to: [0, 0, -3], by: 'glide', seconds: 2 }] }, model);
  for (const t of [0.5, 1.5, 4]) { const { frame, depth } = eyesDrawn(plan, model, t), { focus } = poseAt(plan, t).camera; near(frame.camera.focus, focus, 0.1, `at ${t}`); if (t < 1) assert.ok(focus - depth > 2, `${depth}`); }
});

test('the lens goes from one pair of eyes to the next with the flight, and never jumps', () => {
  const model = someone(), looks = (who, to) => ({ who, at: 0, look: to }), plan = planScene3d({ seconds: 14, models: { some: model }, cast: [{ name: 'ana', model: 'some', at: [-0.3, 0, 0], height: 2 }, { name: 'bo', model: 'some', at: [0.4, 0, 0.3], height: 2 }], props: [{ name: 'cup', at: [0, 1.2, 1.2], size: [0.4, 0.4, 0.4], round: true }],
    acts: [looks('ana', low), looks('bo', low)], shots: [{ at: 0, on: 'ana.face', from: 'front', size: 'medium' }, { at: 3, on: 'bo.face', from: 'front', size: 'medium', seconds: 1.2 }, { at: 4.2, on: 'cup', from: 'front', size: 0.3, seconds: 2 }, { at: 9, on: 'ana', from: 'front', size: 'close', seconds: 2 }] });
  const built = buildScene3d(plan, { some: model }), focus = (t) => drawScene3d(built, t).camera.focus, was = (t) => poseAt(plan, t).camera.focus;
  assert.ok(plan.camera.filter((s) => s.move).length === 3 && plan.camera[1].landed === plan.camera[2].at, 'three flights, one of them on the heels of another');
  let most = 0; for (let i = 1; i <= 14 * 60; i++) most = Math.max(most, Math.abs((focus(i / 60) - was(i / 60)) - (focus((i - 1) / 60) - was((i - 1) / 60))));
  assert.ok(most < 0.02, `what the drawing puts right goes ${most} in one frame`);
  assert.ok([4.2, 13].every((t) => Math.abs(focus(t) - was(t)) > 0.01), `${[4.2, 13].map((t) => focus(t) - was(t))}`); assert.equal(focus(8), was(8), 'a cup has no eyes');
});

test('where the drawing cannot know better, the lens is where the plan has it', () => {
  const same = (plan, model) => { const built = buildScene3d(plan, { some: model }); assert.deepEqual(drawScene3d(built, 4).camera, poseAt(plan, 4).camera); }, acts = [{ at: 1, look: low }], shot = { at: 0, on: 'ana.face', from: 'front', size: 'close' };
  const plain = someone({ at: 3.4, r: 0.6 }), { neck: _, ...body } = plain.body;
  same(film({ acts }, { ...plain, body }), { ...plain, body });                                    // the whole body turns, and no part of it is said to have the face
  same(film({ acts }, someone(null)), someone(null));                                              // a model that says nothing of a face
  same(film({ acts, cast: { head: { at: 0.5 } } }), someone());                                    // an author who says where it is
  same(film({ acts, shots: [{ ...shot, focus: 'all' }] }), someone());
  assert.deepEqual([{}, { focus: 'all' }, { focus: 'ana' }, { on: ['ana', 'cup'] }].map((more) => film({ props: [{ name: 'cup', at: [1, 0, 0], size: [0.1, 0.1, 0.1] }], shots: [{ ...shot, ...more }] }).camera[0].focus), ['ana.face', null, 'ana', null], 'a shot says what its lens is on');
  const kept = structuredClone(film({ acts })); delete kept.camera[0].focus; same(kept, someone());   // a plan from before a shot said what its lens is on
  // a head on a neck is known without being said
  const plan = film({ acts, shots: [{ ...shot, follow: true }] }, plain), { frame, depth } = eyesDrawn(plan, plain, 4); near(frame.camera.focus, depth, 3e-3);
});

test('a camera of one\'s own is taken as it is given', () => {
  const plan = film({ acts: [{ at: 1, look: low }] }), own = { ...poseAt(plan, 4).camera, focus: 1.234 }; assert.equal(drawScene3d(buildScene3d(plan, { some: someone() }), 4, own).camera.focus, 1.234);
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

test('any look, dials, place and view: the lens is on the eyes that are drawn', () => {
  const share = fc.integer({ min: 0, max: 10 }).map((v) => v / 10), place = fc.integer({ min: -20, max: 20 }).map((v) => v / 10), model = someone();
  fc.assert(fc.property(share, share, place, place, fc.integer({ min: 0, max: 20 }), fc.integer({ min: -180, max: 180 }), fc.integer({ min: 0, max: 60 }), fc.integer({ min: 5, max: 30 }), (bow, nod, x, z, y, azimuth, elevation, tall) => {
    const height = tall / 10, plan = film({ cast: { height, set: { bow, nod } }, acts: [{ at: 0, look: [x * height, y / 10 * height, z * height] }], shots: [{ at: 0, on: 'ana.face', from: { azimuth, elevation }, size: 'close' }] }, model), { frame, depth } = eyesDrawn(plan, model, 3, height / 2);
    near(frame.camera.focus, depth, 3e-3 * height + 1e-3);
  }), RUNS);
});
