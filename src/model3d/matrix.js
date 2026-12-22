/**
 * Placing things: a place, a turn and a size as twelve numbers, the three axes and the origin, each [x, y, z] in turn.
 *
 * A turn is [x, y, z] in degrees and is read as a body is: y first (which way it faces), then x (it nods forward), then z
 * (it tips to its own side). The space is the scene's: y up, +z towards the viewer.
 */
const DEG = Math.PI / 180;

export const NOWHERE = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);

/** The twelve numbers of a place, a turn in degrees and a size (one number, or three). */
export function placed([x, y, z] = [0, 0, 0], [tx, ty, tz] = [0, 0, 0], grow = 1) {
  const [gx, gy, gz] = typeof grow === 'number' ? [grow, grow, grow] : grow;
  const cx = Math.cos(tx * DEG), sx = Math.sin(tx * DEG), cy = Math.cos(ty * DEG), sy = Math.sin(ty * DEG), cz = Math.cos(tz * DEG), sz = Math.sin(tz * DEG);
  return [
    (cy * cz + sy * sx * sz) * gx, cx * sz * gx, (-sy * cz + cy * sx * sz) * gx,
    (-cy * sz + sy * sx * cz) * gy, cx * cz * gy, (sy * sz + cy * sx * cz) * gy,
    sy * cx * gz, -sx * gz, cy * cx * gz,
    x, y, z,
  ];
}

/** How much a thing of one size, [w, h, d], is stretched each way to be another. A way it has no size in is left as it is. */
export const stretchOf = (wanted, own) => wanted.map((v, i) => (own[i] > 0 ? v / own[i] : 1));

/** b inside a. */
export function inside(a, b) {
  const out = new Array(12);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) out[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2] + (c === 3 ? a[9 + r] : 0);
  return out;
}

/** Where a point of m's own space is outside it. */
export const pointIn = (m, [x, y, z]) => [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]];
/** A direction of m's own space, outside it. */
export const wayIn = (m, [x, y, z]) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];

const unit = (v) => { const l = Math.hypot(...v); return l > 1e-12 ? v.map((n) => n / l) : null; };
const across = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The place of a thing that runs from a to b: its y goes along, its front stays as near `front` as it can, its origin is a. `grow` sizes [across, along, front]. */
export function alongFrom(a, b, front = [0, 0, 1], grow = [1, 1, 1]) {
  const y = unit(b.map((v, i) => v - a[i])) ?? [0, 1, 0], x = unit(across(y, front)) ?? unit(across(y, [1, 0, 0])) ?? unit(across(y, [0, 1, 0])), z = across(x, y);
  return [...x.map((v) => v * grow[0]), ...y.map((v) => v * grow[1]), ...z.map((v) => v * grow[2]), ...a];
}
