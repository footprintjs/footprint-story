/**
 * The plan sampled at a moment (design §9, rulings on review): everything a kit needs to draw frame t, and nothing it must
 * work out itself.
 *
 *   choreographyAt(plan, t) → { t, camera: 'home' | a framing's name, view: {z, tx, ty},
 *                               pieces: [{id, role, box, alpha, travelling}],
 *                               labels: [{id, of, role: 'label' | 'keyword', owner, text, box, plate, pointer, alpha, struck}],
 *                               spots:  [{on, share, w, alpha}],   (alpha: the veil as drawn, w × (1 − share))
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
import { minJerk } from '../../timing/minJerk.js';
import { spring } from '../../motion/spring.js';
import { refuse, shown, isRecord, finite, stored, guarded } from '../read.js';
import { SPRING_ROLES } from '../numbers.js';
import { alphaAt, TEXT, swing } from './time.js';
import { between as viewBetween } from './views.js';

const centreOf = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const shift = (b, dx, dy) => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy];
const CHECKED = new WeakSet();

/**
 * The plan's fields the sampler reads, each checked once per plan object (a plan planChoreography made, a copy of one —
 * a chart's — or one a caller edited): every value it uses is read by its own stored field and refused in words naming
 * where (`plan.movers[2].ways`), never a bare error from deep inside.
 */
