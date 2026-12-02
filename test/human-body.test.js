// footprint-story/human · a body's moves (round 1C of docs/design/2026-11-bodies.md): the limb family (ik-reach,
// ik-point), the bodies setting, start poses folded in list order, wrapping through the driver, a critic's point,
// reach-range and joint-limit, and the per-intent record keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planIntents, planMove, sampleMove, sampleTrack, checkMove, anticipate, wrapBody, bodyAround, BODY_DOS, USUAL_BODY_MODELS, HUMAN_MODELS, POINT_REACH, LEAN_FROM, MOST_BODIES, REACH_RANGE_MOST, JOINT_LIMIT_MOST } from '../human.js';
import { humanRig, placeParts, restPose } from '../body.js';

const ana = humanRig({ name: 'ana', height: 350 });
const bodies = [ana];
const REACH = { do: 'reach', body: 'ana', from: [400, 600], to: [470, 380] };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const refused = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });

test('done: planIntents plans, samples, checks and explains a reach of ana (350 px)', () => {
  const r = planIntents([REACH], { bodies });
  assert.deepEqual(r.choices[0], { who: 'intents[0]', do: 'reach', family: 'limb', model: 'ik-reach', by: 'usual', rule: "the intent names none: its family's usual", own: false, body: 'ana' });
  assert.deepEqual(r['model-0'], { model: 'ik-reach', family: 'limb', by: 'usual', rule: "the intent names none: its family's usual", own: false, body: 'ana' });
  const m = r.moves[0];
  assert.match(m.reason, /^do: 'reach' → ik-reach, the usual for do: 'reach' — the hand over 0\.42 s from Fitts's law: 80 px to a 40 px target \(the usual: none was given\), 1\.58 bits, bowed 6% of its length; the near arm by two-bone IK$/);
  const d = r['duration-0'];
  assert.equal(d.seconds, m.plan.seconds); assert.equal(d.body, 'ana'); assert.equal(d.hand, 'near'); assert.equal(d.chain, 'arm-n');
  assert.equal(d.miss, 0); assert.equal(d.lean, false); assert.equal(d.clamped, null); assert.equal(d.passes, 0);
  assert.deepEqual(r.findings, []); assert.deepEqual(r['findings-0'], []);
  // every per-intent value stays whole on a record (WHY_LIMITS.asked: 1000 characters)
  for (const k of ['model-0', 'duration-0', 'findings-0']) assert.ok(JSON.stringify(r[k]).length < 1000, k);
  // the hand (the end of forearm-n, the chain's point) lands on `to`; the sample's x, y is the centre of mass
  const end = sampleMove(m, m.plan.seconds), i = ana.parts.findIndex((p) => p.name === 'forearm-n');
  assert.ok(Math.hypot(end.points[i][0] - 470, end.points[i][1] - 380) < 1e-9 * 116.2);
  assert.equal(end.points.length, 17); assert.equal(end.angles.length, 17); assert.deepEqual(end.down, [1, 1]);
  assert.ok(Math.abs(end.x - 400) < 20 && end.y < 600, 'the centre of mass, over the feet');
  // the start pose is the rig's rest pose standing at `from`, and the move's first sample is it, exactly
  const start = placeParts(ana, m.plan.start), first = sampleMove(m, 0);
  first.points.forEach((p, k) => assert.ok(Math.hypot(p[0] - start[k].end[0], p[1] - start[k].end[1]) < 1e-9, `part ${k}: the arm solved again at its start, to rounding`));
  const feet = ['foot-n', 'foot-f'].map((f) => start[ana.parts.findIndex((p) => p.name === f)]);
  for (const f of feet) assert.ok(near(f.start[1] + ana.footHeight, 600, 1e-9), 'the ankles stand the foot height above the floor point `from`');
  assert.ok(Object.isFrozen(r) && Object.isFrozen(m.plan) && Object.isFrozen(end.points));
});

test('done: an out-of-reach reach says "walk closer first", and walking there brings it in reach', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [700, 330] }], { bodies });
  const f = r.findings.find((x) => x.critic === 'reach-range');
  assert.equal(f.level, 'warn');
  assert.match(f.message, /^intents\[0\]: the hand ends [\d.]+ px short of to: \[700, 330\] — it is out of "ana"'s reach from where it stands$/);
  const walk = f.fix.match(/^walk closer first: \{do: 'walk', body: 'ana', to: \[(-?\d+), 600\]\}, or reach nearer: to: \[(-?\d+), (-?\d+)\]$/);
  assert.ok(walk, f.fix);
  assert.deepEqual(r['findings-0'].find((x) => x.critic === 'reach-range'), { critic: 'reach-range', level: 'warn', fix: f.fix });
  // stood where it says, the same reach is in range; and the nearer place is in range from where it stood
  const there = planIntents([{ do: 'reach', body: 'ana', from: [Number(walk[1]), 600], to: [700, 330] }], { bodies });
  assert.ok(!there.findings.some((x) => x.critic === 'reach-range'), JSON.stringify(there.findings));
  const nearer = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [Number(walk[2]), Number(walk[3])] }], { bodies });
  assert.ok(!nearer.findings.some((x) => x.critic === 'reach-range'));
  // the spine leaned for it first (past LEAN_FROM of the arm's reach), and the basis says how far the hand stayed short
  assert.equal(r['duration-0'].lean, true); assert.ok(r['duration-0'].miss > REACH_RANGE_MOST && r['duration-0'].passes > 0);
  // a hand held at its reach stops and starts: the jerk critic, read on the hand, says so with a body's fix
  const jerk = r.findings.find((x) => x.critic === 'jerk');
  assert.ok(jerk); assert.equal(jerk.fix, 'to: a place in reach, so the hand goes in one push (the reach-range or joint-limit finding names one)');
  // straight above the shoulder, no walk helps: only a nearer place is the fix
  const up = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [400, 0] }], { bodies }).findings.find((x) => x.critic === 'reach-range');
  assert.match(up.message, /above where the arm can reach/); assert.match(up.fix, /^reach nearer: to: \[/);
});

