// Walking in a 3D scene, looked at in what a renderer is given: feet that stay where they are put, legs that reach them, and a body that faces the way it goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { buildScene3d, drawScene3d, planScene3d, poseAt } from '../scene3d.js';
import { robotLimbs } from '../model3d.js';
import { pointIn } from '../src/model3d/matrix.js';
import { RUNS } from './scene3d-scenes.js';

const paints = { shell: { colour: '#e4d2bb' }, joint: { colour: '#1a202b' } }, limbPaints = { shell: 'shell', trim: 'shell', joint: 'joint', inset: 'joint' };
/** A body on legs: its hip this high, its knees this bent as it stands, and a sole [before, behind, under] its ankle. */
const walker = ({ hip = 0.92, bent = 0.01, apart = 0.1, sole = [0.17, 0.07, 0.08], more = {} } = {}) => {
  const long = (hip - sole[2]) * (1 + bent) / 2, limbs = robotLimbs({ arms: { at: [0.25, hip * 1.5, 0], long: [0.3, 0.28], thick: [0.1, 0.1] }, paints: limbPaints }), [toe, heel, down] = sole;
  const leg = (side) => [{ name: `leg ${side} upper`, parts: [{ bar: [[0, 0, 0], [0, long, 0]], thick: 0.1, paint: 'shell' }] }, { name: `leg ${side} lower`, parts: [{ bar: [[0, 0, 0], [0, long, 0]], thick: 0.1, paint: 'shell' }] }, { name: `foot ${side}`, parts: [{ box: [0.1, down, toe + heel], at: [0, -down / 2, (toe - heel) / 2], paint: 'joint' }] }];
  return { paints, parts: [{ box: [0.5, hip * 0.9, 0.3], at: [0, hip * 1.45, 0], paint: 'shell' }, ...limbs.parts, ...leg('left'), ...leg('right')], body: { ...limbs.body, legs: { at: [apart, hip, 0], long: [long, long], foot: [apart, down, 0] } }, ...more };
};
const film = (model, acts, more = {}) => {
  const models = { it: model }, plan = planScene3d({ seconds: 12, models, cast: [{ name: 'ana', model: 'it', idle: 0, ...more }], acts: acts.map((a) => ({ who: 'ana', ...a })), shots: [{ at: 0, on: 'ana', size: 'wide' }] });
  return { plan, built: buildScene3d(plan, models), model };
};
const partOf = (frame, part) => frame.at[Object.keys(frame.at).find((n) => n.includes(part))];
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), origin = (m) => m.slice(9);
/** Each foot at t: where the front and the back edge of its sole are, its ankle and its hip. */
const feetOf = ({ built }, t, [toe, heel, down] = [0.17, 0.07, 0.08]) => { const f = drawScene3d(built, t); return Object.fromEntries(['left', 'right'].map((side) => { const m = partOf(f, `foot ${side}`); return [side, { toe: pointIn(m, [0, -down, toe]), heel: pointIn(m, [0, -down, -heel]), ankle: origin(m), hip: origin(partOf(f, `leg ${side} upper`)) }]; })); };
const problems = (acts, intent = {}) => { try { planScene3d({ seconds: 5, cast: [{ name: 'ana' }], props: [{ name: 'box1', size: [1, 1, 1] }], shots: [{ at: 0, on: 'ana' }], acts, ...intent }); } catch (e) { return e.problems.map((p) => `${p.at}: ${p.message}`); } return []; };
const walkOf = (plan) => plan.moves.ana.places[0];
const critics = (plan) => plan.findings.map((f) => f.critic);
const place = fc.tuple(fc.integer({ min: -30, max: 30 }), fc.integer({ min: -30, max: 30 })).map(([x, z]) => [x / 10, 0, z / 10]);

