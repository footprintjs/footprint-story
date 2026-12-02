/**
 * A body's move wrapped through its driver (docs/design/2026-11-bodies.md §6, change 2).
 *
 *   wrapBody(move, wraps, {bodies})   wraps: [{wrapper, …its options}], innermost first, as an intent's `wrap` says
 *                                     them; `bodies` the rigs it was planned with (a plan names its rig)
 *
 * WHY not the wrapper itself: a wrapper moves a sample's x, y and every point rigidly, which would slide a planted foot
 * and drag a shoulder off its body. So a body's move is never wrapped from outside: each wrapper is handed the move's
 * driver (the hand's own point move, `plan.driver`), and the body is made again around the wrapped driver
 * (solve.js · bodyAround) — an anticipated reach winds the HAND back, and the arm follows it by IK. The move keeps its
 * model, its reason gains each wrapper's words, and `wrappers` names them, as any wrapped move's does.
 */
import { refuse, shown, isRecord } from '../read.js';
import { plainCopy } from '../plain.js';
import { WRAPPER_FNS, MOST_WRAPPERS } from '../models/wrap.js';
import { minJerkModel } from '../models/minJerk.js';
import { aroundRig } from './solve.js';
import { planWithRig } from './bodies.js';
import { stepFirstPlan } from './strategy.js';



/** The body move made again around another driver (a wrapped one): its seconds, pushes, turns and end pose follow. The
 *  rig is found in `settings.bodies` (a plan names its rig). */
export function bodyAround(plan, driver, settings = undefined) {
  const withRig = planWithRig(plan, isRecord(settings) ? settings.bodies : undefined, 'bodyAround');
  if (!isRecord(withRig.rig)) refuse(`bodyAround takes a body's plan (a limb move's) — not ${shown(plan)}`);
  return aroundRig(withRig.rig, withRig, driver);
}

/** Whether a move is a body's (its plan holds a driver to wrap). */
export const isBodyMove = (move) => isRecord(move) && isRecord(move.plan) && typeof move.plan.body === 'string' && typeof move.plan.rigDigest === 'string';

export function wrapBody(move, wraps, settings = undefined) {
  if (!isBodyMove(move)) refuse(`wrapBody wraps a body's move (planMove of an intent with a body) — not ${shown(move)}`);
  if (!Array.isArray(wraps) || wraps.length > MOST_WRAPPERS) refuse(`${move.who}: wrapBody's wraps are a list of at most ${MOST_WRAPPERS} [{wrapper: 'anticipate', share: 0.2}] — not ${shown(wraps)}`);
  if (!wraps.length) return move;
  const step = move.plan.kind === 'corrective-step', limb = step ? move.plan.reach : move.plan;
  if (!isRecord(limb.driver)) refuse(`${move.who}: a walk takes no wrap — its feet are planted where its footsteps are, and a wrapper would slide them; leave wrap out (pace: 'stroll' slows it)`);
  const driver = { model: minJerkModel.name, who: move.who, reason: move.reason, plan: limb.driver, wrappers: move.wrappers ?? [] };
  const wrapped = wraps.reduce((m, w, i) => {
    if (!isRecord(w) || !Object.hasOwn(WRAPPER_FNS, w.wrapper)) refuse(`${move.who}'s wrap[${i}] is {wrapper, …its options}, the wrapper ${Object.keys(WRAPPER_FNS).map((n) => `'${n}'`).join(', ')} — not ${shown(isRecord(w) ? w.wrapper : w)}`);
    const { wrapper, ...options } = w;
    return WRAPPER_FNS[wrapper](m, options);
  }, driver);
  // a corrective step's reach is wrapped (its step is a walk); the two are made one move again (strategy.js)
  const plan = step ? stepFirstPlan(move.plan.step, bodyAround(limb, wrapped.plan, settings)) : bodyAround(move.plan, wrapped.plan, settings);
  return plainCopy({ ...move, plan, reason: wrapped.reason, wrappers: wrapped.wrappers }, `${move.who}: its wrapped move`);
}
