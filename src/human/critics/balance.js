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
    const span = supportOf(p.rig, p.start);
    if (!span) return null;
    let value = -Infinity, at = 0, x = 0;
    for (const s of track.samples) { const o = overSupport(s.x, span); if (o > value) { value = o; at = s.t; x = s.x; } }
    return { value, basis: { over: value, at, side: x > (span[0] + span[1]) / 2 === (p.rig.facing === 1) ? 'toes' : 'heels' } };
  },
  finding(over, who, basis, track) {
    if (!(over > BALANCE_MOST)) return null;
    if (basis.walk) return { level: 'warn', message: `${who}: at ${round(basis.at)} s its centre of mass is carried ${round(over, 1)} px past its ${basis.side} — the step cannot catch it`, fix: track && track.plan.rig ? walkFixText(track.plan, 'balance') : "slow it: pace: 'stroll'" };
    return { level: 'warn', message: `${who}: at ${round(basis.at)} s its centre of mass is ${round(over, 1)} px past its ${basis.side} — it would tip over`,
      fix: track && track.plan.rig ? fixText(track.plan, 'move the feet first') : 'move the feet first, or reach less' };
  },
});
