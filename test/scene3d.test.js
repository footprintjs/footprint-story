// The 3D scene door: an intent read whole, a camera that has looked before anything is drawn, and the numbers of any moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planScene3d, poseAt, sceneAt, SCENE3D_LIMITS, SHOOTING } from '../scene3d.js';
import { boxOf, checkShot } from '../shot.js';
import { LEAST_HOLD, mendFor } from '../src/scene3d/mend.js';
import { planShooting } from '../src/scene3d/shoot.js';
import { SCENE3D_STEPS } from '../src/scene3d/steps.js';
import { RUNS, scenes } from './scene3d-scenes.js';

const robo = { name: 'robo', speaks: true }, card = { name: 'card', at: [1.6, 0.8, 0.3], size: [1, 0.7, 0.05] };
const scene = (more = {}) => ({ seconds: 10, cast: [robo], props: [card], shots: [{ at: 0, on: 'robo' }], ...more });
const problems = (intent) => { try { planScene3d(intent); } catch (e) { return e.problems.map((p) => `${p.at}: ${p.message}`); } return []; };
const critics = (plan) => plan.findings.map((f) => f.critic);
const near = (a, b, most) => assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) <= most, `${a} and ${b}`);

test('the smallest scene plans with nothing wrong, and its pose holds every number a renderer needs', () => {
  const plan = planScene3d({ seconds: 2, cast: [{ name: 'robo' }], shots: [{ at: 0, on: 'robo' }] });
  assert.deepEqual(plan.findings, []);
  assert.ok(Object.isFrozen(plan.camera[0].camera));
  const pose = poseAt(plan, 1);
  assert.deepEqual(Object.keys(pose.cast.robo).sort(), ['air', 'arms', 'at', 'breath', 'brow', 'dials', 'eyes', 'feet', 'frown', 'ground', 'head', 'lean', 'lids', 'mouth', 'smile', 'squash', 'sway', 'tilt', 'turn']);
  assert.ok(pose.eye[2] > 0 && pose.camera.distance > 0);
  assert.deepEqual(pose, poseAt(JSON.parse(JSON.stringify(plan)), 1), 'a plan kept as JSON gives the same moment');
});

test('every problem is named at once, where it is written', () => {
  const found = problems({ seconds: 5, colour: 'red', cast: [{ name: 'camera' }, { name: 'robo' }, { name: 'robo', height: 0 }], props: [{ name: 'box' }], words: [{ word: 'a', start: 2, end: 1 }, { word: 'b', start: 0, end: 1e9 }],
    acts: [{ who: 'robo', at: 1, look: 'nobody' }, { who: 'robo', at: 1, look: 'camera', mood: 'happy' }, { who: 'box', at: 1, mood: 'sad' }, { who: 'robo', at: 9, show: true }, { who: 'zed', at: 1, turn: 3 }, { who: 'robo', at: 1, gesture: 'dab' }] });
  for (const wanted of [/^colour: is not a field/, /^cast\[0\]\.name: is "camera", which a scene keeps/, /^cast\[2\]\.name: "robo" is already/, /^cast\[2\]\.height/, /^props\[0\]\.size/, /^words\[0\]\.end: is before/, /^words\[1\]\.end: is 1000000000/, /^acts\[0\]\.look: "nobody" is not in the scene/,
    /^acts\[1\]: must do exactly one of .*, not look and mood/, /^acts\[2\]\.who: "box" is a prop/, /^acts\[3\]\.at/, /^acts\[3\]\.who: "robo" is in the cast: only a prop can show/, /^acts\[4\]\.who: "zed" is not/, /^acts\[5\]\.gesture: must be 'wave'/, /^shots: must be a list with at least one/])
    assert.ok(found.some((f) => wanted.test(f)), `${wanted} in\n${found.join('\n')}`);
});

