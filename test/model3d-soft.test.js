// Skins, fur, cloths, loose parts and necks in a model: read with every problem at once, and told to a renderer frame by frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { SOFT_LIMITS, modelProblems, readModel, softLimbs } from '../model3d.js';
import { bentBy, buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { distanceTo, ownBlock } from '../src/model3d/skin/field.js';
import { standing } from '../src/model3d/skin/skin.js';
import { NOWHERE, inside, placed, pointIn } from '../src/model3d/matrix.js';
import { carried, isStretched, spreadIn, stretchOf, wayTo } from '../src/scene3d/carried.js';
import { heldOf } from '../src/scene3d/softly.js';
import { clothOf } from '../src/soft/cloth.js';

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
  const one = (part, more = {}) => said({ paints: { ...paints, glassy: { colour: '#ffffff', glass: true }, clear: { colour: '#ffffff', show: 0.5 }, dial: { colour: '#ffffff', lit: { a: 1 } }, wood: { colour: '#805030', pattern: { kind: 'wood' } }, page: { picture: 'page' } }, dials: { a: 0 }, parts: [part], ...more }), ball = { ball: 1, paint: 'coat' }, bar = { bar: [[0, 0, 0], [0, 1, 0]], thick: 0.1, paint: 'dark' };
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
    [one({ ...bar, loose: 3 }), /^parts\[0\]\.loose: must be true, or \{swings, calm, sags\}/], [one({ ...bar, loose: { swings: 0 } }), /^parts\[0\]\.loose\.swings: /], [one({ ...bar, loose: { stiff: 1 } }), /^parts\[0\]\.loose\.stiff: is not a field here/],
    ...[['ball', 1], ['box', [1, 1, 1]], ['ring', 1], ['sheet', [1, 1]], ['cloth', [1, 1]]].map(([kind, size]) => [one({ [kind]: size, paint: 'dark', loose: true }), new RegExp(`^parts\\[0\\]\\.loose: is on a ${kind}, and a ${kind} is all round its own .at., so it has nothing to swing by: put it in a group`)]),
    [one({ skin: [{ parts: [ball], melt: 1 }] }), /^parts\[0\]\.skin\[0\]\.melt: is of one shape, and this is a group/],
    [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', fur: {} } } }), /^paints\.dark\.fur\.long: /], [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', fur: { long: 1, lie: 2 } } } }), /^paints\.dark\.fur\.lie: /], [one({ box: [1, 1, 1], paint: 'dark' }, { paints: { dark: { colour: '#000000', soft: 2 } } }), /^paints\.dark\.soft: /],
    [one({ box: [1, 1, 1], paint: 'dark' }, { body: { neck: [0, 1, 0] } }), /^body\.neck: turns a part named 'head', and the model has none/],
  ];
  for (const [found, wanted] of cases) assert.ok(found.some((x) => wanted.test(x)), `${wanted} in\n${found.join('\n') || 'nothing'}`);
  assert.deepEqual(said(beast()), []);
});

test('what is slow to make or to move is counted before any of it is made, repeats and all', () => {
  const many = (part, count) => said({ paints, parts: [{ parts: [part], repeat: { count } }] }), ball = { ball: 1, paint: 'coat' };
  assert.deepEqual(many({ skin: [ball] }, SOFT_LIMITS.skins), []); assert.match(many({ skin: [ball] }, SOFT_LIMITS.skins + 1)[0], /^parts: make 13 skins with their repeats, and 12 is the most/);
  assert.match(said({ paints, parts: [{ skin: [{ ...ball, repeat: { count: SOFT_LIMITS.melted + 1 } }] }] })[0], /make 201 shapes in its skins/); assert.match(many({ skin: [{ ...ball, repeat: { count: 51 } }] }, 4)[0], /make 204 shapes in its skins with their repeats, and 200 is the most/);
  const vase = { turned: Array.from({ length: 201 }, (_, i) => [1, i / 200]), paint: 'coat' }; assert.match(many({ skin: [vase] }, 10)[0], /make 2010 points in the outlines its skins turn with their repeats, and 2000 is the most/); assert.deepEqual(many({ ...vase, paint: 'dark' }, 10), [], 'outside a skin it costs nothing');
  assert.match(many({ cloth: [1, 1], fine: 40, paint: 'wool' }, 3)[0], /make 5043 points in its cloths with their repeats, and 4000 is the most/);
  assert.match(many({ parts: [{ ...ball, paint: 'dark', at: [0, 1, 0] }], loose: true }, SOFT_LIMITS.loose + 1)[0], /make 201 loose parts/);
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
    const f = drawScene3d(built, t), points = f.at[name], root = inside(placed(poseAt(built.plan, t).cast.bo.at, [0, poseAt(built.plan, t).cast.bo.turn, 0], k), placed([0, 18, 0])), belly = distanceTo(ownBlock({ size: [2, 2, 2], round: 1 }), inside(root, placed([0, 0, 0], [0, 0, 0], [6.4, 9.2, 5.4]))).far;
    for (let p = c.across; p < points.length / 3; p++) assert.ok(belly(...points.slice(p * 3, p * 3 + 3)) > 0, `inside the body at ${t}`);
    const foot = (points.length / 3 - 1) * 3; swing = Math.max(swing, Math.hypot(points[foot] - points[0], points[foot + 2] - points[2]));
  }
  assert.ok(swing > 0.02 && model.paints.wool.fuzz === 0.6);
});

test('the wind blows what hangs, comes and goes, and says what is wrong with it', () => {
  const foot = (wind) => { const built = filmed(beast(), { look: { wind } }), { name } = of(built, 'cloth'); return [1, 2, 3].map((t) => { const p = drawScene3d(built, t).at[name]; return p[p.length - 3] - p[0]; }); }, still = foot([0, 0, 0]), blown = foot([5, 0, 0]), steady = foot({ way: [5, 0, 0], gusts: 0 });
  assert.ok(Math.max(...blown) > Math.max(...still) + 0.02, `${blown} and ${still}`); assert.notDeepEqual(steady, blown, 'gusts');
  const wrong = (wind) => { try { filmed(beast(), { look: { wind } }); return ''; } catch (e) { return e.message; } };
  assert.match(wrong([1, 2]), /look\.wind /); assert.match(wrong({ way: [1, 0, 0], gusts: 2 }), /look\.wind\.gusts /); assert.match(wrong({ speed: 3 }), /speed is not a field here/);
});

