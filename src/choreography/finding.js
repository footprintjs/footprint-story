/**
 * A critic's finding, checked: null, or {level, message, fix} in words → {critic, who, level, message, fix}.
 * WHY checked: the findings are the check's whole answer, and a critic a caller wrote into the list (a later round's
 * own) must not hand back something a tool cannot word. Decision 7: drawn checks warn; `note` is kept for a critic that
 * only remarks.
 */
import { refuse, shown, isRecord, stored } from './read.js';

export const FINDING_LEVELS = Object.freeze(['warn', 'note']);

export function readFinding(f, critic, who) {
  if (f === null || f === undefined) return null;
  const what = `the critic "${critic}"'s finding`;
  if (!isRecord(f)) refuse(`${what} is null or {level, message, fix} — not ${shown(f)}`);
  const level = stored(f, 'level', `${what}'s level`), message = stored(f, 'message', `${what}'s message`), fix = stored(f, 'fix', `${what}'s fix`);
  if (!FINDING_LEVELS.includes(level)) refuse(`${what}'s level is ${FINDING_LEVELS.join(' or ')} — not ${shown(level)}`);
  for (const [k, v] of [['message', message], ['fix', fix]]) if (typeof v !== 'string' || !v.trim() || v.length > 400) refuse(`${what}'s ${k} is words, 1 to 400 letters — not ${shown(v)}`);
  return Object.freeze({ critic, who, level, message, fix });
}
