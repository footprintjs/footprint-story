/**
 * What hangs and swings in a scene, at any moment: the loose parts of each thing and its cloths.
 *
 * These depend on what came before, so they are worked out sixty times a second of the film from its first moment, and read
 * between those (soft/replay.js). WHY not with the pose: a pose is a rule of t and nothing else, and most scenes have nothing
 * loose. Before the film begins they are given time to settle, so nobody sees a cloth drop into place.
 */
import { clothOf, stepped } from '../soft/cloth.js';
import { swung, turnedTo } from '../soft/swing.js';
import { replayed } from '../soft/replay.js';
import { outAt, undone } from '../model3d/skin/field.js';
import { farOf } from '../model3d/skin/skin.js';
import { shapesOf } from '../model3d/build.js';
import { inside, pointIn } from '../model3d/matrix.js';
import { nodeAt } from '../model3d/nodes.js';

const RATE = 60, SETTLES = 90, REACH = 1.5;
/** The pull down, in heights a second squared, of the tallest body there: 9.8 m/s² for someone 1.75 m tall, as a walk has it (walk.js). */
const WEIGHT = 5.6, PERSON = 1.75;
const lerp = (a, b, u) => (b ? a.map((v, i) => v + (b[i] - v) * u) : a);

/** How far fur stands off its skin, most of it: a cloth lies on its tips, or they would come through. As a renderer lays it: 12 degrees from upright with a `lie` of 0, 74 with 1. */
const standsOf = (fur) => (fur ? fur.long * 0.8 * Math.cos((12 + 62 * fur.lie) * Math.PI / 180) : 0);

/** The far end of a loose part in its own space: the middle of what is on it, every dial at rest. */
function farEnd({ nodes, dials }, solids, i) {
  const under = (n) => n === i || (n > i && nodes[n].parent >= 0 && under(nodes[n].parent)), sum = [0, 0, 0];
  let count = 0;
  for (const s of solids) {
    if (!under(s.node)) continue;
    let m = s.m;
    for (let n = s.node; n !== i; n = nodes[n].parent) m = inside(nodeAt(nodes[n], dials).m, m);
    count++; for (let r = 0; r < 3; r++) sum[r] += m[9 + r];
  }
  return count ? sum.map((v) => v / count) : [0, 0, 0];
}

/** How the air moves at t: the scene's wind, coming and going, and never from quite the same side. Slow waves that do not keep
 *  time with each other. WHY it wanders a little even with no gusts: a cloth hung just along the wind would never stir. */
export function windAt({ way: [x, y, z], gusts }, t) {
  const k = 1 + gusts * (0.6 * Math.sin(t * 2.1 + 0.7) + 0.4 * Math.sin(t * 5.3)), a = (0.12 + 0.4 * gusts) * (0.6 * Math.sin(t * 1.3 + 2) + 0.4 * Math.sin(t * 3.7 + 1)), c = Math.cos(a), s = Math.sin(a);
  return [(x * c + z * s) * k, y * k, (z * c - x * s) * k];
}

