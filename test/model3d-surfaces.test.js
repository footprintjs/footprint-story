// Pictures on a sheet and holes in a part: read with every problem at once, and told to a renderer frame by frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { modelProblems, readModel } from '../model3d.js';
import { buildScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { pointIn } from '../src/model3d/matrix.js';

const near = (a, b, why, by = 1e-4) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < by, `${why ?? ''} ${a} is not ${b}`));
const said = (model) => modelProblems(model).map((p) => `${p.at}: ${p.message}`);
/** A laptop in centimetres: a deck a hole can open in, the board under it, and a screen. */
const laptop = (more = {}) => ({
  unit: 0.01, dials: { open: 0, page: 0, on: 1 },
  paints: { deck: { colour: '#8a94a6' }, board: { colour: '#0b3d2e' }, rim: { colour: '#5fe3ff', glow: 4, lit: { open: 2 } }, wave: { picture: { of: ['wave 1', 'wave 2', 'wave 3'], rate: 2 }, colour: '#000000', lit: { on: 1.5 } }, pages: { picture: { of: ['a', 'b'], by: 'page' } }, logo: { picture: 'logo' } },
  parts: [
    { parts: [{ box: [30, 1, 20], paint: 'deck' }, { box: [2, 1, 2], at: [5, 1, 0], paint: 'deck', name: 'key', moves: [{ by: 'open', at: [5, 3, 0] }] }], at: [0, 2, 0], name: 'deck', hole: { at: [1, 0.5, 2], r: 0, edge: 'rim', wide: 0.5 }, moves: [{ by: 'open', hole: 12 }] },
    { box: [28, 0.4, 18], at: [0, 1, 0], paint: 'board' },
    { sheet: [28, 16], round: 1, at: [0, 11, -10], paint: 'wave' }, { sheet: [4, 4], at: [0, 11, -10.2], turn: [0, 180, 0], paint: 'logo' }, { sheet: [4, 4], at: [20, 0, 0], paint: 'pages' },
  ], ...more });
const filmed = (models, { size, acts = [], ...prop } = {}) => { const plan = planScene3d({ seconds: 6, models, props: [{ name: 'it', model: 'laptop', ...prop, ...(size ? { size } : {}) }], acts, shots: [{ at: 0, on: 'it' }] }); return buildScene3d(plan, models); };
const named = (built, part, paint) => built.objects.find((o) => o.name.includes(part) && o.paint.endsWith(paint)).name;

test('a sheet is a flat side facing the front, as big as it says, its corners never rounder than it is', () => {
  const { size, solids } = readModel({ paints: { p: { picture: 'poster' }, plain: '#ff0000' }, parts: [{ sheet: [4, 2], round: 9, at: [0, 1, 0], paint: 'p' }, { sheet: [4, 2], at: [0, 1, 0], paint: 'plain' }] });
  near(size, [4, 2, 0], 'flat', 1e-5);
  assert.deepEqual(solids.map(({ kind, size: s, round }) => [kind, s, round]), [['sheet', [4, 2], 1], ['sheet', [4, 2], 0]]);
});

