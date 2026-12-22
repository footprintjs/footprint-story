/**
 * A surface as a mesh: the points where a field is 0, joined by four-sided faces.
 *
 * Naive surface nets (Gibson 1998): one point in every cell of a grid the surface goes through, one face for every edge of the
 * grid it crosses. WHY these and not marching cubes: the faces are nearly square and nearly even, so a skin bends without
 * creases. Each point is then pulled on to the surface, so the grid does not show.
 */
import { outAt } from './field.js';

const CORNERS = Object.freeze([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]);
const EDGES = Object.freeze([[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]]);
/** How many cells along each side share one first look: when none can hold the surface, none is looked into. */
const BLOCK = 4;
const PULLS = 2;

/** `lo` and `hi` are a box round the surface; `step` is a cell's size. Gives {points: [x, y, z, …], faces: [a, b, c, d, …]}, faces seen from outside. */
export function netOf(field, lo, hi, step) {
  const from = lo.map((v) => v - step * 1.5), n = hi.map((v, i) => Math.ceil((v + step * 1.5 - from[i]) / step) + 1), [nx, ny, nz] = n;
  const at = (i, j, k) => i + nx * (j + ny * k), values = new Float64Array(nx * ny * nz).fill(NaN), corner = [0, 1, 2].map((a) => Float64Array.from({ length: n[a] }, (_, i) => from[a] + i * step));
  const far = step * BLOCK * Math.sqrt(3) / 2 * 1.6;
  const valueAt = (i, j, k) => { const c = at(i, j, k); if (Number.isNaN(values[c])) values[c] = field(corner[0][i], corner[1][j], corner[2][k]); return values[c]; };
  const cells = new Map(), points = [], faces = [], v = new Float64Array(8);
  for (let K = 0; K < nz - 1; K += BLOCK) for (let J = 0; J < ny - 1; J += BLOCK) for (let I = 0; I < nx - 1; I += BLOCK) {
    if (Math.abs(field(from[0] + (I + BLOCK / 2) * step, from[1] + (J + BLOCK / 2) * step, from[2] + (K + BLOCK / 2) * step)) > far) continue;
    for (let k = K; k < Math.min(K + BLOCK, nz - 1); k++) for (let j = J; j < Math.min(J + BLOCK, ny - 1); j++) for (let i = I; i < Math.min(I + BLOCK, nx - 1); i++) {
      let within = 0;
      for (let c = 0; c < 8; c++) { v[c] = valueAt(i + CORNERS[c][0], j + CORNERS[c][1], k + CORNERS[c][2]); if (v[c] < 0) within++; }
      if (within === 0 || within === 8) continue;
      let x = 0, y = 0, z = 0, crossed = 0;
      for (const [a, b] of EDGES) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const u = v[a] / (v[a] - v[b]), A = CORNERS[a], B = CORNERS[b];
        x += A[0] + (B[0] - A[0]) * u; y += A[1] + (B[1] - A[1]) * u; z += A[2] + (B[2] - A[2]) * u; crossed++;
      }
      let p = [corner[0][i] + x / crossed * step, corner[1][j] + y / crossed * step, corner[2][k] + z / crossed * step];
      for (let r = 0; r < PULLS; r++) { const d = Math.max(-step, Math.min(step, field(...p))), out = outAt(field, ...p, step * 0.1); p = p.map((c, a) => c - d * out[a] * 0.9); }
      cells.set(at(i, j, k), points.length / 3); points.push(...p);
    }
  }
  // a face for each edge of the grid the surface crosses: the four cells round that edge
  const quad = (a, b, c, d, turned) => { const q = [a, b, c, d].map((o) => cells.get(o)); if (q.every((o) => o !== undefined)) faces.push(...(turned ? q.reverse() : q)); };
  for (const c of cells.keys()) {
    const i = c % nx, j = Math.floor(c / nx) % ny, k = Math.floor(c / (nx * ny)), here = valueAt(i, j, k) < 0;
    if (j && k && here !== valueAt(i + 1, j, k) < 0) quad(c, at(i, j - 1, k), at(i, j - 1, k - 1), at(i, j, k - 1), here === false);
    if (i && k && here !== valueAt(i, j + 1, k) < 0) quad(c, at(i, j, k - 1), at(i - 1, j, k - 1), at(i - 1, j, k), here === false);
    if (i && j && here !== valueAt(i, j, k + 1) < 0) quad(c, at(i - 1, j, k), at(i - 1, j - 1, k), at(i, j - 1, k), here === false);
  }
  return { points, faces };
}
