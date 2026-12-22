// Skins, fur, cloths, loose parts and necks in a model: read with every problem at once, and told to a renderer frame by frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { SOFT_LIMITS, modelProblems, readModel, softLimbs } from '../model3d.js';
import { bentBy, buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { distanceTo } from '../src/model3d/skin/field.js';
import { inside, placed, pointIn } from '../src/model3d/matrix.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261222), numRuns: Number(process.env.FC_RUNS ?? 40) };
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why ?? ''} ${a} is not ${b}`);
const said = (model) => modelProblems(model).map((p) => `${p.at}: ${p.message}`);
const paints = { coat: { colour: '#c06020', fur: { long: 2 } }, bib: { colour: '#fff0e0', soft: 0.3 }, dark: '#101010', wool: { colour: '#207090', fuzz: 0.6 } };
const limbs = softLimbs({ arms: { at: [6, 24, 0], long: [5, 5], thick: [4, 3.6], hand: 4 }, legs: { at: [3, 10, 0], long: [5, 4], thick: [5, 4], foot: [3, 2, 0], size: [4, 4, 7] }, paints: { limb: 'coat', hand: 'bib', foot: 'bib' } });
/** A creature in centimetres, forty high: a skin with a bib, a head on a neck with a bare eye, a loose tail, and a scarf. */
const beast = (more = {}) => ({
  unit: 0.01, paints, body: { ...limbs.body, neck: [0, 28, 0] },
  parts: [
    { skin: [
      { ball: [7, 10, 6], at: [0, 18, 0], paint: 'coat' }, { ball: [5, 7, 3], at: [0, 17, 4], paint: 'bib' }, { name: 'head', parts: [{ ball: 7, at: [0, 5, 0], paint: 'coat' }] },
      { name: 'tail', at: [0, 12, -5], turn: [-70, 0, 0], loose: { swings: 2, calm: 0.2, sags: 0 }, parts: [{ bar: [[0, 0, 0], [0, 12, 0]], thick: 4, paint: 'coat' }] },
      ...limbs.parts,
    ], fine: 40 },
    { name: 'head', parts: [{ ball: 1, at: [3, 6, 6.6], paint: 'dark' }] },
    { cloth: [4, 12], held: 'top', fine: 10, at: [0, 20, 9], paint: 'wool' },
  ], ...more });
const filmed = (model, more = {}) => { const models = { beast: model }; return buildScene3d(planScene3d({ seconds: 6, models, cast: [{ name: 'bo', model: 'beast' }], shots: [{ at: 0, on: 'bo' }], ...more }), models); };
const of = (built, kind) => built.objects.find((o) => o.solids[0].kind === kind);
const pointsAt = (built, t) => { const o = of(built, 'skin'); return bentBy(o.solids[0], drawScene3d(built, t).at[o.name]); };
const middleOf = (points, keep) => { const sum = [0, 0, 0]; let n = 0; for (let p = 0; p < points.length / 3; p++) if (keep(p)) { n++; for (let r = 0; r < 3; r++) sum[r] += points[p * 3 + r]; } return sum.map((v) => v / n); };
const mostly = (built, name, least = 0.8) => { const { solids: [s], bones, thing } = of(built, 'skin'), { nodes } = built.things.find((x) => x.name === thing).model; return (p) => nodes[bones[s.carried.of[p * 4]]].name === name && s.carried.share[p * 4] > least; };

test('what is soft says what is wrong with it, where it is written', () => {
  const one = (part, more = {}) => said({ paints: { ...paints, glassy: { colour: '#ffffff', glass: true }, clear: { colour: '#ffffff', show: 0.5 }, dial: { colour: '#ffffff', lit: { a: 1 } }, wood: { colour: '#805030', pattern: { kind: 'wood' } }, page: { picture: 'page' } }, dials: { a: 0 }, parts: [part], ...more }), ball = { ball: 1, paint: 'coat' };
  const cases = [
    [one({ skin: ball }), /^parts\[0\]\.skin: must be a list of parts/],
    [one({ skin: [{ text: 'x', size: 1, paint: 'dark' }] }), /^parts\[0\]\.skin\[0\]: is a text, and a skin is melted from ball, bar, pipe, box, turned and groups/],
    [one({ skin: [{ parts: [{ skin: [ball] }] }] }), /^parts\[0\]\.skin\[0\]\.parts\[0\]: is a skin in a skin/],
    [one({ skin: [{ ...ball, show: 0.5 }] }), /^parts\[0\]\.skin\[0\]\.show: is of the whole skin/],
    [one({ skin: [{ ...ball, hole: { r: 1 } }] }), /^parts\[0\]\.skin\[0\]\.hole: is of the whole skin/],
    [one({ skin: [{ ...ball, moves: [{ by: 'a', show: 0 }] }] }), /^parts\[0\]\.skin\[0\]\.moves\[0\]\.show: is of the whole skin/],
    [one({ skin: [ball], melt: -1 }), /^parts\[0\]\.melt: /], [one({ skin: [{ ...ball, melt: -1 }] }), /^parts\[0\]\.skin\[0\]\.melt: /], [one({ box: [1, 1, 1], paint: 'dark', melt: 1 }), /^parts\[0\]\.melt: is how far a part of a skin melts/],
    [one({ skin: [ball], fine: 24.5 }), /^parts\[0\]\.fine: must be a whole number from 24 to 240/], [one({ skin: [ball], fine: 9 }), /^parts\[0\]\.fine: /], [one({ skin: [ball], comb: [0, 1] }), /^parts\[0\]\.comb: /],
    ...[['glassy', 'glass'], ['wood', 'a pattern'], ['dial', 'a light a dial turns'], ['clear', 'see-through']].map(([paint, why]) => [one({ skin: [{ ball: 1, paint }] }), new RegExp(`^parts\\[0\\]\\.skin\\[0\\]\\.paint: "${paint}" is ${why}, and a skin's paints are colours`)]),
    [one({ skin: [{ ball: 1, paint: 'page' }] }), /^parts\[0\]\.skin\[0\]\.paint: "page" is a picture/],
    [one({ skin: [{ turned: [[-1, 0], [1, 1]], paint: 'dark' }] }), /^parts\[0\]\.skin\[0\]\.turned: goes across its own middle/],
    [one({ box: [1, 1, 1], paint: 'coat' }), /^parts\[0\]\.paint: "coat" has fur, and fur grows on a skin/], [one({ cloth: [1, 1], paint: 'coat' }), /^parts\[0\]\.paint: "coat" has fur/],
    [one({ cloth: [1], paint: 'wool' }), /^parts\[0\]\.cloth: /], [one({ cloth: [1, 0], paint: 'wool' }), /^parts\[0\]\.cloth\[1\]: /], [one({ cloth: [1, 1], held: 'bottom', paint: 'wool' }), /^parts\[0\]\.held: must be one of top, corners, left, right, none/],
    [one({ cloth: [1, 1], limp: 2, paint: 'wool' }), /^parts\[0\]\.limp: /], [one({ cloth: [1, 1], airy: -1, paint: 'wool' }), /^parts\[0\]\.airy: /], [one({ cloth: [1, 1], thick: 0, paint: 'wool' }), /^parts\[0\]\.thick: /], [one({ cloth: [1, 1], fine: 41, paint: 'wool' }), /^parts\[0\]\.fine: must be a whole number from 4 to 40|^parts\[0\]\.fine: /],
    [one({ box: [1, 1, 1], paint: 'dark', loose: 3 }), /^parts\[0\]\.loose: must be true, or \{swings, calm, sags\}/], [one({ box: [1, 1, 1], paint: 'dark', loose: { swings: 0 } }), /^parts\[0\]\.loose\.swings: /], [one({ box: [1, 1, 1], paint: 'dark', loose: { stiff: 1 } }), /^parts\[0\]\.loose\.stiff: is not a field here/],
    [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', fur: {} } } }), /^paints\.dark\.fur\.long: /], [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', fur: { long: 1, lie: 2 } } } }), /^paints\.dark\.fur\.lie: /], [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', soft: 2 } } }), /^paints\.dark\.soft: /],
    [one({ box: [1, 1, 1], paint: 'dark' }, { body: { neck: [0, 1, 0] } }), /^body\.neck: turns a part named 'head', and the model has none/],
  ];
  for (const [found, wanted] of cases) assert.ok(found.some((x) => wanted.test(x)), `${wanted} in\n${found.join('\n') || 'nothing'}`);
  assert.deepEqual(said(beast()), []);
});

