/**
 * A few made-up things many characters share, as parts: a face on a screen, a robot's arms and legs, an animal's. Each
 * gives plain parts back, in the words of parts.js, so an author can take one as it is, change it, or write another.
 */
const SLATS = 11;

/**
 * A dark screen with two eyes that blink, smile, and look about.
 * `size` [width, height] of the screen; `eye` [width, height]; `gap` between the eyes' middles; `cut` 'round', 'square' or 'shield'.
 * Paints by name: `rim`, `screen`, `eye`, and `glint` (left out when null).
 */
export function faceScreen({ at = [0, 0, 0], size: [w, h], eye: [ew, eh], gap = w * 0.43, cut = 'round', deep = h * 0.3, rim = 'rim', screen = 'screen', paint = 'eye', glint = null, by = null }) {
  const shape = (u) => (cut === 'square' ? 1 : cut === 'shield' ? 1 - 0.35 * u * u : Math.sqrt(1 - 0.76 * u * u));
  const slats = (side) => Array.from({ length: SLATS }, (_, i) => {
    const u = (i - (SLATS - 1) / 2) / ((SLATS - 1) / 2), tall = eh * shape(u), y = cut === 'shield' ? (eh - tall) / 2 : 0;
    // a smile is the same eye squeezed to a bow: its middle up, its ends down
    return { box: [ew / SLATS * 1.35, tall, deep * 0.1], round: ew / SLATS * 0.3, paint, at: [u * ew * 0.46, y, 0], moves: [{ by: 'smile', at: [u * ew * 0.46, eh * (0.14 - 0.32 * u * u), 0], grow: [1, 0.26, 1] }], name: `eye ${side} ${i}` };
  });
  const eyes = ['left', 'right'].map((side) => ({
    parts: [...slats(side), ...(glint ? [{ ball: eh * 0.09, paint: glint, at: [-ew * 0.2, eh * 0.2, deep * 0.04], moves: [{ by: 'smile', grow: 0 }] }] : [])],
    at: [(side === 'left' ? 1 : -1) * gap / 2, 0, deep * 0.5],
    moves: [{ by: 'lids', from: 1, to: 0, grow: [1, 0.07, 1] }, { by: 'look x', at: [(side === 'left' ? 1 : -1) * gap / 2 + w * 0.09, 0, deep * 0.5] }, { by: 'look x', to: -1, at: [(side === 'left' ? 1 : -1) * gap / 2 - w * 0.09, 0, deep * 0.5] },
      { by: 'look y', at: [(side === 'left' ? 1 : -1) * gap / 2, h * 0.1, deep * 0.5] }, { by: 'look y', to: -1, at: [(side === 'left' ? 1 : -1) * gap / 2, -h * 0.1, deep * 0.5] }],
  }));
  const face = { at, parts: [
    { box: [w + h * 0.15, h + h * 0.15, deep], round: h * 0.17, paint: rim, at: [0, 0, 0] },
    { box: [w, h, deep], round: h * 0.15, paint: screen, at: [0, 0, deep * 0.42] },
    ...eyes.map((e) => ({ ...e, at: [e.at[0], e.at[1], deep * 0.95], moves: e.moves.map((m) => (m.at ? { ...m, at: [m.at[0], m.at[1], deep * 0.95] } : m)) })),
  ] };
  return by ? { ...face, grow: [1, 0.02, 1], show: 0, moves: [{ by, grow: [1, 1, 1], show: 1 }] } : face;
}

/** A segment from its joint along +y: a dark core, a shell round it with trims, and the ball it turns on. */
const segment = (name, long, thick, { shell, trim, joint, inset }) => ({ name, parts: [
  { bar: [[0, 0, 0], [0, long, 0]], thick: thick * 0.58, paint: joint },
  { ball: thick * 0.42, paint: joint },
  { bar: [[0, 0, thick * 0.34], [0, 0, thick * 0.42]], thick: thick * 0.3, paint: trim },
  { box: [thick, long * 0.6, thick], round: thick * 0.24, paint: shell, at: [0, long / 2, 0] },
  ...[-1, 1].map((s) => ({ box: [thick * 1.03, thick * 0.08, thick * 1.04], round: thick * 0.03, paint: trim, at: [0, long / 2 + s * long * 0.23, 0] })),
  { box: [thick * 0.3, long * 0.3, thick * 0.08], round: thick * 0.03, paint: inset, at: [0, long / 2, thick * 0.5] },
] });

