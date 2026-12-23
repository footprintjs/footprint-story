/**
 * What hangs and swings in a scene, at any moment: the loose parts of each thing and its cloths.
 *
 * These depend on what came before, so they are worked out sixty times a second of the film from its first moment, and read
 * between those (soft/replay.js). WHY not with the pose: a pose is a rule of t and nothing else, and most scenes have nothing
 * loose. Before the film begins they are given time to settle, so nobody sees a cloth drop into place.
 */
import { clothOf, eased, mayMeet, stepped } from '../soft/cloth.js';
import { swung, turnedTo } from '../soft/swing.js';
import { replayed } from '../soft/replay.js';
import { undone } from '../model3d/skin/field.js';
import { boxOf, isFirm, standing } from '../model3d/skin/skin.js';
import { shapesOf } from '../model3d/build.js';
import { NOWHERE, inside, pointIn } from '../model3d/matrix.js';
import { BROUGHT_OUT, broughtOut, nodeAt } from '../model3d/nodes.js';
import { carried, isStretched, spreadIn, stretchOf, taken, wayTo } from './carried.js';

const RATE = 60, SETTLES = 90;
/** How many shapes a cloth keeps out of at once, the largest of those near it. WHY a most: each is asked about ten times a step. */
const MOST_MET = 256;
/** A cloth no point of which has gone farther than STAYS of a height from where it was, for RESTS steps while nothing about it moved, lies still until something does.
 *  WHY: held up by a corner or a rim it is put out one way and pulled another for ever, and would shimmer. */
const RESTS = 60, STAYS = 0.001;
/** The pull down, in heights a second squared, of the tallest body there: 9.8 m/s² for someone 1.75 m tall, as a walk has it (walk.js). */
const WEIGHT = 5.6, PERSON = 1.75;
const lerp = (a, b, u) => (b ? a.map((v, i) => v + (b[i] - v) * u) : a);

/** How far fur stands off its skin, its longer hairs too: a cloth lies on their tips, or they would come through. As a renderer lays it: 12 degrees from upright with a `lie` of 0, 74 with 1. */
const standsOf = (fur) => (fur ? fur.long * 1.1 * Math.cos((12 + 62 * fur.lie) * Math.PI / 180) : 0);

/** The far end of a loose part in its own space, the middle of what is on it with every dial at rest, and how far from its joint any of it is. */
function farEnd({ nodes, dials }, solids, i) {
  const under = (n) => n === i || (n > i && nodes[n].parent >= 0 && under(nodes[n].parent)), sum = [0, 0, 0];
  let count = 0, reach = 0;
  for (const s of solids) {
    if (!under(s.node)) continue;
    let m = s.m;
    for (let n = s.node; n !== i; n = nodes[n].parent) m = inside(nodeAt(nodes[n], dials).m, m);
    count++; for (let r = 0; r < 3; r++) sum[r] += m[9 + r]; reach = Math.max(reach, Math.hypot(m[9], m[10], m[11]) + reachIn(s, m));
  }
  return { end: count ? sum.map((v) => v / count) : sum, reach };
}

/** How the air moves at t: the scene's wind, coming and going, and never from quite the same side. Slow waves that do not keep
 *  time with each other. WHY it wanders a little even with no gusts: a cloth hung just along the wind would never stir. */
export function windAt({ way: [x, y, z], gusts }, t) {
  const k = 1 + gusts * (0.6 * Math.sin(t * 2.1 + 0.7) + 0.4 * Math.sin(t * 5.3)), a = (0.12 + 0.4 * gusts) * (0.6 * Math.sin(t * 1.3 + 2) + 0.4 * Math.sin(t * 3.7 + 1)), c = Math.cos(a), s = Math.sin(a);
  return [(x * c + z * s) * k, y * k, (z * c - x * s) * k];
}

