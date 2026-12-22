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

/** A node's own place, how much of it is there, and how big the hole in it is: {m, show, r}. */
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
  return { m: placed(at, turn, grow.map((v) => Math.max(0, v))), show: Math.max(0, Math.min(1, show)), r: Math.max(0, r) };
}

/** How much bigger a place makes what is in it, all ways taken together. */
const growthOf = (m) => Math.cbrt(Math.abs(m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4])));
/** A node's hole in the scene: a ball there too, however the node is stretched. Null when there is none yet. WHY its rim is no
 *  wider than the hole is round: one as wide as it will be would be there all at once, before there is a hole to see. */
function holeIn(m, { at, wide }, r) { const k = growthOf(m); return r * k > 0 ? { at: pointIn(m, at), r: r * k, wide: Math.min(wide, r) * k } : null; }

/** Every node in the scene: [{m, show, hole}] in the nodes' order. `rig` gives the place, in the scene, of the nodes a body moves by itself, and `own` for one that is moved from there by its dials; `swung` turns a loose one, given where it would be. */
export function nodesAt(nodes, root, state, rig = null, swung = null) {
  const out = [];
  for (let i = 0; i < nodes.length; i++) {
    const own = nodeAt(nodes[i], state), above = nodes[i].parent < 0 ? { m: root, show: state.shown ?? 1, hole: null } : out[nodes[i].parent], from = rig?.(nodes[i], i, out);
    const would = from && !from.own ? from.m : inside(from?.m ?? above.m, own.m), m = swung && nodes[i].loose ? swung(i, would) : would;
    out.push({ m, show: above.show * (from && !from.own ? 1 : own.show), hole: nodes[i].hole ? holeIn(m, nodes[i].hole, own.r) : above.hole });
  }
  return out;
}