test('what is slow to make or to move is counted before any of it is made, repeats and all', () => {
  const many = (part, count) => said({ paints, parts: [{ parts: [part], repeat: { count } }] }), ball = { ball: 1, paint: 'coat' };
  assert.deepEqual(many({ skin: [ball] }, SOFT_LIMITS.skins), []); assert.match(many({ skin: [ball] }, SOFT_LIMITS.skins + 1)[0], /^parts: make 25 skins with their repeats, and 24 is the most/);
  assert.match(said({ paints, parts: [{ skin: [{ ...ball, repeat: { count: SOFT_LIMITS.melted + 1 } }] }] })[0], /make 401 shapes in one skin/);
  assert.match(many({ cloth: [1, 1], fine: 40, paint: 'wool' }, 4)[0], /make 6724 points in its cloths with their repeats, and 6000 is the most/);
  assert.match(many({ ...ball, paint: 'dark', loose: true }, SOFT_LIMITS.loose + 1)[0], /make 201 loose parts/);
});

test('a skin is one object with its bones, its paints and its fur, and a cloth another; both are said again the same', () => {
  const built = filmed(beast()), skin = of(built, 'skin'), cloth = of(built, 'cloth'), s = skin.solids[0];
  assert.equal(skin.solids.length, 1); assert.equal(skin.paint, s.paints[0]); assert.deepEqual(s.paints.map((p) => p.split('/').at(-1)), ['coat', 'bib']); assert.ok(s.paints.every((p) => built.paints[p]));
  assert.equal(skin.bones.length, 19); assert.equal(s.fur.long.length, s.points.length / 3); assert.ok(Math.max(...s.fur.long) <= 2);
  const { solids: [c] } = cloth, at = drawScene3d(built, 1).at;
  assert.deepEqual([c.across, c.down, cloth.paint.endsWith('wool')], [4, 11, true]); assert.equal(at[cloth.name].length, c.across * c.down * 3); assert.equal(at[skin.name].length, 19 * 12);
  assert.ok(Object.isFrozen(s.points) && !JSON.stringify(built.objects).includes('null,null'), 'plain, frozen data');
  assert.equal(of(filmed(beast()), 'skin').solids[0].points, s.points, 'the same skin is not made twice');
  assert.notEqual(of(filmed(beast({ paints: { ...paints, coat: { colour: '#c06020', fur: { long: 1 } } } })), 'skin').solids[0].fur, s.fur, 'another fur is another skin');
});

