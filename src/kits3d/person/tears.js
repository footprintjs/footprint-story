/** A tear down each cheek: a drop that leaves a wet line. `tears` 0 has none, 1 is one at the jaw. */
import { sides } from '../shape.js';

const PATH = [[4.7, 12.7], [5.4, 10.4], [5.8, 8.2], [5.6, 6.3]], STEPS = 9, LINE = 14;
const along = (t) => { const i = Math.min(PATH.length - 2, Math.floor(t * (PATH.length - 1))), k = t * (PATH.length - 1) - i; return PATH[i].map((v, n) => v + (PATH[i + 1][n] - v) * k); };

export function tears(on) {
  return sides((s) => {
    const spot = (t, out) => { const [x, y] = along(t); return on([s * x, y], out).at; };
    const runs = Array.from({ length: STEPS }, (_, i) => ({ by: 'tears', from: i / STEPS, to: (i + 1) / STEPS, at: spot((i + 1) / STEPS, 0.05).map((v, k) => v - spot(i / STEPS, 0.05)[k]) }));
    return { moves: [{ by: 'grin', at: [s * 0.4, 0.9, 0.9] }], parts: [
      { ball: [0.42, 0.55, 0.26], at: spot(0, 0.05), paint: 'wet', grow: 0.01, moves: [{ by: 'tears', to: 0.08, grow: 1 }, ...runs] },
      ...Array.from({ length: LINE }, (_, i) => ({ ball: [0.15 + 0.13 * i / LINE, 0.46, 0.04], at: spot(i / LINE, 0), paint: 'streak', grow: 0.01, moves: [{ by: 'tears', from: i / LINE, to: (i + 1) / LINE, grow: 1 }] })),
    ] };
  });
}
