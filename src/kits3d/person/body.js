/**
 * The body under the head, in centimetres from the ground: a back that bends at the waist, shoulders on it that rise and fall, and limbs in clothes.
 * WHY the shoulders are parts of their own: they are half of what a body says, and the arms start from them (model3d · `arms.on`).
 */
import { both, sides } from '../shape.js';
import { cuffs, hands, shoes, sleeves, trousers } from './limbs.js';

export const WAIST = [0, 93, -1], NECK = [0, 126.5, 0.2];
const ARM = [24, 22.5], LEG = [37, 34.5], ANKLE = 7.6;
const BODY = { arms: { at: [15.8, 116.6, -0.6], long: ARM, on: 'shoulder', rest: { out: 7, bend: 14, raise: 2 } }, legs: { at: [6.6, 81, 0], long: LEG, foot: [7.6, ANKLE, 0], toes: 9 }, neck: NECK, face: { at: 139.5, r: 14.5, on: 'head' } };

/** All that goes with the back, from the waist up; what is in it is written from the ground, as the rest is. */
export const onBack = (parts) => ({ at: WAIST, moves: [...both('lean', (k) => ({ turn: [k * 16, 0, 0] })), { by: 'slump', turn: [9, 0, 0], at: [0, -1.6, 0] }, ...both('sway', (k) => ({ turn: [0, 0, -k * 6] })), ...both('twist', (k) => ({ turn: [0, k * 22, 0] })), ...both('heave', (k) => ({ at: [0, k * 1.1, 0], turn: [k * 1.2, 0, 0] }))],
  parts: [{ at: WAIST.map((v) => -v), parts }] });
/** All that goes with the head, from the neck's joint; it takes some of the back's bend out again, so eyes stay on what they look at. */
export const onHead = (parts) => ({ name: 'head', moves: [...both('nod', (k) => ({ turn: [k * 24, 0, 0] })), ...both('tip', (k) => ({ turn: [0, 0, -k * 16] })), { by: 'jut', at: [0, -0.8, 2.8], turn: [-4, 0, 0] }, ...both('lean', (k) => ({ turn: [-k * 10, 0, 0] })), { by: 'slump', turn: [-4, 0, 0], at: [0, -0.4, 1.4] }, ...both('shrug', (k) => ({ at: [0, k > 0 ? -1.4 : 0.4, 0] })), ...both('heave', (k) => ({ turn: [-k * 2, 0, 0] }))], parts });

/** The top of the clothes, on the back: a trunk that breathes, and two shoulders. */
const trunk = [
  { turned: [[0, 86.4], [9.2, 86.4], [9.5, 88], [9.1, 94], [9.4, 102], [9.7, 110], [8, 117], [0, 120]], sides: 48, grow: [1.36, 1, 1], paint: 'top' }, { ball: [13.8, 13.4, 9.5], at: [0, 109.6, 0], paint: 'top', moves: [{ by: 'breath', at: [0, 0.5, 0.4], grow: [1.02, 1.03, 1.08] }] },
  { ball: [7, 4.4, 6], at: [0, 120.8, -1], paint: 'top' }, { bar: [[-9.2, 118, -1.2], [9.2, 118, -1.2]], thick: 9, paint: 'top' },
  ...sides((s, side) => ({ name: `shoulder ${side}`, at: [s * 13.2, 116.6, -0.6], moves: [...both('shrug', (k) => ({ at: k > 0 ? [-s * 0.9, 4.2, 0.6] : [-s * 0.2, -1.6, 0.4] })), { by: 'slump', at: [-s * 1.3, -1.8, 2.6] }, { by: 'breath', at: [s * 0.2, 0.7, 0.2] }], parts: [{ ball: [4.3, 4.2, 4.5], paint: 'top' }] })),
];
/** A knitted edge round the trunk, wider than it is deep. */
const hem = { grow: [1.36, 1, 1], at: [0, 87.4, 0], parts: [{ turned: [[8.6, -1.9], [9.5, -2], [9.9, -1], [9.9, 1.2], [9.4, 2], [8.6, 2]], sides: 64, paint: 'rib' }] };
const collar = { turned: [[4, -1.6], [6, -1.8], [6.3, 0.2], [5.7, 1.7], [4.6, 1.9], [4, 1.2]], at: [0, 123.4, -0.9], turn: [8, 0, 0], paint: 'rib' };

/** {body, parts}: a top and trousers, each a skin of its own so their edges are sharp, the hands, the shoes and the trims. */
export const figure = () => ({ body: BODY, parts: [
  { melt: 3.2, fine: 150, skin: [onBack(trunk), ...sleeves(ARM)] },
  { melt: 2.4, fine: 130, skin: [{ ball: [12, 9.5, 8.8], at: [0, 85, 0], paint: 'bottom' }, ...trousers(LEG)] },
  onBack([hem, collar]), ...cuffs(ARM[1]), ...hands(), ...shoes(ANKLE),
] });
