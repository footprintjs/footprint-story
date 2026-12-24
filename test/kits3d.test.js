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
import { drawnFace, frontOfDrawn, skinOf, spotsOf, standsOut, tearsIn } from './kits3d-faces.js';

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
  assert.match(refused({ hair: ['bob'] }), /must be one of/); { let asked = 0; assert.equal(person({ colours: { get skin() { asked++; return asked > 1 ? 'x' : '#112233'; } } }).paints.skin.colour, '#112233', 'read once'); }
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

/** Someone crying from .2 s and then what comes after, still but for that. */
const weeping = (after, more = {}) => { const { plan, models } = film([{ at: 0, look: 'ahead' }, { at: 0.2, mood: 'crying' }, ...after], { person: { hair: 'none' }, cast: { idle: 0, ...more } }), built = buildScene3d(plan, models); return (t) => tearsIn(built, drawScene3d(built, t)); };
const dropOf = (wet) => wet.find((w) => w.drop && w.side === 0) ?? null;

test('tears run down the cheeks from the eye, are not there before, and leave a wet line above them and none below', () => {
  const at = weeping([]); assert.deepEqual(at(0.6), []);
  const [early, late] = [at(1.7), at(4)]; assert.equal(late.filter((w) => w.drop).length, 2, 'one down each cheek'); assert.ok(dropOf(early).down < 0.04 && dropOf(late).down > dropOf(early).down + 0.03, `${dropOf(early).down} and then ${dropOf(late).down}`);
  for (const wet of [early, late]) { const line = wet.filter((w) => !w.drop && w.side === 0); assert.ok(line.length > 1 && line.every((w) => w.down < dropOf(wet).down + 0.003), 'the line is where it has been'); }
});

test('whatever is felt after crying, tears fade where they are and never run up again, a quick feeling right after a slow one too', () => {
  for (const next of PERSON_MOODS) for (const then of next === 'tired' || next === 'sad' ? [null, 'surprised', 'crying'] : [null]) {
    const at = weeping([{ at: 2.6, mood: next }, ...(then ? [{ at: 2.8, mood: then }] : [])]); let was = dropOf(at(2.6)); assert.equal(was.shown, 1);
    for (let f = 1; f < 45; f++) { const drop = dropOf(at(2.6 + f / 24)); if (was && drop) assert.ok(drop.down > was.down - 5e-4, `${next}, ${then}: ${(was.down - drop.down) * 1000} mm up at ${f}`); if (was && !drop) assert.ok(was.shown < 0.2, `${next}, ${then}: gone all at once from ${was.shown}`); was = drop; }
    if (next !== 'crying' && then !== 'crying') assert.equal(was, null, `${next}: dry`);
  }
  const again = weeping([{ at: 4, mood: 'crying' }]); assert.ok(dropOf(again(5.6)).down < dropOf(again(3.9)).down - 0.03, 'new ones start at the eye'); assert.equal(dropOf(again(5.6)).shown, 1);
});

test('the wet line lies on the cheek whatever the face does, and so does the drop where it ends', () => {
  for (const set of [{}, { grin: 1 }, { open: 1 }, { sag: 1 }, { squint: 1 }, { grin: 1, open: 0.85, squint: 0.7 }, readModel(person()).moods.of.crying.set]) {
    const { plan, models } = film([{ at: 0, look: 'ahead' }], { person: { hair: 'none' }, cast: { idle: 0, set: { ...set, tears: 1, fall: 1 } } }), built = buildScene3d(plan, models), front = frontOfDrawn(skinOf(drawnFace(models.p, set), 'blush'));
    const wet = tearsIn(built, drawScene3d(built, 0.9)); assert.equal(wet.length, 30);
    for (const w of wet) near(w.at[2], front(w.at[0], w.at[1]), 1.2e-3, `${JSON.stringify(set)} ${w.drop ? 'the drop' : 'the line'} at ${w.down}`);
  }
});

