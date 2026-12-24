/**
 * Where a thing is when it is on another or beside it: the numbers behind a place in words (spot.js).
 *
 * It is let down on the other's own shapes, as they are drawn, until it touches: a book on a table lies on its top, a hat goes down over a head until its crown or its brim is on it, and a
 * tear lies along the cheek. WHY not on the box round it: a chair's box ends at the top of its back, and a robot's is nowhere near its shoulder. Beside it, boxes are enough.
 */
import { NOWHERE, inside, placed, pointIn } from '../model3d/matrix.js';
import { fieldOf, undone } from '../model3d/skin/field.js';
import { meltOf } from '../model3d/skin/skin.js';
import { boxRound, shapesIn } from '../shapes3d/shapes.js';
import { landsBy } from '../shapes3d/land.js';
import { nodesOf, stillOf } from './stand.js';

const DEG = Math.PI / 180, UP = Object.freeze([0, 1, 0]), OUT = Object.freeze([0, 0, 1]);
/** Each side: the way out of it, and which way is to the right for one who looks at it. */
const WAYS = Object.freeze({ front: { out: OUT, right: [1, 0, 0] }, back: { out: [0, 0, -1], right: [-1, 0, 0] }, right: { out: [1, 0, 0], right: [0, 0, -1] }, left: { out: [-1, 0, 0], right: OUT } });
/** How far apart two things stand when nobody says, as a share of how wide the one is that way; how level a side may be and still have a front; how many steps to a surface. Ours. */
const GAP = 0.25, LEVEL = 0.95, STEPS = 200;

/** The nodes of a thing that stands still in the space `within`. */
const nodesIn = (thing, stands, t, within, carry = null) => nodesOf(thing, stillOf(thing, stands), t, null, carry).nodes.map((n) => ({ ...n, m: inside(within, n.m) }));
const shapesOf = (thing, stands, t, within, carry) => shapesIn(thing.model, nodesIn(thing, stands, t, within, carry), thing.name, stands.dials);

/** Shapes to rest on: those of a skin as the one melted surface they make, for a cheek is not where its ball is. */
function surfacesOf(shapes, { model, scale, stretch }) {
  const skins = new Map(), out = [], grow = scale * Math.cbrt(stretch[0] * stretch[1] * stretch[2]);
  for (const s of shapes) if (s.skin === null) out.push(s); else { if (!skins.has(s.skin)) skins.set(s.skin, []); skins.get(s.skin).push(s); }
  for (const [i, own] of skins) {
    const box = boxRound(own), long = Math.max(...box[0].map((v, r) => box[1][r] - v)), melts = own.map((s) => ({ s, melt: meltOf(s.solid.melt, model.solids[i].melt, long / grow) * grow })).sort((a, b) => b.melt - a.melt), wide = melts[0].melt / 4;
    // sure of it is what its own field says, less: shapes that are each sure, melted, are another surface, further out where one is stretched
    const far = fieldOf(melts.map(({ s, melt }) => ({ far: s.far, melt }))), uneven = Math.max(...own.map((s) => s.uneven));
    out.push({ ...own[0], solid: { kind: 'skin' }, own, reach: melts[0].melt, box: [box[0].map((v) => v - wide), box[1].map((v) => v + wide)], far, sure: (x, y, z) => far(x, y, z) / uneven, uneven });
  }
  return out;
}
/** The top of one part to rest on: where it is in a skin, with what the rest of the skin melts over it there. */
function topsOf(own, all, thing) {
  const skins = new Map(surfacesOf(all.filter((s) => s.skin !== null), thing).map((s) => [s.skin, s]));
  return own.map((s) => (s.skin === null ? s : { ...s, over: skins.get(s.skin) }));
}
/** The node of the shape that is touched at a point: of a skin's, the one that is nearest there. */
const nodeAt = (shape, [x, y, z]) => (shape.own ?? [shape]).reduce((a, b) => (b.far(x, y, z) < a.far(x, y, z) ? b : a)).node;

/** How far shapes go along `way` until they are out of all of `theirs`, and which of those is the last they touch; null when they are over none of them. */
function letDown(mine, theirs, way) {
  const span = ([lo, hi], end) => way.reduce((n, v, r) => n + v * (end ? hi[r] : lo[r]), 0), pairs = theirs.flatMap((b) => mine.map((a) => ({ a, b, most: span(b.box, 1) + (b.over?.reach ?? 0) - span(a.box, 0) }))).sort((p, q) => q.most - p.most);
  let by = 0, on = null;
  // what could ask for no more than is known is not looked at, and those that could ask for most come first
  for (const { a, b, most } of pairs) { if (most <= by) break; const d = landsBy(a, b, way, by); if (d > by) { by = d; on = b; } }
  return on && { by, on };
}