test('a point: the hand to POINT_REACH of the arm on the line toward the place, the head turning to look; mirrored for a body facing −1', () => {
  for (const [rig, toward] of [[ana, [900, 100]], [humanRig({ name: 'bo', height: 350, facing: -1 }), [-100, 100]]]) {
    const r = planIntents([{ do: 'point', body: rig.name, from: [400, 600], toward }], { bodies: [rig] }), m = r.moves[0];
    assert.equal(m.model, 'ik-point'); assert.deepEqual(r.findings, []);
    const [sx, sy] = m.plan.shoulder, end = sampleMove(m, m.plan.seconds), hand = end.points[rig.parts.findIndex((p) => p.name === 'forearm-n')];
    assert.ok(near(Math.hypot(hand[0] - sx, hand[1] - sy), POINT_REACH * m.plan.armReach, 1e-6));
    const cross = (hand[0] - sx) * (toward[1] - sy) - (hand[1] - sy) * (toward[0] - sx);
    assert.ok(Math.abs(cross) < 1e-6 * 1e3 && (hand[0] - sx) * (toward[0] - sx) > 0, 'on the line toward the place');
    // the head turns from upright toward the place (up and ahead: tipped back), by the hand's progress
    const head = rig.parts.findIndex((p) => p.name === 'head'), a0 = sampleMove(m, 0).angles[head], a1 = end.angles[head];
    assert.ok(Math.abs(a1 - a0) > 0.1, 'the head turned'); assert.equal(m.plan.look.held, false);
    assert.ok(rig.facing * (a1 - a0) < 0, 'tipped back to look up: anticlockwise on screen facing +x, clockwise facing −x');
  }
  assert.deepEqual(BODY_DOS, { reach: 'limb', point: 'limb' }); assert.deepEqual(USUAL_BODY_MODELS, { reach: 'ik-reach', point: 'ik-point' }); assert.deepEqual(HUMAN_MODELS.limb, ['ik-reach', 'ik-point']);
  assert.deepEqual([POINT_REACH, LEAN_FROM, MOST_BODIES, REACH_RANGE_MOST, JOINT_LIMIT_MOST], [0.9, 0.95, 8, 1, 1]);
});

