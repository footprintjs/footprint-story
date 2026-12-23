// Ordinary scenes for the check on what floats, sinks in and goes through: small models, and scenes that are right or wrong in one known way.
import { robotLimbs, softLimbs } from '../../model3d.js';

const wood = { colour: '#9a6b3f' }, clay = { colour: '#d9d4c7' }, red = { colour: '#b23a30' }, blue = { colour: '#30608f' }, dark = { colour: '#22252c' }, skin = { colour: '#e2b091' };
const legs = (w, h, d, t = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ box: [t, h, t], at: [x * (w / 2 - t), h / 2, z * (d / 2 - t)], paint: 'wood' }));

const robo = robotLimbs({ arms: { at: [0.21, 1.05, 0], long: [0.26, 0.24], thick: [0.08, 0.07], hand: 0.08 }, legs: { at: [0.1, 0.62, 0], long: [0.3, 0.3], thick: [0.09, 0.08], foot: [0.11, 0.07, 0], size: [0.11, 0.1, 0.2] }, paints: { shell: 'clay', trim: 'clay', joint: 'dark', inset: 'dark' } });
// a round body whose arms, hanging, lie half in its sides, and whose cheeks are where its paw goes when it waves
const soft = softLimbs({ arms: { at: [0.08, 0.345, 0], long: [0.12, 0.09], thick: [0.064, 0.056], hand: 0.064 }, legs: { at: [0.05, 0.155, 0], long: [0.07, 0.06], thick: [0.084, 0.064], foot: [0.054, 0.03, 0], size: [0.076, 0.056, 0.11] }, paints: { limb: 'wood' } });
// a tin on the floor whose arms, hands and all, are folded away in it and come out
const tin = robotLimbs({ arms: { at: [0.15, 0.42, 0], long: [0.14, 0.12], thick: [0.07, 0.06], hand: 0.07, rest: { out: 40 } }, paints: { shell: 'clay', trim: 'clay', joint: 'dark', inset: 'dark' } });

