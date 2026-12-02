/**
 * The `walk` family: a body walked along its floor by footsteps (docs/design/2026-11-bodies.md §4).
 *
 *   footsteps  { do: 'walk', body, to | path, speed? | pace?, from? }   the footsteps from the path (footprint-story/body ·
 *              planSteps: the gait from the leg, the contact phases), then at each t the hip, the feet and the joints
 *
 *   buildWalk(rig, start, spec)   a walk plan from a start pose: spec {who, to | path, gait: {pace?, speed?}, first}
 *   walkPoseAt(rig, plan, t)      {pose, clamp, bound, clampPart, down, slip}: the pose at t, and what the solve reports
 *   sampleWalk(plan, t)           {x, y (the centre of mass), points, angles, down (1 or 0 a foot), clamp, bound, clampPart}
 *   walkBalance(rig, plan)        {value, at, side, xcom}: the balance margin of a walk (the critic and the fixes read it)
 *
 * PER SAMPLE (§4), every solve from the walk's start pose and the plan alone (§3, purity):
 *   1. the hip rides an arc over the stance foot (an inverted pendulum, Cavagna, Heglund & Taylor 1977): over a foot in
 *      single support it rises toward the arc of radius `knee` about the ankle — the leg's reach with the knee bent
 *      KNEE_SOFT — and in double support it is held at the lowest height from which both planted ankles lie within that
 *      arc. So every planted knee is bent at least KNEE_SOFT while the body walks, and every planted ankle is in reach.
 *   2. a planted foot lies flat on its footstep, its ankle held exactly (two-bone IK, closed form) — until its ankle would
 *      bend past its window: then its planned pitch (`contactPitches`, found when the plan is made) turns it about the
 *      point that holds — walking on, the heel lifts and the foot turns about its TOE to toe-off; stepping back, the foot
 *      lands toe first and its toe lifts about the ankle at push-off. The toe never goes through the floor (0.41.0's
 *      first cut clamped the foot about a pinned ankle and drove the toe 4 to 21 px under it).
 *   3. a swinging foot travels from where it left the floor to where it sets down by minimum jerk, lifted 16u²(1 − u)² by
 *      FOOT_LIFT, its path kept within the leg's reach — no further from the hip than at its two ends, and through
 *      mid-swing no further than the leg with its knee bent SWING_KNEE — so the swing knee is never straighter than at its
 *      ends, folds through mid-swing, and the ankle follows its path exactly; the toe pitches down and back (TOE_PITCH)
 *      as far as the ankle's window holds it and never below the floor. Each leg is solved by twoBone from the hip;
 *   4. the arms swing opposite to the legs (ARM_SWING), each with its own side's leg; the torso leans into the walk by
 *      WALK_LEAN as the hip moves at the walk's speed.
 * The hip starts and stops at rest: it leaves the start pose's height and place over the first step and comes back to
 * that height over the feet together at the end, so a walk ends in its start pose moved along the floor (§6: a body's
 * next move starts from it). Both ankles must stand under the hip at the start (standing, as every body's move leaves it).
 */
import { refuse, stored, readPoint, readPoints, isRecord } from '../read.js';
import { placeParts, centreOf } from '../../body/pose.js';
import { twoBone } from '../../body/twoBone.js';
import { clampPose } from '../../body/limits.js';
import { planSteps, legsOf, GRAVITY } from '../../body/steps.js';
import { minJerk } from '../../timing/minJerk.js';
import { intentKeys, round } from '../models/options.js';
import { floorOf, rigDigest } from './bodies.js';
import { supportOf, overSupport, BALANCE_MARGIN, HEEL_SHARE } from './measures.js';

/** The stance knee's least bend while walking (rad, ours): a straight stance knee reads as stilts; the arc it sets then
 *  sets the hip's height. */
export const KNEE_SOFT = 0.1;
/** The swinging foot's lift at mid-swing, as a share of the hip height (ours): clears the floor visibly at frame size;
 *  real toe clearance (1–2 cm) would not show. */