test('property: a frame is the same whenever it is asked for, whichever came before it', () => {
  const more = { look: { wind: [1, 0, 0] }, acts: [{ who: 'bo', at: 0.5, to: [1, 0, 0], by: 'walk' }, { who: 'bo', at: 3.5, gesture: 'wave' }] }, first = filmed(beast(), more), again = filmed(beast(), more), t = fc.integer({ min: 0, max: 144 }).map((n) => n / 24);
  fc.assert(fc.property(t, t, (a, b) => { drawScene3d(again, b); assert.deepEqual(drawScene3d(again, a), drawScene3d(first, a)); }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});

test('a cloth is held where it is said to be, and each way holds other points', () => {
  const heldAt = (held) => { const built = filmed({ paints, parts: [{ cloth: [1, 1], held, fine: 4, at: [0, 2, 0], paint: 'wool' }] }, { cast: undefined, props: [{ name: 'flag', model: 'beast' }], shots: [{ at: 0, on: 'flag' }], look: { wind: [0, 0, 6] } }), { name } = of(built, 'cloth'), p = drawScene3d(built, 5).at[name]; return Array.from({ length: 25 }, (_, i) => i).filter((i) => Math.hypot(p[i * 3] - ((i % 5) / 4 - 0.5), p[i * 3 + 1] - (2.5 - Math.floor(i / 5) / 4), p[i * 3 + 2]) < 1e-4); };
  assert.deepEqual(heldAt('corners'), [0, 4]); assert.deepEqual(heldAt('left').filter((i) => i % 5 === 0), [0, 5, 10, 15, 20]); assert.deepEqual(heldAt('right').filter((i) => i % 5 === 4), [4, 9, 14, 19, 24]); assert.deepEqual(heldAt('top').slice(0, 5), [0, 1, 2, 3, 4]); assert.deepEqual(heldAt('none'), [], 'it has fallen');
});

test('a skin has no size of its own to make up: a flat one is left out, and a prop with one is measured by its shapes', () => {
  const { size, solids } = readModel({ paints, parts: [{ skin: [{ box: [4, 2, 6], at: [0, 1, 0], round: 0.5, paint: 'dark' }] }] });
  [4, 2, 6].forEach((v, i) => near(size[i], v, 1e-6)); assert.equal(solids[0].kind, 'skin');
  assert.deepEqual(readModel({ paints, parts: [{ skin: [] }, { box: [1, 1, 1], paint: 'dark' }] }).solids.map((s) => s.kind), ['block']);
  assert.ok(pointIn(placed([0, 0, 0]), [0, 0, 0]).every((v) => v === 0));
});

const onStage = (parts, { prop = {}, dials = {}, ...more } = {}) => { const models = { it: { paints, dials, parts } }; return buildScene3d(planScene3d({ seconds: 4, models, props: [{ name: 'it', model: 'it', ...prop }], shots: [{ at: 0, on: 'it' }], ...more }), models); };
const reach = (points, axis) => { const own = Array.from(points).filter((_, i) => i % 3 === axis); return [Math.min(...own), Math.max(...own)]; };
const clothAt = (built, t) => drawScene3d(built, t).at[of(built, 'cloth').name];
const post = { box: [0.1, 0.1, 0.1], at: [0, 0.05, 0], paint: 'dark' };

test('a part that grows from nothing is in the skin from the start, and a skin of nothing is left out', () => {
  const body = { ball: 1, at: [0, 1, 0], paint: 'dark' }, horn = { bar: [[0, 0, 0], [0, 1, 0]], thick: 0.4, at: [0, 1.9, 0], grow: 0, moves: [{ by: 'up', grow: 1 }], paint: 'bib' }, tall = (up) => reach(pointsAt(onStage([{ skin: [body, horn], fine: 40 }], { dials: { up: 0 }, prop: { set: { up } } }), 1), 1)[1];
  near(tall(1), 3.1, 0.03, 'grown'); near(tall(0), 2, 0.04, 'not yet, but for the dent at its foot'); near(tall(0.5), 2.5, 0.05, 'half');
  for (const more of [{ grow: 0, moves: [{ by: 'up', grow: 1 }] }, {}]) { const pops = onStage([post, { skin: [more.moves ? body : { ...body, grow: 0, moves: [{ by: 'up', grow: 1 }] }], fine: 24, ...more }], { dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.5 }] }); near(reach(pointsAt(pops, 0.5), 1).reduce((a, b) => b - a), 0, 1e-6); near(reach(pointsAt(pops, 3), 1).reduce((a, b) => b - a), 2, 0.02, 'a whole ball of it'); }
  const none = onStage([post, { skin: [{ ...body, grow: 0 }] }]); assert.deepEqual(none.objects.map((o) => o.solids[0].kind), ['block']); assert.equal(Object.keys(drawScene3d(none, 1).at).length, 1);
});

test('a dial that may make a part larger covers nothing beside it while it rests, and moves that add up are added up', () => {
  const nose = (more, set = {}) => { const built = onStage([{ skin: [{ ball: 1, at: [0, 1, 0], paint: 'dark', ...more }, { ball: 0.22, at: [0, 1, 1.05], paint: 'bib' }], fine: 50 }], { dials: { puff: 0, more: 0 }, prop: { set } }), s = of(built, 'skin').solids[0], own = s.paints.findIndex((p) => p.endsWith('/bib')); return { points: s.painted.of.filter((p, i) => i % 3 === 0 && p === own).length, front: reach(pointsAt(built, 1), 2)[1] }; };
  const still = nose({}); assert.ok(still.points > 50); near(still.front, 1.27, 0.01);
  for (const grow of [1.05, 1.5, 3.9]) assert.deepEqual(nose({ moves: [{ by: 'puff', grow }] }), still);
  assert.equal(nose({ grow: 0.2, moves: [{ by: 'puff', grow: 1 }] }).points, still.points, 'what rests at next to nothing is made as big as it will be');
  const twice = { grow: 0, moves: [{ by: 'puff', grow: 0.6 }, { by: 'more', grow: 0.4 }] }; assert.equal(nose(twice).points, still.points, 'both dials together make it whole'); near(nose(twice, { puff: 1, more: 1 }).front, 1.27, 0.01);
});

test('a cloth is as big as what it is on: when that is stretched, when it comes in from nothing, and when a dial makes it grow', () => {
  const banner = [{ cloth: [1, 1], at: [0, 0.5, 0], fine: 10, paint: 'wool' }, { box: [1, 0.02, 0.02], at: [0, 1, 0], paint: 'dark' }], size = (built, t) => [0, 1].map((a) => reach(clothAt(built, t), a).reduce((lo, hi) => hi - lo));
  for (const [w, h] of [[1, 1], [4, 1], [1, 4]]) { const [wide, tall] = size(onStage(banner, { prop: { size: [w, h, 0.02], at: [0, 1, 0] } }), 3); near(wide, w, w * 0.02); near(tall, h, h * 0.03); }
  const pops = onStage([{ box: [1.2, 0.1, 1.2], at: [0, 1, 0], paint: 'dark' }, { cloth: [1.6, 1.6], held: 'none', at: [0, 1.05, 0], turn: [-90, 0, 0], fine: 12, paint: 'wool' }], { acts: [{ who: 'it', at: 1, show: true }] });
  assert.equal(drawScene3d(pops, 0.5).at[of(pops, 'cloth').name], undefined);
  for (let t = 1.1; t < 3.9; t += 0.1) { const { scale } = poseAt(pops.plan, t).props.it, [low, high] = reach(clothAt(pops, t), 1); assert.ok(high < 1.1 * scale + 0.02 && low > 0.5 * scale - 0.02, `flung as it comes in: ${low} to ${high} at ${t}`); near(size(pops, t)[0], 1.55 * scale, 0.1); }
  const grows = onStage([post, { grow: 0, at: [0, 2, 0], moves: [{ by: 'big', grow: 1 }], parts: [{ cloth: [1, 1], at: [0, -0.5, 0], fine: 10, paint: 'wool' }] }], { dials: { big: 0 }, acts: [{ who: 'it', at: 1, set: { big: 1 }, seconds: 0.5 }] });
  assert.deepEqual(size(grows, 0.5), [0, 0]); size(grows, 3).forEach((v) => near(v, 1, 0.02));
});

test('a cloth laid flush on a table lies there, one written inside it is put on top, and it goes with what moves under it', () => {
  const table = { box: [1.2, 0.1, 1.2], at: [0, 1, 0], paint: 'dark' }, cloth = (y, fine = 12) => ({ cloth: [1.6, 1.6], held: 'none', at: [0, y, 0], turn: [-90, 0, 0], fine, paint: 'wool' });
  for (const [y, fine] of [[1.07], [1.05], [1.02], [1.02, 32]]) { const built = onStage([table, cloth(y, fine)]); for (const t of [0, 0.1, 0.3, 1, 3]) {
    const x = clothAt(built, t), well = x.filter((_, i) => i % 3 === 1 && Math.hypot(x[i - 1], x[i + 1]) < 0.5);
    assert.ok(well.length > 20); near(Math.min(...well), 1.066, 3e-3, `written at ${y}, at ${t}`); near(Math.max(...well), 1.066, 3e-3, `written at ${y}, at ${t}`); assert.ok(reach(x, 1)[1] < 1.066 + 0.02, `it bends over the edge just above it, ${reach(x, 1)[1]}`);
  } }
  const slides = onStage([{ ...table, moves: [{ by: 'gone', at: [1, 1, 0] }] }, cloth(1.06)], { dials: { gone: 0 }, acts: [{ who: 'it', at: 1, set: { gone: 1 }, seconds: 2 }] }), middle = (t) => clothAt(slides, t).filter((_, i) => i % 3 === 0).reduce((n, v, _, all) => n + v / all.length, 0);
  near(middle(0.9), 0, 0.02); near(middle(3.9), 1, 0.1, 'it went along');
  const small = onStage([{ ...table, moves: [{ by: 'gone', at: [1, 1, 0] }] }, { ...cloth(1.06), cloth: [0.4, 0.4] }], { dials: { gone: 0 }, acts: [{ who: 'it', at: 1, set: { gone: 1 }, seconds: 2 }] }), [low, high] = reach(clothAt(small, 3.9), 0); near((low + high) / 2, 1, 0.1, 'so did one that only lies on it');
});