test('a skin and a cloth have the hole they are given, or that of the group they are in, as any other part has', () => {
  const ball = { ball: 3, at: [0, 3, 0], paint: 'dark' }, hole = { at: [0, 3, 3], r: 0, edge: 'dark', wide: 0.2 }, moves = [{ by: 'opened', hole: 2 }], props = (parts, opened) => filmed({ unit: 0.01, paints, dials: { opened: 0 }, parts }, { cast: undefined, props: [{ name: 'it', model: 'beast', set: { opened } }], shots: [{ at: 0, on: 'it' }] });
  for (const parts of [[{ skin: [ball], fine: 24, hole, moves }], [{ parts: [{ skin: [ball], fine: 24 }, { cloth: [2, 2], fine: 4, at: [0, 6, 0], paint: 'wool' }], hole, moves }]]) {
    const built = props(parts, 1), { holes } = drawScene3d(built, 1);
    assert.deepEqual(built.objects.map((o) => o.solids[0].kind), parts[0].skin ? ['skin'] : ['skin', 'cloth']); assert.deepEqual(drawScene3d(props(parts, 0), 1).holes, {}, 'not open yet');
    for (const o of built.objects) { assert.ok(o.hole.edge.endsWith('/dark')); near(holes[o.name].r, 0.02, 1e-6); near(holes[o.name].at[1], 0.03, 1e-6); near(holes[o.name].wide, 0.002, 1e-6); }
  }
  assert.ok(filmed(beast()).objects.every((o) => o.hole === undefined));
});

