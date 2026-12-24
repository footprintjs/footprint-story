/**
 * A model built: its parts as plain solids a renderer can draw without knowing what they are, each on the node it moves with.
 *
 *   block    {m, size, round}          a box with round edges; a ball is one that is all edge, a rod one that is long
 *   turned   {m, outline, sides}       an outline [radius, y] spun about y
 *   letters  {m, text, size, align, font}  text facing +z, its middle line on y = 0
 *   sheet    {m, size, round}          a flat sheet facing +z, its middle at zero; a picture fills it, its top at +y
 *   cloth    {m, size, across, down, held, thick}   a cloth before it hangs, facing +z, its middle at zero
 *   skin     {blocks: [{node, paint, m, melt, …}], melt, fine, comb}   shapes to melt into one: skin/ makes the surface when a scene is built
 *
 * `m` places the solid in its node (matrix.js: twelve numbers). WHY nodes: a board of four thousand parts is one thing that
 * never moves, so a renderer builds it once; only what a dial moves gets a node of its own.
 */
import { MODEL_LIMITS } from './parts.js';
import { SOFT_LIMITS, cutOf } from './softParts.js';
import { NOWHERE, alongFrom, inside, placed, pointIn } from './matrix.js';

const middle = (a, b) => a.map((v, i) => (v + b[i]) / 2), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const HOOP = 12;

/** One shape as solids in the space `m`. */
function solidsOf(part, m) {
  const { kind } = part;
  if (kind === 'box') return [{ kind: 'block', m, size: part.size, round: Math.min(part.round, Math.min(...part.size) / 2) }];
  if (kind === 'sheet') return [{ kind: 'sheet', m, size: part.size, round: Math.min(part.round, Math.min(...part.size) / 2) }];
  if (kind === 'ball') return [{ kind: 'block', m: inside(m, placed([0, 0, 0], [0, 0, 0], part.size)), size: [2, 2, 2], round: 1 }];
  if (kind === 'ring') return [{ kind: 'turned', m, sides: 96, outline: Array.from({ length: HOOP + 1 }, (_, i) => { const a = Math.PI * 2 * (i % HOOP) / HOOP; return [part.r + part.thick / 2 * Math.cos(a), part.thick / 2 * Math.sin(a)]; }) }];
  if (kind === 'turned') return [{ kind: 'turned', m, sides: part.sides, outline: part.outline }];
  if (kind === 'cloth') { const [across, down] = cutOf(part); return [{ kind: 'cloth', m, size: part.size, across, down, held: part.held, limp: part.limp, airy: part.airy, thick: part.thick }]; }
  if (kind === 'text') return [{ kind: 'letters', m, text: part.text, size: part.size, align: part.align, font: part.font }];
  const flat = Array.isArray(part.thick), [across, up] = flat ? part.thick : [part.thick, part.thick], out = [];
  for (let i = 1; i < part.points.length; i++) {
    const a = part.points[i - 1], b = part.points[i], long = far(a, b);
    // a flat strip lies with its thin side up; each run laps the next a little, so a bend has no gap
    if (long > 0) out.push({ kind: 'block', m: inside(m, alongFrom(middle(a, b), b, flat ? [0, 1, 0] : [0, 0, 1])), size: [across, long + (flat ? across * 0.3 : across), up], round: Math.min(across, up) / 2 * (flat ? 0.7 : 1) });
  }
  return out;
}

function reachOf(solid) {
  if (solid.kind === 'turned') { const r = Math.max(...solid.outline.map((p) => p[0])), ys = solid.outline.map((p) => p[1]); return [[-r, Math.min(...ys), -r], [r, Math.max(...ys), r]]; }
  if (solid.kind === 'letters') { const w = solid.text.length * solid.size * 0.32; return [[-w, -solid.size / 2, 0], [w, solid.size / 2, 0]]; }
  const [w, h, d = 0] = solid.size;
  return [[-w / 2, -h / 2, -d / 2], [w / 2, h / 2, d / 2]];
}

/** How many shapes and groups a list makes, every repeat counted. WHY counted before anything is made: repeats inside repeats
 *  multiply, and a few lines, empty groups too, could ask for more than any machine holds. */
export const countOf = (parts) => parts.reduce((n, p) => n + (p.repeat?.count ?? 1) * (p.parts ? 1 + countOf(p.parts) : p.points ? p.points.length - 1 : 1), 0);