/** Where a line that goes in from `at` against `out` comes on a surface, and which way is out of it there; null when it comes on none. A point that is in it goes out first. */
function surfaceAt(shapes, at, out, long) {
  const way = [0, 0, 0], own = [0, 0, 0];
  const far = (p) => { let least = Infinity; for (const s of shapes) { const d = s.sure(...p); if (d < least) { least = d; s.far(...p, own); way[0] = own[0]; way[1] = own[1]; way[2] = own[2]; } } return least; };
  const least = long * 1e-5;
  let p = at, d = far(p);
  for (let i = 0; i < STEPS && d < least; i++) { const step = Math.max(-d, least); p = p.map((v, r) => v + out[r] * step); d = far(p); }
  for (let i = 0, gone = 0; i < STEPS && d > least; i++) { gone += d; if (gone > long * 2) return null; p = p.map((v, r) => v - out[r] * d); d = far(p); }
  return d <= least ? { at: p, out: [...way] } : null;
}

const middle = ([lo, hi]) => lo.map((v, r) => (v + hi[r]) / 2), named = (name) => JSON.stringify(name), short = (v) => String(+v.toFixed(3));

/** The shapes of what a thing is put on, in its own space, and which of them it may touch: {all, own, back}. `back` is that space in the scene. */
function shapesUnder(base, part, t) {
  const back = placed(base.at, [0, base.turn, 0]), all = shapesOf(base.thing, base.own, t, undone(back), base.carry);
  const named = part === null ? all : all.filter((s) => s.named && s.part === part);
  return { all, named, back };
}
/** Why there is nothing to stand on, or null. */
function wontHold(base, part, { all, named: own }) {
  const parts = [...new Set(all.filter((s) => s.named).map((s) => s.part))];
  if (!own.length) return part === null ? `${named(base.name)} has nothing to stand on: none of it is there yet` : `has a part ${named(part)}, and ${named(base.name)} ${parts.length ? `has ${parts.slice(0, 12).map(named).join(', ')}` : 'has no named parts'}`;
  return own.every((s) => s.airy) ? `${named(base.name)} is light or mist, and holds nothing` : null;
}

/** On top: let down over the middle, or `off` it. */
function onTop(mine, stands, base, { part, off, middle: at = null }, t) {
  const under = shapesUnder(base, part, t), why = wontHold(base, part, under);
  if (why) return { why };
  const own = under.named.filter((s) => !s.airy), box = boxRound(own), foot = at ? pointIn(undone(under.back), at) : middle(box).map((v, r) => v + [off[0], 0, off[1]][r]), over = [0, 2].every((r) => foot[r] >= box[0][r] - 1e-9 && foot[r] <= box[1][r] + 1e-9);
  if (!over) return { why: `is past the edge of ${named(part ?? base.name)}, which goes from ${short(box[0][0])} to ${short(box[1][0])} across and from ${short(box[0][2])} to ${short(box[1][2])} deep, told from ${at ? 'its own middle' : 'where it stands'}` };
  const rest = { ...stands, at: [foot[0], 0, foot[2]] }, shapes = surfacesOf(shapesOf(mine, rest, t, NOWHERE), mine), low = boxRound(shapes), start = box[0][1] - low[1][1], lifted = shapesOf(mine, { ...rest, at: [foot[0], start, foot[2]] }, t, NOWHERE);
  const found = letDown(surfacesOf(lifted, mine), part === null ? surfacesOf(own, base.thing) : topsOf(own, under.all, base.thing), UP);
  if (!found) return { why: `has nothing of ${named(part ?? base.name)} under it there${part !== null && own.some((s) => s.skin !== null) ? ' that the rest of its skin does not cover: say how far \`off\` its middle' : ''}` };
  const stood = [foot[0], start + found.by, foot[2]];
  return { at: pointIn(under.back, stood), turn: base.turn + stands.turn, tilt: stands.tilt, node: nodeAt(found.on, stood), hold: pointIn(under.back, stood), turned: base.turn, tipped: 0 };
}

