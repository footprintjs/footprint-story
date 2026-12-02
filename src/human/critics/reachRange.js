/**
 * The `reach-range` critic (docs/design/2026-11-bodies.md §6): how far a body's hand ends from where it reached for. A
 * hand that stops short of its cup reads as a body that cannot do what the story says. Read on the hand's own track
 * (checkMove builds it from the samples' points: the model names `{critic: 'reach-range', point: 'hand'}`), against the
 * plan's `target`. Past REACH_RANGE_MOST it says so, and the fix is in the entry's keys: where to walk first so the
 * place is in reach (a step along the floor brings the shoulder within POINT_REACH of the arm's reach of it), and a
 * place the hand can reach from where the body stands now.
 */
import { round } from '../models/options.js';

/** The most a hand may end from its target (px, ours): under a pixel cannot be seen. */
export const REACH_RANGE_MOST = 1;
/** The share of the arm's reach a fix aims for (the point's share, ours): a fully straight arm reads as locked. */
const COMFORT = 0.9;
const at = (p) => `[${Math.round(p[0])}, ${Math.round(p[1])}]`;

export const reachRange = Object.freeze({
  name: 'reach-range',
  limit: REACH_RANGE_MOST,
  measure(track) {
    const p = track.plan, s = track.samples[track.samples.length - 1];
    if (!(Array.isArray(p.target) && Array.isArray(p.shoulder) && Array.isArray(p.stand) && p.armReach > 0)) return null;
    const miss = Math.hypot(s.x - p.target[0], s.y - p.target[1]), [tx, ty] = p.target, [sx, sy] = p.shoulder, k = COMFORT * p.armReach;
    const dy = ty - sy, d = Math.hypot(tx - sx, dy);
    // the nearest place the hand can reach that way from where it stands now
    const near = d > 0 ? [sx + ((tx - sx) * k) / d, sy + (dy * k) / d] : [sx, sy];
    // where to stand so the shoulder is within k of the place, on the side the body comes from; none when it is above or below that reach
    let walk = null;
    if (Math.abs(dy) < k) {
      const h = Math.sqrt(k * k - dy * dy), side = tx >= sx ? 1 : -1;
      if (Math.abs(tx - sx) > h) walk = [p.stand[0] + (tx - side * h - sx), p.stand[1]];
    }
    return { value: miss, basis: { miss, body: typeof p.body === 'string' ? p.body : null, aim: typeof p.aim === 'string' ? p.aim : 'to', to: at(p.target), walk: walk ? at(walk) : null, near: at(near), high: walk === null && dy <= -k, low: walk === null && dy >= k } };
  },
  finding(miss, who, basis) {
    if (!(miss > REACH_RANGE_MOST)) return null;
    const where = basis.high ? ', above where the arm can reach' : basis.low ? ', below where the arm can reach' : '';
    const message = `${who}: the hand ends ${round(miss, 1)} px short of ${basis.aim}: ${basis.to}${where} — it is out of ${basis.body ? `"${basis.body}"'s` : 'the arm\'s'} reach from where it stands`;
    const nearer = `reach nearer: ${basis.aim}: ${basis.near}`;
    return { level: 'warn', message, fix: basis.walk ? `walk closer first: {do: 'walk', body: '${basis.body}', to: ${basis.walk}}, or ${nearer}` : nearer };
  },
});
