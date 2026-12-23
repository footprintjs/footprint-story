// Places in words: on a thing, on a side or a part of it, or beside it; and what stands on a thing goes along with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { runScene3dFlow } from '../scene3dflow.js';
import { RUNS } from './scene3d-scenes.js';
import { MODELS } from './support/roomScenes.js';

const paints = { p: { colour: '#888888' } }, one = (...parts) => ({ paints, parts }), box = (size, at, more = {}) => ({ box: size, at, paint: 'p', ...more });
const board = one(box([0.4, 0.05, 0.4], [0, 0.025, 0]));
const models = {
  table: one(box([1.4, 0.04, 0.8], [0, 0.72, 0], { name: 'top' }), box([0.1, 0.7, 0.1], [0, 0.35, 0], { name: 'leg' })),
  book: one(box([0.2, 0.03, 0.28], [0, 0.015, 0])),
  phone: one(box([0.07, 0.008, 0.15], [0, 0.004, 0])),
  cup: one({ turned: [[0, 0], [0.04, 0], [0.05, 0.1], [0.045, 0.1], [0.035, 0.01], [0, 0.01]], paint: 'p' }),
  chair: one(box([0.45, 0.04, 0.45], [0, 0.45, 0], { name: 'seat' }), box([0.45, 0.5, 0.04], [0, 0.71, -0.205], { name: 'back' })),
  chest: { ...one(box([0.6, 0.02, 0.5], [0, 0.61, 0], { name: 'lid' }), box([0.5, 0.02, 0.4], [0, 0.3, 0.02], { name: 'drawer', moves: [{ by: 'open', at: [0, 0.3, 0.42] }] })), dials: { open: 0 } },
  roof: one(box([1, 0.1, 1], [0, 0.5, 0], { name: 'slope', turn: [30, 0, 0] })),
  ball: one({ ball: 0.1, at: [0, 0.1, 0], paint: 'p' }), mist: MODELS.mist, board,
};
const prop = (name, at, more = {}) => ({ name, model: name.replace(/\d+$/, ''), ...(at ? { at } : {}), ...more });
const scene = (props, acts = [], more = {}) => ({ seconds: 6, models: Object.fromEntries([...new Set(props.map((p) => p.model))].map((m) => [m, models[m]])), props, acts, shots: [{ at: 0, on: props[0].name }], ...more });
const near = (a, b, why, by = 2e-4) => { assert.equal(a.length, b.length); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${why}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`)); };
const plan = (...a) => planScene3d(scene(...a)), at = (p, name, t = 0) => poseAt(p, t).props[name];
const said = (...a) => { try { plan(...a); } catch (e) { return e.message; } return null; };

const PLACED = {
  'on top, in the middle': [[prop('table'), prop('book', { on: 'table' })], [0, 0.74, 0]],
  'so far to its right and to its front': [[prop('table'), prop('book', { on: 'table', off: [0.4, -0.1] })], [0.4, 0.74, -0.1]],
  'a table that stands elsewhere': [[prop('table', [2, 0, 1]), prop('book', { on: 'table', off: [0.4, 0] })], [2.4, 0.74, 1]],
  'the right of a table that is turned is its own': [[prop('table', [0, 0, 0], { turn: 90 }), prop('book', { on: 'table', off: [0.4, 0.1] })], [0.1, 0.74, -0.4]],
  'a pile': [[prop('table'), prop('book1', { on: 'table' }), prop('book2', { on: 'book1' }), prop('phone', { on: 'book2' })], [0, 0.8, 0]],
  'told before what it is on': [[prop('phone', { on: 'book' }), prop('book', { on: 'table' }), prop('table')], [0, 0.77, 0], 'phone'],
  'on the seat of a chair, and not on its back': [[prop('chair'), prop('phone', { on: 'chair', part: 'seat' })], [0, 0.47, 0]],
  'what is over the middle of it holds it, and not the box round it': [[prop('chair'), prop('phone', { on: 'chair' })], [0, 0.47, 0]],
  'a thing as big as another': [[prop('table', [0, 0, 0], { size: [0.7, 0.37, 0.4] }), prop('book', { on: 'table' }, { size: [0.4, 0.06, 0.56] })], [0, 0.37, 0]],
  'in the bottom of a cup': [[prop('cup'), prop('phone', { on: 'cup' }, { size: [0.02, 0.005, 0.02] })], [0, 0.01, 0]],
  'on the front': [[prop('chest'), prop('phone', { on: 'chest', part: 'lid', side: 'front' })], [0, 0.606, 0.325]],
  'on the right': [[prop('chest'), prop('phone', { on: 'chest', part: 'lid', side: 'right' })], [0.375, 0.606, 0]],
  'on the left': [[prop('chest'), prop('phone', { on: 'chest', part: 'lid', side: 'left' })], [-0.375, 0.606, 0]],
  'on the back': [[prop('chest'), prop('phone', { on: 'chest', part: 'lid', side: 'back' })], [0, 0.606, -0.325]],
  'on the front, to its right and up': [[prop('board', [0, 0, 0], { size: [1, 1, 0.1] }), prop('phone', { on: 'board', side: 'front', off: [0.2, 0.3] })], [0.2, 0.796, 0.125]],
  'on the left, to its right and up: its right is that of one who looks at it': [[prop('board', [0, 0, 0], { size: [0.1, 1, 1] }), prop('phone', { on: 'board', side: 'left', off: [0.2, 0.3] })], [-0.125, 0.796, 0.2]],
  'beside it, a quarter of its own width off': [[prop('table'), prop('book', { beside: 'table' })], [0.85, 0, 0]],
  'beside it on the left': [[prop('table'), prop('book', { beside: 'table', side: 'left' })], [-0.85, 0, 0]],
  'in front of it, and how far': [[prop('table'), prop('book', { beside: 'table', side: 'front', gap: 0.1 })], [0, 0, 0.64]],
  'behind it': [[prop('table'), prop('book', { beside: 'table', side: 'back', gap: 0 })], [0, 0, -0.54]],
  'beside what stands on a table is on the table': [[prop('table'), prop('book', { on: 'table' }), prop('cup', { beside: 'book', gap: 0.05 })], [0.2, 0.74, 0], 'cup'],
  'beside what stands on a step is on the ground, when that is no longer under it': [[prop('board', [0, 0.3, 0]), prop('book', { beside: 'board', gap: 0.1 })], [0.4, 0.3, 0]],
};
for (const [name, [props, place, who = props.at(-1).name]] of Object.entries(PLACED)) test(`words: ${name}`, () => {
  const p = plan(props); near(at(p, who).at, place, name);
  assert.deepEqual(checkScene3d(buildScene3d(p, models), { metres: 1, times: [0] }).findings.filter((f) => f.thing === who && !(f.critic === 'floats' && place[1] === 0.3)).map((f) => f.message), [], 'it touches what it is on, and is not in it');
});

test('on a side, it faces out and leans as the surface does', () => {
  const p = plan([prop('chest', [0, 0, 0], { turn: 20 }), prop('phone', { on: 'chest', part: 'lid', side: 'right' })]), pose = at(p, 'phone');
  assert.ok(Math.abs(pose.turn - 110) < 0.02, `${pose.turn}`); assert.equal(pose.tilt, 0);
  const slope = at(plan([prop('roof'), prop('phone', { on: 'roof', part: 'slope', side: 'front' })]), 'phone');
  assert.ok(Math.abs(slope.turn) < 0.02 && Math.abs(slope.tilt) > 20, JSON.stringify(slope));
});

test('its turn is told from what it is on, and kept as that turns', () => {
  const p = plan([prop('table', [0, 0, 0], { turn: 30 }), prop('book', { on: 'table' }, { turn: 15 })], [{ who: 'table', at: 1, turn: 90, seconds: 1 }]);
  assert.deepEqual([at(p, 'book').turn, at(p, 'book', 3).turn], [45, 105]);
});

test('what stands on a thing goes along with it: moved, turned, tipped, and in a drawer that opens', () => {
  const p = plan([prop('table'), prop('book', { on: 'table', off: [0.5, 0] }), prop('phone', { on: 'book' })], [{ who: 'table', at: 1, to: [1, 0, 2], seconds: 1 }, { who: 'table', at: 3, turn: 90, seconds: 1 }]);
  near(at(p, 'phone', 2.5).at, [1.5, 0.77, 2], 'moved'); near(at(p, 'phone', 5).at, [1, 0.77, 1.5], 'turned');
  const q = plan([prop('board'), prop('cup', { on: 'board', off: [0, 0.15] })], [{ who: 'board', at: 1, tilt: 30, seconds: 1 }]), c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
  near(at(q, 'cup', 3).at, [0, 0.025 + 0.025 * c - 0.15 * s, 0.025 * s + 0.15 * c], 'tipped about the middle of the board'); assert.ok(Math.abs(at(q, 'cup', 3).tilt - 30) < 0.02);
  const r = plan([prop('chest'), prop('phone', { on: 'chest', part: 'drawer' })], [{ who: 'chest', at: 1, set: { open: 1 }, seconds: 1 }]);
  near(at(r, 'phone', 3).at.map((v, i) => v - at(r, 'phone').at[i]), [0, 0, 0.4], 'in its drawer');
});

test('it gets on, goes along, and gets off; and where it stood is no more its place', () => {
  const acts = [{ who: 'book', at: 1, to: { on: 'table' }, by: 'leap', seconds: 0.5 }, { who: 'table', at: 2, to: [2, 0, 0], seconds: 0.5 }, { who: 'book', at: 3, to: { beside: 'table', gap: 0.1 }, by: 'hop', seconds: 1 }, { who: 'table', at: 5, to: [0, 0, 0], seconds: 0.5 }], p = plan([prop('table'), prop('book', [0, 0, 2])], acts);
  near(at(p, 'book', 1.6).at, [0, 0.74, 0], 'on it'); near(at(p, 'book', 2.8).at, [2, 0.74, 0], 'along with it'); near(at(p, 'book', 4.9).at, [2.9, 0, 0], 'off it'); near(at(p, 'book', 6).at, [2.9, 0, 0], 'and left there');
  assert.deepEqual(p.placed.map(({ who, on, side, told }) => [who, on, side, told]), [['book', 'table', 'top', 'acts[0].to'], ['book', null, null, 'acts[2].to']]);
});

test('from one place on a thing to another on it, while that is on its way', () => {
  const p = plan([prop('table'), prop('book', { on: 'table', off: [-0.5, 0] })], [{ who: 'table', at: 1, to: [0, 0, 2], seconds: 2 }, { who: 'book', at: 1.5, to: { on: 'table', off: [0.5, 0] }, seconds: 1 }]);
  near(at(p, 'book', 5).at, [0.5, 0.74, 2], 'there'); near([at(p, 'book', 2).at[0]], [0], 'half way across at half the time', 0.02);
});

test('beside a thing that is on its way is where that comes to rest', () => {
  const to = [{ who: 'table', at: 1, to: [2, 0, 0], seconds: 2 }, { who: 'book', at: 1, to: { beside: 'table', gap: 0.1 }, seconds: 0.5 }];
  near(at(plan([prop('table'), prop('book', [0, 0, 2])], to), 'book', 6).at, [2.9, 0, 0], 'on the ground');
  // on a tray that itself goes on while they are put there
  const p = plan([prop('table'), prop('book', [0, 0, 2]), prop('cup', [0, 0, 3])], [{ who: 'table', at: 0, to: [2, 0, 0], seconds: 4 }, { who: 'book', at: 1, to: { on: 'table' }, by: 'leap', seconds: 2 }, { who: 'cup', at: 1, to: { beside: 'book', gap: 0.05 }, by: 'leap', seconds: 1 }]);
  near(at(p, 'cup', 6).at, [2.2, 0.74, 0], 'on the table, beside the book'); near(at(p, 'book', 6).at, [2, 0.74, 0], 'the book');
});

test('a landing that is cut short is no place it had', () => {
  const p = plan([prop('table'), prop('book', [0, 0, 2])], [{ who: 'book', at: 1, to: { on: 'table' }, seconds: 2 }, { who: 'book', at: 2, to: [0, 0, 3], seconds: 1 }]);
  assert.deepEqual(p.placed, []); near(at(p, 'book', 5).at, [0, 0, 3], 'where it was told to go then');
});

test('how long it takes: as its longest side is long, three seconds at the most; and to a point in numbers as before', () => {
  const far = (to, more = {}, from) => { const m = plan([prop('table', [4, 0, 0]), prop('phone', from)], [{ who: 'phone', at: 0, to, ...more }]).moves.phone.places[0]; return [m.seconds, m.hops]; };
  assert.deepEqual(far({ on: 'table' }), [3, 0]); assert.deepEqual(far({ on: 'table' }, { by: 'hop' }), [3, 7]); assert.deepEqual(far({ on: 'table' }, { seconds: 1, by: 'hop' }), [1, 2]);
  assert.deepEqual(far([0, 0, 0.1], {}, { on: 'table' }), [3, 0], 'as it gets off'); assert.equal(far([0, 0, 0.0176])[0], 2, 'by its height');
});

test('one of the cast carries what is on it: as it walks, and with the nod of its head where it is drawn', () => {
  const s = { seconds: 6, models: { robot: MODELS.robot, cup: models.cup, book: models.book }, cast: [{ name: 'robot', model: 'robot' }], props: [prop('cup', { on: 'robot', part: 'head' }), prop('book', { beside: 'robot' })],
    acts: [{ who: 'robot', at: 0.5, gesture: 'nod' }, { who: 'robot', at: 2, to: [1, 0, 0], by: 'walk' }], shots: [{ at: 0, on: 'robot' }] }, p = planScene3d(s), built = buildScene3d(p, s.models);
  near(at(p, 'cup', 6).at.map((v, i) => v - at(p, 'cup').at[i]), [1, 0, 0], 'it has walked'); near(at(p, 'book', 6).at, at(p, 'book').at, 'what was beside it stays');
  const own = (name) => built.objects.find((o) => o.thing === name && (name === 'cup' || o.name.includes(' head/'))).name, [cup, head] = [own('cup'), own('robot')], apart = (t) => { const { at: now } = drawScene3d(built, t); return Math.hypot(...[9, 10, 11].map((i) => now[cup][i] - now[head][i])); }, tipped = (t) => drawScene3d(built, t).at[cup][5];
  const first = apart(0); let most = 0;
  for (let t = 0; t < 6; t += 0.05) { assert.ok(Math.abs(apart(t) - first) < 1e-3, `${t}: ${apart(t)} from its head, and not ${first}`); most = Math.max(most, Math.abs(tipped(t))); }
  assert.ok(most > 0.03, `it tips as the head does: ${most}`);
});

test('a scene with no models yet: words go by the size of each', () => {
  const p = planScene3d({ seconds: 3, cast: [{ name: 'ana' }], props: [{ name: 'desk', at: { beside: 'ana', side: 'front', gap: 0.2 }, size: [1, 0.7, 0.5] }, { name: 'card', at: { on: 'desk' }, size: [0.3, 0.2, 0.02] }], shots: [{ at: 0, on: 'ana' }] });
  near(at(p, 'card').at, [0, 0.7, 0.77], 'the card on the desk before ana', 1e-3);
});

const REFUSED = {
  'a thing that is not there': [[prop('table'), prop('book', { on: 'tabel' })], /props\[1\]\.at\.on "tabel" is not in the scene \(it has "table"\)/],
  'itself': [[prop('table'), prop('book', { on: 'book' })], /props\[1\]\.at\.on is itself: name something else/],
  'a ring': [[prop('book1', { on: 'book2' }), prop('book2', { on: 'book1' })], /goes round in a ring: where "book\d" is waits for where "book\d" is/],
  'past the edge': [[prop('table'), prop('book', { on: 'table', off: [0.9, 0] })], /props\[1\]\.at is past the edge of "table", which goes from -0\.7 to 0\.7 across and from -0\.4 to 0\.4 deep/],
  'no such part': [[prop('table'), prop('book', { on: 'table', part: 'lid' })], /props\[1\]\.at has a part "lid", and "table" has "top", "leg"/],
  'no such side': [[prop('table'), prop('book', { on: 'table', side: 'above' })], /props\[1\]\.at\.side must be 'top' or 'front' or 'back' or 'left' or 'right'/],
  'on top of beside': [[prop('table'), prop('book', { beside: 'table', side: 'top' })], /props\[1\]\.at\.side must be 'front' or 'back' or 'left' or 'right'/],
  'both': [[prop('table'), prop('book', { on: 'table', beside: 'table' })], /one of the two/],
  'neither': [[prop('table'), prop('book', { side: 'left' })], /props\[1\]\.at must be three numbers \[x, y, z\], or a place in words such as/],
  'a word it does not know': [[prop('table'), prop('book', { on: 'table', gap: 1 })], /gap/],
  'off that is no two numbers': [[prop('table'), prop('book', { on: 'table', off: [1] })], /props\[1\]\.at\.off must be two numbers: how far to its right, and to its front or up its side/],
  'a gap below 0': [[prop('table'), prop('book', { beside: 'table', gap: -1 })], /props\[1\]\.at\.gap/],
  'a turn, on a side': [[prop('chest'), prop('phone', { on: 'chest', side: 'front' }, { turn: 20 })], /props\[1\]\.turn/],
  'beside what hangs on a side': [[prop('chest'), prop('phone', { on: 'chest', part: 'lid', side: 'front' }), prop('book', { beside: 'phone' })], /props\[2\]\.at\.beside is "phone", which is on the front of "chest": there is nothing beside it to stand on\. Say \{on: "chest", side: 'front', off: \[…\]\}/],
  'mist': [[prop('mist'), prop('book', { on: 'mist' })], /props\[1\]\.at "mist" is light or mist, and holds nothing/],
  'an act to nowhere': [[prop('table'), prop('book')], /acts\[0\]\.to\.on "x" is not in the scene/, [{ who: 'book', at: 1, to: { on: 'x' } }]],
};
for (const [name, [props, why, acts = []]] of Object.entries(REFUSED)) test(`refused, in words: ${name}`, () => assert.match(said(props, acts) ?? 'nothing said', why));

test('the plan is plain data, the same each time, and the flow makes the same one', async () => {
  const s = scene([prop('table'), prop('book', { on: 'table' }), prop('cup', { beside: 'book' })], [{ who: 'cup', at: 1, to: { on: 'book' }, by: 'hop' }, { who: 'table', at: 2, to: [1, 0, 0] }]), a = planScene3d(s);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(planScene3d(s))));
  assert.deepEqual(JSON.parse(JSON.stringify(poseAt(JSON.parse(JSON.stringify(a)), 3))), JSON.parse(JSON.stringify(poseAt(a, 3))));
  assert.deepEqual((await runScene3dFlow(s)).plan, a);
  assert.ok(a.props.every((p) => p.at.every(Number.isFinite) && p.spot === undefined));
});

test('as it gets off, no frame shows it where it was before: a moment is one moment, however it is rounded', () => {
  const s = scene([prop('table'), prop('book', { on: 'table' })], [{ who: 'table', at: 0.3, to: [2, 0, 0], seconds: 0.7 }, { who: 'book', at: 1.75, to: [-1, 0, 0], seconds: 0.7 }]), built = buildScene3d(planScene3d(s), models), [name] = built.objects.filter((o) => o.thing === 'book').map((o) => o.name);
  for (const t of [1.75 - 5e-15, 1.75 - 1e-7, 1.74996, 1.75, 1.75004, 1.75 + 1e-7]) assert.ok(Math.abs(drawScene3d(built, t).at[name][9] - 2) < 1e-3, `${t}: ${drawScene3d(built, t).at[name][9]}`);
});

// Each thing asks what it is on where that was and where it is, and so on down: asked anew every time, this pile takes 2^64 steps and the test never ends.
test('a pile as high as a scene may be is planned, posed and drawn, and goes along with its lowest', { timeout: 60_000 }, () => {
  const n = 64, props = Array.from({ length: n }, (_, i) => ({ name: `b${i}`, model: 'board', at: i ? { on: `b${i - 1}` } : [0, 0, 0] }));
  const p = planScene3d({ seconds: 4, models: { board }, props, acts: [{ who: 'b0', at: 1, to: [1, 0, 0], seconds: 1 }], shots: [{ at: 0, on: 'b63' }] }), top = (t) => poseAt(p, t).props.b63.at;
  assert.deepEqual(top(0), [0, 3.15, 0]);
  assert.deepEqual(top(3), [1, 3.15, 0]);
  const built = buildScene3d(p, { board }), [name] = built.objects.filter((o) => o.thing === 'b63').map((o) => o.name), drawn = (t) => drawScene3d(built, t).at[name].slice(9);
  assert.ok(Math.hypot(...drawn(3).map((v, i) => v - drawn(0)[i] - [1, 0, 0][i])) < 1e-3);
});
