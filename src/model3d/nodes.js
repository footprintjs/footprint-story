/**
 * Where each node of a model is at a moment, from its dials: numbers by name, turned by the scene's acts, and the ones every
 * body has (parts.js · SIGNALS).
 *
 * A part says how it stands with its dials at rest, and `moves` say where it goes: `{by: 'open', at: [0, 0, 2]}` means that
 * as `open` goes from 0 to 1 it goes from where it is written to [0, 0, 2]. Several moves add up.
 */
import { inside, placed } from './matrix.js';

const held = (v, a, b) => { const u = (v - a) / (b - a); return u < 0 ? 0 : u > 1 ? 1 : u; };

/** A node's own place, and how much of it is there: {m, show}. */
export function nodeAt(node, state) {
  if (node.m) return { m: node.m, show: 1 };
  if (!node.moves.length) return { m: placed(node.at, node.turn, node.grow), show: node.show };
  const at = [...node.at], turn = [...node.turn], grow = [...node.grow];
  let show = node.show;
  for (const move of node.moves) {
    const value = state[move.by] ?? 0, u = move.by === 'time' ? (value - move.from) / (move.to - move.from) : held(value, move.from, move.to);
    if (!u) continue;
    for (let k = 0; k < 3; k++) {
      if (move.at) at[k] += (move.at[k] - node.at[k]) * u;
      if (move.turn) turn[k] += (move.turn[k] - node.turn[k]) * u;
      if (move.grow) grow[k] += (move.grow[k] - node.grow[k]) * u;
    }
    if (move.show !== null) show += (move.show - node.show) * u;
  }
  return { m: placed(at, turn, grow.map((v) => Math.max(0, v))), show: Math.max(0, Math.min(1, show)) };
}

/** Every node in the scene: [{m, show}] in the nodes' order. `rig` gives the place, in the scene, of the nodes a body moves by itself. */
export function nodesAt(nodes, root, state, rig = null) {
  const out = [];
  for (let i = 0; i < nodes.length; i++) {
    const own = nodeAt(nodes[i], state), above = nodes[i].parent < 0 ? { m: root, show: state.shown ?? 1 } : out[nodes[i].parent], from = rig?.(nodes[i], i, out);
    out.push(from ? { m: from.m, show: above.show * (from.show ?? 1) } : { m: inside(above.m, own.m), show: above.show * own.show });
  }
  return out;
}