export const FOOT_LIFT = 0.08;
/** The arms' swing either way (rad, ours): visible, opposite to the legs; amplitudes vary widely between people. */
export const ARM_SWING = 0.3;
/** The torso's lean into the walk at the walk's speed (rad, ours): a small lean reads as going somewhere. */
export const WALK_LEAN = 0.05;
/** The swinging foot's toe-down pitch at mid-swing (rad, ours): a foot carried flat through the air reads as a skate. */
export const TOE_PITCH = 0.25;
/** The most a planted ankle may miss its footstep before the walk is refused (px): the solve is closed form, so anything
 *  past rounding is a hip planned out of the leg's reach — a bug, said, never drawn. */
const PLANTED_MOST = 1e-6;
const TURN = 2 * Math.PI;

const index = (rig, name) => rig.parts.findIndex((p) => p.name === name);

/** The arm that swings with each leg (the arm chain whose first part is on the leg's layer), and the part the torso leans by. */
function armsOf(rig, legs) {
  return legs.map((leg) => {
    const layer = rig.parts[leg.foot].layer;
    const arm = rig.chains.find((c) => c.solver === 'two-bone' && /^arm-/.test(c.name) && rig.parts[index(rig, c.parts[0])].layer === layer);
    return arm ? index(rig, arm.parts[0]) : -1;
  });
}

/** The walk's numbers that the samples read, from the steps and the start pose (see the head of the file). */
function frameOf(rig, start, steps, who) {
  const legs = legsOf(rig), placed = placeParts(rig, start), f = rig.facing;
  const hip = placed[legs[0].parts[0]].start, ankles = legs.map((l) => placed[l.parts[1]].end);
  const reach = Math.min(...legs.map((l) => l.length));
  for (const a of ankles) if (Math.abs(a[0] - hip[0]) > 1e-6 * reach || Math.abs(a[1] - ankles[0][1]) > 1e-6 * reach) refuse(`${who}: rig "${rig.name}" walks from standing, both ankles under its hip — its start pose has them at x ${ankles.map((p) => round(p[0], 2)).join(' and ')} under a hip at x ${round(hip[0], 2)}`);
  for (const l of legs) if (Math.hypot(...[0, 1].map((k) => placed[l.parts[0]].start[k] - hip[k])) > 1e-9 * reach) refuse(`${who}: rig "${rig.name}"'s legs hang from one hip — its legs start apart`);
  // the knee's arc: the leg's reach with the knee bent KNEE_SOFT (the law of cosines on the two parts)
  const l1 = Math.min(...legs.map((l) => rig.parts[l.parts[0]].length)), l2 = Math.min(...legs.map((l) => rig.parts[l.parts[1]].length));
  const knee = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(KNEE_SOFT));
  const far = 0.6 * steps.step;   // the farthest a planted ankle lies from under the hip in double support
  if (!(far < 0.98 * knee)) refuse(`${who}: rig "${rig.name}"'s legs are too short for a step of ${round(steps.step, 1)} px — give a slower pace`);
  const stand = ankles[0][1] - hip[1], swingReach = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(SWING_KNEE));
  return { legs, arms: armsOf(rig, legs), lean: rig.chains.some((c) => c.name === 'spine') ? index(rig, rig.chains.find((c) => c.name === 'spine').parts[0]) : -1,
    hipOffset: [hip[0] - start.root[0], hip[1] - start.root[1]], x0: hip[0], ankleY: ankles[0][1], stand, low: Math.min(stand, Math.sqrt(knee * knee - far * far)), knee, swingReach, facing: f };
}

/**
 * A walk plan (no rig in it: it names its body and the rig's digest). `spec`: {who, path (the places after the start), gait, first}.
 */
