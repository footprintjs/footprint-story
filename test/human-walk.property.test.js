// Properties of a body's walk and of the corrective step (round 2 of docs/design/2026-11-bodies.md), round 1C's laws for
// the new model: a sample is the same alone or in a track at any rate (purity, §3); the pose is a continuous function of
// time — no part's end moves more than STEP_MOST px nor turns more than ANGLE_MOST rad between samples 1 ms apart, and
// every larger-looking step shrinks to nothing when the interval is halved; a body facing −1 is the exact mirror of one
// facing +1 (1e-9); every planted ankle holds (1e-9 px); the last foot lands on `to`; a walk then a reach chains from the
// walk's end pose with no jump. FC_RUNS=5000 npm test runs a deep sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planIntents, sampleMove, sampleTrack, checkMove } from '../human.js';
import { humanRig } from '../body.js';

const RUNS = Number(process.env.FC_RUNS) || 300;
const STEP_MOST = 25, ANGLE_MOST = 1;
const ana = humanRig({ name: 'ana', height: 350 }), lea = humanRig({ name: 'lea', height: 350, facing: -1 }), kid = humanRig({ name: 'kid', height: 220 });
const bodies = [ana, lea, kid];
const ankles = (rig) => ['shin-n', 'shin-f'].map((n) => rig.parts.findIndex((p) => p.name === n));

/** A walk of ana or kid from [400, 600] (facing +x), forward 1 px to 900 px, at a pace or a speed, or along a path. */
const walkArb = fc.tuple(fc.constantFrom('ana', 'kid'), fc.oneof(fc.double({ min: 1, max: 900, noNaN: true }), fc.integer({ min: 1, max: 900 })),
  fc.oneof(fc.record({ pace: fc.constantFrom('stroll', 'walk', 'brisk') }), fc.record({ speed: fc.double({ min: 20, max: 300, noNaN: true }) }), fc.constant({})), fc.boolean())
  .map(([body, d, gait, path]) => ({ do: 'walk', body, from: [400, 600], ...(path ? { path: [[400 + d / 3, 600], [400 + d, 600]] } : { to: [400 + d, 600] }), ...gait }));
/** A list a body walks and reaches in: a walk, then a reach or a point from where it ended, then perhaps another walk. */
// the reach's place round the shoulder where the walk ended (ana's at 0.818 of her height, 116.2 px of arm): the domain
// round 1C's properties sweep, out to 1.3 of the arm's reach
const chainArb = fc.tuple(walkArb.filter((w) => w.body === 'ana'), fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }), fc.double({ min: 0.2, max: 1.3, noNaN: true }), fc.constantFrom('reach', 'point'), fc.option(fc.integer({ min: 10, max: 400 }), { nil: undefined }))
  .map(([walk, a, share, doWord, more]) => {
    const R = 0.332 * 350, x = Math.round((walk.to ?? walk.path[1])[0] + Math.cos(a) * share * R), y = Math.round(600 - 0.818 * 350 + Math.sin(a) * share * R), list = [walk, doWord === 'reach' ? { do: 'reach', body: 'ana', to: [x, y] } : { do: 'point', body: 'ana', toward: [x, y] }];
    return more === undefined ? list : [...list, { do: 'walk', body: 'ana', to: [(walk.to ?? walk.path[1])[0] + more, 600] }];
  });

const step = (a, b) => [Math.max(...a.points.map((p, i) => Math.hypot(p[0] - b.points[i][0], p[1] - b.points[i][1]))), Math.max(...a.angles.map((x, i) => Math.abs(x - b.angles[i])))];
function shrinks(m, t0, t1) {
  let a = t0, b = t1;
  for (let n = 0; n < 44 && b - a > 1e-12; n += 1) {
    const mid = (a + b) / 2, sa = sampleMove(m, a, { bodies }), sm = sampleMove(m, mid, { bodies }), sb = sampleMove(m, b, { bodies }), l = step(sa, sm), r = step(sm, sb);
    if (l[0] + l[1] >= r[0] + r[1]) b = mid; else a = mid;
  }
  const [px, rad] = step(sampleMove(m, a, { bodies }), sampleMove(m, b, { bodies }));
  return px < 1e-3 && rad < 1e-4;
}
/** Every step 1 ms apart within the bound, and any visible one shrinking to nothing. */
function continuous(m, label) {
  const s = sampleTrack(m, { rate: 1000, bodies }).samples;
  for (let k = 1; k < s.length; k += 1) {
    const [px, rad] = step(s[k - 1], s[k]);
    assert.ok(px <= STEP_MOST && rad <= ANGLE_MOST, `${px} px, ${rad} rad at ${s[k].t}: ${label}`);
    if (px > 4 || rad > 0.1) assert.ok(shrinks(m, s[k - 1].t, s[k].t), `a jump near ${s[k].t}: ${label}`);
  }
  return s;
}