export const MODELS = {
  table: { paints: { wood }, parts: [{ box: [1.4, 0.04, 0.8], at: [0, 0.72, 0], paint: 'wood', name: 'top' }, ...legs(1.4, 0.7, 0.8)] },
  chair: { paints: { wood }, parts: [{ box: [0.45, 0.04, 0.45], at: [0, 0.45, 0], paint: 'wood', name: 'seat' }, ...legs(0.45, 0.43, 0.45, 0.04), { box: [0.45, 0.5, 0.04], at: [0, 0.71, -0.205], paint: 'wood', name: 'back' }] },
  mug: { paints: { clay }, parts: [{ turned: [[0, 0], [0.04, 0], [0.04, 0.1], [0.034, 0.1], [0.034, 0.01], [0, 0.01]], paint: 'clay' }, { ring: 0.025, thick: 0.01, at: [0.052, 0.05, 0], paint: 'clay', name: 'handle' }] },
  tea: { paints: { tea: { colour: '#7a3d12' } }, parts: [{ turned: [[0, 0], [0.034, 0], [0.034, 0.07], [0, 0.07]], paint: 'tea' }] },
  book: { paints: { red, page: clay }, parts: [{ box: [0.2, 0.004, 0.28], at: [0, 0.002, 0], paint: 'red' }, { box: [0.19, 0.026, 0.27], at: [0, 0.017, 0], paint: 'page' }, { box: [0.2, 0.004, 0.28], at: [0, 0.032, 0], paint: 'red' }] },
  ball: { paints: { blue }, parts: [{ ball: 0.11, at: [0, 0.11, 0], paint: 'blue' }] },
  floor: { paints: { wood }, parts: [{ box: [6, 0.1, 6], at: [0, -0.05, 0], paint: 'wood' }] },
  wall: { paints: { clay }, parts: [{ box: [4, 2.6, 0.1], at: [0, 1.3, 0], paint: 'clay' }] },
  picture: { paints: { dark, blue }, parts: [{ box: [0.6, 0.4, 0.03], at: [0, 0.2, 0.015], paint: 'dark', name: 'frame' }, { sheet: [0.52, 0.32], at: [0, 0.2, 0.0305], paint: 'blue', name: 'canvas' }] },
  lamp: { paints: { dark, red }, parts: [{ turned: [[0, 0], [0.09, 0], [0.09, 0.015], [0, 0.015]], paint: 'dark', name: 'foot' }, { bar: [[0, 0.01, 0], [0, 0.34, 0]], thick: 0.012, paint: 'dark' }, { turned: [[0.12, 0.26], [0.06, 0.4], [0, 0.4], [0, 0.395], [0.057, 0.395], [0.117, 0.26]], paint: 'red', name: 'shade' }] },
  rug: { paints: { red }, parts: [{ box: [2, 0.012, 1.4], at: [0, 0.006, 0], round: 0.005, paint: 'red' }] },
  bird: { paints: { blue }, parts: [{ ball: [0.06, 0.05, 0.1], at: [0, 0.05, 0], paint: 'blue' }] },
  box: { paints: { wood }, parts: [[0, 0.01, 0, 0.5, 0.02, 0.4], [-0.24, 0.16, 0, 0.02, 0.3, 0.4], [0.24, 0.16, 0, 0.02, 0.3, 0.4], [0, 0.16, -0.19, 0.46, 0.3, 0.02], [0, 0.16, 0.19, 0.46, 0.3, 0.02]].map(([x, y, z, w, h, d]) => ({ box: [w, h, d], at: [x, y, z], paint: 'wood' })) },
  drawers: { paints: { wood, dark }, dials: { open: 0 }, parts: [{ box: [0.6, 0.8, 0.02], at: [0, 0.4, -0.24], paint: 'wood' }, { box: [0.02, 0.8, 0.5], at: [-0.3, 0.4, 0], paint: 'wood' }, { box: [0.02, 0.8, 0.5], at: [0.3, 0.4, 0], paint: 'wood' }, { box: [0.62, 0.02, 0.5], at: [0, 0.81, 0], paint: 'wood' }, { box: [0.62, 0.02, 0.5], at: [0, 0.01, 0], paint: 'wood' },
    { name: 'drawer', at: [0, 0.6, 0], moves: [{ by: 'open', at: [0, 0.6, 0.35] }], parts: [{ box: [0.56, 0.02, 0.44], paint: 'wood' }, { box: [0.58, 0.3, 0.02], at: [0, 0.1, 0.24], paint: 'wood' }, { ball: 0.02, at: [0, 0.1, 0.262], paint: 'dark' }] }] },
  // someone at a table's edge, whose hand a dial brings to their chest, or into it
  bust: { paints: { red, skin }, dials: { heart: 0, deep: 0 }, parts: [{ ball: [0.2, 0.3, 0.14], at: [0, 0.3, 0], paint: 'red', name: 'chest' }, { ball: 0.12, at: [0, 0.7, 0], paint: 'skin', name: 'head' }, { bar: [[0, 0.55, 0], [0, 0.62, 0]], thick: 0.09, paint: 'skin' },
    { name: 'hand', at: [0.32, 0.1, 0.32], moves: [{ by: 'heart', at: [0.03, 0.34, 0.158] }, { by: 'deep', at: [0.03, 0.34, 0.08] }], parts: [{ ball: [0.05, 0.05, 0.02], paint: 'skin' }] }] },
  robot: { paints: { clay, dark }, body: robo.body, parts: [{ box: [0.36, 0.5, 0.24], at: [0, 0.86, 0], round: 0.06, paint: 'clay', name: 'trunk' }, { bar: [[0, 1.08, 0], [0, 1.18, 0]], thick: 0.08, paint: 'dark' }, { ball: 0.17, at: [0, 1.3, 0], paint: 'clay', name: 'head' }, ...[-1, 1].map((s) => ({ ball: 0.02, at: [s * 0.06, 1.32, 0.16], paint: 'dark' })), ...robo.parts] },
  bear: { paints: { wood, clay }, body: soft.body, parts: [{ skin: [{ ball: [0.115, 0.13, 0.1], at: [0, 0.23, 0], paint: 'wood', name: 'belly' }, { ball: 0.05, at: [0, 0.35, 0], paint: 'wood' }, { ball: 0.14, at: [0, 0.46, 0], paint: 'clay', name: 'head' }, ...soft.parts] }] },
  tin: { paints: { clay, dark }, dials: { out: 0 }, body: { ...tin.body, folds: 'out' }, parts: [{ box: [0.36, 0.5, 0.3], at: [0, 0.25, 0], round: 0.02, paint: 'clay', name: 'shell' }, ...tin.parts] },
  hologram: { paints: { light: { colour: '#66ddff', glow: 1, show: 0.2 }, line: { colour: '#ffffff', glow: 2 } }, parts: [{ box: [0.5, 0.4, 0.01], at: [0, 0.3, 0], paint: 'light' }, { box: [0.3, 0.02, 0.012], at: [0, 0.3, 0], paint: 'line' }] },
  face: { paints: { skin, dark }, parts: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'skin', name: 'head' }, { ball: 0.012, at: [-0.035, 0.12, 0.092], paint: 'dark', name: 'eye' }, { box: [0.03, 0.006, 0.006], at: [-0.035, 0.145, 0.083], paint: 'dark', name: 'brow' }] },
  oddface: { paints: { skin, dark }, parts: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'skin', name: 'head' }, { box: [0.05, 0.03, 0.03], at: [-0.035, 0.145, 0.111], paint: 'dark', name: 'brow' }] },
  sign: { paints: { dark, clay }, parts: [{ box: [0.4, 0.3, 0.02], at: [0, 0.15, 0], paint: 'dark', name: 'board' }, { box: [0.3, 0.2, 0.02], at: [0, 0.15, 0], paint: 'clay', name: 'card' }] },
};

