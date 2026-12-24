/**
 * A mouth: two lips, each a row of balls from corner to corner, and what is seen when they part, a dark inside and teeth in strips that go with the lips.
 * `u` is across it, −1 … 1; `s` is 1 for the upper lip and −1 for the lower.
 */
const MIDDLE = 6.1, HALF = 2.7, ACROSS = 12, STRIPS = 11, SHUT = 0.36;
/** A smile shows teeth only when it is more than this much of one: lips that part by a hair show white specks. */
const PARTS = 0.45;
const round = (u) => Math.sqrt(Math.max(0, 1 - u * u)), wide = (u) => round(u) ** 1.5;
/** Where a lip's middle line is at rest: closed, the upper one dipping in its middle, the corners a little up. */
const place = (u, s) => [HALF * u, MIDDLE + s * SHUT * round(u) - (s > 0 ? 0.12 * Math.max(0, 1 - Math.abs(u) * 3.5) : 0) + 0.42 * u * u];
/** How far each dial takes it. */
const goes = (u, s) => { const k = round(u), o = wide(u); return {
  grin: [1.35 * u, 1.75 * u * u - 0.35], frown: [0.1 * u, -1.55 * u * u + 0.5], open: [-0.35 * u, s < 0 ? -2.6 * o : 0.5 * o], talk: [-0.2 * u, s < 0 ? -1.5 * o : 0.25 * o],
  press: [0.25 * u, 0.1 - s * 0.14 * k, -0.35], pout: [-0.45 * u, 0.25 * k, 0.25], round: [-0.95 * u, (s < 0 ? -4.5 : 2) * (k - o), 0.2], stretch: [0.75 * u, -0.25 * u * u + (s < 0 ? -0.35 * o : 0.1 * o)], quiver: [0, s < 0 ? 0.28 * k : 0.14 * Math.sin(u * 5)], smirk: [0.35 * Math.max(0, u), 1.1 * Math.max(0, u) ** 2],
}; };
/** How far a wide smile parts the lips there. */
const parted = (u, s) => (s < 0 ? -0.62 : 0.12) * wide(u);

const lip = (on, s) => ({ melt: 0.42, fine: 90, skin: Array.from({ length: ACROSS }, (_, i) => {
  // closer together towards the corners, where a lip turns
  const u = -Math.cos(Math.PI * i / (ACROSS - 1)), r = (s > 0 ? 0.27 : 0.29) + (s > 0 ? 0.13 : 0.21) * round(u), { at, moves } = on(place(u, s), 0.02, goes(u, s));
  return { ball: [r * 1.35, r, r * 0.95], at, paint: 'lip', moves: [...moves.map((m) => (m.by === 'press' ? { ...m, grow: [1, 0.72, 1] } : m)), { by: 'grin', from: PARTS, at: [0, parted(u, s), 0] }] };
}) });

/** A strip from the upper lip down: all the way to the lower one, or `tall` of its own at the most. It is as high as the lips are apart there. */
function strip(on, u, { paint, out, across, tall = Infinity }) {
  const whole = tall === Infinity, [top, low] = [place(u, 1), place(u, -1)], [a, b] = [goes(u, 1), goes(u, -1)], rest = 0.06, by = {}, high = {};
  /** Where its middle goes and how much higher it gets, when the lips go that far each. */
  // the dark ends a little above the lower lip, which goes back with the chin as it opens and would be behind it
  const between = (up, down) => { const gap = Math.max(0, up - down), h = whole ? Math.max(0, gap - Math.min(gap * 0.3, 0.42)) : Math.min(tall, gap); return { h, y: up - h / 2 }; };
  for (const d of Object.keys(a)) { const { h, y } = between(a[d][1], b[d][1]); high[d] = h; by[d] = [a[d][0], y, a[d][2] ?? 0]; }
  const { at, moves } = on([top[0], whole ? (top[1] + low[1]) / 2 : top[1] - 0.1], out, by), grin = between(parted(u, 1), parted(u, -1));
  return { box: [across, 1, 0.5], at, paint, grow: [1, rest, 1], moves: [...moves.map((m) => (high[m.by] > 0.05 ? { ...m, grow: [1, rest + high[m.by], 1] } : m)), { by: 'grin', from: PARTS, at: [0, grin.y, 0], grow: [1, rest + grin.h, 1] }] };
}

export function mouth(on) {
  const at = Array.from({ length: STRIPS }, (_, i) => (-1 + 2 * (i + 0.5) / STRIPS) * 0.97), across = HALF * 2 / STRIPS;
  return [lip(on, 1), lip(on, -1), { melt: 0.45, fine: 70, skin: at.map((u) => strip(on, u, { paint: 'inside', out: -0.24, across: across * 1.6 })) }, { melt: 0.3, fine: 80, skin: at.slice(1, -1).map((u) => strip(on, u, { paint: 'teeth', out: -0.05, across: across * 1.12, tall: 0.75 })) }];
}
