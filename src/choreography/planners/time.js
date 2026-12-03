/**
 * The times every planner and the sampler share, read from one spring law (footprint-story/motion · spring.js):
 *
 *   TEXT            the text spring, SPRING_ROLES.text — every alpha a planner changes eases on it (no overshoot)
 *   WHOLE           seconds from an entrance to whole: the text spring within one 8-bit level of its end (1/255)
 *   EXIT            seconds an exit takes: half an entrance (StoryReel's rule: an exit takes half its entrance's time)
 *   settleOf(role)  seconds a role's spring takes to settle (motion · settleTime, within half a percent)
 *   alphaAt(t, {enters, leaves})   a showing's alpha at t: in on the text spring from `enters` (null: shown from the start),
 *                                  out at twice its pace from `leaves` (null: stays)
 *   readingNeed(text)  StoryReel's reading law: 0.3 s a word (counted between spaces), at least 1 s
 *
 * WHY "whole" within 1/255 and not settleTime's half a percent: round 1's keyword-hold counts a word whole from when its
 * alpha is within one 8-bit level of its fullest, so the planner must mean the same instant, or every reading hold it
 * plans would read short.
 */
import { CHOREOGRAPHY, SPRING_ROLES } from '../numbers.js';
import { spring, settleTime } from '../../motion/spring.js';
import { TEXT_ENTRANCE } from '../reading.js';
import { refuse } from '../read.js';

export const TEXT = SPRING_ROLES.text;
export const WHOLE = TEXT_ENTRANCE;   // reading.js: what "whole" means to keyword-hold, one law
export const EXIT = WHOLE / 2;
/** A role's spring's settle, refused when it does not settle within CHOREOGRAPHY.springSettleMost (it would never land). */
export function roleSettle(feel, role) {
  const t = settleTime(feel), most = CHOREOGRAPHY.springSettleMost.value;
  if (!(t <= most)) refuse(`the ${role} spring {zeta: ${feel.zeta}, hz: ${feel.hz}} takes ${t.toFixed(2)} s to settle — a role spring settles within ${most} s (CHOREOGRAPHY.springSettleMost)`);
  return t;
}
const SETTLES = new Map(Object.entries(SPRING_ROLES).map(([role, feel]) => [role, roleSettle(feel, role)]));
export const settleOf = (role) => SETTLES.get(role);

export function alphaAt(t, { enters, leaves }) {
  const inn = enters === null ? 1 : t < enters ? 0 : t >= enters + WHOLE ? 1 : Math.min(1, spring(t - enters, TEXT));
  if (leaves === null || t < leaves) return inn;
  return t >= leaves + EXIT ? 0 : Math.max(0, inn * (1 - spring(2 * (t - leaves), TEXT)));
}

export { readingNeed } from '../reading.js';

/**
 * A landing's run past its stand: a damped swing on a role's spring, e^(−ζωτ)·sin(ω_d τ) scaled to peak at 1, tapered by
 * (1 − τ/settle)² so it is exactly 0 at the role's settle — the piece is exactly at its stand at `still` (0.44.0 review:
 * it was up to 0.13 px off). One law: the sampler draws it, seen.js reads what a record sees of it.
 */
export function swing(tau, role) {
  const { zeta, hz } = SPRING_ROLES[role], w = 2 * Math.PI * hz, settle = settleOf(role);
  if (!(zeta < 1) || tau <= 0 || tau >= settle) return 0;
  const wd = w * Math.sqrt(1 - zeta * zeta), peak = Math.atan(wd / (zeta * w)) / wd, f = (x) => Math.exp(-zeta * w * x) * Math.sin(wd * x), taper = (1 - tau / settle) ** 2;
  return (f(tau) / f(peak)) * taper;
}