export function buildWalk(rig, start, spec) {
  const { who } = spec, f = rig.facing, stand = floorOf(rig, start);
  const steps = planSteps(rig, [stand, ...spec.path], { ...(spec.gait ?? {}), ...(spec.back ? { back: true } : {}) });
  const fr = frameOf(rig, start, steps, who);
  const contacts = Object.freeze([...steps.standing, ...steps.footsteps].map((c) => Object.freeze({ foot: c.foot, place: c.place, down: c.down })));
  const g = steps.gait;
  const basis = { body: rig.name, legLength: g.legLength, froude: g.froude, pace: g.pace, speed: g.speed, stride: g.stride, step: steps.step, steps: steps.steps, cadence: g.cadence, perMinute: g.perMinute, seconds: steps.seconds };
  const plan = { kind: 'walk', seconds: steps.seconds, pushes: steps.footsteps.length, body: rig.name, rigDigest: rigDigest(rig), first: spec.first === true, start, end: start,
    steps: { from: steps.from, to: steps.to, distance: steps.distance, steps: steps.steps, step: steps.step, stepSeconds: steps.stepSeconds, seconds: steps.seconds, lead: steps.lead, facing: f, travel: steps.travel },
    world: { floor: steps.from[1] }, radius: 0, contacts, frame: { ...fr, legs: fr.legs.map((l) => ({ foot: l.foot, chain: l.chain, parts: [...l.parts] })) }, aim: 'to', target: [...steps.to], stand: [...stand],
    points: Object.fromEntries(fr.legs.map((l, j) => [`ankle-${j}`, rig.parts[l.parts[1]].name])), basis,
    why: `${steps.footsteps.length} footsteps over ${round(steps.distance, 1)} px: a step of ${round(steps.step, 1)} px at ${round(g.perMinute, 0)} steps a minute (Froude ${round(g.froude, 2)}: ${g.pace ? `pace '${g.pace}'` : `speed ${round(g.speed, 0)} px/s`}), the stride from the leg's ${round(g.legLength, 1)} px` };
  const made = withToeOffs(rig, plan);
  made.end = walkPoseAt(rig, made, steps.seconds).pose;
  return made;
}

// ---- the hip ------------------------------------------------------------------------------------------------------

/** The start's Hermite curve in steps (from rest to the steady line, 0.5 step in 1.1 T, arriving at a step a T). */
const startX = (u) => 0.5 * (3 * u * u - 2 * u * u * u) + 1.1 * (u * u * u - u * u);
const startV = (u) => 0.5 * (6 * u - 6 * u * u) + 1.1 * (3 * u * u - 2 * u);

/** How far along the hip is at t (px, along the way it faces) and how fast (px/s). Continuous with its speed: it starts
 *  and stops at rest and between goes a step every T, over the middle of each double support. */
export function hipTravel(steps, t) {
  const T = steps.stepSeconds, n = steps.steps, s = steps.step, D = steps.distance, tA = 1.1 * T, tB = (n + 0.1) * T, tE = steps.seconds;
  if (!(t > 0)) return { x: 0, v: 0 };
  if (t < tA) { const u = t / tA; return { x: s * startX(u), v: (s * startV(u)) / tA }; }
  if (t <= tB) return { x: s * (t / T - 0.6), v: s / T };
  if (t < tE) { const u = (tE - t) / tA; return { x: D - s * startX(u), v: (s * startV(u)) / tA }; }
  return { x: D, v: 0 };
}

/** The hip's height above the ankles at t, for the hip `x` along (see the head of the file). */
function hipHeight(steps, fr, t, x) {
  const T = steps.stepSeconds, n = steps.steps, s = steps.step, tE = steps.seconds, { stand, low, knee } = fr;
  if (t < T) return stand - (stand - low) * minJerk(t / T);
  if (t > tE - T) return stand - (stand - low) * minJerk((tE - t) / T);
  const k = Math.min(Math.floor(t / T), n), into = t - k * T;
  if (k >= n || into <= 0.2 * T) return low;
  const v = (into - 0.2 * T) / (0.8 * T), d = x - k * s, arc = Math.sqrt(Math.max(0, knee * knee - d * d));
  return low + (arc - low) * Math.sin(Math.PI * v) ** 2;
}

// ---- the feet -----------------------------------------------------------------------------------------------------

/** Where the hip joint is at t: [x, y]. */
function hipAt(plan, t) {
  const { frame: fr, steps } = plan, tt = Math.min(Math.max(t, 0), steps.seconds), { x } = hipTravel(steps, tt);
  return [fr.x0 + fr.facing * steps.travel * x, fr.ankleY - hipHeight(steps, fr, tt, x)];
}

/** A pose with its root under the hip at `hip`, every angle the start's: what a leg is solved on (legs hang from the root,
 *  so the arms and the lean never move them). */