test('shots are read against the scene: names, views, order, and what belongs to a flight', () => {
  const found = problems(scene({ shots: [{ at: 1, on: 'robo', do: 'fly' }, { at: 1, on: 'nobody' }, { at: 3, on: 'robo', from: 'above' }, { at: 4, on: ['robo', 'card'], follow: true }, { at: 5, on: 'robo', do: 'cut', seconds: 2 }] }));
  for (const wanted of [/^shots\[0\]\.at: must be 0/, /^shots\[0\]\.do: is a fly/, /^shots\[1\]\.on: "nobody"/, /^shots\[1\]\.at: is 1, at or before/, /^shots\[2\]\.from/, /^shots\[3\]\.follow: follows one thing/, /^shots\[4\]\.seconds: belongs to a fly/]) assert.ok(found.some((f) => wanted.test(f)), `${wanted} in\n${found.join('\n')}`);
  assert.match(problems(scene({ cast: [], props: [] }))[0], /both empty/);
  assert.match(problems(scene({ cast: Array.from({ length: SCENE3D_LIMITS.cast + 1 }, (_, i) => ({ name: `r${i}` })) }))[0], /^cast: has 13, and 12 is the most/);
  assert.deepEqual(problems(scene({ shots: [{ at: 0, on: 'robo.face', size: 'close' }] })), [], 'a face is a thing a shot can be on');
  assert.throws(() => planScene3d(null), /3D scene has 1 problem/);
});

test('a shot with no from takes the first view in which its subject is clear; one that says where is told what hides it', () => {
  const wall = { name: 'wall', at: [0, 0, 1], size: [1.6, 2, 0.1] };
  const free = planScene3d(scene({ props: [wall] }));
  assert.notEqual(free.camera[0].from, 'front');
  assert.ok(SHOOTING.views.includes(free.camera[0].from));
  assert.ok(!critics(free).includes('blocked'));
  const told = planScene3d(scene({ props: [wall], shots: [{ at: 0, on: 'robo', from: 'front' }] })), row = told.findings.find((f) => f.critic === 'blocked');
  assert.match(row.message, /shot 1 \(robo\): at 0 s "robo(\.face)?" is \d+% hidden by "wall"/);
  assert.match(row.fix, /leave from out/);
});

test('a desk in front of the feet is a composition; a card in front of the face is a fault', () => {
  const desk = { name: 'desk', at: [0, 0, 1], size: [2.4, 0.6, 0.6] }, over = { name: 'sign', at: [0, 1, 1], size: [0.8, 0.5, 0.05] };
  assert.deepEqual(critics(planScene3d(scene({ props: [desk], shots: [{ at: 0, on: 'robo', from: 'front' }] }))), []);
  const row = planScene3d(scene({ props: [over], shots: [{ at: 0, on: 'robo', from: 'front' }] })).findings[0];
  assert.match(row.message, /"robo\.face" is \d+% hidden by "sign"/);
});

test('a prop that is not on screen yet hides nothing', () => {
  const wall = { name: 'wall', at: [0, 0, 1], size: [1.6, 2, 0.1] }, shots = [{ at: 0, on: 'robo', from: 'front' }];
  assert.deepEqual(critics(planScene3d(scene({ seconds: 4, props: [wall], shots, acts: [{ who: 'wall', at: 3.9, show: true }] }))).filter((c) => c !== 'blocked'), []);
  assert.deepEqual(critics(planScene3d(scene({ seconds: 4, props: [wall], shots, acts: [{ who: 'wall', at: 0, show: false, seconds: 0.01 }] }))).length <= 1, true);
});

test('a flight with no time to land is flown faster when that is comfortable, and cut when it is not, each with its reason', () => {
  const plan = planScene3d(scene({ shots: [{ at: 0, on: 'robo' }, { at: 2, on: 'card' }, { at: 2.6, on: 'robo' }, { at: 9, on: 'card', do: 'fly', seconds: 30 }] }));
  assert.equal(plan.camera[1].do, 'cut');
  assert.match(plan.camera[1].reason, /^shot 2 cuts: a comfortable flight takes/);
  assert.equal(plan.camera[2].do, 'fly');
  assert.ok(plan.fixes.some((f) => f.startsWith('shot 2 cuts')) && plan.fixes.some((f) => f.startsWith('shot 4')));
  for (const s of plan.camera.filter((x) => x.move)) assert.ok(s.landed <= s.until);
});

test('a shot is measured from where the camera really is: one that must cut never makes the next cut too', () => {
  const shots = [{ at: 0, on: 'a', from: 'front' }, { at: 1.8, on: 'b', from: 'front high' }, { at: 2.49, on: 'b.face', from: 'front' }, { at: 5.35, on: 'a', from: 'front', do: 'cut' }];
  const plan = planScene3d({ seconds: 7.35, cast: [{ name: 'a' }, { name: 'b', at: [4, 0, -3.8] }], shots });
  assert.deepEqual(plan.camera.map((c) => c.do), ['cut', 'cut', 'fly', 'cut']);
  assert.equal(plan.fixes.length, 1);
});

