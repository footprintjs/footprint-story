/**
 * How far a point is from an outline spun about y: a cup, a cone, a hoop. `outline` is [radius, y] by turns, and what is
 * between it and the axis is inside; one that ends where it began (a hoop) is inside itself.
 *
 * It is asked millions of times, and an outline may have hundreds of points. So its sides are taken a few at a time, each few in a
 * box: a few whose box is farther off than the nearest side found so far are not looked at.
 */
const FEW = 8;

/** The sides in their boxes: [{sides: [ar, ay, br, by, …], low: [r, y], high: [r, y]}]. */
function boxed(line) {
  const out = [];
  for (let from = 1; from < line.length; from += FEW) {
    const own = line.slice(from - 1, from + FEW), rs = own.map((p) => p[0]), ys = own.map((p) => p[1]);
    out.push({ sides: Float64Array.from(own.slice(1).flatMap((p, i) => [...own[i], ...p])), low: [Math.min(...rs), Math.min(...ys)], high: [Math.max(...rs), Math.max(...ys)] });
  }
  return out;
}

/** A turned shape's own distance, as field.js · ownBlock gives a block's: `slope` is given which way it grows. */
export function ownTurned({ outline }) {
  const line = outline.map(([r, y]) => [r, y]);
  if (line[0][0] !== line.at(-1)[0] || line[0][1] !== line.at(-1)[1]) line.push([0, line.at(-1)[1]], [0, line[0][1]], line[0]);
  const boxes = boxed(line), least = Math.max(...line.flat().map(Math.abs)) * 1e-9;
  // which way round it is drawn, and so which of a side's two faces is its outside
  const turns = Math.sign(line.reduce((n, [r, y], i) => { const [br, by] = line[(i + 1) % line.length]; return n + r * by - br * y; }, 0)) || 1;
  return (x, y, z, slope) => {
    const r = Math.sqrt(x * x + z * z);
    let near = Infinity, within = false, nr = 0, ny = 1, sr = 0, sy = 1;
    for (const { sides, low, high } of boxes) {
      const offR = Math.max(0, low[0] - r, r - high[0]), offY = Math.max(0, low[1] - y, y - high[1]);
      // a side can still be crossed on the way out to the right when it is not the nearest one
      if (offR * offR + offY * offY >= near && (offY > 0 || r > high[0])) continue;
      for (let i = 0; i < sides.length; i += 4) {
        const ar = sides[i], ay = sides[i + 1], br = sides[i + 2], by = sides[i + 3], dr = br - ar, dy = by - ay, l = dr * dr + dy * dy, u = l ? Math.max(0, Math.min(1, ((r - ar) * dr + (y - ay) * dy) / l)) : 0;
        // the axis is where the two halves meet, not a side
        if (ar || br) { const er = r - ar - dr * u, ey = y - ay - dy * u, d = er * er + ey * ey; if (d < near) { near = d; nr = er; ny = ey; sr = dy; sy = -dr; } }
        if ((ay > y) !== (by > y) && r < ar + (y - ay) / dy * dr) within = !within;
      }
    }
    // away from the nearest side when it is outside, towards it when it is inside, and square to the side when it is on it
    const d = Math.sqrt(near), on = d <= least, k = on ? turns / (Math.sqrt(sr * sr + sy * sy) || 1) : (within ? -1 : 1) / d, out = (on ? sr : nr) * k;
    slope[0] = r > least ? out * x / r : out; slope[1] = (on ? sy : ny) * k; slope[2] = r > least ? out * z / r : 0;
    return within ? -d : d;
  };
}
