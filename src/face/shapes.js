/**
 * Mouth shapes: nine a drawing or a 3D face needs to look like it is talking, each as three numbers any face can use.
 *   open   how far the jaw drops        0 shut … 1 as wide as it goes
 *   wide   the corners of the mouth    −1 pulled in … 0 at rest … 1 stretched
 *   round  how far the lips push out    0 … 1
 *
 * WHY nine and not one per sound: animators draw a small fixed set, because the eye reads the shape and not the phoneme.
 * These are the classic Hanna-Barbera set, named here by what the mouth does; `letter` is the same shape in the letters
 * Rhubarb Lip Sync writes (A–H and X), so its cues can be used as they are (mouth.js · mouthFromCues).
 * The numbers are ours: starting choices, not measurements.
 */
const shape = (letter, open, wide, round) => Object.freeze({ letter, open, wide, round });

export const MOUTHS = Object.freeze({
  closed: shape('A', 0, 0, 0),            // m b p: the lips meet
  teeth: shape('B', 0.16, 0.4, 0),        // s t d k n, ee: teeth nearly together
  mid: shape('C', 0.45, 0.2, 0),          // eh, ae
  open: shape('D', 0.9, 0.1, 0),          // ah
  rounded: shape('E', 0.5, -0.2, 0.5),    // aw, er
  pucker: shape('F', 0.2, -0.6, 1),       // oo, w
  lip: shape('G', 0.1, 0.1, 0),           // f v: the lower lip under the teeth
  tongue: shape('H', 0.35, 0.1, 0),       // l, th
  rest: shape('X', 0, 0, 0),              // nobody is talking
});

/** A shape's three numbers. */
export const REST_MOUTH = Object.freeze({ open: 0, wide: 0, round: 0 });
