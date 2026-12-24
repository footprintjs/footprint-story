/** Two brows, each a row of balls along a curve that lies on the face: `t` is 0 at the nose and 1 at the temple. */
import { both, sides } from '../shape.js';

const COUNT = 11;
export function brows(on) {
  return { melt: 0.6, fine: 150, skin: sides((s) => Array.from({ length: COUNT }, (_, i) => {
    const t = i / (COUNT - 1), x = 2 + 5.5 * t, y = 18.95 + 2.7 * t * (0.98 - t), inner = Math.max(0, 1 - t * 1.6), r = 0.56 * (1 - 0.42 * t ** 2), laid = on([s * x, y], 0.25 + 0.5 * t * t, { brows: [0, 1.7], worry: [-s * 0.4 * inner, 2.1 - 3 * t], knit: [-s * 0.8 * inner, -0.8 * inner - 0.2], quirk: s > 0 ? [0, 1.9 - 0.5 * Math.abs(t - 0.6)] : [-s * 0.2 * inner, -0.55] });
    // the dial that lifts them lowers them too, less
    const lift = laid.moves.find((m) => m.by === 'brows');
    return { ball: [r * 1.15, r, r * 0.8], at: laid.at, paint: 'brow', moves: [...laid.moves.filter((m) => m !== lift), ...both('brows', (k) => ({ at: k > 0 ? lift.at : [-s * 0.15, -1.15 + 0.5 * t, 0.15] }))] };
  })) };
}
