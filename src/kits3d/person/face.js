/**
 * The head's own shapes, melted into one skin, in centimetres from the neck's joint: a skull, a jaw, cheeks, a nose, ears, and what each dial does to them.
 * WHY the cheeks and the chin have dials: a smile that moves only a mouth looks stuck on; it is the cheek coming up under the eye that is read as glad.
 */
import { sides, told } from '../shape.js';
import { frontOf } from '../front.js';

const MELT = 1.7;
/** How finely the face is made to be felt for: coarser than it is drawn, and within a third of a millimetre of it. */
const FELT = 72;
/** How far each dial takes a shape, {dial: [x, y, z]}, as moves. */
const goes = (by) => Object.entries(by).map(([dial, at]) => ({ by: dial, at }));

/** Each a ball: r, where it is, its paint, how far it melts, and what moves it. */
const SHAPES = [
  { r: [11, 12, 11.4], at: [0, 17.2, -0.6] },
  { r: [8.5, 8.8, 8.6], at: [0, 9.5, 1.9], by: { open: [0, -0.5, 0], talk: [0, -0.25, 0] } },
  { r: [4.3, 2.6, 3], at: [0, 3, 6.7], melt: 3.2, by: { open: [0, -2.3, -0.7], talk: [0, -1.2, -0.3], press: [0, 0.3, 0.3], pout: [0, 0.8, 0.6], quiver: [0, 0.3, 0.2] } },
  ...sides((s) => ({ r: [3.1, 2.7, 2.5], at: [s * 4.6, 9.7, 6.8], paint: 'blush', melt: 2.8, by: { grin: [s * 0.6, 1.4, 0.9], sag: [-s * 0.2, -0.8, -0.2], open: [-s * 0.3, -0.5, -0.2], squint: [0, 0.4, 0.2] } })),
  ...sides((s) => ({ r: [3.4, 1.1, 1.8], at: [s * 4, 18.9, 8.3], turn: [0, s * 22, 0], melt: 2, by: { brows: [0, 1.4, -0.3], worry: [-s * 0.3, 1.2, 0.2], knit: [-s * 0.8, -0.5, 0.5] } })),
  { r: [0.95, 3, 1.05], at: [0, 14, 10.3], melt: 1.4 }, { r: [1.55, 1.2, 1.65], at: [0, 11.3, 11.6], paint: 'blush', melt: 0.9 },
  ...sides((s) => ({ r: [0.85, 0.7, 0.9], at: [s * 1.35, 11, 10.7], melt: 0.7, by: { flare: [s * 0.35, 0.2, 0] } })),
  ...sides((s) => ({ r: [1.2, 2.5, 1.8], at: [s * 10.9, 13.2, -0.8], paint: 'blush', melt: 0.8 })),
];
const ball = ({ r, at, turn, paint = 'skin', melt, by }) => ({ ball: r, at, ...(turn ? { turn } : {}), paint, ...(melt ? { melt } : {}), ...(by ? { moves: goes(by) } : {}) });

/** The face's shapes for its skin, and the neck they stand on: `head` turns with the neck, `neck` stays with the back. */
export const faceShapes = () => ({ head: SHAPES.map(ball), neck: [{ bar: [[0, 4.5, -1.4], [0, -5, -1.4]], thick: 9.4, paint: 'skin' }], melt: MELT, fine: 150 });

/**
 * What lies on the face: `on([x, y], out, by)` is where such a thing is, `out` proud of the skin, and the moves that take it along, {at, moves}. `by` says how far each dial
 * takes it over the face, {dial: [x, y, z?]}; what the dials do to the face below it comes with that.
 */
export function layingOn(dials) {
  const under = [...new Set(SHAPES.flatMap((s) => Object.keys(s.by ?? {})))], paints = { skin: { colour: '#808080' }, blush: { colour: '#808080' } };
  const front = frontOf({ paints, dials, parts: [{ skin: SHAPES.map(ball).map(told), melt: MELT, fine: FELT }] });
  return ([x, y], out, by = {}) => {
    const z = front(x, y), moves = [];
    for (const dial of new Set([...under, ...Object.keys(by)])) {
      const [dx, dy, dz = 0] = by[dial] ?? [0, 0], at = [dx, dy, front(x + dx, y + dy, dial) - z + dz];
      if (at.some((v) => Math.abs(v) > 0.004)) moves.push({ by: dial, at });
    }
    return { at: [x, y, z + out], moves };
  };
}
