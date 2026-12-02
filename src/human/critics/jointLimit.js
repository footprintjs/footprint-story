/**
 * The `joint-limit` critic (docs/design/2026-11-bodies.md §6): the most a body move's joints were held at their limits,
 * measured as how far that moved the hand from its solve (the samples' `clamp`, px). A limb solved past what a joint can
 * bend reads as broken; held at the limit, the hand misses where it was meant to go. Past JOINT_LIMIT_MOST it warns,
 * naming the joint, with a fix that was tried and works (body/fixes.js) — or that none does, and why. Under it, when a
 * limit still bound at some sample, a note says so and states the hand's true worst miss on its path.
 */
import { round } from '../models/options.js';
import { worst } from '../body/measures.js';
import { fixText } from '../body/fixes.js';

/** The most a clamp may move the hand (px, ours): under a pixel cannot be seen. */
export const JOINT_LIMIT_MOST = 1;

export const jointLimit = Object.freeze({
  name: 'joint-limit',
  limit: JOINT_LIMIT_MOST,
  measure(track) {
    const s = track.samples, p = track.plan;
    if (!s.every((x) => Number.isFinite(x.clamp))) return null;
    const w = worst(s, 'clamp'), bound = s.filter((x) => x.bound).length, first = s.find((x) => x.bound && x.clampPart >= 0);
    const part = w.value > 0 ? s[w.i].clampPart : first ? first.clampPart : -1, names = Array.isArray(p.rig?.parts) ? p.rig.parts.map((q) => q.name) : [];
    const missed = s.every((x) => Number.isFinite(x.miss)) ? worst(s, 'miss').value : null;
    return { value: Math.max(0, w.value), basis: { most: Math.max(0, w.value), at: w.value > 0 ? w.at : first ? first.t : 0, part: names[part] ?? null, bound, missed } };
  },
  finding(most, who, basis, track) {
    const joint = basis.part ? `the ${basis.part} joint` : 'a joint';
    if (most > JOINT_LIMIT_MOST) {
      return { level: 'warn', message: `${who}: at ${round(basis.at)} s ${joint} is held at its limit, which moves the hand ${round(most, 1)} px off its solve — the limb would bend past what it can`,
        fix: track && track.plan.rig ? fixText(track.plan, null) : 'reach where the joint can go' };
    }
    if (basis.bound > 0) {
      const held = basis.missed === null ? '' : `, and the hand stayed within ${round(basis.missed, 1)} px of its path`;
      return { level: 'note', message: `${who}: ${joint} reached its limit at ${basis.bound} sample${basis.bound === 1 ? '' : 's'}${held}`,
        fix: basis.missed !== null && basis.missed > 1 ? 'see the reach-range finding: the hand left its path' : 'none needed: the limit moved the hand under a pixel' };
    }
    return null;
  },
});
