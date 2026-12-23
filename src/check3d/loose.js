/**
 * Parts of a drawing that touch none of the rest of it, though they are near: a brow in front of its face, a lid above its jar.
 * What is far from the rest is meant to be, as a moon is.
 */
import { boxRound, middleSize, nearPairs } from './shapes.js';
import { boxesApart, gapOf } from './meet.js';

/** How near is touching, and how far is meant, as shares of how big the whole and the part are. Ours. */
export const APART = Object.freeze({ touches: 0.004, meant: 0.25 });

/** The parts that hang loose in one thing's shapes: [{thing, part, gap, otherPart, size, round, ids}], `otherPart` the one nearest it. A skin is one piece. */
export function looseParts(shapes) {
  const firm = shapes.filter((s) => !s.flat && !s.comes), by = firm.map((_, i) => i), root = (i) => { while (by[i] !== i) i = by[i] = by[by[i]]; return i; }, place = new Map(firm.map((s, i) => [s, i])), close = APART.touches * middleSize(boxRound(firm)), skins = new Map();
  firm.forEach((s, i) => { if (s.skin === null) return; if (skins.has(s.skin)) by[root(i)] = root(skins.get(s.skin)); else skins.set(s.skin, i); });
  for (const [a, b] of nearPairs(firm, close)) { const [i, k] = [root(place.get(a)), root(place.get(b))]; if (i !== k && gapOf(a, b) <= close) by[i] = k; }
  if (!firm.length) return [];
  const pieces = new Map();
  firm.forEach((s, i) => { const r = root(i); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(s); });
  const bulk = (piece) => { const [a, b] = boxRound(piece); return a.reduce((n, v, r) => n * Math.max(1e-9, b[r] - v), 1); }, all = [...pieces.values()], main = all.reduce((x, y) => (bulk(y) > bulk(x) ? y : x), []);
  return all.filter((piece) => piece !== main).flatMap((piece) => {
    const size = middleSize(boxRound(piece));
    let gap = size * APART.meant, near = null;
    for (const s of piece) for (const o of firm) if (!piece.includes(o) && boxesApart(s.box, o.box) < gap) { const d = gapOf(s, o); if (d < gap) { gap = d; near = [s, o]; } }
    return near === null ? [] : [{ thing: piece[0].thing, part: near[0].part, named: near[0].named, gap, otherPart: near[1].part, otherNamed: near[1].named, size, round: boxRound(piece), ids: piece.map((s) => s.id) }];
  });
}