/** How far out of what it lies on the deepest place of a cloth is at t, between its points too: below 0 is through it. */
const clearOf = (built, t, looks = 6) => {
  const at = drawScene3d(built, t).at, { across, down } = of(built, 'cloth').solids[0], x = clothAt(built, t), fars = built.objects.filter((o) => o.solids[0].kind !== 'cloth').flatMap((o) => o.solids.map((s) => standing(s, inside(at[o.name], s.m)).far)); let least = Infinity;
  for (let j = 0; j + 1 < down; j++) for (let i = 0; i + 1 < across; i++) for (let a = 0; a <= looks; a++) for (let b = 0; b <= looks; b++) {
    const u = a / looks, v = b / looks, p = [0, 1, 2].map((r) => [[j, i, (1 - u) * (1 - v)], [j, i + 1, u * (1 - v)], [j + 1, i, (1 - u) * v], [j + 1, i + 1, u * v]].reduce((n, [q, k, w]) => n + w * x[(q * across + k) * 3 + r], 0));
    for (const far of fars) least = Math.min(least, far(...p));
  }
  return least;
};
const laid = (on, size, y, more = {}) => onStage([...on.map((p) => ({ paint: 'dark', ...p })), { cloth: size, held: 'none', at: [0.013, y, 0.021], turn: [-90, 0, 0], paint: 'wool', ...more }]);

test('property: nothing comes through a cloth laid on a box, however its edges come between the points', () => {
  fc.assert(fc.property(fc.double({ min: 0.35, max: 0.9, noNaN: true }), fc.double({ min: 0.35, max: 0.9, noNaN: true }), fc.double({ min: 0, max: 90, noNaN: true }), fc.constantFrom(undefined, 0.004), (w, d, turn, thick) => {
    const built = laid([{ box: [w, 0.5, d], at: [0, 0.25, 0], turn: [0, turn, 0] }], [1.2, 1.2], 0.54, thick ? { thick } : {});
    for (const t of [0, 3.9]) { const out = clearOf(built, t); assert.ok(out > 0, `${-out} of it shows at ${t}`); }
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 8) });
});

test('a thin cloth is kept off by a share of the gap between its points, and any by the longer hairs of fur', () => {
  const table = { box: [2, 0.1, 2], at: [0, 1, 0] }, [low] = reach(clothAt(laid([table], [1, 1], 1.06, { thick: 0.001, fine: 20 }), 1), 1); near(low - 1.05, 0.05 / 12, 5e-4);
  const high = (fur) => { const models = { it: { paints: { hide: { colour: '#c06020', ...(fur ? { fur } : {}) }, wool: '#207090' }, parts: [{ skin: [{ ball: 0.5, at: [0, 0.6, 0], paint: 'hide' }], fine: 30 }, { cloth: [0.6, 0.6], held: 'none', at: [0, 1.4, 0], turn: [-90, 0, 0], fine: 10, paint: 'wool' }] } }; return reach(clothAt(buildScene3d(planScene3d({ seconds: 4, models, props: [{ name: 'it', model: 'it' }], shots: [{ at: 0, on: 'it' }] }), models), 3), 1)[1]; }, bare = high();
  for (const lie of [0, 0.4, 1]) near(high({ long: 0.1, lie }) - bare, 0.11 * Math.cos((12 + 62 * lie) * Math.PI / 180), 0.01, `fur that lies ${lie}`);
});

test('a curtain held in its roof, or on top of it, hangs through it, on a body that hops too', () => {
  for (const top of [1.18, 1.2, 1.22]) {
    const models = { it: { paints, parts: [post, { box: [1, 0.04, 0.5], at: [0, 1.2, 0], paint: 'dark' }, { cloth: [0.9, 0.8], held: 'top', at: [0, top - 0.4, 0.1], fine: 10, paint: 'wool' }] } }, built = buildScene3d(planScene3d({ seconds: 3, models, cast: [{ name: 'it', model: 'it' }], acts: [{ who: 'it', at: 0.5, to: [0.6, 0, 0.3], by: 'hop' }], shots: [{ at: 0, on: 'it' }] }), models);
    for (const t of [0.4, 2.9]) { const [low, high] = reach(clothAt(built, t), 1); near(high, top, 0.01, `its top, held at ${top}, at ${t}`); near(low, top - 0.8, 0.03, `its foot, held at ${top}, at ${t}`); }
  }
});

test('a towel stays on its rail, a sheet on its line, and a cloth on the back of a chair', () => {
  for (const [name, on, size, y] of [['rail', { bar: [[-0.4, 1, 0], [0.4, 1, 0]], thick: 0.012 }, [0.5, 0.9], 1.04], ['line', { bar: [[-0.8, 1, 0], [0.8, 1, 0]], thick: 0.004 }, [1.2, 1.6], 1.03], ['chair', { box: [0.5, 0.5, 0.03], at: [0, 0.75, 0] }, [0.6, 0.9], 1.04]]) {
    const built = laid([on], size, y), [low, high] = reach(clothAt(built, 3.9), 1);
    assert.ok(high > 1 && low < 1 - size[1] * 0.3, `${name}: it hangs from ${low} to ${high}`); assert.ok(clearOf(built, 3.9) > 0, `${name} shows through`);
  }
});

/** The fastest any point of a cloth goes from one frame to the next, in units a second. */
const fastest = (built, from, to) => { let last = null, most = 0; for (let k = Math.round(from * 60); k <= to * 60; k++) { const x = [...clothAt(built, k / 60)]; if (last) for (let i = 0; i < x.length; i += 3) most = Math.max(most, Math.hypot(x[i] - last[i], x[i + 1] - last[i + 1], x[i + 2] - last[i + 2]) * 60); last = x; } return most; };
const top = { box: [0.9, 0.04, 0.6], at: [0, 0.7, 0], paint: 'dark' }, turnedAt = (outline, at) => ({ turned: outline, at, paint: 'dark' });
const vase = (at) => turnedAt([[0, 0], [0.05, 0], [0.07, 0.1], [0.03, 0.2], [0.04, 0.24], [0, 0.24]], at), cup = (at) => turnedAt([[0, 0], [0.03, 0], [0.04, 0.09], [0.036, 0.09], [0.027, 0.005], [0, 0.005]], at), foot = (at) => turnedAt([[0, 0], [0.08, 0], [0.08, 0.02], [0, 0.02]], at);

