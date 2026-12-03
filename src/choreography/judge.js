/**
 * One critic judged over its read input: its measures, its findings in words, or why it did not run — the one listing
 * rule every choreography critic's findings pass, the drawn critics' inside checkChoreography (steps.js) and the script
 * critics' alone too (script.js · saidAgain, oneName), so a list of findings reads the same wherever it comes from.
 */
import { readFinding } from './finding.js';
import { CHOREOGRAPHY } from './numbers.js';

/** The levels a finding may have, the most severe first: the order findings are listed in when there are too many. */
const SEVERITY = Object.freeze(['warn', 'note']);
const plural = (n, word) => `${n} more ${word}${n === 1 ? '' : 's'}`;

/** A critic's stop note: it reached its work bound (work.js) and says what it judged and what it did not. */
function stopNote(critic, basis) {
  return readFinding({ level: 'note', message: `${critic.name} stopped after ${basis.used} comparisons (the most a critic makes in a check, CHOREOGRAPHY.mostPairs: ${basis.most}): ${basis.judged}; ${basis.unjudged} not judged — not passed`,
    fix: basis.fix }, critic.name, null);
}

/**
 * One critic over the check: its measures, its findings in words, or why it did not run. At most
 * CHOREOGRAPHY.mostFindings findings are listed, the most severe first — every warning before any note — and past them one
 * closing finding says exactly how many more of each level there were (a critic that keeps a list of its own hands its
 * count over as a closing entry, basis.unlisted with its level); the measures of the unlisted are dropped with them. A
 * critic that reached its work bound adds its stop note, always listed: what it did not judge is never hidden.
 */
export function judgeCritic(critic, input) {
  const measures = critic.measure(input);
  if (!measures) return { measures: null, findings: [], notRun: `not run: ${critic.idleFor(input)}` };
  const most = CHOREOGRAPHY.mostFindings.value, byLevel = Object.fromEntries(SEVERITY.map((l) => [l, { listed: [], more: 0 }])), kept = [], stops = [];
  for (const { who, value, basis } of measures) {
    if (who === null && basis.unlisted) { byLevel[basis.level ?? 'warn'].more += basis.unlisted; kept.push({ who, value, basis }); continue; }
    if (who === null && basis.stopped) { stops.push(stopNote(critic, basis)); kept.push({ who, value, basis }); continue; }
    const f = readFinding(critic.finding(value, who, basis), critic.name, who);
    if (f && byLevel[f.level].listed.length >= most) { byLevel[f.level].more += 1; continue; }   // never more than `most` of a level held
    if (f) byLevel[f.level].listed.push({ f, entry: { who, value, basis } });
    else kept.push({ who, value, basis });
  }
  // the most severe first, up to `most` in all; the rest of each level counted
  const findings = [];
  for (const level of SEVERITY) {
    const { listed } = byLevel[level], room = most - findings.length, shown = listed.slice(0, Math.max(0, room));
    for (const { f, entry } of shown) { findings.push(f); kept.push(entry); }
    byLevel[level].more += listed.length - shown.length;
  }
  const more = SEVERITY.filter((l) => byLevel[l].more);
  if (more.length) {
    const said = more.map((l, i) => plural(byLevel[l].more, i === 0 ? `${critic.name} ${l === 'warn' ? 'warning' : 'note'}` : l === 'warn' ? 'warning' : 'note')).join(' and ');
    findings.push(readFinding({ level: more[0], message: `${said} not listed (the first ${most} are)`, fix: 'fix the listed ones and check again; the fixes of the rest are not worked out' }, critic.name, null));
  }
  findings.push(...stops);
  return { measures: kept, findings, notRun: null };
}

