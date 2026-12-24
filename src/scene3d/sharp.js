/**
 * What the lens is sharp at in the drawing: the eyes of whom a shot is on, wherever their head is turned.
 *
 * WHY apart from the plan: a shot is planned before anyone looks anywhere, for who looks at the camera waits for the camera. The plan has the head where the body and its dials take it, and its
 * front toward the camera. A head bent over a letter has its eyes a hand lower and nearer, and close up that is all a lens is sharp for. So the drawing, which knows, moves the plan's focus by the
 * difference: no more, for a lens that is held stays where it is held, and whoever walks out of it goes soft as the plan says.
 */
import { pointIn } from '../model3d/matrix.js';
import { dot, lookedAt, refocused, sub } from '../shot/lens.js';
import { sharesAt, wayInto } from './shoot.js';
import { bodyOf, EYES, headOf, standsAt } from './things.js';

/** The least of a head's radius that its eyes are before its middle, seen from anywhere: in profile the nearer eye is about as far before it as this. Ours. */
const ASIDE = 0.5;

/** Whom a name is of when their model says where their face is and the scene does not say otherwise: {c, ahead}; else null. */
function whoIs({ plan, things }, name) {
  const c = plan.cast.find((x) => x.name === bodyOf(name)), model = c && things.find((x) => x.name === c.name).model, face = model?.body?.face;
  return face?.ahead && Math.abs(c.head.at - face.at * model.unit / model.size[1]) < 1e-9 ? { c, ahead: face.ahead } : null;
}

/** How much deeper than the plan has them at t someone's eyes are drawn. `nodesOf(name)` gives a thing's nodes as they are drawn. */
function deeper(built, name, t, eye, into, nodesOf) {
  const who = whoIs(built, name);
  if (!who) return 0;
  const { plan } = built, { c, ahead } = who, depth = (p) => dot(sub(p, eye), into), near = c.height * c.head.r * EYES, { m } = nodesOf(c.name)[ahead.node], at = pointIn(m, ahead.at), way = sub(pointIn(m, ahead.to), at);
  const facing = Math.abs(dot(way, into)) / (Math.hypot(...way) || 1);
  return lookedAt(depth(at), near * Math.max(ASIDE, facing)) - lookedAt(depth(headOf(c, standsAt(c, plan.moves, t), plan.moves, t)), near);
}

/** The scene's own camera at t with its lens on the eyes that are drawn, and on several at the plane between theirs: `pose` is poseAt's. */
export function focusedAt(built, { camera, eye }, t, nodesOf) {
  // the camera stands still from the end on, whatever still moves
  const { plan } = built, held = Math.max(0, Math.min(plan.seconds, t)), into = wayInto(camera), of = ({ focus = [] }) => focus.reduce((n, name) => n + deeper(built, name, held, eye, into, nodesOf), 0) / (focus.length || 1);
  const by = sharesAt(plan.camera, held).reduce((n, { shot, share }) => n + share * of(plan.camera[shot]), 0);
  return by ? { ...camera, focus: Math.round(refocused(camera.focus, by) * 1e4) / 1e4 } : camera;
}
