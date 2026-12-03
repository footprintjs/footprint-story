/**
 * The plan sampled at a moment (design §9, rulings on review): everything a kit needs to draw frame t, and nothing it must
 * work out itself.
 *
 *   choreographyAt(plan, t) → { t, camera: 'home' | a framing's name, view: {z, tx, ty},
 *                               pieces: [{id, role, box, alpha, travelling}],
 *                               labels: [{id, of, role: 'label' | 'keyword', owner, text, box, plate, pointer, alpha, struck}],
 *                               spots:  [{on, share, w}],
 *                               change: [{piece, stop, phase: 'before' | 'out' | 'struck' | 'in' | 'done', strike}] }
 *
 * Boxes are world px (frame = world × view.z + [view.tx, view.ty]); labels live in the world and scale with the camera.
 * - A piece rides its way by arc length: from `leaves` to `arrives` on the minimum-jerk law (src/timing/minJerk.js, the
 *   one a camera move and a reach use), then runs past its stand by CHOREOGRAPHY.runPast along the last stretch and back
 *   on its role's spring (a damped swing, e^(−ζωτ)·sin(ω_d τ) scaled to peak at runPast) until `still`, where it stands
 *   exactly at its stand. `travelling` is true from `leaves` to `still`.
 * - Every alpha eases on the text spring (time.js · alphaAt); a struck label's `strike` runs 0 → 1 on it from `struck`.
 * - The view is home, or a push: in from `at` over its seconds, held, back from `until` (from wherever it got to) — the
 *   zoom by equal ratios, the world point at the safe area's centre in a line, progress on the minimum-jerk law.
 * - A label of a piece (`owner`) moves with it: its box, plate and pointer shift by the piece's travel since its stand.
 * Pure: the same plan and t give the same frame. Only what is on screen is listed (alpha above 0).
 */
import { SPRING_ROLES } from '../numbers.js';
import { minJerk } from '../../timing/minJerk.js';
import { spring } from '../../motion/spring.js';
import { refuse, shown, isRecord, finite } from '../read.js';
import { alphaAt, TEXT } from './time.js';

const centreOf = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const shift = (b, dx, dy) => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
const PLAN_KEYS = ['pieces', 'movers', 'stands', 'callouts', 'framings', 'pushes', 'emphasis', 'safe'];
const CHECKED = new WeakSet();

/** The plan's keys the sampler reads, checked once per plan object (a plan planChoreography made, or a copy of one). */
function checkPlan(plan) {
  if (CHECKED.has(plan)) return;
  if (!isRecord(plan)) refuse(`choreographyAt samples a plan planChoreography made — not ${shown(plan)}`);
  for (const k of PLAN_KEYS) if (plan[k] === undefined) refuse(`choreographyAt samples a plan planChoreography made: it has no ${k}`);
  for (const k of PLAN_KEYS.filter((x) => x !== 'framings' && x !== 'safe')) if (!Array.isArray(plan[k])) refuse(`choreographyAt: the plan's ${k} is a list — not ${shown(plan[k])}`);
  if (!isRecord(plan.framings) || !isRecord(plan.framings.home)) refuse('choreographyAt: the plan\'s framings hold home {z, tx, ty}');
  CHECKED.add(plan);
}

/** The place `s` px along a way (its run past beyond the end, `over` px, negative to come back). */
function along(points, s) {
  let left = s;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l || i === points.length - 1) { const u = l > 0 ? Math.min(1, left / l) : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
    left -= l;
  }
  return points[points.length - 1];
}

/** A damped swing that starts and ends at 0 and peaks at 1: the landing's run past, on a role's spring. */
function swing(tau, role) {
  const { zeta, hz } = SPRING_ROLES[role], w = 2 * Math.PI * hz;
  if (!(zeta < 1) || tau <= 0) return 0;
  const wd = w * Math.sqrt(1 - zeta * zeta), peak = Math.atan(wd / (zeta * w)) / wd, f = (x) => Math.exp(-zeta * w * x) * Math.sin(wd * x);
  return f(tau) / f(peak);
}