const poseAt = (plan, hip, angles = plan.start.angles) => ({ root: [hip[0] - plan.frame.hipOffset[0], hip[1] - plan.frame.hipOffset[1]], turn: plan.start.turn, angles });

/** How far a relative angle lies outside its window as the body faces (0 inside), the window read nearest its middle. */
function outside(rig, i, rel) {
  const limit = rig.parts[i].limit;
  if (limit === null) return 0;
  const [lo, hi] = rig.facing === 1 ? limit : [-limit[1], -limit[0]], r = rel + Math.round(((lo + hi) / 2 - rel) / TURN) * TURN;
  return Math.max(lo - r, r - hi, 0);
}

/** The pitches (written frame, [least, most]) a foot may take on a shin at world angle `shin`, its window as the body
 *  faces read nearest its rest; null for a free ankle. */
function windowOf(rig, i, shin) {
  const limit = rig.parts[i].limit;
  if (limit === null) return null;
  const f = rig.facing, [lo, hi] = f === 1 ? limit : [-limit[1], -limit[0]];
  // facing +1: pitch = shin + rel; facing −1: pitch = π − shin − rel
  const a = f === 1 ? [shin + lo, shin + hi] : [Math.PI - shin - hi, Math.PI - shin - lo], k = Math.round(-(a[0] + a[1]) / 2 / TURN) * TURN;
  return [a[0] + k, a[1] + k];
}

/** The most a planted foot pitches about its toe (rad, ours): about the steepest a foot leaves the floor at in gait. */
const MOST_HEEL = Math.PI / 3;
/** Where in its stance a heel may start to lift (shares of a step after the foot lands, tried in turn; ours: heel-off
 *  comes about 30–40% into the cycle, Perry & Burnfield). */
const HEEL_FROM = Object.freeze([0.6, 0.5, 0.4, 0.3]);
/** How many times a heel rise is checked between heel-off and toe-off when the plan is made (ours). */
const HEEL_CHECKS = 48;

/** A planted foot's toe (fixed while it is down) and its ankle when the foot pitches by p about it. */
function footArc(rig, plan, j, c) {
  const fr = plan.frame, f = fr.facing, Lf = rig.parts[fr.legs[j].foot].length, toe = [c.place[0] + f * Lf, fr.ankleY];
  // a pitch toe-down (p > 0) turns the foot about its toe, the heel rising; toe-up (p < 0, a step back's push-off) about
  // its ankle, which then holds
  return { toe, ankleOf: (p) => (p > 0 ? [toe[0] - f * Lf * Math.cos(p), toe[1] - Lf * Math.sin(p)] : [c.place[0], fr.ankleY]) };
}

/** How far the planted foot's ankle angle lies outside its window at t with the foot pitched by p (0: inside). */
function heelMiss(rig, plan, j, c, t, p) {
  const fr = plan.frame, leg = fr.legs[j], solved = twoBone(rig, poseAt(plan, hipAt(plan, t)), leg.chain, footArc(rig, plan, j, c).ankleOf(p));
  return outside(rig, leg.foot, (fr.facing === 1 ? p : Math.PI - p) - placeParts(rig, solved.pose)[leg.parts[1]].angle);
}

/**
 * The least pitch the ways given allow — toe-down (+, about the toe) or toe-up (−, about the ankle): toe-off turns the
 * way the body goes (walking on, about the toe), a landing the other (walking on, heel first: the toe up) — from which
 * every steeper one that way keeps the planted foot's ankle in
 * its window at t (on a grid of 64 a side, then halved to the root): 0 when flat keeps it; the way that needs the least.
 * WHY "every steeper one": the pitches that work may come in two runs (a knee near straight turns the shin faster than
 * the foot pitches), and only the far run lasts — so a planned pitch aims there, and is smooth in time.
 */