const DEG = 180 / Math.PI, { spot, row, named, place } = spotsOf(readModel(person({ hair: 'none' }))), nod = (p) => Math.atan2(p.turned[1][2], p.turned[1][1]) * DEG, roll = (p) => Math.atan2(p.turned[1][0], p.turned[1][1]) * DEG;
test('each dial of the eyes does what its name says: lids shut, droop, slope and open wide, eyes turn, water stands', () => {
  const lid = (set) => nod(spot('lash', set)), under = (set) => nod(spot('lid', set, 1)), rest = lid({});
  near(lid({ lids: 0 }), rest + 50, 1, 'a blink shuts it'); near(lid({ droop: 1 }), rest + 21, 1, 'heavy'); near(lid({ droop: 2 }), rest + 50, 1, 'shut by what is felt'); near(lid({ wide: 1 }), rest - 24, 1, 'wide open'); assert.ok(under({ squint: 1 }) < under({}) - 15 && under({ lids: 0 }) < under({}) - 10, 'the lower one comes up');
  assert.ok(roll(spot('lash', { slope: 1 })) > 10 && roll(spot('lash', { slope: 1 }, 1)) < -10 && roll(spot('lash', { slope: -1 })) < -10, 'the outer ends fall, or the inner ones');
  near(Math.asin(spot('iris', { 'look x': 1 }).turned[2][0]) * DEG, 5 + 26, 5, 'to its left'); assert.ok(spot('iris', { 'look x': -1 }).turned[2][0] < -0.3 && spot('iris', { 'look y': 1 }).turned[2][1] > 0.3);
  assert.ok(spot('wet').big[0] < 0.02 && spot('wet', { water: 1 }).big[0] > 1); const brow = row('brow').slice(0, 11).map((p) => p.at[0]); near(spot('white').at[0], (Math.min(...brow) + Math.max(...brow)) / 2, 0.5, 'an eye is under its brow');
  assert.notEqual(person({ colours: { skin: '#5a3825' } }).paints.lid.colour, person({ colours: { skin: '#f0c8a8' } }).paints.lid.colour);
});

test('a mouth talks, opens and shows its teeth only in a wide smile, and what is in it stays in it', () => {
  const lips = (set) => [row('lip', set)[6], row('lip', set, 1)[6]], gap = (set) => { const [up, low] = lips(set); return up.at[1] - low.at[1]; }, shut = gap({});
  assert.ok(gap({ talk: 1 }) > shut + 1.5 && gap({ open: 1 }) > shut + 2.5); near(gap({ grin: 0.4 }), shut, 0.05, 'a small smile is shut'); assert.ok(gap({ grin: 1 }) > shut + 0.6);
  for (const set of [{}, { talk: 1 }, { open: 1 }, { grin: 1 }]) { const [up, low] = lips(set); for (const [paint, i] of [['teeth', 4], ['inside', 5]]) { const { at } = row(paint, set)[i]; assert.ok(at[2] < up.at[2] && at[1] < up.at[1] && at[1] > low.at[1], `${paint} ${JSON.stringify(set)}`); } }
  assert.ok(row('teeth')[4].big[1] < 0.1 && row('teeth', { grin: 1 })[4].big[1] > 0.5 && row('inside', { open: 1 })[5].big[1] > 2);
});