test('it steps the way it goes: feet in turn, each a step past the other, the last bringing them together under the body', () => {
  const { plan } = film(walker(), [{ at: 1, to: [3, 0, 0], by: 'walk' }]), m = walkOf(plan), { steps, step, lead, wait } = m.walk, lands = (side) => plan.moves.ana.feet[side].filter((s) => s.land > m.at + wait + 1e-6 && s.land < m.at + m.seconds + 1e-6).map((s) => s.to.at[0]);
  assert.ok(steps >= 4 && steps <= 6, `${steps} steps of a person's legs in 3 m`);
  assert.equal(lead, 'right', 'it goes to its left: that foot opens the way, and the other goes first');
  assert.equal(plan.moves.ana.feet.left[1].to.turn, 58.5);
  assert.equal(walkOf(film(walker(), [{ at: 1, to: [0.5, 0, 2.5], by: 'walk' }]).plan).walk.lead, 'left', 'a small turn needs no opening: the foot on that side goes first');
  const each = 3 / steps, at = [...lands('left'), ...lands('right')].sort((a, b) => a - b);
  at.forEach((x, i) => assert.ok(Math.abs(x - Math.min(i + 1, steps) * each) < 1e-9, `${at}`));
  assert.ok(Math.abs(m.seconds - wait - (steps + 1) * step) < 1e-9);
  const end = poseAt(plan, 11).cast.ana;
  for (const side of ['left', 'right']) assert.deepEqual(end.feet[side], { at: [3, 0, 0], turn: 0, roll: 0 }, 'at rest its feet are where its body stands');
  assert.deepEqual(plan.findings, []);
});

test('any walk: at every moment a foot that is down has an edge of its sole still on the floor, no sole goes under it, and no leg stretches', () => {
  fc.assert(fc.property(place, fc.integer({ min: 0, max: 40 }), fc.integer({ min: 45, max: 110 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: -180, max: 180 }), (to, wait, hip, bent, turn) => {
    fc.pre(Math.hypot(...to) > 0.3);
    const model = walker({ hip: hip / 100, bent: bent / 100 }), it = film(model, [{ at: wait / 10, to, by: 'walk' }], { turn }), { plan } = it, m = walkOf(plan), long = 2 * model.body.legs.long[0];
    let was = null;
    for (let t = m.at; t <= m.at + m.seconds; t += 1 / 40) {
      const now = Object.values(feetOf(it, t));
      for (const f of now) {
        assert.ok(Math.min(f.toe[1], f.heel[1]) > -2e-3, `a sole is ${Math.min(f.toe[1], f.heel[1])} under the floor at ${t}`);
        assert.ok(far(f.hip, f.ankle) < long * 1.003, `a leg stretches to ${far(f.hip, f.ankle) / long} of itself at ${t}`);
      }
      const still = was && now.some((f, i) => ['toe', 'heel'].some((edge) => Math.abs(f[edge][1]) < 1e-3 && far(f[edge], was[i][edge]) < 1e-3));
      assert.ok(!was || still, `nothing holds it to the floor at ${t}`);
      was = now;
    }
  }), RUNS);
});

test('any acts: no foot and no hip jumps, whatever cuts what short', () => {
  const act = fc.record({ at: fc.integer({ min: 0, max: 80 }).map((v) => v / 10), do: fc.constantFrom('walk', 'walk', 'glide', 'hop', 'leap', 'turn'), to: place, turn: fc.integer({ min: -180, max: 180 }) }).map(({ at, do: by, to, turn }) => (by === 'turn' ? { at, turn } : { at, to, by }));
  fc.assert(fc.property(fc.array(act, { minLength: 1, maxLength: 7 }), (acts) => {
    const it = film(walker(), acts), { feet } = it.plan.moves.ana, e = 1e-4, times = ['left', 'right'].flatMap((side) => feet[side].flatMap((s) => (s.lift === undefined ? [s.at] : [s.at, s.lift, s.land, s.land + s.flat])));
    for (const t of new Set(times.filter((x) => x > e && x < 12 - e))) { const was = feetOf(it, t - e), now = feetOf(it, t + e); for (const side of ['left', 'right']) { const a = was[side], b = now[side]; assert.ok(far(a.toe, b.toe) < 0.012 && far(a.heel, b.heel) < 0.012 && far(a.hip, b.hip) < 0.012, `the ${side} foot jumps ${far(a.toe, b.toe)} at ${t}`); } }
    for (const side of ['left', 'right']) feet[side].forEach((s, i) => assert.ok(!i || s.at >= feet[side][i - 1].at, 'its steps are in time order'));
    const last = poseAt(it.plan, 12).cast.ana, over = it.plan.moves.ana.places.every((m) => m.at + m.seconds < 10) && it.plan.moves.ana.turns.every((m) => m.at + m.seconds < 11);
    if (over) for (const side of ['left', 'right']) assert.ok(far(last.feet[side].at, last.at) < 1e-3 && Math.abs(last.feet[side].turn - last.turn) < 0.02, 'at rest its feet are under it');
  }), RUNS);
});