function leastPitch(rig, plan, j, c, t, ways) {
  if (!(heelMiss(rig, plan, j, c, t, 0) > 0)) return 0;
  let best = null;
  for (const way of ways) {
    const grid = Array.from({ length: 65 }, (_, k) => (way * MOST_HEEL * k) / 64), ok = grid.map((p) => heelMiss(rig, plan, j, c, t, p) === 0);
    if (!ok[64]) continue;
    let k = 64;
    while (k > 0 && ok[k - 1]) k -= 1;
    let lo = grid[k - 1], hi = grid[k];
    for (let n = 0; n < 40; n += 1) { const mid = (lo + hi) / 2; if (heelMiss(rig, plan, j, c, t, mid) > 0) lo = mid; else hi = mid; }
    if (best === null || Math.abs(hi) < Math.abs(best)) best = hi;
  }
  // none works: the steepest, and the clamp (said by joint-limit) does the rest
  return best ?? ways[0] * MOST_HEEL;
}

/** A pitch eased from `p` at `from` to 0 at `to` (landing: cos) or from 0 at `from` to `p` at `to` (toe-off: sin). */
const easeIn = (r, t) => (!r || t >= r.to ? 0 : r.pitch * Math.cos((Math.PI / 2) * Math.max(0, (t - r.from) / (r.to - r.from))));
const easeOff = (r, t) => (!r || t <= r.from ? 0 : r.pitch * Math.sin((Math.PI / 2) * Math.min(1, (t - r.from) / (r.to - r.from))));

/** Whether a pitch curve keeps the ankle in its window at HEEL_CHECKS checks over [from, to]. */
function keeps(rig, plan, j, c, from, to, pitchAt) {
  for (let i = 0; i <= HEEL_CHECKS; i += 1) { const t = from + ((to - from) * i) / HEEL_CHECKS; if (heelMiss(rig, plan, j, c, t, pitchAt(t)) > 0) return false; }
  return true;
}

/**
 * A contact's planned pitches, found when the plan is made: `land` — the foot set down already pitched and laid flat by
 * the time it may be (a step back lands toe first) — and `heel`, the rise to toe-off (walking on, the heel lifts and the
 * foot turns about its toe; stepping back, the toe lifts about the ankle). Each is the earliest and least curve that
 * keeps the ankle in its window at every check; where none does, the steepest is kept and the joint-limit critic says so.
 */
function contactPitches(rig, plan, j, c) {
  const T = plan.steps.stepSeconds, out = {};
  if (c.down[1] < plan.seconds) {
    const pOff = leastPitch(rig, plan, j, c, c.down[1], [plan.steps.travel]);
    if (pOff !== 0) {
      let best = null;
      for (const share of HEEL_FROM) {
        const from = Math.max(c.down[0], c.down[0] + share * T);
        for (let m = 0; m <= 10 && !(best && best.fine); m += 1) {
          const r = { from, to: c.down[1], pitch: Math.sign(pOff) * Math.min(MOST_HEEL, Math.abs(pOff) * (1 + 0.05 * m)) };
          best = { ...r, fine: keeps(rig, plan, j, c, from, c.down[1], (t) => easeOff(r, t)) };
        }
        if (best.fine) break;
      }
      out.heel = Object.freeze({ from: best.from, to: best.to, pitch: best.pitch });
    }
  }
  if (c.down[0] > 0) {
    const pIn = leastPitch(rig, plan, j, c, c.down[0], [-plan.steps.travel]);
    if (pIn !== 0) {
      const until = out.heel ? out.heel.from : c.down[1];
      let best = null;
      for (const share of [0.2, 0.3, 0.4, 0.6, 0.8]) {
        const r = { from: c.down[0], to: Math.min(until, c.down[0] + share * T), pitch: pIn };
        best = { ...r, fine: keeps(rig, plan, j, c, r.from, r.to, (t) => easeIn(r, t)) && heelMiss(rig, plan, j, c, r.to, 0) === 0 };
        if (best.fine) break;
      }
      out.land = Object.freeze({ from: best.from, to: best.to, pitch: best.pitch });
    }
  }
  return out;
}

/** A planted foot at t: flat on its footstep, or pitched as its contact planned. {at (the ankle), pitch, toe}. */
function plantedFoot(rig, plan, j, c, t) {
  const arc = footArc(rig, plan, j, c), p = easeIn(c.land, t) + easeOff(c.heel, t);
  return { at: arc.ankleOf(p), pitch: p, toe: arc.toe };
}

