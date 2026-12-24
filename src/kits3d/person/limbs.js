/**
 * Arms and legs in clothes, hands with fingers and shoes, each drawn from its own joint along +y as model3d takes a body's limbs. Sizes in centimetres.
 * WHY a sleeve and a trouser leg are turned outlines: a limb gets thinner towards its end, and a bar does not.
 */
import { sides } from '../shape.js';

/** A tube from its joint, `from` thick at it and `to` at the other end, closed at both. */
const tube = (name, long, from, to, paint, melt) => ({ name, parts: [{ turned: [[0, -from * 0.7], [from * 0.72, -from * 0.45], [from, 0], [to, long], [to * 0.72, long + to * 0.4], [0, long + to * 0.6]], sides: 24, paint, melt }] });

/** The pieces that are one skin with the clothes: [upper, lower] for each side. */
export const sleeves = (long) => sides((s, side) => [tube(`arm ${side} upper`, long[0], 4.3, 3.5, 'top', 1.8), tube(`arm ${side} lower`, long[1], 3.5, 2.9, 'top', 0.4)]);
export const trousers = (long) => sides((s, side) => [tube(`leg ${side} upper`, long[0], 6.1, 4.9, 'bottom', 1.8), tube(`leg ${side} lower`, long[1], 4.9, 4.4, 'bottom', 0.4)]);
/** The edge of a sleeve. */
export const cuffs = (long) => sides((s, side) => ({ name: `arm ${side} lower`, parts: [{ turned: [[2.4, -1.4], [3.3, -1.5], [3.5, 0], [3.3, 1.4], [2.4, 1.3]], at: [0, long - 0.6, 0], paint: 'rib' }] }));

/**
 * A hand from its wrist, its palm to +z: a palm, four fingers in two pieces, and a thumb. `hand left` and `hand right` open it. Hanging, its thumb is in front and its palm to the thigh; as it opens it
 * turns its palm to where the elbow bends, so a wave shows it.
 */
const hand = (side) => {
  const s = side === 'left' ? 1 : -1, by = `hand ${side}`, finger = (x, long, i) => ({ at: [x, 6.6 - 0.35 * Math.abs(i - 1.4), 0.2], turn: [20 + i * 3, 0, -x * 1.5], moves: [{ by, turn: [-18 - i * 3, 0, -x * 4] }], parts: [
    { bar: [[0, 0, 0], [0, long * 0.55, 0]], thick: 1.9, paint: 'skin' }, { at: [0, long * 0.55, 0], turn: [26, 0, 0], moves: [{ by, turn: [-20, 0, 0] }], parts: [{ bar: [[0, 0, 0], [0, long * 0.42, 0]], thick: 1.7, paint: 'skin' }] }] });
  return { melt: 0.7, fine: 70, skin: [{ name: by, parts: [{ turn: [0, -s * 72, 0], moves: [{ by, turn: [0, s * 72, 0] }], parts: [
    { bar: [[0, -1.5, 0], [0, 2, 0]], thick: 4.4, paint: 'skin' }, { ball: [3.5, 3.9, 1.9], at: [0, 4, 0], paint: 'skin' },
    ...[2.45, 0.85, -0.8, -2.35].map((x, i) => finger(-s * x, [5, 5.8, 5.4, 4.3][i], i)),
    { at: [-s * 2.6, 2.2, 0.6], turn: [16, 0, s * 30], moves: [{ by, turn: [-8, 0, s * 20] }], parts: [{ bar: [[0, 0, 0], [0, 4.6, 0]], thick: 2.1, paint: 'skin' }] },
  ] }] }] };
};
/** A shoe about its ankle, `down` above the ground: a sole that lies flat, for a foot rolls on its edge, and what is on it, all of it above the sole's own underside. */
const shoe = (side, down) => ({ name: `foot ${side}`, parts: [
  { ball: [4.1, 4.9, 5.6], at: [0, -2.6, -0.6], paint: 'shoes' }, { ball: [4.25, 3.5, 9], at: [0, 3.55 - down, 4.6], paint: 'shoes' }, { turned: [[0, 0], [4, 0], [4.4, 0.5], [4.5, 1.6], [4.2, 2.1], [0, 2.1]], at: [0, -down, 3.9], grow: [1, 1, 2.35], paint: 'sole' },
] });
export const hands = () => ['left', 'right'].map(hand);
export const shoes = (down) => ['left', 'right'].map((side) => shoe(side, down));