const prop = (name, at = [0, 0, 0], more = {}) => ({ name, model: name.replace(/\d+$/, ''), at, ...more });
const table = prop('table'), TOP = 0.74;
/** A scene of these props: `on` is what the camera is on. */
const scene = (props, { on = props.at(-1).name, acts = [], cast = [], size = 'wide', from = { azimuth: 20, elevation: 18 } } = {}) => ({ seconds: 4, models: MODELS, cast, props, acts, shots: [{ at: 0, on, size, from }] });
const someone = (more = {}) => ({ name: 'robot', model: 'robot', ...more });

/** Scenes with nothing wrong: none may be warned of. */
export const RIGHT = {
  'a mug on a table': scene([table, prop('mug', [0.2, TOP, 0])]),
  'tea in a mug': scene([table, prop('mug', [0, TOP, 0]), prop('tea', [0, TOP + 0.01, 0])]),
  'books in a pile, turned': scene([table, prop('book1', [0, TOP, 0]), prop('book2', [0.01, TOP + 0.034, 0], { turn: 20 }), prop('book3', [0, TOP + 0.068, 0.02], { turn: -12 })]),
  'a mug on a pile of books': scene([table, prop('book1', [0, TOP, 0]), prop('book2', [0, TOP + 0.034, 0]), prop('mug', [0, TOP + 0.068, 0])]),
  'a ball on the floor': scene([prop('floor'), prop('ball', [0.5, 0, 0.3])]),
  'a ball where no floor is drawn': scene([prop('ball')]),
  'a picture on a wall': scene([prop('wall'), prop('picture', [0, 1.3, 0.05])]),
  'a rug on a floor with a chair on it': scene([prop('floor'), prop('rug'), prop('chair', [0, 0.012, 0])]),
  'a ball in a box': scene([prop('floor'), prop('box'), prop('ball', [0.05, 0.02, 0])]),
  'a lamp on a table on a rug': scene([prop('rug'), prop('table', [0, 0.012, 0]), prop('lamp', [0.4, TOP + 0.012, 0])]),
  'a drawer that opens': scene([prop('drawers')], { acts: [{ who: 'drawers', at: 1, set: { open: 1 } }] }),
  'a ball that hops across the floor': scene([prop('floor'), prop('ball', [-1, 0, 0])], { acts: [{ who: 'ball', at: 1, to: [1, 0, 0], by: 'hop' }] }),
  'a mug taken from the table to the floor': scene([prop('floor'), table, prop('mug', [0.65, TOP, 0.35])], { acts: [{ who: 'mug', at: 1, to: [1.2, TOP, 0.35], seconds: 0.8 }, { who: 'mug', at: 2, to: [1.2, 0, 0.35], seconds: 0.8 }] }),
  'a robot that stands and waves': scene([prop('floor')], { on: 'robot', cast: [someone()], acts: [{ who: 'robot', at: 1, gesture: 'wave' }] }),
  'a round bear whose arms hang in its sides': scene([prop('floor')], { on: 'bear', cast: [{ name: 'bear', model: 'bear', height: 0.6 }] }),
  'a tin whose arms fold out of it': scene([prop('floor')], { on: 'tin', cast: [{ name: 'tin', model: 'tin', height: 0.5 }], acts: [{ who: 'tin', at: 0.5, set: { out: 1 }, seconds: 3 }] }),
  'a robot that walks past a table': scene([prop('floor'), prop('table', [0, 0, -1])], { on: 'robot', cast: [someone({ at: [-1, 0, 0.3] })], acts: [{ who: 'robot', at: 0.5, to: [1, 0, 0.3], by: 'walk' }] }),
  'a robot that points and nods': scene([prop('floor'), prop('ball', [1, 0, 0.5])], { on: 'robot', cast: [someone()], acts: [{ who: 'robot', at: 0.5, look: 'ball' }, { who: 'robot', at: 1, gesture: 'point' }, { who: 'robot', at: 2.5, gesture: 'nod' }] }),
  'a hand laid on a chest': scene([prop('bust')], { acts: [{ who: 'bust', at: 1, set: { heart: 1 }, seconds: 1 }] }),
  'a hologram above a table': scene([table, prop('hologram', [0, TOP + 0.05, 0])]),
  'a face': scene([prop('face')]),
  'a book leaning on a wall': scene([prop('floor'), prop('wall', [0, 0, -0.05]), prop('book', [0, 0, 0.3])]),
  'a mug that comes in from nowhere': scene([table, prop('mug', [0, TOP, 0])], { acts: [{ who: 'mug', at: 1, show: true }] }),
  'a table turned and a mug at its corner': scene([prop('table', [0, 0, 0], { turn: 35 }), prop('mug', [0.5, TOP, -0.1], { turn: 100 })]),
  'a chair at a table': scene([prop('floor'), table, prop('chair', [0, 0, 0.75], { turn: 180 })]),
  'a table in centimetres': scene([prop('table', [0, 0, 0], { size: [140, 74, 80] }), prop('mug', [0, 74, 0], { size: [9, 10, 8] })], { on: 'table' }),
  'a mug scaled up on a stretched table': scene([prop('table', [0, 0, 0], { size: [3, 1, 1.5] }), prop('mug', [0, 1, 0], { size: [0.4, 0.4, 0.4] })]),
};