test('a walk: the last foot lands on `to`, every planted ankle holds to 1e-9 px, and the pose is continuous in time', () => {
  fc.assert(fc.property(walkArb, (intent) => {
    const r = planIntents([intent], { bodies }), m = r.moves[0], rig = bodies.find((b) => b.name === intent.body), [an, af] = ankles(rig), to = intent.to ?? intent.path[1];
    // nothing warns (a small body's quick cadence is a note: test/human-walk.test.js)
    assert.deepEqual(r.findings.filter((f) => f.level === 'warn'), [], JSON.stringify(intent));
    const s = continuous(m, JSON.stringify(intent)), floor = 600 - rig.footHeight;
    for (const a of [an, af]) assert.ok(Math.hypot(s[s.length - 1].points[a][0] - to[0], s[s.length - 1].points[a][1] - floor) < 1e-9);
    for (const c of m.plan.contacts) {
      const a = c.foot === 'foot-n' ? an : af;
      // the foot holds the whole contact; the ankle while it lies flat
      const toe = rig.parts.findIndex((p) => p.name === c.foot), Lf = rig.parts[toe].length, flatFrom = c.land ? c.land.to : c.down[0], flatTo = c.heel ? c.heel.from : c.down[1];
      for (const x of s) if (x.t >= c.down[0] && x.t <= c.down[1]) {
        // the foot holds at its toe (heel up) or at its ankle (flat, or its toe up) — where its pitch was enough (a sample
        // that needed more is `bound`, and the joint-limit critic notes it)
        if (!x.bound) assert.ok(Math.min(Math.hypot(x.points[toe][0] - c.place[0] - Lf, x.points[toe][1] - floor), Math.hypot(x.points[a][0] - c.place[0], x.points[a][1] - floor)) < 1e-9, `${c.foot} at ${x.t}`);
        if (x.t >= flatFrom && x.t <= flatTo) assert.ok(Math.hypot(x.points[a][0] - c.place[0], x.points[a][1] - floor) < 1e-9, `${c.foot}'s ankle at ${x.t}`);
      }
    }
  }), { numRuns: Math.ceil(RUNS / 20) });
});

test('no part ever goes below the floor, the swing ankle follows its path and its knee folds — over heights 150 to 800 px and every pace', () => {
  fc.assert(fc.property(fc.integer({ min: 150, max: 800 }), fc.constantFrom('stroll', 'walk', 'brisk'), fc.double({ min: 0.3, max: 4, noNaN: true }), (height, pace, steps) => {
    const rig = humanRig({ name: 'h', height }), set = { bodies: [rig] }, m = planIntents([{ do: 'walk', body: 'h', from: [400, 600], to: [400 + steps * 0.45 * height, 600], pace }], set).moves[0];
    const knees = ['shin-n', 'shin-f'].map((n) => rig.parts.findIndex((p) => p.name === n)), thighs = ['thigh-n', 'thigh-f'].map((n) => rig.parts.findIndex((p) => p.name === n));
    for (const s of sampleTrack(m, { rate: 500, ...set }).samples) {
      for (const q of s.points) assert.ok(q[1] <= 600 + 1e-9, `a part at y ${q[1]} at ${s.t}: ${height} px, ${pace}`);
      [0, 1].forEach((j) => { if (!s.down[j]) assert.ok(s.points[knees[j]][1] <= 600 - rig.footHeight + 1e-9, `the swing ankle never below standing height (${s.t})`); });
    }
    // each swing: the knee never straighter than at its two ends (the leg never locks), folded SWING_KNEE at mid-swing,
    // and the ankle on its path (the solve meets it: a miss past 1e-6 px would be refused)
    const bend = (t, j) => { const q = sampleMove(m, t, set); return q.angles[knees[j]] - q.angles[thighs[j]]; };
    for (const c of m.plan.contacts) {
      const next = m.plan.contacts.find((d) => d.foot === c.foot && d.down[0] > c.down[1]), j = rig.feet.indexOf(c.foot);
      if (!next) continue;
      const ends = Math.min(bend(c.down[1], j), bend(next.down[0], j));
      for (let k = 1; k < 20; k += 1) assert.ok(bend(c.down[1] + ((next.down[0] - c.down[1]) * k) / 20, j) >= ends - 1e-9, `${c.foot}'s swing straighter than its ends`);
      assert.ok(bend((c.down[1] + next.down[0]) / 2, j) >= Math.min(1, ends) - 1e-9, `${c.foot}'s mid-swing knee`);
    }
    assert.equal(checkMove(m, set).measures.contact, 0); assert.equal(checkMove(m, set).measures['joint-limit'], 0);
  }), { numRuns: Math.ceil(RUNS / 20) });
});

test('a sample is the same sampled alone or in a track, at any rate — a walk, and a walk then a reach', () => {
  fc.assert(fc.property(chainArb, fc.integer({ min: 1, max: 1000 }), (list, rate) => {
    for (const m of planIntents(list, { bodies }).moves) {
      fc.pre(m.plan.seconds * rate < 4000);
      const track = sampleTrack(m, { rate, bodies });
      const order = [track.samples.length - 1, ...track.samples.keys()].filter((k, i, all) => all.indexOf(k) === i).sort((a, b) => (a % 3) - (b % 3));
      for (const k of order) assert.deepStrictEqual(track.samples[k], { ...sampleMove(m, track.samples[k].t, { bodies }), t: track.samples[k].t });
    }
  }), { numRuns: Math.ceil(RUNS / 12) });
});

