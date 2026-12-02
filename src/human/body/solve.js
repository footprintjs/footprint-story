/**
 * A body's limb move, solved at any t from its plan and its rig (docs/design/2026-11-bodies.md §2, §3, §6).
 *
 *   aroundRig(rig, plan, driver)   the move made again around a driver (a wrapped one): seconds, pushes, end, turns
 *   solveAt(rig, plan, target, progress, t)   the pose at one t, and what the solve reports
 *   sampleLimb(plan, t)            {x, y (the centre of mass), points (part ends, rig order), angles (world, rig order),
 *                                  down (1 a foot), clamp (px), bound (0 or 1), clampPart (a part's place, or −1),
 *                                  miss (px: how far the hand is from where its driver is)} — `plan.rig` resolved
 *                                  (bodies.js · planWithRig: a plan names its rig, it does not copy it)
 *
 * THE VOLUNTARY LAW (§2): the human laws move an end — the plan's `driver`, an ordinary point move by minimum jerk (a
 * `min-jerk` plan, wrapped or not) — and IK fills the joints at each t: the spine leans toward the hand's target when it
 * is past LEAN_FROM of the arm's reach, then the arm by two-bone IK, then each arm joint is held in its window.
 * PURITY (§3): every solve at t starts from the move's START pose, which the plan holds; no sample reads another.
 * CONTINUITY: the pose is a continuous function of time, so no part ever jumps between two samples however close:
 *   - the lean is a turn of the spine at its base, the least that brings the shoulder within `leanFrom` of the target
 *     (its distance falls steadily as the spine turns toward it, so the least turn is one root, found by bisection),
 *     faded to nothing as the target comes to lie straight behind the base, where leaning either way is the same and
 *     neither is chosen. (FABRIK is not used for the lean: with joint windows its answer for a place out of reach is
 *     not a continuous function of the place — a straight-down reach flipped the spine a radian between two floats.)
 *   - the arm's two angles are solved WITHOUT limits — a limited joint read nearest its window's middle, a free one
 *     nearest its start pose's — and their whole turns along the move are found once when the plan is made (`turns`;
 *     every interval where an angle moves fast is halved down to the last float, so a fast swing is never taken for a
 *     wrap); so each raw angle runs on unbroken from the start, and holding it in its window is a clamp of a continuous
 *     number — continuous too. A joint taken past its limit stays at that end of its window; it never flips to the
 *     other end.
 * The one gap left is the circle itself: across the place exactly opposite a joint's window nothing can be continuous
 * in the TARGET (a circle cannot be laid on an interval without a cut); in time, the cut is never crossed by a jump.
 */
import { refuse } from '../read.js';
import { readRig } from '../../body/rig.js';
import { placeParts, centreOf } from '../../body/pose.js';
import { twoBone } from '../../body/twoBone.js';
import { minJerkModel } from '../models/minJerk.js';
import { isWrapped, sampleWrapped, wrappedPushes } from '../models/wrap.js';
import { sampleWalk } from './walk.js';

/** The share of the arm's reach past which the spine leans (§3). A hand that STARTS further out (an arm hanging almost
 *  straight, or held out by the move before) starts the lean where it starts (`plan.leanFrom`, px): else the first
 *  sample would already lean, and the body would jump from its start pose. */
export const LEAN_FROM = 0.95;
/** The grid a plan's whole turns are looked for on: TURN_RATE a second, at most MOST_TURN_STEPS steps (ours). */
export const TURN_RATE = 480;
export const MOST_TURN_STEPS = 8192;
/** The most whole-turn jumps a plan may hold (ours): past it the move spins a joint round and round. */
export const MOST_WHOLE_TURNS = 64;
const TURN = 2 * Math.PI;

// a resolved plan's rig is a read rig; the arm is also solved on a copy with no limits (read once per rig)
const free = new WeakMap();
const rigFor = (r) => readRig(r);
function freeRigOf(rig) {
  let f = free.get(rig);
  if (!f) {
    f = readRig({ name: rig.name, plane: rig.plane, facing: rig.facing, root: rig.root, footHeight: rig.footHeight, parts: rig.parts.map((p) => ({ ...p, limit: null })), chains: rig.chains, feet: rig.feet, loose: rig.loose });
    free.set(rig, f);
  }
  return f;
}

/** A joint's window as the body faces, in the reading that holds `at` (the start pose's angle): [lo, hi], or null. */
export function windowAt(rig, i, at) {
  const limit = rig.parts[i].limit;
  if (limit === null) return null;
  const [lo, hi] = rig.facing === 1 ? limit : [-limit[1], -limit[0]];
  const k = Math.round((at - (lo + hi) / 2) / TURN) * TURN;
  return [lo + k, hi + k];
}