test('two of one model share a skin, and each goes its own way', () => {
  const models = { beast: beast() }, built = buildScene3d(planScene3d({ seconds: 2, models, cast: [{ name: 'bo', model: 'beast' }, { name: 'mo', model: 'beast', at: [1, 0, 0] }], shots: [{ at: 0, on: ['bo', 'mo'] }] }), models), [a, b] = built.objects.filter((o) => o.solids[0].kind === 'skin'), at = drawScene3d(built, 1).at;
  assert.equal(a.solids[0].points, b.solids[0].points); near(middleOf(bentBy(b.solids[0], at[b.name]), () => true)[0] - middleOf(bentBy(a.solids[0], at[a.name]), () => true)[0], 1, 0.05);
});

test('a skin stands where its model does, its feet on the floor, and its legs do not melt together', () => {
  const built = filmed(beast()), points = pointsAt(built, 0.5), ys = points.filter((_, i) => i % 3 === 1), k = built.things[0].scale;
  near(Math.min(...ys), 0, 0.02, 'on the floor'); near(Math.max(...ys), 0.4 * k / 0.01, 0.03 * k / 0.01, 'as high');
  const { solids: [s], bones } = of(built, 'skin'), nodes = built.things[0].model.nodes, side = (p, name) => s.carried.of.slice(p * 4, p * 4 + 4).some((b, i) => s.carried.share[p * 4 + i] > 0.05 && nodes[bones[b]].name === name);
  for (let p = 0; p < s.points.length / 3; p++) assert.ok(!(side(p, 'foot left') && side(p, 'foot right')), 'a point on both feet');
});

test('a head on a neck turns, and the body under it does not', () => {
  const built = filmed(beast(), { acts: [{ who: 'bo', at: 1, look: [3, 0.4, 1] }] }), head = mostly(built, 'head'), sole = mostly(built, 'foot left', 0.5), a = pointsAt(built, 0.5), b = pointsAt(built, 3), eye = built.objects.find((o) => o.paint.endsWith('dark'));
  assert.ok(Math.abs(poseAt(built.plan, 3).cast.bo.head.yaw) > 20);
  const m = middleOf(b, head), was = middleOf(a, head), foot = middleOf(b, sole).map((v, i) => v - middleOf(a, sole)[i]);
  assert.ok(Math.hypot(...foot) < 0.01, 'the feet stay'); assert.ok(Math.hypot(...m.map((v, i) => v - was[i])) < 0.1, 'and the head stays on its neck');
  const looks = (t) => { const e = pointIn(drawScene3d(built, t).at[eye.name], eye.solids[0].m.slice(9)), h = middleOf(pointsAt(built, t), head); return e.map((v, i) => v - h[i]); };
  assert.ok(looks(3)[0] > looks(0.5)[0] + 0.03, 'an eye beside the skin goes with it'); near(Math.hypot(...looks(3)), Math.hypot(...looks(0.5)), 5e-3, 'and stays as far out');
});

test('a tail comes late and settles, and a scarf swings and stays out of the body', () => {
  const built = filmed(beast(), { acts: [{ who: 'bo', at: 1, turn: 80, seconds: 0.4 }] }), tail = mostly(built, 'tail'), way = (t) => { const p = pointsAt(built, t), a = middleOf(p, tail), b = middleOf(p, mostly(built, null)); return Math.atan2(a[0] - b[0], a[2] - b[2]) * 180 / Math.PI; };
  const turned = (t) => ((way(t) - way(0.9)) % 360 + 540) % 360 - 180;
  assert.ok(turned(1.25) < poseAt(built.plan, 1.25).cast.bo.turn - 8, `late: ${turned(1.25)}`); near(turned(5.5), 80, 4, 'there in the end');
  const { name, solids: [c] } = of(built, 'cloth'), model = built.things[0].model, k = built.things[0].scale;
  let swing = 0;
  for (let t = 0; t < 5; t += 0.1) {
    const f = drawScene3d(built, t), points = f.at[name], root = inside(placed(poseAt(built.plan, t).cast.bo.at, [0, poseAt(built.plan, t).cast.bo.turn, 0], k), placed([0, 18, 0])), belly = distanceTo({ size: [2, 2, 2], round: 1 }, inside(root, placed([0, 0, 0], [0, 0, 0], [6.4, 9.2, 5.4])));
    for (let p = c.across; p < points.length / 3; p++) assert.ok(belly(...points.slice(p * 3, p * 3 + 3)) > 0, `inside the body at ${t}`);
    const foot = (points.length / 3 - 1) * 3; swing = Math.max(swing, Math.hypot(points[foot] - points[0], points[foot + 2] - points[2]));
  }
  assert.ok(swing > 0.02 && model.paints.wool.fuzz === 0.6);
});

