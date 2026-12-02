// footprint-story/human · a body's moves (round 1C of docs/design/2026-11-bodies.md): the limb family (ik-reach,
// ik-point), the bodies setting, start poses folded in list order, wrapping through the driver, a critic's point,
// reach-range, joint-limit and balance with fixes that were tried, plans that name their rig, the per-intent keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planIntents, planMove, sampleMove, sampleTrack, checkMove, anticipate, wrapBody, bodyAround, BODY_DOS, USUAL_BODY_MODELS, HUMAN_MODELS, POINT_REACH, LEAN_FROM, MOST_BODIES, REACH_RANGE_MOST, JOINT_LIMIT_MOST } from '../human.js';
import { humanRig, placeParts, restPose } from '../body.js';

const ana = humanRig({ name: 'ana', height: 350 });
const bodies = [ana];
const REACH = { do: 'reach', body: 'ana', from: [400, 600], to: [470, 380] };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const refused = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });
const warns = (r, critic) => r.findings.filter((f) => f.critic === critic && f.level === 'warn');

test('done: planIntents plans, samples, checks and explains a reach of ana (350 px)', () => {
  const r = planIntents([REACH], { bodies });
  assert.deepEqual(r.choices[0], { who: 'intents[0]', do: 'reach', family: 'limb', model: 'ik-reach', by: 'usual', rule: "the intent names none: its family's usual", own: false, body: 'ana' });
  assert.deepEqual(r['model-0'], { model: 'ik-reach', family: 'limb', by: 'usual', rule: "the intent names none: its family's usual", own: false, body: 'ana' });
  const m = r.moves[0];
  assert.match(m.reason, /^do: 'reach' → ik-reach, the usual for do: 'reach' — the hand over 0\.42 s from Fitts's law: 80 px to a 40 px target \(the usual: none was given\), 1\.58 bits, bowed 6% of its length; the near arm by two-bone IK$/);
  const d = r['duration-0'];
  assert.equal(d.seconds, m.plan.seconds); assert.equal(d.body, 'ana'); assert.equal(d.hand, 'near'); assert.equal(d.chain, 'arm-n');
  assert.ok(d.miss < 1e-9); assert.equal(d.lean, false); assert.equal(d.leanTurn, 0); assert.equal(d.clamped, null);
  assert.deepEqual(r.findings, []); assert.deepEqual(r['findings-0'], []);
  for (const k of ['model-0', 'duration-0', 'findings-0']) assert.ok(JSON.stringify(r[k]).length < 1000, k);
  // a plan names its rig (and the rig's digest): sampled with the bodies it was planned with
  assert.equal(m.plan.rig, undefined); assert.equal(m.plan.body, 'ana'); assert.match(m.plan.rigDigest, /^[0-9a-f]{8}$/);
  const end = sampleMove(m, m.plan.seconds, { bodies }), i = ana.parts.findIndex((p) => p.name === 'forearm-n');
  assert.ok(Math.hypot(end.points[i][0] - 470, end.points[i][1] - 380) < 1e-9 * 116.2);
  assert.equal(end.points.length, 17); assert.equal(end.angles.length, 17); assert.deepEqual(end.down, [1, 1]); assert.ok(end.miss < 1e-9);
  assert.ok(Math.abs(end.x - 400) < 20 && end.y < 600, 'the centre of mass, over the feet');
  const start = placeParts(ana, m.plan.start), first = sampleMove(m, 0, { bodies });
  first.points.forEach((p, k) => assert.ok(Math.hypot(p[0] - start[k].end[0], p[1] - start[k].end[1]) < 1e-9, `part ${k}`));
  for (const f of ['foot-n', 'foot-f']) assert.ok(near(start[ana.parts.findIndex((p) => p.name === f)].start[1] + ana.footHeight, 600), 'the ankles stand the foot height above `from`');
  assert.ok(Object.isFrozen(r) && Object.isFrozen(m.plan) && Object.isFrozen(end.points));
  refused(() => sampleMove(m, 0.1), /^human: intents\[0\] moves body "ana", whose rig is not here: hand it in again \(\{bodies: \[rig\]\}\)/);
  refused(() => sampleMove(m, 0.1, { bodies: [humanRig({ name: 'ana', height: 300 })] }), /was planned on another rig named "ana"/);
});

test('done: an out-of-reach reach says "walk closer first" with a walk that works when applied (0.41.0), `from` on a first move, and each fix it offers clears it', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [700, 330] }], { bodies });
  const f = warns(r, 'reach-range')[0];
  assert.match(f.message, /^intents\[0\]: the hand ends [\d.]+ px short of to: \[700, 330\] — out of "ana"'s reach from where it stands$/);
  const m = f.fix.match(/^walk closer first: \{do: 'walk', body: 'ana', to: \[(-?\d+), 600\]\} before it; or stand there on "ana"'s first move: from: \[(-?\d+), 600\]; or reach nearer: to: \[(-?\d+), (-?\d+)\]$/);
  assert.ok(m, f.fix);
  // the walk applied: walked there first, the reach as written from where the walk ends — the finding gone
  const walked = planIntents([{ do: 'walk', body: 'ana', from: [400, 600], to: [Number(m[1]), 600] }, { do: 'reach', body: 'ana', to: [700, 330] }], { bodies });
  assert.deepEqual(walked.findings, []);
  assert.deepEqual(walked.plans[1].plan.start, walked.plans[0].plan.end);
  assert.equal(warns(planIntents([{ do: 'reach', body: 'ana', from: [Number(m[2]), 600], to: [700, 330] }], { bodies }), 'reach-range').length, 0);
  assert.equal(warns(planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [Number(m[3]), Number(m[4])] }], { bodies }), 'reach-range').length, 0);
  assert.equal(r['duration-0'].lean, true);
  // a later move cannot stand elsewhere, but it may walk there first
  const later = planIntents([REACH, { do: 'reach', body: 'ana', to: [700, 330] }], { bodies }).findings.find((x) => x.intent === 1 && x.critic === 'reach-range');
  assert.doesNotMatch(later.fix, /from:/); assert.match(later.fix, /^walk closer first: \{do: 'walk', body: 'ana', to: \[\d+, 600\]\} before it/);
  const behind = planIntents([REACH, { do: 'reach', body: 'ana', to: [100, 300] }], { bodies }).findings.find((x) => x.intent === 1 && x.critic === 'reach-range');
  assert.doesNotMatch(behind.fix, /do: 'walk'/, 'a walk goes forward: a step back or a turn is a later round');
});