test('a cloth lies between a table and what stands on it, however little room there is, and is not flung', () => {
  for (const [name, on] of [['a vase', vase([0.1, 0.72, 0])], ['a vase 6 mm up', vase([0.1, 0.726, 0])], ['a cup, thinner than the cloth is kept off', cup([-0.2, 0.726, 0.1])], ['the foot of a lamp the cloth is written in', foot([0, 0.72, 0])], ['a book', { box: [0.2, 0.04, 0.15], at: [0.1, 0.743, 0.05], turn: [0, 20, 0] }], ['a lamp', [foot([0, 0.72, 0]), { bar: [[0, 0.72, 0], [0, 1.02, 0]], thick: 0.02 }]]]) {
    const built = laid([top].concat(on), [1.3, 1], 0.735), [low, high] = reach(clothAt(built, 3.9), 1), fast = fastest(built, 0, 3.9), end = fastest(built, 3, 3.9);
    assert.ok(high > 0.7 && low > 0.35, `under ${name} it ends from ${low} to ${high}`); assert.ok(fast < 1, `under ${name} it goes at ${fast}`); assert.ok(end < 0.25, `under ${name} it still goes at ${end}`);
  }
  const sets = () => onStage([top, { cloth: [1.3, 1], held: 'none', at: [0.013, 0.735, 0.021], turn: [-90, 0, 0], paint: 'wool' }, { at: [0, 0.4, 0], moves: [{ by: 'x', at: [0, 0, 0] }], parts: [{ box: [0.2, 0.04, 0.15], at: [-0.42, 0.74, 0.05], turn: [0, 20, 0], paint: 'dark' }] }], { dials: { x: 0 }, acts: [{ who: 'it', at: 1, set: { x: 1 }, seconds: 0.6 }] }), down = sets(), fast = fastest(down, 0, 3.9);
  assert.ok(reach(clothAt(down, 3.9), 1)[1] > 0.7, 'a book was set down on it'); assert.ok(fast < 3, `it went at ${fast} as a book was set down`);
  assert.deepEqual(clothAt(down, 1.4), clothAt(sets(), 1.4), 'and a moment is the same when what comes after it was asked for first');
});

test('a cloth is kept out of two things at once where there is room for it between them', () => {
  const box = (size, at, turn = 0) => ({ box: size, at, turn: [0, turn, 0] });
  for (const [name, on, y] of [['two books under it', [box([0.24, 0.04, 0.17], [0.1, 0.74, 0.05], 20), box([0.18, 0.04, 0.13], [0.1, 0.78, 0.05], 45)], 0.83], ['steps under it', [box([0.45, 0.04, 0.6], [0.225, 0.74, 0]), box([0.2, 0.04, 0.6], [0.35, 0.78, 0])], 0.84], ['a shelf 4 cm over it', [box([0.9, 0.02, 0.6], [0.1, 0.77, 0.02])], 0.732]]) {
    const built = laid([top, ...on], [1.3, 1], y), out = clearOf(built, 3.9), fast = fastest(built, 0, 3.9); assert.ok(out > 0, `${name}: ${-out} shows`); assert.ok(fast < 0.5, `${name}: it goes at ${fast}`);
  }
});

test('property: a cloth stays on its table under whatever is put on it', () => {
  fc.assert(fc.property(fc.constantFrom(vase, cup, foot), fc.double({ min: -0.35, max: 0.35, noNaN: true }), fc.double({ min: -0.2, max: 0.2, noNaN: true }), fc.double({ min: 0, max: 0.02, noNaN: true }), (thing, x, z, room) => {
    const built = laid([top, thing([x, 0.72 + room, z])], [1.3, 1], 0.735), high = reach(clothAt(built, 3.9), 1)[1], fast = fastest(built, 0, 3.9);
    assert.ok(high > 0.7, `it ends at ${high}`); assert.ok(fast < 2, `it goes at ${fast}`);
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 8) });
});

test('an apron lies under a belt, and is not flung', () => {
  const body = [{ ball: [0.22, 0.4, 0.17], at: [0, 0.75, 0], paint: 'dark' }, { ball: 0.17, at: [0, 1.3, 0], paint: 'dark' }];
  const apron = onStage([...body, { cloth: [0.4, 0.5], held: 'top', at: [0, 0.75, 0.18], paint: 'wool' }, { ring: 0.2, thick: 0.02, at: [0, 0.8, 0], paint: 'dark' }]), worn = fastest(apron, 0, 3.9); assert.ok(worn < 0.5, `an apron under a belt goes at ${worn}`);
});

test('a skirt under a belt comes to rest, thick or thin, on a body that breathes too', () => {
  const body = [{ ball: [0.22, 0.4, 0.17], at: [0, 0.75, 0], paint: 'dark' }, ...[-0.12, 0.12].map((x) => ({ bar: [[x, 0, 0], [x, 0.45, 0]], thick: 0.1, paint: 'dark' }))], breathes = Array.from({ length: 7 }, (_, k) => ({ who: 'it', at: 0.25 + k * 0.5, set: { x: k % 2 ? 0 : 1 }, seconds: 0.5 }));
  const skirt = ([w, h], y, [r, up], more, acts = []) => onStage([post, { parts: [...body, { cloth: [w, h], held: 'top', at: [0, y, 0.18], paint: 'wool', ...more }, { ring: r, thick: 0.02, at: [0, up, 0], paint: 'dark' }], moves: [{ by: 'x', grow: [1.03, 1, 1.03] }] }], { dials: { x: 0 }, acts });
  for (const [name, built] of [
    ['one on the waist', skirt([0.45, 0.5], 0.7, [0.2, 0.82], { limp: 0.2 })], ['one on the hips', skirt([0.35, 0.5], 0.77, [0.2, 0.68], { limp: 0.5 })],
    ['one on a thin skirt', skirt([0.45, 0.5], 0.77, [0.2, 0.82], { limp: 0.2, thick: 0.002 })], ['one on a body that breathes', skirt([0.45, 0.65], 0.77, [0.2, 0.82], { limp: 0.2 }, breathes)],
  ]) { const end = fastest(built, 3, 3.9); assert.ok(end < 0.25, `under ${name} it still goes at ${end}`); }
});

test('a veil stays on under a hat, and is not flung', () => {
  const body = [{ ball: [0.22, 0.4, 0.17], at: [0, 0.75, 0], paint: 'dark' }, { ball: 0.17, at: [0, 1.3, 0], paint: 'dark' }];
  const veil = onStage([...body, { cloth: [0.6, 0.6], held: 'none', at: [0, 1.5, -0.02], turn: [-90, 0, 0], paint: 'wool' }, turnedAt([[0, 0], [0.25, 0], [0.25, 0.015], [0.12, 0.02], [0.12, 0.15], [0, 0.15]], [0, 1.46, 0])]); assert.ok(reach(clothAt(veil, 3.9), 1)[1] > 1.4, 'a veil under a hat'); const blown = fastest(veil, 0, 3.9); assert.ok(blown < 1, `a veil under a hat goes at ${blown}`);
});

test('a cloth that has come to rest lies quite still, and stirs again when what it lies on does', () => {
  const crate = { box: [0.5, 0.5, 0.5], at: [0, 0.25, 0], paint: 'dark' }, cloth = { cloth: [1, 1], held: 'none', at: [0.013, 0.54, 0.021], turn: [-90, 0, 0], paint: 'wool' }, tail = { at: [0, 0.3, -2], loose: { swings: 2, calm: 0.4, sags: 0 }, parts: [{ bar: [[0, 0, 0], [0, 0.3, 0]], thick: 0.02, paint: 'dark' }] };
  for (const beside of [[], [tail]]) {
    const built = onStage([{ ...crate, moves: [{ by: 'gone', at: [0.4, 0.25, 0] }] }, cloth, ...beside], { seconds: 8, dials: { gone: 0 }, acts: [{ who: 'it', at: 5, set: { gone: 1 }, seconds: 1 }] }), rests = clothAt(built, 4);
    assert.deepEqual(clothAt(built, 4.9), rests, 'not a hair'); const later = clothAt(built, 7.9); near(reach(later, 0)[0] - reach(rests, 0)[0], 0.4, 0.06, 'it went along'); assert.deepEqual(clothAt(built, 4.5), rests, 'and it is the same to come back to');
  }
  const post = onStage([{ box: [0.04, 1, 0.04], at: [0, 0.5, 0], paint: 'dark' }, { ...cloth, at: [0.013, 1.04, 0.021] }], { seconds: 13 }); assert.deepEqual(clothAt(post, 12.9), clothAt(post, 12), 'and on one post, where it swings for long');
});