/** Scenes wrong in one way: [the scene, the critic that must say so, the thing it is of, a word it says]. */
export const WRONG = {
  'a mug 2 cm above a table': [scene([table, prop('mug', [0.2, TOP + 0.02, 0])]), 'floats', 'mug', '2 cm above "table"'],
  'a pile of books above a table': [scene([table, prop('book1', [0, TOP + 0.01, 0]), prop('book2', [0, TOP + 0.044, 0])]), 'floats', 'book1', 'and with it "book2"'],
  'a mug past the edge of a table': [scene([table, prop('mug', [0.9, TOP, 0])]), 'floats', 'mug', 'in the air'],
  'a ball above the floor': [scene([prop('floor'), prop('ball', [0, 0.05, 0])]), 'floats', 'ball', '5 cm above "floor"'],
  'a chair whose rug was taken away': [scene([prop('floor'), prop('chair', [0, 0.04, 0])]), 'floats', 'chair', '4 cm'],
  'a robot above the floor': [scene([prop('floor')], { on: 'robot', cast: [someone({ at: [0, 0.08, 0] })] }), 'floats', 'robot', 'above "floor"'],
  'a mug that stops short of the table': [scene([table, prop('mug', [0, 1.2, 0])], { acts: [{ who: 'mug', at: 1, to: [0, TOP + 0.03, 0], seconds: 1 }] }), 'floats', 'mug', '3 cm above "table"'],
  'a mug sent down before it is past the edge': [scene([prop('floor'), table, prop('mug', [0.65, TOP, 0.2])], { acts: [{ who: 'mug', at: 1, to: [1.2, TOP, 0.2], seconds: 2 }, { who: 'mug', at: 1.5, to: [1.2, 0, 0.2], seconds: 1 }] }), null, 'mug', 'into'],
  'a picture off its wall': [scene([prop('wall'), prop('picture', [0, 1.3, 0.07])]), 'floats', 'picture', '2 cm from "wall"'],
  'a mug sunk in a table': [scene([table, prop('mug', [0.2, TOP - 0.02, 0])]), 'sinks', 'mug', '2 cm into "table"'],
  'a ball sunk in the floor': [scene([prop('floor'), prop('ball', [0, -0.04, 0])]), 'sinks', 'ball', '4 cm'],
  'a robot up to its ankles in the floor': [scene([prop('floor')], { on: 'robot', cast: [someone({ at: [0, -0.05, 0] })] }), 'sinks', 'robot', 'into "floor"'],
  'a mug under the skin of a book': [scene([table, prop('book', [0, TOP, 0]), prop('mug', [0, TOP + 0.02, 0])]), 'sinks', 'mug', 'into "book"'],
  'a hand that goes into a chest': [scene([prop('bust')], { acts: [{ who: 'bust', at: 1, set: { deep: 1 }, seconds: 1 }] }), 'goes-into', 'bust', 'its "hand" goes'],
  'a bear that waves its paw into its cheek': [scene([prop('floor')], { on: 'bear', cast: [{ name: 'bear', model: 'bear', height: 0.6 }], acts: [{ who: 'bear', at: 1, gesture: 'wave' }] }), 'goes-into', 'bear', 'into its "head"'],
  'a ball through a wall': [scene([prop('floor'), prop('wall', [0, 0, 0]), prop('ball', [0, 0.6, 0.02])]), 'goes-into', 'ball', '"wall"'],
  'a robot that walks through a table': [scene([prop('floor'), prop('table', [0, 0, 0])], { on: 'robot', cast: [someone({ at: [-1.4, 0, 0] })], acts: [{ who: 'robot', at: 0.3, to: [1.4, 0, 0], by: 'walk' }] }), 'goes-into', null, 'into'],
  'two chairs in one place': [scene([prop('chair1'), prop('chair2', [0.1, 0, 0.12])]), 'goes-into', null, 'chair'],
  'a card in its board': [scene([prop('sign')]), 'flickers', 'sign', 'stripes'],
  'a rug level with the floor': [scene([prop('floor', [0, 0, 0], { colours: { wood: '#dddddd' } }), prop('rug', [0, -0.012, 0])], { from: { azimuth: 20, elevation: 40 } }), 'sinks', 'rug', 'into "floor"'],
  'a brow off its face': [scene([prop('oddface')], { size: 'close' }), 'comes-loose', 'oddface', 'its "brow" touches nothing'],
};
export { scene, prop };