test('a straight-down reach out of reach is continuous: no part moves more than 2 px between samples 1 ms apart, and its fix works', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [400, 445] }], { bodies }), s = sampleTrack(r.moves[0], { rate: 1000, bodies }).samples;
  for (let k = 1; k < s.length; k += 1) s[k].points.forEach((p, i) => assert.ok(Math.hypot(p[0] - s[k - 1].points[i][0], p[1] - s[k - 1].points[i][1]) < 2, `part ${i} at ${s[k].t}`));
  const f = warns(r, 'reach-range')[0], to = f.fix.match(/reach nearer: to: \[(-?\d+), (-?\d+)\]/);
  assert.ok(to, f.fix);
  assert.equal(warns(planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [Number(to[1]), Number(to[2])] }], { bodies }), 'reach-range').length, 0);
});

test('a point: the hand to POINT_REACH of the arm on the line toward the place, the head turning to look; mirrored for a body facing −1', () => {
  for (const [rig, toward] of [[ana, [900, 100]], [humanRig({ name: 'bo', height: 350, facing: -1 }), [-100, 100]]]) {
    const r = planIntents([{ do: 'point', body: rig.name, from: [400, 600], toward }], { bodies: [rig] }), m = r.moves[0], set = { bodies: [rig] };
    assert.equal(m.model, 'ik-point'); assert.deepEqual(r.findings, []);
    const [sx, sy] = m.plan.shoulder, end = sampleMove(m, m.plan.seconds, set), hand = end.points[rig.parts.findIndex((p) => p.name === 'forearm-n')];
    assert.ok(near(Math.hypot(hand[0] - sx, hand[1] - sy), POINT_REACH * m.plan.armReach, 1e-6));
    const cross = (hand[0] - sx) * (toward[1] - sy) - (hand[1] - sy) * (toward[0] - sx);
    assert.ok(Math.abs(cross) < 1e-3 && (hand[0] - sx) * (toward[0] - sx) > 0, 'on the line toward the place');
    const head = rig.parts.findIndex((p) => p.name === 'head'), a0 = sampleMove(m, 0, set).angles[head], a1 = end.angles[head];
    assert.ok(Math.abs(a1 - a0) > 0.1, 'the head turned'); assert.equal(m.plan.look.held, false);
    assert.ok(rig.facing * (a1 - a0) < 0, 'tipped back to look up');
  }
  assert.deepEqual(BODY_DOS, { reach: 'limb', point: 'limb', walk: 'walk' }); assert.deepEqual(USUAL_BODY_MODELS, { reach: 'ik-reach', point: 'ik-point', walk: 'footsteps' }); assert.deepEqual(HUMAN_MODELS.limb, ['ik-reach', 'ik-point']);
  assert.deepEqual([POINT_REACH, LEAN_FROM, MOST_BODIES, REACH_RANGE_MOST, JOINT_LIMIT_MOST], [0.9, 0.95, 8, 1, 1]);
  // pointing up behind: held at the shoulder's limit, and the fix that works points more ahead
  const back = planIntents([{ do: 'point', body: 'ana', from: [400, 600], toward: [100, 50] }], { bodies }), f = warns(back, 'joint-limit')[0];
  const toward = f.fix.match(/point more ahead: toward: \[(-?\d+), (-?\d+)\]/);
  assert.ok(toward, f.fix); assert.doesNotMatch(f.fix, /hand: 'far'/, 'both arms hang from one shoulder: the other hand would not clear it');
  assert.equal(warns(planIntents([{ do: 'point', body: 'ana', from: [400, 600], toward: [Number(toward[1]), Number(toward[2])] }], { bodies }), 'joint-limit').length, 0);
});