/** The knee's least bend through mid-swing (rad, ours, about the 60° Perry & Burnfield measure at its peak): the swing
 *  leg folds, so its foot clears the floor and its ankle stays where the path puts it. */
export const SWING_KNEE = 1;

/**
 * Where foot j is at t: {at: [x, y] the ankle, down (1 | 0), pitch (rad, written frame)}. A swinging foot goes from where
 * it left the floor (its toe-off ankle and pitch, `off`, found when the plan is made) to its next footstep: minimum jerk
 * along, lifted 16u²(1 − u)² by FOOT_LIFT; the path is kept within the leg's reach — no further from the hip than the
 * distances it starts and ends at, and through mid-swing no further than the leg with its knee bent SWING_KNEE — so the
 * leg never locks straight and the ankle follows its path exactly. The toe pitches down and back (TOE_PITCH) as far as
 * the ankle's window holds it, and never below the floor.
 */
function footAt(rig, plan, j, t, hip) {
  const fr = plan.frame, name = plan.contacts[j].foot, mine = plan.contacts.filter((c) => c.foot === name);
  for (let i = 0; i < mine.length; i += 1) {
    const c = mine[i];
    if (t <= c.down[1] || i === mine.length - 1) {
      if (t >= c.down[0] || i === 0) return { ...plantedFoot(rig, plan, j, c, t), down: t >= c.down[0] && t <= c.down[1] ? 1 : 0 };
      const b = mine[i - 1], u = (t - b.down[1]) / (c.down[0] - b.down[1]), m = minJerk(u);
      const from = b.off.ankle, to = c.on.ankle, lift = FOOT_LIFT * plan.basis.legLength * 16 * u * u * (1 - u) * (1 - u);
      let at = [from[0] + (to[0] - from[0]) * m, from[1] + (to[1] - from[1]) * m - lift];
      const h0 = hipAt(plan, b.down[1]), h1 = hipAt(plan, c.down[0]), d0 = Math.hypot(from[0] - h0[0], from[1] - h0[1]), d1 = Math.hypot(to[0] - h1[0], to[1] - h1[1]);
      const w = Math.sin(Math.PI * u) ** 2, along = d0 + (d1 - d0) * u, most = along * (1 - w) + Math.min(along, fr.swingReach) * w;
      const dx = at[0] - hip[0], dy = at[1] - hip[1], dist = Math.hypot(dx, dy);
      if (dist > most) at = [hip[0] + (dx * most) / dist, hip[1] + (dy * most) / dist];
      const Lf = rig.parts[fr.legs[j].foot].length, planned = b.off.pitch * (1 - m) + c.on.pitch * m + TOE_PITCH * (u < 0.5 ? minJerk(2 * u) : minJerk(2 - 2 * u));
      return { at, down: 0, pitch: planned, lowest: Math.asin(Math.min(1, Math.max(-1, (plan.steps.from[1] - at[1]) / Lf))) };
    }
  }
  /* c8 ignore next 2 */
  throw new Error('human: a foot with no contact (a bug: report it)');
}

/** Each contact's planned pitches, and where its foot leaves the floor and sets down on it (the ankle and the pitch), found when the plan is made. */
function withToeOffs(rig, plan) {
  const contacts = plan.contacts.map((c) => {
    const j = plan.frame.legs.findIndex((_, i) => plan.contacts[i].foot === c.foot), pitches = contactPitches(rig, plan, j, c), made = { ...c, ...pitches };
    const on = plantedFoot(rig, plan, j, made, c.down[0]), off = plantedFoot(rig, plan, j, made, c.down[1]);
    return Object.freeze({ ...made, on: Object.freeze({ ankle: Object.freeze(on.at), pitch: on.pitch }), off: Object.freeze({ ankle: Object.freeze(off.at), pitch: off.pitch }) });
  });
  return { ...plan, contacts: Object.freeze(contacts) };
}

