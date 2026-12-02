/**
 * The `limb` family: a body's arm moved by the human laws on its hand and IK on its joints (docs/design/2026-11-bodies.md
 * §2, §6). Two models, one interface with every other model of the human door:
 *
 *   ik-reach  { do: 'reach', body, to, hand?, target?, seconds?, from? }   the hand by minimum jerk from where it hangs to
 *             `to`, its seconds from Fitts's law (the `min-jerk` model's own plan, reused); the arm by two-bone IK, the
 *             spine turning at its base when `to` is past LEAN_FROM of the arm's reach (solve.js)
 *   ik-point  { do: 'point', body, toward, hand?, from? }                   the hand to POINT_REACH of the arm's reach on
 *             the line from the shoulder toward `toward`; the head turns to look at it as the hand goes
 *
 * `hand` is 'near' or 'far' (the usual: 'near'), the rig's chain `arm-n` or `arm-f`; `from` is where the body stands on
 * its first move only (planMove's context then holds no `start`). The models read the body and its start pose from the
 * context (`context.body`, `context.start`: move.js · planMove), never from the intent.
 *
 *   options  bend, a, b — the hand's path, as the min-jerk model takes them
 *   sample   {x, y (the centre of mass), points, angles, down, clamp, bound, clampPart, miss}  (solve.js · sampleLimb)
 *   checks   reach-range, joint-limit, balance; jerk (reach) and arc on the hand
 *   basis    the hand's Fitts numbers, then the body, hand and chain, and the solve at the end: miss (px), lean, leanTurn
 *            (rad), clamped (the part a limit held) and clampMoved (px)
 * A plan names its rig (`body`, `rigDigest`) and does not copy it (bodies.js · planWithRig).
 */
import { refuse, shown, stored, readPoint, FAR } from '../read.js';
import { placeParts } from '../../body/pose.js';
import { minJerkModel, MOST_BEND, MIN_JERK_BEND } from '../models/minJerk.js';
import { intentKeys, optionNumber, round } from '../models/options.js';
import { WRAPPER_FNS } from '../models/wrap.js';
import { floorOf, rigDigest } from './bodies.js';
import { aroundRig, solveAt, sampleLimb, windowAt, driverAt, LEAN_FROM } from './solve.js';

/** The share of the arm's reach a point holds the hand at (§11, ours): a fully straight arm reads as locked. */
export const POINT_REACH = 0.9;
export const HANDS = Object.freeze(['near', 'far']);
export const HAND_CHAIN = Object.freeze({ near: 'arm-n', far: 'arm-f' });
const TURN = 2 * Math.PI;

const checkOptions = (name) => (options) => {
  optionNumber(options, 'bend', name, -MOST_BEND, MOST_BEND);
  optionNumber(options, 'a', name, 0, 10);
  optionNumber(options, 'b', name, 0.001, 10);
};

/** A hand's word read: 'near' (the usual) or 'far'. */
function handOf(intent, who) {
  const hand = stored(intent, 'hand', `${who}'s hand`) ?? 'near';
  if (!HANDS.includes(hand)) refuse(`${who}'s hand is 'near' or 'far' (the arm on the side seen, or the other) — not ${shown(hand)}`);
  return hand;
}

/** Whether a rig has the two-bone arm a hand names. */
export const hasArm = (rig, hand) => rig.chains.some((c) => c.name === HAND_CHAIN[hand] && c.solver === 'two-bone');

/**
 * The arm a hand names, and what the move needs of the rig: the chain's parts and bend side, the spine part that leans
 * (the first part of the rig's chain `spine`, when the spine ends where the arm hangs) with the turn its window leaves it
 * from the start pose (`room`), the lean's pivot, the shoulder, where the hand starts, the arm's reach.
 */
function armOf(rig, start, hand, who) {
  const chain = rig.chains.find((c) => c.name === HAND_CHAIN[hand]);
  if (!chain || chain.solver !== 'two-bone') refuse(`${who}: rig "${rig.name}" has no two-bone chain "${HAND_CHAIN[hand]}" for the ${hand} hand — name its arm "${HAND_CHAIN[hand]}" (humanRig does), or give hand: '${hand === 'near' ? 'far' : 'near'}'`);
  const index = (n) => rig.parts.findIndex((p) => p.name === n), parts = chain.parts.map(index), parent = index(rig.parts[parts[0]].parent);
  const spineChain = rig.chains.find((c) => c.name === 'spine' && index(c.parts[c.parts.length - 1]) === parent);
  const placed = placeParts(rig, start);
  let spine = null;
  if (spineChain) {
    const part = index(spineChain.parts[0]), a0 = start.angles[part], w = windowAt(rig, part, a0);
    spine = { part, room: w ? [w[0] - a0, w[1] - a0] : [-Math.PI, Math.PI] };
  }
  return { hand, chain: chain.name, parts, bendSide: rig.facing * (chain.bend === 'back' ? 1 : -1), spine, pivot: spine ? placed[spine.part].start : null, placed,
    shoulder: placed[parts[0]].start, handAt: placed[parts[1]].end, reach: parts.reduce((s, i) => s + rig.parts[i].length, 0) };
}

