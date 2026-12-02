/**
 * A body's limb move, solved at any t from its plan alone (docs/design/2026-11-bodies.md §2, §3, §6).
 *
 *   limbPlan(fields)          the plan a limb model gives: its driver, the start and end poses, the turns, the seconds
 *   bodyAround(plan, driver)  the same move made again around another driver (a wrapped one): seconds, pushes, end, turns
 *   sampleLimb(plan, t)       {x, y (the centre of mass), points (part ends, rig order), angles (world, rig order),
 *                             down (1 a foot), clamp (px), bound (0 or 1), clampPart (a part's place, or −1)}
 *
 * THE VOLUNTARY LAW (§2): the human laws move an end — the plan's `driver`, an ordinary point move by minimum jerk (a
 * `min-jerk` plan, wrapped or not) — and IK fills the joints at each t: the spine leans by FABRIK when the hand's target
 * is past LEAN_FROM of the arm's reach, then the arm by two-bone IK, then the one clamp (footprint-story/body · twoBone
 * ends in clampPose). A point's head turns toward what it points at by the driver's progress.
 * PURITY (§3): every solve at t starts from the move's START pose, which the plan holds; no sample reads another, so the
 * same t gives the same pose sampled alone, in a track, or at any rate.
 * CONTINUITY (§3): a world angle is a sum of relative angles. A limited joint is read in its window and so never jumps a
 * turn; a FREE joint (no limit) is read nearest its start pose's angle, which jumps a whole turn where the solve passes
 * half a turn from it. Those jumps are found once, when the plan is made (`turns`: each part's whole turns from a time
 * on, placed by bisection to the last float), and added back at sample time, so an angle never jumps across ±π between
 * two samples. A real jump — a joint held at one end of its window and then the other — is a pose, not a number, and the
 * `joint-limit` critic says so.
 */
import { refuse } from '../read.js';
import { readRig } from '../../body/rig.js';
import { placeParts, centreOf } from '../../body/pose.js';
import { twoBone } from '../../body/twoBone.js';
import { fabrik } from '../../body/fabrik.js';
import { minJerkModel } from '../models/minJerk.js';
import { isWrapped, sampleWrapped, wrappedPushes } from '../models/wrap.js';

/** The share of the arm's reach past which the spine leans (§3). WHY the lean starts here, not at full reach: the
 *  shoulder's target is the point nearest it within LEAN_FROM of the arm's reach of the hand, which is the shoulder itself
 *  just at LEAN_FROM — so the lean grows from nothing and the shoulder never jumps. A hand that STARTS further out (an arm
 *  hanging almost straight, or held out by the move before) starts the lean where it starts (`plan.leanFrom`, px): else
 *  the first sample would already lean, and the body would jump from its start pose. */
export const LEAN_FROM = 0.95;
/** The grid a plan's turns are looked for on: TURN_RATE a second, at most MOST_TURN_STEPS steps (ours). */
export const TURN_RATE = 240;
export const MOST_TURN_STEPS = 4096;
/** The most whole-turn jumps a plan may hold (ours): past it the move spins a free joint round and round. */
export const MOST_WHOLE_TURNS = 64;
const TURN = 2 * Math.PI;

// a plan's rig is plain data (a record keeps it); read once per object, so a track does not read it again each sample
const rigs = new WeakMap();
export function rigFor(data) {
  let r = rigs.get(data);
  if (!r) { r = readRig(data); rigs.set(data, r); }
  return r;
}

/** The driver at t: its own model's sample (min-jerk), through its wrappers. */
const driverAt = (driver, t) => (isWrapped(driver) ? sampleWrapped(driver, t, minJerkModel.sample) : minJerkModel.sample(driver, t));
const clamp01 = (u) => (u > 0 ? (u < 1 ? u : 1) : 0);

/** The pose at a hand target, from the start pose: look, lean, two-bone, clamp. Gives the pose and what the solve reports. */
export function solveAt(rig, plan, target, progress) {
  let pose = plan.start, passes = 0, reached = true, lean = false, spineBound = -1;
  if (plan.look) {
    const angles = [...pose.angles];
    angles[plan.look.part] = plan.look.from + (plan.look.to - plan.look.from) * clamp01(progress);
    pose = { root: pose.root, turn: pose.turn, angles };
  }
  if (plan.spine) {
    const [sx, sy] = plan.shoulder, dist = Math.hypot(target[0] - sx, target[1] - sy), most = plan.leanFrom;
    if (dist > most) {
      lean = true;
      const k = most / dist, aim = [target[0] + (sx - target[0]) * k, target[1] + (sy - target[1]) * k];
      const s = plan.spine, placed = placeParts(rig, pose), f = rig.facing, cx = pose.root[0];
      // FABRIK solves in the rig's written frame (facing +x): a body facing −1 is mirrored in, and its answer mirrored out
      const m = (p) => (f === 1 ? [p[0], p[1]] : [2 * cx - p[0], p[1]]);
      const points = [m(placed[s.parts[0]].start), ...s.parts.map((i) => m(placed[i].end))];
      const pa = placed[s.parent].angle;
      const out = fabrik({ points, target: m(aim), limits: s.parts.map((i) => rig.parts[i].limit), parentAngle: f === 1 ? pa : Math.PI - pa });
      const angles = [...pose.angles];
      s.parts.forEach((i, k2) => { angles[i] = f * out.angles[k2] + 0; });
      pose = { root: pose.root, turn: pose.turn, angles };
      passes = out.passes; reached = out.reached;
      if (out.bound.length) spineBound = s.parts[out.bound[0]];
    }
  }
  const solved = foldSide(rig, plan, twoBone(rig, pose, plan.chain, target));
  let clampPart = spineBound, worst = 0;
  for (const c of solved.clamped) if (Math.abs(c.by) > worst) { worst = Math.abs(c.by); clampPart = rig.parts.findIndex((p) => p.name === c.part); }
  const clamp = solved.moved.reduce((most, m) => Math.max(most, m.by), 0);
  return { pose: solved.pose, miss: solved.miss, stretched: solved.stretched, clamped: solved.clamped, clamp, clampPart, bound: solved.clamped.length || spineBound >= 0 ? 1 : 0, lean, passes, reached };
}

