/**
 * Where a face looks: the eyes jump first, the head follows, and the eyes come back to the middle as it arrives.
 *
 * WHY two parts: a head that turns with its eyes fixed in it reads as a turret. In people the eyes start a look and the
 * head takes most of a big one, a little later; a small look is the eyes alone. Angles are degrees from straight ahead:
 * yaw to the face's own left is positive, pitch up is positive.
 */
import { minJerk } from '../timing/minJerk.js';
import { seeded } from '../seed/seeded.js';

/** `alone`: a look the eyes make without the head. `share`: how much of a bigger one the head takes. The limits are how far
 *  each turns before it looks broken. Starting choices, ours. */
export const GAZE = Object.freeze({ eyes: 0.08, headAfter: 0.05, head: 0.32, headPerDegree: 0.004, alone: 8, share: 0.75, headYaw: 70, headPitch: 35, eyeYaw: 32, eyePitch: 22, big: 25 });

const held = (n, most) => Math.max(-most, Math.min(most, n));
const mix = (a, b, u) => ({ yaw: a.yaw + (b.yaw - a.yaw) * u, pitch: a.pitch + (b.pitch - a.pitch) * u });
/** How much of a look the head makes: none of a small one, `share` of a big one, easing between. */
const headFor = ({ yaw, pitch }) => {
  const size = Math.hypot(yaw, pitch), part = size <= GAZE.alone ? 0 : GAZE.share * Math.min(1, (size - GAZE.alone) / GAZE.alone);
  return { yaw: held(yaw * part, GAZE.headYaw), pitch: held(pitch * part, GAZE.headPitch) };
};

/**
 * The head and the eyes at t. `looks` in time order, [{at, to}], where `to` is {yaw, pitch} or (t) → {yaw, pitch} for a
 * thing that moves. Before the first the face looks straight ahead. → {head: {yaw, pitch}, eyes: {yaw, pitch}}: the
 * eyes' angles are inside the head, so a drawing turns the head and then the eyes in it.
 */
export function gazeAt(looks, t) {
  let line = { yaw: 0, pitch: 0 }, head = { yaw: 0, pitch: 0 };
  for (const look of looks) {
    if (t <= look.at) break;
    const to = typeof look.to === 'function' ? look.to(t) : look.to, wanted = headFor(to), far = Math.hypot(wanted.yaw - head.yaw, wanted.pitch - head.pitch);
    line = mix(line, to, minJerk((t - look.at) / GAZE.eyes));
    head = mix(head, wanted, minJerk((t - look.at - GAZE.headAfter) / (GAZE.head + far * GAZE.headPerDegree)));
  }
  return { head, eyes: { yaw: held(line.yaw - head.yaw, GAZE.eyeYaw), pitch: held(line.pitch - head.pitch, GAZE.eyePitch) } };
}

/** Tiny jumps the eyes make while they rest on a thing: held about this long each, at most this far, in degrees. */
export const DARTS = Object.freeze({ seconds: 1.6, yaw: 2, pitch: 1 });

/** The eyes' own small jump at t, {yaw, pitch}: the same for the same seed and time, whichever frame is drawn first. */
export function dartAt(seed, t) {
  const next = seeded(`dart:${seed}:${Math.floor(t / DARTS.seconds)}`);
  return { yaw: (next() * 2 - 1) * DARTS.yaw, pitch: (next() * 2 - 1) * DARTS.pitch };
}
