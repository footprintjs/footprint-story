// footprint-story/human · a body walks (round 2B of docs/design/2026-11-bodies.md §4, §6, §8): the `walk` family and its
// model `footsteps` through planIntents, the per-intent keys (`contacts-<i>`, `strategy-<i>`), the critics foot-slide and
// balance for a walk, a planted foot that holds (under 1e-9 px), a walk then a reach chained from the walk's end pose,
// and the refusals. Floats to 1e-6 where they are pinned (portable: CI is Linux).
import test from 'node:test';
import assert from 'node:assert/strict';
import { planIntents, planMove, sampleMove, sampleTrack, checkMove, wrapBody, KNEE_SOFT, FOOT_LIFT, ARM_SWING, WALK_LEAN, TOE_PITCH, FOOT_SLIDE_MOST, STRATEGY_RULES, BACK_PACE, HUMAN_CRITICS } from '../human.js';
import { humanRig, placeParts } from '../body.js';
import { footSlide } from '../src/human/critics/footSlide.js';
import { walkBalance } from '../src/human/body/walk.js';

const ana = humanRig({ name: 'ana', height: 350 }), bodies = [ana];
const WALK = { do: 'walk', body: 'ana', from: [400, 600], to: [900, 600] };
const refused = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });
const idx = (name) => ana.parts.findIndex((p) => p.name === name);
const ANKLES = ['shin-n', 'shin-f'].map(idx);   // the ankle: the shin's end (the foot part's start)

test('done: planIntents plans, samples, checks and explains a walk — the gait numbers on duration-<i>, the footsteps on contacts-<i>', () => {
  const r = planIntents([WALK], { bodies }), m = r.moves[0];
  assert.deepEqual(r.choices[0], { who: 'intents[0]', do: 'walk', family: 'walk', model: 'footsteps', by: 'usual', rule: "the intent names none: its family's usual", own: false, body: 'ana' });
  assert.equal(m.reason, "do: 'walk' → footsteps, the usual for do: 'walk' — 5 footsteps over 500 px: a step of 125 px at 123 steps a minute (Froude 0.2: pace 'walk'), the stride from the leg's 185.5 px");
  const d = r['duration-0'];
  assert.deepEqual(Object.keys(d), ['seconds', 'body', 'legLength', 'froude', 'pace', 'speed', 'stride', 'step', 'steps', 'cadence', 'perMinute']);
  assert.equal(d.steps, 4); assert.equal(d.pace, 'walk'); assert.ok(Math.abs(d.step - 125) < 1e-9); assert.ok(Math.abs(d.legLength - 185.5) < 1e-9);
  assert.equal(Math.round(d.speed), 270); assert.equal(Math.round(d.stride), 263); assert.equal(Math.round(d.perMinute), 123);
  const c = r['contacts-0'], T = d.seconds / 5.2;
  assert.deepEqual({ ...c, stance: 0, double: 0, stepSeconds: 0, seconds: 0 }, { footsteps: 5, first: [525, 600], last: [900, 600], lead: 'foot-n', stance: 0, double: 0, stepSeconds: 0, seconds: 0 });
  for (const [k, v] of [['stance', 1.2 * T], ['double', 0.2 * T], ['stepSeconds', T], ['seconds', d.seconds]]) assert.ok(Math.abs(c[k] - v) < 1e-9, k);
  assert.deepEqual(r['strategy-0'], { strategy: 'as-written', rule: STRATEGY_RULES[0].label });
  assert.deepEqual(r.findings, []);
  for (const k of ['model-0', 'duration-0', 'contacts-0', 'strategy-0', 'findings-0']) assert.ok(JSON.stringify(r[k]).length < 1000, k);
  // the whole list is the plan's (`contacts`: the two feet standing, then every footstep)
  assert.equal(m.plan.contacts.length, 7); assert.equal(m.plan.kind, 'walk'); assert.equal(m.plan.rig, undefined); assert.match(m.plan.rigDigest, /^[0-9a-f]{8}$/);
  assert.deepEqual(Object.keys(checkMove(m, { bodies }).measures), ['foot-slide', 'balance', 'joint-limit']);
  assert.ok(HUMAN_CRITICS.includes('foot-slide'));
  assert.deepEqual([KNEE_SOFT, FOOT_LIFT, ARM_SWING, WALK_LEAN, TOE_PITCH, FOOT_SLIDE_MOST, BACK_PACE], [0.1, 0.08, 0.3, 0.05, 0.25, 1, 'stroll']);
});