test('a walk that cuts a walk, a turn, a hop or a leap keeps a foot on the floor, and lets none hang in the air', () => {
  const first = fc.record({ by: fc.constantFrom('walk', 'walk', 'hop', 'leap', 'turn'), to: place, turn: fc.integer({ min: -180, max: 180 }) });
  fc.assert(fc.property(first, place, fc.integer({ min: 5, max: 350 }), ({ by, to, turn }, next, cut) => {
    const it = film(walker(), [by === 'turn' ? { at: 1, turn } : { at: 1, to, by }, { at: 1 + cut / 100, to: next, by: 'walk' }]), long = 2 * it.model.body.legs.long[0];
    for (let t = 1; t < 9; t += 1 / 50) {
      const { air, at } = poseAt(it.plan, t).cast.ana, now = Object.values(feetOf(it, t));
      if (air > 0 || at[1] > 1e-3) continue;   // off the ground, or a hair before it lands
      assert.ok(now.some((f) => Math.min(f.toe[1], f.heel[1]) < 4e-3), `no foot is down at ${t}`);
      for (const f of now) { assert.ok(f.ankle[1] < at[1] + 0.4, `a foot hangs ${f.ankle[1]} up at ${t}`); assert.ok(far(f.hip, f.ankle) < long * 1.06, `a leg stretches to ${far(f.hip, f.ankle) / long} at ${t}`); }
    }
  }), RUNS);
  // the leap the review found: down by 2.25 s, and its feet with it
  const it = film(walker(), [{ at: 1, to: [0, 0, 3], by: 'leap' }, { at: 2, to: [0, 0, 0], by: 'walk' }]);
  for (const f of Object.values(feetOf(it, 2.25))) assert.ok(f.ankle[1] < 0.3, `${f.ankle[1]}`);
});

test('the hips never jump as a hop or a leap cuts a walk, on a wide body too', () => {
  const it = film(walker({ hip: 0.765, bent: 0.016, apart: 0.299 }), [{ at: 1, to: [-0.2, 0, -2.9], by: 'walk' }, { at: 1.45, to: [0.9, 0, 2.1], by: 'hop', seconds: 1.23 }]), hip = (t) => feetOf(it, t).left.hip[1];
  for (let t = 1.4; t < 2.9; t += 1e-3) assert.ok(Math.abs(hip(t + 1e-3) - hip(t)) < 0.012, `${hip(t + 1e-3) - hip(t)} in a thousandth of a second at ${t}`);
});

test('legs that are folded away hold nothing up: a body turns over them as it did', () => {
  const folded = walker({ hip: 0.5, bent: 0.005, apart: 0.3, more: { dials: { out: 0 } } }), hipAt = (model, t) => feetOf(film(model, [{ at: 1, turn: 170 }]), t).left.hip[1];
  folded.body.folds = 'out';
  assert.ok(Math.abs(hipAt(folded, 1.5) - hipAt(folded, 0.5)) < 1e-6);
  assert.ok(Math.min(...[1.2, 1.4, 1.6, 1.8, 2].map((t) => hipAt(walker({ hip: 0.5, bent: 0.005, apart: 0.3 }), t))) < 0.49, 'on its legs it comes down');
});

