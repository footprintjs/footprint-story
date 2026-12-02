/**
 * The `limb` family: a body's arm moved by the human laws on its hand and IK on its joints (docs/design/2026-11-bodies.md
 * §2, §6). Two models, one interface with every other model of the human door:
 *
 *   ik-reach  { do: 'reach', body, to, hand?, target?, seconds?, from? }   the hand by minimum jerk from where it hangs to
 *             `to`, its seconds from Fitts's law (the `min-jerk` model's own plan, reused); the arm by two-bone IK, the
 *             spine leaning by FABRIK when `to` is past LEAN_FROM of the arm's reach
 *   ik-point  { do: 'point', body, toward, hand?, from? }                   the hand to POINT_REACH of the arm's reach on
 *             the line from the shoulder toward `toward`; the head turns to look at it as the hand goes
 *
 * `hand` is 'near' or 'far' (the usual: 'near'), the rig's chain `arm-n` or `arm-f`; `from` is where the body stands on
 * its first move only (planMove's context then holds no `start`). The models read the body and its start pose from the
 * context (`context.body`, `context.start`: move.js · planMove), never from the intent.
 *
 *   options  bend, a, b — the hand's path, as the min-jerk model takes them
 *   sample   {x, y (the centre of mass), points, angles, down, clamp, bound, clampPart}  (solve.js · sampleLimb)
 *   checks   reach: reach-range, jerk and arc on the hand, joint-limit; point: arc on the hand, joint-limit
 *   basis    the hand's Fitts numbers, then the body, hand and chain, and the solve at the end: miss (px), stretched, lean,
 *            passes (FABRIK's), clamped (the parts a limit held, with how far, in words) and clampMoved (px)
 */
import { refuse, shown, stored, readPoint, FAR } from '../read.js';
import { placeParts } from '../../body/pose.js';
import { minJerkModel, MOST_BEND } from '../models/minJerk.js';
import { intentKeys, optionNumber, round } from '../models/options.js';
import { floorOf } from './bodies.js';
import { limbPlan, rigFor, solveAt, sampleLimb, LEAN_FROM } from './solve.js';

/** The share of the arm's reach a point holds the hand at (§11, ours): a fully straight arm reads as locked. */
export const POINT_REACH = 0.9;
export const HANDS = Object.freeze(['near', 'far']);
const HAND_CHAIN = Object.freeze({ near: 'arm-n', far: 'arm-f' });
const TURN = 2 * Math.PI;

const checkOptions = (name) => (options) => {
  optionNumber(options, 'bend', name, -MOST_BEND, MOST_BEND);
  optionNumber(options, 'a', name, 0, 10);
  optionNumber(options, 'b', name, 0.001, 10);
};

/** The arm a hand names, and what the move needs of the rig: the chain's parts, the spine that leans, the shoulder. */
function armOf(rig, start, intent, who) {
  const hand = stored(intent, 'hand', `${who}'s hand`) ?? 'near';
  if (!HANDS.includes(hand)) refuse(`${who}'s hand is 'near' or 'far' (the arm on the side seen, or the other) — not ${shown(hand)}`);
  const chain = rig.chains.find((c) => c.name === HAND_CHAIN[hand]);
  if (!chain || chain.solver !== 'two-bone') refuse(`${who}: rig "${rig.name}" has no two-bone chain "${HAND_CHAIN[hand]}" for the ${hand} hand — name its arm "${HAND_CHAIN[hand]}" (humanRig does), or give hand: '${hand === 'near' ? 'far' : 'near'}'`);
  const index = (n) => rig.parts.findIndex((p) => p.name === n), parts = chain.parts.map(index), parent = index(rig.parts[parts[0]].parent);
  const spineChain = rig.chains.find((c) => c.name === 'spine' && c.solver === 'fabrik' && index(c.parts[c.parts.length - 1]) === parent);
  const spine = spineChain ? { parts: spineChain.parts.map(index), parent: index(rig.parts[index(spineChain.parts[0])].parent) } : null;
  const placed = placeParts(rig, start);
  return { hand, chain: chain.name, parts, spine, placed, shoulder: placed[parts[0]].start, handAt: placed[parts[1]].end, reach: parts.reduce((s, i) => s + rig.parts[i].length, 0) };
}

