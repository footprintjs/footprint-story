/**
 * What each point of a skin goes with: the few nodes that carry it when the body moves, and the few paints it shows.
 *
 * A point belongs most to the shape it is nearest, and a little to the ones about as near: so an elbow bends over a stretch
 * and not at a line, and a white cheek runs into a brown one. The shares are then evened out over the mesh, which takes the
 * pinch out of a bend.
 */
const EVENED = 4;

/** The points next to each point, from the faces round it: [start of each point's list …], [the lists]. */
function besideOf(faces, count) {
  const beside = Array.from({ length: count }, () => []);
  for (let q = 0; q < faces.length; q += 4) for (let i = 0; i < 4; i++) beside[faces[q + i]].push(faces[q + (i + 1) % 4]);
  return beside;
}

/** How far past the nearest shape another still has a share, in widths: beyond it the share would be under LEAST. */
const LEAST = 0.004;
export const REACHES = Math.sqrt(-Math.log(LEAST) / 2);

/** How finely a share is told. */
const PARTS = 1e4;
/**
 * Shares by group: `nears[p]` are the shapes that matter at point p, `groupOf(shape)` a shape's group of `groups`, `wide` how
 * far a share reaches past the nearest one. Gives the `most` largest of each point, {of: [group …], share: [0 … 1 …]}, `most` a
 * point, adding up to 1.
 */
export function sharesOf(points, faces, nears, groupOf, { groups, wide, most, evened = EVENED }) {
  const count = points.length / 3;
  let shares = new Float32Array(count * groups);
  const near = new Float64Array(groups);
  for (let p = 0; p < count; p++) {
    near.fill(Infinity);
    for (const s of nears[p]) { const g = groupOf(s); near[g] = Math.min(near[g], s.far(points[p * 3], points[p * 3 + 1], points[p * 3 + 2])); }
    let least = Infinity, sum = 0;
    for (let g = 0; g < groups; g++) least = Math.min(least, near[g]);
    for (let g = 0; g < groups; g++) { const w = Math.exp(-(((near[g] - least) / wide) ** 2) * 2); shares[p * groups + g] = w > LEAST ? w : 0; sum += w > LEAST ? w : 0; }
    for (let g = 0; g < groups; g++) shares[p * groups + g] /= sum;
  }
  const beside = besideOf(faces, count);
  for (let r = 0; r < evened; r++) {
    const next = new Float32Array(shares.length);
    for (let p = 0; p < count; p++) for (let g = 0; g < groups; g++) { let n = shares[p * groups + g]; for (const q of beside[p]) n += shares[q * groups + g]; next[p * groups + g] = n / (beside[p].length + 1); }
    shares = next;
  }
  const of = [], share = [];
  for (let p = 0; p < count; p++) {
    const top = [];
    for (let k = 0; k < Math.min(most, groups); k++) { let best = -1; for (let g = 0; g < groups; g++) if ((best < 0 || shares[p * groups + g] > shares[p * groups + best]) && !top.includes(g)) best = g; top.push(best); }
    const sum = top.reduce((n, g) => n + shares[p * groups + g], 0);
    // in whole parts, the largest taking what rounding left: shares that add up to a little more than 1 put a point that much too far from the scene's middle, and a body far out went rough
    const parts = top.map((g) => Math.round(shares[p * groups + g] / sum * PARTS));
    parts[0] += PARTS - parts.reduce((n, v) => n + v, 0);
    for (let k = 0; k < most; k++) { of.push(top[k] ?? 0); share.push((parts[k] ?? 0) / PARTS); }
  }
  return { of, share };
}