/**
 * A free middle joint folded flat (its turn exactly half a turn from the start pose's) has two readings, p ± π, the same
 * pose; two-bone IK's "nearest the start" rule takes one by rounding, while every unfolded solve beside it bends the
 * chain's way (−s · its bend, s the bend side). So a fold is read on the bend's side, p − s·π, and the angle runs on
 * through the fold instead of jumping a turn for as long as it lasts (a hand passing its shoulder). A limited joint is
 * read in its window and never needs it.
 */
function foldSide(rig, plan, solved) {
  const i = plan.chainParts[1];
  if (rig.parts[i].limit !== null) return solved;
  const p = plan.start.angles[i], a = solved.pose.angles[i];
  if (!(Math.abs(Math.abs(a - p) - Math.PI) <= 1e-9)) return solved;
  const chain = rig.chains.find((c) => c.name === plan.chain), s = rig.facing * (chain.bend === 'back' ? 1 : -1);
  const angles = [...solved.pose.angles];
  angles[i] = p - s * Math.PI;
  return { ...solved, pose: { root: solved.pose.root, turn: solved.pose.turn, angles } };
}

/** Each part's world angle in a pose (rig order), before the plan's turns are added. */
const rawAngles = (rig, plan, t) => { const d = driverAt(plan.driver, t); return placeParts(rig, solveAt(rig, plan, [d.x, d.y], d.progress).pose).map((p) => p.angle); };

/** The whole turns each part's world angle jumps by, found on a grid and placed by bisection: [{part, at, by}]. Only a
 *  free joint the solve turns can jump, so a rig whose solved joints all have limits (humanRig) has none. */
function turnsOf(rig, plan) {
  const solved = [...plan.chainParts, ...(plan.spine ? plan.spine.parts : []), ...(plan.look ? [plan.look.part] : [])];
  if (!(plan.seconds > 0) || solved.every((i) => rig.parts[i].limit !== null)) return [];
  const steps = Math.min(Math.ceil(plan.seconds * TURN_RATE), MOST_TURN_STEPS), out = [];
  let t0 = 0, a0 = rawAngles(rig, plan, 0);
  for (let k = 1; k <= steps; k += 1) {
    const t1 = k === steps ? plan.seconds : (k * plan.seconds) / steps, a1 = rawAngles(rig, plan, t1);
    a1.forEach((v, i) => {
      const jump = Math.round((v - a0[i]) / TURN);
      if (!jump) return;
      let lo = t0, hi = t1;
      for (let n = 0; n < 80; n += 1) {
        const mid = (lo + hi) / 2;
        if (mid <= lo || mid >= hi) break;
        if (Math.round((rawAngles(rig, plan, mid)[i] - a0[i]) / TURN) === 0) lo = mid; else hi = mid;
      }
      if (out.length >= MOST_WHOLE_TURNS) refuse(`a ${plan.hand} hand's move turns a free joint of rig "${rig.name}" round more than ${MOST_WHOLE_TURNS} times — give the joint a limit, or a target that does not circle it`);
      out.push(Object.freeze({ part: i, at: hi, by: -jump }));
    });
    t0 = t1; a0 = a1;
  }
  return out;
}

/** The whole turns to add to part i's world angle at t. */
const turnsAt = (turns, i, t) => turns.reduce((n, x) => (x.part === i && t >= x.at ? n + x.by : n), 0);

/** The plan around its driver: seconds and pushes from the driver, the end pose solved at the end, and the turns. */
export function bodyAround(plan, driver) {
  const rig = rigFor(plan.rig);
  const next = { ...plan, driver, seconds: driver.seconds, pushes: isWrapped(driver) ? wrappedPushes(driver, minJerkModel.sample) : driver.pushes ?? 1 };
  const d = driverAt(driver, driver.seconds);
  next.end = solveAt(rig, next, [d.x, d.y], d.progress).pose;
  next.turns = turnsOf(rig, next);
  return next;
}

/** A limb model's plan, made from its fields: the move's seconds, pushes, end pose and turns follow from its driver. */
export const limbPlan = (fields) => bodyAround(fields, fields.driver);

/** The body at t, from its plan alone (pure). */
export function sampleLimb(plan, t) {
  const rig = rigFor(plan.rig), d = driverAt(plan.driver, t), s = solveAt(rig, plan, [d.x, d.y], d.progress);
  const placed = placeParts(rig, s.pose), [x, y] = centreOf(rig, placed);
  return { x, y, points: placed.map((p) => [p.end[0], p.end[1]]), angles: placed.map((p, i) => p.angle + TURN * turnsAt(plan.turns, i, t)), down: rig.feet.map(() => 1), clamp: s.clamp, bound: s.bound, clampPart: s.clampPart };
}
