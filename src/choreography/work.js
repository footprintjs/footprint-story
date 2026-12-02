/**
 * A critic's work bound: every box or segment comparison a pairwise critic makes is counted against
 * CHOREOGRAPHY.mostPairs, once per check. The critic asks `spent()` between frames (or routes) and, past the bound, stops
 * and says so in a note — how many comparisons it made, what it judged and what it did not — never a silent stop, never a
 * pass for what it did not reach.
 *
 *   const work = workBound(count?)   count: a test's counter, called with every comparison too
 *   work.tick()                      one comparison
 *   work.spent()                     whether the bound is reached (the critic stops before its next frame or route)
 *   work.used                        how many comparisons were made
 *   work.stopped(basis)              the critic's closing entry: {who: null, value: used, basis: {stopped: true, used, …basis}}
 *
 * WHY a bound on work and not only on findings: a record within every size bound — 4,096 marks a frame, 1,024 routes of 256
 * points — can still lay every mark over every other, and then the pairs alone are hours of comparisons. A check is part
 * of a build; it ends, and says how far it got.
 */
import { CHOREOGRAPHY } from './numbers.js';

export function workBound(count = undefined) {
  const most = CHOREOGRAPHY.mostPairs.value;
  const work = {
    used: 0,
    tick() { work.used += 1; if (count) count(); },
    spent: () => work.used >= most,
    stopped: (basis) => ({ who: null, value: work.used, basis: { stopped: true, used: work.used, most, ...basis } }),
  };
  return work;
}
