/**
 * The reading law, once (design decision 3; 0.44.0 review, S7): how long a text needs on screen, and how long a still
 * screen may last while one is being read — the one rule keyword-hold, rests and the planners all ask.
 *
 *   readingNeed(text)       StoryReel's reading law: 0.3 s a word (counted between spaces), at least 1 s
 *   TEXT_ENTRANCE           seconds from a text's entrance to whole: the text spring (SPRING_ROLES.text) within one 8-bit
 *                           level of its end — what "whole" means to keyword-hold
 *   readingHoldMost(text)   the most a still stretch may last while `text` is read: its reading need from whole, plus its
 *                           entrance (a still stretch can open as the entrance's last steps fade from sight, up to an
 *                           entrance before whole), and never less than the planned-rest setting
 *
 * WHY the limit is computed here and never handed in: a planned rest that is a reading hold names what is read
 * (`plannedRests: [{at, why, reads}]`) and the critic works out its limit from the law, so no caller can excuse a long
 * still screen with a number of its own (a free `most` let `{most: 10}` pass a 9.9 s still).
 */
import { CHOREOGRAPHY, SPRING_ROLES } from './numbers.js';
import { settleTime } from '../motion/spring.js';

export function readingNeed(text) {
  let words = 0, inWord = false;
  for (const ch of text) { const space = ch.trim() === ''; if (!space && !inWord) words += 1; inWord = !space; }
  return Math.max(CHOREOGRAPHY.readingLeast.value, Math.max(1, words) * CHOREOGRAPHY.readingPerWord.value);
}

export const TEXT_ENTRANCE = settleTime(SPRING_ROLES.text, { within: CHOREOGRAPHY.seen.value });

export const readingHoldMost = (text) => Math.max(CHOREOGRAPHY.plannedRest.value, readingNeed(text) + TEXT_ENTRANCE);
