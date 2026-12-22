/**
 * The check on a scene's camera, before anything is drawn: is each subject there and seen while a shot holds, does each flight
 * go at a pace an eye follows, does the eye stay above the floor. Each finding says what, when, and the fix.
 */
import { checkCameraMove } from '../shot/moveCheck.js';
import { cameraAt, pathOf, restsAt } from './shoot.js';
import { LEAST_HOLD, NEARLY, eyeHeight, isUnderFloor, landsShort, secs } from './mend.js';
import { faultsAt } from './seen.js';
import { bodyOf, isThere, sceneAt, thereFor } from './things.js';

const STEP = 0.5, MOST_LOOKS = 40, ENDS = 1e-3, INSTANT = 0.01;
const SAYS = { behind: 'is behind the camera', inside: 'has the camera inside it', crosses: 'crosses the camera', 'off-frame': 'is out of the frame', 'cut-off': 'is cut off by the edge of the frame', soft: 'is out of focus', 'too-small': 'is too small to read' };
const FIXES = { behind: 'aim the shot at it', inside: 'use a wider size', crosses: 'use a wider size', 'off-frame': 'use a wider size, or aim the shot at where it goes', 'cut-off': 'use a wider size', soft: 'name it as the focus', focused: 'give the shot a smaller blur', blocked: 'choose another from, lift the view with high, or leave from out and a clear one is chosen', 'too-small': 'use size: medium or close' };
/** The faults that a thing may have come to by moving. */
const MOVED = new Set(['off-frame', 'cut-off', 'focused']);
/** What helps a fault. What is soft though the camera is focused on it has moved, or is deeper than the lens is sharp. To follow
 *  is said only to a shot that could: it follows one thing, and not one it follows already. */
function fixOf({ kind, on }, asked) {
  const what = kind === 'soft' && (asked.focus ? asked.focus === on : asked.on.length === 1) ? 'focused' : kind;
  return `${FIXES[what]}${MOVED.has(what) && asked.on.length === 1 && !asked.follow ? ', or follow: true if it moves' : ''}`;
}
const saysOf = (x) => (x.kind === 'blocked' ? `is ${Math.round(x.share * 100)}% hidden by "${x.by}"` : SAYS[x.kind]);

/** When a held shot is looked at: once its subject has come to rest, every half second, and just before it ends. */
function momentsOf(s, rests) {
  const end = Math.max(s.at, s.until - ENDS), start = Math.min(end, Math.max(s.landed, rests)), n = Math.min(MOST_LOOKS, Math.ceil((end - start) / STEP));
  return n < 1 ? [end] : Array.from({ length: n + 1 }, (_, i) => start + ((end - start) * i) / n);
}

/** What is wrong when a thing is on screen in a shot for less than a look takes, or half of a shorter hold: {says, fix}, or null. One that is hidden as the shot begins is there for an instant, and nobody sees it. */
function missing(track, { landed, until }) {
  const hold = until - landed, there = hold < ENDS ? 0 : thereFor(track, landed, until), least = Math.min(LEAST_HOLD, hold / 2);
  if (hold < ENDS ? isThere(track, landed) : there >= least - NEARLY) return null;
  return there < INSTANT ? { says: 'is not on screen while the shot is on it', fix: 'show it before the shot ends, or aim the shot at what is there' } : { says: `is on screen for only ${secs(there)} while the shot is on it`, fix: `have it there for at least ${secs(least)} of the shot, or aim the shot at what is` };
}

/** Every finding on the camera's segments: [{critic, level, shot, on, at, message, fix}]. */
export function checkShooting(plan, segments) {
  const out = [];
  segments.forEach((s, i) => {
    const on = s.on.join(' and '), who = `shot ${i + 1} (${on})`, asked = plan.shots[i], hold = s.until - s.landed;
    const say = (critic, level, at, message, fix) => out.push({ critic, level, shot: i, on, at: +at.toFixed(3), message, fix });
    // only an author's own seconds are left short: any other flight was put right (mend.js)
    if (landsShort(s, i === segments.length - 1)) say('passes-through', 'note', s.landed, `${who}: the next view begins ${secs(Math.max(0, hold))} after it lands, so nobody rests on it`, 'nothing, if it is one long move; otherwise start the next view later');
    if (asked.asked && asked.do === 'fly' && s.do === 'cut') say('became-a-cut', 'note', s.at, `${who}: a cut, not the flight asked for: ${s.reason}`, "say do: 'cut', or move the views closer together");
    if (s.move) for (const x of checkCameraMove(pathOf(segments, plan, s), { scene: sceneAt(plan, plan.moves, s.landed, s.on), frame: plan.frame, on: s.on, rate: 12, who }).findings) say(x.critic, x.level, s.at, x.message, x.fix);
    // the view itself, not a moment of it: a shot that never holds still shows where it was going
    if (isUnderFloor(s.camera)) say('under-the-floor', 'error', s.landed, `${who}: the camera would stand ${eyeHeight(s.camera).toFixed(2)} high, and the floor is at 0`, 'lift what it is on: it lies under the floor');
    const rests = restsAt(plan.moves, s.on, s.landed, s.until), seen = new Set();
    if (!s.follow && rests > s.landed + STEP && s.landed < s.until) {
      const early = faultsAt(plan, asked, cameraAt(segments, plan, s.landed), s.landed).find((x) => x.kind === 'off-frame' || x.kind === 'behind');
      if (early) say('comes-in', 'note', s.landed, `${who}: "${early.on}" starts out of the picture and comes to rest in it at ${secs(rests)}`, 'nothing, if that is the entrance you want; follow: true keeps it in sight');
    }
    for (const name of s.on) {
      const gone = missing(plan.moves[bodyOf(name)], s);
      if (gone) say('not-there', 'warn', s.landed, `${who}: "${name}" ${gone.says}`, gone.fix);
    }
    for (const t of momentsOf(s, rests)) {
      for (const x of faultsAt(plan, asked, cameraAt(segments, plan, t), t)) {
        if (seen.has(x.kind)) continue;
        seen.add(x.kind);
        say(x.kind, 'warn', t, `${who}: at ${secs(t)} ${x.on ? `"${x.on}"` : 'its subject'} ${saysOf(x)}`, fixOf(x, asked));
      }
    }
  });
  return out;
}
