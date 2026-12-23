/**
 * One moment of a planned scene: everything a renderer needs to draw it, worked out from the plan's tracks.
 *
 *   poseAt(plan, t) → { t, camera, eye, cast: {name: {…}}, props: {name: {…}} }
 *
 * WHY rounded: two frames that would look the same have the same numbers, so a renderer can keep a drawn frame by them.
 * Places keep a tenth of a millimetre in metres; angles a hundredth of a degree.
 */
import { seeded } from '../seed/seeded.js';
import { dartAt, gazeAt } from '../face/gaze.js';
import { lidsAt } from '../face/blinks.js';
import { mouthShapeAt } from '../face/mouth.js';
import { moodNumbersAt } from '../face/moods.js';
import { gestureAt } from '../face/gestures.js';
import { nodAt } from '../face/nods.js';
import { feetAt } from './feet.js';
import { carryIn, takenBy } from './ride.js';
import { dialAt, glowAt, placeAt, shownAt, swingAt, tiltAt, turnAt, turnedBy } from './tracks.js';
import { cameraAt } from './shoot.js';
import { pointIn } from '../model3d/matrix.js';
import { anglesTo, lookPoint } from './act.js';

/** Breathing and the slow shift of weight, in seconds and degrees. Starting choices, ours. */
export const IDLE = Object.freeze({ breath: 3.6, sway: 5.3, swayDeg: 0.9 });
const TAU = Math.PI * 2, place = (v) => Math.round(v * 1e4) / 1e4 + 0, angle = (v) => Math.round(v * 100) / 100 + 0;
const each = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fn(v)]));

/** Where a camera's eye is. */
export const eyeOf = (c) => { const ce = Math.cos(c.elevation); return [c.target[0] + c.distance * ce * Math.sin(c.azimuth), c.target[1] + c.distance * Math.sin(c.elevation), c.target[2] + c.distance * ce * Math.cos(c.azimuth)]; };

/**
 * A pose where the scene has it. What stands on another is taken along by it: `at`, `ground`, `turn`, `tilt`, `lean` and its feet are then the scene's, as near as a turn and a tilt can say it,
 * and `own` keeps the pose as its own tracks have it, which is what is drawn and then taken along by the drawn thing under it (draw.js). `known` is carryIn's, one for the whole moment.
 */
function inScene(plan, name, t, own, known) {
  const carry = carryIn(plan.moves, name, t, false, known);
  if (!carry) return own;
  const taken = takenBy(carry, own), by = taken.turn - own.turn, foot = (f) => ({ at: pointIn(carry, f.at).map(place), turn: angle(f.turn + by), roll: f.roll });
  return { ...own, at: taken.at.map(place), ...(own.ground ? { ground: pointIn(carry, own.ground).map(place) } : {}), turn: angle(taken.turn), tilt: angle(taken.tilt), lean: turnedBy(own.lean, by).map(angle), ...(own.feet ? { feet: each(own.feet, foot) } : {}), own };
}

const dialsAt = (track, t) => Object.fromEntries(Object.keys(track.dials).map((d) => [d, place(dialAt(track, d, t))]));

function castPose(plan, c, t, eye) {
  const track = plan.moves[c.name], face = plan.faces[c.name], { at, ground, lean, squash, air } = placeAt(track, t), phase = seeded(`idle:${c.name}`)() * TAU;
  const look = gazeAt(face.looks.map((l) => ({ at: l.at, to: (s) => anglesTo(plan, c, lookPoint(plan, l.to, s, eye), s) })), t), dart = dartAt(c.name, t), mood = moodNumbersAt(face.moods, t), swing = swingAt(track, t), arms = gestureAt(face.gestures, t, c.rest, swing), sway = c.idle * IDLE.swayDeg * Math.sin(TAU * t / IDLE.sway + phase) + (swing?.sway ?? 0), feet = feetAt(track, t);
  return { at: at.map(place), ground: ground.map(place), air: place(air), turn: angle(turnAt(track, t)), tilt: angle(tiltAt(track, t)), lean: lean.map(angle), sway: angle(sway), squash: place(squash), breath: place(c.idle * 0.5 * (1 - Math.cos(TAU * t / IDLE.breath + phase))),
    head: { yaw: angle(look.head.yaw + arms.head.yaw), pitch: angle(look.head.pitch + arms.head.pitch - nodAt(face.nods, t)), roll: angle(arms.head.roll - sway * 0.6) },
    eyes: { yaw: angle(look.eyes.yaw + c.idle * dart.yaw), pitch: angle(look.eyes.pitch + c.idle * dart.pitch) },
    lids: place(mood.lids * (1 - lidsAt(face.blinks, t))), brow: place(mood.brow), frown: place(mood.frown), smile: place(mood.smile), mouth: each(mouthShapeAt(face.mouth, t), place),
    arms: { left: each(arms.left, angle), right: each(arms.right, angle) }, feet: feet && each(feet, (f) => ({ at: f.at.map(place), turn: angle(f.turn), roll: angle(f.roll) })), dials: dialsAt(track, t) };
}

function propPose(plan, p, t) {
  const track = plan.moves[p.name], { at, lean } = placeAt(track, t);
  return { at: at.map(place), turn: angle(turnAt(track, t)), tilt: angle(tiltAt(track, t)), lean: lean.map(angle), scale: place(shownAt(track, t)), glow: place(glowAt(track, t)), dials: dialsAt(track, t) };
}

/** The scene at t seconds: frozen plain numbers. Angles are degrees, but the camera's, which are the shot door's radians. */
export function poseAt(plan, t) {
  if (plan?.version !== 1 || !plan.camera || !plan.faces) throw new TypeError('poseAt takes a plan from planScene3d');
  if (typeof t !== 'number' || !Number.isFinite(t)) throw new TypeError(`poseAt's t is a number of seconds — not ${String(t)}`);
  const c = cameraAt(plan.camera, plan, Math.max(0, Math.min(plan.seconds, t))), eye = eyeOf(c), known = new Map(), fine = (v) => Math.round(v * 1e6) / 1e6 + 0;
  const camera = { target: c.target.map(place), azimuth: fine(c.azimuth), elevation: fine(c.elevation), distance: place(c.distance), focal: fine(c.focal), aperture: fine(c.aperture ?? 0), focus: place(c.focus ?? c.distance), shift: [...(c.shift ?? [0, 0])] };
  return { t: place(t), camera, eye: eye.map(place), cast: Object.fromEntries(plan.cast.map((x) => [x.name, inScene(plan, x.name, t, castPose(plan, x, t, eye), known)])), props: Object.fromEntries(plan.props.map((x) => [x.name, inScene(plan, x.name, t, propPose(plan, x, t), known)])) };
}