test("a body's moves run in list order, each from the pose the one before ended in; only the first gives from", () => {
  const r = planIntents([REACH, { do: 'point', body: 'ana', toward: [900, 200] }, { do: 'reach', body: 'ana', to: [450, 420], hand: 'far' }], { bodies });
  assert.deepEqual(r.plans[1].plan.start, r.plans[0].plan.end);
  assert.deepEqual(r.plans[2].plan.start, r.plans[1].plan.end);
  for (const k of [1, 2]) {
    const a = sampleMove(r.moves[k], 0, { bodies }).points, b = sampleMove(r.moves[k - 1], r.moves[k - 1].plan.seconds, { bodies }).points;
    a.forEach((p, j) => assert.ok(Math.hypot(p[0] - b[j][0], p[1] - b[j][1]) < 1e-9, `move ${k}, part ${j}`));
  }
  const mixed = planIntents([REACH, { do: 'reach', from: [0, 0], to: [300, 100] }, { do: 'point', body: 'ana', toward: [900, 200] }], { bodies });
  assert.deepEqual(mixed.plans[2].plan.start, mixed.plans[0].plan.end); assert.equal(mixed.choices[1].body, undefined);
  refused(() => planIntents([REACH, { ...REACH }], { bodies }), /^human: intents\[1\]: only a body's first move gives from — "ana" moves on from where its move before ended; leave from out$/);
  refused(() => planIntents([{ do: 'reach', body: 'ana', to: [1, 1] }], { bodies }), /^human: intents\[0\] is "ana"'s first move: give from: \[x, y\], the place on the floor where it stands$/);
  const next = planMove({ do: 'reach', body: 'ana', to: [450, 420] }, { bodies, start: r.plans[0].plan.end });
  assert.deepEqual(next.plan.start, r.plans[0].plan.end); assert.equal(next.plan.first, false); assert.equal(r.plans[0].plan.first, true);
});

test('refusals name the entry and the fix', () => {
  refused(() => planIntents([REACH]), /^human: intents\[0\]'s body is the name of a rig handed in as bodies \(none was\) — not "ana": planIntents\(intents, \{bodies: \[humanRig\(\{name: "ana", height: 350\}\)\]\}\)$/);
  refused(() => planIntents([{ ...REACH, body: 'bo' }], { bodies }), /bodies \("ana"\) — not "bo"/);
  refused(() => planIntents([{ do: 'wave', body: 'ana', from: [0, 600] }], { bodies }), /^human: intents\[0\] names a body, so its do is a body's move: 'reach', 'point', 'walk' — not "wave" \(look, wave, sit, stand, jump and fall come in later rounds\)$/);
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
  const m = planMove(REACH, { bodies });
  refused(() => anticipate(m), /^human: the move is a body's move: wrap its hand, not the whole body — wrapBody\(move, \[\{wrapper: 'anticipate'\}\]\), or the intent's wrap in planIntents$/);
  refused(() => wrapBody(planMove({ do: 'reach', from: [0, 0], to: [1, 1] }), []), /^human: wrapBody wraps a body's move/);
  refused(() => wrapBody(m, [{ wrapper: 'squash' }], { bodies }), /wrap\[0\] is \{wrapper, …its options\}/);
  refused(() => wrapBody(m, [{ wrapper: 'hold', at: 0.1, seconds: 0.2 }]), /whose rig is not here/);
});

test('wrapping winds the HAND back and the arm follows by IK: the feet never move, the end is the unwrapped end, jerk scores the model and the wrappers apart', () => {
  // from a bent arm (the reach before): a hanging arm is almost straight, so any pull back of its hand leaves its reach
  const B = { do: 'reach', body: 'ana', to: [480, 330] }, plain = planIntents([REACH, B], { bodies }), r = planIntents([REACH, { ...B, wrap: [{ wrapper: 'anticipate', share: 0.3 }, { wrapper: 'overshoot', by: 8 }] }], { bodies });
  const m = r.moves[1], hand = ana.parts.findIndex((p) => p.name === 'forearm-n'), feet = ['foot-n', 'foot-f'].map((f) => ana.parts.findIndex((p) => p.name === f));
  assert.deepEqual(m.wrappers, ['anticipate', 'overshoot']); assert.match(m.reason, /; then anticipate: a pull back .*; then overshoot: arrives 8 px past the end/);
  assert.ok(m.plan.seconds > plain.moves[1].plan.seconds); assert.equal(m.plan.driver.wrapper, 'overshoot');
  m.plan.end.angles.forEach((a, k) => assert.ok(near(a, plain.moves[1].plan.end.angles[k], 1e-9), 'a wrapper keeps the end'));
  const track = sampleTrack(m, { rate: 240, bodies }), h0 = track.samples[0].points[hand];
  for (const s of track.samples) for (const f of feet) assert.deepEqual(s.points[f], track.samples[0].points[f], 'a planted foot never moves');
  const wind = track.samples.find((s) => s.t > 0.05).points[hand], go = [480 - h0[0], 330 - h0[1]];
  assert.ok((wind[0] - h0[0]) * go[0] + (wind[1] - h0[1]) * go[1] < 0);
  assert.ok(track.base && track.base.samples.length > 0 && track.pushes === 4);
  assert.deepEqual(r.findings, []);
  // from the hanging arm, the wind-up leaves its reach: said, and the fix leaves that wrapper out
  const hanging = planIntents([{ ...REACH, wrap: [{ wrapper: 'anticipate', share: 0.3 }] }], { bodies }), f = warns(hanging, 'reach-range')[0];
  assert.match(f.message, /^intents\[0\]: at [\d.]+ s the hand is [\d.]+ px off its path, though it ends there/); assert.match(f.fix, /leave out the anticipate/);
  assert.deepEqual(wrapBody(planMove(REACH, { bodies }), [], { bodies }).plan, planMove(REACH, { bodies }).plan);
  assert.deepEqual(bodyAround(m.plan, m.plan.driver, { bodies }), { ...m.plan });
});

test('wrappers near full reach: the hand\'s miss at every sample is measured, and said truthfully with a fix that works', () => {
  for (const wrapper of [{ wrapper: 'overshoot', by: 30 }, { wrapper: 'follow-through', by: 30 }]) {
    const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [600, 360], wrap: [wrapper] }], { bodies }), m = r.moves[0];
    const worst = Math.max(...sampleTrack(m, { bodies }).samples.map((s) => s.miss)), f = r.findings.find((x) => x.critic === 'reach-range');
    if (worst > REACH_RANGE_MOST) assert.ok(f && f.level === 'warn', `a miss of ${worst} px is said`);
    else assert.equal(f, undefined);
    const note = r.findings.find((x) => x.critic === 'joint-limit' && x.level === 'note');
    if (note) assert.match(note.message, new RegExp(`within ${String(Math.round(worst * 10) / 10).replace('.', '\\.')} px of its path`));
  }
});

test('balance and the corrective step (§11.3): an off-balance reach is found and stepped under — a named strategy, chosen by rule and recorded, never a silent change', () => {
  // 0.40.0 found this reach past the heels; the decider now takes a step back first (the one 0.40.0 plan that changes)
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [260, 320] }], { bodies }), s = r['strategy-0'], p = r.plans[0].plan;
  assert.deepEqual(s, { strategy: 'corrective-step', rule: 'the reach leaves the support past the heels: a corrective step back first, the feet under it', over: s.over, side: 'heels', stepTo: [213, 600] });
  assert.ok(s.over > 0, 'found: the reach as written leaves the support');
  assert.deepEqual(r.findings, []);
  assert.equal(p.kind, 'corrective-step'); assert.equal(p.step.steps.travel, -1); assert.equal(r['contacts-0'].back, true); assert.equal(r['contacts-0'].footsteps, 3);
  assert.match(r.moves[0].reason, /^do: 'reach' → ik-reach, the usual for do: 'reach' — a corrective step first — 3 footsteps over 187 px/);
  assert.equal(r['duration-0'].corrective, 'step back'); assert.equal(r['duration-0'].stepTo, 213);
  const end = sampleMove(r.moves[0], p.seconds, { bodies }), hand = ana.parts.findIndex((q) => q.name === 'forearm-n');
  assert.ok(Math.hypot(end.points[hand][0] - 260, end.points[hand][1] - 320) < 1e-9 * 116.2, 'the reach as written, from where the step ends');
  for (const k of ['strategy-0', 'contacts-0']) assert.ok(JSON.stringify(r[k]).length < 1000, k);
  // past the toes (a rig carrying a heavy hand): a step forward
  const bo = humanRig({ name: 'bo', height: 350 }), heavy = { ...bo, parts: bo.parts.map((q) => (q.name === 'hand-n' ? { ...q, mass: 0.25 } : q)) };
  const fwd = planIntents([{ do: 'reach', body: 'bo', from: [400, 600], to: [560, 380] }], { bodies: [heavy] });
  assert.equal(fwd['strategy-0'].strategy, 'corrective-step'); assert.equal(fwd['strategy-0'].side, 'toes'); assert.deepEqual(fwd['strategy-0'].stepTo, [416, 600]);
  assert.deepEqual(fwd.findings, []);
  // the shortest step that works (every eighth of a step tried), and never out of the frame: from x 10 in a frame
  // 1600 wide no step back fits, so the reach is as written and its findings say so
  const edge = planIntents([{ do: 'reach', body: 'ana', from: [10, 600], to: [-130, 320] }], { bodies, frame: [1600, 900] });
  assert.equal(edge['strategy-0'].strategy, 'as-written'); assert.ok(warns(edge, 'balance').length > 0);
  // no step keeps it over the feet: planned as written, and the balance critic says so, with a fix that works
  const no = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [200, 200] }], { bodies }), f = warns(no, 'balance')[0];
  assert.equal(no['strategy-0'].strategy, 'as-written'); assert.equal(no['strategy-0'].rule, 'the reach leaves the support and no step within two steps (and the frame) keeps it over the feet: the balance critic says so');
  assert.equal(no.plans[0].plan.kind, undefined, 'as written: the 0.40.0 plan');
  assert.match(f.message, /^intents\[0\]: at [\d.]+ s its centre of mass is [\d.]+ px past its heels — it would tip over$/);
  const to = f.fix.match(/reach nearer: to: \[(-?\d+), (-?\d+)\]/);
  assert.ok(to, f.fix);
  assert.equal(warns(planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [Number(to[1]), Number(to[2])] }], { bodies }), 'balance').length, 0);
  // standing still balances: a reach in front is as written, and finds nothing
  const still = planIntents([REACH], { bodies });
  assert.equal(warns(still, 'balance').length, 0); assert.equal(still['strategy-0'].strategy, 'as-written'); assert.equal(still['strategy-0'].rule, 'the move keeps its centre of mass over its feet');
});