test("a body's moves run in list order, each from the pose the one before ended in; only the first gives from", () => {
  const r = planIntents([REACH, { do: 'reach', name: 'cup', from: [10, 10], to: [0, 0] }].slice(0, 1).concat([{ do: 'point', body: 'ana', toward: [900, 200] }, { do: 'reach', body: 'ana', to: [450, 420], hand: 'far' }]), { bodies });
  assert.deepEqual(r.plans[1].plan.start, r.plans[0].plan.end);
  assert.deepEqual(r.plans[2].plan.start, r.plans[1].plan.end);
  // the first sample of each move is the last of the one before: the body never jumps between moves
  for (const k of [1, 2]) {
    const a = sampleMove(r.moves[k], 0).points, b = sampleMove(r.moves[k - 1], r.moves[k - 1].plan.seconds).points;
    a.forEach((p, j) => assert.ok(Math.hypot(p[0] - b[j][0], p[1] - b[j][1]) < 1e-9, `move ${k}, part ${j}`));
  }
  // a thing's move between two of a body's leaves the fold alone
  const mixed = planIntents([REACH, { do: 'reach', from: [0, 0], to: [300, 100] }, { do: 'point', body: 'ana', toward: [900, 200] }], { bodies });
  assert.deepEqual(mixed.plans[2].plan.start, mixed.plans[0].plan.end); assert.equal(mixed.choices[1].body, undefined);
  refused(() => planIntents([REACH, { ...REACH }], { bodies }), /^human: intents\[1\]: only a body's first move gives from — "ana" moves on from where its move before ended; leave from out$/);
  refused(() => planIntents([{ do: 'reach', body: 'ana', to: [1, 1] }], { bodies }), /^human: intents\[0\] is "ana"'s first move: give from: \[x, y\], the place on the floor where it stands$/);
  // planMove takes the start pose itself
  const next = planMove({ do: 'reach', body: 'ana', to: [450, 420] }, { bodies, start: r.plans[0].plan.end });
  assert.deepEqual(next.plan.start, r.plans[0].plan.end);
});

test('refusals name the entry and the fix', () => {
  refused(() => planIntents([REACH]), /^human: intents\[0\]'s body is the name of a rig handed in as bodies \(none was\) — not "ana": planIntents\(intents, \{bodies: \[humanRig\(\{name: "ana", height: 350\}\)\]\}\)$/);
  refused(() => planIntents([{ ...REACH, body: 'bo' }], { bodies }), /bodies \("ana"\) — not "bo"/);
  refused(() => planIntents([{ do: 'walk', body: 'ana', from: [0, 600], to: [9, 9] }], { bodies }), /^human: intents\[0\] names a body, so its do is a body's move: 'reach', 'point' — not "walk" \(walk, look, wave, sit, stand, jump and fall come in later rounds\)$/);
  refused(() => planIntents([{ ...REACH, hand: 'left' }], { bodies }), /^human: intents\[0\]'s hand is 'near' or 'far'/);
  refused(() => planIntents([{ ...REACH, toward: [1, 1] }], { bodies }), /^human: intents\[0\] \(an intent\) takes do, name, who, model, body, from, to, hand, target, seconds — not "toward"/);
  refused(() => planIntents([{ ...REACH, model: 'min-jerk' }], { bodies }), /the model "min-jerk" is for a reach, and this intent is do: 'reach' \(a limb\) — name a limb model: "ik-reach", "ik-point"/);
  refused(() => planIntents([{ do: 'reach', from: [0, 0], to: [1, 1], model: 'ik-reach' }]), /the model "ik-reach" is for a limb/);
  refused(() => planIntents([REACH], { bodies: Array.from({ length: 9 }, (_, i) => humanRig({ name: `b${i}`, height: 300 })) }), /bodies are a list of at most 8 rigs/);
  refused(() => planIntents([REACH], { bodies: [ana, humanRig({ name: 'ana', height: 200 })] }), /name "ana" twice \(bodies\[0\] and bodies\[1\]\)/);
  refused(() => planIntents([REACH], { bodies: [{ name: 'x' }] }), /^body: /);
  refused(() => planMove({ do: 'reach', from: [0, 0], to: [1, 1] }, { start: restPose(ana) }), /^human: the move: planMove's start is a body's pose, for an intent that names its body — this one names none$/);
  const armless = humanRig({ name: 'cy', height: 300 }), one = { ...armless, chains: armless.chains.filter((c) => c.name !== 'arm-f') };
  refused(() => planIntents([{ do: 'reach', body: 'cy', from: [0, 600], to: [50, 400], hand: 'far' }], { bodies: [one] }), /rig "cy" has no two-bone chain "arm-f" for the far hand — name its arm "arm-f" \(humanRig does\), or give hand: 'near'/);
  // a body's move is never wrapped from outside: a rigid shift would slide its feet
  const m = planMove(REACH, { bodies });
  refused(() => anticipate(m), /^human: the move is a body's move: wrap its hand, not the whole body — wrapBody\(move, \[\{wrapper: 'anticipate'\}\]\), or the intent's wrap in planIntents$/);
  refused(() => wrapBody(planMove({ do: 'reach', from: [0, 0], to: [1, 1] }), []), /^human: wrapBody wraps a body's move/);
  refused(() => wrapBody(m, [{ wrapper: 'squash' }]), /wrap\[0\] is \{wrapper, …its options\}/);
});

test("wrapping winds the HAND back and the arm follows by IK: the feet never move, the end is the unwrapped end, jerk scores the model and the wrappers apart", () => {
  const plain = planIntents([REACH], { bodies }), r = planIntents([{ ...REACH, wrap: [{ wrapper: 'anticipate', share: 0.3 }, { wrapper: 'overshoot', by: 8 }] }], { bodies });
  const m = r.moves[0], hand = ana.parts.findIndex((p) => p.name === 'forearm-n'), feet = ['foot-n', 'foot-f'].map((f) => ana.parts.findIndex((p) => p.name === f));
  assert.deepEqual(m.wrappers, ['anticipate', 'overshoot']); assert.match(m.reason, /; then anticipate: a pull back .*; then overshoot: arrives 8 px past the end/);
  assert.ok(m.plan.seconds > plain.moves[0].plan.seconds); assert.equal(m.plan.driver.wrapper, 'overshoot');
  assert.deepEqual(m.plan.end, plain.moves[0].plan.end, 'a wrapper keeps the end');
  const track = sampleTrack(m, { rate: 240 }), h0 = track.samples[0].points[hand];
  for (const s of track.samples) for (const f of feet) assert.deepEqual(s.points[f], track.samples[0].points[f], 'a planted foot never moves');
  // the wind-up: the hand moves first AWAY from where it is going
  const wind = track.samples.find((s) => s.t > 0.05).points[hand], go = [470 - h0[0], 380 - h0[1]];
  assert.ok((wind[0] - h0[0]) * go[0] + (wind[1] - h0[1]) * go[1] < 0);
  assert.ok(track.base && track.base.samples.length > 0 && track.pushes === 4, 'the model\'s own move beside the wrapped one');
  assert.deepEqual(r.findings, []);
  assert.deepEqual(wrapBody(planMove(REACH, { bodies }), []).plan, planMove(REACH, { bodies }).plan);
  assert.deepEqual(bodyAround(m.plan, m.plan.driver), { ...m.plan });
});

test('joint-limit: a reach the shoulder cannot make is found, naming the joint, with a place the hand can get and the other hand', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [330, 230] }], { bodies });
  const f = r.findings.find((x) => x.critic === 'joint-limit');
  assert.equal(f.level, 'warn');
  assert.match(f.message, /^intents\[0\]: at [\d.]+ s the upper-arm-n joint is held at its limit, which moves the hand [\d.]+ px off its solve — the limb would bend past what it can$/);
  assert.match(f.fix, /^to: \[\d+, \d+\] \(where the hand can get\), or hand: 'far'$/);
  assert.match(r['duration-0'].clamped, /upper-arm-n/); assert.ok(r['duration-0'].clampMoved > JOINT_LIMIT_MOST);
  // a lean held by the spine's window is a note: the hand held
  const lean = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [520, 380] }], { bodies }).findings.find((x) => x.critic === 'joint-limit');
  assert.equal(lean.level, 'note'); assert.match(lean.message, /the back-high joint reached its limit at \d+ samples?, and the hand held within 1 px of its solve/);
  assert.match(lean.fix, /^none needed; to free the back-high joint, to nearer the shoulder, or hand: 'far'$/);
});

