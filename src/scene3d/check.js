/**
 * The check on a scene's camera, before anything is drawn: is each subject there and seen while a shot holds, does each flight
 * go at a pace an eye follows, does the eye stay above the floor. Each finding says what, when, and the fix.
 */
import { checkCameraMove } from '../shot/moveCheck.js';
import { cameraAt, pathOf, restsAt } from './shoot.js';
import { LEAST_HOLD, eyeHeight, isUnderFloor, landsShort, secs } from './mend.js';
import { faultsAt } from './seen.js';
import { bodyOf, isThere, sceneAt, thereFor } from './things.js';

const STEP = 0.5, MOST_LOOKS = 40, ENDS = 1e-3;
const SAYS = { behind: 'is behind the camera', inside: 'has the camera inside it', crosses: 'crosses the camera', 'off-frame': 'is out of the frame', 'cut-off': 'is cut off by the edge of the frame', soft: 'is out of focus', 'too-small': 'is too small to read' };
const FIXES = { behind: 'aim the shot at it', inside: 'use a wider size', crosses: 'use a wider size', 'off-frame': 'give the shot follow: true, or aim at where it goes', 'cut-off': 'use a wider size, or follow: true if it moves', soft: 'name it as the focus', blocked: 'choose another from, lift the view with high, or leave from out and a clear one is chosen', 'too-small': 'use size: medium or close' };
/** What helps a fault. What is soft though the camera is focused on it has moved, or is deeper than the lens is sharp. */
const fixOf = (x, asked) => (x.kind === 'soft' && (asked.focus ? asked.focus === x.on : asked.on.length === 1) ? 'give the shot a smaller blur, or follow: true if it moves' : FIXES[x.kind]);
const saysOf = (x) => (x.kind === 'blocked' ? `is ${Math.round(x.share * 100)}% hidden by "${x.by}"` : SAYS[x.kind]);

/** When a held shot is looked at: once its subject has come to rest, every half second, and just before it ends. */
function momentsOf(s, rests) {
  const end = Math.max(s.at, s.until - ENDS), start = Math.min(end, Math.max(s.landed, rests)), n = Math.min(MOST_LOOKS, Math.ceil((end - start) / STEP));
  return n < 1 ? [end] : Array.from({ length: n + 1 }, (_, i) => start + ((end - start) * i) / n);
}

/** Whether a thing is on screen in a shot for as long as a look takes, or half of a shorter hold: one that is hidden as it begins is not. */
function isSeen(track, { landed, until }) {
  return until - landed < ENDS ? isThere(track, landed) : thereFor(track, landed, until) >= Math.min(LEAST_HOLD, (until - landed) / 2);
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
    for (const name of s.on) if (!isSeen(plan.moves[bodyOf(name)], s)) say('not-there', 'warn', s.landed, `${who}: "${name}" is not on screen while the shot is on it`, 'show it before the shot ends, or aim the shot at what is there');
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