test('a flag with no wind falls, and one in the wind flies', () => {
  const flag = (wind) => clothAt(onStage([{ bar: [[0, 0, 0], [0, 2, 0]], thick: 0.05, paint: 'dark' }, { cloth: [1, 0.6], held: 'left', at: [0.53, 1.6, 0], fine: 10, paint: 'wool' }], { look: { wind: { way: wind, gusts: 0 } } }), 3);
  assert.ok(reach(flag([0, 0, 0]), 0)[1] < 0.6, 'it hangs by its pole'); assert.ok(reach(flag([14, 0, 1]), 0)[1] > 0.8, 'it stands out');
});

test('a cloth on a part that comes in from nothing has hung already, as if the part had been there', () => {
  const flag = (grow, moves) => onStage([post, { at: [0, 2, 0], grow, moves, parts: [{ cloth: [1, 0.6], held: 'left', fine: 10, paint: 'wool' }] }], { seconds: 4, dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.3 }] }), low = (built, t) => reach(clothAt(built, t), 1)[0];
  const there = low(flag(1, []), 3); assert.ok(there < 1.35, 'it hangs down');
  for (const grow of [0, 0.001]) { const comes = flag(grow, [{ by: 'up', grow: 1 }]); near(low(comes, 1.35), there, 0.08, 'as soon as it is there'); near(low(comes, 3.9), there, 0.03, 'and after'); assert.ok(reach(clothAt(comes, 0.5), 0).reduce((a, b) => b - a) < 0.002, 'not there yet'); }
  near(low(onStage([post, { at: [0, 2, 0], grow: 0, moves: [{ by: 'up', grow: 1 }], parts: [{ name: 'pole', parts: [{ cloth: [1, 0.6], held: 'left', fine: 10, paint: 'wool' }] }] }], { seconds: 4, dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.3 }] }), 1.35), there, 0.08, 'in a part of that part too');
  const goes = onStage([post, { at: [0, 2, 0], moves: [{ by: 'gone', grow: 0 }], parts: [{ cloth: [1, 0.6], held: 'left', fine: 10, paint: 'wool' }] }], { seconds: 4, dials: { gone: 0 }, acts: [{ who: 'it', at: 1, set: { gone: 1 }, seconds: 0.3 }, { who: 'it', at: 2, set: { gone: 0 }, seconds: 0.3 }] });
  near(low(goes, 2.35), there, 0.12, 'and one that went comes back as it was');
});

/** How far a cloth goes above the highest point it is held by, at most, and how fast any of it goes. */
const thrown = (built, from, to) => {
  const solid = built.things[0].model.solids.find((s) => s.kind === 'cloth'), tops = heldOf(solid);
  let high = 0, fast = 0, last = null;
  for (let k = Math.round(from * 60); k <= to * 60; k++) {
    const x = clothAt(built, k / 60), top = Math.max(...tops.map((p) => x[p * 3 + 1]));
    for (let i = 0; i < x.length; i++) { if (i % 3 === 1) high = Math.max(high, x[i] - top); if (last) fast = Math.max(fast, Math.abs(x[i] - last[i]) * 60); }
    last = x;
  }
  return { high, fast };
};

test('a curtain opens from its rail, whichever way its part opens and however it is held, and is never thrown over it', () => {
  const opens = (held, grow, more = {}) => onStage([post, { at: [0, 2, 0], grow, moves: [{ by: 'up', grow: 1 }], parts: [{ cloth: [2, 1], held, at: [0, -0.5, 0], fine: 10, paint: 'wool' }] }], { seconds: 4, dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.4 }], ...more });
  for (const held of ['top', 'corners', 'left', 'right']) for (const grow of [0, [0, 1, 1], [1, 0, 1], [0.3, 1, 1]]) { const { high } = thrown(opens(held, grow), 1, 3); assert.ok(high < 0.06, `held by its ${held}, from ${grow}: ${high} above what holds it`); }
  const flat = onStage([post, { at: [0, 2, 0], grow: [0, 1, 0], moves: [{ by: 'up', grow: [1, 1, 0] }], parts: [{ cloth: [2, 1], held: 'top', at: [0, -0.5, 0], fine: 10, paint: 'wool' }] }], { seconds: 4, dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.4 }] });
  assert.ok(thrown(flat, 1, 3).high < 0.02, 'on a part with no depth');
  const again = thrown(opens('top', [0, 1, 1], { acts: [1, 0, 1].map((up, i) => ({ who: 'it', at: 0.5 + i, set: { up }, seconds: 0.4 })) }), 0, 3.9); assert.ok(again.high < 0.02 && again.fast < 6, `opened, closed and opened: ${again.high} above, ${again.fast} a second`);
});

test('a cloth on a small part that stays small still moves in the wind', () => {
  const pennant = (grow, acts = []) => onStage([post, { at: [0, 2, 0], grow, moves: [{ by: 'up', grow: 1 }], parts: [{ cloth: [1, 0.6], held: 'top', at: [0, -0.3, 0], fine: 10, paint: 'wool' }] }], { seconds: 4, dials: { up: 0 }, acts, look: { wind: [3, 0, 1] } });
  const stirs = (built) => { const a = clothAt(built, 3.2), b = clothAt(built, 3.7); return a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0); };
  assert.ok(stirs(pennant([0.2, 1, 1])) > 0.01, 'one that rests a fifth open'); assert.ok(stirs(pennant(0, [{ who: 'it', at: 1, set: { up: 0.15 }, seconds: 0.5 }])) > 0.005, 'one that stops there');
});

/** A stall that comes up from nothing: a roof, a curtain close under it, and what else is said. */
const stall = ({ under = 0, held = 'top', grow = 0, seconds = 0.6, thick = 0.04, more = {} }) => onStage([post, { grow, moves: [{ by: 'up', grow: 1 }], parts: [{ box: [1, thick, 0.5], at: [0, 1.18 + thick / 2, 0], paint: 'dark' }, { cloth: [0.9, 0.8], held, at: [0, 0.78 - under, 0.1], fine: 12, paint: 'wool' }] }], { dials: { up: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds }], ...more });
test('a curtain close under a roof hangs there when both come in from nothing, and is not thrown over it', () => {
  for (const o of [{}, { under: 0.06 }, { seconds: 0.3 }, { seconds: 1 }, { held: 'corners' }, { grow: [1, 0, 1] }, { grow: 0.3 }, { more: { look: { wind: [0.3, 0, 0.1] } } }]) {
    const [low, high] = reach(clothAt(stall(o), 3.9), 1), rail = 1.18 - (o.under ?? 0); near(high, rail, 0.03, JSON.stringify(o)); near(low, rail - 0.8, 0.05, JSON.stringify(o));
  }
  // nor is one that opens under a roof once that is up, between its posts: a post some way off does not press on it
  const posts = [-0.48, 0.48].map((x) => ({ box: [0.04, 1.18, 0.04], at: [x, 0.59, 0], paint: 'dark' }));
  for (const seconds of [0.3, 0.6, 0.9]) {
    const opens = onStage([post, { grow: 0, moves: [{ by: 'up', grow: 1 }], parts: [...posts, { box: [1, 0.04, 0.5], at: [0, 1.2, 0], paint: 'dark' }] }, { at: [0, 1.17, 0.1], grow: [1, 0, 1], moves: [{ by: 'x', grow: 1 }], parts: [{ cloth: [0.9, 0.8], held: 'top', at: [0, -0.4, 0], fine: 12, paint: 'wool' }] }], { dials: { up: 0, x: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds }, { who: 'it', at: 1.05 + seconds, set: { x: 1 }, seconds }] });
    const [low, high] = reach(clothAt(opens, 3.9), 1); near(high, 1.17, 0.03, `opened in ${seconds} s`); near(low, 0.37, 0.05, `opened in ${seconds} s`);
  }
  // and is still as soon as they are there, under a thick one that comes in a few frames
  for (const seconds of [0.1, 0.15, 0.2]) { const { fast } = thrown(stall({ under: 0.01, seconds, thick: 0.3 }), 1.05 + seconds, 2.5); assert.ok(fast < 1, `over ${seconds} s: ${fast} a second`); }
});

