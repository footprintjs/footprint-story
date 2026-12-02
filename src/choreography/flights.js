/**
 * Flights: when each mover travels. A mover is a `hero` or `piece` mark, or a mark the plan names in `movers`; it
 * moves at a sample whose box moved faster than CHOREOGRAPHY.moving — 0.2 px a frame at 30 frames a second — since the
 * sample before (marks.js · stepMost, boxMoved), whatever rate the record was sampled at. Pieces the plan groups
 * (`groups: '(a b)'`) are one mover.
 *
 *   flightsOf(read)   → [{movers: [id, …], open, last, settled, iOpen, iLast}, …] in time order
 *     open     the time of the sample before its first moving sample (where it leaves from)
 *     last     the time of its last moving sample (where it arrives)
 *     settled  last + CHOREOGRAPHY.settle: nothing else may change before
 *
 * Two runs of moving samples are one flight when the next leaves before the first has settled: a mover that pauses
 * for less than the settle gap has not come to rest. A mark drawn in one sample and not the one before is entering,
 * never moving. WHY 0.2 px: under it a mark only drifts (case 7); a mover's eased start and end are still part of its
 * flight once they pass it.
 */
import { CHOREOGRAPHY } from './numbers.js';
import { indexOf, boxMoved, stepMost, allIds } from './marks.js';

export const MOVER_ROLES = Object.freeze(['hero', 'piece']);

/** Each mover's unit: its group's names (as the plan wrote them), or its own name alone. */
function unitsOf(frames, plan) {
  const ids = new Set([...allIds(frames, MOVER_ROLES), ...(plan.movers ?? []).map((m) => m.id)]);
  const units = [], placed = new Set();
  for (const group of plan.groups ?? []) {
    const members = group.filter((id) => ids.has(id));
    if (members.length) units.push(Object.freeze([...group]));
    for (const id of group) placed.add(id);
  }
  for (const id of ids) if (!placed.has(id)) units.push(Object.freeze([id]));
  return units;
}

export function flightsOf({ drawn: frames, plan }) {
  const settle = CHOREOGRAPHY.settle.value, flights = [];
  for (const unit of unitsOf(frames, plan)) {
    const moving = [];
    for (let k = 1; k < frames.length; k += 1) {
      const a = indexOf(frames[k - 1]).byId, b = indexOf(frames[k]).byId, most = stepMost(frames[k].t - frames[k - 1].t);
      if (unit.some((id) => a.has(id) && b.has(id) && boxMoved(a.get(id), frames[k - 1].view, b.get(id), frames[k].view, most))) moving.push(k);
    }
    let run = null;
    for (const k of moving) {
      if (run && frames[k - 1].t < frames[run.iLast].t + settle) { run.iLast = k; continue; }
      if (run) flights.push(run);
      run = { movers: unit, iOpen: k - 1, iLast: k };
    }
    if (run) flights.push(run);
  }
  return flights
    .map((f) => Object.freeze({ movers: f.movers, iOpen: f.iOpen, iLast: f.iLast, open: frames[f.iOpen].t, last: frames[f.iLast].t, settled: frames[f.iLast].t + settle }))
    .sort((a, b) => a.open - b.open || a.movers[0].localeCompare(b.movers[0]));
}