function checkPlan(plan) {
  if (CHECKED.has(plan)) return;
  guarded('choreographyAt\'s plan', () => {
    if (!isRecord(plan)) refuse(`choreographyAt samples a plan planChoreography made — not ${shown(plan)}`);
    const need = (o, k, what) => { const v = isRecord(o) ? stored(o, k, `${what}.${k}`) : undefined; if (v === undefined) refuse(`choreographyAt samples a plan planChoreography made: ${what} has no ${k}`); return v; };
    const num = (v, what) => (finite(v) ? v : refuse(`choreographyAt: ${what} is a number — not ${shown(v)}`));
    const numOrNull = (v, what) => (v === null ? v : num(v, what));
    const box = (v, what) => (Array.isArray(v) && v.length === 4 && v.every(finite) ? v : refuse(`choreographyAt: ${what} is a box [x0, y0, x1, y1] — not ${shown(v)}`));
    const point = (v, what) => (Array.isArray(v) && v.length === 2 && v.every(finite) ? v : refuse(`choreographyAt: ${what} is a point [x, y] — not ${shown(v)}`));
    const list = (v, what) => (Array.isArray(v) ? v : refuse(`choreographyAt: ${what} is a list — not ${shown(v)}`));
    const framings = need(plan, 'framings', 'the plan');
    if (!isRecord(framings)) refuse('choreographyAt: the plan\'s framings hold home {z, tx, ty}');
    for (const name of Object.keys(framings)) { const v = framings[name], at = `plan.framings.${name}`; if (!(isRecord(v) && finite(v.z) && v.z > 0 && finite(v.tx) && finite(v.ty))) refuse(`choreographyAt: ${at} is a view {z, tx, ty} — not ${shown(v)}`); }
    if (!isRecord(framings.home)) refuse('choreographyAt: the plan\'s framings hold home {z, tx, ty}');
    box(need(plan, 'safe', 'the plan'), 'plan.safe');
    list(need(plan, 'pieces', 'the plan'), 'plan.pieces').forEach((p, i) => { const at = `plan.pieces[${i}]`; need(p, 'id', at); need(p, 'role', at); point(need(p, 'size', at), `${at}.size`); list(need(p, 'shown', at), `${at}.shown`).forEach((x, k) => { const w = `${at}.shown[${k}]`; numOrNull(need(x, 'enters', w), `${w}.enters`); numOrNull(need(x, 'leaves', w), `${w}.leaves`); numOrNull(need(x, 'gone', w), `${w}.gone`); }); });
    list(need(plan, 'movers', 'the plan'), 'plan.movers').forEach((m, i) => {
      const at = `plan.movers[${i}]`;
      list(need(m, 'pieces', at), `${at}.pieces`);
      for (const k of ['leaves', 'arrives', 'still']) num(need(m, k, at), `${at}.${k}`);
      if (!Object.hasOwn(SPRING_ROLES, need(m, 'spring', at))) refuse(`choreographyAt: ${at}.spring is one of ${Object.keys(SPRING_ROLES).join(', ')} — not ${shown(m.spring)}`);
      list(need(m, 'ways', at), `${at}.ways`).forEach((w, k) => { const ww = `${at}.ways[${k}]`; need(w, 'piece', ww); const pts = list(need(w, 'points', ww), `${ww}.points`); if (!pts.length) refuse(`choreographyAt: ${ww}.points holds at least one point`); pts.forEach((p, j) => point(p, `${ww}.points[${j}]`)); num(need(w, 'length', ww), `${ww}.length`); point(need(w, 'runPast', ww), `${ww}.runPast`); });
      for (const id of m.pieces) if (!m.ways.some((w) => w.piece === id)) refuse(`choreographyAt: ${at}.ways has no way for "${id}"`);
    });
    list(need(plan, 'stands', 'the plan'), 'plan.stands').forEach((st, i) => { const at = `plan.stands[${i}]`; need(st, 'piece', at); box(need(st, 'box', at), `${at}.box`); num(need(st, 'from', at), `${at}.from`); numOrNull(need(st, 'until', at), `${at}.until`); });
    list(need(plan, 'callouts', 'the plan'), 'plan.callouts').forEach((c, i) => {
      const at = `plan.callouts[${i}]`;
      if (need(c, 'placed', at) === false) return;
      num(need(c, 'enters', at), `${at}.enters`); numOrNull(need(c, 'leaves', at), `${at}.leaves`); numOrNull(need(c, 'gone', at), `${at}.gone`); numOrNull(need(c, 'struck', at), `${at}.struck`);
      box(need(c, 'box', at), `${at}.box`); box(need(c, 'plate', at), `${at}.plate`);
      const ptr = need(c, 'pointer', at); if (ptr !== null) { list(ptr, `${at}.pointer`).forEach((p, k) => point(p, `${at}.pointer[${k}]`)); }
      if (need(c, 'owner', at) !== null) box(need(c, 'anchor', at), `${at}.anchor`);
    });
    list(need(plan, 'pushes', 'the plan'), 'plan.pushes').forEach((p, i) => { const at = `plan.pushes[${i}]`; if (!isRecord(framings[need(p, 'framing', at)])) refuse(`choreographyAt: ${at}.framing names no framing of the plan`); for (const k of ['at', 'inSeconds', 'until', 'backSeconds', 'backEnd']) num(need(p, k, at), `${at}.${k}`); });
    list(need(plan, 'emphasis', 'the plan'), 'plan.emphasis').forEach((e, i) => {
      const at = `plan.emphasis[${i}]`;
      if (e?.kind === 'spot') { num(need(e, 'enters', at), `${at}.enters`); numOrNull(need(e, 'leaves', at), `${at}.leaves`); numOrNull(need(e, 'gone', at), `${at}.gone`); num(need(e, 'share', at), `${at}.share`); }
      if (e?.kind === 'change') for (const k of ['out', 'struck', 'in', 'done']) num(need(e, k, at), `${at}.${k}`);
    });
  });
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
  const home = plan.framings.home, between = (a, b, s) => viewBetween(a, b, s, plan.safe);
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
    if (c.placed === false) continue;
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
    if (e.kind === 'spot' && t >= e.enters - 1e-9 && (e.gone === null || t < e.gone - 1e-9)) { const w = alphaAt(t, e); if (w > 0) spots.push({ on: e.on, share: e.share, w, alpha: w * (1 - e.share) }); }
    if (e.kind === 'change') change.push({ piece: e.piece, stop: e.stop, phase: t < e.out ? 'before' : t < e.struck ? 'out' : t < e.in ? 'struck' : t < e.done ? 'in' : 'done', strike: t >= e.struck ? Math.min(1, spring(t - e.struck, TEXT)) : 0 });
  }
  return { t, camera, view, pieces, labels, spots, change };
}