test('it faces the way it goes and turns back when it is there; its own turn says otherwise', () => {
  const turnAfter = (acts, t) => poseAt(film(walker(), acts).plan, t).cast.ana.turn, go = { at: 1, to: [3, 0, 0], by: 'walk' };
  assert.equal(turnAfter([go], 2.5), 90);
  assert.equal(turnAfter([go], 10), 0, 'it turns back to how it stood');
  assert.equal(turnAfter([{ at: 1, to: [0, 0, -3], by: 'walk' }], 3), 180, 'and right round');
  assert.equal(turnAfter([{ at: 1, turn: 0 }, go], 2.5), 0, 'told to face the viewer as it sets off, it goes sideways');
  assert.equal(turnAfter([go, { at: 2.5, turn: 45 }], 10), 45, 'told on the way how to end, it stays so');
  assert.equal(turnAfter([go, { at: 4.4, turn: 60 }], 4.6) > 60, true, 'told just after, it turns there and not to the front first');
  assert.equal(turnAfter([{ at: 1, to: [0.3, 0, 0], by: 'walk' }], 1.5), 0, 'one step is taken without turning');
  const twice = film(walker(), [go, { at: 4.5, to: [0, 0, 0], by: 'walk' }]).plan;
  assert.equal(twice.moves.ana.turns.length, 3, 'off again at once, it does not turn to the front in between');
  assert.equal(poseAt(twice, 11).cast.ana.turn % 360, 0);
  // sent on the same way, before it is there or just after: it goes on facing its way, and turns back when it is done
  for (const at of [2.5, 4.7]) { const on = [go, { at, to: [6, 0, 0], by: 'walk' }]; for (const t of [at, at + 1, at + 1.9]) assert.equal(turnAfter(on, t), 90, `sent on at ${at}, at ${t}`); assert.equal(turnAfter(on, 11.9), 0); }
  // also when its way is on a slant, where the turn left to make is nothing but the rounding of one
  for (let deg = 5; deg < 360; deg += 5) for (const at of [2, 2.5, 4.6]) {
    const way = [Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)], on = [{ at: 1, to: [2.4 * way[0], 0, 2.4 * way[1]], by: 'walk' }, { at, to: [4.8 * way[0], 0, 4.8 * way[1]], by: 'walk' }];
    assert.ok(Math.cos((turnAfter(on, at + 1.4) - deg) * Math.PI / 180) > 1 - 1e-6, `on a way of ${deg}°, sent on at ${at}, it faces ${turnAfter(on, at + 1.4)}`);
  }
  // what it goes back to is how it was told to stand, not how far round it was as it set off
  assert.equal(turnAfter([{ at: 1, turn: 90 }, { at: 1.2, to: [0, 0, 3], by: 'walk' }], 11), 90);
  assert.equal(turnAfter([{ at: 1, to: [0, 0, -3], by: 'walk' }, { at: 5.05, to: [3, 0, -3], by: 'walk' }], 11.9) % 360, 0);
  assert.equal(turnAfter([go, { at: 2, to: [2.2, 0, 0], by: 'walk' }], 11), 0, 'one step on the way');
  // and always the short way
  const round = film(walker(), [[-2, 0, 0], [-2, 0, 2], [0, 0, 2], [0, 0, 0]].map((to, i) => ({ at: 0.5 + i * 2.75, to, by: 'walk' })), { turn: 270 }).plan.moves.ana.turns;
  for (const m of round) assert.ok(Math.abs(m.to - m.from) <= 180.0001, `${m.from} to ${m.to}`);
});

test('a turn on the spot is stepped, and a small one is not', () => {
  const lifted = (turn) => { const it = film(walker(), [{ at: 1, turn }]); let most = 0; for (let t = 1; t < 3; t += 0.02) for (const f of Object.values(feetOf(it, t))) most = Math.max(most, f.ankle[1] - 0.08); return { most, end: poseAt(it.plan, 4).cast.ana }; };
  const quarter = lifted(90);
  assert.ok(quarter.most > 0.03, `its feet are lifted: ${quarter.most}`);
  assert.equal(quarter.end.feet.left.turn, 90);
  assert.ok(lifted(8).most < 1e-3);
  assert.equal(lifted(8).end.feet.right.turn, 8);
});

