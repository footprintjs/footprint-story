/**
 * A surface as a mesh: the points where a field is 0, joined by four-sided faces.
 *
 * Naive surface nets (Gibson 1998): one point in every cell of a grid the surface goes through, one face for every edge of the
 * grid it crosses. WHY these and not marching cubes: the faces are nearly square and nearly even, so a skin bends without
 * creases. Each point is then pulled on to the surface, so the grid does not show.
 *
 * Most of a grid is empty, so it is looked at from afar first: a cube that no shape's surface can be in is left out, one that it
 * may be in is cut in eight, and the shapes too far off to matter are forgotten on the way down. Only what can never be more
 * than the real distance (field.js · sure) decides, so a thin ear is never stepped over.
 */
import { fieldOf, melted } from './field.js';

const CORNERS = Object.freeze([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]);
const EDGES = Object.freeze([[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]]);
/** The cells along each side of the smallest cube looked at from afar, and how often a point is pulled on to the surface. */
const BLOCK = 2, PULLS = 2;

/**
 * The shapes that matter in a cube about a point, `half` from its middle to its corners and `r` to where its points may be pulled:
 * [those that shape the surface there, those with a share of it too]; null when the surface is not in it. WHY the shapes are
 * melted here too: what is sure of each is sure of them all together, as melting never turns nearer into farther.
 */
function nearIn(shapes, [x, y, z], half, r, reach) {
  const sure = shapes.map((s) => s.sure(x, y, z)), melt = Math.max(...shapes.map((s) => s.melt)), least = Math.min(...sure);
  if (least < -half || (least > half && sure.reduce((d, e, i) => melted(d, e, shapes[i].melt)) > half)) return null;
  const most = Math.min(...sure.map((d, i) => Math.max(0, d + r) * shapes[i].uneven));
  const within = (off) => shapes.filter((_, i) => sure[i] - r < most + 2 * melt + off);
  return [within(0), within(reach)];
}

/** One try: {points, faces, nears, fields}, or what was wrong with it: 'outgrown', the surface goes on past the box; 'fine', it has more than `most` points. */
function cut(shapes, from, n, step, { reach, most }) {
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), values = new Map(), spot = (i, j, k) => [from[0] + i * step, from[1] + j * step, from[2] + k * step];
  /** The field at a corner of the grid, worked out once: kept in cubes of 64, so that an empty grid costs nothing. */
  const valueAt = (i, j, k, field) => {
    const key = at(i >> 2, j >> 2, k >> 2), own = (i & 3) + 4 * (j & 3) + 16 * (k & 3);
    let some = values.get(key);
    if (!some) values.set(key, some = new Float64Array(64).fill(NaN));
    if (Number.isNaN(some[own])) some[own] = field(...spot(i, j, k));
    return some[own];
  };
  const whole = fieldOf(shapes), cells = new Map(), points = [], nears = [], fields = [], v = new Float64Array(8), way = new Float64Array(3);
  let wrong = whole(...from) < 0 ? 'outgrown' : null;
  const cellsIn = (I, J, K, close, near) => {
    const field = fieldOf(close);
    for (let k = K; k < Math.min(K + BLOCK, nz - 1); k++) for (let j = J; j < Math.min(J + BLOCK, ny - 1); j++) for (let i = I; i < Math.min(I + BLOCK, nx - 1); i++) {
      let within = 0;
      for (let c = 0; c < 8; c++) { const [a, b, d] = CORNERS[c]; v[c] = valueAt(i + a, j + b, k + d, field); if (v[c] < 0) { within++; if (!(i + a && j + b && k + d) || i + a === nx - 1 || j + b === ny - 1 || k + d === nz - 1) wrong = 'outgrown'; } }
      if (within === 0 || within === 8) continue;
      let x = 0, y = 0, z = 0, crossed = 0;
      for (const [a, b] of EDGES) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const u = v[a] / (v[a] - v[b]), A = CORNERS[a], B = CORNERS[b];
        x += A[0] + (B[0] - A[0]) * u; y += A[1] + (B[1] - A[1]) * u; z += A[2] + (B[2] - A[2]) * u; crossed++;
      }
      cells.set(at(i, j, k), nears.length); points.push(...spot(i + x / crossed, j + y / crossed, k + z / crossed)); nears.push(near); fields.push(field);
    }
    if (nears.length > most) wrong ??= 'fine';
  };
  const look = (I, J, K, size, given) => {
    if (wrong || I >= nx - 1 || J >= ny - 1 || K >= nz - 1) return;
    const found = nearIn(given, spot(I + size / 2, J + size / 2, K + size / 2), size / 2 * step * Math.sqrt(3), (size / 2 + PULLS) * step * Math.sqrt(3), reach), half = size / 2;
    if (!found) return;
    if (size === BLOCK) return cellsIn(I, J, K, ...found);
    for (const [a, b, c] of CORNERS) look(I + a * half, J + b * half, K + c * half, half, found[1]);
  };
  look(0, 0, 0, BLOCK * 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(...n) / BLOCK))), shapes);
  if (wrong) return { wrong };
  for (let p = 0; p < fields.length; p++) for (let r = 0, i = p * 3; r < PULLS; r++) {
    const d = Math.max(-step, Math.min(step, fields[p](points[i], points[i + 1], points[i + 2], way))) * 0.9 / (Math.sqrt(way[0] ** 2 + way[1] ** 2 + way[2] ** 2) || 1);
    for (let a = 0; a < 3; a++) points[i + a] -= d * way[a];
  }
  // a face for each edge of the grid the surface crosses: the four cells round that edge
  const faces = [], quad = (a, b, c, d, turned) => { const q = [a, b, c, d].map((o) => cells.get(o)); faces.push(...(turned ? q.reverse() : q)); };
  for (const c of cells.keys()) {
    const i = c % nx, j = Math.floor(c / nx) % ny, k = Math.floor(c / (nx * ny)), here = valueAt(i, j, k, whole) < 0;
    if (j && k && here !== valueAt(i + 1, j, k, whole) < 0) quad(c, at(i, j - 1, k), at(i, j - 1, k - 1), at(i, j, k - 1), here === false);
    if (i && k && here !== valueAt(i, j + 1, k, whole) < 0) quad(c, at(i, j, k - 1), at(i - 1, j, k - 1), at(i - 1, j, k), here === false);
    if (i && j && here !== valueAt(i, j, k + 1, whole) < 0) quad(c, at(i - 1, j, k), at(i - 1, j - 1, k), at(i, j - 1, k), here === false);
  }
  return { points, faces, nears, fields };
}