const SAID = Object.freeze({ skins: 'skins', melted: 'shapes in its skins', outlines: 'points in the outlines its skins turn', points: 'points in its cloths', loose: 'loose parts' });
/** How much of a model is soft, every repeat counted, as SOFT_LIMITS has it. */
function softIn(parts, times = 1, out = { skins: 0, melted: 0, outlines: 0, points: 0, loose: 0 }, melted = false) {
  for (const p of parts) {
    const n = times * (p.repeat?.count ?? 1);
    if (p.loose) out.loose += n;
    if (p.kind === 'skin') { out.skins += n; out.melted += n * countOf(p.parts); }
    if (melted && p.kind === 'turned') out.outlines += n * p.outline.length;
    if (p.kind === 'cloth') out.points += n * cutOf(p).reduce((a, b) => a * b);
    if (p.parts) softIn(p.parts, n, out, melted || p.kind === 'skin');
  }
  return out;
}

/** Read parts as nodes and solids: {nodes: [{name, parent, at, turn, grow, show, moves, hole}], solids: [{node, paint, …}]}. Node 0 is the model itself. */
export function buildParts(parts, f = null) {
  const nodes = [{ name: null, parent: -1, at: [0, 0, 0], turn: [0, 0, 0], grow: [1, 1, 1], show: 1, moves: [], hole: null }], solids = [], whole = countOf(parts);
  if (whole > MODEL_LIMITS.parts) { f?.say('parts', `make ${whole.toPrecision(3)} shapes and groups with their repeats, and ${MODEL_LIMITS.parts} is the most`); return { nodes, solids }; }
  const over = Object.entries(softIn(parts)).filter(([k, n]) => n > SOFT_LIMITS[k]);
  for (const [k, n] of over) f?.say('parts', `make ${n} ${SAID[k]} with their repeats, and ${SOFT_LIMITS[k]} is the most`);
  if (over.length) return { nodes, solids };
  const add = (list, node, m, skin = null) => {
    for (const part of list) {
      const n = part.repeat?.count ?? 1;
      for (let i = 0; i < n; i++) {
        const copy = i ? inside(m, placed(part.repeat.step.map((v) => v * i), part.repeat.turn.map((v) => v * i))) : m;
        let here = node, place;
        if (part.moves.length || part.show < 1 || part.name || part.hole || part.loose || part.kind === 'skin') {
          // a part that moves, or has a hole, is a node of its own; where its copy stands is a still one round it
          let parent = node;
          if (copy.some((v, j) => v !== NOWHERE[j])) { nodes.push({ name: null, parent: node, m: copy, hole: null }); parent = nodes.length - 1; }
          nodes.push({ name: part.name, parent, at: part.at, turn: part.turn, grow: part.grow, show: part.show, moves: part.moves, hole: part.hole, ...(part.loose ? { loose: part.loose } : {}) }); here = nodes.length - 1; place = NOWHERE;
        } else place = inside(copy, placed(part.at, part.turn, part.grow));
        if (part.kind === 'skin') { const own = { node: here, kind: 'skin', blocks: [], melt: part.melt, fine: part.fine, comb: part.comb }; add(part.parts, here, place, own); if (own.blocks.length) solids.push({ paint: own.blocks[0].paint, ...own }); } else if (part.kind === 'parts') add(part.parts, here, place, skin);
        else for (const s of solidsOf(part, place)) (skin ? skin.blocks : solids).push({ node: here, paint: part.paint, ...(skin ? { melt: part.melt ?? null } : {}), ...s });
      }
    }
  };
  add(parts, 0, NOWHERE);
  return { nodes, solids };
}

/** Every solid that has a shape of its own: a skin's are the ones it is melted from. */
export const shapesOf = (solids) => solids.flatMap((s) => (s.kind === 'skin' ? s.blocks : [s]));

/** The box round everything as it is written, no dial turned: [[least x, y, z], [most x, y, z]]. */
export function boundsOf({ nodes, solids: all }) {
  const solids = shapesOf(all);
  const world = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => { const m = n.m ?? placed(n.at, n.turn, n.grow); world[i] = n.parent < 0 ? m : inside(world[n.parent], m); });
  for (const s of solids) {
    const m = inside(world[s.node], s.m), [a, b] = reachOf(s);
    for (let c = 0; c < 8; c++) { const p = pointIn(m, [c & 1 ? b[0] : a[0], c & 2 ? b[1] : a[1], c & 4 ? b[2] : a[2]]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
  }
  return solids.length ? [lo, hi] : [[0, 0, 0], [0, 0, 0]];
}
