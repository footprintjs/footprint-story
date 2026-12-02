// footprint-story/body · planSteps (round 2A of docs/design/2026-11-bodies.md §4): the gait numbers from the leg against
// the design's table, the footsteps from a path (the last lands on its end), the contact phases, purity, every refusal.
// Floats are held to 1e-6 (portable: CI is Linux), integers and words exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { humanRig, planSteps, gaitOf, PACE_FROUDE, WALK_RUN_FROUDE, STANCE_SHARE, DOUBLE_SHARE, MOST_STEPS } from '../body.js';
import { GRAVITY } from '../human.js';
import { GRAVITY as BODY_GRAVITY, legLengthOf } from '../src/body/steps.js';

const ana = humanRig({ name: 'ana', height: 350 });
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);
const refused = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });

test('the gait from the leg: the design\'s table at L = 185.5 px, Fr 0.2 — speed, stride, step, cadence', () => {
  assert.equal(BODY_GRAVITY, GRAVITY, 'one gravity: the body door keeps the human door\'s number');
  close(legLengthOf(ana), 0.53 * 350);   // thigh + shin + the foot's height: Winter's hip height
  const g = gaitOf(ana);
  assert.equal(g.pace, 'walk'); close(g.froude, 0.2);
  close(g.speed, Math.sqrt(0.2 * 1960 * 185.5)); assert.equal(Math.round(g.speed), 270);                    // 270 px/s (1.35 m/s)
  close(g.stride, 2.3 * 185.5 * 0.2 ** 0.3); assert.equal(Math.round(g.stride), 263);                       // Alexander 1976
  close(g.step, g.stride / 2); assert.equal(Math.round(g.step), 132);
  close(g.cadence, g.speed / g.step); assert.equal(Math.round(g.cadence * 100) / 100, 2.05); assert.equal(Math.round(g.perMinute), 123);
  close(g.stepSeconds, 1 / g.cadence);
  assert.deepEqual(PACE_FROUDE, { stroll: 0.1, walk: 0.2, brisk: 0.35 }); assert.equal(WALK_RUN_FROUDE, 0.5);
  assert.equal(STANCE_SHARE, 0.6); assert.equal(DOUBLE_SHARE, 0.1); assert.equal(MOST_STEPS, 512);
  // a speed given sets the Froude number; the same speed gives the same step as its pace
  const s = gaitOf(ana, { speed: g.speed });
  assert.equal(s.pace, null); close(s.froude, 0.2); close(s.step, g.step);
});

test('cadence: within the measured 90 to 140 steps a minute over the pace words, for people 1.70 m to 1.90 m tall (340 to 380 px)', () => {
  for (const height of [340, 350, 360, 380]) {
    const rig = humanRig({ name: 'p', height }), per = Object.keys(PACE_FROUDE).map((pace) => gaitOf(rig, { pace }).perMinute);
    for (const c of per) assert.ok(c >= 90 && c <= 140, `${c} steps a minute at ${height} px`);
    assert.ok(per[0] < per[1] && per[1] < per[2], 'a brisker pace, a quicker cadence');
  }
  // at 350 px: 107, 123, 137
  assert.deepEqual(Object.keys(PACE_FROUDE).map((pace) => Math.round(gaitOf(ana, { pace }).perMinute)), [107, 123, 137]);
});

test('footsteps from a path: evened steps, the last lands on `to`, feet alternating, the first a step from standing, the last brings the feet together', () => {
  const p = planSteps(ana, [[400, 600], [900, 600]]), T = p.stepSeconds;
  assert.equal(p.steps, 4); close(p.step, 125); close(p.distance, 500); assert.deepEqual(p.to, [900, 600]); assert.deepEqual(p.from, [400, 600]);
  assert.equal(p.travel, 1); assert.equal(p.facing, 1); assert.equal(p.lead, 'foot-n'); assert.equal(p.floor, 600);
  assert.deepEqual(p.footsteps.map((f) => f.foot), ['foot-n', 'foot-f', 'foot-n', 'foot-f', 'foot-n']);
  assert.deepEqual(p.footsteps.map((f) => f.place[0]), [525, 650, 775, 900, 900]);
  assert.deepEqual(p.footsteps[p.footsteps.length - 1].place, [900, 600]); assert.deepEqual(p.footsteps[p.footsteps.length - 2].place, [900, 600]);
  assert.deepEqual(p.standing.map((s) => [s.foot, s.place]), [['foot-n', [400, 600]], ['foot-f', [400, 600]]]);
  // contact phases: a foot lands every T and is down 1.2 T (0.6 of a cycle), lifting 0.2 T (0.1 of a cycle) after the other lands
  p.footsteps.slice(0, -2).forEach((f, k) => { close(f.down[0], (k + 1) * T); close(f.down[1] - f.down[0], 2 * STANCE_SHARE * T); });
  close(p.standing[0].down[1], 2 * DOUBLE_SHARE * T); close(p.standing[1].down[1], T + 2 * DOUBLE_SHARE * T);
  close(p.seconds, (p.steps + 1.2) * T);
  for (const f of p.footsteps.slice(-2)) close(f.down[1], p.seconds);
  // at every moment at least one foot is down, and both for 0.2 T after each landing
  const all = [...p.standing, ...p.footsteps];
  for (let t = 0; t <= p.seconds; t += T / 50) assert.ok(all.some((c) => t >= c.down[0] - 1e-12 && t <= c.down[1] + 1e-12), `a foot down at ${t}`);
  // a short walk is one step and the closing one; a path walks through its points to its last
  const one = planSteps(ana, [[400, 600], [450, 600]]);
  assert.equal(one.steps, 1); assert.deepEqual(one.footsteps.map((f) => [f.foot, f.place[0]]), [['foot-n', 450], ['foot-f', 450]]);
  const path = planSteps(ana, [[400, 600], [500, 600], [500, 600], [760, 600]]);
  close(path.distance, 360); assert.deepEqual(path.to, [760, 600]); assert.equal(path.steps, 3);
});

