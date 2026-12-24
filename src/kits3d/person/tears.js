/**
 * A tear down each cheek: a drop that leaves a wet line. `tears` is how much of them is there, and `fall` how far down they have run, 1 being at the jaw.
 * WHY two dials: tears that go away fade where they are, and only then is their way down wound back; with one dial they would run up again.
 */
import { sides } from '../shape.js';

const PATH = [[4.7, 12.7], [5.4, 10.4], [5.8, 8.2], [5.6, 6.3]], STEPS = 9, LINE = 14;
const along = (t) => { const i = Math.min(PATH.length - 2, Math.floor(t * (PATH.length - 1))), k = t * (PATH.length - 1) - i; return PATH[i].map((v, n) => v + (PATH[i + 1][n] - v) * k); };

export function tears(on) {
  return sides((s) => {
    const spot = (t, out) => { const [x, y] = along(t); return on([s * x, y], out); }, way = Array.from({ length: STEPS + 1 }, (_, i) => spot(i / STEPS, 0.05));
    const runs = way.slice(1).map(({ at }, i) => ({ by: 'fall', from: i / STEPS, to: (i + 1) / STEPS, at: at.map((v, k) => v - way[i].at[k]) }));
    return { show: 0, moves: [{ by: 'tears', show: 1 }], parts: [
      // the face under the drop is the jaw's, where it ends up and stays
      { ball: [0.42, 0.55, 0.26], at: way[0].at, paint: 'wet', grow: 0.01, moves: [{ by: 'fall', to: 0.08, grow: 1 }, ...runs, ...way[STEPS].moves] },
      ...Array.from({ length: LINE }, (_, i) => { const { at, moves } = spot(i / LINE, 0.015); return { ball: [0.15 + 0.13 * i / LINE, 0.46, 0.04], at, paint: 'streak', grow: 0.01, moves: [{ by: 'fall', from: i / LINE, to: (i + 1) / LINE, grow: 1 }, ...moves] }; }),
    ] };
  });
}
