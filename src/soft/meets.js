/**
 * How a cloth is kept out of what it meets: its points, and then the faces between them.
 *
 * WHY the faces: a table's edge comes up between two points that are both well outside it, and a rail or a pole thinner than the
 * gap between them goes through the cloth and meets neither. So the deepest place on each face is found on the shape's own
 * distance and put out, and takes the face's corners with it: after Macklin and others, "Local Optimization for Robust Signed
 * Distance Field Collision" (2020). Where two things have pressed on the cloth with no room for it between them, only its points are.
 */

/** From a face's middle, how many times it is gone down along a line, and how many places on a line are looked at between its ends. */
const LINES = 3, LOOKS = 3;
/** How much nearer than its points a face may come, of half the cloth's depth. */
const NEARER = 0.75;
/** How many times the faces that touch one shape settle among themselves what they want of their corners. */
const ROUNDS = 6;
/**
 * A point that is `deep` in something, put on it: `o` is the way out, `went` how what it lies on moved. It is held back along it by
 * `rub` of how deep it was, and being put out gives it no speed of its own. WHY: what is worn lies on its wearer from the start,
 * and would be thrown off.
 */
export function putOut(x, before, i, [ox, oy, oz], deep, rub, went) {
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

/** Somewhere to work in, for a cloth of n points: `from` where each would be had it only gone with a shape, `gone` how far it is from there (Infinity: held in the shape or on it), `hung` where it is before its faces move it; and a place on one face, by its corners' shares. */
export const roomFor = (n) => ({ from: new Float64Array(n * 3), gone: new Float64Array(n), hung: new Float64Array(n * 3), one: new Float64Array(3), at: new Float64Array(3), share: new Float64Array(4), corners: new Float64Array(12) });

/** Whether nothing of a face comes nearer than `want` to a shape that is `f` away at a place on it, and more so towards `way`. A shape with no hollows is on the far side of the plane there. */
function isClear(f, way, at, c, want) {
  if (f < want) return false;
  const px = at[0], py = at[1], pz = at[2];
  let least = 0;
  for (let k = 0; k < 12; k += 3) least = Math.min(least, way[0] * (c[k] - px) + way[1] * (c[k + 1] - py) + way[2] * (c[k + 2] - pz));
  return f + least >= want;
}

/** The place u across and v along a face, 0 … 1, put in `at`, with the shares its corners have in it. */
function placeOn(u, v, { corners: c, share, at }) {
  share[0] = (1 - u) * v; share[1] = u * v; share[2] = u * (1 - v); share[3] = (1 - u) * (1 - v);   // as cloth.js · clothOf goes round one
  for (let r = 0; r < 3; r++) at[r] = share[0] * c[r] + share[1] * c[3 + r] + share[2] * c[6 + r] + share[3] * c[9 + r];
}

/**
 * How far out the deepest place of a face is, left in `at` with its corners' `share`s and the way out in `one`; `want` or more when
 * all of it is that far out. From the middle it goes down along a line, to where the lines its ends begin with meet, and from there
 * along another. WHY that is enough: how far it is to a shape with no hollows has one lowest place on a face, and turns once along a line.
 */
export function deepestOn(far, room, want) {
  const { corners: c, at, one } = room;
  let u = 0.5, v = 0.5, f;
  const look = (a, b) => { placeOn(a, b, room); return far(at[0], at[1], at[2], one); };
  f = look(u, v);
  for (let line = 0; line < LINES; line++) {
    if (isClear(f, one, at, c, want)) return want;
    if (f <= 0) return f;
    // which way over the face it comes nearer the fastest, kept on the face
    let across = 0, along = 0, uu = 0, uv = 0, vv = 0;
    for (let r = 0; r < 3; r++) { const pu = v * (c[3 + r] - c[r]) + (1 - v) * (c[6 + r] - c[9 + r]), pv = (1 - u) * (c[r] - c[9 + r]) + u * (c[3 + r] - c[6 + r]); across += one[r] * pu; along += one[r] * pv; uu += pu * pu; uv += pu * pv; vv += pv * pv; }
    const det = uu * vv - uv * uv;
    if (!(det > uu * vv * 1e-6)) return f;   // a face folded to a line
    let du = (uv * along - vv * across) / det, dv = (uv * across - uu * along) / det;
    if ((u <= 0 && du < 0) || (u >= 1 && du > 0)) { du = 0; dv = -along / vv; }
    if ((v <= 0 && dv < 0) || (v >= 1 && dv > 0)) { dv = 0; du = (u <= 0 && across > 0) || (u >= 1 && across < 0) ? 0 : -across / uu; }
    if (-(across * du + along * dv) < 1e-4) return f;   // it lies along the shape there
    const ends = Math.min(du > 0 ? (1 - u) / du : du < 0 ? -u / du : Infinity, dv > 0 ? (1 - v) / dv : dv < 0 ? -v / dv : Infinity), [x0, y0, z0] = at;
    let from = 0, to = 1, a = f, b = look(u + du * ends, v + dv * ends);
    const dx = at[0] - x0, dy = at[1] - y0, dz = at[2] - z0, slope = () => one[0] * dx + one[1] * dy + one[2] * dz;
    let as = (across * du + along * dv) * ends, bs = slope(), t = 1; f = b;
    for (let k = 0; k < LOOKS && bs > 0 && as < 0; k++) {
      t = Math.min(to, Math.max(from, (b - a + as * from - bs * to) / (as - bs)));
      const least = a + as * (t - from);
      f = look(u + du * ends * t, v + dv * ends * t);
      const s = slope();
      if (f <= 0 || f - least < want * 0.1) break;
      if (s < 0) { from = t; a = f; as = s; } else { to = t; b = f; bs = s; }
    }
    u = Math.min(1, Math.max(0, u + du * ends * t)); v = Math.min(1, Math.max(0, v + dv * ends * t));
  }
  return f;
}

/** Whether any of a face's corners is in a shape. */
const isIn = (far, c) => { for (let k = 0; k < 12; k += 3) if (far(c[k], c[k + 1], c[k + 2]) < 0) return true; return false; };

/**
 * Where faces are, or may come to be, too near a shape: [{q: the face, on: its corners, share, all, way, base, at}], a face being
 * `base` + `way` · its place out of it there, and `at` that place. How near it is, and on which side, is asked where it stood as the
 * step began, gone along with the shape. WHY: a whole cloth hangs from the few points round a pole's tip, and pulls them past it in
 * one step; from in there the nearest way out is sideways. A face that hangs from a point held in the shape or on it is let be: a
 * curtain comes through the roof it is held on top of. So is one with a corner in the shape, which would be folded between corners
 * that are put out other ways.
 */
function touching({ faces: corner }, { x, start, still, room }, { far, went, near, faces }, want) {
  const { from, gone, one, share, corners } = room, found = [];
  for (let k = 0; k < near.length; k++) {
    const i = near[k] * 3, a = start[i], b = start[i + 1], c = start[i + 2];
    for (let r = 0; r < 3; r++) from[i + r] = went ? went[r] * a + went[3 + r] * b + went[6 + r] * c + went[9 + r] : start[i + r];
    gone[near[k]] = Math.sqrt((x[i] - from[i]) ** 2 + (x[i + 1] - from[i + 1]) ** 2 + (x[i + 2] - from[i + 2]) ** 2);
    if (still[near[k]] && far(from[i], from[i + 1], from[i + 2], one) < want) gone[near[k]] = Infinity;
  }
  for (let k = 0; k < faces.length; k++) {
    const q = faces[k];
    let reach = 0;
    for (let c = 0; c < 4; c++) { const p = corner[q + c]; reach = Math.max(reach, gone[p]); corners[c * 3] = from[p * 3]; corners[c * 3 + 1] = from[p * 3 + 1]; corners[c * 3 + 2] = from[p * 3 + 2]; }
    if (reach === Infinity) continue;
    reach += want;
    const out = deepestOn(far, room, reach);
    if (out >= reach) continue;
    if (out < 0 && isIn(far, corners)) continue;
    let base = out, all = 0;
    for (let c = 0; c < 4; c++) { all += share[c] * share[c]; for (let r = 0; r < 3; r++) base -= share[c] * one[r] * corners[c * 3 + r]; }
    found.push({ on: [corner[q], corner[q + 1], corner[q + 2], corner[q + 3]], share: [...share], all, way: [...one], base, q, at: [...room.at] });
  }
  return found;
}

/**
 * Marks in `pressed` the points of the faces that two shapes press on from either side with less room between them than the cloth
 * takes: `met` is what touching found for each shape, and the room is asked from where the one comes nearest to the face to the
 * other. WHY such faces are let be: no place is right for them, and put out of the one and then the other the cloth is flung. WHY
 * from then on: let be, a face goes where nothing presses on it, and would be caught and let go for ever.
 */
function pressedOn({ thick, pressed, room: { one } }, shapes, met) {
  const by = new Map();
  met.forEach((faces, k) => { for (const face of faces) by.has(face.q) ? by.get(face.q).push([k, face]) : by.set(face.q, [[k, face]]); });
  if (by.size) shapes.forEach((other, k) => {
    for (const q of other.faces) for (const [mine, { at: [x, y, z], way, on }] of by.get(q) ?? []) {
      if (mine === k || on.every((p) => pressed[p])) continue;
      const off = other.far(x, y, z, one);
      if (way[0] * one[0] + way[1] * one[1] + way[2] * one[2] >= 0) continue;   // one that lies on the other puts it out the same way
      if (shapes[mine].far(x - one[0] * off, y - one[1] * off, z - one[2] * off, one) < shapes[mine].thick + other.thick + 2 * thick) for (const p of on) pressed[p] = 1;
    }
  });
}

/**
 * A cloth put out of what it meets, `shapes` of {far(x, y, z, way), thick, went, near, faces} (cloth.js · stepped): its points, `thick`
 * off each, half the cloth's own depth, and then its faces, let come nearer so that they may lie across what is round as cloth does.
 * A face that hangs from a point two things have pressed on is let be.
 */
export function keptOut(cloth, step, shapes) {
  const { x, before, still, thick, rub, room: { one } } = step;
  for (const { near, far, went, thick: own } of shapes) for (let k = 0; k < near.length; k++) {
    const p = near[k], i = p * 3, deep = own + thick - far(x[i], x[i + 1], x[i + 2], one);
    if (deep > 0 && !still[p]) putOut(x, before, i, one, deep, rub, went);
  }
  const met = shapes.map((shape) => touching(cloth, step, shape, shape.thick + thick * NEARER)), { pressed } = step;
  if (shapes.length > 1) pressedOn(step, shapes, met);
  shapes.forEach((shape, k) => settled(step, shape, met[k].filter(({ on }) => !on.some((p) => pressed[p]))));
}

/**
 * The faces that touch one shape, put out of it. What they want of their corners is settled among them first, to and fro, and then
 * each point is moved once. WHY: a face put out by itself leans on the last one, always the same way, and a cloth that lies still by
 * rubbing would creep and slip for ever.
 */
function settled({ x, before, still, thick, rub, room: { hung } }, { near, went, thick: own }, met) {
  if (!met.length) return;
  const want = own + thick * NEARER;
  for (let k = 0; k < near.length; k++) { const i = near[k] * 3; hung[i] = x[i]; hung[i + 1] = x[i + 1]; hung[i + 2] = x[i + 2]; }
  for (let round = 0; round < ROUNDS; round++) for (let k = 0; k < met.length; k++) {
    const { on, share, all, way, base } = met[round % 2 ? met.length - 1 - k : k];
    let short = want - base;
    for (let c = 0; c < 4; c++) { const i = on[c] * 3; short -= share[c] * (way[0] * x[i] + way[1] * x[i + 1] + way[2] * x[i + 2]); }
    if (short > 0) for (let c = 0; c < 4; c++) { const i = on[c] * 3, w = short * share[c] / all; if (!still[on[c]]) { x[i] += way[0] * w; x[i + 1] += way[1] * w; x[i + 2] += way[2] * w; } }
  }
  for (let k = 0; k < near.length; k++) {
    const i = near[k] * 3, dx = x[i] - hung[i], dy = x[i + 1] - hung[i + 1], dz = x[i + 2] - hung[i + 2], deep = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!(deep > 0)) continue;
    x[i] = hung[i]; x[i + 1] = hung[i + 1]; x[i + 2] = hung[i + 2];
    putOut(x, before, i, [dx / deep, dy / deep, dz / deep], deep, rub, went);
  }
}