test('any scene: every fix is still wanted, for the very same reason, in the finished plan', () => {
  fc.assert(fc.property(scenes, (intent) => {
    const state = { intent }, run = (name) => { const s = SCENE3D_STEPS.find((x) => x.name === name); Object.assign(state, s.run(state)); };
    run('read'); run('move');
    do { run('shoot'); run('decide'); } while (state.decision === 'fix');
    const plan = { ...state.scene, moves: state.moves }, { fixes, camera } = state;
    fixes.forEach((x, k) => {
      if (fixes.slice(k + 1).some((y) => y.shot === x.shot)) return;   // the last one of its shot: the ones before it are why it is measured as it is
      const others = fixes.filter((y) => y !== x), again = planShooting(plan, others, camera.slice(0, x.shot + 1));
      assert.deepEqual(mendFor(plan, again.slice(0, x.shot + 1), others), x);
    });
  }), RUNS);
});

test('a flight that lands exactly as the scene ends, or exactly in time to look, is on time whatever its digits', () => {
  for (const [seconds, at] of [[20 / 3, 14 / 3], [6.6667, 4.6667], [2.3, 0.3], [0.1 + 0.2 + 2, 0.3]]) {
    const plan = planScene3d(scene({ seconds, shots: [{ at: 0, on: 'robo' }, { at, on: 'card', do: 'fly', seconds: 2 }] }));
    assert.deepEqual([plan.camera[1].do, plan.fixes], ['fly', []], `${at} + 2 in ${seconds}`);
  }
});

test('a body and its own face in one shot: neither hides the other, in `on` or as the focus', () => {
  const two = [robo, { name: 'ana', at: [-1.5, 0, 0] }];
  for (const shot of [{ on: 'robo', focus: 'robo.face' }, { on: ['robo', 'robo.face'] }, { on: 'robo.face', focus: 'robo' }, { on: ['robo', 'ana'], focus: 'robo.face', size: 'wide' }, { on: ['robo.face', 'ana'], focus: 'robo', size: 'wide' }])
    for (const from of [undefined, 'front']) assert.deepEqual(planScene3d(scene({ cast: two, props: [], shots: [{ at: 0, ...shot, ...(from ? { from } : {}) }] })).findings, [], JSON.stringify({ ...shot, from }));
  assert.deepEqual(planScene3d(scene({ shots: [{ at: 0, on: ['robo', 'robo.face'], from: 'front', follow: true }] })).camera[0].on, ['robo'], 'a body has its face with it');
});

test('a view its focus cannot be seen from is passed over when the camera chooses, and refused where it was asked for', () => {
  const close = { at: 0, on: 'robo.face', size: 'close', focus: 'card' }, plan = planScene3d(scene({ shots: [close] }));
  assert.ok(SHOOTING.views.includes(plan.camera[0].from));
  assert.deepEqual(problems(scene({ shots: [{ at: 0, on: 'robo' }, { ...close, at: 3, from: 'right' }] })), ['shots[1].focus: "card" is behind the camera from right level: focus on what it can see']);
  const vast = { name: 'vast', at: [0, 0, 0], size: [1e9, 1e9, 1] };
  assert.match(problems(scene({ props: [vast], shots: [{ at: 0, on: 'vast', size: 0.02 }] }))[0], /^shots\[0\]\.on: would need the camera/, 'refused when no view can be had');
});

test('a subject no view can stand above is the author\'s to lift: nothing says the camera put it right', () => {
  const plan = planScene3d(scene({ props: [{ ...card, at: [0, -10, 0] }], shots: [{ at: 0, on: 'card', from: 'front' }] })), row = plan.findings.find((x) => x.critic === 'under-the-floor');
  assert.deepEqual(plan.fixes, []);
  assert.match(row.message, /would stand -\d/);
  assert.match(row.fix, /it lies under the floor/);
});