/** On a side: its back to the surface, its middle where it is asked for, facing out as the surface does there. */
function onSide(mine, stands, base, { part, side, off }, t) {
  const under = shapesUnder(base, part, t), why = wontHold(base, part, under);
  if (why) return { why };
  const { out, right } = WAYS[side], own = under.named.filter((s) => !s.airy), box = boxRound(own), mid = middle(box), from = mid.map((v, r) => (out[r] ? (out[r] > 0 ? box[1][r] : box[0][r]) : v + right[r] * off[0] + UP[r] * off[1]));
  // a part of a skin has the skin round it: what is touched is that, and not the ball it is melted from
  const skins = new Set(own.map((s) => s.skin).filter((s) => s !== null)), near = surfacesOf(under.all.filter((s) => own.includes(s) || skins.has(s.skin)), base.thing), long = Math.max(...box[0].map((v, r) => box[1][r] - v)), met = surfaceAt(near, from, out, long);
  if (!met) return { why: `has nothing of ${named(part ?? base.name)} behind it there` };
  const level = Math.hypot(met.out[0], met.out[2]), isLevel = Math.abs(met.out[1]) > LEVEL, turn = isLevel ? Math.atan2(out[0], out[2]) / DEG : Math.atan2(met.out[0], met.out[2]) / DEG, tilt = isLevel ? 0 : -Math.atan2(met.out[1], level) / DEG;
  // the same surface seen from it: its way out is +z there, and the thing stands upright
  const seen = placed(met.at, [tilt, turn, 0]), flat = undone(seen), theirs = surfacesOf(shapesIn(base.thing.model, nodesIn(base.thing, base.own, t, inside(flat, undone(under.back)), base.carry), base.name, base.own.dials).filter((s) => own.some((x) => x.id === s.id) || skins.has(s.skin)), base.thing);
  const box0 = boxRound(shapesOf(mine, { ...stands, at: [0, 0, 0], turn: 0 }, t, NOWHERE)), [x, y] = middle(box0), start = boxRound(theirs)[0][2] - box0[1][2], found = letDown(surfacesOf(shapesOf(mine, { ...stands, at: [-x, -y, start], turn: 0 }, t, NOWHERE), mine), theirs, OUT);
  if (!found) return { why: `has nothing of ${named(part ?? base.name)} behind it there` };
  // its pivot is where it is, however it is tipped about it
  const pivot = mine.model.pivot.map((v, r) => v * mine.scale * mine.stretch[r]), whole = inside(under.back, seen), at = pointIn(whole, [pivot[0] - x, pivot[1] - y, pivot[2] + start + found.by]), faces = base.turn + turn, upright = pointIn(placed([0, 0, 0], [0, faces, 0]), pivot);
  return { at: at.map((v, r) => v - upright[r]), turn: faces, tilt: tilt + stands.tilt, node: nodeAt(found.on, met.at), hold: pointIn(under.back, met.at), turned: faces, tipped: tilt };
}

/** Beside: box to box with a gap between them, their middles in line, on what the other stands on; at the height of its foot when that is the ground. */
function beside(mine, stands, base, { side, gap }, t) {
  const { out } = WAYS[side], back = placed(base.at, [0, base.turn, 0]), theirs = boxRound(shapesOf(base.thing, base.own, t, undone(back), base.carry)), turn = (base.under?.turn ?? 0) + stands.turn;
  const own = boxRound(shapesOf(mine, { ...stands, at: [0, 0, 0], turn: turn - base.turn }, t, NOWHERE)), r = out[0] ? 0 : 2, k = 2 - r, wide = own[1][r] - own[0][r], at = [0, 0, 0];
  at[r] = out[r] > 0 ? theirs[1][r] - own[0][r] + (gap ?? wide * GAP) : theirs[0][r] - own[1][r] - (gap ?? wide * GAP);
  at[k] = middle(theirs)[k] - middle(own)[k];
  const put = pointIn(back, at);
  return base.under ? onTop(mine, stands, base.under, { part: base.under.part, off: [0, 0], middle: put }, t) : { at: put, turn, tilt: stands.tilt, node: null };
}

/**
 * Where `mine`, a thing as it is drawn (stand.js) that `stands` {turn, tilt, dials}, is at t when it is put where `spot` says: {at, turn, tilt, node, hold, turned, tipped}, `node` the part of
 * the other it is on and null when it is on nothing; or {why} it cannot be. Its `turn` is told from what it is on; `faces` in its place is the way it faces in the scene, and keeps to.
 *
 * `base` is what the spot is told from, as it is at t: {name, thing, own: {at, turn, tilt, dials}, carry, at, turn}, `own` in its own tracks and `at` and `turn` in the scene; and `under`, the
 * same of what that one stands on, with the `part` of it, or null.
 */
export function restOf(mine, { faces, ...own }, base, spot, t) {
  const stands = faces === undefined ? own : { ...own, turn: faces - (spot.on === undefined ? base.under?.turn ?? 0 : base.turn) };
  if (!shapesOf(mine, { ...stands, at: [0, 0, 0] }, t, NOWHERE).length) return { why: `has no size of its own yet: ${named(mine.name)} cannot be put on anything` };
  return spot.on === undefined ? beside(mine, stands, base, spot, t) : (spot.side === 'top' ? onTop : onSide)(mine, stands, base, spot, t);
}
