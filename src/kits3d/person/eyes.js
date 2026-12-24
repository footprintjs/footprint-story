/**
 * Two eyes: a ball, an iris that turns with the look, half shells for lids that close over it, lashes, and the water that stands on the lower one.
 * WHY shells and not a lid melted into the face: a lid has to slide over the ball and stop at a line, and that line is what tells tired from afraid.
 */
import { arc, both, sides } from '../shape.js';

/** An eye is a ball, WIDE times as wide as it is high; its iris is round for all that. */
const R = 2.6, WIDE = 1.16, AT = [4.55, 14.9, 7.55];
/** Half a shell a little bigger than the eye, open below; the upper one is over the lower. */
const shell = (out) => [...arc(R + out + 0.26, 0, 90, 10), ...arc(R + out, 90, 0, 10)];
/** The edge of the upper lid, dark: a ring thickest over the iris, that goes into the lid at both corners. */
const LASH = [[R - 0.1, -0.2], [R + 0.42, -0.2], [R + 0.6, 0], [R + 0.42, 0.18], [R - 0.1, 0.14]];

const ball = [
  { ball: R, paint: 'white' },
  { moves: [...both('look x', (k) => ({ turn: [0, k * 26, 0] })), ...both('look y', (k) => ({ turn: [-k * 20, 0, 0] }))], parts: [
    { ball: [1.5 / WIDE, 1.5, 0.6], at: [0, 0, R - 0.47], paint: 'iris', moves: [{ by: 'wide', grow: [0.88, 0.88, 1] }] },
    { ball: [0.8 / WIDE, 0.8, 0.28], at: [0, 0, R - 0.06], paint: 'pupil', moves: [{ by: 'wide', grow: [0.75, 0.75, 1] }] }] },
  { ball: [0.38 / WIDE, 0.38, 0.1], at: [-0.65, 0.85, R - 0.22], turn: [-18, -14, 0], paint: 'glint' },
];
/** The upper lid from its rest, a little of the iris under it: shut by a blink, and by what it feels: `droop` 1 is heavy and 2 shut. `slope` 1 lets its outer end fall, −1 its inner one. */
const upper = (s) => ({ moves: both('slope', (k) => ({ turn: [0, 0, -s * k * 14] })), parts: [{ turn: [-28, 0, 0], moves: [
  { by: 'lids', from: 1, to: 0, turn: [50, 0, 0] }, { by: 'wide', turn: [-24, 0, 0] }, { by: 'droop', turn: [21, 0, 0] }, { by: 'droop', from: 1, to: 2, turn: [29, 0, 0] }, ...both('look y', (k) => ({ turn: [k > 0 ? -6 : 13, 0, 0] })), { by: 'grin', turn: [4, 0, 0] }, { by: 'squint', turn: [6, 0, 0] }], parts: [
  { turned: shell(0.1), sides: 40, paint: 'lid' }, { turned: LASH, sides: 48, paint: 'lash', grow: [0.93, 1, 1] }] }] });
const lower = { turn: [0, 0, 180], parts: [{ turn: [-39, 0, 0], moves: [
  { by: 'lids', from: 1, to: 0, turn: [14, 0, 0] }, { by: 'droop', from: 1, to: 2, turn: [14, 0, 0] }, { by: 'squint', turn: [21, 0, 0] }, { by: 'grin', turn: [10, 0, 0] }, { by: 'wide', turn: [-5, 0, 0] }], parts: [{ turned: shell(0.05), sides: 40, paint: 'lid' }] }] };
const water = { at: [0, -1.62, 2], turn: [38, 0, 0], grow: 0.01, moves: [{ by: 'water', grow: 1 }, { by: 'grin', at: [0, 0.35, 0.12] }, { by: 'squint', at: [0, 0.6, 0.2] }, { by: 'lids', from: 1, to: 0, at: [0, 0, -0.5] }], parts: [{ ball: [1.2, 0.2, 0.3], paint: 'wet' }] };

export const eyes = () => sides((s) => ({ name: `eye ${s > 0 ? 'left' : 'right'}`, at: [s * AT[0], AT[1], AT[2]], turn: [0, s * 5, 0], grow: [WIDE, 1, 1], parts: [...ball, upper(s), lower, water] }));