/** The cells along the longest side of the first look. */
const LOOK = 32;
/**
 * The surface of `shapes`, [{far, sure, uneven, melt}], melted into one: {points: [x, y, z, …], faces: [a, b, c, d, …], nears, fields}, faces
 * seen from outside. `lo` and `hi` are a box round the shapes, `step` a cell's size. `nears[p]` are the shapes that matter at
 * point p: any other is more than `reach(step)` farther from it than the nearest. `fields[p]` is the distance by those that shape the surface there. Past `most` points the cells are made larger.
 *
 * It is looked at in a few large cells first. WHY: many shapes that melt far swell to many times their own box, and to find that
 * out in small cells, a box and a size at a time, takes as long again for each.
 */
export function netOf(shapes, lo, hi, step, { reach = () => 0, most = Infinity } = {}) {
  const long = Math.max(...hi.map((v, a) => v - lo[a])), tried = (size, room, given) => { const from = lo.map((v) => v - room); return cut(shapes, from, hi.map((v, a) => Math.ceil((v + room - from[a]) / size) + 1), size, given); };
  let size = step, room = long / LOOK * 2, seen = null;
  for (; !seen || seen.wrong; room = room * 2) { size = Math.max(step, (long + room * 2) / LOOK); seen = tried(size, Math.max(room, size * 1.5), { reach: 0, most: Infinity }); }
  room = seen.points.reduce((far, v, i) => Math.max(far, v - hi[i % 3], lo[i % 3] - v), 0) + size;
  // a surface seen in cells so much larger has as many points as it is larger, squared; a little over, as thin things were not seen
  for (size = Math.max(step, size * Math.sqrt(seen.nears.length / most) * 1.05); ;) {
    const made = tried(size, room + size * 1.5, { reach: reach(size), most });
    if (made.wrong === 'outgrown') room = room * 2 + size; else if (made.wrong === 'fine') size *= 1.3; else return { ...made, step: size };
  }
}