test('its arms go with the other leg, and a gesture has its arm for as long as it lasts', () => {
  const go = { at: 1, to: [0, 0, 4], by: 'walk' }, { plan } = film(walker(), [go]), m = walkOf(plan), at = (x, p = plan) => poseAt(p, m.at + m.walk.wait + x * m.walk.step).cast.ana;
  for (const x of [2, 3, 4]) { const { arms, feet } = at(x), left = feet.left.at[2] > feet.right.at[2]; assert.ok(left ? arms.right.raise > 12 && arms.left.raise < -12 : arms.left.raise > 12 && arms.right.raise < -12, `at step ${x}: ${JSON.stringify(arms)}`); }
  const waving = film(walker(), [go, { at: 1.4, gesture: 'wave', seconds: 2 }]).plan;
  assert.ok(at(3, waving).arms.right.bend > 90, 'the arm that waves waves');
  assert.ok(Math.abs(at(3, waving).arms.left.raise) > 12, 'the other swings');
});

test('it looks where it is going while it walks, unless it is told where to look', () => {
  const go = { at: 1, to: [4, 0, 0], by: 'walk' }, own = film(walker(), [go]).plan, told = film(walker(), [go, { at: 0, look: 'camera' }]).plan;
  assert.deepEqual(own.faces.ana.looks.map((l) => l.to), ['camera', 'ahead', 'camera']);
  assert.ok(Math.abs(poseAt(own, 2.8).cast.ana.head.yaw) < 1);
  assert.ok(poseAt(told, 2.8).cast.ana.head.yaw < -40, 'it keeps its eyes on the viewer');
  const talk = planScene3d({ seconds: 9, words: [{ word: 'over', start: 0.2, end: 0.6, speaker: 'bo' }, { word: 'here', start: 5.5, end: 6, speaker: 'bo' }], cast: [{ name: 'ana' }, { name: 'bo', at: [4, 0, 2] }], acts: [{ who: 'ana', ...go, to: [2, 0, 0] }], shots: [{ at: 0, on: 'ana' }] });
  assert.deepEqual(talk.faces.ana.looks.map((l) => l.to).slice(0, 4), ['camera', 'bo', 'ahead', 'bo'], 'and after, at whoever spoke');
  const facing = film(walker(), [{ at: 0.5, turn: 90 }, { ...go, at: 3 }]).plan;
  assert.ok(Math.abs(poseAt(facing, 5).cast.ana.head.yaw) < 1, 'also when it faced that way already');
  assert.deepEqual(film(walker(), [{ at: 1, turn: 0 }, go]).plan.faces.ana.looks.map((l) => l.to), ['camera'], 'not when it goes sideways');
  // nobody asked it to look at the viewer again, so nobody is told that it cannot
  for (const acts of [[{ at: 1, to: [0, 0, -3], by: 'walk' }, { at: 3, turn: 180 }], [{ at: 1, turn: 120 }, { at: 3, to: [2, 0, -2], by: 'walk' }], [{ at: 1, turn: 180 }],
    [{ at: 1, to: [3, 0, 0], by: 'walk' }, { at: 6, to: [3, 0, -3], by: 'walk' }, { at: 7.5, turn: 180 }], [{ at: 0.2, turn: 180 }, { at: 2, to: [0, 0, -2], by: 'walk' }, { at: 6, to: [2, 0, -2], by: 'walk' }]]) assert.deepEqual(critics(film(walker(), acts).plan), []);
});

test('the same body at any size walks the same steps in the same time', () => {
  const small = walkOf(film(walker(), [{ at: 1, to: [3, 0, 0], by: 'walk' }], { height: 0.2 }).plan), size = film(walker(), [{ at: 1, to: [3, 0, 0], by: 'walk' }]).plan.cast[0].height, same = walkOf(film(walker(), [{ at: 1, to: [3 * 0.2 / size, 0, 0], by: 'walk' }], { height: 0.2 }).plan), whole = walkOf(film(walker(), [{ at: 1, to: [3, 0, 0], by: 'walk' }]).plan);
  assert.ok(small.walk.steps > 6 * whole.walk.steps, 'a small one takes many steps over the same way');
  assert.equal(same.walk.steps, whole.walk.steps);
  assert.ok(Math.abs(same.seconds - whole.seconds) < 2e-3);
});