test('a shot on what never shows while it holds is said; one it shows in is not', () => {
  const plan = (at) => planScene3d(scene({ shots: [{ at: 0, on: 'robo' }, { at: 3, on: 'card', do: 'cut' }, { at: 6, on: 'robo' }], acts: [{ who: 'card', at, show: true }] })).findings.filter((x) => x.critic === 'not-there').map((x) => x.shot);
  assert.deepEqual([plan(8), plan(4), plan(1)], [[1], [], []]);
  // however short a while, and whether or not its subject has come to rest by then
  const shown = (seconds, acts) => !critics(planScene3d(scene({ seconds, acts: acts.map((a) => ({ who: 'card', ...a })), shots: [{ at: 0, on: 'card', from: 'front' }] }))).includes('not-there');
  assert.ok(shown(6, [{ at: 1, to: [1, 0.8, 0], seconds: 3.5 }, { at: 4, show: false }]));
  assert.ok(shown(3, [{ at: 0.52, show: true }, { at: 0.9, show: false }]));
});

test('a subject hidden as its shot begins is not there, though for an instant it was', () => {
  const says = (acts, seconds = 4) => planScene3d(scene({ seconds, acts: acts.map((a) => ({ who: 'card', ...a })), shots: [{ at: 0, on: 'card', from: 'front' }] })).findings.filter((x) => x.critic === 'not-there').map((x) => `${x.message}: ${x.fix}`);
  assert.match(says([{ at: 0, show: false, seconds: 0.001 }]).join(), /"card" is not on screen while the shot is on it: show it before the shot ends/);
  assert.match(says([{ at: 0, show: false }]).join(), /"card" is on screen for only 0\.45 s while the shot is on it/, 'as long as it takes to go');
  assert.match(says([{ at: 3.8, show: true }]).join(), /"card" is on screen for only 0\.2 s while the shot is on it: have it there for at least 0\.5 s of the shot/, 'nor is one that comes as it ends');
  assert.deepEqual(says([{ at: 0, show: false }, { at: 2, show: true }]), []);
  assert.equal(says([{ at: 0.3, show: true }], 0.5).length, 1, 'half of a short shot'); assert.deepEqual(says([{ at: 0.1, show: true }], 0.5), []);
  // times are written in tenths, and tenths do not add up exactly
  for (let i = 1; i < 60; i++) { const seconds = (i + 5) / 10; assert.deepEqual(says([{ at: i / 10, show: true }], seconds), [], `shown at ${i / 10} until ${seconds}`); }
});

test('a prop that lies flat is framed by its longest side, from above when nobody says from where', () => {
  const on = (size, more = {}) => planScene3d({ seconds: 2, cast: [{ name: 'ana', at: [2, 0, 0.5] }], props: [{ name: 'mat', size, at: [1, 0, 0] }], shots: [{ at: 0, on: 'mat', ...more }] }), eye = (plan) => poseAt(plan, 1).eye;
  for (const size of [[4, 0.001, 3], [4, 0.5, 3], [1, 0.02, 9]]) {
    const plan = on(size);
    assert.ok(Math.hypot(eye(plan)[0] - 1, eye(plan)[2]) > Math.max(...size) / 2, `outside it: ${eye(plan)}`); assert.match(plan.camera[0].from, /high$/); assert.deepEqual(plan.findings, []);
    assert.equal(on(size, { from: 'front' }).camera[0].camera.distance, plan.camera[0].camera.distance, 'as far, from where its author says');
    for (const focus of ['mat', 'ana', 'ana.face']) assert.equal(on(size, { focus }).camera[0].camera.distance, plan.camera[0].camera.distance, `as far, focused on ${focus}`);
  }
  assert.equal(on([1.6, 0.7, 0.8]).camera[0].from, 'front', 'a desk stands'); assert.equal(on([1.6, 0.7, 0.8]).camera[0].camera.distance, on([1.6, 0.7, 0.1]).camera[0].camera.distance, 'and is framed by its height');
  assert.equal(on([6, 0.3, 0.1]).camera[0].from, 'front', 'so does a low rail: it has no top to look at');
});