test('the last foot lands on `to`; a planted foot moves under 1e-9 px while it is down; the walk ends standing, its start pose moved along the floor', () => {
  for (const pace of ['stroll', 'walk', 'brisk']) {
    const m = planMove({ ...WALK, pace }, { bodies }), p = m.plan, end = sampleMove(m, p.seconds, { bodies });
    for (const a of ANKLES) { assert.ok(Math.abs(end.points[a][0] - 900) < 1e-9); assert.ok(Math.abs(end.points[a][1] - (600 - ana.footHeight)) < 1e-9); }
    // every contact, sampled at 1000 a second: the ankle within 1e-9 px of its footstep the whole time it is down
    for (const c of p.contacts) {
      const j = c.foot === 'foot-n' ? 0 : 1;
      for (let t = c.down[0]; t <= c.down[1]; t += 0.001) {
        const s = sampleMove(m, t, { bodies }), a = s.points[ANKLES[j]];
        assert.ok(Math.hypot(a[0] - c.place[0], a[1] - (600 - ana.footHeight)) < 1e-9, `${pace}: ${c.foot} at ${t} s is ${Math.hypot(a[0] - c.place[0], a[1] - (600 - ana.footHeight))} px off`);
        assert.equal(s.down[ana.feet.indexOf(c.foot)], 1);
      }
    }
    // the end pose is the start pose moved 500 px along the floor
    const a = placeParts(ana, p.start), b = placeParts(ana, p.end);
    a.forEach((q, k) => { assert.ok(Math.abs(b[k].end[0] - q.end[0] - 500) < 1e-9 && Math.abs(b[k].end[1] - q.end[1]) < 1e-9, `${pace}: part ${k}`); });
  }
});

test('the hip rides its arc: every planted knee bent at least KNEE_SOFT while the body walks; the swing foot clears the floor; the arms swing opposite the legs', () => {
  const m = planMove(WALK, { bodies }), p = m.plan, knees = ['shin-n', 'shin-f'].map(idx), thighs = ['thigh-n', 'thigh-f'].map(idx), uppers = ['upper-arm-n', 'upper-arm-f'].map(idx);
  let lifted = 0, opposite = 0, seen = 0;
  for (let t = p.contacts[1].down[1]; t <= p.contacts[p.contacts.length - 2].down[0]; t += 0.004) {
    const s = sampleMove(m, t, { bodies });
    [0, 1].forEach((j) => {
      const bend = s.angles[knees[j]] - s.angles[thighs[j]];
      if (s.down[ana.feet.indexOf(j === 0 ? 'foot-n' : 'foot-f')]) assert.ok(bend >= KNEE_SOFT - 1e-9, `knee ${j} at ${t}: ${bend}`);
      else lifted = Math.max(lifted, 600 - ana.footHeight - s.points[ANKLES[j]][1]);
    });
    // the near leg ahead of the hip ⇒ the near arm back of hanging (its world angle past π/2), and the other way
    const legAhead = s.points[ANKLES[0]][0] - s.points[0][0];
    if (Math.abs(legAhead) > 20) { seen += 1; if (Math.sign(s.angles[uppers[0]] - Math.PI / 2) === Math.sign(legAhead)) opposite += 1; }
  }
  assert.ok(lifted > 0.5 * FOOT_LIFT * 185.5 && lifted < 1.2 * FOOT_LIFT * 185.5, `the swing foot lifts ${lifted} px`);
  assert.ok(seen > 0 && opposite === seen, `${opposite} of ${seen}`);
});

test('a walk then a reach, chained: the reach starts from the walk\'s end pose, no part jumps between them, and the hand meets its place', () => {
  const r = planIntents([WALK, { do: 'reach', body: 'ana', to: [970, 380] }, { do: 'walk', body: 'ana', to: [1200, 600], pace: 'stroll' }], { bodies });
  assert.deepEqual(r.plans[1].plan.start, r.plans[0].plan.end); assert.deepEqual(r.plans[2].plan.start, r.plans[1].plan.end);
  const end = sampleMove(r.moves[0], r.moves[0].plan.seconds, { bodies }), begin = sampleMove(r.moves[1], 0, { bodies });
  end.points.forEach((q, k) => assert.ok(Math.hypot(q[0] - begin.points[k][0], q[1] - begin.points[k][1]) < 1e-9, `part ${k}`));
  assert.ok(r['duration-1'].miss < 1e-9 * 116.2);
  assert.deepEqual(r.findings, []);
  // the walk after a reach keeps the arm where the reach left it, swinging about it
  const w = sampleMove(r.moves[2], 0, { bodies }), last = sampleMove(r.moves[1], r.moves[1].plan.seconds, { bodies });
  w.points.forEach((q, k) => assert.ok(Math.hypot(q[0] - last.points[k][0], q[1] - last.points[k][1]) < 1e-9, `part ${k}`));
});