test('the seconds an author gives are kept, with steps to fit; too few, and it is said with the time it needs', () => {
  const walk = (seconds) => film(walker(), [{ at: 1, to: [3, 0, 0], by: 'walk', seconds }]).plan, slow = walk(9), quick = walk(0.9);
  assert.equal(walkOf(slow).seconds, 9);
  assert.ok(walkOf(slow).walk.steps > walkOf(walk(3)).walk.steps, 'slower is shorter steps');
  assert.deepEqual(critics(slow), []);
  assert.deepEqual(critics(quick), ['faster-than-a-walk']);
  assert.match(quick.findings[0].message, /^"ana" goes 3 in 0\.9 s, faster than its legs walk$/);
  assert.match(quick.findings[0].fix, /^give it about 3\.\d+ s/);
  assert.deepEqual(critics(walk(Number(quick.findings[0].fix.match(/[\d.]+/)[0]))), [], 'and that is enough');
  const across = film(walker(), [{ at: 1, to: [1e5, 0, 0], by: 'walk' }]).plan;
  assert.ok(walkOf(across).walk.steps <= 512, 'a walk without end is not planned step by step');
  assert.match(across.findings.find((f) => f.critic === 'faster-than-a-walk').fix, /^bring the two places nearer/);
});

test('a walk that is cut short, goes nowhere, or has its legs folded away is said', () => {
  const says = (acts, model = walker()) => film(model, acts).plan.findings.map((f) => `${f.critic}: ${f.message}`), go = { at: 1, to: [3, 0, 0], by: 'walk' };
  assert.match(says([{ ...go, at: 11 }])[0], /^still-walking: "ana" is still walking at 12 s, when the scene ends: it gets there at 14\.\d+ s/);
  assert.match(says([go, { at: 2, to: [0, 0, 0], by: 'hop' }])[0], /^still-walking: "ana" is still walking at 2 s, when it is sent somewhere else/);
  assert.deepEqual(says([{ at: 1, to: [0, 0, 0], by: 'walk' }]), ['goes-nowhere: "ana" is told to walk to where it already stands']);
  const folding = walker({ more: { dials: { out: 0 } } });
  folding.body.folds = 'out';
  assert.deepEqual(says([go], folding), ['legs-away: "ana" walks with its legs folded away']);
  assert.deepEqual(says([{ at: 0, set: { out: 1 } }, go], folding), []);
  assert.deepEqual(says([{ at: 0, set: { out: 1 } }, go, { at: 2.5, set: { out: 0 } }, { at: 3.2, set: { out: 1 } }], folding), ['legs-away: "ana" walks with its legs folded away'], 'also on the way');
  assert.ok(!says([{ at: 0, set: { out: 1 } }, go, { at: 2.2, to: [3, 0, 0], by: 'hop' }, { at: 2.5, set: { out: 0 } }], folding).some((x) => x.startsWith('legs-away')), 'not after it hopped off');
  assert.deepEqual(says([{ at: 1, to: [0, 1, 0], by: 'walk' }]), ['goes-nowhere: "ana" is told to walk straight up or down, and glides']);
  assert.deepEqual(says([{ at: 1, to: [0.001, 0, 0], by: 'walk' }]), ['goes-nowhere: "ana" is told to walk less than a step can be, and glides']);
});

