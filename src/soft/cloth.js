/**
 * A sheet of cloth: points in rows, each held to the ones about it, that hangs, swings and lies on what it meets.
 *
 * Small steps of extended position-based dynamics: Macklin, Müller and Chentanez, "XPBD" (2016), and Macklin and others,
 * "Small Steps in Physics Simulation" (2019). WHY these: it never blows up however stiff the cloth is or however fast its
 * wearer turns, and one pass over plain arrays is quick enough to work out a whole film before it is drawn.
 *
 * One pass is too few to carry the weight of a long cloth from thread to thread, and it would hang like rubber. So each point is
 * also tied to the held one nearest it, no farther from it than it was cut: Kim, Chentanez and Müller, "Long Range Attachments"
 * (2012).
 *
 * It knows nothing of who wears it: a step is told where the held points are, which way things weigh, how the air moves, and
 * what to keep out of. The same steps give the same cloth on every machine.
 */
const SUBSTEPS = 10;
/** What holds two points: 0 a thread, 1 a slant between threads, 2 what keeps a fold open. The six ways a cloth has them, by `cuts`. */
const KINDS = [0, 0, 1, 1, 2, 2];

/** The cloth as it is cut: {n, across, down, faces, flat, held, cuts, links, ties}, its rows from the top down, facing +z, its middle at zero. A link says which of the `cuts` [x, y] it spans; `ties` the held point nearest each, -1 where there is none, and the way to it. */
export function clothOf({ size: [w, h], across, down, held }) {
  const at = (i, j) => j * across + i, links = [], dx = w / (across - 1), dy = h / (down - 1), n = across * down;
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    if (i + 1 < across) links.push([at(i, j), at(i + 1, j), 0]);
    if (j + 1 < down) links.push([at(i, j), at(i, j + 1), 1]);
    if (i + 1 < across && j + 1 < down) links.push([at(i, j), at(i + 1, j + 1), 2], [at(i + 1, j), at(i, j + 1), 3]);
    if (i + 2 < across) links.push([at(i, j), at(i + 2, j), 4]);
    if (j + 2 < down) links.push([at(i, j), at(i, j + 2), 5]);
  }
  const faces = [];
  for (let j = 0; j + 1 < down; j++) for (let i = 0; i + 1 < across; i++) faces.push(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j));
  const flat = Array.from({ length: n }, (_, p) => [(p % across) * dx - w / 2, h / 2 - Math.floor(p / across) * dy, 0]), ties = { to: new Int32Array(n).fill(-1), way: new Float64Array(n * 2) };
  for (let p = 0; p < n; p++) {
    let least = Infinity;
    for (const q of held) { const x = flat[p][0] - flat[q][0], y = flat[p][1] - flat[q][1], d = x * x + y * y; if (d < least) { least = d; ties.to[p] = q; ties.way[p * 2] = x; ties.way[p * 2 + 1] = y; } }
  }
  const [a, b, cut] = [0, 1, 2].map((k) => Int32Array.from(links, (l) => l[k]));
  return { n, across, down, faces, flat, held: Int32Array.from(held), cuts: [[dx, 0], [0, -dy], [dx, -dy], [-dx, -dy], [2 * dx, 0], [0, -2 * dy]], links: { a, b, cut }, ties };
}

/** How long a way [x, y] across a cloth is when what wears it is stretched: `spread` is [x·x, x·y, y·y] of what one unit across and one up have become. */
export const longIn = ([xx, xy, yy], x, y) => Math.sqrt(Math.max(0, x * x * xx + 2 * x * y * xy + y * y * yy));
const AS_CUT = Object.freeze([1, 0, 1]), UP = Object.freeze([0, 1, 0]);

/** Which way each point of the cloth faces, not to a length of 1: as long as the cloth about it is wide. */
function facings({ faces, n }, x) {
  const out = new Float64Array(n * 3);
  for (let q = 0; q < faces.length; q += 4) {
    const a = faces[q] * 3, b = faces[q + 1] * 3, c = faces[q + 2] * 3, d = faces[q + 3] * 3;
    const ux = x[c] - x[a], uy = x[c + 1] - x[a + 1], uz = x[c + 2] - x[a + 2], vx = x[d] - x[b], vy = x[d + 1] - x[b + 1], vz = x[d + 2] - x[b + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const p of [a, b, c, d]) { out[p] += nx; out[p + 1] += ny; out[p + 2] += nz; }
  }
  for (let p = 0; p < n * 3; p += 3) { const l = Math.sqrt(out[p] ** 2 + out[p + 1] ** 2 + out[p + 2] ** 2) || 1; out[p] /= l; out[p + 1] /= l; out[p + 2] /= l; }
  return out;
}

/**
 * A point that is `deep` in something, put on it: `o` is the way out, `went` how what it lies on moved. It is held back along it by
 * `rub` of how deep it was, and being put out gives it no speed of its own. WHY: what is worn lies on its wearer from the start,
 * and would be thrown off.
 */
function putOut(x, before, i, [ox, oy, oz], deep, rub, went) {
  x[i] += ox * deep; x[i + 1] += oy * deep; x[i + 2] += oz * deep;
  const bx = before[i], by = before[i + 1], bz = before[i + 2];
  let dx = x[i] - bx, dy = x[i + 1] - by, dz = x[i + 2] - bz;
  if (went) { dx -= went[0] * bx + went[3] * by + went[6] * bz + went[9] - bx; dy -= went[1] * bx + went[4] * by + went[7] * bz + went[10] - by; dz -= went[2] * bx + went[5] * by + went[8] * bz + went[11] - bz; }
  const off = dx * ox + dy * oy + dz * oz;
  dx -= off * ox; dy -= off * oy; dz -= off * oz;
  const along = Math.sqrt(dx * dx + dy * dy + dz * dz), k = along > rub * deep ? rub * deep / along : 1, given = Math.min(deep, Math.max(0, off));
  x[i] -= dx * k; x[i + 1] -= dy * k; x[i + 2] -= dz * k;
  before[i] += ox * given; before[i + 1] += oy * given; before[i + 2] += oz * given;
}

