// Where a lens on someone is sharp, and where their face is: at the eyes, and wherever the model's own dials have taken the head.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { readModel } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { checkShot, frameOf, sceneProblems } from '../shot.js';
import { pointIn } from '../src/model3d/matrix.js';
import { lookedAt, refocused } from '../src/shot/lens.js';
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

test('who bows looks from where their head then is', () => {
  const eyes = (bow) => { const { head, eyes } = poseAt(film({ acts: [{ at: 0, set: { bow } }, { at: 1, look: [0, 0.2, 2.5] }] }), 4).cast.ana; return head.pitch + eyes.pitch; };
  assert.ok(eyes(1) > eyes(0) + 10, `${eyes(1)} against ${eyes(0)}: from low down it is nearer level`);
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

test('from wherever it stands: from above, from as low as the floor lets it, on one, on two, and on one whose model says nothing of a face', () => {
  const cast = (name, x, more) => ({ name, model: 'some', idle: 0, height: 2, at: [x, 0, 0], ...more }), model = someone(), plain = someone(null), plan = (from, size, on, models = model, more = {}) => planScene3d({ seconds: 4, models: { some: models }, cast: [cast('ana', -0.6, more), cast('bo', 0.6, more)], acts: ['ana', 'bo'].map((who) => ({ who, at: 0, look: 'ahead' })), shots: [{ at: 0, on, from, size }] });
  for (const from of ['front', 'front high', 'front low', 'left high', { azimuth: 30, elevation: 70 }]) for (const size of ['medium', 'close']) {
    const said = plan(from, size, 'ana', plain, { head: { at: 0.85, r: 0.15 } }); near(poseAt(said, 2).camera.focus, eyesDrawn(said, plain, 2).middles[0] - 0.21, 1e-3, `said, ${from} ${size}`);
    const one = plan(from, size, 'ana'), its = eyesDrawn(one, model, 2); near(its.frame.camera.focus, its.depth, 1e-3, `one, ${from} ${size}`);
    const two = plan(from, size, ['ana', 'bo']), { frame, depths } = eyesDrawn(two, model, 2); near(frame.camera.focus, (depths[0] + depths[1]) / 2, 1e-3, `two, ${from} ${size}`);
    assert.deepEqual(two.findings.filter((x) => x.critic === 'soft' && Math.abs(depths[0] - depths[1]) < 0.1), []);
  }
});

test('a view lifted off the floor has its lens worked out again, and one that then has its focus behind it leaves it', () => {
  const shoot = (at) => planScene3d({ seconds: 4, cast: [], props: [{ name: 'box', size: [0.4, 0.4, 0.4], at: [0, 0, 0], round: true }, { name: 'cup', size: [0.1, 0.1, 0.1], at, round: true }], acts: [], shots: [{ at: 0, on: 'box', from: 'front low', size: 'medium', focus: 'cup' }] }).camera[0].camera;
  const c = shoot([0, 1, 0.5]), ce = Math.cos(c.elevation), eye = [0, c.target[1] + c.distance * Math.sin(c.elevation), c.distance * ce]; assert.ok(c.elevation > -0.2, 'it was lifted');
  near(c.focus, (1.05 - eye[1]) * -Math.sin(c.elevation) + (0.5 - eye[2]) * -ce, 1e-9);
  const past = shoot([0, eye[1] - 0.05, eye[2] + 0.02]); assert.equal(past.elevation, c.elevation); assert.ok(past.focus > 0 && past.focus < 0.2 * past.distance, `${past.focus}: as it was from below`);
});

test('a lens held on someone goes with their head as they bow, whether the shot names the face or not, and says nothing is soft', () => {
  const model = someone(), acts = [{ at: 1, set: { bow: 0.25, nod: 0.5 }, seconds: 1 }];
  for (const shot of [{ on: 'ana' }, { on: 'ana', focus: 'ana.face' }, { on: 'ana.face', size: 0.25 }, { on: 'ana', follow: true }, { on: 'ana.face', follow: true, size: 0.25 }, { on: 'ana.face', focus: 'ana', follow: true, size: 0.25 }]) for (const from of ['front', 'front high']) {
    const plan = film({ acts, shots: [{ at: 0, from, size: 'medium', ...shot }] }, model);
    for (const t of [0.5, 1.4, 1.6, 4]) { const { frame, depth } = eyesDrawn(plan, model, t); near(frame.camera.focus, depth, 2e-3, `${JSON.stringify(shot)} ${from} at ${t}`); near(poseAt(plan, t).camera.focus, depth, 0.21 / 2 + 1e-3, 'the plan too, but for which way the eyes look'); }
    assert.deepEqual(plan.findings.filter((x) => x.critic === 'soft'), [], JSON.stringify(shot));
  }
  // on two of them it is the plane between, and only one bows
  const two = planScene3d({ seconds: 6, models: { some: model }, cast: ['ana', 'bo'].map((name, i) => ({ name, model: 'some', idle: 0, at: [i, 0, 0] })), acts: [{ who: 'ana', at: 0, look: 'ahead' }, { who: 'bo', at: 0, look: 'ahead' }, { who: 'bo', at: 1, set: { bow: 0.4 } }], shots: [{ at: 0, on: ['ana', 'bo'], from: 'front', size: 'wide' }] }), { frame, depths } = eyesDrawn(two, model, 4);
  assert.ok(depths[0] - depths[1] > 0.1); near(frame.camera.focus, (depths[0] + depths[1]) / 2, 2e-3);
});

test('who bows as they walk out of a lens takes it no further than they bow', () => {
  const model = someone(), acts = [{ at: 1, to: [0, 0, 3], by: 'glide', seconds: 1 }, { at: 3, to: [0, 0, 0], by: 'glide', seconds: 1 }], shots = [{ at: 0, on: 'ana', from: 'front', size: 'wide' }], at = (acts, t) => poseAt(film({ acts, shots }, model), t).camera.focus;
  const bows = [...acts, { at: 2.2, set: { bow: 0.5 }, seconds: 0.2 }, { at: 2.6, set: { bow: 0 }, seconds: 0.2 }];
  assert.equal(at(bows, 2), at(acts, 2)); near(at(acts, 2.5), at(acts, 0), 1e-9, 'held while they are three metres nearer'); near(at(bows, 5), at(acts, 5));
  const went = at(acts, 2.5) - at(bows, 2.5), height = film({}, model).cast[0].height; assert.ok(went > 0.1 * height && went < 0.9 * height, `${went}`);
});

test('a lens never comes to nothing', () => {
  assert.equal(lookedAt(4, 0.7), 3.3); assert.equal(lookedAt(1, 0.7), 0.5, 'in the thing: half way'); near(lookedAt(1.4 - 1e-9, 0.7), lookedAt(1.4 + 1e-9, 0.7), 1e-8);
  assert.equal(refocused(2, 1), 3); assert.equal(refocused(2, -1), 1); assert.equal(refocused(2, -5), 0.2);
  // a camera that creeps up to a cup right before it, a head that comes up to the camera in the plan, one that does as only the drawing knows, and a ball looked at far behind the camera
  const cup = film({ props: [{ name: 'cup', size: [0.1, 0.1, 0.1], at: [0, 1, 0], round: true }], shots: [{ at: 0, on: 'ana', from: { azimuth: 0, elevation: 0 }, size: 'medium' }] }), far = cup.camera[0].camera.distance;
  const near1 = film({ props: [{ name: 'cup', size: [0.01, 0.01, 0.01], at: [0, cup.camera[0].camera.target[1], far - 0.05], round: true }], shots: [{ at: 0, on: 'ana', focus: 'cup', from: { azimuth: 0, elevation: 0 }, size: 'medium', drift: 'in' }] });
  assert.ok(near1.camera[0].camera.focus < 0.08 * far); for (const t of [0, 5, 10]) { const { focus } = poseAt(near1, t).camera; assert.ok(focus > 0, `${focus} at ${t}`); }
  const model = someone(); model.parts[1].moves[1].at = [0, 1, 20];
  const up = film({ acts: [{ at: 1, set: { far: 1 } }], shots: [{ at: 0, on: 'ana', from: 'front', size: 'medium' }] }, model); near(poseAt(up, 4).camera.focus, up.camera[0].camera.focus * 0.1, 1e-4);
  const long = someone(); long.body.neck = [0, -4, 0]; long.parts[1].parts[1].parts[0].at = [0, 7.4, 0]; const shot = [{ at: 0, on: 'ana.face', from: { azimuth: 0, elevation: 0 }, size: 'close' }], down = film({ acts: [{ at: 1, look: [0, 0.01, 0.3] }], shots: shot }, long), planned = poseAt(down, 4).camera.focus, { frame, middles } = eyesDrawn(down, long, 4); assert.ok(middles[0] < -0.9 * planned, `${middles} against ${planned}`); near(frame.camera.focus, 0.1 * planned, 1e-4);
  near(frameOf({ on: 'a', from: 'front', size: 'medium' }, { things: [{ name: 'a', at: [0, 0, 0], r: 1, look: [0, 0, 99] }] }).focus, 0.1 * frameOf({ on: 'a', from: 'front', size: 'medium' }, { things: [{ name: 'a', at: [0, 0, 0], r: 1 }] }).distance, 1e-9);
});

test('someone who is nearly all head is one a shot can be on, and a head its model moves by the time is where it is drawn', () => {
  assert.ok(film({ cast: { head: { at: 0.5, r: 0.95 } }, shots: [{ at: 0, on: 'ana', from: 'front' }] }).camera[0].camera.focus > 0);
  const swings = someone(); swings.parts[1].moves.push({ by: 'time', from: 0, to: 4, at: [0, 0, 1] });
  const plan = film({}, swings); for (const t of [0.5, 1, 2, 3.3]) near(faceAt(plan, t).at, headDrawn(plan, swings, t), 2e-3, `at ${t}`);
  assert.ok(faceAt(plan, 3).at[2] - faceAt(plan, 1).at[2] > 0.1);
  const held = film({ shots: [{ at: 0, on: 'ana', from: 'front', size: 'medium' }] }, swings); for (const t of [4, 10, 12]) { const { frame, depth } = eyesDrawn(held, swings, t); near(frame.camera.focus, depth, 2e-3, `at ${t}, the end being at 10`); }
});

test('what is sharp stays sharp as a held camera creeps in or out', () => {
  for (const drift of ['in', 'out']) for (const shot of [{ on: 'ana.face' }, { on: 'ana', focus: 'cup' }]) {
    const plan = film({ props: [{ name: 'cup', size: [0.1, 0.1, 0.1], at: [0.3, 0, 1.2] }], shots: [{ at: 0, from: 'front', size: 'medium', drift, ...shot }] }), depth = (t) => { const c = cameraAt(plan.camera, plan, t); return c.distance - c.focus; };
    for (const t of [2, 5, 9.9]) near(depth(t), depth(0), 1e-9, `${drift} ${JSON.stringify(shot)} at ${t}`);
    assert.notEqual(cameraAt(plan.camera, plan, 9.9).distance, cameraAt(plan.camera, plan, 0).distance);
  }
});

/** How deep in the picture the eyes of the heads that are drawn are, by the drawing itself: light balls whose own +z is ahead. `depths` are everyone's, `depth` the first's, and `middles` those of the heads. */
const eyesDrawn = (plan, model, t, tall = 1) => {
  const built = buildScene3d(plan, { some: model }), frame = drawScene3d(built, t), { camera, eye } = frame, ce = Math.cos(camera.elevation), into = [-ce * Math.sin(camera.azimuth), -Math.sin(camera.elevation), -ce * Math.cos(camera.azimuth)], along = (v) => v[0] * into[0] + v[1] * into[1] + v[2] * into[2];
  const heads = built.objects.filter((o) => o.paint.endsWith('/light')).map((ball) => { const m = frame.at[ball.name], ahead = [m[6], m[7], m[8]]; return { middle: along(pointIn(m, ball.solids[0].m.slice(9)).map((v, i) => v - eye[i])), faces: Math.abs(along(ahead)) / Math.hypot(...ahead) }; });
  const depths = heads.map(({ middle, faces }) => middle - 0.3 * tall * 0.7 * Math.max(0.5, faces));
  return { frame, depths, depth: depths[0], middles: heads.map((h) => h.middle) };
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

test('a flight from one who has bowed to one who is bowing starts and lands with the lens where it was and will be', () => {
  const model = someone(), who = (name, x) => ({ name, model: 'some', idle: 0, at: [x, 0, 0], height: 2 }), looks = (name) => ({ who: name, at: 0, look: 'ahead' });
  const plan = planScene3d({ seconds: 12, models: { some: model }, cast: [who('ana', -0.6), who('bo', 0.6)], acts: [looks('ana'), looks('bo'), { who: 'ana', at: 0.5, set: { bow: 0.5 }, seconds: 1 }, { who: 'ana', at: 3.5, set: { bow: 0 }, seconds: 2 }, { who: 'bo', at: 2, set: { bow: 0.5 }, seconds: 3 }, { who: 'bo', at: 5.5, to: [0.6, 0, -0.5], by: 'glide', seconds: 1 }, { who: 'bo', at: 7, set: { bow: 0 }, seconds: 0.5 }],
    shots: [{ at: 0, on: 'ana', from: 'front', size: 'medium' }, { at: 3, on: 'bo', from: 'front', size: 'medium', do: 'fly', seconds: 1.5 }, { at: 9, on: 'ana', from: 'front high', size: 'close', do: 'cut' }] });
  assert.deepEqual(plan.camera.map((s) => s.do), ['cut', 'fly', 'cut']); assert.ok(plan.camera[1].framed > plan.camera[1].landed, 'framed for where bo comes to rest');
  for (const [t, i] of [[2.9, 0], [3, 0], [4.5, 1], [5.4, 1], [8, 1], [9, 0]]) { const { frame, depths } = eyesDrawn(plan, model, t); near(frame.camera.focus + (i && t < 7 ? -0.5 : 0), depths[i], 2e-3, `at ${t}`); }
  const at = (t) => drawScene3d(buildScene3d(plan, { some: model }), t).camera.focus; let most = 0; for (let t = 2.9; t < 5.4; t += 0.02) most = Math.max(most, Math.abs(at(t + 0.02) - at(t))); assert.ok(most < 0.05, `${most} in a fiftieth of a second`);
  assert.ok(Math.abs(poseAt(plan, 9).camera.focus - poseAt(plan, 9 - 1e-3).camera.focus) > 0.5, 'and at the very moment of a cut it is the next one\'s');
});

test('who bows as a flight leaves them still has the lens with them, and less of it the further the flight has come', () => {
  const model = someone(), who = (name, x) => ({ name, model: 'some', idle: 0, at: [x, 0, 0], height: 2 }), shoot = (acts) => planScene3d({ seconds: 9, models: { some: model }, cast: [who('ana', 0), who('bo', 0.8)], acts: [{ who: 'ana', at: 0, look: 'ahead' }, { who: 'bo', at: 0, look: 'ahead' }, ...acts], shots: [{ at: 0, on: 'ana', from: 'front', size: 'medium' }, { at: 3, on: 'bo', from: 'front', size: 'medium', do: 'fly', seconds: 2.5 }] });
  const bows = shoot([{ who: 'ana', at: 3, set: { bow: 0.5 }, seconds: 0.4 }]), still = shoot([]), nearer = (t) => poseAt(still, t).camera.focus - poseAt(bows, t).camera.focus, head = eyesDrawn(still, model, 3.5).depths[0] - eyesDrawn(bows, model, 3.5).depths[0];
  assert.ok(head > 0.3, `${head}`); assert.ok(nearer(3.5) > 0.8 * head && nearer(3.5) <= head + 0.02, `${nearer(3.5)} of ${head}`); assert.ok(nearer(4.25) < 0.7 * head && nearer(4.25) > 0.3 * head, `${nearer(4.25)}`); near(nearer(6), 0);
});

test('where the drawing cannot know better, the lens is where the plan has it', () => {
  const same = (plan, model) => { const built = buildScene3d(plan, { some: model }); assert.deepEqual(drawScene3d(built, 4).camera, poseAt(plan, 4).camera); }, acts = [{ at: 1, look: low }], shot = { at: 0, on: 'ana.face', from: 'front', size: 'close' };
  const plain = someone({ at: 3.4, r: 0.6 }), { neck: _, ...body } = plain.body;
  same(film({ acts }, { ...plain, body }), { ...plain, body });                                    // the whole body turns, and no part of it is said to have the face
  same(film({ acts }, someone(null)), someone(null));                                              // a model that says nothing of a face
  same(film({ acts, cast: { head: { at: 0.5 } } }), someone());                                    // an author who says where it is
  same(film({ acts, shots: [{ ...shot, focus: 'all' }] }), someone());
  assert.deepEqual([{}, { focus: 'all' }, { focus: 'ana' }, { on: ['ana', 'cup'] }].map((more) => film({ props: [{ name: 'cup', at: [1, 0, 0], size: [0.1, 0.1, 0.1] }], shots: [{ ...shot, ...more }] }).camera[0].focus), [['ana.face'], [], ['ana'], ['ana', 'cup']], 'a shot says what its lens is on');
  const kept = structuredClone(film({ acts })); delete kept.camera[0].focus; delete kept.camera[0].framed; same(kept, someone());   // a plan from before a shot said what its lens is on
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
  assert.deepEqual(sceneProblems({ things: [{ name: 'a', at: [0, 0, 0], near: 1 }, ball('b', [0, 0, 0], { near: 2 }), ball('c', [0, 0, 0], { near: -1 }), ball('d', [0, 0, 0], { look: 'up' })] }).map((p) => p.at), ['things[0].near', 'things[1].near', 'things[2].near', 'things[3].look']);
  const inside = one([ball('a', [0, 0, 0], { near: 0.9 })], { on: 'a', size: 4 }); near(inside.focus, inside.distance / 2, 1e-9, 'a camera right at the thing');
});

test('the shot door: a shot of two that names one of them for its lens is sharp at that one, not between them', () => {
  const things = [{ name: 'a', at: [-1, 0, 0], r: 0.5 }, { name: 'b', at: [1, 0, 1.5], r: 0.5 }], shot = { on: ['a', 'b'], from: { azimuth: 0, elevation: 0 }, size: 'medium' }, { distance } = frameOf(shot, { things });
  near(frameOf({ ...shot, focus: 'b' }, { things }).focus, distance - 0.75); near(frameOf({ ...shot, focus: 'a' }, { things }).focus, distance + 0.75);
});

test('the shot door: a ball that is looked at above its middle is so from every height', () => {
  const things = [{ name: 'a', at: [0, 1, 0], r: 1, look: [0, 1.8, 0], near: 0.1 }, { name: 'b', at: [3, 1, 0], r: 1 }, { name: 'c', at: [0, 0, 1], r: 0.1, look: [0, 0, 2] }];
  for (const elevation of [-20, 0, 30, 80]) {
    const from = { azimuth: 0, elevation }, up = 0.8 * Math.sin(elevation * Math.PI / 180), one = frameOf({ on: 'a', from, size: 'close' }, { things }), two = frameOf({ on: ['a', 'b'], from }, { things }), c = frameOf({ on: 'a', from, size: 'close', focus: 'c' }, { things });
    near(one.focus, one.distance - up - 0.1, 1e-9); near(two.focus, two.distance - up / 2 - 0.05, 1e-9, 'half of it is the other\'s, which has none');
    near(c.focus, one.distance + Math.sin(elevation * Math.PI / 180) - 2 * Math.cos(elevation * Math.PI / 180), 1e-9);
    assert.equal(checkShot({ things }, one, [1920, 1080], { on: 'a' }).blur, 0); assert.ok(checkShot({ things }, { ...one, focus: one.distance }, [1920, 1080], { on: 'a' }).blur > 0);
  }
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
