/**
 * What a camera sees of a shot's subjects at a moment: the shot door's own check, read with what matters in a 3D scene.
 *
 * WHY not its faults as they come: a desk in front of a robot hides its feet, and that is a composition, not a fault; what
 * must be clear is the face, and most of the rest. And a box has a side to show, so a card's edge-on and back say nothing here.
 */
import { checkShot } from '../shot/check.js';
import { faceName, sceneAt } from './things.js';

/** How much of a subject, and of a face, one thing may hide. Starting choices, ours. */
export const HIDES = Object.freeze({ subject: 0.5, face: 0.25 });
const SKIPPED = new Set(['edge-on', 'back', 'blocked']);

/** Everything a shot names, its focus too. */
export const namedBy = (s) => [...s.on, ...(s.focus && s.focus !== 'all' ? [s.focus] : [])];

/** The faults at t: [{kind, on, by?, share?}], the worst blocker of each subject named. */
export function faultsAt(plan, shot, camera, t) {
  const look = (on, named) => checkShot(sceneAt(plan, plan.moves, t, named), camera, plan.frame, { on });
  const seen = look(shot.on, namedBy(shot)), out = seen.faults.filter((x) => !SKIPPED.has(x.kind)).map((x) => ({ kind: x.kind, on: x.on }));
  const hidden = (report, name, most) => { const b = report.blockers.find((x) => x.of === name && x.share >= most); if (b) out.push({ kind: 'blocked', on: name, by: b.name, share: b.share }); return Boolean(b); };
  for (const name of shot.on) {
    if (hidden(seen, name, name.endsWith('.face') ? HIDES.face : HIDES.subject)) continue;
    if (plan.cast.some((c) => c.name === name)) hidden(look([faceName(name)], [faceName(name)]), faceName(name), HIDES.face);
  }
  return out;
}
