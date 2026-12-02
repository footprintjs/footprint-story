/**
 * The `balance` critic (docs/design/2026-11-bodies.md §4, §11.3): for a still or slow move — a reach, a point — the
 * centre of mass over the floor must lie within the planted feet, BALANCE_MARGIN of a foot inside them (body/measures.js
 * · supportOf: each foot from its heel to its toe). A lean that carries the centre past the toes or the heels reads as a
 * body about to fall, and a fall is a story beat only the author adds (§2): so it is a finding, never a change. The
 * measure is how far the centre goes outside that span at its worst (px; limit 0, ours). The fix was tried and works
 * (body/fixes.js): move the feet first (walking comes in round 2; `from` on a body's first move), or reach less.
 */
import { round } from '../models/options.js';
import { supportOf, overSupport } from '../body/measures.js';
import { fixText } from '../body/fixes.js';
import { isWalkPlan, walkBalance } from '../body/walk.js';
import { walkFixText } from '../body/walkFixes.js';

export const BALANCE_MOST = 0;

export const balance = Object.freeze({
  name: 'balance',
  limit: BALANCE_MOST,
  measure(track) {
    const p = track.plan;
    if (!p.rig || !p.start) return null;
    // a walk: the extrapolated centre at each heel strike, and standing at either end (walk.js · walkBalance)
    if (isWalkPlan(p)) { const w = walkBalance(p.rig, p); return { value: w.value, basis: { over: w.value, at: w.at, side: w.side, walk: true } }; }
    // a corrective step (body/strategy.js): its step read as a walk, then its reach over the feet where the step ended
    const step = p.kind === 'corrective-step' ? walkBalance(p.rig, p.step) : null, from = step ? p.reachFrom : -Infinity;
    const span = supportOf(p.rig, step ? p.reach.start : p.start);
    if (!span) return null;
    let value = -Infinity, at = 0, x = 0;
    for (const s of track.samples) { if (s.t < from) continue; const o = overSupport(s.x, span); if (o > value) { value = o; at = s.t; x = s.x; } }
    if (step && step.value > value) return { value: step.value, basis: { over: step.value, at: step.at, side: step.side, walk: true } };
    return { value, basis: { over: value, at, side: x > (span[0] + span[1]) / 2 === (p.rig.facing === 1) ? 'toes' : 'heels' } };
  },
  finding(over, who, basis, track) {
    if (!(over > BALANCE_MOST)) return null;
    if (basis.walk) return { level: 'warn', message: `${who}: at ${round(basis.at)} s its centre of mass is carried ${round(over, 1)} px past its ${basis.side} — the step cannot catch it`, fix: track && track.plan.rig ? (isWalkPlan(track.plan) ? walkFixText(track.plan, 'balance') : fixText(track.plan, 'move the feet first')) : "slow it: pace: 'stroll'" };
    return { level: 'warn', message: `${who}: at ${round(basis.at)} s its centre of mass is ${round(over, 1)} px past its ${basis.side} — it would tip over`,
      fix: track && track.plan.rig ? fixText(track.plan, 'move the feet first') : 'move the feet first, or reach less' };
  },
});