test('a cloth hangs the same on a part the scene begins with shut, whether its model rests with that shut or open', () => {
  const comes = (held, rests, more = {}) => onStage([post, { grow: 0, moves: [{ by: 'up', grow: 1 }], parts: [{ cloth: [0.7, 0.5], held, at: [0, 0.65, 0.3], fine: 12, paint: 'wool' }] }], { seconds: 4, dials: { up: rests }, prop: { set: { up: 0 } }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.6 }], ...more });
  for (const held of ['top', 'corners', 'left', 'right']) for (const t of [1.3, 2, 3.9]) assert.deepEqual(clothAt(comes(held, 1), t), clothAt(comes(held, 0), t), `held by its ${held}, at ${t} s`);
  for (const held of ['top', 'corners']) { const [low, high] = reach(clothAt(comes(held, 1), 3.9), 1); near(high, 0.9, 0.02, held); near(low, 0.4, 0.04, held); }
  assert.ok(reach(clothAt(comes('left', 1), 3.9), 1)[0] < 0.2, 'a flag falls');
  const begins = onStage([post, { grow: 0, moves: [{ by: 'up', grow: 1 }], parts: [{ cloth: [0.7, 0.5], held: 'left', at: [0, 0.65, 0.3], fine: 12, paint: 'wool' }] }], { dials: { up: 0 }, prop: { set: { up: 1 } } }); assert.ok(reach(clothAt(begins, 0), 1)[0] < 0.2, 'and has fallen already on one the scene begins with open');
});

test('a cloth that lies on the floor stays there when the body it came with hops, whatever that body does with the part it was on', () => {
  for (const part of [{ loose: true }, { loose: true, turn: [0, 0, 30] }, { moves: [{ by: 'open', turn: [0, 90, 0] }] }]) for (const by of ['hop', 'leap']) {
    const models = { it: { paints, dials: { open: 0 }, parts: [{ box: [0.4, 1, 0.3], at: [0, 0.5, 0], paint: 'dark' }, { at: [0, 1.05, 0], ...part, parts: [{ bar: [[0, 0, 0], [0, 0.3, 0]], thick: 0.05, paint: 'dark' }, { cloth: [0.4, 0.5], held: 'none', at: [0, 0, 0.25], fine: 8, paint: 'wool' }] }] } };
    const built = buildScene3d(planScene3d({ seconds: 4, models, cast: [{ name: 'it', model: 'it' }], acts: [{ who: 'it', at: 1.2, to: [1, 0, 1], by }, { who: 'it', at: 1.3, set: { open: 1 }, seconds: 0.5 }], shots: [{ at: 0, on: 'it' }] }), models);
    const was = clothAt(built, 1.1); let high = 0; for (let t = 1.1; t < 4; t += 1 / 30) high = Math.max(high, reach(clothAt(built, t), 1)[1]);
    assert.ok(high < 0.16, `${JSON.stringify(part)} ${by}: ${high} high`); for (const a of [0, 2]) near(reach(clothAt(built, 3.9), a)[0], reach(was, a)[0], 0.15, `${JSON.stringify(part)} ${by}`);
  }
});

test('an arm throws a cape out of its way on a chest that breathes, as on one that does not', () => {
  const caped = (swells) => onStage([{ moves: [{ by: 'breath', grow: swells }], parts: [{ ball: [0.3, 0.5, 0.25], at: [0, 0.6, 0], paint: 'dark' }, { at: [0, 0.9, 0], turn: [0, -80, 0], moves: [{ by: 'arm', turn: [0, 80, 0] }], parts: [{ ball: 0.12, at: [0, 0, -0.42], paint: 'bib' }] }, { cloth: [0.6, 0.8], held: 'top', at: [0, 0.65, -0.3], fine: 12, paint: 'wool' }] }], { seconds: 3, dials: { arm: 0, breath: 0 }, acts: [{ who: 'it', at: 0.5, set: { breath: 1 }, seconds: 1.2 }, { who: 'it', at: 0.7, set: { arm: 1 }, seconds: 0.35 }] });
  const still = thrown(caped(1), 0.6, 1.6), breathes = thrown(caped(1.05), 0.6, 1.6); assert.ok(still.fast > 5, 'it is thrown'); assert.ok(breathes.fast > still.fast * 0.6, `${breathes.fast} a second, and ${still.fast} on a still one`);
});

test('a cape on a body with no legs is not flung as that is squashed in a hop, which is of the whole body', () => {
  const models = { it: { paints, parts: [{ ball: [0.3, 0.5, 0.25], at: [0, 0.6, 0], paint: 'dark' }, { at: [0, 1.05, -0.27], parts: [{ cloth: [0.5, 0.8], held: 'corners', at: [0, -0.4, 0], fine: 10, paint: 'wool' }] }] } };
  const hops = [0.6, 0.9, 1.2].map((far) => thrown(buildScene3d(planScene3d({ seconds: 3, models, cast: [{ name: 'it', model: 'it' }], acts: [{ who: 'it', at: 0.5, to: [far, 0, far / 2], by: 'hop' }], shots: [{ at: 0, on: 'it' }] }), models), 0.3, 2.9).fast);
  assert.ok(Math.max(...hops) < 6.5, `${hops} a second`);
});

test('a cloth goes with its part as it had hung until that is a quarter open, however open the scene begins with it', () => {
  for (const begins of [0, 0.4, 1]) {
    const built = onStage([post, { at: [0, 2, 0], grow: 0, moves: [{ by: 'up', grow: 1 }], parts: [{ cloth: [1, 0.6], held: 'left', fine: 8, paint: 'wool' }] }], { dials: { up: 0 }, prop: { set: { up: begins } }, look: { wind: [4, 0, 2] }, acts: [{ who: 'it', at: 0.2, set: { up: 0 }, seconds: 0.4 }, { who: 'it', at: 1, set: { up: 1 }, seconds: 2 }] });
    // its points about its part's joint, for a part one big, at the frame a dial first comes to `least`
    const as = (least) => { let k = 60; while (poseAt(built.plan, k / 60).props.it.dials.up < least) k++; const { up } = poseAt(built.plan, k / 60).props.it.dials; return clothAt(built, k / 60).map((v, i) => (v - [0, 2, 0][i % 3]) / up); }, apart = (a, b) => a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0);
    assert.ok(apart(as(0.12), as(0.22)) < 0.01, `from ${begins}: as it was`); assert.ok(apart(as(0.22), as(0.6)) > 0.03, `from ${begins}: and then it swings`);
  }
});