/** The nodes a node is on, the first of all the whole model's, and itself last. */
const onOf = (nodes, i) => (i < 0 ? [] : [...onOf(nodes, nodes[i].parent), i]);
/** How far from its middle a solid reaches in the space `m`. */
function reachIn(s, m) {
  const r = s.kind === 'turned' ? Math.max(...s.outline.map((p) => Math.hypot(...p))) : Math.hypot(...s.size) / 2;
  return r * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[3], m[4], m[5]), Math.hypot(m[6], m[7], m[8]));
}
/** How high the highest and the lowest of some points are, [x, y, z …]. */
const highest = (x) => { let y = -Infinity; for (let i = 1; i < x.length; i += 3) if (x[i] > y) y = x[i]; return y; };
const lowest = (x) => { let y = Infinity; for (let i = 1; i < x.length; i += 3) if (x[i] < y) y = x[i]; return y; };
/** How far off what it lies on a cloth is kept, in its own space: half its depth, and no less than a twelfth of the gap between its points. WHY: a renderer draws it round between them, and in a fold that is so much nearer. */
const offOf = ({ size: [w, h], across, down, thick }) => Math.max(thick / 2, w / (across - 1) / 12, h / (down - 1) / 12);
/** Everything made `by` times as big about a point. */
const grownFrom = (at, by) => [by, 0, 0, 0, by, 0, 0, 0, by, ...at.map((v) => v * (1 - by))];

/**
 * The shapes a cloth keeps out of, as one step goes from the places `before` to `after`, both (node) → place: (u, was) → [{far, thick, went, near, faces}]
 * (cloth.js · stepped). `firm` are all there are, {s, fluff}; `pad` how far off a point may be and still come to one in the step.
 * WHY only what is near: most of a body is nowhere near its scarf, and most of the scarf nowhere near one arm.
 */
function outsOf(firm, cloth, x, before, after, by, pad) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], found = [];
  for (let i = 0; i < x.length; i++) { const a = i % 3; if (x[i] < lo[a]) lo[a] = x[i]; if (x[i] > hi[a]) hi[a] = x[i]; }
  for (const { s, fluff } of firm) {
    const m = inside(after(s.node), s.m), reach = reachIn(s, m), off = reach + fluff * by + pad;
    if ([0, 1, 2].every((a) => m[9 + a] + off > lo[a] && m[9 + a] - off < hi[a])) { const from = before(s.node); found.push({ s, from, to: after(s.node), reach, off: fluff * by, pad: fluff * by + pad, box: [boxOf(s, m), boxOf(s, inside(from, s.m))] }); }
  }
  if (found.length > MOST_MET) { found.sort((a, b) => b.reach - a.reach); found.length = MOST_MET; }
  const near = found.flatMap((f) => {
    const [[a, b], [c, d]] = f.box, low = a.map((v, r) => Math.min(v, c[r]) - f.pad), high = b.map((v, r) => Math.max(v, d[r]) + f.pad), meets = mayMeet(cloth, x, low, high);
    return meets ? [{ ...f, meets }] : [];
  });
  return (u, was) => near.flatMap(({ s, from, to, off, meets }) => {
    const now = lerp(from, to, u), back = undone(lerp(from, to, was)), far = standing(s, inside(now, s.m))?.far;
    return far ? [{ far, thick: off, ...meets, went: back && inside(now, back) }] : [];
  });
}

/** What hangs loose, with how far its far end is from its joint: null for one that is all round its joint, which has nothing to swing by. */
function tipsOf(model, shapes) {
  return new Map(model.nodes.flatMap((n, i) => {
    if (!n.loose) return [];
    const { end, reach } = farEnd(model, shapes, i);
    return Math.hypot(...end) > reach * 0.01 ? [[i, { end, loose: n.loose }]] : [];
  }));
}

/**
 * One thing's soft parts: a reader (t) → {swung(node, m): the place m turned as it swings, cloths: Map(solid → its points)}, or
 * null when it has none. `standsAt(t, settling, least)` says how it stands: {root: {at, by}, places(swung)}, `by` how big it is, about
 * `at`; with `least`, each part that is less than that share of the most its dials make it is there at its most (nodes.js · broughtOut).
 * `begins` are its dials as the scene begins.
 */
