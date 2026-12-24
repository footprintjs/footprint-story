/**
 * Where each node of a model is at a moment, from its dials: numbers by name, turned by the scene's acts, and the ones every
 * body has (parts.js · SIGNALS).
 *
 * A part says how it stands with its dials at rest, and `moves` say where it goes: `{by: 'open', at: [0, 0, 2]}` means that
 * as `open` goes from 0 to 1 it goes from where it is written to [0, 0, 2]. Several moves add up. A hole is in everything
 * under the node it is written on, and `moves` say how big it is.
 */
import { inside, placed, pointIn } from './matrix.js';

const held = (v, a, b) => { const u = (v - a) / (b - a); return u < 0 ? 0 : u > 1 ? 1 : u; };

/** A node's own place, how much of it is there, and how big the hole in it is: {m, show, r}; `grow` too when its dials may change it. */
export function nodeAt(node, state) {
  if (node.m) return { m: node.m, show: 1, r: 0 };
  if (!node.moves.length) return { m: placed(node.at, node.turn, node.grow), show: node.show, r: node.hole?.r ?? 0 };
  const at = [...node.at], turn = [...node.turn], grow = [...node.grow];
  let show = node.show, r = node.hole?.r ?? 0;
  for (const move of node.moves) {
    const value = state[move.by] ?? 0, u = move.by === 'time' ? (value - move.from) / (move.to - move.from) : held(value, move.from, move.to);
    if (!u) continue;
    for (let k = 0; k < 3; k++) {
      if (move.at) at[k] += (move.at[k] - node.at[k]) * u;
      if (move.turn) turn[k] += (move.turn[k] - node.turn[k]) * u;
      if (move.grow) grow[k] += (move.grow[k] - node.grow[k]) * u;
    }
    if (move.show !== null) show += (move.show - node.show) * u;
    if (move.hole !== null) r += (move.hole - node.hole.r) * u;
  }
  const big = grow.map((v) => Math.max(0, v));
  return { m: placed(at, turn, big), grow: big, show: Math.max(0, Math.min(1, show)), r: Math.max(0, r) };
}

/** Where one node is in its model's own space, what it is in taken along with it. A part that hangs loose is where it was written. */
export function placeOf(nodes, i, state) {
  let m = nodeAt(nodes[i], state).m;
  for (let k = nodes[i].parent; k >= 0; k = nodes[k].parent) m = inside(nodeAt(nodes[k], state).m, m);
  return m;
}

/** What rests at less than this share of the size its dials take it to is brought out by them: it is next to nothing until then. */
export const BROUGHT_OUT = 0.25;
/** The nodes with what their dials bring out at its full size, each way, and everything else as it stands with `dials`: what is under
 *  `least` of its most is brought out. WHY: what is worked out once, as a skin is, has to have a horn that will grow from nothing; but
 *  a chest that may swell a little must not cover what is on it. */
export const broughtOut = (nodes, dials, least = BROUGHT_OUT) => nodes.map((n) => {
  if (n.m || !n.moves.some((m) => m.grow)) return n;
  const { grow } = nodeAt(n, dials), most = n.grow.map((v, k) => v + n.moves.reduce((sum, m) => sum + Math.max(0, (m.grow?.[k] ?? v) - v), 0));
  return grow.some((v, k) => v < most[k] * least) ? { ...n, grow: grow.map((v, k) => (v < most[k] * least ? most[k] : v)), moves: n.moves.map((m) => ({ ...m, grow: null })) } : n;
});

/** How much bigger a place makes what is in it, all ways taken together. */
const growthOf = (m) => Math.cbrt(Math.abs(m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4])));
/** A node's hole in the scene: a ball there too, however the node is stretched. Null when there is none yet. WHY its rim is no
 *  wider than the hole is round: one as wide as it will be would be there all at once, before there is a hole to see. */
function holeIn(m, { at, wide }, r) { const k = growthOf(m); return r * k > 0 ? { at: pointIn(m, at), r: r * k, wide: Math.min(wide, r) * k } : null; }

/** Every node in the scene: [{m, show, hole}] in the nodes' order. `rig` says how a body moves a node by itself: {m}, its place in the scene, or {turn}, how what it is in is turned under it; `swung` turns a loose one, given where it would be. */
export function nodesAt(nodes, root, state, rig = null, swung = null) {
  const out = [];
  for (let i = 0; i < nodes.length; i++) {
    const own = nodeAt(nodes[i], state), above = nodes[i].parent < 0 ? { m: root, show: state.shown ?? 1, hole: null } : out[nodes[i].parent], from = rig?.(nodes[i], i, out);
    const would = from?.m ?? inside(from ? inside(above.m, from.turn) : above.m, own.m), m = swung && nodes[i].loose ? swung(i, would) : would;
    out.push({ m, show: above.show * (from?.m ? 1 : own.show), hole: nodes[i].hole ? holeIn(m, nodes[i].hole, own.r) : above.hole });
  }
  return out;
}
