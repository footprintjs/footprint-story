/**
 * A part that hangs loose from its joint: a tail, an ear, a plait. Its far end follows where the part would be, late, and
 * swings past it, like a weight on a spring; the part is turned about its joint to point at it.
 *
 * Said by how it looks: `swings` times a second, how soon it is `calm` (0 swings on for ever, 1 does not swing past), and how
 * far its weight pulls it down when it is held level (`sags`, a share of its length). WHY the length is kept: what is loose
 * turns, it does not stretch.
 */
const TAU = Math.PI * 2;

/** The far end's place and speed after `dt`: `to` is where it would be, `from` the joint, `long` how far apart they stay. `state` {x, v} is moved in place. */
export function swung(state, dt, { to, from, long, swings, calm, sags }) {
  const { x, v } = state, w = TAU * swings, pull = w * w, slow = 2 * calm * w;
  // the spring worked out where it will be (backward Euler), so a stiff one never shakes itself apart
  const k = 1 / (1 + dt * slow + dt * dt * pull);
  for (let r = 0; r < 3; r++) { v[r] = (v[r] + dt * (pull * (to[r] - x[r]) - (r === 1 ? pull * sags * long : 0))) * k; x[r] += v[r] * dt; }
  const d = [0, 1, 2].map((r) => x[r] - from[r]), l = Math.hypot(...d) || 1, along = d.reduce((n, a, r) => n + a * v[r], 0) / (l * l);
  for (let r = 0; r < 3; r++) { x[r] = from[r] + d[r] / l * long; v[r] -= d[r] * along; }
}

/** The place `m` turned about its own zero, the shortest way, so that what was towards `a` is towards `b` (both seen from there). */
export function turnedTo(m, a, b) {
  const la = Math.hypot(...a), lb = Math.hypot(...b);
  if (!(la > 0 && lb > 0)) return m;   // no way to turn from, or none to turn to
  const [ax, ay, az] = a.map((c) => c / la), [bx, by, bz] = b.map((c) => c / lb), c = ax * bx + ay * by + az * bz;
  if (c > 1 - 1e-12) return m;
  if (c < -0.9999) return m;   // straight back on itself: no way round is the shorter
  const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = 1 / (1 + c);
  const R = [c + x * x * k, z + x * y * k, -y + x * z * k, -z + x * y * k, c + y * y * k, x + y * z * k, y + x * z * k, -x + y * z * k, c + z * z * k];
  const out = new Array(12);
  for (let col = 0; col < 3; col++) for (let r = 0; r < 3; r++) out[col * 3 + r] = R[r] * m[col * 3] + R[3 + r] * m[col * 3 + 1] + R[6 + r] * m[col * 3 + 2];
  out[9] = m[9]; out[10] = m[10]; out[11] = m[11];
  return out;
}
