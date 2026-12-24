// A person who can act: what comes back is a model like any other, every feeling is on its own dials, and what lies on the face lies on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { person, PERSON_HAIR, PERSON_MOODS } from '../kits3d.js';
import { modelProblems, readModel, SOFT_LIMITS } from '../model3d.js';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { frontOf } from '../src/kits3d/front.js';
import { drawnOf, nodesOf } from '../src/scene3d/stand.js';
import { between, both, sides, told } from '../src/kits3d/shape.js';
import { drawnFace, frontOfDrawn, skinOf, standsOut } from './kits3d-faces.js';

const RUNS = { seed: Number(process.env.FC_SEED ?? 20261223), numRuns: Number(process.env.FC_RUNS ?? 40) };
const near = (a, b, by, why = '') => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ${why}`);
const refused = (options) => { try { person(options); return ''; } catch (e) { assert.ok(e instanceof TypeError); return e.message; } };
const film = (acts, more = {}) => { const models = { p: person(more.person) }; return { models, plan: planScene3d({ seconds: 9, models, cast: [{ name: 'ana', model: 'p', ...more.cast }], props: [{ name: 'floor', size: [6, 0.02, 6], at: [0, -0.02, 0] }], acts: acts.map((a) => ({ who: 'ana', ...a })), shots: more.shots ?? [{ at: 0, on: 'ana' }] }) }; };
/** Dials that move the face over itself, and not the head or the body. */
const FACE = ['brows', 'worry', 'knit', 'quirk', 'grin', 'smirk', 'frown', 'press', 'pout', 'round', 'stretch', 'open', 'quiver', 'sag', 'flare', 'squint'];

test('a person with any hair is a model as any other: plain data, about 1.6 m tall, on its legs, well within what is slow', () => {
  assert.deepEqual(PERSON_HAIR, ['short', 'bob', 'bun', 'curls', 'none']);
  for (const hair of PERSON_HAIR) {
    const spec = person({ hair }), read = readModel(spec);
    assert.deepEqual(modelProblems(spec), []); assert.deepEqual(JSON.parse(JSON.stringify(spec)), spec, `${hair} is plain data`);
    assert.ok(read.size[1] > 1.5 && read.size[1] < 1.7, `${hair} is ${read.size[1]} tall`); assert.ok(read.body.legs && read.body.arms.on && read.body.face.on);
    assert.ok(read.solids.filter((s) => s.kind === 'skin').length <= SOFT_LIMITS.skins);
  }
});

test('each person is the author\'s own: changing one changes no other', () => {
  const a = person(), was = JSON.stringify(person()); a.paints.skin.colour = '#000000'; a.moods.of.sad.set.nod = 9; a.parts.length = 0; a.body.arms.at[0] = 0; a.moods.order[0].dials.length = 0;
  const b = person(); for (const part of b.parts) if (part.parts) part.parts[0].moves?.splice(0); assert.equal(JSON.stringify(person()), was);
});

test('colours are the author\'s, and what nobody says is worked out from those that are', () => {
  const dark = person({ colours: { skin: '#5a3825' } }), pale = person({ colours: { skin: '#f0c8a8' } }), told = person({ colours: { lips: '#112233', top: '#445566' } });
  assert.equal(dark.paints.skin.colour, '#5a3825'); assert.notEqual(dark.paints.lip.colour, pale.paints.lip.colour); assert.notEqual(dark.paints.blush.colour, pale.paints.blush.colour);
  assert.equal(told.paints.lip.colour, '#112233'); assert.equal(told.paints.top.colour, '#445566');
});

test('what a person cannot be is told in words', () => {
  assert.match(refused({ hair: 'long' }), /hair must be one of short, bob, bun, curls, none/);
  assert.match(refused({ height: 2 }), /has no "height": it takes hair and colours/);
  assert.match(refused({ colours: { hat: '#000000' } }), /"hat" is not/); assert.match(refused({ colours: { skin: 'brown' } }), /six hex digits/); assert.match(refused({ colours: [] }), /by name/);
  for (const v of [null, 3, []]) assert.match(refused(v), /takes an object/);
  assert.match(refused({ hair: 'constructor' }), /must be one of/); assert.match(refused({ colours: { constructor: '#000000' } }), /is not/);
});

test('every feeling is there by name, turns this model\'s dials, and is another than all the rest', () => {
  assert.deepEqual(PERSON_MOODS, ['calm', 'happy', 'hopeful', 'proud', 'curious', 'surprised', 'thinking', 'worried', 'afraid', 'sad', 'hurt', 'crying', 'relieved', 'laughing', 'angry', 'determined', 'tired', 'bored']);
  const { of, order } = readModel(person()).moods; assert.deepEqual(Object.keys(of).sort(), [...PERSON_MOODS].sort());
  assert.equal(new Set(Object.values(of).map((m) => JSON.stringify(m.set))).size, PERSON_MOODS.length);
  const when = (dial) => order.find((g) => g.dials.includes(dial)).after; assert.ok(when('wide') < when('brows') && when('brows') < when('grin') && when('grin') < when('nod') && when('nod') < when('shrug') && when('shrug') < when('slump'), 'eyes, brows, mouth, head, shoulders, back');
});

test('hopeful and then sad: the face changes first, then the head goes down and forward, and the shoulders with it', () => {
  const { plan, models } = film([{ at: 0.2, mood: 'hopeful' }, { at: 4, mood: 'sad' }]), dials = (t) => poseAt(plan, t).cast.ana.dials;
  assert.ok(dials(3.8).grin > 0.3 && dials(3.8).nod < 0); assert.ok(dials(8.8).frown === 1 && dials(8.8).nod > 0.5 && dials(8.8).grin === 0);
  assert.ok(dials(4.5).slope > 0.4 && dials(4.5).nod < 0, 'half a second in, the eyes know and the head does not');
  const thing = drawnOf('cast', plan.cast[0], models), hand = thing.model.nodes.findIndex((n) => n.name === 'hand left'), high = (t) => nodesOf(thing, poseAt(plan, t).cast.ana, t).nodes[hand].m[10];
  assert.ok(high(8.8) < high(3.8) - 0.01, `the hands hang lower: ${high(8.8)} against ${high(3.8)}`);
});

test('the scene\'s own checks have nothing to say of any feeling, standing, waving and seen close', () => {
  for (const mood of PERSON_MOODS) {
    const { plan, models } = film([{ at: 0.2, mood }, { at: 3, gesture: 'wave' }], { shots: [{ at: 0, on: 'ana' }, { at: 3, on: 'ana.face', follow: true, do: 'cut' }] });
    assert.deepEqual([...plan.findings, ...checkScene3d(buildScene3d(plan, models), { metres: 1, most: 12 }).findings].map((f) => f.message), [], mood);
  }
});

test('the left of a person is the right, mirrored: brows, lips and cheeks at rest', () => {
  const skins = drawnFace(person({ hair: 'none' }), {}), front = frontOfDrawn(skinOf(skins, 'blush'));
  for (const [x, y] of [[0.03, 1.36], [0.05, 1.36], [0.02, 1.33], [0.04, 1.44], [0.09, 1.4]]) near(front(x, y), front(-x, y), 1e-3, `at ${x}, ${y}`);
});

const some = fc.dictionary(fc.constantFrom(...FACE), fc.integer({ min: 0, max: 10 }).map((v) => v / 10), { maxKeys: 5 });
test('whatever the face does, its brows and its lips lie on it: never in the skin, never off it', () => {
  const model = person({ hair: 'none' });
  fc.assert(fc.property(some, (set) => {
    const skins = drawnFace(model, set), front = frontOfDrawn(skinOf(skins, 'blush'));
    for (const paint of ['brow', 'lip']) for (const skin of skins.filter((s) => s.paints.includes(paint))) { const { least, most } = standsOut(skin, front); assert.ok(least > 0 && most < 0.018, `${paint} ${JSON.stringify(set)}: ${least} … ${most}`); }
  }), { ...RUNS, numRuns: Math.min(RUNS.numRuns, 25) });
});

test('tears run down the cheeks and are not there before', () => {
  const at = (t) => { const { plan, models } = film([{ at: 0, mood: 'crying' }], { cast: { idle: 0 } }), built = buildScene3d(plan, models), drawn = drawScene3d(built, t), drop = built.objects.filter((o) => o.paint.endsWith('/wet')).map((o) => drawn.at[o.name]).filter(Boolean); return drop.map((m) => ({ big: Math.hypot(m[0], m[1], m[2]), y: m[10] })); };
  const lowest = (t) => Math.min(...at(t).filter((d) => d.big > 0.005).map((d) => d.y));
  assert.ok(lowest(4) < lowest(1.6) - 0.02, `${lowest(4)} against ${lowest(1.6)}`);
});

test('where a skin is, felt from the front: a ball, and a ball that a dial moves', () => {
  const front = frontOf({ paints: { a: '#ffffff' }, dials: { up: 0 }, parts: [{ skin: [{ ball: 5, paint: 'a', moves: [{ by: 'up', at: [0, 0, 2] }] }, { ball: 5, at: [0, 4, 0], paint: 'a' }], melt: 0.5, fine: 90 }] });
  near(front(0, -1), Math.sqrt(24), 0.06); near(front(0, -1, 'up'), 2 + Math.sqrt(24), 0.06); near(front(3, 4), 4, 0.08); assert.equal(front(40, 0), 0, 'beside it');
});

test('the small words for shapes: both sides, both ways, how far instead of where to, a colour between two', () => {
  assert.deepEqual(sides((s, side) => ({ s, side })), [{ s: 1, side: 'left' }, { s: -1, side: 'right' }]);
  assert.deepEqual(both('nod', (k) => ({ turn: [k, 0, 0] })), [{ by: 'nod', turn: [1, 0, 0] }, { by: 'nod', from: 0, to: -1, turn: [-1, 0, 0] }]);
  assert.deepEqual(told({ at: [1, 2, 3], moves: [{ by: 'a', at: [1, 0, 0], turn: [5, 0, 0] }], parts: [{ ball: 1, moves: [{ by: 'a', grow: 2 }] }] }), { at: [1, 2, 3], moves: [{ by: 'a', at: [2, 2, 3], turn: [5, 0, 0] }], parts: [{ ball: 1, moves: [{ by: 'a', grow: 2 }] }] });
  assert.equal(between('#000000', '#ffffff', 0.5), '#808080'); assert.equal(between('#102030', '#ffffff', 0), '#102030');
});

test('a hat put on in words sits on any hair, and goes down with the head', () => {
  const hat = { unit: 0.01, paints: { felt: '#445566' }, parts: [{ turned: [[0, 12], [10.5, 12], [11, 0], [17, -1], [17, 0], [11.6, 1.4], [11, 13], [0, 13]], paint: 'felt' }] };
  for (const hair of PERSON_HAIR) {
    const models = { p: person({ hair }), hat }, plan = planScene3d({ seconds: 6, models, cast: [{ name: 'ana', model: 'p' }], props: [{ name: 'hat', model: 'hat', at: { on: 'ana' } }], acts: [{ who: 'ana', at: 1, mood: 'sad' }], shots: [{ at: 0, on: 'ana' }] }), at = (t) => poseAt(plan, t).props.hat.at;
    assert.ok(at(0)[1] > 1.48 && at(0)[1] < 1.63, `${hair}: ${at(0)[1]}`); assert.ok(at(5.5)[1] < at(0)[1] - 0.03 && at(5.5)[2] > at(0)[2] + 0.1, `${hair}: down and forward`);
    assert.deepEqual(checkScene3d(buildScene3d(plan, models), { metres: 1 }).findings.map((f) => f.message), [], hair);
  }
});

test('the guide\'s own scene is planned with nothing to say, and what it says of a person is so', () => {
  const guide = readFileSync(new URL('../src/kits3d/README.md', import.meta.url), 'utf8'), code = guide.match(/```js\n([\s\S]*?)```/)[1].replace(/^import .*$/gm, '');
  const { plan, models } = new Function('person', 'planScene3d', 'buildScene3d', 'drawScene3d', `${code}; return { plan, models };`)(person, planScene3d, buildScene3d, drawScene3d);
  assert.deepEqual(plan.findings, []); assert.equal(readModel(models.ana).solids.filter((s) => s.kind === 'skin').length, 11); assert.equal(SOFT_LIMITS.skins, 12); assert.match(guide, /11 of the 12 skins/);
  for (const name of [...PERSON_MOODS, ...PERSON_HAIR]) assert.ok(guide.includes(name), `the guide names ${name}`);
});