/** A hand of three fingers and a thumb from its wrist along +y, its back to +z; `hand left`/`hand right` open it. */
const hand = (side, size, { shell, trim, joint }) => {
  const s = side === 'left' ? 1 : -1, by = `hand ${side}`;
  const finger = (x, k) => ({ at: [x * size, size * 0.62, 0], turn: [38, 0, -x * 10], moves: [{ by, turn: [6, 0, -x * 42] }], parts: [
    { bar: [[0, 0, 0], [0, size * 0.42 * k, 0]], thick: size * 0.25, paint: joint }, { ball: size * 0.14, paint: trim, at: [0, size * 0.44 * k, 0] },
    { at: [0, size * 0.44 * k, 0], turn: [30, 0, 0], moves: [{ by, turn: [4, 0, 0] }], parts: [{ bar: [[0, 0, 0], [0, size * 0.36 * k, 0]], thick: size * 0.26, paint: shell }] },
  ] });
  return { name: `hand ${side}`, parts: [
    { ball: size * 0.36, paint: joint }, { box: [size * 0.92, size * 0.86, size * 0.62], round: size * 0.2, paint: shell, at: [0, size * 0.42, 0] },
    finger(-0.3, 0.92), finger(0, 1.1), finger(0.3, 0.92),
    { at: [-s * size * 0.42, size * 0.24, size * 0.1], turn: [18, 0, s * 38], moves: [{ by, turn: [6, 0, s * 62] }], parts: [{ bar: [[0, 0, 0], [0, size * 0.46, 0]], thick: size * 0.28, paint: shell }] },
  ] };
};

const foot = (side, [w, h, d], { shell, trim, joint, inset }) => ({ name: `foot ${side}`, parts: [
  { ball: h * 0.55, paint: joint },
  { box: [w * 1.02, h * 0.42, d * 1.05], round: h * 0.16, paint: inset, at: [0, -h * 0.52, d * 0.1] },
  { box: [w, h * 0.92, d], round: h * 0.36, paint: shell, at: [0, -h * 0.12, d * 0.1] },
  ...[-1, 1].map((s) => ({ box: [w * 0.04, h * 0.5, d * 0.18], round: 0.01 * w, paint: trim, at: [s * w * 0.22, 0, d * 0.52] })),
] });

/**
 * A robot's arms and legs, both sides: {parts, body}. `parts` go in the model's list, `body` is its `body`.
 * arms {at: the left shoulder, long: [upper, lower], thick: [upper, lower], hand}; legs {at: the left hip, long, thick, foot: where the
 * left ankle stands, size: the foot's}. Paints by name: shell, trim, joint, inset.
 */
export const robotLimbs = (settings) => limbsOf(settings, { segment, hand, foot });

/** A piece of an arm or a leg that is one with the rest of its skin. */
const plump = (name, long, thick, { limb }) => ({ name, parts: [{ bar: [[0, 0, 0], [0, long, 0]], thick, paint: limb }] });

/** A mitten from its wrist along +y, its back to +z: a palm, the fingers as one, and a thumb; `hand left`/`hand right` open it. */
const mitten = (side, size, { limb, hand: paint = limb }) => {
  const s = side === 'left' ? 1 : -1, by = `hand ${side}`, melt = size * 0.14, z = size * 0.1;
  return { name: by, parts: [
    { ball: [size * 0.46, size * 0.5, size * 0.36], at: [0, size * 0.42, 0], paint },
    { at: [0, size * 0.72, 0], turn: [36, 0, 0], moves: [{ by, turn: [4, 0, 0] }], parts: [{ ball: [size * 0.42, size * 0.42, size * 0.28], at: [0, size * 0.22, 0], paint, melt }] },
    { at: [-s * size * 0.34, size * 0.3, z], turn: [18, 0, s * 30], moves: [{ by, turn: [6, 0, s * 62] }], parts: [{ bar: [[0, 0, 0], [0, size * 0.42, 0]], thick: size * 0.28, paint, melt }] },
  ] };
};
const paw = (side, [w, h, d], { limb, foot: paint = limb }) => ({ name: `foot ${side}`, parts: [{ box: [w, h, d], round: h * 0.46, at: [0, -h * 0.12, d * 0.14], paint }] });

/**
 * An animal's or a person's arms and legs, both sides, for a skin: {parts, body}, with `robotLimbs`' settings. `parts` go in the
 * list of the `skin`, beside what they grow from, and `body` is the model's `body`. Paints by name: limb, hand and foot (the
 * limb's when left out).
 */
export const softLimbs = (settings) => limbsOf(settings, { segment: plump, hand: mitten, foot: paw });

function limbsOf({ arms = null, legs = null, paints }, make) {
  const parts = [], body = {};
  for (const side of ['left', 'right']) {
    if (arms) parts.push(make.segment(`arm ${side} upper`, arms.long[0], arms.thick[0], paints), make.segment(`arm ${side} lower`, arms.long[1], arms.thick[1], paints), make.hand(side, arms.hand ?? arms.thick[1] * 0.95, paints));
    if (legs) parts.push(make.segment(`leg ${side} upper`, legs.long[0], legs.thick[0], paints), make.segment(`leg ${side} lower`, legs.long[1], legs.thick[1], paints), make.foot(side, legs.size, paints));
  }
  if (arms) body.arms = { at: arms.at, long: arms.long, ...(arms.rest ? { rest: arms.rest } : {}), ...(arms.on ? { on: arms.on } : {}) };
  if (legs) body.legs = { at: legs.at, long: legs.long, foot: legs.foot, ...(legs.toes === undefined ? {} : { toes: legs.toes }) };
  return { parts, body };
}