test('only what has legs walks: a prop and a body without any are refused, with what to do', () => {
  assert.deepEqual(problems([{ who: 'box1', at: 1, to: [1, 0, 0], by: 'walk' }]), ['acts[0].by: "box1" is a prop: only the cast can walk']);
  const legless = { paints, parts: [{ ball: 0.5, at: [0, 0.5, 0], paint: 'shell' }] };
  assert.deepEqual(problems([{ who: 'ana', at: 1, to: [1, 0, 0], by: 'walk' }], { models: { ghost: legless }, cast: [{ name: 'ana', model: 'ghost' }] }), ["acts[0].by: \"ana\" has no legs to walk on: give its model `body: {legs}`, or say how else it goes ('glide', 'hop', 'leap')"]);
  const low = (at) => { const model = walker(); model.body.legs.at = at; return problems([{ who: 'ana', at: 1, to: [1, 0, 0], by: 'walk' }], { models: { low: model }, cast: [{ name: 'ana', model: 'low' }] }); };
  for (const at of [[0.1, 0, 0], [0.1, -0.3, 0], [0.1, 0.08, 0]]) assert.deepEqual(low(at), ['acts[0].by: "ana" cannot walk: its legs start no higher than its ankles. Put its model\'s body.legs.at above its body.legs.foot']);
  assert.deepEqual(low([0.1, 0.5, 0]), []);
  const blob = planScene3d({ seconds: 3, models: { ghost: legless }, cast: [{ name: 'ana', model: 'ghost' }], acts: [{ who: 'ana', at: 1, turn: 90 }], shots: [{ at: 0, on: 'ana' }] });
  assert.equal(poseAt(blob, 1).cast.ana.feet, null);
});

test('a plan kept from before feet were planned is drawn as it was', () => {
  const { plan, built, model } = film(walker(), [{ at: 1, to: [2, 0, 0], by: 'hop' }]), kept = JSON.parse(JSON.stringify(plan));
  delete kept.moves.ana.feet; delete kept.cast[0].legs;
  const old = buildScene3d(kept, { it: model });
  for (const t of [0, 1.3, 1.7, 5]) assert.deepEqual(drawScene3d(old, t).at, drawScene3d(built, t).at, `at ${t}`);
});

test('legs drawn a little short for their body do not make it bob', () => {
  const dip = (bent) => walkOf(film(walker({ bent }), [{ at: 1, to: [3, 0, 0], by: 'walk' }]).plan).walk.dip;
  assert.ok(dip(-0.1) < dip(0) * 1.05, `${dip(-0.1)} and ${dip(0)}`);
});

test('a leap leans the body its own way, however it is turned', () => {
  const up = (turn) => { const to = [2 * Math.cos(turn * Math.PI / 180), 0, -2 * Math.sin(turn * Math.PI / 180)], { built } = film(walker(), [{ at: 1, to, by: 'leap', seconds: 1 }], { turn }), m = drawScene3d(built, 1.2).at[built.objects.find((o) => o.name.startsWith('ana/0/')).name], a = turn * Math.PI / 180, [x, y, z] = m.slice(3, 6); return [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)]; };
  for (const turn of [90, -135]) up(turn).forEach((v, i) => assert.ok(Math.abs(v - up(0)[i]) < 1e-3, `turned ${turn}: ${up(turn)} is not ${up(0)}`));
});

test('a wide body comes down as it turns on its feet, and its legs keep their length', () => {
  const model = walker({ hip: 0.5, bent: 0.1, apart: 0.3 }), it = film(model, [{ at: 1, turn: 100, seconds: 1.4 }]), long = 2 * model.body.legs.long[0];
  let lowest = 9;
  for (let t = 1; t < 3; t += 1 / 60) for (const f of Object.values(feetOf(it, t))) { lowest = Math.min(lowest, f.hip[1]); assert.ok(far(f.hip, f.ankle) < long * 1.003, `a leg stretches to ${far(f.hip, f.ankle) / long} at ${t}`); }
  assert.ok(lowest < 0.495, `its hips come down to ${lowest}`);
  assert.ok(Math.abs(feetOf(it, 4).left.hip[1] - 0.5) < 1e-3, 'and up again');
});

test('what glides leans along its way however it is turned', () => {
  for (const turn of [0, 90, 200]) {
    const { built } = film(walker(), [{ at: 1, to: [2, 0, 0], seconds: 1 }], { turn }), top = (t) => pointIn(drawScene3d(built, t).at[built.objects.find((o) => o.name.startsWith('ana/0/')).name], [0, 1.8, 0]), foot = (t) => poseAt(built.plan, t).cast.ana.at;
    const [x, , z] = top(1.2).map((v, i) => v - foot(1.2)[i]);
    assert.ok(x < -0.03 && Math.abs(z) < 0.01, `turned ${turn}, its top lags by ${x} and goes ${z} aside`);
  }
});