test('a picture and a hole say what is wrong with them, where it is written', () => {
  const box = { box: [1, 1, 1], paint: 'plain' }, paints = { plain: '#ff0000', p: { picture: 'poster' } }, one = (part, more = {}) => said({ paints, dials: { a: 0 }, parts: [part], ...more });
  const cases = [
    [one({ box: [1, 1, 1], paint: 'p' }), /^parts\[0\]\.paint: "p" is a picture, and a picture goes on a sheet: \{sheet: \[width, height\], paint: 'p'\}/],
    [one(box, { paints: { plain: { picture: '../wave.png' } } }), /^paints\.plain\.picture: must be a short name/],
    [one(box, { paints: { plain: { picture: { of: [] } } } }), /^paints\.plain\.picture: must be a picture's name, or \{of: 1 to 2000 names, by, rate\}/],
    [one(box, { paints: { plain: { picture: { of: ['a', 7] } } } }), /^paints\.plain\.picture\.of\[1\]: must be a short name/],
    [one(box, { paints: { plain: { picture: { of: ['a'], by: 'lid', rate: 0 } } } }), /^paints\.plain\.picture\.by: "lid" is not a dial/],
    [one(box, { paints: { plain: { picture: { of: ['a'], rate: 0 } } } }), /^paints\.plain\.picture\.rate: /],
    ...[7, null, ['a', 'b']].map((picture) => [one(box, { paints: { plain: { picture } } }), /^paints\.plain\.picture: must be a picture's name, or \{of: /]),
    [one(box, { paints: { plain: { picture: { of: new Array(2) } } } }), /^paints\.plain\.picture\.of\[1\]: must be a short name/],
    [one(box, { paints: { plain: { picture: 'a', pattern: { kind: 'wood' } } } }), /^paints\.plain\.pattern: is given with a picture/],
    [one(box, { paints: { plain: { metal: 1 } } }), /^paints\.plain\.colour: must be a colour/],
    [one({ sheet: [1, 0], paint: 'p' }), /^parts\[0\]\.sheet\[1\]: /],
    [one({ ...box, hole: 3 }), /^parts\[0\]\.hole: /],
    [one({ ...box, hole: {} }), /^parts\[0\]\.hole\.r: /],
    [one({ ...box, hole: { r: -1 } }), /^parts\[0\]\.hole\.r: /],
    [one({ ...box, hole: { r: 1, edge: 'gold', wide: 1 } }), /^parts\[0\]\.hole\.edge: "gold" is not one of the model's paints/],
    [one({ ...box, hole: { r: 1, edge: 'p', wide: 1 } }), /^parts\[0\]\.hole\.edge: "p" is a picture, and a rim is a colour/],
    [one({ ...box, hole: { r: 1, edge: 'plain' } }), /^parts\[0\]\.hole: has a rim when it has both/],
    [one({ ...box, hole: { r: 1, wide: 1 } }), /^parts\[0\]\.hole: has a rim when it has both/],
    [one({ ...box, moves: [{ by: 'a', hole: 2 }] }), /^parts\[0\]\.moves\[0\]\.hole: moves a hole the part does not have/],
    [one({ parts: [{ parts: [{ ...box, hole: { r: 1 } }] }], hole: { r: 1 } }), /^parts\[0\]\.parts\[0\]\.parts\[0\]\.hole: is in a group that has a hole already/],
  ];
  for (const [found, wanted] of cases) assert.ok(found.some((x) => wanted.test(x)), `${wanted} in\n${found.join('\n') || 'nothing'}`);
  assert.deepEqual(said(laptop()), []);
});

test('a renderer is told which pictures a scene shows, and which one each sheet has come to', () => {
  const built = filmed({ laptop: laptop() }, { acts: [{ who: 'it', at: 2, set: { page: 1 }, seconds: 1 }] }), on = (t, paint) => { const f = drawScene3d(built, t); return f.pictured[named(built, '', paint)]; };
  assert.deepEqual(built.pictures, ['a', 'b', 'logo', 'wave 1', 'wave 2', 'wave 3']);
  assert.deepEqual([0, 0.49, 0.5, 1, 1.5, 2.9, 3].map((t) => on(t, 'wave')), ['wave 1', 'wave 1', 'wave 2', 'wave 3', 'wave 1', 'wave 3', 'wave 1'], 'time goes round them');
  assert.deepEqual([0, 2.5, 3, 5].map((t) => on(t, 'pages')), ['a', 'a', 'b', 'b'], 'a dial stops at the last');
  assert.equal(on(3, 'logo'), 'logo');
  assert.equal(drawScene3d(built, 0).lit[named(built, '', 'wave')], 1.5, 'it is lit by a dial as any paint is');
  assert.equal(built.paints['laptop/logo'].colour, '#ffffff', 'white shows where it is clear');
  assert.equal(Object.keys(drawScene3d(built, 0).pictured).length, 3, 'and nothing else is pictured');
});

test('a picture is on every frame it is for, though a pose rounds its numbers', () => {
  const of = Array.from({ length: 50 }, (_, i) => `p${i}`), film = (rate, more = {}) => { const model = laptop({ parts: [{ sheet: [1, 1], paint: 'wave' }] }); model.paints.wave = { picture: { of, rate, ...more } }; return model; };
  const shows = (built, t) => Object.values(drawScene3d(built, t).pictured)[0];
  for (const [fps, rate] of [[24, 24], [30, 30], [60, 60], [30, 12], [24, 12], [60, 24], [30, 25]]) {
    const built = filmed({ laptop: film(rate) });
    for (let k = 0; k < 6 * fps; k++) assert.equal(shows(built, k / fps), of[Math.floor(k * rate / fps) % 50], `frame ${k} at ${fps} a second, ${rate} pictures a second`);
  }
  for (const rate of [3, 7, 12]) for (let i = 0; i <= rate; i++) assert.equal(shows(filmed({ laptop: film(rate, { by: 'open' }) }, { set: { open: i / rate } }), 0), of[i], `a dial resting at ${i}/${rate}`);
});

test('a hole is in everything of its part and in nothing else, and grows with its dial, a ball in the scene however it stands', () => {
  const models = { laptop: laptop() }, acts = [{ who: 'it', at: 1, set: { open: 1 }, seconds: 1 }], built = filmed(models, { at: [1, 0.5, 2], turn: 90, acts });
  const holed = built.objects.filter((o) => o.hole);
  assert.deepEqual(holed.map((o) => [o.paint, o.hole]), [['laptop/deck', { edge: 'laptop/rim' }], ['laptop/deck', { edge: 'laptop/rim' }]], 'the deck and the key on it, not the board');
  assert.equal(built.paints['laptop/rim'].colour, '#5fe3ff', 'the rim\'s paint is told, though no part has it');
  assert.deepEqual(drawScene3d(built, 0.5).holes, {}, 'none yet');
  const { at, holes } = drawScene3d(built, 4), [deck, key] = holed.map((o) => o.name);
  near(holes[deck].at, [1 + 0.02, 0.5 + 0.025, 2 - 0.01], 'turned with the thing');
  near([holes[deck].r, holes[deck].wide, holes[deck].glow], [0.12, 0.005, 6], 'in the scene\'s units, the rim lit by its own dials');
  assert.deepEqual(holes[key], holes[deck], 'one hole through both');
  near(pointIn(at[deck], [1, 0.5, 2]), holes[deck].at, 'the deck\'s own place');
  const rims = Array.from({ length: 60 }, (_, k) => drawScene3d(built, 1 + k / 60).holes[deck]).filter(Boolean);
  assert.ok(rims[0].r < 0.005 && rims.every((h) => Math.abs(h.wide - Math.min(0.005, h.r)) < 1e-5), 'the rim grows with the hole until it is as wide as it was asked');
  const wide = drawScene3d(filmed(models, { size: [0.6, 0.2, 0.2], acts }), 4).holes[deck], own = readModel(laptop()).size;
  near([wide.r], [0.12 * Math.cbrt(0.6 * 0.2 * 0.2 / (own[0] * own[1] * own[2]))], 'stretched: still a ball, as big as the stretch taken together');
  assert.deepEqual(filmed({ laptop: laptop({ parts: [{ box: [1, 1, 1], paint: 'deck', hole: { r: 1 } }] }) }).objects[0].hole, { edge: null }, 'a hole needs no rim');
});

test('a thing\'s own colours reach its pictures and its rims, and each copy of a part has its own hole', () => {
  const model = laptop({ parts: [{ box: [1, 1, 1], paint: 'deck', hole: { r: 0.4, edge: 'rim', wide: 0.1 }, repeat: { count: 3, step: [5, 0, 0] } }, { sheet: [1, 1], paint: 'logo' }] }), built = filmed({ laptop: model }, { colours: { rim: '#ff0000', logo: '#00ff00' } });
  assert.deepEqual(['it:laptop/rim', 'it:laptop/logo'].map((n) => built.paints[n].colour), ['#ff0000', '#00ff00']);
  assert.deepEqual(built.paints['it:laptop/logo'].picture.of, ['logo']);
  const holes = Object.values(drawScene3d(built, 0).holes);
  assert.deepEqual(holes.map((h) => h.at[0]), [0, 0.05, 0.1]);
});

test('any hole and any dial: finite, never below nothing, and the same from kept JSON', () => {
  const n = (min, max) => fc.integer({ min, max });
  fc.assert(fc.property(fc.record({ r: n(0, 20), to: n(0, 20), from: n(-3, 3), open: n(-5, 5), tenth: n(0, 60), turn: n(-180, 180), grow: fc.constantFrom(0, 0.5, 2), by: fc.constantFrom('open', 'time'), rate: n(1, 24) }), ({ r, to, from, open, tenth, turn, grow, by, rate }) => {
    const model = laptop({ dials: { open, page: 0, on: 1 }, parts: [{ parts: [{ box: [3, 3, 3], paint: 'deck' }], turn: [0, turn, 0], hole: { r, edge: 'rim', wide: 1 }, moves: [{ by, from, to: from + 1, hole: to, grow }] }, { sheet: [4, 4], paint: 'wave' }] });
    model.paints.wave = { picture: { of: ['x', 'y', 'z'], by, rate } };
    const models = { laptop: model }, built = filmed(models), frame = drawScene3d(built, tenth / 10);
    for (const h of Object.values(frame.holes)) assert.ok([...h.at, h.r, h.wide, h.glow].every(Number.isFinite) && h.r >= 0 && h.wide >= 0 && h.glow >= 0);
    for (const p of Object.values(frame.pictured)) assert.ok(['x', 'y', 'z'].includes(p));
    assert.deepEqual(drawScene3d(filmed(JSON.parse(JSON.stringify(models))), tenth / 10), frame);
  }), { seed: 20261222, numRuns: 80 });
});
