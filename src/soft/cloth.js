/**
 * A sheet of cloth: points in rows, each held to the ones about it, that hangs, swings and lies on what it meets.
 *
 * Small steps of extended position-based dynamics: Macklin, Müller and Chentanez, "XPBD" (2016), and Macklin and others,
 * "Small Steps in Physics Simulation" (2019). WHY these: it never blows up however stiff the cloth is or however fast its
 * wearer turns, and one pass over plain arrays is quick enough to work out a whole film before it is drawn.
 *
 * It knows nothing of who wears it: a step is told where the held points are, which way things weigh, how the air moves, and
 * what to keep out of. The same steps give the same cloth on every machine.
 */
const SUBSTEPS = 10;

/** The cloth as it is cut: {n, across, down, links, faces, held, place(p)}, its rows from the top down, facing +z, its middle at zero. */
export function clothOf({ size: [w, h], across, down, held }) {
  const at = (i, j) => j * across + i, links = [], dx = w / (across - 1), dy = h / (down - 1), slant = Math.hypot(dx, dy);
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    if (i + 1 < across) links.push([at(i, j), at(i + 1, j), dx, 0]);
    if (j + 1 < down) links.push([at(i, j), at(i, j + 1), dy, 0]);
    if (i + 1 < across && j + 1 < down) links.push([at(i, j), at(i + 1, j + 1), slant, 1], [at(i + 1, j), at(i, j + 1), slant, 1]);
    if (i + 2 < across) links.push([at(i, j), at(i + 2, j), dx * 2, 2]);
    if (j + 2 < down) links.push([at(i, j), at(i, j + 2), dy * 2, 2]);
  }
  const faces = [];
  for (let j = 0; j + 1 < down; j++) for (let i = 0; i + 1 < across; i++) faces.push(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j));
  const flat = Array.from({ length: across * down }, (_, p) => [(p % across) * dx - w / 2, h / 2 - Math.floor(p / across) * dy, 0]);
  return { n: across * down, across, down, faces, flat, held: Int32Array.from(held), links: { a: Int32Array.from(links, (l) => l[0]), b: Int32Array.from(links, (l) => l[1]), long: Float64Array.from(links, (l) => l[2]), kind: Uint8Array.from(links, (l) => l[3]) } };
}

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

/** A point that lies on something held back by as much as `most`, along it and not off it; `went` is how what it lies on moved. */
function slowed(x, before, i, ox, oy, oz, most, went) {
  const bx = before[i], by = before[i + 1], bz = before[i + 2];
  let dx = x[i] - bx, dy = x[i + 1] - by, dz = x[i + 2] - bz;
  if (went) { dx -= went[0] * bx + went[3] * by + went[6] * bz + went[9] - bx; dy -= went[1] * bx + went[4] * by + went[7] * bz + went[10] - by; dz -= went[2] * bx + went[5] * by + went[8] * bz + went[11] - bz; }
  const off = dx * ox + dy * oy + dz * oz;
  dx -= off * ox; dy -= off * oy; dz -= off * oz;
  const along = Math.sqrt(dx * dx + dy * dy + dz * dz), k = along > most ? most / along : 1;
  x[i] -= dx * k; x[i + 1] -= dy * k; x[i + 2] -= dz * k;
}

/**
 * One step on: `state` {x, v} is moved in place. `held` and `heldBefore` are where the held points are now and were, [x, y, z …];
 * `weight` the pull down; `wind` the air's own speed; `airy` how much the air takes it; `bends` 0 stiff … 1 limp; `calm` how soon it
 * rests; `keepsOut(u, was)` the shapes at a share u of the step, each {far(x, y, z), thick, out(x, y, z), went}, `went` the twelve
 * numbers it has moved by since the share `was`; `floor` the height it lies on; `rub` how much what it lies on holds it: it
 * slides where it is pulled along harder than that share of how hard it is pressed on (Coulomb's law).
 */
export function stepped(cloth, state, dt, { held, heldBefore, weight, wind, airy, bends, calm, keepsOut, floor, thick, rub }) {
  const { n, links } = cloth, { x, v } = state, h = dt / SUBSTEPS, still = new Uint8Array(n), before = new Float64Array(n * 3), faces = facings(cloth, x), slower = Math.exp(-calm * h);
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
    for (let l = 0; l < links.long.length; l++) {
      const a = links.a[l], b = links.b[l], wa = still[a] ? 0 : 1, wb = still[b] ? 0 : 1, w = wa + wb;
      if (!w) continue;
      const i = a * 3, j = b * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-12, off = (d - links.long[l]) / (w + give[links.kind[l]]) / d;
      if (links.kind[l] === 2 && d > links.long[l]) continue;   // what keeps a fold open never pulls
      x[i] += dx * off * wa; x[i + 1] += dy * off * wa; x[i + 2] += dz * off * wa; x[j] -= dx * off * wb; x[j + 1] -= dy * off * wb; x[j + 2] -= dz * off * wb;
    }
    const shapes = keepsOut(u, (s - 1) / SUBSTEPS);
    for (let p = 0; p < n; p++) {
      if (still[p]) continue;
      const i = p * 3;
      for (const shape of shapes) {
        const deep = shape.thick + thick - shape.far(x[i], x[i + 1], x[i + 2]);
        if (deep <= 0) continue;
        const [ox, oy, oz] = shape.out(x[i], x[i + 1], x[i + 2]);
        x[i] += ox * deep; x[i + 1] += oy * deep; x[i + 2] += oz * deep; slowed(x, before, i, ox, oy, oz, rub * deep, shape.went);
      }
      const under = floor + thick - x[i + 1];
      if (under > 0) { x[i + 1] += under; slowed(x, before, i, 0, 1, 0, rub * under, null); }
    }
    for (let i = 0; i < n * 3; i++) v[i] = (x[i] - before[i]) / h;
  }
}