/** Where a piece is at t: on its way, running past, or at its stand; null when it stands nowhere then. */
function pieceAt(plan, piece, t) {
  for (const m of plan.movers) {
    if (!m.pieces.includes(piece.id) || t < m.leaves || t >= m.still) continue;
    const way = m.ways.find((w) => w.piece === piece.id), [w, h] = piece.size;
    let p;
    if (t < m.arrives) p = along(way.points, way.length * minJerk((t - m.leaves) / (m.arrives - m.leaves)));
    else {
      const end = way.points[way.points.length - 1], k = swing(t - m.arrives, m.spring);
      const over = [way.runPast[0] - end[0], way.runPast[1] - end[1]];
      p = [end[0] + over[0] * k, end[1] + over[1] * k];
    }
    return { box: [p[0] - w / 2, p[1] - h / 2, p[0] + w / 2, p[1] + h / 2], travelling: true };
  }
  const stand = plan.stands.find((s) => s.piece === piece.id && s.from <= t + 1e-9 && (s.until === null || t < s.until - 1e-9));
  return stand ? { box: [...stand.box], travelling: false } : null;
}

/** The view at t: home, or a push in, held, or back (see the module's header). */
function viewAt(plan, t) {
  const home = plan.framings.home, safe = plan.safe, sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2];
  const at = (v) => [(sc[0] - v.tx) / v.z, (sc[1] - v.ty) / v.z];
  const between = (a, b, s) => { const z = a.z * (b.z / a.z) ** s, [ca, cb] = [at(a), at(b)], c = [ca[0] + (cb[0] - ca[0]) * s, ca[1] + (cb[1] - ca[1]) * s]; return { z, tx: sc[0] - c[0] * z, ty: sc[1] - c[1] * z }; };
  for (const p of plan.pushes) {
    if (t < p.at || t >= p.backEnd) continue;
    const close = plan.framings[p.framing], inView = (x) => between(home, close, minJerk((x - p.at) / p.inSeconds));
    if (t < p.until) return { camera: p.framing, view: t < p.at + p.inSeconds ? inView(t) : { ...close } };
    const from = p.until < p.at + p.inSeconds ? inView(p.until) : close;
    return { camera: p.framing, view: between(from, home, minJerk((t - p.until) / p.backSeconds)) };
  }
  return { camera: 'home', view: { ...home } };
}

export function choreographyAt(plan, t) {
  checkPlan(plan);
  if (!(finite(t) && t >= 0)) refuse(`choreographyAt's t is a time on the film in seconds, 0 or more — not ${shown(t)}`);
  const { camera, view } = viewAt(plan, t), pieces = [], where = new Map();
  for (const piece of plan.pieces) {
    const showing = piece.shown.find((s) => (s.enters ?? -1) <= t + 1e-9 && (s.gone === null || t < s.gone - 1e-9));
    if (!showing) continue;
    const alpha = alphaAt(t, showing), at = pieceAt(plan, piece, t);
    if (!(alpha > 0) || !at) continue;
    where.set(piece.id, at.box);
    pieces.push({ id: piece.id, role: piece.role, box: at.box, alpha, travelling: at.travelling });
  }
  const labels = [];
  for (const c of plan.callouts) {
    if (t < c.enters - 1e-9 || (c.gone !== null && t >= c.gone - 1e-9)) continue;
    const alpha = alphaAt(t, c);
    if (!(alpha > 0)) continue;
    let [dx, dy] = [0, 0];
    if (c.owner && where.has(c.owner)) { const [a, b] = [centreOf(c.anchor), centreOf(where.get(c.owner))]; [dx, dy] = [b[0] - a[0], b[1] - a[1]]; }
    labels.push({ id: c.id, of: c.of, role: c.role, owner: c.owner, text: c.text, box: shift(c.box, dx, dy), plate: shift(c.plate, dx, dy), pointer: c.pointer && c.pointer.map((p) => [p[0] + dx, p[1] + dy]), alpha,
      struck: c.struck !== null && t >= c.struck ? Math.min(1, spring(t - c.struck, TEXT)) : 0 });
  }
  const spots = [], change = [];
  for (const e of plan.emphasis) {
    if (e.kind === 'spot' && t >= e.enters - 1e-9 && (e.gone === null || t < e.gone - 1e-9)) { const w = alphaAt(t, e); if (w > 0) spots.push({ on: e.on, share: e.share, w }); }
    if (e.kind === 'change') change.push({ piece: e.piece, stop: e.stop, phase: t < e.out ? 'before' : t < e.struck ? 'out' : t < e.in ? 'struck' : t < e.done ? 'in' : 'done', strike: t >= e.struck ? Math.min(1, spring(t - e.struck, TEXT)) : 0 });
  }
  return { t, camera, view, pieces, labels, spots, change };
}