/** The driver at t: its own model's sample (min-jerk), through its wrappers. */
export const driverAt = (driver, t) => (isWrapped(driver) ? sampleWrapped(driver, t, minJerkModel.sample) : minJerkModel.sample(driver, t));
const clamp01 = (u) => (u > 0 ? (u < 1 ? u : 1) : 0);
const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

/** The spine's turn at its base for a hand target: {turn, bound}. Continuous in the target (see the head of the file). */
function leanAt(plan, target) {
  const s = plan.spine;
  if (!s) return { turn: 0, bound: false };
  const [px, py] = plan.pivot, v = [plan.shoulder[0] - px, plan.shoulder[1] - py], w = [target[0] - px, target[1] - py];
  const gap = (a) => { const r = rot(v, a); return Math.hypot(w[0] - r[0], w[1] - r[1]); };
  if (gap(0) <= plan.leanFrom) return { turn: 0, bound: false };
  const theta = Math.atan2(v[0] * w[1] - v[1] * w[0], v[0] * w[0] + v[1] * w[1]), far = Math.abs(theta);
  const fade = far <= Math.PI / 2 ? 1 : (1 + Math.cos(2 * (far - Math.PI / 2))) / 2;
  const most = Math.min(Math.max(theta, s.room[0]), s.room[1]);
  let turn = most;
  if (gap(most) <= plan.leanFrom) {
    // the gap falls steadily from 0 to theta: the least turn that closes it to leanFrom is its one root
    let lo = 0, hi = most;
    for (let n = 0; n < 60; n += 1) { const mid = (lo + hi) / 2; if (gap(mid) > plan.leanFrom) lo = mid; else hi = mid; }
    turn = hi;
  }
  return { turn: fade * turn, bound: most !== theta && gap(most) > plan.leanFrom };
}

/**
 * A free middle joint folded flat (half a turn from the start pose's angle) has two readings, p ± π, the same pose;
 * two-bone IK's "nearest the start" takes one by rounding, while every unfolded solve beside it bends the chain's way
 * (−s · its bend). So a fold is read on the bend's side, p − s·π, and the angle runs on through it.
 */
function foldSide(plan, a2, p) {
  return Math.abs(Math.abs(a2 - p) - Math.PI) <= 1e-9 ? p - plan.bendSide * Math.PI : a2;
}

/**
 * The arm's two raw angles (solved with no limits) for a pose and a target. A limited joint is read nearest its window's
 * middle (the window that holds the start pose's angle), so the reading's cut lies opposite the window, deepest in what
 * the joint cannot reach — never just past one of its ends, where a common target (a hand raised overhead) would sit on
 * it; a free joint is read nearest its start pose's angle (two-bone IK's own rule), a fold on its bend's side.
 */
function armRaw(rig, plan, pose, target) {
  const solved = twoBone(freeRigOf(rig), pose, plan.chain, target);
  return plan.chainParts.map((i, k) => {
    const a = solved.pose.angles[i], w = windowAt(rig, i, plan.start.angles[i]);
    if (w) { const mid = (w[0] + w[1]) / 2; return a + Math.round((mid - a) / TURN) * TURN; }
    return k === 1 ? foldSide(plan, a, plan.start.angles[i]) : a;
  });
}

/** The pose before the arm: the start, the head's look by the hand's progress, the spine's lean. */
function bodyPose(plan, target, progress) {
  const angles = [...plan.start.angles];
  if (plan.look) angles[plan.look.part] = plan.look.from + (plan.look.to - plan.look.from) * clamp01(progress);
  const lean = leanAt(plan, target);
  if (plan.spine) angles[plan.spine.part] += lean.turn;
  return { pose: { root: plan.start.root, turn: plan.start.turn, angles }, lean };
}

const turnsAt = (turns, k, t) => turns.reduce((n, x) => (x.joint === k && t >= x.at ? n + x.by : n), 0);