test('a free joint that turns past half a turn never jumps between samples: its whole turns are found when the plan is made', () => {
  const crane = { name: 'crane', parts: [{ name: 'base', parent: null, length: 0, mass: 1 }, { name: 'upper', parent: 'base', length: 60, mass: 1, rest: Math.PI / 2 }, { name: 'lower', parent: 'upper', length: 50, mass: 1 }],
    chains: [{ name: 'arm-n', parts: ['upper', 'lower'], solver: 'two-bone', bend: 'back' }] };
  const m = planIntents([{ do: 'reach', body: 'crane', from: [0, 500], to: [-5, 290] }], { bodies: [crane] }).moves[0];
  assert.ok(m.plan.turns.length >= 1, 'the solve read nearest the start pose jumps a turn on the way');
  for (const rate of [60, 240, 997]) {
    const s = sampleTrack(m, { rate }).samples;
    for (let k = 1; k < s.length; k += 1) s[k].angles.forEach((a, i) => assert.ok(Math.abs(a - s[k - 1].angles[i]) < Math.PI, `part ${i} at ${s[k].t}`));
  }
  // either side of the turn's time, one sample apart, the angle is continuous
  const { at, part } = m.plan.turns[0], e = 1e-9;
  assert.ok(Math.abs(sampleMove(m, at).angles[part] - sampleMove(m, at - e).angles[part]) < 1e-3);
  // humanRig's solved joints all have limits: no turn is ever looked for
  assert.deepEqual(planIntents([REACH], { bodies }).moves[0].plan.turns, []);
});

