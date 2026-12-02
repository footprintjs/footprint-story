/**
 * The `joint-limit` critic (docs/design/2026-11-bodies.md §6): the most a body move's solve had to hold a joint at its
 * limit, measured as how far that moved the end (the samples' `clamp`, px: footprint-story/body · clampPose's `moved`).
 * A limb solved past what a joint can bend reads as broken; held at the limit, the hand misses where it was meant to go.
 * Past JOINT_LIMIT_MOST it warns; under it, when a limit still bound at some sample (`bound`), a note says so — the end
 * held, so nothing need change. The part is named (`clampPart`, a place in the plan's rig) and the fix is in the entry's
 * keys: a place the hand can get to (where it ended), or the other hand.
 */
import { round } from '../models/options.js';

/** The most a clamp may move the end (px, ours): under a pixel cannot be seen. */
export const JOINT_LIMIT_MOST = 1;

export const jointLimit = Object.freeze({
  name: 'joint-limit',
  limit: JOINT_LIMIT_MOST,
  measure(track) {
    const s = track.samples, p = track.plan;
    if (!s.every((x) => Number.isFinite(x.clamp))) return null;
    let most = 0, when = 0, part = -1, bound = 0;
    for (const x of s) {
      if (x.bound) bound += 1;
      if (x.clamp > most) { most = x.clamp; when = x.t; part = x.clampPart; }
    }
    // no clamp moved the end: name the first joint a limit held, if any did
    const first = part < 0 ? s.find((x) => x.bound && x.clampPart >= 0) : undefined;
    if (first) { part = first.clampPart; when = first.t; }
    const names = Array.isArray(p.rig?.parts) ? p.rig.parts.map((q) => q.name) : [];
    const handAt = Array.isArray(p.chainParts) ? s[s.length - 1].points?.[p.chainParts[p.chainParts.length - 1]] : undefined;
    return { value: most, basis: { most, at: when, part: names[part] ?? null, bound, aim: typeof p.aim === 'string' ? p.aim : 'to', end: handAt ? `[${Math.round(handAt[0])}, ${Math.round(handAt[1])}]` : null, hand: p.hand === 'far' ? 'far' : 'near' } };
  },
  finding(most, who, basis) {
    const joint = basis.part ? `the ${basis.part} joint` : 'a joint', other = basis.hand === 'near' ? 'far' : 'near';
    if (most > JOINT_LIMIT_MOST) {
      return { level: 'warn', message: `${who}: at ${round(basis.at)} s ${joint} is held at its limit, which moves the hand ${round(most, 1)} px off its solve — the limb would bend past what it can`,
        fix: `${basis.end ? `${basis.aim}: ${basis.end} (where the hand can get), or ` : ''}hand: '${other}'` };
    }
    if (basis.bound > 0) {
      return { level: 'note', message: `${who}: ${joint} reached its limit at ${basis.bound} sample${basis.bound === 1 ? '' : 's'}, and the hand held within ${JOINT_LIMIT_MOST} px of its solve`,
        fix: `none needed; to free ${joint}, ${basis.aim} nearer the shoulder, or hand: '${other}'` };
    }
    return null;
  },
});