/** The pose at t from the plan and its rig, and what the solve reports. Pure. */
export function walkPoseAt(rig, plan, t) {
  const { frame: fr, steps, start } = plan, f = fr.facing, tt = Math.min(Math.max(t, 0), steps.seconds);
  const { v } = hipTravel(steps, tt), hip = hipAt(plan, tt);
  const feet = fr.legs.map((_, j) => footAt(rig, plan, j, tt, hip));
  const angles = [...start.angles];
  if (fr.lean >= 0) angles[fr.lean] += f * steps.travel * WALK_LEAN * Math.min(1, v / (steps.step / steps.stepSeconds));
  fr.arms.forEach((part, j) => {
    if (part < 0) return;
    // read against the gait's own step (not the evened one), so a short step swings the arms a little, not all the way
    const phi = Math.min(1, Math.max(-1, (f * (feet[j].at[0] - hip[0])) / (0.3 * plan.basis.stride)));
    angles[part] += f * ARM_SWING * phi;
  });
  let pose = poseAt(plan, hip, angles), slip = 0;
  fr.legs.forEach((leg, j) => {
    const solved = twoBone(rig, pose, leg.chain, feet[j].at);
    slip = Math.max(slip, solved.miss);
    pose = solved.pose;
  });
  if (slip > PLANTED_MOST) refuse(`a walk of rig "${rig.name}" would put an ankle ${slip} px off its path at ${t} s — the hip was planned out of the leg's reach (a bug: report it)`);
  // each foot flat while down (or pitched about its toe at push-off; pitched in the swing), as a relative angle read
  // nearest its window's middle
  const placed = placeParts(rig, pose), feetAngles = [...pose.angles];
  fr.legs.forEach((leg, j) => {
    // a swinging foot: its planned pitch held where its ankle's window lets it, then never toe-lower than it stood
    const shin = placed[leg.parts[1]].angle, w = windowOf(rig, leg.foot, shin);
    const pitch = feet[j].lowest === undefined ? feet[j].pitch : Math.min(w ? Math.min(Math.max(feet[j].pitch, w[0]), w[1]) : feet[j].pitch, feet[j].lowest);
    const world = f === 1 ? pitch : Math.PI - pitch, rel = world - shin;
    feetAngles[leg.foot] = rel + Math.round((start.angles[leg.foot] - rel) / TURN) * TURN;
  });
  const held = clampPose(rig, { root: pose.root, turn: pose.turn, angles: feetAngles });
  let clamp = 0, clampPart = -1, worstBy = 0;
  for (const m of held.moved) clamp = Math.max(clamp, m.by);
  for (const c of held.clamped) if (Math.abs(c.by) > worstBy) { worstBy = Math.abs(c.by); clampPart = index(rig, c.part); }
  return { pose: held.pose, clamp, bound: held.clamped.length ? 1 : 0, clampPart, down: feet.map((q) => q.down) };
}

/** The body at t, from its plan (its rig resolved) alone. Pure. */
export function sampleWalk(plan, t) {
  if (!plan.rig) refuse(`a walk's plan names its rig ("${plan.body}"): sample it through sampleMove with the bodies it was planned with ({bodies: [rig]})`);
  const rig = plan.rig, s = walkPoseAt(rig, plan, t), placed = placeParts(rig, s.pose), [x, y] = centreOf(rig, placed);
  // down in the rig's feet order
  const down = rig.feet.map((name) => s.down[plan.frame.legs.findIndex((l) => rig.parts[l.foot].name === name)]);
  return { x, y, points: placed.map((p) => [p.end[0], p.end[1]]), angles: placed.map((p) => p.angle), down, clamp: s.clamp, bound: s.bound, clampPart: s.clampPart };
}

// ---- balance ------------------------------------------------------------------------------------------------------

/** The centre of mass at t, and its velocity: a central difference over VELOCITY_STEP each side (the plan sampled twice
 *  more: pure). WHY so short: the centre's speed changes fast about a heel strike (a child's walk most), and a
 *  millisecond each side overstated it by a tenth there; at 1e-5 s the difference agrees with 1e-6 s to 1e-6 px/s, far
 *  above the float noise (1e-13 px over 1e-5 s). */
export const VELOCITY_STEP = 1e-5;
function centreAndVelocity(rig, plan, t) {
  const at = (u) => centreOf(rig, placeParts(rig, walkPoseAt(rig, plan, u).pose)), h = VELOCITY_STEP;
  const c = at(t), a = at(Math.max(0, t - h)), b = at(Math.min(plan.seconds, t + h)), dt = Math.min(plan.seconds, t + h) - Math.max(0, t - h);
  return { c, v: [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt] };
}