/** One thing's soft parts: a reader (t) → {swung(node, m): the place m turned as it swings, cloths: Map(solid → its points)}, or null when it has none. `nodesAt(t, swung)` gives its nodes. */
export function softOf({ model, scale, wind, tall }, nodesAt) {
  const loose = model.nodes.flatMap((n, i) => (n.loose ? [i] : [])), cloths = model.solids.flatMap((s, i) => (s.kind === 'cloth' ? [i] : []));
  if (!loose.length && !cloths.length) return null;
  const shapes = shapesOf(model.solids), ends = loose.map((i) => farEnd(model, shapes, i)), weight = WEIGHT * (tall || PERSON), dt = 1 / RATE;
  const cut = cloths.map((i) => { const s = model.solids[i], c = { ...s, held: heldOf(s) }; return { solid: s, node: s.node, cloth: clothOf(c), flat: null }; });
  const firm = shapes.filter((s) => s.kind === 'block' || s.kind === 'turned'), fluff = firm.map((s) => standsOf(model.paints[s.paint].fur) * scale);

  const pinsOf = ({ solid, node, cloth }, nodes) => { const m = inside(nodes[node], solid.m); return [...cloth.held].flatMap((p) => pointIn(m, cloth.flat[p])); };
  /** The shapes a cloth keeps out of, somewhere between two steps. Far ones are left out: most of a body is nowhere near its scarf. */
  const outsOf = (x, before, after) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < x.length; i++) { const a = i % 3; if (x[i] < lo[a]) lo[a] = x[i]; if (x[i] > hi[a]) hi[a] = x[i]; }
    const near = firm.map((s, k) => ({ s, k })).filter(({ s, k }) => {
      const m = inside(after[s.node], s.m), r = reachIn(s, m) * REACH + fluff[k];
      return [0, 1, 2].every((a) => m[9 + a] + r > lo[a] && m[9 + a] - r < hi[a]);
    });
    return (u, was) => near.flatMap(({ s, k }) => {
      const now = lerp(before[s.node], after[s.node], u), back = undone(lerp(before[s.node], after[s.node], was)), far = farOf(s, inside(now, s.m)), e = reachIn(s, after[s.node]) * 1e-3;
      return far ? [{ far, thick: fluff[k], out: (px, py, pz) => outAt(far, px, py, pz, e), went: back && inside(now, back) }] : [];
    });
  };

  const move = (state, t, calm) => {
    const air = windAt(wind, t), nodes = nodesAt(t, (i, m) => {
      const k = loose.indexOf(i), to = pointIn(m, ends[k]), from = m.slice(9), long = Math.hypot(...to.map((v, r) => v - from[r])), own = state.tips[k];
      if (!own.x) { own.x = [...to]; own.v = [0, 0, 0]; }
      if (long > 0) swung(own, dt, { ...model.nodes[i].loose, calm: Math.max(calm, model.nodes[i].loose.calm), long, from, to: to.map((v, r) => v + air[r] * long * 0.05) });
      return turnedTo(m, to.map((v, r) => v - from[r]), own.x.map((v, r) => v - from[r]));
    }), places = nodes.map((n) => n.m);
    cut.forEach((c, k) => {
      const own = state.cloths[k], held = pinsOf(c, places), m = inside(places[c.node], c.solid.m), size = Math.cbrt(Math.abs(m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4])));
      if (!own.x) { own.x = Float64Array.from(c.cloth.flat.flatMap((p) => pointIn(m, p))); own.v = new Float64Array(own.x.length); own.held = held; own.long = size; }
      const cloth = { ...c.cloth, links: { ...c.cloth.links, long: c.cloth.links.long.map((v) => v * own.long) } };
      stepped(cloth, own, dt, { held, heldBefore: own.held, weight, wind: air, airy: 0.4 + c.solid.airy * 6, bends: c.solid.limp * 2, calm: 0.3 + calm * 6, keepsOut: outsOf(own.x, state.places ?? places, places), floor: 0, thick: c.solid.thick * own.long / 2, rub: 0.3 });
      own.held = held;
    });
    state.places = places;
  };
  const read = replayed({
    begin: () => { const state = { tips: loose.map(() => ({ x: null, v: null })), cloths: cut.map(() => ({ x: null })), places: null }; for (let i = 0; i < SETTLES; i++) move(state, 0, 1 - i / SETTLES); return state; },
    step: (state, k) => move(state, k / RATE, 0),
    copy: (s) => ({ tips: s.tips.map((p) => ({ x: [...p.x], v: [...p.v] })), cloths: s.cloths.map((c) => ({ ...c, x: c.x.slice(), v: c.v.slice() })), places: s.places }),
  });
  return (t) => {
    const [a, b, u] = read(t * RATE);
    return { swung: (i, m) => { const k = loose.indexOf(i), from = m.slice(9), to = pointIn(m, ends[k]); return turnedTo(m, to.map((v, r) => v - from[r]), lerp(a.tips[k].x, b?.tips[k].x, u).map((v, r) => v - from[r])); }, cloths: new Map(cut.map((c, k) => [c.solid, lerp(a.cloths[k].x, b?.cloths[k].x, u)])) };
  };
}

function reachIn(s, m) {
  const r = s.kind === 'turned' ? Math.max(...s.outline.map((p) => Math.hypot(...p))) : Math.hypot(...s.size) / 2;
  return r * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[3], m[4], m[5]), Math.hypot(m[6], m[7], m[8]));
}

/** The points of a cloth that are held, by what its part says. */
export function heldOf({ held, across, down }) {
  const rows = Array.from({ length: down }, (_, j) => j), columns = Array.from({ length: across }, (_, i) => i);
  if (held === 'top') return columns;
  if (held === 'corners') return [0, across - 1];
  if (held === 'left') return rows.map((j) => j * across);
  if (held === 'right') return rows.map((j) => j * across + across - 1);
  return [];
}
