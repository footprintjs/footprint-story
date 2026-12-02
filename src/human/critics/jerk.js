/**
 * The `jerk` critic: speed peaks a move has beyond the pushes it was planned as. A reach is one push, so its speed is
 * one bell (minimum jerk); a letter is one push a stroke. More peaks than that is a move that stops and starts — it
 * reads as twitchy, a machine correcting itself.
 * A wrapped move (src/human/models/wrap.js) is scored in two parts, so no wrapper can excuse the model's own bell and a
 * wrapper that makes more peaks than its table is found: the model's own (`track.base`: its plan sampled alone) peaks
 * beyond its pushes, plus the wrapped track's peaks beyond the model's own and the bells the wrappers declare
 * (`track.pushes − track.base.pushes`).
 */
import { speedsOf, speedPeaks } from './track.js';

/** A rise and fall smaller than this share of the top speed is a wobble, not a peak. */
export const JERK_PEAK_SHARE = 0.1;

export const jerk = Object.freeze({
  name: 'jerk',
  limit: 0,
  measure(track) {
    const speeds = speedsOf(track.samples).map((s) => s.speed);
    if (speeds.length < 3) return null;
    const all = speedPeaks(speeds, JERK_PEAK_SHARE);
    const own = track.base ? speedPeaks(speedsOf(track.base.samples).map((s) => s.speed), JERK_PEAK_SHARE) : 0;
    const value = !track.base ? Math.max(0, all - track.pushes) : Math.max(0, own - track.base.pushes) + Math.max(0, all - own - (track.pushes - track.base.pushes));
    // a body's hand (read on its point: checkMove) moves by one push already; its extra peaks come from a hand held at
    // its reach or a joint at its limit, so its fix is a place in reach — said by the basis, a thing's move unchanged
    if (typeof track.plan?.body !== 'string') return value;
    const wraps = [];
    for (let p = track.plan.driver; p && typeof p.wrapper === 'string'; p = p.inner) wraps.unshift(p.wrapper);
    return { value, basis: { body: track.plan.body, aim: typeof track.plan.aim === 'string' ? track.plan.aim : 'to', wrappers: wraps.join(', ') || null } };
  },
  finding(extra, who, basis) {
    if (!(extra > 0)) return null;
    return { level: 'warn', message: `${who}: its move has ${extra} speed peak${extra === 1 ? '' : 's'} more than the pushes it was planned as — it stops and starts, and reads as twitchy`,
      fix: basis?.body ? (basis.wrappers ? `a smaller wrapper (by) or none: the ${basis.wrappers} make${basis.wrappers.includes(',') ? '' : 's'} pushes of ${basis.wrappers.includes(',') ? 'their' : 'its'} own` : `${basis.aim}: a place the hand reaches in one push, kept on its path (the reach-range or joint-limit finding names one that works)`) : "use do: 'reach' for one smooth push (model: 'min-jerk'), or do: 'write' for strokes that overlap" };
  },
});