/**
 * The walk's balance margin (§4): at each heel strike the extrapolated centre of mass (XCoM = x + v / √(g / L), Hof,
 * Gazendam & Sinke 2005) must lie behind the new foot's toe (in front of its heel, stepping back), BALANCE_MARGIN of a
 * foot inside it; and standing at the
 * start and at the end, the centre over the feet (the still rule, measures.js · supportOf). `value`: px past the edge at
 * the worst moment (under 0: inside by that much); `at`; `side` ('toes' | 'heels'); `xcom` at that moment, or null.
 */
export function walkBalance(rig, plan) {
  const L = plan.basis.legLength, w0 = Math.sqrt(GRAVITY / L), f = plan.frame.facing, travel = plan.steps.travel, d = f * travel;
  const footLength = Math.max(...plan.frame.legs.map((l) => rig.parts[l.foot].length)), m = BALANCE_MARGIN * footLength;
  let value = -Infinity, at = 0, side = 'toes', xcom = null;
  const see = (o, t, s, xc) => { if (o > value) { value = o; at = t; side = s; xcom = xc; } };
  for (const c of plan.contacts.slice(2)) {
    const t = c.down[0], { c: centre, v } = centreAndVelocity(rig, plan, t), x = centre[0] + v[0] / w0;
    // the new foot's far edge the way the body goes: its toe walking on, its heel stepping back
    const edge = travel === 1 ? c.place[0] + f * footLength : c.place[0] - f * HEEL_SHARE * footLength;
    see(d * (x - edge) + m, t, travel === 1 ? 'toes' : 'heels', x);
  }
  for (const t of [0, plan.seconds]) {
    const span = supportOf(rig, walkPoseAt(rig, plan, t).pose), cx = centreAndVelocity(rig, plan, t).c[0], o = overSupport(cx, span);
    see(o, t, (cx > (span[0] + span[1]) / 2) === (f === 1) ? 'toes' : 'heels', null);
  }
  return { value, at, side, xcom };
}

// ---- the model ----------------------------------------------------------------------------------------------------

/** The intent's path: `to` (one place) or `path` (the places walked through, the last its end), never both. */
function pathOf(intent, who) {
  const to = stored(intent, 'to', `${who}'s to`), path = stored(intent, 'path', `${who}'s path`);
  if ((to === undefined) === (path === undefined)) refuse(`${who} walks to: [x, y] or along path: [[x, y], …] — give one of them${to !== undefined ? ', not both' : ''}`);
  return to !== undefined ? [readPoint(to, `${who}'s to (where the walk ends)`)] : readPoints(path, `${who}'s path (the places it walks through)`, { least: 1, most: 1023 });
}

/** The intent's gait: `pace` or `speed`, or neither (a walk). */
function gaitOfIntent(intent, who) {
  const pace = stored(intent, 'pace', `${who}'s pace`), speed = stored(intent, 'speed', `${who}'s speed`);
  return { ...(pace !== undefined ? { pace } : {}), ...(speed !== undefined ? { speed } : {}) };
}

/** Body door refusals reworded as the human door's, naming the entry. */
function asHuman(fn, who) {
  try { return fn(); } catch (e) {
    if (e instanceof Error && e.message.startsWith('body: ')) refuse(`${who}: ${e.message.slice(6)}`);
    throw e;
  }
}

export const footstepsModel = Object.freeze({
  family: 'walk',
  name: 'footsteps',
  options: Object.freeze([]),
  plan(intent, context) {
    const { who } = context;
    intentKeys(intent, ['body', 'from', 'to', 'path', 'pace', 'speed'], who);
    const path = pathOf(intent, who), gait = gaitOfIntent(intent, who);
    return asHuman(() => buildWalk(context.body, context.start, { who, path, gait, first: context.first === true }), who);
  },
  sample: sampleWalk,
  checks: Object.freeze(['foot-slide', 'balance', 'joint-limit', 'contact', 'cadence']),
});

/** Whether a plan is a walk's. */
export const isWalkPlan = (p) => isRecord(p) && p.kind === 'walk' && Array.isArray(p.contacts);
