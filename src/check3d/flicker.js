/**
 * Two flat fronts in one plane, facing the same way, in two paints: a renderer cannot tell which is in front, and shows stripes of both.
 */
import { pointIn, wayIn } from '../model3d/matrix.js';
import { nearPairs } from '../shapes3d/shapes.js';

const GRID = 7, SAME_WAY = 1 - 1e-7;
/** How near two planes are to be one: what a frame's numbers are rounded to (draw.js), and a hundred-thousandth of how big the fronts are. */
const nearly = (size) => 2.5e-5 + size * 1e-5;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => { const l = Math.hypot(...v); return l > 1e-12 ? v.map((n) => n / l) : null; };

/** A shape's flat fronts: {shape, at: its middle, u, v: from there to its two edges, out, hole}. A spun one's `u` and `v` are its round's, and `hole` the share of it that is open. */
function frontsOf(shape) {
  const { solid, m } = shape, out = [], front = (at, u, v, away, hole) => {
    const n = unit(cross(wayIn(m, u), wayIn(m, v))), mid = pointIn(m, at), w = wayIn(m, away);
    if (n) out.push({ shape, at: mid, u: wayIn(m, u), v: wayIn(m, v), out: dot(n, w) < 0 ? n.map((c) => -c) : n, round: hole !== null, hole: hole ?? 0 });
  };
  if (solid.kind === 'turned') {
    const ys = solid.outline.map((p) => p[1]), middle = (Math.min(...ys) + Math.max(...ys)) / 2, line = solid.outline, isHoop = line[0].every((v, i) => v === line.at(-1)[i]);
    // one that ends where it began is open in the middle; any other is closed there, as round.js has it
    const ends = isHoop ? line : [[0, line[0][1]], ...line, [0, line.at(-1)[1]]];
    for (let i = 1; i < ends.length; i++) {
      const [[r, y], [q, z]] = [ends[i - 1], ends[i]], wide = Math.max(r, q);
      if (y === z && wide > 0 && r !== q) front([0, y, 0], [wide, 0, 0], [0, 0, wide], [0, y >= middle ? 1 : -1, 0], Math.min(r, q) / wide);
    }
    return out;
  }
  const flat = solid.size.map((v) => v / 2 - solid.round);
  for (const k of shape.flat ? [2] : [0, 1, 2]) {
    const [a, b] = [(k + 1) % 3, (k + 2) % 3], edge = (i) => [0, 1, 2].map((r) => (r === i ? flat[i] : 0));
    if (flat[a] <= 0 || flat[b] <= 0) continue;
    for (const side of shape.flat ? [1] : [1, -1]) { const away = [0, 1, 2].map((r) => (r === k ? side : 0)); front(away.map((v) => v * solid.size[k] / 2), edge(a), edge(b), away, null); }
  }
  return out;
}
const areaOf = (f) => Math.hypot(...cross(f.u, f.v));
/** Where a point of its plane is on a front: how far along `u` and `v`, -1 to 1 on it. */
function onIt(f, p) { const d = p.map((c, r) => c - f.at[r]), uu = dot(f.u, f.u), vv = dot(f.v, f.v), uv = dot(f.u, f.v), du = dot(d, f.u), dv = dot(d, f.v), det = uu * vv - uv * uv; return [(du * vv - dv * uv) / det, (dv * uu - du * uv) / det]; }
/** Whether a point of its plane is on a front. */
function isOn(f, p) {
  const [a, b] = onIt(f, p);
  return f.round ? Math.hypot(a, b) <= 1 && Math.hypot(a, b) >= f.hole : Math.abs(a) <= 1 && Math.abs(b) <= 1;
}

/** The pairs of shapes that flicker where the camera sees it: [{thing, part, paint, other, otherPart, otherPaint, middle, out, wide, shapes}], `middle` of what they share, each two parts once. `alike(a, b)` says whether two shapes' paints look the
 *  same, and `seen(places, out)` whether the camera sees any of them. */
export function flickering(shapes, alike, seen) {
  const fronts = new Map(), of = (s) => { if (!fronts.has(s)) fronts.set(s, frontsOf(s)); return fronts.get(s); }, out = new Map();
  for (const [a, b] of nearPairs(shapes, 1e-4)) {
    if (alike(a, b)) continue;
    for (const f of of(a)) for (const g of of(b)) {
      if (dot(f.out, g.out) < SAME_WAY || Math.abs(dot(f.out, g.at.map((v, r) => v - f.at[r]))) > nearly(Math.max(Math.hypot(...f.u), Math.hypot(...g.u)))) continue;
      const [small, big] = areaOf(f) <= areaOf(g) ? [f, g] : [g, f], up = nearly(0) * 4;
      // looked for only where the big one's corners reach: two bars that cross share a small square of each
      const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => onIt(small, big.at.map((c, r) => c + big.u[r] * x + big.v[r] * y))), [from, to] = [Math.min, Math.max].map((of, k) => [0, 1].map((r) => (k ? Math.min(1, of(...corners.map((c) => c[r]))) : Math.max(-1, of(...corners.map((c) => c[r]))))));
      if (from.some((v, r) => to[r] - v < 1e-6)) continue;
      const places = [];
      for (let i = 0; i < GRID; i++) for (let k = 0; k < GRID; k++) {
        const [x, y] = [i, k].map((n, r) => from[r] + (to[r] - from[r]) * (n + 0.5) / GRID), p = small.at.map((c, r) => c + small.u[r] * x + small.v[r] * y);
        if (!isOn(small, p) || !isOn(big, p)) continue;
        places.push(p.map((c, r) => c + f.out[r] * up));
      }
      if (!places.length || !seen(places, f.out)) continue;
      const middle = [0, 1, 2].map((r) => places.reduce((n, p) => n + p[r], 0) / places.length);
      const [x, y] = small.shape === a ? [a, b] : [b, a], key = [`${x.thing} ${x.part}`, `${y.thing} ${y.part}`].sort().join('\u0000');
      if (!out.has(key)) out.set(key, { thing: x.thing, part: x.part, named: x.named, paint: x.paint, other: y.thing, otherPart: y.part, otherNamed: y.named, otherPaint: y.paint, middle, out: f.out, wide: Math.max(Math.hypot(...small.u), Math.hypot(...small.v)), shapes: [a, b] });
    }
  }
  return [...out.values()];
}