test('a shot that follows a face goes where its body tips it: in the same place, and sharp; one that does not says what helps', () => {
  const bow = { who: 'ana', at: 1, tilt: 40, seconds: 0.5 }, hop = { who: 'ana', at: 2, to: [1, 0, 0.5], by: 'hop' };
  const plan = (shot, acts = [bow]) => planScene3d({ seconds: 4, cast: [{ name: 'ana' }], acts, shots: [{ at: 0, on: 'ana.face', size: 'close', from: 'front', ...shot }] });
  const held = plan({}).findings; assert.deepEqual(held.map((x) => x.critic), ['cut-off', 'soft']);
  assert.deepEqual(held.map((x) => x.fix), ['use a wider size, or follow: true if it moves', 'give the shot a smaller blur, or follow: true if it moves']);
  // what is said to help does
  assert.deepEqual(plan({ size: 'medium', blur: 0.2 }).findings, []); assert.deepEqual(plan({ follow: true }).findings, []);
  // and what is soft because the lens is on something else is told to be the focus
  assert.deepEqual(plan({ size: 'medium', focus: 'ana' }).findings.map((x) => x.fix), ['name it as the focus']);
  // to follow is not said to a shot that does, nor to one on two things
  const post = { paints: { p: '#c0c0c0' }, pivot: [0, 0, 0], parts: [{ box: [0.4, 1.6, 0.3], at: [0, 0.8, 0], paint: 'p' }] };
  const tips = (shot) => planScene3d({ seconds: 4, models: { post }, cast: [{ name: 'ana', model: 'post' }], props: [{ name: 'card', at: [0.9, 0, 0], size: [0.3, 1, 0.1] }], acts: [{ who: 'ana', at: 1, tilt: 60, seconds: 0.5 }], shots: [{ at: 0, size: 'close', from: 'front', ...shot }] }).findings.map((x) => `${x.critic}: ${x.fix}`);
  assert.deepEqual(tips({ on: 'ana', follow: true }), ['cut-off: use a wider size', 'soft: give the shot a smaller blur']);
  assert.deepEqual(tips({ on: ['ana', 'card'], focus: 'ana' }).filter((x) => /follow/.test(x)), []);
  const follows = plan({ follow: true }, [bow, hop]);
  assert.deepEqual(follows.findings, []); assert.equal(follows.camera[0].follow, 'ana.face');
  const from = poseAt(follows, 0).camera.target, to = poseAt(follows, 1.6).camera.target, half = follows.cast[0].height * follows.cast[0].head.at - follows.cast[0].pivot[1];
  [0, half * (Math.cos(40 * Math.PI / 180) - 1), half * Math.sin(40 * Math.PI / 180)].forEach((v, i) => assert.ok(Math.abs(to[i] - from[i] - v) < 1e-3, `${to} from ${from}`));
  // a plan kept from before it did is drawn as it was: along with the body
  const kept = structuredClone(follows); kept.camera[0].follow = 'ana';
  assert.deepEqual(poseAt(kept, 1.6).camera.target, from);
});

test('a hop on the spot is a hop, and the shortest change is still a number at every moment', () => {
  for (const by of ['hop', 'leap']) assert.ok(poseAt(planScene3d(scene({ acts: [{ who: 'robo', at: 1, to: [0, 0, 0], by }] })), 1.25).cast.robo.at[1] > 0.2, by);
  assert.match(problems(scene({ acts: [{ who: 'robo', at: 1, to: [1, 0, 0], seconds: 1e-200 }] }))[0], /^acts\[0\]\.seconds: is 1e-200: it must be at least 0\.001/);
  const pose = poseAt(planScene3d(scene({ acts: [{ who: 'robo', at: 1, to: [1, 0, 0], seconds: 0.001 }] })), 1.0005);
  assert.ok(!JSON.stringify(pose).includes('null'));
});

test('nothing an author wrote is dropped in silence', () => {
  assert.deepEqual(problems(scene({ look: { colours: Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`c${i}`, '#112233'])) } })), ['look.colours: has 25 colours, and 24 is the most']);
  assert.deepEqual(problems(scene({ acts: [{ at: 1, set: { open: 1 } }, { who: 'robo', at: 99, turn: 3 }] })).map((p) => p.split(':')[0]), ['acts[0].who', 'acts[1].at'], 'an act with no name hides no other problem');
  assert.match(problems(scene({ cast: [{ name: '__proto__' }] }))[0], /which a scene keeps for itself/);
});

test('the seconds an author gives a flight are kept, and one too fast is said, not changed', () => {
  const plan = planScene3d(scene({ shots: [{ at: 0, on: 'robo', from: 'front' }, { at: 2, on: 'robo', from: 'front-right', do: 'fly', seconds: 0.8 }] }));
  assert.equal(plan.camera[1].move.seconds, 0.8);
  assert.ok(critics(plan).includes('turn-speed'));
  assert.deepEqual(plan.fixes, []);
});

