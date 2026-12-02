/**
 * What a check is handed, read once: {drawn, plan?, framings?, glossary?} → a frozen record every critic measures.
 *
 * WHY read once and remembered: ten critics measure the same record, and a drawn record can hold a film's frames. A
 * record this file read is remembered (a WeakSet of the frozen results), so a critic called on it reads nothing twice;
 * anything else — a caller's own input handed to one critic (`quietStage.measure({drawn})`) — is read first.
 */
import { readDrawn } from './drawn.js';
import { readPlan, readFramings, readGlossary } from './plan.js';
import { refuse, shown, isRecord, onlyKeys, stored, guarded } from './read.js';

export const CHECK_KEYS = Object.freeze(['drawn', 'plan', 'framings', 'glossary']);
const READ = new WeakSet();

/** A record put together from parts each already read (the chart's stages, steps.js): remembered as read. */
export function asRead(parts) {
  const input = Object.freeze({ ...parts });
  READ.add(input);
  return input;
}

/** The check's input, read (see the module's header). */
export function readCheck(input) {
  if (READ.has(input)) return input;
  return guarded('a check\'s input', () => readInput(input));
}

function readInput(input) {
  if (!isRecord(input)) refuse(`a check takes {${CHECK_KEYS.join(', ')}}: the drawn record, and the plan, framings and glossary when there are any — not ${shown(input)}`);
  onlyKeys(input, CHECK_KEYS, 'a check');
  const drawn = stored(input, 'drawn', 'a check\'s drawn');
  if (drawn === undefined) refuse('a check needs drawn: the drawn record, a list of frames [{t, view, marks}, …]');
  return asRead({ drawn: readDrawn(drawn), plan: guarded('the plan', () => readPlan(stored(input, 'plan', 'a check\'s plan'))), framings: guarded('the framings', () => readFramings(stored(input, 'framings', 'a check\'s framings'))), glossary: guarded('the glossary', () => readGlossary(stored(input, 'glossary', 'a check\'s glossary'))) });
}
