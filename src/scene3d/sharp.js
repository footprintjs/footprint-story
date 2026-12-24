/**
 * What the lens is sharp at in the drawing: the eyes of whom a shot is on, wherever their head is turned.
 *
 * WHY apart from the plan: a shot is planned before anyone looks anywhere, for who looks at the camera waits for the camera. The plan has the head as the body and its dials take it, its
 * front toward the camera, and a shot on all of someone at the depth of their middle. A head bent over a letter has its eyes a hand lower and nearer, and close up that is all a lens is sharp for. So the drawing, which knows, moves the plan's focus by the
 * difference: no more, for a lens that is held stays where it is held, and whoever walks out of it goes soft as the plan says.
 */
import { pointIn } from '../model3d/matrix.js';
import { dot, lookedAt, sub } from '../shot/lens.js';
import { sharesAt } from './shoot.js';
import { bodyOf, EYES, headOf, isFace, middleOf, standsAt } from './things.js';

/** The least of a head's radius that its eyes are before its middle, seen from anywhere: in profile the nearer eye is about as far before it as this. Ours. */
const ASIDE = 0.5;
/** The nearest the lens is made sharp at, as a share of where the plan has it. */
const LEAST = 0.1;

/** Who a shot's lens is on: one of the cast whose model says where its face is, and whose scene does not say otherwise; else null. */
function whoOf({ plan, things }, { focus: name }) {
  const c = name && plan.cast.find((x) => x.name === bodyOf(name)), model = c && things.find((x) => x.name === c.name).model, face = model?.body?.face;
  return face?.ahead && Math.abs(c.head.at - face.at * model.unit / model.size[1]) < 1e-9 ? { c, ahead: face.ahead } : null;
}

/** How much deeper than the plan has them the eyes of whom shot `i` is on are drawn. `nodesOf(name)` gives a thing's nodes as they are drawn. */
function deeper(built, i, t, { eye, forward }, nodesOf) {
  const { plan } = built, who = whoOf(built, plan.camera[i]);
  if (!who) return 0;
  const { c, ahead } = who, depth = (p) => dot(sub(p, eye), forward), near = c.height * c.head.r * EYES, { m } = nodesOf(c.name)[ahead.node], at = pointIn(m, ahead.at), way = sub(pointIn(m, ahead.to), at);
  const facing = Math.abs(dot(way, forward)) / (Math.hypot(...way) || 1), stands = standsAt(c, plan.moves, t), was = depth(isFace(plan.camera[i].focus) ? headOf(c, stands, plan.moves, t) : middleOf(c, stands)), is = depth(at);
  return was > 0 && is > 0 ? lookedAt(is, near * Math.max(ASIDE, facing)) - lookedAt(was, near) : 0;
}

/** The scene's own camera at t with its lens on the eyes that are drawn: `pose` is poseAt's. */
export function focusedAt(built, { camera, eye }, t, nodesOf) {
  const { plan } = built, ce = Math.cos(camera.elevation), forward = [-ce * Math.sin(camera.azimuth), -Math.sin(camera.elevation), -ce * Math.cos(camera.azimuth)];
  const by = sharesAt(plan.camera, Math.max(0, Math.min(plan.seconds, t))).reduce((n, { shot, share }) => n + share * deeper(built, shot, t, { eye, forward }, nodesOf), 0);
  return by ? { ...camera, focus: Math.round(Math.max(camera.focus * LEAST, camera.focus + by) * 1e4) / 1e4 } : camera;
}