test('joint-limit: a reach the shoulder cannot make is found, naming the joint; the other hand is offered only when it clears it', () => {
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [330, 230] }], { bodies }), f = warns(r, 'joint-limit')[0];
  assert.match(f.message, /^intents\[0\]: at [\d.]+ s the upper-arm-n joint is held at its limit, which moves the hand [\d.]+ px off its solve — the limb would bend past what it can$/);
  assert.doesNotMatch(f.fix, /hand: 'far'/);
  assert.equal(r['duration-0'].clamped, 'upper-arm-n'); assert.ok(r['duration-0'].clampMoved > JOINT_LIMIT_MOST);
  const lean = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [540, 450] }], { bodies }).findings.find((x) => x.critic === 'joint-limit');
  assert.equal(lean.level, 'note'); assert.match(lean.message, /the back-low joint reached its limit at \d+ samples?, and the hand stayed within [\d.]+ px of its path/);
});

test('a free joint that turns past half a turn never jumps between samples: its whole turns are found when the plan is made', () => {
  const crane = { name: 'crane', parts: [{ name: 'base', parent: null, length: 0, mass: 1 }, { name: 'upper', parent: 'base', length: 60, mass: 1, rest: Math.PI / 2 }, { name: 'lower', parent: 'upper', length: 50, mass: 1 }],
    chains: [{ name: 'arm-n', parts: ['upper', 'lower'], solver: 'two-bone', bend: 'back' }] };
  const m = planIntents([{ do: 'reach', body: 'crane', from: [0, 500], to: [-5, 290] }], { bodies: [crane] }).moves[0];
  assert.ok(m.plan.turns.length >= 1);
  for (const rate of [60, 240, 997]) {
    const s = sampleTrack(m, { rate, bodies: [crane] }).samples;
    for (let k = 1; k < s.length; k += 1) s[k].angles.forEach((a, i) => assert.ok(Math.abs(a - s[k - 1].angles[i]) < Math.PI, `part ${i} at ${s[k].t}`));
  }
  const { at, joint } = m.plan.turns[0], part = m.plan.chainParts[joint];
  assert.ok(Math.abs(sampleMove(m, at, { bodies: [crane] }).angles[part] - sampleMove(m, at - 1e-9, { bodies: [crane] }).angles[part]) < 1e-3);
});

