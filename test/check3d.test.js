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
import { sightOf } from '../src/check3d/sight.js';
import { outOfSight } from '../src/check3d/hidden.js';
import { eyeOf } from '../src/scene3d/pose.js';
import { lengthOf, sayAll } from '../src/check3d/say.js';
import { MODELS, RIGHT, TOLD, WRONG, prop, scene, someone, withMore } from './support/roomScenes.js';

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
  close(overlapOf(box([1, 1, 1], [0, 0, 0]), box([1, 0.2, 0.2], [0.4, -0.7, 0], [54, 14, 49])).deep, 0.0114, 5e-4);   // a corner's tip, which no place tried first is in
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

test('a shot that shows nothing of what it is on is told, the first of all; one that shows it a while is only noted', () => {
  const box = [prop('floor'), prop('box'), prop('ball', [0.05, 0.02, 0])], hidden = (intent, asked) => check(intent, { metres: 1, ...asked }).findings.filter((x) => x.critic === 'hidden').map((x) => [x.level, x.thing, x.on, x.message]);
  const first = check(scene([...box, prop('mug', [0.32, 0.02, 0])], { on: 'ball' }), { times: [0], metres: 1 }).findings;
  assert.deepEqual(first.map((x) => [x.critic, x.level]), [['hidden', 'warn'], ['floats', 'warn']]);
  assert.deepEqual(hidden(scene(box, { acts: [{ who: 'ball', at: 2, to: [0.05, 0.35, 0], seconds: 1 }], from: { azimuth: 0, elevation: 0 } }), { times: [0, 1, 3, 4] }), [['note', 'ball', 'box', 'shot 1 (ball): the camera sees nothing of it: "box" is in the way from 0 s to 1 s']], 'it comes out');
  const two = (more) => ({ ...scene(box), shots: [{ at: 0, on: 'ball', size: 'wide', from: { azimuth: 20, elevation: 18 } }, { at: 2, on: 'ball', size: 'wide', do: 'cut', from: { azimuth: 20, elevation: 70 }, ...more }] });
  assert.deepEqual(hidden(two(), { times: [0, 1, 2, 3, 4] }), [['warn', 'ball', 'box', 'shot 1 (ball): the camera sees nothing of it: "box" is in the way from 0 s to 1 s']], 'for the whole of its shot');
  assert.deepEqual(hidden(two({ from: { azimuth: 90, elevation: 18 } }), { times: [0, 1, 4] }).map(([level]) => level), ['warn'], 'as the last shot ends too');
  // what the planner says of a shot is not said again
  const wall = scene([prop('floor'), prop('wall', [0, 0, 0.5]), prop('mug', [0, 0, 0])], { from: 'front' });
  assert.deepEqual([built(wall).plan.findings.map((x) => x.critic), hidden(wall)], [['blocked'], []]);
});

