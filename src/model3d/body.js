/**
 * A body on arms and legs: where each limb's pieces are, from the acting's numbers and the ground it stands on.
 *
 * A model says where its limbs start and how long they are; the pieces are parts named for what they are ('arm left upper',
 * 'arm left lower', 'hand left', 'leg left upper', 'leg left lower', 'foot left', and the same on the right), each drawn from
 * its own joint at [0, 0, 0] along +y to the next. This moves them. Its left is the viewer's right when it faces the viewer.
 *
 * WHY the feet are not part of the body: a body that breathes, dips as it lands or leans keeps its feet where they stand, and
 * the knees take it up. In the air there is no ground, so the feet hang from the body.
 */
import { alongFrom, inside, placed, pointIn, wayIn } from './matrix.js';

const DEG = Math.PI / 180, SIDES = Object.freeze({ left: 1, right: -1 });
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const plus = (...list) => [0, 1, 2].map((i) => list.reduce((n, [k, v]) => n + k * v[i], 0));

/** An arm's two pieces in the body's own space: {elbow, wrist, front} from its angles. `twist` 0 bends the elbow forward, 90 out and up. */
export function armAt({ at, long }, side, { raise, out, bend, twist = 0 }) {
  const s = SIDES[side], sin = (d) => Math.sin(d * DEG), cos = (d) => Math.cos(d * DEG);
  const hang = [0, -cos(raise), sin(raise)], ahead = [0, sin(raise), cos(raise)], aside = [s, 0, 0];
  const upper = plus([cos(out), hang], [sin(out), aside]), away = plus([-sin(out), hang], [cos(out), aside]);
  const flex = plus([cos(twist), ahead], [sin(twist), away]), third = plus([-sin(twist), ahead], [cos(twist), away]);
  const lower = plus([cos(bend), upper], [sin(bend), flex]), from = [at[0] * s, at[1], at[2]];
  const elbow = plus([1, from], [long[0], upper]), wrist = plus([1, elbow], [long[1], lower]);
  return { shoulder: from, elbow, wrist, tip: plus([1, wrist], [1, lower]), front: ahead, palm: plus([-cos(twist) * sin(bend), upper], [cos(twist) * cos(bend), flex], [-sin(twist), third]) };
}

/** Where a knee goes between a hip and an ankle, bending towards `front`; a leg that cannot reach is straight. */
export function kneeAt(hip, ankle, [a, b], front) {
  const way = ankle.map((v, i) => v - hip[i]), d = Math.hypot(...way);
  if (d < 1e-9) return [...hip];
  const u = way.map((v) => v / d), along = Math.max(0, Math.min(d, (a * a - b * b + d * d) / (2 * d))), off = d >= a + b ? 0 : Math.sqrt(Math.max(0, a * a - along * along));
  const dot = front.reduce((n, v, i) => n + v * u[i], 0), w = front.map((v, i) => v - dot * u[i]), l = Math.hypot(...w) || 1;
  return hip.map((v, i) => v + u[i] * along + w[i] / l * off);
}

/**
 * The places of every limb piece in the scene, by the piece's name: {m}. `root` is the body's place, `ground` where it stands
 * (its foot and the way it faces, nothing else), `out` how far its limbs are out (0 folded away … 1), `air` 0 on the ground … 1 off it.
 */
export function limbsAt(body, { root, ground, arms, out = 1, air = 0, size = 1 }) {
  const places = {}, front = wayIn(root, [0, 0, 1]), k = Math.max(1e-4, out);
  for (const side of ['left', 'right']) {
    const s = SIDES[side];
    if (body.arms) {
      const a = armAt(body.arms, side, arms[side]), fold = (p) => pointIn(root, mix(a.shoulder, p, k)), S = fold(a.shoulder), E = fold(a.elbow), W = fold(a.wrist);
      places[`arm ${side} upper`] = alongFrom(S, E, wayIn(root, a.front), [k * size, k * size, k * size]);
      places[`arm ${side} lower`] = alongFrom(E, W, wayIn(root, a.palm), [k * size, k * size, k * size]);
      places[`hand ${side}`] = alongFrom(W, fold(a.tip), wayIn(root, a.palm), [k * size, k * size, k * size]);
    }
    if (body.legs) {
      const { at, long, foot } = body.legs, hipIn = [at[0] * s, at[1], at[2]], hip = pointIn(root, hipIn), reach = (long[0] + long[1]) * size;
      const stand = pointIn(ground, [foot[0] * s, foot[1], foot[2] + s * 0.02 * long[0]]), hang = pointIn(root, [hipIn[0] + s * 0.12 * long[0], hipIn[1] - (long[0] + long[1]) * 0.9, hipIn[2] + long[0] * (0.28 + 0.12 * s)]);
      const ankle = mix(hip, mix(stand, hang, air), k), way = Math.hypot(...ankle.map((v, i) => v - hip[i])), knee = kneeAt(hip, ankle, long.map((v) => v * size * Math.max(k, way / reach)), front);
      const thigh = Math.hypot(...knee.map((v, i) => v - hip[i])) / (long[0] * size), shin = Math.hypot(...ankle.map((v, i) => v - knee[i])) / (long[1] * size);
      places[`leg ${side} upper`] = alongFrom(hip, knee, front, [k * size, thigh * size, k * size]);
      places[`leg ${side} lower`] = alongFrom(knee, ankle, front, [k * size, shin * size, k * size]);
      // on the ground a foot lies as the ground does; in the air it hangs, toes down
      const flat = inside([...ground.slice(0, 9), ...ankle], placed([0, 0, 0], [0, s * (body.legs.toes ?? 8), 0], k)), loose = inside([...root.slice(0, 9), ...ankle], placed([0, 0, 0], [32, s * (body.legs.toes ?? 8), 0], k));
      places[`foot ${side}`] = air <= 0 ? flat : air >= 1 ? loose : inside([...mix(flat.slice(0, 9), loose.slice(0, 9), air), ...ankle], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
    }
  }
  return places;
}