test('checkMove reads a critic on the point its model names: the hand, not the centre of mass', () => {
  const m = planMove({ ...REACH, model: { name: 'ik-reach', bend: 0 } }, { bodies });
  const c = checkMove(m);
  assert.deepEqual(Object.keys(c.measures), ['reach-range', 'joint-limit', 'jerk', 'arc']);
  assert.ok(c.measures.arc < 1e-9, 'a straight hand: the arc read the hand');
  assert.deepEqual(c.findings.map((f) => f.critic), ['arc']);
  assert.equal(c.findings[0].fix, "bow it: model: {name: 'ik-reach', bend: 0.06}", 'the fix names the body\'s own model');
  // a plan that names no such point is refused, not measured on the wrong thing
  const broken = { ...m, plan: { ...m.plan, points: {} } };
  refused(() => checkMove(broken), /the critic "reach-range" reads the point "hand", which the plan does not name/);
});

test("a tool's own limb model is handed the body and its start pose, and its checks may name a point", () => {
  let seen;
  const own = { family: 'limb', name: 'reel:stiff', options: [], checks: [{ critic: 'arc', point: 'hand' }, 'joint-limit'],
    plan(intent, context) { seen = context; const r = context.body; return { seconds: 0.5, end: context.start, start: context.start, rig: r, points: { hand: 'forearm-n' }, body: r.name, driver: { seconds: 0.5 } }; },
    sample(plan, t) { return { x: t, y: 0, points: Array.from({ length: 17 }, (_, i) => [i + t * 100, 0]), clamp: 0, bound: 0, clampPart: -1 }; } };
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [470, 380], model: 'reel:stiff' }, { do: 'point', body: 'ana', toward: [0, 0] }], { bodies, models: [own] });
  assert.equal(seen.body, ana); assert.deepEqual(seen.start, restPose(ana, { root: [400, 600 - 185.5] }));
  assert.deepEqual(r.plans[1].plan.start, r.plans[0].plan.end);
  assert.equal(r.chose, 'own'); assert.deepEqual(r.findings.filter((f) => f.intent === 0).map((f) => f.critic), ['arc'], 'the arc read the hand, which this model moves straight');
  // a check written wrong is refused, naming the model and the shape
  refused(() => planIntents([], { models: [{ ...own, checks: [{ critic: 'arc' }] }] }), /models\[0\] \(reel:stiff\)'s checks\[0\] is a critic's name, or \{critic, point\}/);
  refused(() => planIntents([], { models: [{ ...own, checks: [{ critic: 'nope', point: 'hand' }] }] }), /names the check "nope", which is no critic/);
  // a body's model must give the pose it ends in, or the body's next move could not start from it
  const endless = { ...own, name: 'reel:endless', plan: (i, c) => ({ seconds: 0.5, rig: c.body, points: { hand: 'forearm-n' } }) };
  refused(() => planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [1, 1], model: 'reel:endless' }], { bodies, models: [endless] }), /the model "reel:endless" moves body "ana" and its plan gives no end pose \(plan.end\)/);
});
