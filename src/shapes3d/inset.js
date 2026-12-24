/**
 * An outline spun about y, a hair smaller all the way round: its outer walls further in, and its holes wider.
 *
 * WHY not just drawn towards its middle: that makes a hole narrower, and a lid then stands on the jar it fits. A point goes the way that is into the thing, and no more than half way to its other
 * side, so a thin wall stays one. A point with air on both sides of it, as the edge of a blade has, stays where it is.
 */
const AXES = [0, 1];

/** The outline as a ring of points, [radius, y], that ends before it comes round again; one that does not end where it began goes back along the axis, as model3d/skin/round.js has it. */
export function ringOf(outline) {
  const first = outline[0], last = outline.at(-1);
  if (outline.length > 1 && first[0] === last[0] && first[1] === last[1]) return outline.slice(0, -1);
  return [...outline, ...(last[0] ? [[0, last[1]]] : []), ...(first[0] ? [[0, first[1]]] : [])];
}

/** `by(point, axis, away)` says how far each of its points goes in along an axis, 0 aside and 1 along, `away` being which way is out of it there: a hole's wall has the spin's axis that way. */
export function insetOf(ring, by) {
  const n = ring.length, least = Math.max(...ring.flat().map(Math.abs)) * 1e-9, turns = Math.sign(ring.reduce((sum, [r, y], i) => { const [q, z] = ring[(i + 1) % n]; return sum + r * z - q * y; }, 0)) || 1;
  // a point written twice has one side before it and one after it, and none between
  const sides = ring.map((p, i) => ({ from: i, p, q: ring[(i + 1) % n] })).filter(({ p, q }) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) > least);
  /** How thick it is behind a side, along an axis: the least of it at the side's ends and wherever the other side of it turns. */
  const behind = ({ p, q }, k, way) => {
    const o = 1 - k, lo = Math.min(p[o], q[o]), hi = Math.max(p[o], q[o]), on = (at) => p[k] + (q[k] - p[k]) * (at - p[o]) / (q[o] - p[o]);
    let thick = Infinity;
    const met = (at, v) => { const d = (v - on(at)) * way; if (d > least && d < thick) thick = d; };
    for (const { p: a, q: b } of sides) {
      if (a[o] >= lo && a[o] <= hi) met(a[o], a[k]);
      if (a[o] !== b[o]) for (const at of [lo, hi]) if (at > Math.min(a[o], b[o]) && at < Math.max(a[o], b[o])) met(at, a[k] + (b[k] - a[k]) * (at - a[o]) / (b[o] - a[o]));
    }
    return thick;
  };
  for (const side of sides) side.out = AXES.map((k) => { const d = k ? side.p[0] - side.q[0] : side.q[1] - side.p[1]; return Math.abs(d) <= least ? 0 : Math.sign(d) * turns; });
  for (const side of sides) side.thick = AXES.map((k) => (side.out[k] ? behind(side, k, -side.out[k]) : Infinity));
  return ring.map((p, i) => {
    if (!sides.length) return p;
    const after = sides.find((s) => s.from >= i) ?? sides[0], before = sides.findLast((s) => s.from < i) ?? sides.at(-1);
    return AXES.map((k) => {
      const [a, b] = [before.out[k], after.out[k]], out = a * b < 0 ? 0 : Math.sign(a + b);
      return out ? p[k] - out * Math.min(by(p, k, out), before.thick[k] / 2, after.thick[k] / 2) : p[k];
    });
  });
}
