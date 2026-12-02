/**
 * A body's move strategy, chosen by rules as data (docs/design/2026-11-bodies.md §11.3): a reach that leaves the support
 * — its centre of mass past the toes or the heels — takes a CORRECTIVE STEP first: a short walk forward (or a step back,
 * the body still facing its way), the feet under it, then the reach as written from where the step ends. Named, chosen by the first rule that holds, and recorded (`strategy-<i>`,
 * the move's `strategy`), never a silent change: the intent stays as written, and the record says what the decider did
 * and why. When no step keeps the reach over the feet, the reach is planned as written and the balance critic
 * says so, with a fix that was tried.
 *
 *   STRATEGY_RULES                      the table, first match, in the shape of footprintjs decide() rules (the label
 *                                       is the reason)
 *   chooseStrategy(rig, plan, family, who)   → {strategy: {strategy, rule, over, side, stepTo?}, plan}: the plan as
 *                                       written, or the corrective step's (a `corrective-step` plan)
 *   stepFirstPlan(walk, reach)     the two made one move: the walk, then the reach from the walk's end
 *
 * Facts: {family, offBalance (the reach as written: its centre past the support at any of its samples, read at
 * RATE a second as the fixes read it), side ('toes' | 'heels'), stepWorks (a step that way found after which the reach
 * keeps the hand on its path, no joint held past what shows and the centre over the feet, half each limit to spare —
 * the fixes' own test, fixes.js · works)}.
 */
import { firstRule } from '../models/rules.js';
import { round } from '../models/options.js';
import { buildLimb } from './limb.js';
import { sampleLimb } from './solve.js';
import { buildWalk, walkBalance } from './walk.js';
import { supportOf, overSupport } from './measures.js';
import { works, specOf } from './fixes.js';
import { gaitOf } from '../../body/steps.js';

const OPS_RULE = (when, then, label) => Object.freeze({ when: Object.freeze(Object.fromEntries(Object.entries(when).map(([k, t]) => [k, Object.freeze(t)]))), then, label });

/** The strategies, first match wins. */
export const STRATEGY_RULES = Object.freeze([
  OPS_RULE({ family: { eq: 'walk' } }, 'as-written', 'a walk carries its centre of mass over its own footsteps'),
  OPS_RULE({ offBalance: { eq: false } }, 'as-written', 'the move keeps its centre of mass over its feet'),
  OPS_RULE({ stepWorks: { eq: true }, side: { eq: 'toes' } }, 'corrective-step', 'the reach leaves the support past the toes: a corrective step forward first, the feet under it'),
  OPS_RULE({ stepWorks: { eq: true }, side: { eq: 'heels' } }, 'corrective-step', 'the reach leaves the support past the heels: a corrective step back first, the feet under it'),
  OPS_RULE({}, 'as-written', 'the reach leaves the support and no step within two steps (and the frame) keeps it over the feet: the balance critic says so'),
]);

/** The rate the decider reads a reach's balance at (a second, ours: the fixes' rate). */
const RATE = 240;
/** The steps tried, as shares of the body's step at its pace (ours): every eighth of a step out to two steps, the least
 *  first, so the step taken is the shortest of them that works. */
const STEP_SHARES = Object.freeze(Array.from({ length: 16 }, (_, k) => (k + 1) / 8));
/** A step back's pace (ours): a body stepping backward goes shorter and slower than it walks on, and its centre must stop
 *  over a heel, the short end of the foot. */
export const BACK_PACE = 'stroll';
/** The share of a limit a step must keep to spare, as the fixes do (the step's balance; fixes.js · works for the reach). */
const SPARE = 0.5;

/** How far the reach's centre goes past its feet at its worst (px; under 0: inside by that much), and past which edge. */
function offBy(rig, plan) {
  const span = supportOf(rig, plan.start);
  if (!span) return { over: -Infinity, side: 'toes' };
  const r = { ...plan, rig }, n = Math.max(2, Math.ceil(plan.seconds * RATE) + 1);
  let over = -Infinity, x = 0;
  for (let i = 0; i < n; i += 1) {
    const s = sampleLimb(r, i === n - 1 ? plan.seconds : i / RATE), o = overSupport(s.x, span);
    if (o > over) { over = o; x = s.x; }
  }
  return { over, side: (x > (span[0] + span[1]) / 2) === (rig.facing === 1) ? 'toes' : 'heels' };
}

/** The walk and the reach made one move: the walk first, then the reach planned from the walk's end pose. */
export function stepFirstPlan(walk, reach) {
  const contacts = walk.contacts;
  return { kind: 'corrective-step', seconds: walk.seconds + reach.seconds, pushes: reach.pushes ?? 1, body: reach.body, rigDigest: reach.rigDigest, first: walk.first,
    start: walk.start, end: reach.end, step: walk, reach, reachFrom: walk.seconds, aim: reach.aim, target: reach.target, ...(reach.toward ? { toward: reach.toward } : {}),
    points: reach.points, hand: reach.hand, contacts,
    basis: { ...reach.basis, corrective: walk.steps.travel === 1 ? 'step forward' : 'step back', stepTo: walk.target[0], stepSeconds: walk.seconds, footsteps: contacts.length - 2 },
    why: `a corrective step first — ${walk.why} — then ${reach.why}` };
}

/** The decider's choice for a body's move, and the plan it makes. */
export function chooseStrategy(rig, plan, family, who, frame = null) {
  const facts = { family, offBalance: false, side: null, stepWorks: false };
  let over = null, stepped = null;
  if (family === 'limb' && rig.feet.length) {
    const o = offBy(rig, plan);
    over = o.over; facts.offBalance = o.over > 0; facts.side = o.side;
    if (facts.offBalance) stepped = stepUnder(rig, plan, o.side === 'toes' ? 1 : -1, who, frame);
    facts.stepWorks = stepped !== null;
  }
  const rule = firstRule(STRATEGY_RULES, facts);
  const strategy = Object.freeze({ strategy: rule.then, rule: rule.label, ...(over !== null ? { over: round(over, 3), side: facts.side } : {}), ...(rule.then === 'corrective-step' ? { stepTo: [...stepped.walk.target] } : {}) });
  return { strategy, plan: rule.then === 'corrective-step' ? stepFirstPlan(stepped.walk, stepped.reach) : plan };
}

/** The least step (forward, travel 1; back, −1) after which the reach as written works: {walk, reach}, or null. */
function stepUnder(rig, plan, travel, who, frame) {
  let step;
  const gait = travel === 1 ? {} : { pace: BACK_PACE };
  try { step = gaitOf(rig, gait).step; } catch { return null; }
  const d = rig.facing * travel, spec = specOf(plan, { first: false, who });
  for (const share of STEP_SHARES) {
    const to = [Math.round(plan.stand[0] + d * share * step), plan.stand[1]];
    if (d * (to[0] - plan.stand[0]) < 1) continue;
    // never out of the frame (when one is given): a body stepped off the page is no correction
    if (frame && !(to[0] >= 0 && to[0] <= frame[0])) break;
    try {
      const walk = buildWalk(rig, plan.start, { who, path: [to], gait, first: plan.first, back: travel === -1 });
      if (!(walkBalance(rig, walk).value <= -SPARE)) continue;
      const reach = buildLimb(rig, walk.end, spec);
      if (works(rig, reach)) return { walk, reach };
    } catch { /* a step that cannot be planned does not work */ }
  }
  return null;
}