/** The head's turn toward a point, as a pose's relative angle held in the head's window: {part, from, to, held}, or null for a rig with no part named `head`. */
function gazeTurn(rig, start, placed, toward) {
  const i = rig.parts.findIndex((p) => p.name === 'head');
  if (i < 0 || rig.parts[i].parent === null) return null;
  const f = rig.facing, at = placed[i].start, gaze = Math.atan2(toward[1] - at[1], f * (toward[0] - at[0]));
  // upright (−π/2 written) looks straight ahead; the gaze, read in the written frame, tips it; mirrored out for facing −1
  const written = -Math.PI / 2 + gaze, world = f === 1 ? written : Math.PI - written, parentWorld = placed[placed.findIndex((p) => p.name === rig.parts[i].parent)].angle;
  let to = world - parentWorld, held = false;
  const w = windowAt(rig, i, start.angles[i]);
  if (w) {
    to += Math.round(((w[0] + w[1]) / 2 - to) / TURN) * TURN;
    const c = Math.min(Math.max(to, w[0]), w[1]);
    held = c !== to; to = c;
  } else to += Math.round((start.angles[i] - to) / TURN) * TURN;
  return { part: i, from: start.angles[i], to: to + 0, held };
}

/** Where a point's hand goes: POINT_REACH of the arm's reach from the shoulder toward `toward` (ahead, for a place on the shoulder). */
function pointTarget(rig, arm, toward, who) {
  const [sx, sy] = arm.shoulder, d = Math.hypot(toward[0] - sx, toward[1] - sy);
  const dir = d > 1e-9 * arm.reach ? [(toward[0] - sx) / d, (toward[1] - sy) / d] : [rig.facing, 0];
  const target = Object.freeze([sx + dir[0] * POINT_REACH * arm.reach, sy + dir[1] * POINT_REACH * arm.reach]);
  if (!(Math.abs(target[0]) <= FAR && Math.abs(target[1]) <= FAR)) refuse(`${who}: the hand would point past ±${FAR} px — stand the body nearer the frame`);
  return target;
}

/** A wrapped driver's wrappers, innermost first, as an intent's wrap writes them. */
export function wrapsOf(driver) {
  const out = [];
  for (let p = driver; p && typeof p.wrapper === 'string'; p = p.inner) {
    const o = p.wrapper === 'hold' ? { at: p.at, seconds: p.held } : p.wrapper === 'overshoot' ? { share: p.share, by: p.by, feel: p.feel } : { share: p.share, by: p.by };
    out.unshift({ wrapper: p.wrapper, ...o });
  }
  return out;
}

/** A driver wrapped as `wraps` say (innermost first), through the wrappers' own code. */
export function wrapDriver(driver, wraps, who) {
  return wraps.reduce((m, { wrapper, ...options }) => WRAPPER_FNS[wrapper](m, options), { model: minJerkModel.name, who, reason: '', plan: driver, wrappers: [] });
}

/**
 * A limb plan (no rig in it: it names its body and the rig's digest): the hand's path (the driver: the min-jerk model's
 * own plan, one copy of Fitts's law and the bow, wrapped as `wraps` say), the start pose, and what the critics read.
 * `spec`: {who, options, hand, do ('reach' | 'point'), to | toward, given (the intent's target and seconds), first}.
 */
