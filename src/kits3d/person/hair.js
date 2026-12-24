/** Ways to have hair, each the shapes of one skin on the head, in centimetres from the neck's joint. */
import { sides } from '../shape.js';

/** The crown, high enough in front to leave a forehead, and the back of the head. */
const cap = [{ ball: [11.7, 9.6, 10.6], at: [0, 21.6, -2.6] }, { ball: [11.5, 10.4, 8.6], at: [0, 15.6, -4.6] }];
/** A wave of hair swept off the forehead to one side, and the side it comes from. */
const swept = [{ ball: [7.4, 2.9, 4.4], at: [-2.6, 27.4, 5], turn: [28, -12, 16] }, { ball: [5, 2.7, 4.8], at: [-7.6, 24.2, 3.4], turn: [20, -30, 38] }, { ball: [4.2, 2.6, 4.6], at: [6.6, 26.4, 3.6], turn: [26, 24, -34] }];
const burns = sides((s) => ({ ball: [0.9, 3.2, 1.7], at: [s * 10.5, 16.4, 0.9], melt: 1.2 }));

export const HAIR = Object.freeze({
  short: () => [...cap, ...swept, ...burns],
  bob: () => [...cap, ...swept, ...sides((s) => ({ ball: [3.4, 9.6, 6.6], at: [s * 10.4, 13.6, -2], turn: [0, 0, s * 4], melt: 2.4 })), ...sides((s) => ({ ball: [5, 6, 5.4], at: [s * 7, 8.6, -6.6], melt: 3 })), { ball: [9, 7, 4.6], at: [0, 9, -8.6], melt: 3 }],
  bun: () => [...cap, ...swept, ...burns, { ball: [4.6, 4.2, 4.6], at: [0, 32.4, -6], melt: 1.1 }],
  curls: () => [...cap, ...Array.from({ length: 34 }, (_, i) => {
    // even over the crown, by the golden angle, and none low on the face
    const y = 1 - (i + 0.5) / 34 * 1.35, a = i * 2.39996, w = Math.sqrt(1 - y * y), x = Math.cos(a) * w, z = Math.sin(a) * w;
    return z > 0.3 && y < 0.42 ? null : { ball: 3 + 0.5 * Math.sin(i * 1.7), at: [x * 10.8, 20 + y * 10, -1.8 + z * 10.4], melt: 0.6 };
  }).filter(Boolean)],
  none: () => [],
});
