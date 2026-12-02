/**
 * The `reach-range` critic (docs/design/2026-11-bodies.md §6): how far a body's hand is from where it is meant to be —
 * at the end (`to`) and at every sample on the way (its driver's point then: a wrapper that carries the hand past the
 * arm's reach leaves it off its path mid-move). The samples' `miss` is that distance (body/solve.js · sampleLimb). A hand
 * short of its cup reads as a body that cannot do what the story says. Past REACH_RANGE_MOST it says where and how far,
 * and the fix is one that was tried and works (body/fixes.js): stand nearer on a body's first move ("walk closer first"
 * — walking comes in round 2), a nearer place, the other hand, fewer wrappers; else that no reach from here works, and why.
 */
import { round } from '../models/options.js';
import { worst } from '../body/measures.js';
import { fixText } from '../body/fixes.js';

/** The most a hand may be from where it is meant to be (px, ours): under a pixel cannot be seen. */
export const REACH_RANGE_MOST = 1;

export const reachRange = Object.freeze({
  name: 'reach-range',
  limit: REACH_RANGE_MOST,
  measure(track) {
    const s = track.samples, p = track.plan;
    if (!s.every((x) => Number.isFinite(x.miss)) || !Array.isArray(p.target)) return null;
    const w = worst(s, 'miss'), end = s[s.length - 1].miss;
    return { value: w.value, basis: { miss: w.value, at: w.at, end, aim: typeof p.aim === 'string' ? p.aim : 'to', to: `[${Math.round(p.target[0])}, ${Math.round(p.target[1])}]`, body: typeof p.body === 'string' ? p.body : null } };
  },
  finding(miss, who, basis, track) {
    if (!(miss > REACH_RANGE_MOST)) return null;
    const where = basis.end > REACH_RANGE_MOST ? `the hand ends ${round(basis.end, 1)} px short of ${basis.aim === 'toward' ? 'where it points' : `to: ${basis.to}`}${basis.miss > basis.end + 0.05 ? ` (${round(basis.miss, 1)} px at ${round(basis.at)} s)` : ''}`
      : `at ${round(basis.at)} s the hand is ${round(basis.miss, 1)} px off its path, though it ends there`;
    return { level: 'warn', message: `${who}: ${where} — out of ${basis.body ? `"${basis.body}"'s` : 'the arm\'s'} reach from where it stands`,
      fix: track && track.plan.rig ? fixText(track.plan, 'walk closer first') : 'reach nearer' };
  },
});