test('the wind blows what hangs, comes and goes, and says what is wrong with it', () => {
  const foot = (wind) => { const built = filmed(beast(), { look: { wind } }), { name } = of(built, 'cloth'); return [1, 2, 3].map((t) => { const p = drawScene3d(built, t).at[name]; return p[p.length - 3] - p[0]; }); }, still = foot([0, 0, 0]), blown = foot([3, 0, 0]), steady = foot({ way: [3, 0, 0], gusts: 0 });
  assert.ok(Math.max(...blown) > Math.max(...still) + 0.02, `${blown} and ${still}`); assert.notDeepEqual(steady, blown, 'gusts');
  const wrong = (wind) => { try { filmed(beast(), { look: { wind } }); return ''; } catch (e) { return e.message; } };
  assert.match(wrong([1, 2]), /look\.wind /); assert.match(wrong({ way: [1, 0, 0], gusts: 2 }), /look\.wind\.gusts /); assert.match(wrong({ speed: 3 }), /speed is not a field here/);
});

test('property: a frame is the same whenever it is asked for, whichever came before it', () => {
  const more = { look: { wind: [1, 0, 0] }, acts: [{ who: 'bo', at: 0.5, to: [1, 0, 0], by: 'walk' }, { who: 'bo', at: 3.5, gesture: 'wave' }] }, first = filmed(beast(), more), again = filmed(beast(), more), t = fc.integer({ min: 0, max: 144 }).map((n) => n / 24);
  fc.assert(fc.property(t, t, (a, b) => { drawScene3d(again, b); assert.deepEqual(drawScene3d(again, a), drawScene3d(first, a)); }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});

test('a cloth is held where it is said to be, and each way holds other points', () => {
  const heldAt = (held) => { const built = filmed({ paints, parts: [{ cloth: [1, 1], held, fine: 4, at: [0, 2, 0], paint: 'wool' }] }, { cast: undefined, props: [{ name: 'flag', model: 'beast' }], shots: [{ at: 0, on: 'flag' }] }), { name } = of(built, 'cloth'), p = drawScene3d(built, 5).at[name]; return Array.from({ length: 25 }, (_, i) => i).filter((i) => Math.hypot(p[i * 3] - ((i % 5) / 4 - 0.5), p[i * 3 + 1] - (2.5 - Math.floor(i / 5) / 4), p[i * 3 + 2]) < 1e-4); };
  assert.deepEqual(heldAt('corners'), [0, 4]); assert.deepEqual(heldAt('left').filter((i) => i % 5 === 0), [0, 5, 10, 15, 20]); assert.deepEqual(heldAt('right').filter((i) => i % 5 === 4), [4, 9, 14, 19, 24]); assert.deepEqual(heldAt('top').slice(0, 5), [0, 1, 2, 3, 4]); assert.deepEqual(heldAt('none'), [], 'it has fallen');
});

test('a skin has no size of its own to make up: a flat one is left out, and a prop with one is measured by its shapes', () => {
  const { size, solids } = readModel({ paints, parts: [{ skin: [{ box: [4, 2, 6], at: [0, 1, 0], round: 0.5, paint: 'dark' }] }] });
  [4, 2, 6].forEach((v, i) => near(size[i], v, 1e-6)); assert.equal(solids[0].kind, 'skin');
  assert.deepEqual(readModel({ paints, parts: [{ skin: [] }, { box: [1, 1, 1], paint: 'dark' }] }).solids.map((s) => s.kind), ['block']);
  assert.ok(pointIn(placed([0, 0, 0]), [0, 0, 0]).every((v) => v === 0));
});
