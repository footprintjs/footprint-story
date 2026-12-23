/**
 * How far a point is from a surface made of many shapes melted into one: below 0 inside it, 0 on it, above 0 outside.
 *
 * Each shape says how far a point is in its own space (`own`: a block's here, a turned one's in round.js) and which way that
 * grows; here that is told in the skin's space. Two shapes that come within `melt` of each other are joined by a smooth bridge,
 * the way two drops of water join. After Quilez's smooth minimum (iquilezles.org/articles/smin) and Hart's distance bound for a
 * stretched shape, f / |f'|.
 */
import { NOWHERE, inside } from '../matrix.js';

/** How flat a place may be against its other two ways and still be undone. */
const FLAT = 1e-9;

/** The place that undoes a place: twelve numbers too. Null for one that is flattened to nothing, whatever its size. */
export function undone(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  const [x, y, z] = [Math.hypot(a, b, c), Math.hypot(d, e, f), Math.hypot(g, h, i)], most = Math.max(x, y, z);
  if (!(Math.min(x, y, z) > most * FLAT) || !(Math.abs(det / x / y / z) > FLAT)) return null;
  const k = [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det);
  return inside([...k, 0, 0, 0], [...NOWHERE.slice(0, 9), -m[9], -m[10], -m[11]]);
}

/** The most a place stretches anything, over all ways: the root of the largest eigenvalue of MᵀM. The least is one over the most of what undoes it. */
export function mostStretch(m) {
  const dot = (i, j) => m[i] * m[j] + m[i + 1] * m[j + 1] + m[i + 2] * m[j + 2], xx = dot(0, 0), yy = dot(3, 3), zz = dot(6, 6), xy = dot(0, 3), xz = dot(0, 6), yz = dot(3, 6);
  const mid = (xx + yy + zz) / 3, p = Math.sqrt(((xx - mid) ** 2 + (yy - mid) ** 2 + (zz - mid) ** 2 + 2 * (xy * xy + xz * xz + yz * yz)) / 6);
  if (p < mid * 1e-12) return Math.sqrt(mid);
  const [a, b, c] = [xx - mid, yy - mid, zz - mid].map((v) => v / p), [d, e, f] = [xy, xz, yz].map((v) => v / p), half = (a * (b * c - f * f) - d * (d * c - f * e) + e * (d * f - b * e)) / 2;
  return Math.sqrt(mid + 2 * p * Math.cos(Math.acos(Math.max(-1, Math.min(1, half))) / 3));
}

/** A block's own distance: `slope` is given which way it grows, a unit vector. `by` is how far each of its ways will be stretched: inside it, the nearest side is told by that. */
export function ownBlock({ size, round }, [bx, by, bz] = [1, 1, 1]) {
  const [hx, hy, hz] = size.map((v) => Math.max(0, v / 2 - round));
  return (x, y, z, slope) => {
    const qx = Math.abs(x) - hx, qy = Math.abs(y) - hy, qz = Math.abs(z) - hz, ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0), out = Math.sqrt(ox * ox + oy * oy + oz * oz);
    let gx, gy, gz, d;
    if (out > 1e-9) { d = out - round; gx = ox / out; gy = oy / out; gz = oz / out; } else { const kx = qx * bx, ky = qy * by, kz = qz * bz; gx = kx >= ky && kx >= kz ? 1 : 0; gy = !gx && ky >= kz ? 1 : 0; gz = gx || gy ? 0 : 1; d = (gx ? qx : gy ? qy : qz) - round; }
    slope[0] = x < 0 ? -gx : gx; slope[1] = y < 0 ? -gy : gy; slope[2] = z < 0 ? -gz : gz;
    return d;
  };
}

/**
 * A shape's distance as functions of a point, about where it stands in the skin's own space `m`; null when it is flattened to
 * nothing. `far` is told by how steep it is there, so a shape stretched one way is as thick as it is drawn; given a `way`, it
 * says there which way is out, a unit vector. WHY worked out and not felt for from six sides: it is asked at every point. `sure` is never
 * more than the real distance, in or out: what may be left out is known by it. `uneven` is how many times `sure` it can be.
 */
export function distanceTo(own, m) {
  const back = undone(m);
  if (!back) return null;
  const [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11] = back, g = new Float64Array(3), least = 0.999999 / mostStretch(back), most = mostStretch(m) * 1.000001;
  const at = (x, y, z) => own(b0 * x + b3 * y + b6 * z + b9, b1 * x + b4 * y + b7 * z + b10, b2 * x + b5 * y + b8 * z + b11, g);
  return {
    far(x, y, z, way) {
      const d = at(x, y, z), wx = b0 * g[0] + b1 * g[1] + b2 * g[2], wy = b3 * g[0] + b4 * g[1] + b5 * g[2], wz = b6 * g[0] + b7 * g[1] + b8 * g[2], steep = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
      if (way) { way[0] = wx / steep; way[1] = wy / steep; way[2] = wz / steep; }
      return d / steep;
    },
    sure: (x, y, z) => at(x, y, z) * least, uneven: most / least,
  };
}

/** Two distances as one, smooth where they are within `melt` of each other. */
export function melted(a, b, melt) {
  if (melt <= 0) return Math.min(a, b);
  const h = Math.max(melt - Math.abs(a - b), 0) / melt;
  return Math.min(a, b) - h * h * melt / 4;
}

/** The whole surface's distance, and its slope into `way` when that is given: `shapes` are [{far, melt}], each one's distance and how far it melts into those before it. */
export function fieldOf(shapes) {
  const own = new Float64Array(3), [first, ...rest] = shapes;
  return (x, y, z, way) => {
    let d = first.far(x, y, z, way);
    for (const s of rest) {
      const e = s.far(x, y, z, way && own);
      if (way) {
        // the slope of melted(): the nearer one's, turned towards the other's by as much as they have run together
        const h = s.melt > 0 ? Math.max(s.melt - Math.abs(d - e), 0) / s.melt / 2 : 0, k = e < d ? 1 - h : h;
        for (let r = 0; r < 3; r++) way[r] += (own[r] - way[r]) * k;
      }
      d = melted(d, e, s.melt);
    }
    return d;
  };
}

/** Which way is out at a point of a field: a unit vector. */
export function outAt(field, x, y, z) {
  const way = [0, 0, 0];
  field(x, y, z, way);
  const l = Math.sqrt(way[0] * way[0] + way[1] * way[1] + way[2] * way[2]) || 1;
  return way.map((v) => v / l);
}