export function buildLimb(rig, start, spec) {
  const { who, options, hand } = spec, arm = armOf(rig, start, hand, who);
  const aim = spec.do === 'point' ? 'toward' : 'to', toward = spec.do === 'point' ? spec.toward : null;
  const target = spec.do === 'point' ? pointTarget(rig, arm, toward, who) : spec.to;
  const look = spec.do === 'point' ? gazeTurn(rig, start, arm.placed, toward) : null;
  // the hand's bow is written for a body facing +x: one facing −1 bows the mirrored way, so its whole plan is the exact
  // mirror of the facing +x plan of the mirrored place (min-jerk bows to the left as seen, whichever way a body faces)
  const bend = typeof options.bend === 'number' ? options.bend : MIN_JERK_BEND;
  const driver = minJerkModel.plan({ from: arm.handAt, to: target, ...(spec.given ?? {}) }, { who, options: { ...options, bend: rig.facing * bend + 0 } });
  const fields = { seconds: driver.seconds, body: rig.name, rigDigest: rigDigest(rig), first: spec.first === true, start, end: start, driver, driverModel: minJerkModel.name,
    hand: arm.hand, chain: arm.chain, chainParts: arm.parts, bendSide: arm.bendSide, spine: arm.spine, pivot: arm.pivot ? [...arm.pivot] : null, look, aim, target: [...target], ...(toward ? { toward: [...toward] } : {}),
    points: { hand: rig.parts[arm.parts[1]].name }, stand: [...floorOf(rig, start)], shoulder: [...arm.shoulder], armReach: arm.reach,
    leanFrom: Math.max(LEAN_FROM * arm.reach, Math.hypot(arm.handAt[0] - arm.shoulder[0], arm.handAt[1] - arm.shoulder[1])), turns: [] };
  let made = aroundRig(rig, fields, driver);
  if (spec.wraps && spec.wraps.length) made = aroundRig(rig, made, wrapDriver(driver, spec.wraps, who).plan);
  const last = driverAt(driver, driver.seconds), end = solveAt(rig, made, [last.x, last.y], last.progress, made.seconds);
  const handEnd = placeParts(rig, end.pose)[arm.parts[1]].end, miss = Math.hypot(handEnd[0] - target[0], handEnd[1] - target[1]);
  const clamped = end.clampPart >= 0 ? rig.parts[end.clampPart].name : null;
  const basis = { ...driver.basis, bend, body: rig.name, hand: arm.hand, chain: arm.chain, miss, lean: end.lean !== 0, leanTurn: end.lean, clamped, clampMoved: end.clamp, ...(look ? { lookHeld: look.held } : {}) };
  const solve = `the ${arm.hand} arm by two-bone IK${end.lean ? `, the spine leaning ${round(Math.abs(end.lean), 2)} rad` : ''}${miss > 1 ? `, ending ${round(miss, 1)} px short of ${aim}` : ''}${clamped ? `, the ${clamped} held at its limit` : ''}`;
  return { ...made, basis, why: `the hand ${driver.why.replace('bowed -', 'bowed ')}; ${solve}` };
}

/** The intent's own spec for buildLimb. */
function specOf(intent, context, doWord, extraKeys) {
  const { who, options } = context, given = {};
  for (const k of extraKeys) if (stored(intent, k, `${who}'s ${k}`) !== undefined) given[k] = intent[k];
  return { who, options, hand: handOf(intent, who), do: doWord, given, first: context.first === true };
}

export const ikReachModel = Object.freeze({
  family: 'limb',
  name: 'ik-reach',
  options: Object.freeze(['bend', 'a', 'b']),
  check: checkOptions('ik-reach'),
  plan(intent, context) {
    const { who } = context;
    intentKeys(intent, ['body', 'from', 'to', 'hand', 'target', 'seconds'], who);
    const to = readPoint(stored(intent, 'to', `${who}'s to`), `${who}'s to (where the hand goes)`);
    return buildLimb(context.body, context.start, { ...specOf(intent, context, 'reach', ['target', 'seconds']), to });
  },
  sample: sampleLimb,
  checks: Object.freeze(['reach-range', 'joint-limit', 'balance', Object.freeze({ critic: 'jerk', point: 'hand' }), Object.freeze({ critic: 'arc', point: 'hand' })]),
});

export const ikPointModel = Object.freeze({
  family: 'limb',
  name: 'ik-point',
  options: Object.freeze(['bend', 'a', 'b']),
  check: checkOptions('ik-point'),
  plan(intent, context) {
    const { who } = context;
    intentKeys(intent, ['body', 'from', 'toward', 'hand'], who);
    const toward = readPoint(stored(intent, 'toward', `${who}'s toward`), `${who}'s toward (the place pointed at)`);
    return buildLimb(context.body, context.start, { ...specOf(intent, context, 'point', []), toward });
  },
  sample: sampleLimb,
  checks: Object.freeze(['reach-range', 'joint-limit', 'balance', Object.freeze({ critic: 'arc', point: 'hand' })]),
});
