/**
 * The plane, for the planners: points, stretches and boxes in world px. Pure arithmetic, no refusals (the planners hand
 * it only numbers they have read).
 *
 *   dist(a, b), lengthOf(points)            a distance; a way's length
 *   pointSegment(p, a, b)                   the nearest point of a stretch to p, and how far along it (0..1)
 *   segmentBox(a, b, box)                   how far a stretch keeps from a box (0 when it meets it)
 *   segmentsCross(a, b, c, d)               whether two stretches meet (touching counts), but at an end they share
 *   overlapArea(a, b), meets(a, b)          two boxes' shared area; whether it is more than nothing
 *   rounded(p, corner, q, radius, arc)      the way p → corner → q with its corner rounded: radius cut to fit 45 % of the
 *                                           shorter leg, drawn as max(4, ⌈turn ÷ arc⌉) stretches; null when it does not turn
 *   angleBetween(u, v)                      the angle between two directions, in degrees
 *   grid(cell)                              a grid of stretches: add(a, b, item), near(a, b) → items whose cells it crosses
 *
 * WHY its own file and not round 1's ways.js: those measure a drawn way (bends by turning, folds, crossings counted); a
 * planner builds ways and tests candidates — the same plane, asked other questions. A box index (../index.js) finds
 * boxes; the grid finds stretches added one route at a time, so routing many routes stays near linear.
 */
const EPS = 1e-9;
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function lengthOf(points) { let s = 0; for (let i = 1; i < points.length; i += 1) s += dist(points[i - 1], points[i]); return s; }

export function pointSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return { point: [a[0] + u * dx, a[1] + u * dy], u };
}

const pointBox = (p, box) => Math.hypot(Math.max(box[0] - p[0], 0, p[0] - box[2]), Math.max(box[1] - p[1], 0, p[1] - box[3]));
const inside = (p, box) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3];
const cross3 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const onSegment = (a, b, p) => Math.min(a[0], b[0]) - EPS <= p[0] && p[0] <= Math.max(a[0], b[0]) + EPS && Math.min(a[1], b[1]) - EPS <= p[1] && p[1] <= Math.max(a[1], b[1]) + EPS;
function meetSegments(a, b, c, d) {
  const d1 = cross3(c, d, a), d2 = cross3(c, d, b), d3 = cross3(a, b, c), d4 = cross3(a, b, d);
  if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return true;
  return (Math.abs(d1) <= EPS && onSegment(c, d, a)) || (Math.abs(d2) <= EPS && onSegment(c, d, b)) || (Math.abs(d3) <= EPS && onSegment(a, b, c)) || (Math.abs(d4) <= EPS && onSegment(a, b, d));
}

export function segmentBox(a, b, box) {
  if (inside(a, box) || inside(b, box)) return 0;
  const corners = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]];
  for (let i = 0; i < 4; i += 1) if (meetSegments(a, b, corners[i], corners[(i + 1) % 4])) return 0;
  return Math.min(pointBox(a, box), pointBox(b, box), ...corners.map((c) => dist(c, pointSegment(c, a, b).point)));
}

const same = (p, q) => Math.abs(p[0] - q[0]) <= 1e-6 && Math.abs(p[1] - q[1]) <= 1e-6;
export function segmentsCross(a, b, c, d) {
  if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) return false;
  return meetSegments(a, b, c, d);
}

export const overlapArea = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const meets = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > EPS && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > EPS;

export function angleBetween(u, v) {
  const lu = Math.hypot(...u), lv = Math.hypot(...v);
  if (!(lu > 0 && lv > 0)) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))) * 180 / Math.PI;
}

export function rounded(p, corner, q, radius, arc) {
  const l1 = dist(p, corner), l2 = dist(corner, q);
  if (!(l1 > EPS && l2 > EPS)) return null;
  const u1 = [(corner[0] - p[0]) / l1, (corner[1] - p[1]) / l1], u2 = [(q[0] - corner[0]) / l2, (q[1] - corner[1]) / l2];
  const turn = angleBetween(u1, u2) * Math.PI / 180;
  if (!(turn > 1e-6) || turn > Math.PI - 1e-6) return null;
  const half = Math.tan(turn / 2), t = Math.min(radius * half, 0.45 * Math.min(l1, l2)), r = t / half, side = u1[0] * u2[1] - u1[1] * u2[0] > 0 ? 1 : -1;
  const a1 = [corner[0] - u1[0] * t, corner[1] - u1[1] * t], normal = side > 0 ? [-u1[1], u1[0]] : [u1[1], -u1[0]], c = [a1[0] + normal[0] * r, a1[1] + normal[1] * r];
  const from = Math.atan2(a1[1] - c[1], a1[0] - c[0]), n = Math.max(4, Math.ceil((turn * 180 / Math.PI) / arc - 1e-9)), points = [p];
  for (let k = 0; k <= n; k += 1) { const ang = from + side * turn * k / n; points.push([c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang)]); }
  points.push(q);
  return { points, turn: turn * 180 / Math.PI, radius: r, stretches: n };
}

export function grid(cell = 200) {
  const cells = new Map();
  // the cells a stretch passes: points along it every half cell, each with its eight neighbours (so a stretch that cuts a
  // cell's corner is found) — linear in its length, never the area of its box
  const keysOf = (a, b) => {
    const out = new Set(), steps = Math.max(1, Math.ceil(dist(a, b) / (cell / 2)));
    for (let k = 0; k <= steps; k += 1) {
      const x = Math.floor((a[0] + (b[0] - a[0]) * k / steps) / cell), y = Math.floor((a[1] + (b[1] - a[1]) * k / steps) / cell);
      for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) out.add(`${x + i},${y + j}`);
    }
    return out;
  };
  return {
    add(a, b, item) { for (const k of keysOf(a, b)) (cells.get(k) ?? cells.set(k, []).get(k)).push({ a, b, item }); },
    near(a, b) { const out = new Set(); for (const k of keysOf(a, b)) for (const e of cells.get(k) ?? []) out.add(e); return [...out]; },
  };
}