test('views flown through without a rest, at the seconds an author gives, stay one long move, and it is said', () => {
  const shots = [{ at: 0, on: 'robo', from: 'front' }, { at: 1, on: 'robo', from: 'front-right', do: 'fly', seconds: 2 }, { at: 3, on: 'robo', from: { azimuth: 80 }, do: 'fly', seconds: 2 }, { at: 5.2, on: 'robo', from: 'front', do: 'fly', seconds: 9 }, { at: 9.5, on: 'robo', from: 'left' }];
  const plan = planScene3d(scene({ seconds: 14, shots }));
  assert.deepEqual(plan.camera.slice(0, 3).map((s) => [s.do, s.at, s.landed]), [['cut', 0, 0], ['fly', 1, 3], ['fly', 3, 5]]);
  assert.deepEqual(plan.findings.filter((x) => x.critic === 'passes-through').map((x) => [x.level, x.shot, x.at]), [['note', 1, 3], ['note', 2, 5]]);
  assert.ok(plan.camera[3].landed <= 9, 'seconds that do not fit are still put right');
  for (const at of [3, 5]) near(poseAt(plan, at - 1e-4).eye, poseAt(plan, at + 1e-4).eye, 0.02);
});

test('the floor is solid: a view from below stands as low as it can', () => {
  const plan = planScene3d(scene({ shots: [{ at: 0, on: 'robo', from: 'front low', size: 'wide' }] }));
  assert.match(plan.fixes[0], /as low as the floor lets it/);
  assert.ok(poseAt(plan, 0).eye[1] > 0 && poseAt(plan, 0).eye[1] < 0.3);
  assert.ok(!critics(plan).includes('under-the-floor'));
});

test('a held camera waits where the action arrives; one that follows keeps its subject in the same place', () => {
  const acts = [{ who: 'robo', at: 0.5, to: [3, 0, 0], seconds: 2 }], from = [{ name: 'robo', at: [-6, 0, 0] }];
  const waits = planScene3d(scene({ seconds: 5, cast: from, props: [], acts, shots: [{ at: 0, on: 'robo' }] }));
  assert.equal(poseAt(waits, 0).camera.target[0], 3);
  assert.deepEqual(waits.findings.map((f) => [f.critic, f.level]), [['comes-in', 'note']]);
  const follows = planScene3d(scene({ seconds: 5, cast: from, props: [], acts, shots: [{ at: 0, on: 'robo', follow: true }] }));
  for (const t of [0, 1, 1.5, 4]) { const p = poseAt(follows, t); assert.ok(Math.abs(p.camera.target[0] - p.cast.robo.at[0]) < 1e-3, `at ${t}`); }
  assert.deepEqual(follows.findings, []);
});

test('a flight that lands on a moving subject is carried by it: it starts from rest, never jumps, and keeps the subject in sight', () => {
  const plan = planScene3d({ seconds: 6, cast: [{ name: 'robo' }, { name: 'ana', at: [-3, 0, 0] }], acts: [{ who: 'robo', at: 0.6, to: [4, 0, 1], by: 'leap', high: 3, seconds: 3 }],
    shots: [{ at: 0, on: 'ana' }, { at: 0.5, on: 'robo', do: 'fly', from: { azimuth: 20, elevation: 30 }, seconds: 1.5, follow: true }, { at: 2.6, on: 'robo', do: 'fly', from: 'front', seconds: 1, follow: true }] });
  assert.deepEqual(plan.camera.map((c) => c.do), ['cut', 'fly', 'fly']);
  assert.deepEqual(plan.findings.filter((x) => ['in-sight', 'off-frame'].includes(x.critic)), [], 'a camera that keeps up loses nothing');
  const step = 1 / 120, eye = (t) => poseAt(plan, t).eye, pace = (t) => Math.hypot(...eye(t + step).map((v, i) => v - eye(t)[i])) / step;
  let was = 0;
  for (let t = 0.5; t < 5.9; t += step) { const now = pace(t); assert.ok(Math.abs(now - was) < 1.2, `its pace jumps from ${was.toFixed(2)} to ${now.toFixed(2)} at ${t.toFixed(2)}`); was = now; }
  // held on it, the subject stays where the view put it across the frame, and rises in it by no more than a quarter of its leap
  const seen = (t) => { const p = poseAt(plan, t); return p.cast.robo.at.map((v, i) => v - p.camera.target[i]); }, first = seen(2.1);
  for (const t of [2.2, 2.4, 2.59]) seen(t).forEach((v, i) => assert.ok(Math.abs(v - first[i]) < (i === 1 ? 0.75 : 1e-9)));
});

