/**
 * How far a point is from a surface made of many shapes melted into one: below 0 inside it, 0 on it, above 0 outside.
 *
 * Each shape is a block with round edges (a ball is one that is all edge, a rod one that is long: build.js), somewhere, some
 * size. Two shapes that come within `melt` of each other are joined by a smooth bridge, the way two drops of water join.
 * After Quilez's smooth minimum (iquilezles.org/articles/smin) and Hart's distance bound for a stretched shape, f / |f'|.
 */
import { inside, NOWHERE } from '../matrix.js';

/** The place that undoes a place: twelve numbers too. Null for one that is flattened to nothing. */
export function undone(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-18) return null;
  const k = [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det);
  return inside([...k, 0, 0, 0], [...NOWHERE.slice(0, 9), -m[9], -m[10], -m[11]]);
}

/** One solid's distance as a function of a point, about where the solid is in the skin's own space `m`. Null when it is flattened to nothing. */
export function distanceTo({ size, round }, m) {
  const back = undone(m);
  if (!back) return null;
  const [hx, hy, hz] = size.map((v) => Math.max(0, v / 2 - round)), [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11] = back;
  return (x, y, z) => {
    const px = b0 * x + b3 * y + b6 * z + b9, py = b1 * x + b4 * y + b7 * z + b10, pz = b2 * x + b5 * y + b8 * z + b11;
    const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy, qz = Math.abs(pz) - hz, ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0), out = Math.sqrt(ox * ox + oy * oy + oz * oz);
    let gx, gy, gz, d;
    if (out > 1e-9) { d = out - round; gx = ox / out; gy = oy / out; gz = oz / out; } else { d = Math.max(qx, qy, qz) - round; gx = qx >= qy && qx >= qz ? 1 : 0; gy = !gx && qy >= qz ? 1 : 0; gz = gx || gy ? 0 : 1; }
    if (px < 0) gx = -gx;
    if (py < 0) gy = -gy;
    if (pz < 0) gz = -gz;
    // the shape's own distance, told in the skin's space: a stretched shape's is as much longer as it is stretched that way
    return d / (Math.sqrt((b0 * gx + b1 * gy + b2 * gz) ** 2 + (b3 * gx + b4 * gy + b5 * gz) ** 2 + (b6 * gx + b7 * gy + b8 * gz) ** 2) || 1);
  };
}

/** Two distances as one, smooth where they are within `melt` of each other. */
export function melted(a, b, melt) {
  if (melt <= 0) return Math.min(a, b);
  const h = Math.max(melt - Math.abs(a - b), 0) / melt;
  return Math.min(a, b) - h * h * melt / 4;
}

/** The whole surface's distance: `shapes` are [{far, melt}], each one's distance and how far it melts into those before it. */
export const fieldOf = (shapes) => (x, y, z) => { let d = Infinity; for (const s of shapes) d = d === Infinity ? s.far(x, y, z) : melted(d, s.far(x, y, z), s.melt); return d; };

/** Which way is out at a point: the field's slope, a unit vector. */
export function outAt(field, x, y, z, e) {
  const gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
  return [gx / l, gy / l, gz / l];
}