test('foot-slide: a planted foot that creeps is found, with a slower pace that was tried and holds; a planned walk never fires it', () => {
  const m = planMove(WALK, { bodies }), track = sampleTrack(m, { bodies }), base = footSlide.measure(track);
  assert.ok(base.value < 1e-9); assert.equal(base.basis.contacts, 7);
  // a tool's own drawing that lets the near foot creep 3 px through one contact
  const c = m.plan.contacts[2], slid = { ...track, samples: track.samples.map((s) => {
    if (!(s.t >= c.down[0] && s.t <= c.down[1])) return s;
    const points = s.points.map((q, k) => (k === ANKLES[0] ? [q[0] + 3 * (s.t - c.down[0]) / (c.down[1] - c.down[0]), q[1]] : q));
    return { ...s, points };
  }) };
  const got = footSlide.measure(slid), f = footSlide.finding(got.value, 'intents[0]', got.basis, slid);
  assert.ok(Math.abs(got.value - 3) < 0.1); assert.equal(got.basis.foot, 'foot-n');
  assert.match(f.message, /^intents\[0\]: at [\d.]+ s the foot-n slides [23]\.?[0-9]? px while it is down — a planted foot holds$/);
  assert.equal(f.fix, "slow it: pace: 'stroll'");
  // the fix applied holds the feet
  assert.ok(footSlide.measure(sampleTrack(planMove({ ...WALK, pace: 'stroll' }, { bodies }), { bodies })).value < 1e-9);
  // a stroll has no slower pace: it says so
  const s = planMove({ ...WALK, pace: 'stroll' }, { bodies }), st = sampleTrack(s, { bodies });
  assert.match(footSlide.finding(3, 'intents[0]', { at: 1, foot: 'foot-n' }, st).fix, /^no walk from here works at a slower pace: it is a stroll already$/);
  assert.equal(footSlide.measure({ plan: {}, samples: [] }), null);
});

test('balance for a walk: at each heel strike the extrapolated centre of mass lies behind the new foot\'s toe (Hof et al. 2005), and standing at either end over the feet', () => {
  for (const pace of ['stroll', 'walk', 'brisk']) {
    const m = planMove({ ...WALK, pace }, { bodies }), b = walkBalance(ana, m.plan);
    assert.ok(b.value < 0, `${pace}: ${JSON.stringify(b)}`);
    const c = checkMove(m, { bodies });
    assert.equal(c.bases.balance.walk, true); assert.ok(c.measures.balance < 0); assert.deepEqual(c.findings, []);
  }
});

test('refusals name the entry and the fix', () => {
  refused(() => planIntents([{ ...WALK, to: [900, 500] }], { bodies }), /^human: intents\[0\]: a walk's path\[1\] is \[900, 500\], off the floor it stands on \(y 600\)/);
  refused(() => planIntents([{ ...WALK, to: [100, 600] }], { bodies }), /^human: intents\[0\]: a walk's path\[1\] lies behind rig "ana"/);
  refused(() => planIntents([{ ...WALK, pace: 'run' }], { bodies }), /^human: intents\[0\]: a walk's pace is 'stroll', 'walk', 'brisk' — not "run"/);
  refused(() => planIntents([{ ...WALK, speed: 900 }], { bodies }), /is a run for rig "ana" .*the fastest walk is speed: 426, or pace: 'brisk'/);
  refused(() => planIntents([{ ...WALK, path: [[600, 600]] }], { bodies }), /^human: intents\[0\] walks to: \[x, y\] or along path: \[\[x, y\], …\] — give one of them, not both$/);
  refused(() => planIntents([{ do: 'walk', body: 'ana', from: [400, 600] }], { bodies }), /walks to: \[x, y\] or along path: \[\[x, y\], …\] — give one of them$/);
  refused(() => planIntents([{ ...WALK, hand: 'near' }], { bodies }), /\(an intent\) takes do, name, who, model, body, from, to, path, pace, speed — not "hand"/);
  refused(() => planIntents([{ ...WALK, wrap: [{ wrapper: 'anticipate' }] }], { bodies }), /^human: intents\[0\]: a walk takes no wrap — its feet are planted where its footsteps are, and a wrapper would slide them/);
  refused(() => wrapBody(planMove(WALK, { bodies }), [{ wrapper: 'overshoot' }], { bodies }), /a walk takes no wrap/);
  const path = planIntents([{ ...WALK, to: undefined, path: [[500, 600], [700, 600]] }].map(({ to, ...x }) => x), { bodies });
  assert.deepEqual(path['contacts-0'].last, [700, 600]);
});