test('a shot shows nothing when all that is in the picture is covered by something else', () => {
  const things = new Map([['cup', [{ ...box([1, 1, 1], [0, 0, 0]), thing: 'cup' }]], ['hat', [{ ...box([1, 1, 1], [0, 3, 0]), thing: 'hat' }]]]), shot = (at, landed, until, on = ['cup']) => ({ at, landed, until, on }), wall = { thing: 'wall' }, post = { thing: 'post' };
  const told = (hiderOf, { t = 1, camera = [shot(0, 0, 4)], findings = [], isPictured = () => true } = {}) => outOfSight({ camera, findings }, t, things, { isPictured, hiderOf });
  const [x] = told(() => wall);
  assert.deepEqual([x.shot, x.names, x.by, x.share, x.from, x.until], [0, ['cup'], 'wall', 1, 0, null]);
  assert.deepEqual([told(() => undefined), told(([, , z]) => (z > -0.4 ? wall : undefined))], [[], []], 'some of it shows');
  assert.deepEqual(told(([, , z]) => (z > 0 ? post : wall))[0].by, 'wall', 'what hides the most of it: one side of the block and its middle');
  assert.deepEqual(told((p) => (p[0] > 0 ? wall : undefined)), []);
  assert.equal(told((p) => (p[0] > 0 ? wall : undefined), { isPictured: (p) => p[0] > 0 }).length, 1, 'what is out of the picture is not asked');
  assert.deepEqual(told(() => wall, { isPictured: () => false }), [], 'nothing of it is in the picture: the planner tells that');
  assert.equal(told((p, but) => (but({ thing: 'cup' }) && but({ thing: 'hat' }) ? undefined : wall), { camera: [shot(0, 0, 4, ['cup', 'hat'])] }).length, 0, 'what the shot is on hides none of itself');
  assert.deepEqual(told(() => wall, { camera: [shot(0, 0, 4, ['cup.face', 'gone'])] })[0].names, ['cup']);
  const two = [shot(0, 0, 2), shot(2, 3, 4)];
  assert.deepEqual([1, 2.5, 3, 4].map((t) => told(() => wall, { t, camera: two }).map((y) => [y.shot, y.from, y.until])), [[[0, 0, 2]], [], [[1, 3, null]], [[1, 3, null]]], 'not on its way to a shot, and to the last moment of the last');
  assert.deepEqual(told(() => wall, { findings: [{ critic: 'blocked', shot: 0 }] }), []);
  let left = 3;
  const some = told(() => (left-- > 0 ? undefined : wall));
  assert.ok(some[0].share < 1 && some[0].share >= 0.95);
  const say = (share, from, until, times, looked) => sayAll([{ critic: 'hidden', key: 'a', from: looked[0], to: looked.at(-1), at: 0, times, much: 1, seen: true, view: null, worst: { shot: 0, names: ['cup'], by: 'wall', share, from, until } }], looked, 1)[0];
  assert.deepEqual([say(1, 0, null, 2, [0, 4]), say(0.97, 0, null, 2, [0, 4])].map((y) => y.message), ['shot 1 (cup): the camera sees nothing of it: "wall" is in the way', 'shot 1 (cup): the camera sees next to nothing of it: "wall" is in the way']);
  assert.deepEqual([say(1, 0, null, 1, [0, 4]).level, say(1, 0, 4, 1, [0, 4]).level], ['note', 'warn'], 'the last moment is the last shot\'s');
});

test('a close view is from a side where the fault shows, and never from within something', () => {
  const slab = (size) => ({ ...box(size, [0, 0, 0]), clear: false }), from = (azimuth, elevation, distance) => { const camera = { target: [0, 0, 0], azimuth, elevation, distance, focal: 35 }; return { camera, eye: eyeOf(camera) }; };
  const wide = slab([4, 0.1, 4]), under = sightOf(from(0, -0.7, 5), [1280, 720], [wide]), but = () => true;
  assert.ok(under.viewOf([0, 0.05, 0], 0.5, { but }).elevation < 0, 'nothing says what has to show');
  assert.ok(under.viewOf([0, 0.05, 0], 0.5, { but, shows: [[0, 0.1, 0.1]] }).elevation > 0.5, 'from above, though the camera is far below');
  const inside = sightOf(from(0, 0, 9), [1280, 720], [wide]).viewOf([0, 0.02, 1], 0.1, { but });
  assert.ok(Math.abs(eyeOf(inside)[1]) > 0.05, `${eyeOf(inside)} is in the slab`);
  // in a tall picture as in a wide one, all of the place is in it
  for (const frame of [[1280, 720], [1080, 1920], [600, 600]]) { const v = sightOf(from(0, 0.3, 9), frame, []).viewOf([1, 1, 1], 0.5); for (const p of [[0.65, 1, 1], [1.35, 1, 1], [1, 0.65, 1], [1, 1.35, 1]]) assert.ok(sightOf({ camera: v, eye: eyeOf(v) }, frame, []).isPictured(p), `${frame}: ${p}`); }
  const [wide2, tall] = [[1280, 720], [720, 1280]].map((frame) => sightOf(from(0, 0.3, 9), frame, []).viewOf([0, 1, 0], 0.5).distance);
  assert.ok(tall / wide2 > 1.6 && tall / wide2 < 1.9, `${tall} against ${wide2}`);
  const low = sightOf(from(0, -0.3, 9), [1280, 720], []);
  assert.ok(low.viewOf([0, 0.1, 0], 0.5).elevation > 0, 'nor from under the ground');
  assert.ok(low.viewOf([0, -0.1, 0], 0.5).elevation < 0, 'but of what is down there');
});