test('checkMove reads a critic on the point its model names: the hand, not the centre of mass', () => {
  const m = planMove({ ...REACH, model: { name: 'ik-reach', bend: 0 } }, { bodies });
  const c = checkMove(m, { bodies });
  assert.deepEqual(Object.keys(c.measures), ['reach-range', 'joint-limit', 'balance', 'jerk', 'arc']);
  assert.ok(c.measures.arc < 1e-9, 'a straight hand: the arc read the hand');
  assert.deepEqual(c.findings.map((f) => f.critic), ['arc']);
  assert.equal(c.findings[0].fix, "bow it: model: {name: 'ik-reach', bend: 0.06}");
  refused(() => checkMove({ ...m, plan: { ...m.plan, points: {} } }, { bodies }), /the critic "jerk" reads the point "hand", which the plan does not name/);
});

test("a tool's own limb model is handed the body and its start pose, and its checks may name a point", () => {
  let seen;
  const own = { family: 'limb', name: 'reel:stiff', options: [], checks: [{ critic: 'arc', point: 'hand' }],
    plan(intent, context) { seen = context; const r = context.body; return { seconds: 0.5, end: context.start, start: context.start, rig: r, points: { hand: 'forearm-n' }, body: r.name, driver: { seconds: 0.5 } }; },
    sample(plan, t) { return { x: t, y: 0, points: Array.from({ length: 17 }, (_, i) => [i + t * 100, 0]) }; } };
  const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [470, 380], model: 'reel:stiff' }, { do: 'point', body: 'ana', toward: [900, 100] }], { bodies, models: [own] });
  assert.equal(seen.body, ana); assert.deepEqual(seen.start, restPose(ana, { root: [400, 600 - 185.5] })); assert.equal(seen.first, true);
  assert.deepEqual(r.plans[1].plan.start, r.plans[0].plan.end);
  assert.equal(r.chose, 'own'); assert.deepEqual(r.findings.filter((f) => f.intent === 0).map((f) => f.critic), ['arc']);
  refused(() => planIntents([], { models: [{ ...own, checks: [{ critic: 'arc' }] }] }), /models\[0\] \(reel:stiff\)'s checks\[0\] is a critic's name, or \{critic, point\}/);
  refused(() => planIntents([], { models: [{ ...own, checks: [{ critic: 'nope', point: 'hand' }] }] }), /names the check "nope", which is no critic/);
  const endless = { ...own, name: 'reel:endless', plan: (i, c) => ({ seconds: 0.5, rig: c.body, points: { hand: 'forearm-n' } }) };
  refused(() => planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [1, 1], model: 'reel:endless' }], { bodies, models: [endless] }), /the model "reel:endless" moves body "ana" and its plan gives no end pose \(plan.end\)/);
});

test('the record stays small: a plan names its rig; 64 body moves are under 1 MB of result', () => {
  const list = [{ do: 'reach', body: 'ana', from: [400, 600], to: [470, 380] }, ...Array.from({ length: 63 }, (_, i) => (i % 2 ? { do: 'reach', body: 'ana', to: [420 + i, 400] } : { do: 'point', body: 'ana', toward: [900, 100 + i] }))];
  const r = planIntents(list, { bodies }), size = JSON.stringify(r).length;
  assert.ok(size < 1_000_000, `${size} bytes`);
  assert.ok(JSON.stringify(r.plans[0].plan).length < 2500, `${JSON.stringify(r.plans[0].plan).length} bytes a plan`);
});