/** The head's turn toward a point, as a pose's relative angle held in the head's window: {part, from, to, held}, or null for a rig with no part named `head`. */
function gazeTurn(rig, start, placed, toward) {
  const i = rig.parts.findIndex((p) => p.name === 'head');
  if (i < 0 || rig.parts[i].parent === null) return null;
  const f = rig.facing, at = placed[i].start, gaze = Math.atan2(toward[1] - at[1], f * (toward[0] - at[0]));
  // upright (−π/2 written) looks straight ahead; the gaze, read in the written frame, tips it; mirrored out for facing −1
  const written = -Math.PI / 2 + gaze, world = f === 1 ? written : Math.PI - written, parentWorld = placed[placed.findIndex((p) => p.name === rig.parts[i].parent)].angle;
  let to = world - parentWorld, held = false;
  const limit = rig.parts[i].limit;
  if (limit) {
    const [lo, hi] = f === 1 ? limit : [-limit[1], -limit[0]];
    to += Math.round(((lo + hi) / 2 - to) / TURN) * TURN;
    const c = Math.min(Math.max(to, lo), hi);
    held = c !== to; to = c;
  } else to += Math.round((start.angles[i] - to) / TURN) * TURN;
  return { part: i, from: start.angles[i], to: to + 0, held };
}

/** A limb plan from its hand path: the driver (min-jerk's own plan), the start pose, and what the critics read. */
function plan(intent, context, { aim, target, toward, look, extraKeys }) {
  const { who, options, start } = context, rig = context.body, arm = context.arm;
  const given = {};
  for (const k of extraKeys) if (stored(intent, k, `${who}'s ${k}`) !== undefined) given[k] = intent[k];
  // the hand's path is the min-jerk model's own plan (one copy of Fitts's law and the bow), handed this model's options
  const driver = minJerkModel.plan({ from: arm.handAt, to: target, ...given }, { who, options });
  const fields = { seconds: driver.seconds, body: rig.name, rig, start, end: start, driver, driverModel: minJerkModel.name, hand: arm.hand, chain: arm.chain, chainParts: arm.parts, spine: arm.spine, look, aim, target: [...target], ...(toward ? { toward: [...toward] } : {}),
    points: { hand: rig.parts[arm.parts[1]].name }, stand: [...floorOf(rig, start)], shoulder: [...arm.shoulder], armReach: arm.reach,
    leanFrom: Math.max(LEAN_FROM * arm.reach, Math.hypot(arm.handAt[0] - arm.shoulder[0], arm.handAt[1] - arm.shoulder[1])), turns: [] };
  const made = limbPlan(fields), last = minJerkModel.sample(driver, driver.seconds), end = solveAt(rigFor(rig), made, [last.x, last.y], last.progress);
  const clamped = end.clamped.length ? end.clamped.map((c) => `${c.part} ${round(c.by, 3)} rad`).join(', ') : null;
  const basis = { ...driver.basis, body: rig.name, hand: arm.hand, chain: arm.chain, miss: end.miss, stretched: end.stretched, lean: end.lean, passes: end.passes, clamped, clampMoved: end.clamp, ...(look ? { lookHeld: look.held } : {}) };
  const solve = `the ${arm.hand} arm by two-bone IK${end.lean ? `, the spine leaning by FABRIK (${end.passes} passes)` : ''}${end.miss > 1 ? `, ending ${round(end.miss, 1)} px short of ${aim}` : ''}${clamped ? `, held at a limit (${clamped})` : ''}`;
  return { ...made, basis, why: `the hand ${driver.why}; ${solve}` };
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
    const arm = armOf(context.body, context.start, intent, who);
    return plan(intent, { ...context, arm }, { aim: 'to', target: to, toward: null, look: null, extraKeys: ['target', 'seconds'] });
  },
  sample: sampleLimb,
  checks: Object.freeze([Object.freeze({ critic: 'reach-range', point: 'hand' }), 'joint-limit', Object.freeze({ critic: 'jerk', point: 'hand' }), Object.freeze({ critic: 'arc', point: 'hand' })]),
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
    const arm = armOf(context.body, context.start, intent, who);
    const [sx, sy] = arm.shoulder, d = Math.hypot(toward[0] - sx, toward[1] - sy);
    // a place on the shoulder has no direction: point straight ahead, the way the body faces
    const dir = d > 1e-9 * arm.reach ? [(toward[0] - sx) / d, (toward[1] - sy) / d] : [context.body.facing, 0];
    const target = Object.freeze([sx + dir[0] * POINT_REACH * arm.reach, sy + dir[1] * POINT_REACH * arm.reach]);
    if (!(Math.abs(target[0]) <= FAR && Math.abs(target[1]) <= FAR)) refuse(`${who}: the hand would point past ±${FAR} px — stand the body nearer the frame`);
    const look = gazeTurn(context.body, context.start, arm.placed, toward);
    return plan(intent, { ...context, arm }, { aim: 'toward', target, toward, look, extraKeys: [] });
  },
  sample: sampleLimb,
  checks: Object.freeze([Object.freeze({ critic: 'arc', point: 'hand' }), 'joint-limit']),
});
