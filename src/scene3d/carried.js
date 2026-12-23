/**
 * A cloth taken along when what wears it is stretched: a curtain that opens, a flag on a part that grows from nothing.
 *
 * WHY not left to its steps (soft/cloth.js): they take whatever moves a point for speed, and a cloth cut longer from one step to
 * the next would be thrown. WHY not the stretch alone: a flag held at its side hangs down, so as its part grows wider what grows
 * longer is what hangs. So each point goes the way the stretch takes it, and is then as far from the held point it is tied to as
 * its thread is now long, slack or taut as it was.
 */
import { NOWHERE, inside, pointIn } from '../model3d/matrix.js';
import { undone } from '../model3d/skin/field.js';
import { longIn } from '../soft/cloth.js';

const dot = (m, i, j) => m[i] * m[j] + m[i + 1] * m[j + 1] + m[i + 2] * m[j + 2];
/** What a place makes of a flat thing in it: how it is spread (cloth.js · longIn), and how many times wider it is, both ways taken together. */
export function spreadIn(m) { const [xx, xy, yy] = [dot(m, 0, 0), dot(m, 0, 3), dot(m, 3, 3)]; return { spread: [xx, xy, yy], wide: Math.sqrt(Math.sqrt(Math.max(0, xx * yy - xy * xy))) }; }

/** Points [x, y, z …] taken where `m` takes them, in place. */
export function taken(x, m) { for (let i = 0; i < x.length; i += 3) { const p = pointIn(m, [x[i], x[i + 1], x[i + 2]]); x[i] = p[0]; x[i + 1] = p[1]; x[i + 2] = p[2]; } }

/** A cloth's place with a depth square to it and as deep as it is wide. WHY: a cloth has none, and how deep its part is says nothing of it. */
function deepened(m) {
  const n = [m[1] * m[5] - m[2] * m[4], m[2] * m[3] - m[0] * m[5], m[0] * m[4] - m[1] * m[3]], long = Math.hypot(...n), k = long > 0 ? spreadIn(m).wide / long : 0;
  return [...m.slice(0, 6), ...n.map((v) => v * k), ...m.slice(9)];
}
/** What takes a cloth from the place `was` to the place `now`, turn and all; null when `was` is flattened to nothing. */
export function wayTo(was, now) { const back = undone(deepened(was)); return back && inside(deepened(now), back); }
const AXES = [0, 3, 6], long = (m, k) => Math.hypot(m[k], m[k + 1], m[k + 2]);
/** A place with every axis it has lost, flattened to nothing, put back one long and square to the other two. */
function whole(m) {
  const out = [...m];
  AXES.forEach((k, i) => { const [a, b] = [AXES[(i + 1) % 3], AXES[(i + 2) % 3]]; if (long(m, k) === 0) { const n = [m[a + 1] * m[b + 2] - m[a + 2] * m[b + 1], m[a + 2] * m[b] - m[a] * m[b + 2], m[a] * m[b + 1] - m[a + 1] * m[b]], l = Math.hypot(...n) || 1; n.forEach((v, r) => { out[k + r] = v / l; }); } });
  return out;
}
/** Whether a part is stretched otherwise in one place than in the other. */
export const isStretched = (was, now) => AXES.some((k) => Math.abs(long(was, k) - long(now, k)) > 1e-9 * Math.max(long(was, k), long(now, k)));
/** How a node stands on the one it is on, each as a place, an axis that one has lost put back. */
const onto = (under, m) => { const back = undone(whole(under)); return back && inside(back, m); };
/**
 * What takes a cloth, and everything round it, to where it would be had the parts it is `on` only been stretched in a step: each
 * about its own joint, turned as it was. `on` are they from the whole thing down, `before` and `after` the places of
 * all nodes. Null when the last of them had shrunk to nothing.
 *
 * WHY about the joint and not the cloth's own middle: a curtain's rail is there, and stays; about the middle the cloth would be left
 * above it at every step. WHY everything round it, on that part or not: the roof over a curtain comes up with it, and one left behind
 * would go through the cloth and throw it up; so all is as near the cloth as it was, and goes from there to where it is after the
 * step. What else moves, the cloth's own part or an arm beside it, is left to the steps in the same way.
 */
export function stretchOf(on, before, after) {
  let taking = NOWHERE;
  for (let i = 0; i < on.length; i++) {
    const was = whole(before[on[i]]), back = undone(was), had = i ? onto(before[on[i - 1]], before[on[i]]) : was, now = i ? onto(after[on[i - 1]], after[on[i]]) : after[on[i]];
    if (!back || !had || !now) return null;
    // an axis that is lost, before or after, is not stretched: how deep a flat part was says nothing of what is round it
    const by = AXES.map((k) => (long(before[on[i]], k) > 0 && long(after[on[i]], k) > 0 ? long(now, k) / long(had, k) : 1));
    taking = inside(inside(taking, was.map((v, r) => (r < 9 ? v * by[Math.floor(r / 3)] : v))), back);
  }
  return taking;
}

/** A cloth's points taken along by `way`, its threads as long as `now` makes them where `was` had made them (both a `spread`). */
export function carried({ ties }, x, way, was, now) {
  const out = Float64Array.from(x);
  taken(out, way);
  for (let p = 0; p < ties.to.length; p++) {
    const t = ties.to[p], i = p * 3, j = t * 3, a = ties.way[p * 2], b = ties.way[p * 2 + 1];
    if (t < 0 || t === p) continue;
    const had = Math.hypot(x[i] - x[j], x[i + 1] - x[j + 1], x[i + 2] - x[j + 2]), has = Math.hypot(out[i] - out[j], out[i + 1] - out[j + 1], out[i + 2] - out[j + 2]), k = has > 0 ? had / longIn(was, a, b) * longIn(now, a, b) / has : 0;
    for (let r = 0; r < 3; r++) out[i + r] = out[j + r] + (out[i + r] - out[j + r]) * k;
  }
  return out;
}