/** The pose at one t for a hand target, and what the solve reports. */
export function solveAt(rig, plan, target, progress, t) {
  const { pose, lean } = bodyPose(plan, target, progress), [i1, i2] = plan.chainParts;
  const raw = armRaw(rig, plan, pose, target).map((a, k) => a + TURN * turnsAt(plan.turns, k, t));
  const held = raw.map((a, k) => {
    const i = plan.chainParts[k], w = windowAt(rig, i, plan.start.angles[i]);
    return w ? Math.min(Math.max(a, w[0]), w[1]) : a;
  });
  const angles = [...pose.angles];
  angles[i1] = held[0]; angles[i2] = held[1];
  const out = { root: pose.root, turn: pose.turn, angles };
  let clamp = 0, clampPart = lean.bound ? plan.spine.part : -1, worst = 0;
  held.forEach((a, k) => { if (Math.abs(a - raw[k]) > worst) { worst = Math.abs(a - raw[k]); clampPart = plan.chainParts[k]; } });
  if (worst > 0) {
    const free = [...angles];
    free[i1] = raw[0]; free[i2] = raw[1];
    const a = placeParts(rig, { ...out, angles: free })[i2].end, b = placeParts(rig, out)[i2].end;
    clamp = Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  return { pose: out, clamp, clampPart, bound: worst > 0 || lean.bound ? 1 : 0, lean: lean.turn };
}

/** The arm's raw angles at t (no turns added): what the turns are looked for in. */
const rawAt = (rig, plan, t) => { const d = driverAt(plan.driver, t), { pose } = bodyPose(plan, [d.x, d.y], d.progress); return armRaw(rig, plan, pose, [d.x, d.y]); };

/** The most a raw angle may change between two looks before the interval is halved (ours): an eighth of a turn. A step
 *  past it is either a fast swing (it shrinks as the interval does) or a reading's whole turn (it does not). */
const LOOK_STEP = Math.PI / 4;

/**
 * The whole turns each raw arm angle jumps by along the move: [{joint, at, by}]. Looked for on a grid, and every interval
 * where an angle changes by more than LOOK_STEP is halved until it changes less (a fast swing: a hand passing close to
 * its shoulder) or is down to the last float (a reading's jump, kept when it is a whole turn) — so a swing past half a
 * turn within one grid step is never taken for a wrap.
 */
function turnsOf(rig, plan) {
  if (!(plan.seconds > 0)) return [];
  const steps = Math.min(Math.ceil(plan.seconds * TURN_RATE), MOST_TURN_STEPS), out = [];
  const look = (t0, a0, t1, a1, depth) => {
    const big = a1.some((v, j) => Math.abs(v - a0[j]) > LOOK_STEP);
    if (!big) return;
    const mid = (t0 + t1) / 2;
    if (depth >= 80 || mid <= t0 || mid >= t1) {
      a1.forEach((v, j) => {
        // a whole turn of the reading; any other jump at one float is the solve's own (a target on the shoulder) and is left
        const jump = Math.round((v - a0[j]) / TURN);
        if (!jump || Math.abs(v - a0[j] - jump * TURN) > LOOK_STEP) return;
        if (out.length >= MOST_WHOLE_TURNS) refuse(`a ${plan.hand} hand's move turns a joint of rig "${rig.name}" round more than ${MOST_WHOLE_TURNS} times — give a target that does not circle the shoulder`);
        out.push(Object.freeze({ joint: j, at: t1, by: -jump }));
      });
      return;
    }
    const am = rawAt(rig, plan, mid);
    look(t0, a0, mid, am, depth + 1);
    look(mid, am, t1, a1, depth + 1);
  };
  let t0 = 0, a0 = rawAt(rig, plan, 0);
  for (let k = 1; k <= steps; k += 1) {
    const t1 = k === steps ? plan.seconds : (k * plan.seconds) / steps, a1 = rawAt(rig, plan, t1);
    look(t0, a0, t1, a1, 0);
    t0 = t1; a0 = a1;
  }
  return out;
}

/** The plan around its driver: seconds and pushes from the driver, the turns, and the end pose solved at the end. */
export function aroundRig(rig, plan, driver) {
  const next = { ...plan, driver, seconds: driver.seconds, pushes: isWrapped(driver) ? wrappedPushes(driver, minJerkModel.sample) : driver.pushes ?? 1 };
  delete next.rig;
  next.turns = turnsOf(rig, next);
  const d = driverAt(driver, driver.seconds);
  next.end = solveAt(rig, next, [d.x, d.y], d.progress, driver.seconds).pose;
  return next;
}

/** The body at t, from its plan (its rig resolved) alone. Pure. */
export function sampleLimb(plan, t) {
  if (!plan.rig) refuse(`a limb move's plan names its rig ("${plan.body}"): sample it through sampleMove with the bodies it was planned with ({bodies: [rig]})`);
  // a corrective step (strategy.js): the walk, then the reach from where it ended; while it steps the hand has no path
  // of its own to miss, and no arm is solved to clamp
  if (plan.kind === 'corrective-step') {
    if (t < plan.reachFrom) return { ...sampleWalk({ ...plan.step, rig: plan.rig }, t), miss: 0 };
    return sampleLimb({ ...plan.reach, rig: plan.rig }, t - plan.reachFrom);
  }
  const rig = rigFor(plan.rig), d = driverAt(plan.driver, t), s = solveAt(rig, plan, [d.x, d.y], d.progress, t);
  const placed = placeParts(rig, s.pose), [x, y] = centreOf(rig, placed), hand = placed[plan.chainParts[1]].end;
  return { x, y, points: placed.map((p) => [p.end[0], p.end[1]]), angles: placed.map((p) => p.angle), down: rig.feet.map(() => 1), clamp: s.clamp, bound: s.bound, clampPart: s.clampPart, miss: Math.hypot(hand[0] - d.x, hand[1] - d.y) };
}
