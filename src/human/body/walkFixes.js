/**
 * The fix a walk's balance offers, TRIED before it is offered (foot-slide and contact, which a planned walk never fires,
 * name the model that holds the feet instead) (docs/design/2026-11-bodies.md §6 and round 1C's
 * rule: a fix that would not clear the finding is worse than none). The walk is planned again with the fix applied and
 * measured by the very numbers the critic reads, with half its limit to spare; when nothing works, the fix says so and why.
 *
 *   walkFixesFor(plan)              (a walk plan, its rig resolved) → {pace, why}: a slower pace word that works, or null
 *   walkFixText(plan, critic)       the words: "slow it: pace: 'stroll'", or "no pace works: why"
 *
 * Tried, slowest last: each pace word slower than the walk's own (stroll, walk), the same path.
 */
import { buildWalk, sampleWalk, walkBalance } from './walk.js';
import { PACE_FROUDE } from '../../body/steps.js';

const RATE = 240;
const SPARE = 0.5;
const cache = new WeakMap();

/** The worst a planted ankle moves over a walk sampled at RATE (px). */
export function slideOf(rig, plan) {
  const r = { ...plan, rig }, n = Math.max(2, Math.ceil(plan.seconds * RATE) + 1), feet = rig.feet.map((name) => rig.parts.findIndex((p) => p.name === rig.parts.find((q) => q.name === name).parent));
  const from = feet.map(() => null);
  let most = 0;
  for (let i = 0; i < n; i += 1) {
    const s = sampleWalk(r, i === n - 1 ? plan.seconds : i / RATE);
    feet.forEach((a, j) => {
      if (s.down[j] !== 1) { from[j] = null; return; }
      if (!from[j]) { from[j] = s.points[a]; return; }
      most = Math.max(most, Math.hypot(s.points[a][0] - from[j][0], s.points[a][1] - from[j][1]));
    });
  }
  return most;
}

/** Whether a walk keeps its feet and its balance with half of each limit to spare. */
const works = (rig, plan) => slideOf(rig, plan) <= SPARE && walkBalance(rig, plan).value <= -SPARE;

export function walkFixesFor(plan) {
  const kept = cache.get(plan);
  if (kept) return kept;
  const rig = plan.rig, froude = plan.basis.froude, path = [plan.steps.to];
  const out = { pace: null, why: null };
  for (const word of Object.keys(PACE_FROUDE).filter((w) => PACE_FROUDE[w] < froude - 1e-12).reverse()) {
    try { if (works(rig, buildWalk(rig, plan.start, { who: 'a fix', path, gait: { pace: word }, first: plan.first }))) { out.pace = word; break; } } catch { /* a pace that cannot be planned does not work */ }
  }
  if (!out.pace) out.why = froude <= PACE_FROUDE.stroll + 1e-12 ? 'it is a stroll already' : 'no slower pace keeps the feet planted and the body over them';
  const frozen = Object.freeze(out);
  cache.set(plan, frozen);
  return frozen;
}

/** The fix that works, in words; or why none does. */
export function walkFixText(plan, critic) {
  const fx = walkFixesFor(plan);
  if (fx.pace) return `slow it: pace: '${fx.pace}'`;
  return `no walk from here works at a slower pace: ${fx.why}${critic === 'balance' ? ' — a shorter walk (to: nearer), or stand first' : ''}`;
}