test('a stall may be written in parts that come up each by itself, come from any side, or rise out of the floor, and its curtain hangs', () => {
  const roof = { box: [1, 0.04, 0.5], at: [0, 1.2, 0], paint: 'dark' }, curtain = { cloth: [0.9, 0.8], held: 'top', at: [0, 0.77, 0.1], fine: 12, paint: 'wool' }, up = [{ by: 'up', at: [0, 0, 0], grow: 1 }];
  const ways = { 'a part each': [roof, curtain].map((p) => ({ grow: 0, moves: up, parts: [p] })), 'its curtain in a group': [{ grow: 0, moves: up, parts: [roof, { at: [0, 1.17, 0.1], moves: [{ by: 'sway', turn: [20, 0, 0] }], parts: [{ ...curtain, at: [0, -0.4, 0] }] }] }], ...Object.fromEntries([['out of the floor', [0, -1.4, 0], 1], ['out of the floor, growing', [0, -0.5, 0], 0], ['down', [0, 0.5, 0], 0], ['from the side', [0.4, 0, 0], 0], ['from behind', [0, 0, -0.4], 0]].map(([way, at, grow]) => [way, [{ at, grow, moves: up, parts: [roof, curtain] }]])) };
  for (const [way, parts] of Object.entries(ways)) for (const seconds of [0.4, 0.9]) { const [low, high] = reach(clothAt(onStage([post, ...parts], { seconds: 5, dials: { up: 0, sway: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds }] }), 4.9), 1); near(high, 1.17, 0.02, `${way}, ${seconds} s`); near(low, 0.37, 0.04, `${way}, ${seconds} s`); }
  const nested = thrown(onStage([post, { grow: 0, moves: up, parts: [ways['its curtain in a group'][0].parts[1]] }], { dials: { up: 0, sway: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.3 }] }), 1, 3); assert.ok(nested.high < 0.03, `in a group of a part that opens it goes along with that: ${nested.high} above its rail`);
  // the floor is there again for one that is out of it, though it began wholly under it
  const low = onStage([post, { at: [0, -1.5, 0], moves: [{ by: 'up', at: [0, 0, 0] }, { by: 'down', at: [0, -2, 0] }], parts: [curtain] }], { seconds: 5, dials: { up: 0, down: 0 }, acts: [{ who: 'it', at: 1, set: { up: 1 }, seconds: 0.6 }, { who: 'it', at: 3, set: { down: 1 }, seconds: 0.6 }] });
  near(reach(clothAt(low, 2.9), 1)[0], 0.37, 0.04, 'out of it'); const [foot, rail] = reach(clothAt(low, 4.9), 1); near(rail, 0.67, 0.02, 'let down half way'); assert.ok(foot >= 0 && foot < 0.05, `it lies on the floor, at ${foot}`);
});

test('property: a cloth, and all that is round it, goes with the stretch of what it is on, each part about its joint, and with nothing else that moves', () => {
  const some = (a, b) => fc.double({ min: a, max: b, noNaN: true }), three = (a, b) => fc.tuple(some(a, b), some(a, b), some(a, b)), same = (a, b, why) => a.forEach((v, i) => near(v, b[i], 1e-6, why));
  const stands = fc.record({ at: three(-3, 3), turn: three(-170, 170), grow: three(0.2, 3) }), moved = fc.record({ was: stands, is: stands }), as = ({ at, turn }, { grow }, flat) => placed(at, turn, grow.map((v, i) => (i === flat ? 0 : v)));
  fc.assert(fc.property(moved, moved, moved, three(-3, 3), fc.integer({ min: 0, max: 3 }), (thing, part, cloth, off, flat) => {
    const at = (when, grown = when) => { const top = as(thing[when], thing[grown]), on = inside(top, as(part[when], part[grown])); return [top, on, inside(on, as(cloth[when], cloth[grown]))]; }, on = [0, 1, 2];
    same(inside(stretchOf(on, at('was'), at('is')), at('was')[2]), at('was', 'is')[2], 'turned and placed as it was, as big as it is');
    same(stretchOf(on, at('was'), at('was')), NOWHERE, 'nothing stretched, nothing gone'); same(stretchOf([0], [as(thing.was, thing.was)], [as(thing.is, thing.was)]), NOWHERE, 'nor for a turn');
    // what is before a part with no depth, on it or not, is as far before it as it was
    if (flat < 3) { const [was, is] = [as(part.was, part.was, flat), as(part.is, part.is, flat)], taking = stretchOf([0], [was], [is]), [a, b] = [0, 1, 2].filter((k) => k !== flat).map((k) => was.slice(k * 3, k * 3 + 3)), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], deep = (p) => p.reduce((sum, v, r) => sum + (v - was[9 + r]) * n[r] / Math.hypot(...n), 0); near(deep(pointIn(taking, off)), deep(off), 1e-6, 'as far before it'); }
    assert.equal(isStretched(as(thing.was, thing.was), as(thing.is, thing.was)), false, 'a turn is no stretch');
  }), RUNS);
  assert.equal(stretchOf([0], [placed([0, 0, 0], [0, 0, 0], [0, 0, 0])], [NOWHERE]), null, 'from nothing there is no way');
  // what hangs as it was cut is taken to where it would hang as it was cut, its threads as long as they now are
  const cloth = clothOf({ size: [1, 1], across: 4, down: 4, held: [0, 1, 2, 3] }), [a, b] = [placed([0, 2, 0], [0, 30, 0], [1, 1, 1]), placed([0, 2, 0], [0, 30, 0], [3, 0.5, 1])];
  const points = (m) => cloth.flat.flatMap((p) => pointIn(m, p)); same([...carried(cloth, points(a), wayTo(a, b), spreadIn(a).spread, spreadIn(b).spread)], points(b), 'as cut');
});

test('what is loose and all round its joint stands where it is written', () => {
  const beads = onStage([post, { at: [0, 2, 0], loose: true, parts: [-0.4, 0.4].map((x) => ({ ball: 0.3, at: [x, 0, 0], paint: 'bib' })) }]), name = beads.objects.find((o) => o.paint.endsWith('/bib')).name;
  for (const t of [0, 1, 2]) assert.deepEqual(drawScene3d(beads, t).at[name], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0]);
  const three = (loose) => { const built = onStage([post, { at: [0, 2, 0], turn: [10, 20, 30], ...loose, parts: [[-0.1, 0.3, 0.7], [0.4, 0.1, 0.2], [-0.3, -0.4, -0.9]].map((at) => ({ ball: 0.3, at, paint: 'bib' })) }], { look: { wind: [2, 0, 1] } }); return drawScene3d(built, 1).at[built.objects.find((o) => o.paint.endsWith('/bib')).name]; };
  assert.deepEqual(three({ loose: true }), three({ name: 'still' }), 'its middle is its joint but for the rounding');
});

test('a head on a neck looks up at what is high, and its own dials move it too', () => {
  const made = (head, more = {}) => { const models = { it: { paints, dials: { up: 0 }, body: { neck: [0, 0.6, 0] }, parts: [{ ball: 0.3, at: [0, 0.3, 0], paint: 'bib' }, { name: 'head', parts: [{ ball: 0.05, at: [0, 0.2, 0.25], paint: 'dark' }], ...head }] } }, built = buildScene3d(planScene3d({ seconds: 3, models, cast: [{ name: 'it', model: 'it' }], shots: [{ at: 0, on: 'it' }], ...more }), models), name = built.objects.find((o) => o.paint.endsWith('/dark')).name, solid = built.objects.find((o) => o.name === name).solids[0]; return (t) => { const f = drawScene3d(built, t); return { nose: pointIn(f.at[name], solid.m.slice(9)), shown: f.shown[name] ?? 1, k: built.things[0].scale }; }; };
  const nose = (look) => made({}, { acts: [{ who: 'it', at: 0.2, look }] })(2).nose; assert.ok(nose([0, 6, 2])[1] > nose([0, 0, 1])[1] + 0.05, 'up is up');
  const still = made({})(1).nose, set = { acts: [{ who: 'it', at: 0.5, set: { up: 1 }, seconds: 0.5 }] };
  made({ at: [0, 0.6, 0] })(1).nose.forEach((v, i) => near(v, still[i], 1e-6, 'said where it is, or drawn from the neck'));
  const rises = made({ moves: [{ by: 'up', at: [0, 0.4, 0], show: 0.5 }] }, set), a = rises(0.2), b = rises(2); near(b.nose[1] - a.nose[1], 0.4 * a.k, 0.02, 'it goes up'); near(b.shown, 0.5, 0.01, 'and fades');
});