export function softOf({ model, wind, tall, begins }, standsAt) {
  const shapes = shapesOf(model.solids), tips = tipsOf(model, shapes), cloths = model.solids.flatMap((s, i) => (s.kind === 'cloth' ? [i] : []));
  if (!tips.size && !cloths.length) return null;
  const weight = WEIGHT * (tall || PERSON), dt = 1 / RATE;
  const cut = cloths.map((i) => { const s = model.solids[i]; const cloth = clothOf({ ...s, held: heldOf(s) }); return { solid: s, node: s.node, on: onOf(model.nodes, s.node), long: Math.max(...s.size), off: offOf(s), cloth, asCut: { x: cloth.flat.flat(), at: NOWHERE } }; });
  const later = broughtOut(model.nodes, begins), comesLater = (i) => i >= 0 && (later[i] !== model.nodes[i] || comesLater(model.nodes[i].parent));
  const firm = cloths.length ? shapes.filter(isFirm).map((s) => ({ s, fluff: standsOf(model.paints[s.paint].fur) })) : [];
  /** How far its part will ever spread each cloth, for a thing one unit big. */
  const most = (() => {
    if (!cut.length) return [];
    const { root, places } = standsAt(0, true, 1), all = places((_, m) => m);
    return cut.map((c) => spreadIn(inside(all[c.node], c.solid.m)).spread.map((v) => v / root.by ** 2));
  })();
  const heldIn = ({ cloth }, m) => [...cloth.held].flatMap((p) => pointIn(m, cloth.flat[p]));
  const stays = (tall || PERSON) * STAYS, strays = (x, from) => { for (let i = 0; i < x.length; i += 3) if ((x[i] - from[i]) ** 2 + (x[i + 1] - from[i + 1]) ** 2 + (x[i + 2] - from[i + 2]) ** 2 > stays ** 2) return true; return false; };
  const turnedBy = (i, m, x) => { const from = m.slice(9), to = pointIn(m, tips.get(i).end); return turnedTo(m, to.map((v, r) => v - from[r]), x.map((v, r) => v - from[r])); };

  /** One loose part on, and its place turned to where its far end has come. */
  const swing = (own, i, m, air, calm) => {
    const { end, loose } = tips.get(i), to = pointIn(m, end), from = m.slice(9), long = Math.hypot(...to.map((v, r) => v - from[r]));
    if (!own.x) { own.x = [...to]; own.v = [0, 0, 0]; }
    if (long > 0) swung(own, dt, { ...loose, calm: Math.max(calm, loose.calm), long, from, to: to.map((v, r) => v + air[r] * long * 0.05) });
    return turnedBy(i, m, own.x);
  };
  /** Whether a cloth is a quarter as wide and as long as its part will ever make it. */
  const isOut = (spread, k, by) => [0, 2].every((r) => spread[r] >= most[k][r] * (by * BROUGHT_OUT) ** 2);
  /**
   * One cloth on, from the places `before`. One that is smaller than it falls in a few steps, that has no width, or whose part is
   * opening and is not yet a quarter open, goes with its part as it is: `shape` is how it had hung and in what place, {x, at}, kept
   * until there is room for it to move. WHY a quarter: a strip much longer than it is wide turns over on itself, and opens that way up.
   */
  const hang = (own, c, k, before, after, by, air, calm, quiet) => {
    if (!quiet) own.rest = null;
    if (own.rest?.steps >= RESTS) { own.v.fill(0); return; }
    const m = inside(after[c.node], c.solid.m), was = inside(before[c.node], c.solid.m), { spread, wide } = spreadIn(m), held = heldIn(c, m), grew = c.on.some((i) => isStretched(before[i], after[i]));
    const room = wide > 0 && Math.max(...spread) * c.long ** 2 >= (weight * dt * dt * 3) ** 2 && (!grew || isOut(spread, k, by));
    if (!own.x || !room) own.shape ??= own.x ? { x: own.x, at: was } : c.asCut;
    // the floor lets by what comes up through it: a cloth whose part is under it is not laid on it until all of it is out
    own.under = c.cloth.held.length > 0 && (highest(held) < 0 || (own.under && lowest(own.x ?? held) < 0));
    const floor = own.under ? -Infinity : 0;
    if (own.shape) {
      const { x, at } = wayTo(own.shape.at, m) ? own.shape : c.asCut;
      own.x = carried(c.cloth, x, wayTo(at, m), spreadIn(at).spread, spread); own.v = new Float64Array(own.x.length);
      if (room) own.shape = null;
    } else {
      const thick = c.off * wide, bends = c.solid.limp * 2;
      // it is taken along by what it is on as that is stretched, and so is all it keeps out of; what else moves is left to the steps
      const taking = grew && stretchOf(c.on, before, after), stood = taking ? (i) => inside(taking, before[i]) : (i) => before[i], way = taking && wayTo(was, inside(taking, was));
      if (way) {
        own.x = carried(c.cloth, own.x, way, spreadIn(was).spread, spread); taken(own.held, way);
        eased(c.cloth, own, dt, { held: own.held, bends, keepsOut: outsOf(firm, c.cloth, own.x, stood, stood, by, thick), floor, thick, spread });
      }
      const pad = Math.hypot(...own.v.reduce((n, v, i) => { n[i % 3] = Math.max(n[i % 3], Math.abs(v)); return n; }, [0, 0, 0])) * dt * 1.5 + weight * dt * dt * 4 + Math.max(0, ...held.map((v, i) => Math.abs(v - own.held[i])));
      stepped(c.cloth, own, dt, { held, heldBefore: own.held, weight, wind: air, airy: 0.4 + c.solid.airy * 6, bends, calm: 0.3 + calm * 6, keepsOut: outsOf(firm, c.cloth, own.x, stood, (i) => after[i], by, pad + thick), floor, thick, rub: 0.3, spread });
    }
    own.held = held;
    if (quiet) own.rest = own.rest && !strays(own.x, own.rest.x) ? { x: own.rest.x, steps: own.rest.steps + 1 } : { x: own.x.slice(), steps: 0 };
  };
  /** Everything as it was, as big as its thing now is. WHY apart from what moves it: a thing that pops in grows from nothing in a few frames, and what hangs on it would be flung. */
  const regrown = (state, root) => {
    const by = state.root ? root.by / state.root.by : 1;
    if (by === 1) return;
    const g = grownFrom(state.root.at, by);
    for (const tip of state.tips.values()) if (tip.x) tip.x = pointIn(g, tip.x);
    for (const c of state.cloths) { taken(c.x, g); taken(c.held, g); }
    state.places &&= state.places.map((m) => inside(g, m));
  };
  /** Everything one step on, to how its thing stands at t. */
  const move = (state, { root, places }, t, calm) => {
    regrown(state, root);
    // a breath while it settles. WHY: a flat cloth hung exactly in line with its weight stands on edge for ever, as no real one does
    const breath = calm * (tall || PERSON) * 0.15, air = windAt(wind, t).map((v, r) => v + (r === 1 ? 0 : breath)), now = places((i, m) => (tips.has(i) ? swing(state.tips.get(i), i, m, air, calm) : m));
    // quiet is with no wind, and all within a hundredth of a cloth's own rest of where it stood when it last moved
    const quiet = !!state.stood && air.every((v) => v === 0) && now.every((m, i) => m.every((v, r) => Math.abs(v - state.stood[i][r]) <= stays / 100));
    if (!quiet) state.stood = now;
    cut.forEach((c, k) => hang(state.cloths[k], c, k, state.places ?? now, now, root.by, air, calm, quiet));
    Object.assign(state, { places: cut.length ? now : null, root });
  };
  /** Everything at rest where it begins, as `stands` says; `shapes` are what cloths already have, by the cloth. */
  const settled = (stands, shapes = []) => {
    const state = { tips: new Map([...tips.keys()].map((i) => [i, { x: null, v: null }])), cloths: cut.map((_, k) => ({ x: null, shape: shapes[k] ?? null })), places: null, root: null, stood: null };
    for (let i = 0; i < SETTLES; i++) move(state, stands, 0, 1 - i / SETTLES);
    return state;
  };
  /** The shape each cloth has hung into on a part that is not there yet, as if it were. WHY: it would else come in flat, as it was cut. */
  const hungLater = () => {
    if (!cut.some((c) => comesLater(c.node))) return [];
    const { places, cloths: hung } = settled(standsAt(0, true, BROUGHT_OUT));
    return cut.map((c, k) => (comesLater(c.node) ? { x: hung[k].x, at: inside(places[c.node], c.solid.m) } : null));
  };
  const read = replayed({
    begin: () => {
      const state = settled(standsAt(0, true), hungLater()), { root } = standsAt(0);
      regrown(state, root);
      return Object.assign(state, { root });
    },
    step: (state, k) => move(state, standsAt(k / RATE), k / RATE, 0),
    copy: (s) => ({ ...s, tips: new Map([...s.tips].map(([i, p]) => [i, { x: [...p.x], v: [...p.v] }])), cloths: s.cloths.map((c) => ({ ...c, x: c.x.slice(), v: c.v.slice(), pressed: c.pressed?.slice(), held: [...c.held] })) }),
  });
  return (t) => {
    const [a, b, u] = read(t * RATE);
    return { swung: (i, m) => (tips.has(i) ? turnedBy(i, m, lerp(a.tips.get(i).x, b?.tips.get(i).x, u)) : m), cloths: new Map(cut.map((c, k) => [c.solid, lerp(a.cloths[k].x, b?.cloths[k].x, u)])) };
  };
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
