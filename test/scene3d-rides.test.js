// What a thing takes along when it stands on another, and what it keeps as it gets off: the camera on it, its feet, its lean, its hole and what hangs loose on it. And what it is let down on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bentBy } from '../src/model3d/skin/skin.js';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { MODELS } from './support/roomScenes.js';

const paints = { p: { colour: '#888888' }, mist: { colour: '#88aacc', show: 0.3 } }, one = (...parts) => ({ paints, parts }), box = (size, at, more = {}) => ({ box: size, at, paint: 'p', ...more }), turned = (line) => one({ turned: line, paint: 'p' });
const models = {
  table: one(box([1.4, 0.04, 0.8], [0, 0.72, 0], { name: 'top' }), box([0.1, 0.7, 0.1], [0, 0.35, 0], { name: 'leg' })), book: one(box([0.2, 0.03, 0.28], [0, 0.015, 0])), bottle: one(box([0.08, 0.3, 0.08], [0, 0.15, 0])), chair: one(box([0.45, 0.04, 0.45], [0, 0.45, 0], { name: 'seat' }), box([0.45, 0.5, 0.04], [0, 0.71, -0.205], { name: 'back' })),
  glass: turned([[0, 0], [0.035, 0], [0.035, 0.12], [0.0335, 0.12], [0.0335, 0.005], [0, 0.005]]), pot: turned([[0, 0], [0.12, 0], [0.12, 0.15], [0.117, 0.15], [0.117, 0.004], [0, 0.004]]), lid: turned([[0, 0], [0.12, 0], [0.12, 0.01], [0, 0.01]]), cover: turned([[0, 0.196], [0.096, 0.196], [0.096, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]),
  lamp: one(box([0.2, 0.3, 0.2], [0, 0.15, 0]), { box: [0.15, 0.3, 0.15], at: [0, 0.45, 0], paint: 'mist' }), dot: one({ ball: 0.004, at: [0, 0.004, 0], paint: 'p' }), robot: MODELS.robot,
  portal: one({ hole: { r: 0.05, at: [0, 0.2, 0] }, parts: [box([0.4, 0.4, 0.1], [0, 0.2, 0])] }), flag: one(box([0.02, 0.4, 0.02], [0, 0.2, 0]), { at: [0.02, 0.38, 0], loose: true, parts: [box([0.3, 0.02, 0.02], [0.15, 0, 0])] }),
};
const prop = (name, at, more = {}) => ({ name, model: name, ...(at ? { at } : {}), ...more });
const plan = ({ props, acts = [], cast = [], ...more }) => planScene3d({ seconds: 6, models: Object.fromEntries([...props, ...cast].map((p) => [p.model, models[p.model]])), props, cast, acts, shots: [{ at: 0, on: props[0].name }], ...more });
const built = (p) => buildScene3d(p, models), near = (a, b, by, why) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${why}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`));
const goes = { who: 'table', at: 1, to: [2, 0, 1], seconds: 1 };

const THIN = { 'a book on a thin glass': ['glass', 'book', 0.12], 'a lid as wide as its pot': ['pot', 'lid', 0.15], 'a cover over what stands on the table': ['table', 'cover', 0.74], 'a book on a lamp, and not on its light': ['lamp', 'book', 0.3] };
for (const [name, [under, over, high]] of Object.entries(THIN)) test(`let down on: ${name}`, () => {
  const p = plan({ props: [prop(under), prop(over, { on: under })] }); near(poseAt(p, 0).props[over].at, [0, high, 0], 2e-4, name);
  assert.deepEqual(checkScene3d(built(p), { metres: 1, times: [0] }).findings.filter((f) => f.thing === over).map((f) => f.message), []);
});

/** How far a small ball on a skin is from it as it is drawn: from its middle to the nearest of the skin's points, which are close together there. */
function offSkin(p, own, dot) {
  const scene = buildScene3d(p, own), { at } = drawScene3d(scene, 0), skin = scene.objects.find((o) => o.thing === 'face' && o.bones), points = bentBy(skin.solids[0], at[skin.name]), [x, y, z] = dot;
  let least = Infinity;
  for (let i = 0; i < points.length; i += 3) least = Math.min(least, Math.hypot(points[i] - x, points[i + 1] - y, points[i + 2] - z));
  return least;
}
const face = (melt) => one({ skin: [{ name: 'skull', ball: [0.1, 0.13, 0.11], at: [0, 1.5, 0], paint: 'p' }, { name: 'nose', ball: [0.015, 0.02, 0.02], at: [0, 1.49, 0.115], paint: 'p' }, { name: 'shoulder', ball: [0.2, 0.06, 0.09], at: [0, 1.25, 0], paint: 'p' }, { name: 'neck', bar: [[0, 1.2, 0], [0, 1.42, 0]], thick: 0.1, paint: 'p' }], fine: 160, ...(melt ? { melt } : {}) });
test('on a part of a skin it touches the skin that is drawn, and not the shape that part is melted from: on top, and on a side', () => {
  for (const melt of [undefined, 0.02, 0.04]) for (const at of [{ part: 'nose' }, { part: 'shoulder', off: [0.13, 0] }, { part: 'skull' }, { part: 'nose', side: 'front' }, { part: 'skull', side: 'front', off: [0, -0.03] }]) {
    const own = { face: face(melt), dot: models.dot }, p = planScene3d({ seconds: 2, models: own, props: [prop('face'), prop('dot', { on: 'face', ...at })], shots: [{ at: 0, on: 'face' }] }), { at: foot } = poseAt(p, 0).props.dot;
    // it tips about its middle, which is as high over its foot as it is big
    const far = offSkin(p, own, [foot[0], foot[1] + 0.004, foot[2]]); assert.ok(far > 0.0037 && far < 0.0052, `${JSON.stringify(at)}, melting ${melt}: its middle is ${far} from the skin, and it is 0.004 big`);
  }
});
test('what is next to nothing thick stands on a melted skin as it is drawn, and the skin on its edge', () => {
  const hill = one({ skin: [{ ball: 0.1, at: [-0.09, 0.1, 0], paint: 'p' }, { ball: 0.1, at: [0.09, 0.1, 0], paint: 'p' }], melt: 0.06, fine: 160 });
  const own = { hill, word: one({ text: 'HI', size: 0.05, at: [0, 0.025, 0], paint: 'p' }), sheet: one({ sheet: [0.06, 0.05], at: [0, 0.025, 0], paint: 'p' }), stick: one(box([2e-4, 0.5, 2e-4], [0, 0.25, 0])), card: one(box([0.06, 0.05, 4e-4], [0, 0.025, 0])) };
  const put = (under, over, turn) => { const p = planScene3d({ seconds: 2, models: own, props: [prop(under), prop(over, { on: under }, { turn })], shots: [{ at: 0, on: under }] }); return { p, high: poseAt(p, 0).props[over].at[1] }; };
  // across the waist between the two hills: as high as the skin is anywhere along it
  const waist = (() => { const b = buildScene3d(put('hill', 'card', 90).p, own), skin = b.objects.find((o) => o.thing === 'hill'), points = bentBy(skin.solids[0], drawScene3d(b, 0).at[skin.name]); let most = 0; for (let i = 0; i < points.length; i += 3) if (Math.abs(points[i]) < 2e-3) most = Math.max(most, points[i + 1]); return most; })();
  for (const kind of ['word', 'sheet', 'stick', 'card']) near([put('hill', kind, 90).high], [waist], 5e-4, `${kind} on the hill`);
  // the skin is as deep under its waist as it is high over it, for its middle is 0.1 up
  for (const [kind, top] of [['word', 0.05], ['sheet', 0.05], ['stick', 0.5], ['card', 0.05]]) near([put(kind, 'hill', 90).high], [top + waist - 0.2], 5e-4, `the hill on ${kind}`);
});
test('a part of a skin that the rest of it covers has no top there, and it says so', () => {
  assert.throws(() => planScene3d({ seconds: 2, models: { face: face(0.02), dot: models.dot }, props: [prop('face'), prop('dot', { on: 'face', part: 'shoulder' })], shots: [{ at: 0, on: 'face' }] }), /props\[1\]\.at has nothing of "shoulder" under it there that the rest of its skin does not cover: say how far `off` its middle/);
});

test('a camera on what stands on a table that goes is on it: as it follows, and when it cuts to it later', () => {
  const props = [prop('table'), prop('book', { on: 'table', off: [0.4, 0] })];
  near(poseAt(plan({ props, acts: [goes], shots: [{ at: 0, on: 'book', follow: true }] }), 4).camera.target, [2.4, 0.755, 1], 0.02, 'followed');
  near(poseAt(plan({ props, acts: [goes], shots: [{ at: 0, on: 'table' }, { at: 3, on: 'book', do: 'cut' }] }), 4).camera.target, [2.4, 0.755, 1], 0.02, 'cut to');
});
test('a table is one thing to stand on, whichever part it is on: from its seat to its back a thing goes on being carried', () => {
  const p = plan({ props: [prop('chair'), prop('book', { on: 'chair', part: 'seat' })], acts: [{ who: 'book', at: 1, to: { on: 'chair', part: 'back' }, seconds: 1 }] }); assert.equal(p.moves.book.rides.length, 1);
});
test('a hole goes with what it is in, and what hangs loose swings as that is turned', () => {
  const holed = built(plan({ props: [prop('table'), prop('portal', { on: 'table' })], acts: [goes] })), hole = (t) => Object.values(drawScene3d(holed, t).holes)[0].at; near(hole(4).map((v, i) => v - hole(0)[i]), [2, 0, 1], 2e-3, 'the hole');
  const turn = (who) => ({ who, at: 1, turn: 150, seconds: 0.6 }), ridden = built(plan({ props: [prop('table'), prop('flag', { on: 'table' })], acts: [turn('table')] })), alone = built(plan({ props: [prop('flag')], acts: [turn('flag')] })), names = ridden.objects.filter((o) => o.thing === 'flag').map((o) => o.name);
  for (const t of [0, 1.2, 1.4, 1.7, 2.2, 4]) for (const n of names) near(drawScene3d(ridden, t).at[n].map((v, i) => (i === 10 ? v - 0.74 : v)), drawScene3d(alone, t).at[n], 4e-3, `${n} at ${t}, as when it turns by itself`);
});

/** The furthest anything of a thing goes, and turns, in a 480th of a second about t. */
function jumpAt(scene, thing, t, part = '') {
  const names = scene.objects.filter((o) => o.thing === thing && o.name.includes(part)).map((o) => o.name), [a, b] = [t - 1 / 480, t].map((x) => drawScene3d(scene, x).at);
  return Math.max(...names.map((n) => Math.max(...a[n].map((v, i) => Math.abs(v - b[n][i])))));
}
test('cut short as it goes over a thing that has turned, it keeps its lean: gliding, leaping, and one of the cast on foot', () => {
  for (const turn of [0, 45, 90, 180]) for (const by of ['glide', 'leap']) for (const cut of [3.15, 3.2, 3.5, 3.8]) for (const to of [[0, 0, 2], { beside: 'table', side: 'front' }]) {
    const p = plan({ props: [prop('table'), prop('bottle', { on: 'table', off: [-0.4, 0] })], acts: [{ who: 'table', at: 0.5, turn, seconds: 1 }, { who: 'bottle', at: 3, to: { on: 'table', off: [0.5, 0] }, by, seconds: 1 }, { who: 'bottle', at: cut, to, seconds: 1 }] });
    const [was, now] = [cut - 1e-4, cut].map((t) => poseAt(p, t).props.bottle.lean); near(now, was, 0.3, `its lean as a pose tells it, ${by}, turned by ${turn}`);
    assert.ok(jumpAt(built(p), 'bottle', cut) < 0.02, `${by}, turned by ${turn}, cut at ${cut}: ${jumpAt(built(p), 'bottle', cut)}`);
  }
  const cast = [{ name: 'robot', model: 'robot', at: { on: 'table' } }], size = [6, 0.37, 6];
  for (const turn of [0, 90, 180]) for (const cut of [2.3, 2.7, 3.1]) {
    const p = plan({ cast, props: [prop('table', [0, 0, 0], { size })], acts: [{ who: 'table', at: 0.5, turn, seconds: 1 }, { who: 'robot', at: 2, to: { on: 'table', off: [2, 0] }, by: 'walk' }, { who: 'robot', at: cut, to: [0, 0, 5], by: 'walk' }] }), scene = built(p), [was, now] = [cut - 1e-4, cut].map((t) => ['left', 'right'].flatMap((side) => Object.values(poseAt(p, t).cast.robot.arms[side])));
    near(now, was, 0.2, `its arms, turned by ${turn}, cut at ${cut}`);
    assert.ok(jumpAt(scene, 'robot', cut, 'trunk') < 0.006, `on foot, turned by ${turn}, cut at ${cut}: ${jumpAt(scene, 'robot', cut, 'trunk')}`);
  }
});
test('a foot that is down as its body gets off what has turned stays where it is', () => {
  const p = plan({ cast: [{ name: 'robot', model: 'robot', at: { on: 'table' } }], props: [prop('table', [0, 0, 0], { size: [6, 0.37, 6] })], acts: [{ who: 'table', at: 0.5, turn: 120, seconds: 1 }, { who: 'robot', at: 2, to: [0, 0, 5], by: 'walk' }] }), feet = (t) => poseAt(p, t).cast.robot.feet;
  for (const side of ['left', 'right']) near(feet(2.001)[side].at, feet(1.999)[side].at, 5e-3, `${side} foot`);
});