/**
 * One step on: `state` {x, v} is moved in place. `held` and `heldBefore` are where the held points are now and were, [x, y, z …];
 * `weight` the pull down; `wind` the air's own speed; `airy` how much the air takes it; `bends` 0 stiff … 1 limp; `calm` how soon it
 * rests; `keepsOut(u, was)` the shapes at a share u of the step, each {far(x, y, z), thick, out(x, y, z), went, near}, `went` the
 * twelve numbers it has moved by since the share `was`, `near` the points that may meet it (all of them when it does not say);
 * `floor` the height it lies on; `rub` how much what it lies on holds it: it slides where it is pulled along harder than that
 * share of how hard it is pressed on (Coulomb's law); `spread` how it is stretched (longIn).
 */
export function stepped(cloth, state, dt, { held, heldBefore, weight, wind, airy, bends, calm, keepsOut, floor, thick, rub, spread = AS_CUT }) {
  const { n, links, ties } = cloth, longs = cloth.cuts.map(([a, b]) => longIn(spread, a, b)), tied = ties.to.length && ties.to[0] >= 0 ? Float64Array.from(ties.to, (_, p) => longIn(spread, ties.way[p * 2], ties.way[p * 2 + 1])) : null, { x, v } = state, h = dt / SUBSTEPS, still = new Uint8Array(n), before = new Float64Array(n * 3), faces = facings(cloth, x), slower = Math.exp(-calm * h);
  cloth.held.forEach((p) => { still[p] = 1; });
  const give = [0, 2e-5 / (h * h) * bends, 4e-3 / (h * h) * bends];
  for (let s = 1; s <= SUBSTEPS; s++) {
    before.set(x);
    for (let p = 0; p < n; p++) {
      if (still[p]) continue;
      const i = p * 3, push = airy * h * ((wind[0] - v[i]) * faces[i] + (wind[1] - v[i + 1]) * faces[i + 1] + (wind[2] - v[i + 2]) * faces[i + 2]);
      v[i] = (v[i] + push * faces[i]) * slower; v[i + 1] = (v[i + 1] + push * faces[i + 1] - weight * h) * slower; v[i + 2] = (v[i + 2] + push * faces[i + 2]) * slower;
      x[i] += v[i] * h; x[i + 1] += v[i + 1] * h; x[i + 2] += v[i + 2] * h;
    }
    const u = s / SUBSTEPS;
    cloth.held.forEach((p, k) => { for (let r = 0; r < 3; r++) x[p * 3 + r] = heldBefore[k * 3 + r] + (held[k * 3 + r] - heldBefore[k * 3 + r]) * u; });
    for (let l = 0; l < links.a.length; l++) {
      const a = links.a[l], b = links.b[l], long = longs[links.cut[l]], kind = KINDS[links.cut[l]], wa = still[a] ? 0 : 1, wb = still[b] ? 0 : 1, w = wa + wb;
      if (!w) continue;
      const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-12, off = (d - long) / (w + give[kind]) / d;
      if (kind === 2 && d > long) continue;   // what keeps a fold open never pulls
      x[i] += dx * off * wa; x[i + 1] += dy * off * wa; x[i + 2] += dz * off * wa; x[j] -= dx * off * wb; x[j + 1] -= dy * off * wb; x[j + 2] -= dz * off * wb;
    }
    if (tied) for (let p = 0; p < n; p++) {
      if (still[p]) continue;
      const i = p * 3, j = ties.to[p] * 3, dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > tied[p]) { const k = tied[p] / d; x[i] = x[j] + dx * k; x[i + 1] = x[j + 1] + dy * k; x[i + 2] = x[j + 2] + dz * k; }
    }
    for (const shape of keepsOut(u, (s - 1) / SUBSTEPS)) {
      const some = shape.near, count = some ? some.length : n, off = shape.thick + thick;
      for (let k = 0; k < count; k++) {
        const p = some ? some[k] : k, i = p * 3;
        if (still[p]) continue;
        const deep = off - shape.far(x[i], x[i + 1], x[i + 2]);
        if (deep > 0) putOut(x, before, i, shape.out(x[i], x[i + 1], x[i + 2]), deep, rub, shape.went);
      }
    }
    for (let p = 0; p < n; p++) { const under = floor + thick - x[p * 3 + 1]; if (under > 0 && !still[p]) putOut(x, before, p * 3, UP, under, rub, null); }
    for (let i = 0; i < n * 3; i++) v[i] = (x[i] - before[i]) / h;
  }
}

/**
 * Where a cloth's points come to when its threads take the lengths `spread` now gives them and nothing else moves it: x, changed in
 * place. It lies on what it lies on all the while (`keepsOut`, `floor`, `thick`, as in a step). WHY apart from a step: threads that
 * are suddenly too short for themselves open like springs, and in a step that is speed.
 */
export function eased(cloth, x, dt, { held, bends, keepsOut, floor, thick, spread }) {
  stepped(cloth, { x, v: new Float64Array(x.length) }, dt, { held, heldBefore: held, weight: 0, wind: [0, 0, 0], airy: 0, bends, calm: 60, keepsOut, floor, thick, rub: 0.3, spread });
}