test('a head is where the group or the skin it is in puts it, neck or no neck, and turns with it about the neck', () => {
  const at = (neck, group, head, more = {}) => { const models = { it: { paints, dials: { up: 0 }, ...(neck ? { body: { neck } } : {}), parts: [{ ball: 0.2, at: [0, 0.2, 0], paint: 'bib' }, { ...group, parts: [{ name: 'head', ...head, parts: [{ ball: 0.1, at: [0, 0, 0.2], paint: 'dark' }] }] }] } }, built = buildScene3d(planScene3d({ seconds: 3, models, cast: [{ name: 'it', model: 'it' }], shots: [{ at: 0, on: 'it' }], ...more }), models), o = built.objects.find((x) => x.paint.endsWith('/dark')), k = built.things[0].scale; return (t) => { const m = drawScene3d(built, t).at[o.name]; return { m, eye: pointIn(m, o.solids[0].m.slice(9)).map((v) => v / k) }; }; };
  for (const group of [{ at: [0, 1, 0] }, { at: [0.3, 1, 0], turn: [0, 0, 20], grow: 2 }, { repeat: { count: 2, step: [1, 0, 0] } }]) at([0, 1.2, 0], group, { at: [0, 0.3, 0] })(1).m.forEach((v, i) => near(v, at(null, group, { at: [0, 0.3, 0] })(1).m[i], 0.05, 'as with no neck, but for its idling'));
  const plain = at([0, 1.2, 0], {}, {}), inGroup = at([0, 1.2, 0], { at: [0, 1, 0] }, {}), look = { acts: [{ who: 'it', at: 0.2, look: [0, 9, 3] }] };
  near(plain(1).eye[1], 1.2, 0.02); inGroup(1).eye.forEach((v, i) => near(v, plain(1).eye[i], 1e-9, 'drawn from the neck, whatever it is in'));
  const up = at([0, 1.2, 0], { at: [0, 1, 0] }, {}, look)(2), upPlain = at([0, 1.2, 0], {}, {}, look)(2); up.eye.forEach((v, i) => near(v, upPlain.eye[i], 1e-9)); assert.ok(up.eye[1] > 1.25, 'it looks up');
  const nested = at([0, 1.2, 0], {}, {}, look), twice = (() => { const models = { it: { paints, body: { neck: [0, 1.2, 0] }, parts: [{ ball: 0.2, at: [0, 0.2, 0], paint: 'bib' }, { name: 'head', parts: [{ name: 'head', parts: [{ ball: 0.1, at: [0, 0, 0.2], paint: 'dark' }] }] }] } }, built = buildScene3d(planScene3d({ seconds: 3, models, cast: [{ name: 'it', model: 'it' }], shots: [{ at: 0, on: 'it' }], ...look }), models), o = built.objects.find((x) => x.paint.endsWith('/dark')); return pointIn(drawScene3d(built, 2).at[o.name], o.solids[0].m.slice(9)).map((v) => v / built.things[0].scale); })();
  twice.forEach((v, i) => near(v, nested(2).eye[i], 1e-9, 'a head in a head is turned once'));
  assert.ok(at([0, 1.2, 0], { grow: 0 }, {})(1).m.every(Number.isFinite), 'and one in nothing is nothing');
  const lifted = at([0, 1.2, 0], { moves: [{ by: 'up', at: [0, 0.5, 0] }] }, {}, { acts: [{ who: 'it', at: 0.2, set: { up: 1 } }] }); near(lifted(2).eye[1] - lifted(0).eye[1], 0.5, 0.02, 'and goes up with its group');
});

test('an arm is held out from the side while its skin is made, and a skin made long ago is let go', () => {
  const own = (built) => of(built, 'skin'), { solids: [s], bones } = own(filmed(beast())), nodes = filmed(beast()).things[0].model.nodes, hand = middleOf(s.points, (p) => nodes[bones[s.carried.of[p * 4]]].name === 'hand left');
  assert.ok(hand[0] > 11 && hand[1] > 14, `the hand is by its side: ${hand}`);
  const ball = (r) => own(onStage([{ skin: [{ ball: r, paint: 'dark' }], fine: 24 }])).solids[0].points, first = ball(1);
  assert.equal(ball(1), first); for (let i = 0; i < SOFT_LIMITS.skins + 4; i++) ball(1.1 + i / 10); assert.notEqual(ball(1), first, 'made again');
});

test('property: any soft model that is taken can be built and drawn, every number finite and every skin closed', () => {
  const num = (min, max) => fc.double({ min, max, noNaN: true }), three = (min, max) => fc.tuple(num(min, max), num(min, max), num(min, max)), some = (arb) => fc.option(arb, { nil: undefined }), clean = (o) => JSON.parse(JSON.stringify(o));
  const common = { at: three(-3, 3), turn: some(three(-180, 180)), grow: some(fc.constantFrom(0, 1e-3, 0.1, 3, [1, 0, 1], [2, 0.1, 1])), moves: some(fc.tuple(fc.record({ by: fc.constantFrom('d', 'time', 'shown'), to: fc.constantFrom(0.5, 2), grow: some(fc.constantFrom(0, 2)), at: some(three(-1, 1)), turn: some(three(-90, 90)) }))) };
  const firm = (paint, more = {}) => fc.oneof(fc.record({ ...common, ...more, ball: three(0.05, 2), paint }), fc.record({ ...common, ...more, box: three(0.05, 2), round: num(0, 0.3), paint }), fc.record({ ...common, ...more, turned: fc.constantFrom([[0, 0], [1, 0], [1, 1]], [[1, 0], [0.5, 2]], [[0, 0], [0, 1]]), paint }), fc.record({ ...common, ...more, bar: fc.tuple(fc.constant([0, 0, 0]), three(-2, 2)), thick: num(0.02, 1), loose: some(fc.constant(true)), paint }));
  const inSkin = firm(fc.constantFrom('coat', 'bib'), { melt: some(fc.constantFrom(0, 0.1, 3)) }), group = fc.record({ ...common, parts: fc.array(inSkin, { minLength: 1, maxLength: 2 }), loose: some(fc.constant(true)) });
  const part = fc.oneof(fc.record({ ...common, skin: fc.array(fc.oneof(inSkin, group), { minLength: 1, maxLength: 3 }), fine: fc.constant(24) }), fc.record({ ...common, cloth: fc.tuple(num(0.1, 3), num(0.1, 3)), held: fc.constantFrom('top', 'corners', 'left', 'right', 'none'), fine: fc.integer({ min: 4, max: 8 }), paint: fc.constant('wool') }), firm(fc.constant('dark')));
  const finite = (v) => (typeof v === 'number' ? Number.isFinite(v) : v === null || typeof v !== 'object' || Object.values(v).every(finite));
  fc.assert(fc.property(fc.array(part, { minLength: 1, maxLength: 4 }), some(three(0.1, 4)), three(-3, 3), (list, size, wind) => {
    const parts = clean([post, ...list]), built = onStage(parts, { dials: { d: 0 }, prop: clean({ size }), look: { wind }, seconds: 2, acts: [{ who: 'it', at: 0.2, set: { d: 1 } }] });
    for (const t of [0, 0.4, 2]) { const f = drawScene3d(built, t); assert.ok(finite(f.at) && Object.values(f.at).flat().every((v) => Math.abs(v) < 1e4), `at ${t}`); }
    for (const o of built.objects.filter((x) => x.bones)) { const { points, faces } = o.solids[0], ways = new Map(); assert.ok(points.length && finite(points)); for (let q = 0; q < faces.length; q++) { const a = faces[q], b = faces[q % 4 === 3 ? q - 3 : q + 1]; ways.set(a * 1e6 + b, (ways.get(a * 1e6 + b) ?? 0) + 1); } for (const [k, n] of ways) assert.equal(ways.get((k % 1e6) * 1e6 + Math.floor(k / 1e6)), n, 'an open edge'); }
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 40) });
});