test('a thing stands where its model does, and what holds a subject does not hide it', () => {
  const paints = { grey: { colour: '#888888' } }, models = { laptop: { paints, parts: [{ box: [3, 2, 2], at: [0, 1, -4], paint: 'grey' }] }, chip: { paints, parts: [{ box: [0.4, 0.4, 0.4], at: [0, 0.2, 0], paint: 'grey' }] } };
  const plan = (z) => planScene3d({ seconds: 2, models, props: [{ name: 'laptop', model: 'laptop' }, { name: 'chip', model: 'chip', at: [0, 0.8, z] }], shots: [{ at: 0, on: 'chip', from: 'front', size: 'wide' }] }), blocked = (z) => plan(z).findings.filter((x) => x.critic === 'blocked').length;
  assert.deepEqual(sceneAt(plan(0), null, 0, null).things.find((t) => t.name === 'laptop').at, [0, 1, -4]);
  assert.deepEqual([blocked(0), blocked(-4), blocked(-5.5)], [0, 0, 1], 'before it, in it, behind it');
});

test('someone with no looks of their own looks at whoever is speaking, and at the viewer when it is their turn', () => {
  const words = [{ word: 'Hello', start: 1, end: 1.5, speaker: 'ana' }, { word: 'there', start: 1.5, end: 2, speaker: 'ana' }, { word: 'Hi', start: 4, end: 4.4, speaker: 'robo' }];
  const plan = planScene3d(scene({ cast: [{ name: 'robo', at: [-1, 0, 0] }, { name: 'ana', at: [1, 0, 0] }], props: [], words, shots: [{ at: 0, on: ['robo', 'ana'] }] }));
  assert.deepEqual(plan.faces.robo.looks.slice(1).map((l) => l.to), ['ana', 'camera']);
  assert.ok(poseAt(plan, 2.5).cast.robo.head.yaw > 30, 'to its own left, where she stands');
  assert.equal(plan.faces.ana.mouth.length > 0 && plan.faces.robo.mouth.length > 0, true);
  const own = planScene3d(scene({ cast: [{ name: 'robo', at: [-1, 0, 0] }, { name: 'ana', at: [1, 0, 0] }], props: [], words, acts: [{ who: 'robo', at: 0, look: 'ahead' }], shots: [{ at: 0, on: ['robo', 'ana'] }] }));
  assert.deepEqual(own.faces.robo.looks.slice(1), [{ at: 0, to: 'ahead' }], 'an author\'s looks are the only ones');
});

test('a look further round than a head reaches is said with the turn that mends it', () => {
  const behind = { name: 'door', at: [0, 0, -4], size: [1, 2, 0.1] }, acts = [{ who: 'robo', at: 1, look: 'door' }];
  const told = planScene3d(scene({ props: [behind], acts })).findings.find((f) => f.critic === 'look-behind');
  assert.match(told.message, /looks 180° round to "door"/);
  const turn = Number(/turn: (-?\d+)/.exec(told.fix)[1]);
  assert.ok(!critics(planScene3d(scene({ props: [behind], acts: [...acts, { who: 'robo', at: 0.4, turn }] }))).includes('look-behind'));
});

test('it points at what it looks at, with the arm on that side', () => {
  for (const [x, hand] of [[1.6, 'left'], [-1.6, 'right']]) {
    const plan = planScene3d(scene({ props: [{ ...card, at: [x, 0.8, 0.8] }], acts: [{ who: 'robo', at: 1, look: 'card' }, { who: 'robo', at: 1, gesture: 'point' }] })), [g] = plan.faces.robo.gestures;
    assert.equal(g.hand, hand);
    assert.ok(poseAt(plan, 1.6).cast.robo.arms[hand].out > 30);
  }
});

