/**
 * Ways: where a piece rides when it goes — the sampler draws it there, and `callout` keeps plates off it.
 *
 *   waysOf({intent, kit, schedule, stands, routes})  → [{mover, piece, points, length, runPast: [x, y], from, to}]
 *   corridorsOf(ways, sizes)                         → [{piece, from, to, box, what}]: each stretch's box grown by half the
 *                                                     piece, its run past included, for the time it rides (leaves → still)
 *
 * A way runs from the piece's stand, joins its route where the stand lies along the route's first stretch (or at the
 * port), follows each route of the chain in turn (ridden backwards when the leg says so) — passing each stop between
 * them in a straight line from the port it arrives by to the port it leaves by — and ends at its next stand the same way.
 * `routes` are the routes known so far: pass 1 of the plan knows only the straight lines between the ports (no route is
 * drawn yet); pass 2, the routes drawn. `runPast` is where the landing's overshoot reaches: CHOREOGRAPHY.runPast beyond
 * the stand, along the last stretch.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { pointSegment, lengthOf, dist } from './geometry.js';
import { quoted } from '../words.js';

const centreOf = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const close = (p, q) => Math.abs(p[0] - q[0]) <= 1e-6 && Math.abs(p[1] - q[1]) <= 1e-6;
const r4 = (p) => [Number(p[0].toFixed(4)), Number(p[1].toFixed(4))];

/** Straight lines between each route's ports: what pass 1 knows before any route is drawn. */
export function straightRoutes(intent, kit) {
  const stops = new Map(kit.things.map((t) => [t.id, t]));
  const portPoint = (end) => stops.get(end.stop).ports.find((p) => p.name === end.port).at;
  return intent.routes.map((r) => ({ id: r.id, points: [portPoint(r.from), portPoint(r.to)] }));
}

export function waysOf({ intent, kit, schedule, stands, routes }) {
  const byId = new Map(routes.map((r) => [r.id, r])), stops = new Map(kit.things.map((t) => [t.id, t])), out = [];
  const portPoint = (stop, name) => stops.get(stop).ports.find((p) => p.name === name)?.at ?? null;
  for (const m of schedule.movers) for (const piece of m.pieces) {
    const before = stands.find((s) => s.piece === piece && s.until !== null && Math.abs(s.until - m.leaves) <= 1e-9);
    const after = stands.find((s) => s.piece === piece && Math.abs(s.from - m.arrives) <= 1e-9);
    let pts = [];
    m.routes.forEach((id, i) => { const p = byId.get(id).points; for (const q of m.reverse[i] ? [...p].reverse() : p) if (!pts.length || !close(pts.at(-1), q)) pts.push(q); });
    // join from the stand: where it lies along the first stretch, or at the port
    if (before) {
      const c = centreOf(before.box), j = pointSegment(c, pts[0], pts[1]);
      pts = [c, ...(j.u > 1e-9 && j.u < 1 - 1e-9 ? [j.point] : j.u >= 1 - 1e-9 ? [] : [pts[0]]), ...pts.slice(1)];
    }
    if (after) {
      const leaves = after.port !== null && after.port !== after.arrivedBy ? portPoint(after.stop, after.port) : null;
      if (leaves) pts.push(leaves);   // through the stop, from the port it arrives by to the one it stands by
      const c = centreOf(after.box), n = pts.length, j = pointSegment(c, pts[n - 2], pts[n - 1]);
      if (j.u > 1e-9 && j.u < 1 - 1e-9) pts[n - 1] = j.point;
      pts.push(c);
    }
    const points = [];
    for (const p of pts) if (!points.length || !close(points.at(-1), p)) points.push(r4(p));
    const n = points.length, last = n > 1 ? dist(points[n - 2], points[n - 1]) : 0, rp = CHOREOGRAPHY.runPast.value;
    const runPast = n > 1 && last > 0 ? r4([points[n - 1][0] + (points[n - 1][0] - points[n - 2][0]) / last * rp, points[n - 1][1] + (points[n - 1][1] - points[n - 2][1]) / last * rp]) : points[n - 1];
    out.push({ mover: m.beat, piece, points, length: Number(lengthOf(points).toFixed(4)), runPast, from: m.leaves, to: m.still });
  }
  return out;
}

export function corridorsOf(ways, sizes) {
  const out = [];
  for (const w of ways) {
    const [hw, hh] = sizes.get(w.piece).map((v) => v / 2), pts = [...w.points, w.runPast];
    for (let i = 1; i < pts.length; i += 1) {
      const [a, b] = [pts[i - 1], pts[i]];
      out.push({ piece: w.piece, from: w.from, to: w.to, a, b, half: [hw, hh], box: [Math.min(a[0], b[0]) - hw, Math.min(a[1], b[1]) - hh, Math.max(a[0], b[0]) + hw, Math.max(a[1], b[1]) + hh], what: `the way of ${quoted(w.piece)}` });
    }
  }
  return out;
}
