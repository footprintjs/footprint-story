/**
 * How far a point is from an outline spun about y: a cup, a cone, a hoop. `outline` is [radius, y] by turns, and what is
 * between it and the axis is inside; one that ends where it began (a hoop) is inside itself.
 */
import { undone } from './field.js';

/** As field.js · distanceTo gives a block's: the distance as a function of a point, about where the solid is in the space `m`. */
export function distanceToTurned({ outline }, m) {
  const back = undone(m);
  if (!back) return null;
  const line = outline.map(([r, y]) => [r, y]), [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11] = back, scale = Math.cbrt(Math.abs(b0 * (b4 * b8 - b5 * b7) - b3 * (b1 * b8 - b2 * b7) + b6 * (b1 * b5 - b2 * b4))) || 1;
  if (line[0][0] !== line.at(-1)[0] || line[0][1] !== line.at(-1)[1]) line.push([0, line.at(-1)[1]], [0, line[0][1]], line[0]);
  return (x, y, z) => {
    const px = b0 * x + b3 * y + b6 * z + b9, py = b1 * x + b4 * y + b7 * z + b10, pz = b2 * x + b5 * y + b8 * z + b11, r = Math.sqrt(px * px + pz * pz);
    let near = Infinity, within = false;
    for (let i = 1; i < line.length; i++) {
      const [ar, ay] = line[i - 1], [br, by] = line[i], dr = br - ar, dy = by - ay, l = dr * dr + dy * dy, u = l ? Math.max(0, Math.min(1, ((r - ar) * dr + (py - ay) * dy) / l)) : 0;
      // the axis is where the two halves meet, not a side
      if (ar || br) near = Math.min(near, (r - ar - dr * u) ** 2 + (py - ay - dy * u) ** 2);
      if ((ay > py) !== (by > py) && r < ar + (py - ay) / dy * dr) within = !within;
    }
    return (within ? -1 : 1) * Math.sqrt(near) / scale;
  };
}