test('things travel, hop, turn, appear and light up, and one change that interrupts another never jumps', () => {
  const acts = [{ who: 'robo', at: 1, to: [2, 0, 0], seconds: 2 }, { who: 'robo', at: 2, to: [0, 0, 1], by: 'hop' }, { who: 'robo', at: 1, turn: 170 }, { who: 'robo', at: 3, turn: -170 }, { who: 'card', at: 2, show: true }, { who: 'card', at: 2.2, glow: 1 }, { who: 'card', at: 5, show: false }];
  const plan = planScene3d(scene({ acts })), at = (t) => poseAt(plan, t);
  let was = at(0);
  for (let t = 1 / 120; t < 8; t += 1 / 120) { const now = at(t); near(now.cast.robo.at, was.cast.robo.at, 0.08); assert.ok(Math.abs(now.cast.robo.turn - was.cast.robo.turn) < 4); assert.ok(Math.abs(now.props.card.scale - was.props.card.scale) < 0.16); was = now; }
  assert.deepEqual(at(9).cast.robo.at, [0, 0, 1]);
  assert.equal(at(9).cast.robo.turn, 190, 'the short way round, from 170 past 180');
  assert.deepEqual([at(1).props.card.scale, at(3).props.card.scale, at(6).props.card.scale, at(3).props.card.glow], [0, 1, 0, 1]);
  assert.ok(Math.max(...[2.2, 2.3, 2.35, 2.4].map((t) => at(t).props.card.scale)) > 1, 'it lands, a little past its size');
});

test('a scene read as the camera knows it: a face stands inside its body, so a shot on one leaves the other out', () => {
  const plan = planScene3d(scene()), all = sceneAt(plan, plan.moves, 0, null).things.map((t) => t.name);
  assert.deepEqual(all, ['robo', 'robo.face', 'card']);
  assert.deepEqual(sceneAt(plan, plan.moves, 0, ['robo.face']).things.map((t) => t.name), ['robo.face', 'card']);
  const pose = poseAt(plan, 1), face = sceneAt(plan, plan.moves, 1, ['robo.face']).things[0];
  assert.equal(boxOf(face, pose.camera, plan.frame).state, 'seen');
  assert.ok(checkShot(sceneAt(plan, plan.moves, 1, ['robo']), pose.camera, plan.frame, { on: 'robo' }).ok);
});

test('any scene: the camera only jumps at a cut, every flight leaves time to look, and no view stands under the floor', () => {
  fc.assert(fc.property(scenes, (intent) => {
    const plan = planScene3d(intent), e = 1e-4;
    plan.camera.forEach((s, i) => {
      const next = plan.camera[i + 1];
      if (s.do === 'fly') assert.ok(next ? next.at - s.landed >= LEAST_HOLD - 1e-3 : s.landed <= plan.seconds + 1e-3, `shot ${i + 1} lands at ${s.landed}, and ${next?.at ?? plan.seconds} is next`);
      if (s.do === 'fly') near(poseAt(plan, s.at - e).eye, poseAt(plan, s.at + e).eye, 0.02);
      if (s.do === 'fly' && s.landed < s.until) near(poseAt(plan, s.landed - e).eye, poseAt(plan, s.landed + e).eye, 0.02);
      assert.ok(s.camera.target[1] + s.camera.distance * Math.sin(s.camera.elevation) > 0, `shot ${i + 1} is under the floor`);
    });
    assert.ok(!critics(plan).includes('under-the-floor'));
    assert.deepEqual(plan, planScene3d(intent), 'the same scene, the same plan');
  }), RUNS);
});

test('any scene: every number of every moment is finite, plain, and the same from a kept plan', () => {
  fc.assert(fc.property(scenes, fc.integer({ min: 0, max: 210 }), (intent, tenth) => {
    const plan = planScene3d(intent), pose = poseAt(plan, tenth / 10), text = JSON.stringify(pose);
    assert.ok(!text.includes('null'), text);
    assert.deepEqual(JSON.parse(text), pose);
  }), RUNS);
});

test('a moment is asked for with a plan and a time', () => {
  const plan = planScene3d(scene());
  assert.throws(() => poseAt({}, 1), /takes a plan from planScene3d/);
  assert.throws(() => poseAt(plan, NaN), /number of seconds/);
  assert.deepEqual(poseAt(plan, 99).camera, poseAt(plan, 10).camera, 'past the end the camera stays');
});