test('facing −1 walks along −x; a step back (back: true) goes behind, the body still facing its way; the same input gives the same plan, frozen', () => {
  const lea = humanRig({ name: 'lea', height: 350, facing: -1 }), p = planSteps(lea, [[400, 600], [-100, 600]]), q = planSteps(ana, [[400, 600], [900, 600]]);
  assert.deepEqual(p.footsteps.map((f) => 800 - f.place[0]), q.footsteps.map((f) => f.place[0]));
  assert.deepEqual(p.footsteps.map((f) => f.down), q.footsteps.map((f) => f.down));
  const back = planSteps(ana, [[400, 600], [300, 600]], { pace: 'stroll', back: true });
  assert.equal(back.travel, -1); assert.equal(back.facing, 1); assert.deepEqual(back.to, [300, 600]); assert.ok(back.footsteps.every((f) => f.place[0] < 400));
  assert.deepEqual(planSteps(ana, [[400, 600], [900, 600]], { pace: 'brisk' }), planSteps(ana, [[400, 600], [900, 600]], { pace: 'brisk' }));
  assert.ok(Object.isFrozen(q) && Object.isFrozen(q.footsteps) && Object.isFrozen(q.footsteps[0].down) && Object.isFrozen(q.gait));
});

test('refusals name the entry and the fix', () => {
  const fastest = Math.floor(Math.sqrt(0.5 * 1960 * 185.5));
  refused(() => gaitOf(ana, { speed: 500 }), new RegExp(`^body: a walk's speed 500 px/s is a run for rig "ana" \\(Froude 0\\.69 past 0\\.5, the walk–run change\\): the fastest walk is speed: ${fastest}, or pace: 'brisk'$`));
  refused(() => gaitOf(ana, { pace: 'run' }), /a walk's pace is 'stroll', 'walk', 'brisk' — not "run"/);
  refused(() => gaitOf(ana, { pace: 'walk', speed: 100 }), /a walk gives pace or speed, not both/);
  refused(() => gaitOf(ana, { speed: 0 }), /a walk's speed is px a second, a number above 0 — not 0/);
  refused(() => gaitOf(ana, { pace: 'walk', jog: 1 }), /a walk's gait takes pace, speed, back — not "jog"/);
  refused(() => gaitOf(ana, { back: 'yes' }), /a walk's back is true/);
  refused(() => planSteps(ana, [[400, 600], [900, 500]]), /^body: a walk's path\[1\] is \[900, 500\], off the floor it stands on \(y 600\): in the side plane a walk stays on its floor — give \[900, 600\] \(stairs and slopes come later\)$/);
  refused(() => planSteps(ana, [[400, 600], [300, 600]]), /path\[1\] lies behind rig "ana" \(it faces \+x\): turning round flips facing, the rig's own — a turn step comes in a later round/);
  refused(() => planSteps(ana, [[400, 600], [500, 600]], { back: true }), /path\[1\] lies in front of rig "ana", and it steps back/);
  refused(() => planSteps(ana, [[400, 600], [400, 600]]), /a walk's path ends where rig "ana" stands \(\[400, 600\]\): give a place to walk to/);
  refused(() => planSteps(ana, [[0, 600], [200000, 600]]), /a walk's path is 200000 px long — at most 100000: split it into walks/);
  refused(() => planSteps(ana, [[0, 600], [90000, 600]], { pace: 'stroll' }), /a walk of 90000 px is \d+ footsteps at a step of [\d.]+ px — at most 512: split it into walks/);
  refused(() => planSteps(ana, [[0, 600]]), /a walk's path \(the floor point it stands on, then the places it walks through\) is a list of 2 to 1024/);
  refused(() => planSteps(ana, [[0, 600], [NaN, 600]]), /a walk's path\[1\] is a point/);
  const stool = { name: 'stool', parts: [{ name: 'seat', parent: null, length: 0, mass: 1 }, { name: 'leg', parent: 'seat', length: 40, mass: 1 }], feet: ['leg'] };
  refused(() => planSteps(stool, [[0, 600], [10, 600]]), /rig "stool" walks on two feet, and it has 1 \(feet: \["leg"\]\) — a gait on four feet comes later/);
  const pegs = { name: 'pegs', parts: [{ name: 'hip', parent: null, length: 0, mass: 1 }, { name: 'a', parent: 'hip', length: 40, mass: 1, rest: 1.5 }, { name: 'b', parent: 'hip', length: 40, mass: 1, rest: 1.5 }], feet: ['a', 'b'] };
  refused(() => planSteps(pegs, [[0, 600], [10, 600]]), /rig "pegs"'s foot "a" hangs from "hip", which ends no two-bone chain/);
});
