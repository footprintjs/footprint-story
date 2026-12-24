// Random piles that are carried, turned, joined and left. What a pile of boxes comes to is worked out here with a turn and a sum, and nothing of the library's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { buildScene3d, checkScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { RUNS } from './scene3d-scenes.js';

const paints = { p: { colour: '#888888' } }, cm = (a, b) => fc.integer({ min: a, max: b }).map((v) => v / 100), DEG = Math.PI / 180;
const spin = ([x, z], turn) => { const c = Math.cos(turn * DEG), s = Math.sin(turn * DEG); return [x * c + z * s, z * c - x * s]; };
const level = fc.record({ size: fc.tuple(cm(20, 60), cm(1, 30), cm(20, 60)), off: fc.tuple(cm(-9, 9), cm(-9, 9)), turn: fc.integer({ min: -180, max: 180 }) });
const go = fc.record({ who: fc.nat(2), to: fc.tuple(cm(-200, 200), cm(-200, 200)), turn: fc.integer({ min: -170, max: 170 }), by: fc.constantFrom('glide', 'hop', 'leap') });
/** Where each of a pile is when what is under it is at `foot`, one level at a time. */
function stacked(pile, foot, turn) {
  let at = foot, faces = turn;
  return pile.map(({ size, off, turn: own }, i) => {
    if (i) { const [x, z] = spin(off, faces); at = [at[0] + x, at[1] + pile[i - 1].size[1], at[2] + z]; faces += own; }
    return { at, turn: faces };
  });
}
const close = (a, b, why) => a.forEach((v, r) => assert.ok(Math.abs(v - b[r]) < 5e-4, `${why}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`));

test('a pile of boxes is where a turn and a sum say, and still is when its lowest has gone somewhere else and turned', () => {
  fc.assert(fc.property(fc.array(level, { minLength: 2, maxLength: 6 }), fc.tuple(cm(-200, 200), cm(-200, 200)), go, (pile, [x, z], { to, turn, by }) => {
    const models = Object.fromEntries(pile.map(({ size }, i) => [`m${i}`, { paints, parts: [{ box: size, at: [0, size[1] / 2, 0], paint: 'p' }] }]));
    const props = pile.map(({ off, turn: own }, i) => ({ name: `b${i}`, model: `m${i}`, at: i ? { on: `b${i - 1}`, off } : [x, 0, z], turn: own }));
    const plan = planScene3d({ seconds: 9, models, props: [...props].reverse(), acts: [{ who: 'b0', at: 1, to: [to[0], 0, to[1]], by, seconds: 2 }, { who: 'b0', at: 4, turn, seconds: 1 }], shots: [{ at: 0, on: 'b0' }] }), built = buildScene3d(plan, models);
    const looks = [[0, stacked(pile, [x, 0, z], pile[0].turn)], [8, stacked(pile, [to[0], 0, to[1]], turn)]];
    for (const [t, where] of looks) {
      const pose = poseAt(plan, t), drawn = drawScene3d(built, t).at;
      where.forEach((w, i) => { const now = pose.props[`b${i}`]; close(now.at, w.at, `b${i} at ${t}`); assert.ok(Math.abs(Math.sin((now.turn - w.turn) / 2 * DEG)) < 1e-3, `b${i} faces ${now.turn}, not ${w.turn}`);
        const m = drawn[built.objects.find((o) => o.thing === `b${i}`).name], [ahead, , side] = spin([0, 1], w.turn).flatMap((v) => [v, 0]); close(m.slice(9), w.at, `b${i} as it is drawn at ${t}`); close([m[6], m[7], m[8]], [ahead, 0, side], `b${i} as it is drawn faces, at ${t}`); });
    }
  }), RUNS);
});

const shapes = { box: { paints, parts: [{ box: [0.3, 0.12, 0.2], at: [0, 0.06, 0], paint: 'p' }] }, ball: { paints, parts: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'p' }] }, cup: { paints, parts: [{ turned: [[0, 0], [0.04, 0], [0.05, 0.1], [0.045, 0.1], [0.035, 0.01], [0, 0.01]], paint: 'p' }] },
  table: { paints, parts: [{ name: 'top', box: [1.4, 0.04, 0.8], at: [0, 0.72, 0], paint: 'p' }, { name: 'leg', turned: [[0, 0], [0.2, 0], [0.05, 0.1], [0.05, 0.7], [0, 0.7]], paint: 'p' }] } };
const kind = fc.constantFrom('box', 'ball', 'cup'), spot = (n) => fc.record({ on: fc.nat(n), off: fc.tuple(cm(-3, 3), cm(-3, 3)) });
const act = fc.record({ who: fc.nat(3), at: cm(0, 450), what: fc.constantFrom('go', 'put', 'turn'), to: fc.tuple(cm(-200, 200), cm(-200, 200)), on: spot(3), turn: fc.integer({ min: -170, max: 170 }), by: fc.constantFrom('glide', 'hop', 'leap') });

test('whatever is put on what, whenever: at rest each touches what it is on and is not in it, and nothing ever jumps', () => {
  fc.assert(fc.property(fc.tuple(kind, kind, kind), fc.tuple(spot(0), spot(1), spot(2)), fc.array(act, { maxLength: 6 }), fc.integer({ min: -180, max: 180 }), (kinds, spots, acts, turn) => {
    const names = ['table', 'a', 'b', 'c'], props = [{ name: 'table', model: 'table', turn }, ...kinds.map((model, i) => ({ name: names[i + 1], model, at: { on: names[spots[i].on], off: spots[i].off } }))];
    // each is only ever put on one told before it, so none is on itself in a ring
    const asked = acts.map(({ who, at, what, to, on, turn: round, by }) => ({ who: names[who], at, ...(what === 'turn' ? { turn: round } : what === 'put' && who ? { to: { on: names[on.on % who], off: on.off }, by } : { to: [to[0], 0, to[1]], by, seconds: 1 }) }));
    const plan = planScene3d({ seconds: 9, models: shapes, props, acts: asked, shots: [{ at: 0, on: 'table' }] }), built = buildScene3d(plan, shapes);
    for (const t of [0, 9]) {
      const on = new Map(names.map((name) => [name, null]));
      for (const p of plan.placed) if (p.at <= t) on.set(p.who, p.on);
      for (const a of asked) if (Array.isArray(a.to) && a.at <= t && !plan.placed.some((p) => p.who === a.who && p.at > a.at)) on.set(a.who, null);
      const { findings } = checkScene3d(built, { times: [t], metres: 1 });
      for (const f of findings) { assert.ok(f.critic !== 'floats', `${t}: ${f.message}`); if (on.get(f.thing) !== null && on.get(f.thing) === f.on) assert.fail(`${t}: ${f.message}`); }
    }
    let was = null;
    for (let t = 0; t < 9; t += 1 / 60) { const { at } = drawScene3d(built, t); for (const [name, m] of Object.entries(at)) if (was) { const far = Math.hypot(...[9, 10, 11].map((i) => m[i] - was[name][i])); assert.ok(far < 0.5, `${name} jumps ${far} at ${t}`); } was = at; }
  }), RUNS);
});