test('each dial of the body does what its name says: shoulders, back, breath, and a hand that opens', () => {
  const high = (set) => named('shoulder left', set).at[1], eye = (set) => spot('white', set).at; assert.ok(high({ shrug: 1 }) > high({}) + 3 && high({ shrug: -1 }) < high({}) - 1);
  assert.ok(eye({ sway: 1 })[0] > eye({})[0] + 3 && eye({ sway: -1 })[0] < eye({})[0] - 3); near(Math.atan2(spot('white', { twist: 1 }).turned[2][0], spot('white', { twist: 1 }).turned[2][2]) * DEG, 5 + 22, 5, 'round'); assert.ok(eye({ lean: 1 })[2] > eye({})[2] + 8 && eye({ slump: 1 })[1] < eye({})[1] - 1);
  const chest = (set) => { const { points } = skinOf(drawnFace(person({ hair: 'none' }), set), 'top'); let most = 0; for (let i = 2; i < points.length; i += 3) most = Math.max(most, points[i]); return most; }; assert.ok(chest({ breath: 1 }) > chest({}) + 0.006, 'breathing in');
  const { nodes } = readModel(person()), hand = nodes.findIndex((n) => n.name === 'hand left'), palm = (set) => place(nodes.findIndex((n) => n.parent === hand), set).turned[2]; near(Math.acos(palm({}).reduce((sum, v, i) => sum + v * palm({ 'hand left': 1 })[i], 0)) * DEG, 72, 0.5, 'its palm turns');
});

test('what goes on after a feeling has come: a laugh bounces, sobs catch, lips tremble, relief shuts the eyes for a moment', () => {
  const over = (mood, dial, from = 0, to = 8) => { const { plan } = film([{ at: 0, mood }]); return Array.from({ length: (to - from) * 24 }, (_, f) => poseAt(plan, from + f / 24).cast.ana.dials[dial]); }, turns = (all) => { const v = all.filter((x, i) => x !== all[i - 1]); return v.slice(2).filter((x, i) => (x - v[i + 1]) * (v[i + 1] - v[i]) < 0).length; };
  assert.ok(turns(over('laughing', 'heave', 0, 3)) >= 10); assert.ok(turns(over('crying', 'heave')) >= 7); for (const mood of ['hurt', 'afraid']) assert.ok(turns(over(mood, 'quiver', 0, 4)) >= 7, mood);
  const lids = over('relieved', 'droop'); assert.ok(Math.max(...lids) > 1.7); near(lids.at(-1), 0.45, 1e-9);
  const { of } = readModel(person()).moods, glad = ['happy', 'hopeful', 'proud', 'curious', 'relieved', 'laughing']; for (const [name, { set }] of Object.entries(of)) assert.equal((set.grin ?? 0) > 0.3, glad.includes(name), `${name} smiles or does not`); for (const name of glad) assert.equal(of[name].set.frown ?? 0, 0);
});

test('no hair grows down over the face', () => {
  const front = frontOfDrawn(skinOf(drawnFace(person({ hair: 'none' }), {}), 'blush'));
  for (const hair of PERSON_HAIR.filter((h) => h !== 'none')) { const { points } = skinOf(drawnFace(person({ hair }), {}), 'hair'); for (let i = 0; i < points.length; i += 3) { const [x, y, z] = points.slice(i, i + 3); if (Math.abs(x) < 0.07 && y < 1.46 && y > 1.32 && z > 0) assert.ok(z < front(x, y), `${hair} at ${[x, y, z]}, the face at ${front(x, y)}`); } }
});