const eyeOfView = (intent, f) => drawScene3d(built(intent), f.at, f.view).eye;
test('a close view stands in nothing and above the ground, and has what is wrong before it', () => {
  for (const [name, [intent]] of [...Object.entries(WRONG), ...Object.entries(TOLD)]) for (const f of check(intent).findings) assert.ok(eyeOfView(intent, f)[1] > 0, `${name}: ${f.message}`);
  // a camera lower than the table top: from there the mug is seen through the wood
  const low = scene([prop('floor'), prop('table'), prop('mug', [0, 0.735, 0])], { on: 'table', from: { azimuth: 0, elevation: -2 } }), sunk = check(low).findings.find((x) => x.critic === 'sinks');
  assert.ok(eyeOfView(low, sunk)[1] > 0.8, `${eyeOfView(low, sunk)}`);
  // a crate before the lower half of another: its foot is covered, though its middle is not
  const row = (...before) => check(scene([prop('floor'), prop('ball', [0, 0.03, 0]), ...before], { on: 'ball', from: { azimuth: 0, elevation: 12 } }), { times: [0], metres: 1 }).findings.find((x) => x.thing === 'ball').view.azimuth;
  assert.ok(Math.abs(row()) < 0.01 && Math.abs(row(prop('book', [0.12, 0, 0.3], { size: [0.2, 0.2, 0.1] }))) > 0.5, `${row()}`);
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

test('of two on one ground, what is in the other is lifted, or the other made lower', () => {
  const fixOf = (name) => check(TOLD[name][0], { metres: 1, times: [0] }).findings.find((x) => x.level === 'warn').fix;
  assert.match(fixOf('a crate too high for its table'), /^lift it 3 cm: its foot at .* high, or make "crate" as much lower; or nothing/);
  assert.doesNotMatch(fixOf('a crate in the ground of a room'), /lower/);
  assert.match(fixOf('a ball too high for the table over it'), /^raise "table" 3 cm, or make "ball" as much lower; or nothing/);
  assert.match(fixOf('a crate a little too high for one who sits over it'), /^raise "sitter" 2 cm, or make "crate" as much lower; or nothing/);
  assert.doesNotMatch(fixOf('a bowl in the plate it stands on'), /lower/, 'what it stands on is under it, not beside it');
  assert.doesNotMatch(fixOf('a chair up to its seat in the floor'), /lower/);
  assert.match(fixOf('a bust in a table, a little off the floor'), /^move "bust" 12 cm back, by \[0, 0.12, 0\]/);
});

test('two on one ground that are beside each other are moved along it, all of what is said of them', () => {
  for (const name of ['two tables pushed into each other', 'a table pushed into one a little lower', 'two tables more than half in each other', 'a crate too high for the table it is pushed under', 'a crate much too high for its table', 'a crate that fits neither the base nor the board of its rack', 'a table and drawers in one place', 'one who sits where a robot stands', 'a book against the foot of a lamp', 'a thin crate much too high for its table', 'a thin crate a little too high for the table it is pushed under', 'a lantern that stands in drawers and goes through their front', 'one too tall for the booth they sit in']) {
    const { findings } = check(TOLD[name][0], { metres: 1, times: [0] });
    for (const f of findings) { assert.match(f.fix, /^move /, `${name}: ${f.message}: ${f.fix}`); assert.equal(Number(f.fix.match(/by \[.*?, (.*?),/)[1]), 0, `${name}: ${f.fix}`); }
  }
});

test('two people too close are moved apart, and neither is lifted out of the other', () => {
  for (const [x, z, turn] of [[0.38, 0.12, 180], [0.22, 0.18, 90], [0.3, 0, 0], [0.26, 0.24, 225]]) {
    const { findings } = check(scene([prop('floor')], { on: ['one', 'two'], cast: [{ ...someone(), name: 'one' }, { ...someone({ at: [x, 0, z], turn }), name: 'two' }] }), { times: [0], metres: 1 });
    assert.ok(findings.length, `${x} ${z} ${turn}`);
    for (const f of findings) assert.match(f.fix, /^move /, `${x} ${z} ${turn}: ${f.message}: ${f.fix}`);
  }
});

test('tea that is a little into the bottom of its cup, and fills it, sinks by what it is into the bottom', () => {
  const r = check(scene([prop('table'), prop('mug', [0, 0.74, 0]), prop('tea', [0, 0.746, 0], { size: [0.07, 0.07, 0.07] })], { on: 'mug' }), { times: [0], metres: 1 });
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
  assert.deepEqual([more.length, one.more.length, one.message], [0, 13, 'the "p19" of "a" goes 19 cm into the "q" of "b", and 19 more like it']);
  assert.deepEqual([one.more.at(-1), sayAll(found.slice(0, 13), [0], 1)[0].more.at(-1)], ['and 7 more', 'the "p0" of "a" goes 0.1 mm into the "q" of "b"'], 'what it leaves out, it counts');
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
