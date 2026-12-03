/**
 * A planner's finding, the house shape plus who found it: {planner, critic, who, level, message, fix}. `critic` names the
 * round-1 critic a finding of the plan's own check came from (null for a planner's own); `who` the entry it is about.
 *
 *   finding(planner, who, level, message, fix, critic?)   one finding, frozen
 *   listFindings(findings, accept)                        the plan's list: an accepted one kept as a note with its reason;
 *                                                         at most CHOREOGRAPHY.mostFindings a planner, warnings first, the
 *                                                         rest counted in one closing finding (round 1's listing rule)
 */
import { CHOREOGRAPHY } from '../numbers.js';

export const finding = (planner, who, level, message, fix, critic = null) => Object.freeze({ planner, critic, who, level, message, fix });

export function listFindings(findings, accept = []) {
  const kept = findings.map((f) => {
    const a = accept.find((x) => (x.critic === f.planner || x.critic === f.critic) && (x.who === null || x.who === f.who));
    return a && f.level === 'warn' ? finding(f.planner, f.who, 'note', `${f.message} (accepted: ${a.because})`, f.fix, f.critic) : f;
  });
  const most = CHOREOGRAPHY.mostFindings.value, out = [], byPlanner = new Map();
  for (const f of kept) (byPlanner.get(f.planner) ?? byPlanner.set(f.planner, []).get(f.planner)).push(f);
  for (const [planner, list] of byPlanner) {
    const sorted = [...list.filter((f) => f.level === 'warn'), ...list.filter((f) => f.level !== 'warn')];
    out.push(...sorted.slice(0, most));
    const more = sorted.slice(most), warns = more.filter((f) => f.level === 'warn').length, notes = more.length - warns;
    if (more.length) out.push(finding(planner, null, warns ? 'warn' : 'note', `${[warns ? `${warns} more ${planner} warning${warns === 1 ? '' : 's'}` : '', notes ? `${notes} more note${notes === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ')} not listed (the first ${most} are)`, 'fix the listed ones and plan again'));
  }
  return out;
}