test('its feet are on what it walks and stands on, and not in it', () => {
  const floor = { name: 'floor', size: [20, 0.02, 20], at: [0, -0.02, 0] }, box = { paints: { wood: '#9a6b43' }, parts: [{ box: [0.8, 0.3, 0.8], at: [0, 0.15, 0], paint: 'wood' }] }, models = { p: person(), box };
  const said = (cast, props, acts) => { const plan = planScene3d({ seconds: 8, models, cast: [{ name: 'ana', model: 'p', ...cast }], props: [floor, ...props], acts: acts.map((a) => ({ who: 'ana', ...a })), shots: [{ at: 0, on: 'ana', follow: true }] }); return { stands: poseAt(plan, 0).cast.ana.at[1], sinks: checkScene3d(buildScene3d(plan, models), { metres: 1 }).findings.filter((f) => f.critic === 'sinks').map((f) => f.message) }; };
  for (const to of [[2, 0, 0], [-2, 0, -2], [0, 0, 2], [1.5, 0, -1.5], [0.6, 0, 0.6]]) assert.deepEqual(said({}, [], [{ at: 0.5, to, by: 'walk' }, { at: 4.4, turn: 0 }]).sinks, [], `to ${to}`);
  const onBox = said({ at: { on: 'box' } }, [{ name: 'box', model: 'box', at: [0, 0, 0] }], []); near(onBox.stands, 0.3, 1e-6, 'on the box'); assert.deepEqual(onBox.sinks, []);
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

test('a hat put on in words sits on the hair, up on a bun, and goes down with the head', () => {
  const hat = { unit: 0.01, paints: { felt: '#445566' }, parts: [{ turned: [[0, 12], [10.5, 12], [11, 0], [17, -1], [17, 0], [11.6, 1.4], [11, 13], [0, 13]], paint: 'felt' }] };
  for (const hair of PERSON_HAIR) {
    const models = { p: person({ hair }), hat }, plan = planScene3d({ seconds: 6, models, cast: [{ name: 'ana', model: 'p' }], props: [{ name: 'hat', model: 'hat', at: { on: 'ana' } }], acts: [{ who: 'ana', at: 1, mood: 'sad' }], shots: [{ at: 0, on: 'ana' }] }), at = (t) => poseAt(plan, t).props.hat.at;
    assert.ok(hair === 'bun' ? at(0)[1] > 1.6 && at(0)[1] < 1.62 : at(0)[1] > 1.51 && at(0)[1] < 1.56, `${hair}: ${at(0)[1]}`); assert.ok(at(5.5)[1] < at(0)[1] - 0.03 && at(5.5)[2] > at(0)[2] + 0.1, `${hair}: down and forward`);
    assert.deepEqual(checkScene3d(buildScene3d(plan, models), { metres: 1 }).findings.map((f) => f.message), [], hair);
  }
});

test('what is put on the head in words, on any side of it, stays there as a feeling takes the head down', () => {
  const pin = { paints: { blue: '#3355cc' }, parts: [{ ball: 0.01, paint: 'blue' }] }, models = { p: person(), pin }, sides = ['top', 'front', 'back', 'left', 'right'];
  models.p.paints.gold = { colour: '#d8b04a' }; models.p.parts.push({ name: 'head', parts: [{ ball: 1, at: [0, 28, 6], paint: 'gold' }] });
  const plan = planScene3d({ seconds: 6, models, cast: [{ name: 'ana', model: 'p', idle: 0 }], props: sides.map((side) => ({ name: `pin ${side}`, model: 'pin', at: { on: 'ana', part: 'head', side } })), acts: [{ who: 'ana', at: 1, mood: 'sad' }], shots: [{ at: 0, on: 'ana' }] }), built = buildScene3d(plan, models);
  const from = (t) => { const drawn = drawScene3d(built, t), all = (paint) => built.objects.filter((o) => o.paint.endsWith(`/${paint}`)).map((o) => drawn.at[o.name].slice(9)), eye = all('white')[0], gaps = (paint) => all(paint).map((at) => Math.hypot(...at.map((v, i) => v - eye[i]))); return { pins: gaps('blue'), own: gaps('gold')[0], eye }; };
  const [was, is] = [from(0.5), from(5.5)]; assert.ok(is.eye[1] < was.eye[1] - 0.03, 'the head goes down'); assert.equal(is.pins.length, 5); is.pins.forEach((gap, i) => near(gap, was.pins[i], 1e-3, `on the ${sides[i]} of it, and with it`));
  assert.ok(Math.abs(is.own - was.own) > 0.03, 'a part of one\'s own named head does not, as the guide says: put it there in words');
});

test('what the guide says in passing is so: a feeling of one\'s own, one brow, tears by hand, a part on an arm and at the wrist, a camera that stays', () => {
  const ana = person({ hair: 'none' }), models = { p: ana }; ana.moods.of.shy = { set: { droop: 0.5, grin: 0.3, tip: 0.5, nod: 0.3 } }; ana.paints.gold = { colour: '#d8b04a' }; ana.paints.red = { colour: '#c03030' };
  ana.parts.push({ name: 'arm left lower', parts: [{ ball: 1, at: [0, 10, 5], paint: 'gold' }] }, { name: 'hand left', parts: [{ ball: 1, at: [0, 0, 4], paint: 'red' }] });
  const shoot = (acts, shot = {}) => planScene3d({ seconds: 8, models, cast: [{ name: 'ana', model: 'p', idle: 0 }], acts: [{ at: 0, look: 'ahead' }, ...acts].map((a) => ({ who: 'ana', ...a })), shots: [{ at: 0, on: 'ana', ...shot }] });
  const { tears: _, ...shy } = poseAt(shoot([{ at: 1, mood: 'shy' }]), 5).cast.ana.dials; for (const [dial, v] of Object.entries(shy)) assert.equal(v, ana.moods.of.shy.set[dial] ?? 0, dial);
  const brows = (set) => { const all = row('brow', set).map((p) => p.at); return [all[5][1], all[16][1]]; }, [left, right] = brows({ quirk: 1 }).map((y, i) => y - brows({})[i]); assert.ok(left > 1 && right <= 0, `one up ${left}, the other not ${right}`);
  const plan = shoot([{ at: 1, set: { tears: 1, fall: 1 } }, { at: 4, set: { tears: 0 } }]), built = buildScene3d(plan, models), seen = (t) => tearsIn(built, drawScene3d(built, t)).length; assert.deepEqual([0.5, 3, 6].map(seen), [0, 30, 0]);
  const wave = buildScene3d(shoot([{ at: 1, gesture: 'wave', hand: 'left' }]), models), at = (t) => { const drawn = drawScene3d(wave, t), of = (paint) => wave.objects.filter((o) => o.paint.endsWith(`/${paint}`)).map((o) => drawn.at[o.name].slice(9)), [gold] = of('gold'), [red] = of('red'), far = (a) => (b) => Math.hypot(...a.map((v, i) => v - b[i])); return { gold, red, arm: of('rib').map(far(gold)), wrist: Math.min(...of('rib').map(far(red))) }; };
  const [down, up] = [at(0.5), at(2)], cuff = down.arm.indexOf(Math.min(...down.arm)); assert.ok(up.gold[1] > down.gold[1] + 0.1 && up.red[1] > down.red[1] + 0.2, 'the arm goes up'); near(up.arm[cuff], down.arm[cuff], 1e-3, 'as far from its cuff as before'); near(up.wrist, down.wrist, 0.012, 'and at the wrist');
  const face = { on: 'ana.face', size: 'close', from: 'front' }, cut = (mood, more) => shoot([{ at: 1, mood }], { ...face, ...more }).findings.filter((f) => ['cut-off', 'off-frame'].includes(f.critic)).length;
  for (const mood of ['sad', 'tired']) { assert.ok(cut(mood) > 0, `${mood}: a camera that stays`); assert.equal(cut(mood, { follow: true }), 0, `${mood}: one that follows`); }
});

test('the guide\'s own scene is planned with nothing to say, and what it says of a person is so', () => {
  const guide = readFileSync(new URL('../src/kits3d/README.md', import.meta.url), 'utf8'), code = guide.match(/```js\n([\s\S]*?)```/)[1].replace(/^import .*$/gm, '');
  const { plan, models } = new Function('person', 'planScene3d', 'buildScene3d', 'drawScene3d', `${code}; return { plan, models };`)(person, planScene3d, buildScene3d, drawScene3d);
  assert.deepEqual(plan.findings, []); assert.equal(readModel(models.ana).solids.filter((s) => s.kind === 'skin').length, 11); assert.equal(SOFT_LIMITS.skins, 12); assert.match(guide, /11 of the 12 skins/);
  for (const name of [...PERSON_MOODS, ...PERSON_HAIR]) assert.ok(guide.includes(name), `the guide names ${name}`);
});