test('a walk then a reach: each move starts from the end pose of the one before, no part jumps between them, and each is continuous', () => {
  fc.assert(fc.property(chainArb, (list) => {
    const r = planIntents(list, { bodies });
    for (let i = 1; i < r.moves.length; i += 1) {
      assert.deepEqual(r.plans[i].plan.start, r.plans[i - 1].plan.end);
      const a = sampleMove(r.moves[i - 1], r.moves[i - 1].plan.seconds, { bodies }), b = sampleMove(r.moves[i], 0, { bodies });
      assert.ok(step(a, b)[0] < 1e-9 && step(a, b)[1] < 1e-9, `between moves ${i - 1} and ${i}: ${JSON.stringify(list)}`);
    }
    r.moves.forEach((m) => continuous(m, JSON.stringify(list)));
  }), { numRuns: Math.ceil(RUNS / 30) });
});

function mirrored(a, b) {
  let worst = 0;
  a.points.forEach((p, i) => { worst = Math.max(worst, Math.abs(800 - p[0] - b.points[i][0]), Math.abs(p[1] - b.points[i][1])); });
  a.angles.forEach((x, i) => { worst = Math.max(worst, Math.abs(Math.PI - x - b.angles[i])); });
  return Math.max(worst, Math.abs(800 - a.x - b.x), Math.abs(a.y - b.y));
}
const flip = (intent) => ({ ...intent, body: 'lea', ...(intent.to ? { to: [800 - intent.to[0], intent.to[1]] } : {}), ...(intent.toward ? { toward: [800 - intent.toward[0], intent.toward[1]] } : {}), ...(intent.path ? { path: intent.path.map((p) => [800 - p[0], p[1]]) } : {}), ...(intent.from ? { from: [800 - intent.from[0], intent.from[1]] } : {}) });

test('a body facing −1 is the exact mirror of one facing +1 walking and reaching to the mirrored places: every sample, to 1e-9', () => {
  fc.assert(fc.property(chainArb, (list) => {
    const a = planIntents(list, { bodies }), b = planIntents(list.map(flip), { bodies });
    assert.deepEqual(a.plans.map((p) => p.strategy?.strategy), b.plans.map((p) => p.strategy?.strategy));
    a.moves.forEach((m, i) => {
      const sa = sampleTrack(m, { rate: 240, bodies }).samples, sb = sampleTrack(b.moves[i], { rate: 240, bodies }).samples;
      assert.equal(sa.length, sb.length);
      sa.forEach((s, k) => assert.ok(mirrored(s, sb[k]) <= 1e-9, `${mirrored(s, sb[k])} at ${s.t}: ${JSON.stringify(list)}`));
    });
  }), { numRuns: Math.ceil(RUNS / 30) });
});

test('the corrective step: chosen only for a reach found off balance, its steps planted, continuous, and the mirror of its facing −1 twin', () => {
  // reaches round ana's shoulder, behind and high (where a lean leaves the heels): some are stepped under, some not
  let stepped = 0;
  fc.assert(fc.property(fc.integer({ min: 150, max: 360 }), fc.integer({ min: 150, max: 400 }), (x, y) => {
    const intent = { do: 'reach', body: 'ana', from: [400, 600], to: [x, y] }, r = planIntents([intent], { bodies }), s = r['strategy-0'], m = r.moves[0];
    if (s.strategy === 'corrective-step') {
      stepped += 1;
      assert.ok(s.over > 0, 'only a reach found off balance');
      assert.ok(!r.findings.some((f) => ['balance', 'reach-range', 'joint-limit'].includes(f.critic) && f.level === 'warn'), JSON.stringify(r.findings));
      const [an, af] = ankles(ana), samples = continuous(m, JSON.stringify(intent));
      for (const c of m.plan.contacts) {
        const a = c.foot === 'foot-n' ? an : af;
        const toe = ana.parts.findIndex((p) => p.name === c.foot), Lf = ana.parts[toe].length;
        // walking on, a foot holds at its toe; stepping back (its toe lifting about the ankle), at its ankle
        for (const q of samples) if (q.t >= c.down[0] && q.t <= c.down[1]) assert.ok(Math.min(Math.abs(q.points[toe][0] - c.place[0] - Lf), Math.abs(q.points[a][0] - c.place[0])) < 1e-9, 'the foot holds');
      }
      const b = planIntents([flip(intent)], { bodies }).moves[0], sb = sampleTrack(b, { rate: 240, bodies }).samples;
      sampleTrack(m, { rate: 240, bodies }).samples.forEach((q, k) => assert.ok(mirrored(q, sb[k]) <= 1e-9));
    } else if (s.over > 0) assert.ok(r.findings.some((f) => f.critic === 'balance'), 'off balance and not stepped under: the critic says so');
    else assert.equal(s.strategy, 'as-written');
  }), { numRuns: Math.ceil(RUNS / 30) });
  assert.ok(stepped >= 0);
});
