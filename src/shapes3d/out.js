/**
 * The way out: how far a thing that is in another has to go, one straight way, until it is clear of it.
 *
 * On every line that way, the other ends somewhere and the thing begins somewhere: how far back it begins is how far it has to go
 * there, and the most of that over all lines is the answer. WHY lines and not points: two bars that cross, or a crate whose corners are
 * past a wall, have no point of either in the other. A block is met by Newton's steps, which never go past what bulges outward; a
 * turned one by steps that are sure.
 */
import { overlapOf } from './meet.js';

const LINES = 5, HALVINGS = 9, MOST_LOOKS = 40, STEPS = 24, SURE_STEPS = 160, ROUNDS = 6;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** How far along a line it comes on a shape, `shave` under its skin; null when the line goes past it. */
function metAt(shape, [x, y, z], way, shave, long) {
  const out = [0, 0, 0], close = long * 1e-6, block = shape.solid.kind === 'block';
  for (let i = 0, gone = 0; i < (block ? STEPS : SURE_STEPS) && gone <= long; i++) {
    const p = [x + way[0] * gone, y + way[1] * gone, z + way[2] * gone], d = block ? shape.far(...p, out) + shave : shape.sure(...p) + shave / shape.uneven;
    if (d <= close) return gone;
    const towards = block ? -dot(out, way) : 1;
    if (towards < 1e-9) return null;
    gone += d / towards;
  }
  return null;
}
/** From where to where a box is along a way. */
function spanOf([lo, hi], way) {
  const mid = way.reduce((n, v, r) => n + v * (lo[r] + hi[r]) / 2, 0), half = way.reduce((n, v, r) => n + Math.abs(v) * (hi[r] - lo[r]) / 2, 0);
  return [mid - half, mid + half];
}

/** How far one shape has to go along `way`, a unit vector straight up or level, to have all of another behind it; 0 when it has, or when they are on no line together. What they
 *  share is not counted where it is less than two `shave`s thick: tea that fills its cup is a hair into the wall all the way up. `at` is a place in both, when one is known. */
export function pastBy(a, b, way, shave = 0, at = null) {
  const level = Math.abs(way[1]) < 0.5, ways = level ? [[way[2], 0, -way[0]], [0, 1, 0]] : [[1, 0, 0], [0, 0, 1]], back = way.map((v) => -v);
  const [from, end] = spanOf(a.box, way), [start, to] = spanOf(b.box, way);
  if (to <= from) return 0;
  const sides = ways.map((w) => { const [p, q] = [spanOf(a.box, w), spanOf(b.box, w)]; return [Math.max(p[0], q[0]), Math.min(p[1], q[1])]; });
  if (sides.some(([lo, hi]) => hi <= lo)) return 0;
  const on = ([s, t], along) => [0, 1, 2].map((r) => ways[0][r] * s + ways[1][r] * t + way[r] * along);
  const by = (line) => { const low = metAt(a, on(line, from), way, shave, end - from); if (low === null) return -Infinity; const high = metAt(b, on(line, to), back, shave, to - start); return high === null ? -Infinity : to - high - from - low; };
  let best = -Infinity, line = null, step = sides.map(([lo, hi]) => (hi - lo) / LINES / 2);
  const look = (l) => { const d = by(l); if (d <= best) return false; best = d; line = l; return true; };
  for (let i = 0; i < LINES; i++) for (let k = 0; k < LINES; k++) look([i, k].map((n, r) => sides[r][0] + (sides[r][1] - sides[r][0]) * (n + 0.5) / LINES));
  if (at) look(ways.map((w) => dot(w, at)));
  for (let i = 0, halved = 0; line && halved < HALVINGS && i < MOST_LOOKS; i++) {
    const [s, t] = line;
    let better = false;
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) if ((x || y) && look([s + x * step[0], t + y * step[1]])) better = true;
    if (!better) { step = step.map((v) => v / 2); halved++; }
  }
  return Math.max(0, best > -Infinity ? best + 2 * shave : 0);
}

/** A shape somewhere else. */
export function movedBy(shape, [x, y, z]) {
  const m = [...shape.m];
  m[9] += x; m[10] += y; m[11] += z;
  return { ...shape, m, box: shape.box.map((p) => [p[0] + x, p[1] + y, p[2] + z]), far: (a, b, c, way) => shape.far(a - x, b - y, c - z, way), sure: (a, b, c) => shape.sure(a - x, b - y, c - z) };
}

/**
 * How far a whole thing has to go along `way` to be out of one shape: `met` are the shapes of it that are in that shape now, [{a, at}], and `rest` those that are not. What comes to
 * be in it on the way has to come out too, as a chair's legs do when it is lifted off another chair. `most` is when to give up: more than that is no better than what is known.
 */
export function wayOut(met, rest, b, way, shaveOf, most = Infinity) {
  let far = 0;
  for (const { a, at } of met) { far = Math.max(far, pastBy(a, b, way, shaveOf(a, b), at)); if (far >= most) return far; }
  const left = new Set(rest);
  for (let i = 0, went = true; i < ROUNDS && went && far > 0; i++) {
    went = false;
    for (const a of left) {
      const hit = overlapOf(movedBy(a, way.map((v) => v * far)), b);
      if (!hit || hit.deep <= 2 * shaveOf(a, b)) continue;
      left.delete(a); went = true;
      far = Math.max(far, pastBy(a, b, way, shaveOf(a, b)));
      if (far >= most) return far;
    }
  }
  return far;
}
