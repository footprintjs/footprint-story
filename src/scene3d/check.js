/**
 * The check on a scene's camera, before anything is drawn: is each subject seen while a shot holds, does each flight land in
 * time and at a pace an eye follows, does the eye stay above the floor. Each finding says what, when, and the fix.
 */
import { checkCameraMove } from '../shot/moveCheck.js';
import { cameraAt, eyeHeight, pathOf, restsAt, SHOOTING } from './shoot.js';
import { faultsAt, namedBy } from './seen.js';
import { sceneAt } from './things.js';

/** The least time a view is held before the camera leaves it, in seconds: a view nobody can look at is a blur. Ours. */
export const LEAST_HOLD = 0.5;
/** A flight squeezed to under this share of its comfortable time is a rush: a cut reads cleaner. Ours. */
export const RUSH = 0.75;

const STEP = 0.5, MOST_LOOKS = 40, ENDS = 1e-3, NEARLY = 1e-6;
const SAYS = { behind: 'is behind the camera', inside: 'has the camera inside it', crosses: 'crosses the camera', 'off-frame': 'is out of the frame', 'cut-off': 'is cut off by the edge of the frame', soft: 'is out of focus', 'too-small': 'is too small to read' };
const FIXES = { behind: 'aim the shot at it', inside: 'use a wider size', crosses: 'use a wider size', 'off-frame': 'give the shot follow: true, or aim at where it goes', 'cut-off': 'use a wider size, or follow: true if it moves', blocked: 'choose another from, lift the view with high, or leave from out and a clear one is chosen', 'too-small': 'use size: medium or close', soft: 'name it as the focus' };
const secs = (t) => `${Number(t.toFixed(2))} s`;
const saysOf = (x) => (x.kind === 'blocked' ? `is ${Math.round(x.share * 100)}% hidden by "${x.by}"` : SAYS[x.kind]);

/** When a held shot is looked at: once its subject has come to rest, every half second, and just before it ends. */
function momentsOf(s, rests) {
  const end = Math.max(s.at, s.until - ENDS), start = Math.min(end, Math.max(s.landed, rests)), n = Math.min(MOST_LOOKS, Math.ceil((end - start) / STEP));
  return n < 1 ? [end] : Array.from({ length: n + 1 }, (_, i) => start + ((end - start) * i) / n);
}

/** Every finding on the camera's segments: [{critic, level, shot, on, at, message, fix, room?, comfort?}]. */
export function checkShooting(plan, segments) {
  const out = [];
  segments.forEach((s, i) => {
    const on = s.on.join(' and '), who = `shot ${i + 1} (${on})`, asked = plan.shots[i], room = +(s.until - s.at - LEAST_HOLD).toFixed(4), last = i === segments.length - 1;
    const say = (critic, level, at, message, fix, more = {}) => out.push({ critic, level, shot: i, on, at: +at.toFixed(3), message, fix, ...more });
    // the seconds an author gave are theirs when they fit: views passed through without a rest are one long move
    const hold = s.until - s.landed, short = Boolean(s.move) && !last && hold < LEAST_HOLD - NEARLY, theirs = asked.seconds !== undefined && hold >= -NEARLY;
    if (short && theirs) say('passes-through', 'note', s.landed, `${who}: the next view begins ${secs(Math.max(0, hold))} after it lands, so nobody rests on it`, 'nothing, if it is one long move; otherwise start the next view later');
    if ((short && !theirs) || (s.move && last && hold < -NEARLY)) say('lands-late', 'error', s.at, `${who}: its flight takes ${secs(s.move.seconds)}, and ${last ? 'the scene ends' : 'the next view begins'} ${secs(s.until - s.at)} after it starts`, 'start it earlier, or cut', { room: last ? room + LEAST_HOLD : room, comfort: s.move.basis.comfortSeconds });
    if (asked.asked && asked.do === 'fly' && s.do === 'cut') say('became-a-cut', 'note', s.at, `${who}: a cut, not the flight asked for: ${s.reason}`, "say do: 'cut', or move the views closer together");
    if (s.move) for (const x of checkCameraMove(pathOf(segments, plan.moves, s), { scene: sceneAt(plan, plan.moves, s.landed, namedBy(asked)), frame: plan.frame, on: s.on, rate: 12, who }).findings) say(x.critic, x.level, s.at, x.message, x.fix);
    // the view itself, not a moment of it: a shot that never holds still shows where it was going
    if (eyeHeight(s.camera) < SHOOTING.floor * s.camera.distance * 0.99) say('under-the-floor', 'error', s.landed, `${who}: the camera would stand ${eyeHeight(s.camera).toFixed(2)} high, and the floor is at 0`, 'stand higher: level instead of low');
    const rests = restsAt(plan.moves, s.on, s.landed, s.until), seen = new Set();
    if (!s.follow && rests > s.landed + STEP && s.landed < s.until) {
      const early = faultsAt(plan, asked, cameraAt(segments, plan.moves, s.landed), s.landed).find((x) => x.kind === 'off-frame' || x.kind === 'behind');
      if (early) say('comes-in', 'note', s.landed, `${who}: "${early.on}" starts out of the picture and comes to rest in it at ${secs(rests)}`, 'nothing, if that is the entrance you want; follow: true keeps it in sight');
    }
    for (const t of momentsOf(s, rests)) {
      for (const x of faultsAt(plan, asked, cameraAt(segments, plan.moves, t), t)) {
        if (seen.has(x.kind)) continue;
        seen.add(x.kind);
        say(x.kind, 'warn', t, `${who}: at ${secs(t)} ${x.on ? `"${x.on}"` : 'its subject'} ${saysOf(x)}`, FIXES[x.kind]);
      }
    }
  });
  return out;
}

/** What the camera can put right by itself: [{shot, do: 'seconds' | 'cut' | 'raise', to?, why}]. What a shot asked for is changed only when it cannot be. */
export const fixesFor = (findings) => findings.flatMap((x) => {
  const who = `shot ${x.shot + 1}`;
  if (x.critic === 'under-the-floor') return [{ shot: x.shot, do: 'raise', why: `${who} stands as low as the floor lets it` }];
  if (x.critic !== 'lands-late') return [];
  return x.room >= RUSH * x.comfort ? [{ shot: x.shot, do: 'seconds', to: x.room, why: `${who} flies in ${secs(x.room)}, not ${secs(x.comfort)}, so there is time to look` }]
    : [{ shot: x.shot, do: 'cut', why: `${who} cuts: a comfortable flight takes ${secs(x.comfort)} and there is ${secs(Math.max(0, x.room))}` }];
});
