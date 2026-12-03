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

export const TEXT = SPRING_ROLES.text;
export const WHOLE = settleTime(TEXT, { within: CHOREOGRAPHY.seen.value });
export const EXIT = WHOLE / 2;
const SETTLES = new Map(Object.entries(SPRING_ROLES).map(([role, feel]) => [role, settleTime(feel)]));
export const settleOf = (role) => SETTLES.get(role);

export function alphaAt(t, { enters, leaves }) {
  const inn = enters === null ? 1 : t < enters ? 0 : t >= enters + WHOLE ? 1 : Math.min(1, spring(t - enters, TEXT));
  if (leaves === null || t < leaves) return inn;
  return t >= leaves + EXIT ? 0 : Math.max(0, inn * (1 - spring(2 * (t - leaves), TEXT)));
}

export function readingNeed(text) {
  const words = text.trim().split(/\s+/).length;
  return Math.max(CHOREOGRAPHY.readingLeast.value, words * CHOREOGRAPHY.readingPerWord.value);
}
