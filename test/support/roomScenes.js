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
  mug: { paints: { clay }, parts: [{ turned: [[0, 0], [0.04, 0], [0.04, 0.1], [0.034, 0.1], [0.034, 0.01], [0, 0.01]], paint: 'clay' }, { ring: 0.025, thick: 0.01, at: [0.064, 0.05, 0], paint: 'clay', name: 'handle' }] },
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
  well: { paints: { wood }, parts: [[0, 0.01, 0, 0.3, 0.02, 0.3], [-0.14, 0.27, 0, 0.02, 0.5, 0.3], [0.14, 0.27, 0, 0.02, 0.5, 0.3], [0, 0.27, -0.14, 0.26, 0.5, 0.02], [0, 0.27, 0.14, 0.26, 0.5, 0.02]].map(([x, y, z, w, h, d]) => ({ box: [w, h, d], at: [x, y, z], paint: 'wood' })) },
  desk: { paints: { wood }, parts: [{ box: [1.2, 0.03, 0.6], at: [0, 0.735, 0], paint: 'wood', name: 'top' }, ...legs(1.1, 0.72, 0.5, 0.04)] },
  board: { paints: { wood }, parts: [{ box: [1.2, 0.02, 0.6], at: [0, 0.73, 0], paint: 'wood', name: 'top' }, ...legs(1.1, 0.72, 0.5, 0.04)] },
  booth: { paints: { wood }, parts: [{ box: [0.45, 0.04, 0.45], at: [0, 0.45, 0], paint: 'wood', name: 'seat' }, ...legs(0.45, 0.43, 0.45, 0.04), { box: [2, 0.02, 1.8], at: [0, 1.13, 0], paint: 'wood', name: 'board' }] },
  rack: { paints: { wood }, parts: [{ box: [0.3, 0.1, 0.3], at: [0, 0.05, 0], paint: 'wood', name: 'base' }, { box: [0.6, 0.02, 0.6], at: [0, 0.61, 0], paint: 'wood', name: 'board' }] },
  drawers: { paints: { wood, dark }, dials: { open: 0 }, parts: [{ box: [0.6, 0.8, 0.02], at: [0, 0.4, -0.24], paint: 'wood' }, { box: [0.02, 0.8, 0.5], at: [-0.3, 0.4, 0], paint: 'wood' }, { box: [0.02, 0.8, 0.5], at: [0.3, 0.4, 0], paint: 'wood' }, { box: [0.62, 0.02, 0.5], at: [0, 0.81, 0], paint: 'wood' }, { box: [0.62, 0.02, 0.5], at: [0, 0.01, 0], paint: 'wood' },
    { name: 'drawer', at: [0, 0.6, 0], moves: [{ by: 'open', at: [0, 0.6, 0.35] }], parts: [{ box: [0.56, 0.02, 0.46], paint: 'wood' }, { box: [0.58, 0.3, 0.02], at: [0, 0.1, 0.24], paint: 'wood' }, { ball: 0.02, at: [0, 0.1, 0.262], paint: 'dark' }] }] },
  // someone at a table's edge, whose hand a dial brings to their chest, or into it
  bust: { paints: { red, skin }, dials: { heart: 0, deep: 0 }, parts: [{ ball: [0.2, 0.3, 0.14], at: [0, 0.3, 0], paint: 'red', name: 'chest' }, { ball: 0.12, at: [0, 0.7, 0], paint: 'skin', name: 'head' }, { bar: [[0, 0.55, 0], [0, 0.62, 0]], thick: 0.09, paint: 'skin' },
    { name: 'hand', at: [0.32, 0.1, 0.32], moves: [{ by: 'heart', at: [0.03, 0.34, 0.158] }, { by: 'deep', at: [0.03, 0.34, 0.08] }], parts: [{ ball: [0.05, 0.05, 0.02], paint: 'skin' }] }] },
  robot: { paints: { clay, dark }, body: robo.body, parts: [{ box: [0.36, 0.5, 0.24], at: [0, 0.86, 0], round: 0.06, paint: 'clay', name: 'trunk' }, { bar: [[0, 1.08, 0], [0, 1.18, 0]], thick: 0.08, paint: 'dark' }, { ball: 0.17, at: [0, 1.3, 0], paint: 'clay', name: 'head' }, ...[-1, 1].map((s) => ({ ball: 0.02, at: [s * 0.06, 1.32, 0.16], paint: 'dark' })), ...robo.parts] },
  bear: { paints: { wood, clay }, body: soft.body, parts: [{ skin: [{ ball: [0.115, 0.13, 0.1], at: [0, 0.23, 0], paint: 'wood', name: 'belly' }, { ball: 0.05, at: [0, 0.35, 0], paint: 'wood' }, { ball: 0.14, at: [0, 0.46, 0], paint: 'clay', name: 'head' }, ...soft.parts] }] },
  tin: { paints: { clay, dark }, dials: { out: 0 }, body: { ...tin.body, folds: 'out' }, parts: [{ box: [0.36, 0.5, 0.3], at: [0, 0.25, 0], round: 0.02, paint: 'clay', name: 'shell' }, ...tin.parts] },
  hologram: { paints: { light: { colour: '#66ddff', glow: 1, show: 0.2 }, line: { colour: '#ffffff', glow: 2 } }, parts: [{ box: [0.5, 0.4, 0.01], at: [0, 0.3, 0], paint: 'light' }, { box: [0.3, 0.02, 0.012], at: [0, 0.3, 0], paint: 'line' }] },
  face: { paints: { skin, dark }, parts: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'skin', name: 'head' }, { ball: 0.012, at: [-0.035, 0.12, 0.092], paint: 'dark', name: 'eye' }, { box: [0.03, 0.006, 0.006], at: [-0.035, 0.145, 0.083], paint: 'dark', name: 'brow' }] },
  oddface: { paints: { skin, dark }, parts: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'skin', name: 'head' }, { box: [0.05, 0.03, 0.03], at: [-0.035, 0.145, 0.111], paint: 'dark', name: 'brow' }] },
  crate: { paints: { wood }, parts: [{ box: [0.5, 0.5, 0.5], at: [0, 0.25, 0], paint: 'wood' }] },
  bowl: { paints: { blue }, parts: [{ turned: [[0, 0], [0.05, 0], [0.13, 0.08], [0.125, 0.08], [0.05, 0.008], [0, 0.008]], paint: 'blue' }] },
  apple: { paints: { red }, parts: [{ ball: 0.04, at: [0, 0.04, 0], paint: 'red' }] },
  pencil: { paints: { red }, parts: [{ bar: [[0, 0.004, 0], [0, 0.18, 0]], thick: 0.008, paint: 'red' }] },
  // one who sits: feet on the ground, hips at 0.47
  sitter: { paints: { blue, skin }, parts: [{ box: [0.34, 0.2, 0.3], at: [0, 0.55, 0], paint: 'blue', name: 'hips' }, { box: [0.34, 0.5, 0.2], at: [0, 0.9, 0], paint: 'blue', name: 'trunk' }, ...[-0.1, 0.1].flatMap((x) => [{ box: [0.12, 0.12, 0.3], at: [x, 0.54, 0.25], paint: 'blue' }, { box: [0.1, 0.5, 0.1], at: [x, 0.25, 0.34], paint: 'blue' }])] },
  pole: { paints: { red }, parts: [{ bar: [[0, 0.02, 0], [0, 1.6, 0]], thick: 0.04, paint: 'red' }] },
  boards: { paints: { wood }, parts: [{ box: [6, 0.02, 6], at: [0, -0.01, 0], paint: 'wood' }] },
  // a floor and a wall that are one thing
  room: { paints: { wood, clay }, parts: [{ box: [6, 0.1, 6], at: [0, -0.05, 0], paint: 'wood', name: 'ground' }, { box: [6, 3, 0.1], at: [0, 1.5, -0.05], paint: 'clay', name: 'back wall' }] },
  bookcase: { paints: { wood }, parts: [...[0.05, 0.5, 1, 1.5].map((y) => ({ box: [0.77, 0.03, 0.3], at: [0, y, 0], paint: 'wood', name: `shelf ${y}` })), ...[-1, 1].map((x) => ({ box: [0.03, 1.6, 0.3], at: [x * 0.4, 0.8, 0], paint: 'wood' }))] },
  ceiling: { paints: { clay }, parts: [{ box: [4, 0.1, 4], at: [0, 0.05, 0], paint: 'clay' }] },
  mist: { paints: { fog: { colour: '#ffffff', show: 0.2 } }, parts: [{ box: [6, 1.5, 6], at: [0, 0.75, 0], paint: 'fog' }] },
  vitrine: { paints: { pane: { colour: '#e8f4f8', glass: true } }, parts: [{ box: [0.6, 0.02, 0.6], at: [0, 0.01, 0], paint: 'pane' }] },
  bar: { paints: { wood }, parts: [{ box: [1, 0.04, 0.04], at: [0, 0.02, 0], paint: 'wood' }] },
  cross: { paints: { dark, clay }, parts: [{ box: [2, 0.05, 0.02], at: [0, 0.5, 0], paint: 'dark', name: 'beam' }, { box: [0.05, 1, 0.02], at: [0.7, 0.5, 0], paint: 'clay', name: 'post' }] },
  mill: { paints: { wood, clay }, parts: [{ turned: [[0, 0], [0.3, 0], [0.2, 1], [0, 1]], paint: 'wood', name: 'tower' }, { at: [0, 0.9, 0.24], moves: [{ by: 'time', from: 0, to: 1, turn: [0, 0, 90] }], parts: [{ box: [1.2, 0.1, 0.02], paint: 'clay', name: 'sails' }, { ball: 0.05, paint: 'clay' }] }] },
  step: { paints: { wood }, parts: [{ box: [0.5, 0.2, 0.5], at: [0, 0.1, 0], paint: 'wood' }] },
  // a lamp whose light is drawn, down to what it stands on
  lantern: { paints: { dark, beam: { colour: '#ffeeaa', show: 0.2 } }, parts: [{ box: [0.3, 0.3, 0.3], at: [0, 0.45, 0], paint: 'dark' }, { box: [0.02, 0.3, 0.02], at: [0, 0.15, -0.14], paint: 'dark' }, { turned: [[0, 0], [0.12, 0], [0.05, 0.3], [0, 0.3]], paint: 'beam' }] },
  beacon: { paints: { dark, beam: { colour: '#ffeeaa', show: 0.2 } }, parts: [{ box: [0.3, 0.3, 0.3], at: [0, 0.2, 0], paint: 'dark' }, { turned: [[0, 0], [0.12, 0], [0.12, 0.05], [0, 0.05]], paint: 'beam' }] },
  // a plug in a ring, and a card in its board under a plate: fronts in one plane that share nothing, or that nobody sees
  plug: { paints: { dark, clay }, parts: [{ turned: [[0.1, 0.05], [0.1, 0], [0.2, 0], [0.2, 0.05], [0.1, 0.05]], paint: 'dark' }, { turned: [[0, 0], [0.1, 0], [0.1, 0.05], [0, 0.05]], paint: 'clay' }] },
  covered: { paints: { dark, clay, blue }, parts: [{ box: [0.4, 0.3, 0.02], at: [0, 0.15, 0], paint: 'dark' }, { box: [0.3, 0.2, 0.02], at: [0, 0.15, 0], paint: 'clay' }, { box: [0.32, 0.22, 0.06], at: [0, 0.15, 0], paint: 'blue' }] },
  // two balls melted into one skin, further apart than they reach
  drops: { paints: { blue }, parts: [{ skin: [{ ball: 0.1, at: [0, 0.1, 0], paint: 'blue', name: 'drop' }, { ball: 0.05, at: [0.16, 0.1, 0], paint: 'blue', name: 'splash' }] }] },
  // a lid a dial brings out a little above its jar
  jar: { paints: { clay, dark }, dials: { lid: 0 }, parts: [{ turned: [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]], paint: 'clay' }, { name: 'lid', at: [0, 0.23, 0], show: 0, moves: [{ by: 'lid', show: 1 }], parts: [{ box: [0.2, 0.02, 0.2], paint: 'dark' }] }] },
  // a hand that a dial lays on a thin leaf
  leaf: { paints: { skin, red }, dials: { on: 0 }, parts: [{ box: [0.3, 0.004, 0.3], at: [0, 0.002, 0], paint: 'red', name: 'leaf' }, { name: 'hand', at: [0.6, 0.053, 0], moves: [{ by: 'on', at: [0.1, 0.053, 0] }], parts: [{ ball: 0.052, paint: 'skin' }] }] },
  // a basket a dial lifts, all of it
  basket: { paints: { wood }, dials: { up: 0 }, parts: [{ name: 'basket', moves: [{ by: 'up', at: [0, 1, 0] }], parts: [{ box: [0.4, 0.3, 0.4], at: [0, 0.15, 0], paint: 'wood' }] }] },
  // a body so round that its hands hang in it
  dumpling: { paints: { wood, clay }, body: soft.body, parts: [{ skin: [{ ball: [0.17, 0.17, 0.15], at: [0, 0.21, 0], paint: 'wood', name: 'belly' }, { ball: 0.1, at: [0, 0.46, 0], paint: 'clay', name: 'head' }, ...soft.parts] }] },
  page: { paints: { clay }, parts: [{ sheet: [0.1, 0.2], at: [0, 0.1, 0], paint: 'clay' }] },
  // a chest a spark is brought out in, from beside it
  spark: { paints: { red, light: { colour: '#ffdd88', glow: 2 } }, dials: { out: 0 }, parts: [{ ball: 0.2, at: [0, 0.2, 0], paint: 'red', name: 'chest' }, { name: 'glint', at: [0.6, 0.2, 0], show: 0, moves: [{ by: 'out', show: 1, at: [0.1, 0.2, 0] }], parts: [{ ball: 0.06, paint: 'light' }] }] },
  sign: { paints: { dark, clay }, parts: [{ box: [0.4, 0.3, 0.02], at: [0, 0.15, 0], paint: 'dark', name: 'board' }, { box: [0.3, 0.2, 0.02], at: [0, 0.15, 0], paint: 'clay', name: 'card' }] },
};

const prop = (name, at = [0, 0, 0], more = {}) => ({ name, model: name.replace(/\d+$/, ''), at, ...more });
const table = prop('table'), TOP = 0.74;
/** A scene of these props: `on` is what the camera is on. */
const scene = (props, { on = props.at(-1).name, acts = [], cast = [], size = 'wide', from = { azimuth: 20, elevation: 18 } } = {}) => ({ seconds: 4, models: Object.fromEntries([...cast, ...props].map((x) => [x.model, MODELS[x.model]])), cast, props, acts, shots: [{ at: 0, on, size, from }] });
const someone = (more = {}) => ({ name: 'robot', model: 'robot', ...more });

/** Scenes with nothing wrong: none may be warned of. */
export const RIGHT = {
  'a mug on a table': scene([table, prop('mug', [0.2, TOP, 0])]),
  'tea in a mug': scene([table, prop('mug', [0, TOP, 0]), prop('tea', [0, TOP + 0.01, 0])], { on: 'mug' }),
  'books in a pile, turned': scene([table, prop('book1', [0, TOP, 0]), prop('book2', [0.01, TOP + 0.034, 0], { turn: 20 }), prop('book3', [0, TOP + 0.068, 0.02], { turn: -12 })]),
  'a mug on a pile of books': scene([table, prop('book1', [0, TOP, 0]), prop('book2', [0, TOP + 0.034, 0]), prop('mug', [0, TOP + 0.068, 0])]),
  'a ball on the floor': scene([prop('floor'), prop('ball', [0.5, 0, 0.3])]),
  'a ball where no floor is drawn': scene([prop('ball')]),
  'a picture on a wall': scene([prop('wall'), prop('picture', [0, 1.3, 0.05])]),
  'a rug on a floor with a chair on it': scene([prop('floor'), prop('rug'), prop('chair', [0, 0.012, 0])]),
  'a ball in a box': scene([prop('floor'), prop('box'), prop('ball', [0.05, 0.02, 0])], { from: { azimuth: 20, elevation: 60 } }),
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
  'a crate against a wall': scene([prop('floor'), prop('wall'), prop('crate', [0, 0, 0.3])]),
  'a crate a hair into a wall': scene([prop('floor'), prop('wall'), prop('crate', [0, 0, 0.299])]),
  'a crate at the back of a room': scene([prop('room'), prop('crate', [0, 0, 0.25])]),
  'two crates side by side': scene([prop('floor'), prop('crate1'), prop('crate2', [0.5, 0, 0])]),
  'a ball on a shelf of a bookcase': scene([prop('floor'), prop('bookcase'), prop('ball', [0, 0.515, 0])]),
  'a lamp that reaches the ceiling': scene([prop('floor'), table, prop('lamp', [0, TOP, 0]), prop('ceiling', [0, TOP + 0.4, 0])], { on: 'lamp', from: { azimuth: 20, elevation: 2 } }),
  'tea that fills its mug': scene([table, prop('mug', [0, TOP, 0]), prop('tea', [0, TOP + 0.01, 0], { size: [0.07, 0.07, 0.07] })], { on: 'mug' }),
  'a mug on a table in mist': scene([prop('floor'), prop('mist'), table, prop('mug', [0.2, TOP, 0])]),
  'a mug on a pane of glass': scene([prop('floor'), prop('vitrine'), prop('mug', [0, 0.02, 0])]),
  'a mill whose sails turn': scene([prop('floor'), prop('mill')]),
  'a mug in the light of a lantern': scene([prop('floor'), prop('lantern'), prop('mug')]),
  'a hologram that comes out of a table': scene([table, prop('hologram', [0, TOP - 0.32, 0])]),
  'a plug in its ring': scene([prop('plug')], { from: { azimuth: 20, elevation: 60 } }),
  'a card in its board, under a plate': scene([prop('covered')]),
  'drops that are one skin': scene([prop('drops')], { size: 'close' }),
  'a jar whose lid is out above it': scene([prop('jar', [0, 0, 0], { set: { lid: 1 } })]),
  'a hand laid on a leaf': scene([prop('leaf')], { acts: [{ who: 'leaf', at: 1, set: { on: 1 }, seconds: 1 }] }),
  'a body so round that its hands hang in it': scene([prop('floor')], { on: 'dumpling', cast: [{ name: 'dumpling', model: 'dumpling', height: 0.6 }] }),
  'one who sits a hair into a chair': scene([prop('floor'), prop('chair'), prop('sitter', [0, 0.012, 0])]),
  'a robot that hops': scene([prop('floor')], { on: 'robot', cast: [someone({ at: [-1, 0, 0] })], acts: [{ who: 'robot', at: 1, to: [1, 0, 0], by: 'hop' }] }),
  'a page in a book': scene([table, prop('book', [0, TOP, 0]), prop('page', [0, TOP - 0.05, 0])]),
  'a spark that comes out in a chest': scene([prop('spark')], { acts: [{ who: 'spark', at: 1, set: { out: 1 }, seconds: 1 }] }),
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

/** Things in each other as they are first seen, and all the warnings of it, in metres: which one, how far and into what. */
const inRoom = (...props) => scene([prop('floor'), ...props]), robotAt = (y, floor = 'floor') => scene([prop(floor)], { on: 'robot', cast: [someone({ at: [0, y, 0] })] });
export const TOLD = {
  'a ball in a box, from the side': [scene([prop('floor'), prop('box'), prop('ball', [0.05, 0.02, 0])]), ['shot 1 (ball): the camera sees nothing of it: "box" is in the way']],
  'two things in a box, from the side': [scene([prop('floor'), prop('box'), prop('ball', [0.05, 0.02, 0]), prop('mug', [-0.1, 0.02, 0])], { on: ['ball', 'mug'] }), ['shot 1 (ball and mug): the camera sees nothing of them: "box" is in the way']],
  'a mug that sticks out of a box': [scene([prop('floor'), prop('box'), prop('mug', [0, 0.25, 0])]), []],
  'a crate 2 cm in a wall': [inRoom(prop('wall'), prop('crate', [0, 0, 0.28])), ['"crate" goes 2 cm into "wall"']],
  'a crate 8 cm in a wall 10 cm thick': [inRoom(prop('wall'), prop('crate', [0, 0, 0.22])), ['"crate" goes 8 cm into "wall"']],
  'a crate halfway through a wall': [inRoom(prop('wall'), prop('crate')), ['"crate" goes 30 cm into "wall"']],
  'a crate in a wall that hides it': [inRoom(prop('wall'), prop('crate', [0, 0, -0.25]), prop('ball', [0, 0, 2])), []],
  'a crate in a wall that stands askew': [inRoom(prop('wall', [0, 0, 0], { turn: 30 }), prop('crate', [0.125, 0, 0.2165], { turn: 30 })), ['"crate" goes 5 cm into "wall"']],
  'a crate whose corner is in a wall, both askew: a thin wedge': [inRoom(prop('wall', [0, 0, 0], { turn: 57 }), prop('crate', [0.2496, 0, 0.1621], { turn: 50 })), ['"crate" goes 3.1 cm into "wall"']],
  'a chair whose back is in a wall': [inRoom(prop('wall'), prop('chair', [0, 0, 0.25])), ['the "seat" of "chair" goes 2.5 cm into "wall"']],
  'a lamp whose shade is in a wall': [inRoom(prop('wall'), prop('lamp', [0, 0, 0.14])), ['the "shade" of "lamp" goes 3 cm into "wall"']],
  'a robot with its head in a wall': [scene([prop('floor'), prop('wall', [0, 0, -0.18])], { on: 'robot', cast: [someone()] }), ['the "head" of "robot" goes 4 cm into "wall"']],
  'a book on the floor, in a wall': [inRoom(prop('wall'), prop('book', [0, 0, 0.15])), ['"book" goes 4 cm into "wall"']],
  'a crate in the back wall of a room': [scene([prop('room'), prop('crate', [0, 0, 0.2])]), ['"crate" goes 5 cm into the "back wall" of "room"']],
  'a crate in the ground of a room': [scene([prop('room'), prop('crate', [0, -0.05, 1])]), ['"crate" sinks 5 cm into "room"']],
  'a crate in both': [scene([prop('room'), prop('crate', [0, -0.05, 0.2])]), ['"crate" goes 5 cm into the "back wall" of "room"', '"crate" sinks 5 cm into "room"']],
  'a ball as deep in the floor as the floor is thick': [inRoom(prop('ball', [0, -0.1, 0])), ['"ball" sinks 10 cm into "floor"']],
  'a ball deeper than the floor is thick': [inRoom(prop('ball', [0, -0.15, 0])), ['"ball" sinks 15 cm into "floor"']],
  'two tables pushed into each other': [inRoom(prop('table1'), prop('table2', [1, 0, 0])), ['the "top" of "table1" goes 40 cm into the "top" of "table2"']],
  'a table pushed into one a little lower': [inRoom(prop('table1'), prop('table2', [1, 0, 0], { size: [1.4, 0.715, 0.8] })), ['"table1" goes 40 cm into the "top" of "table2"']],
  'two tables more than half in each other': [inRoom(prop('table1'), prop('table2', [0.5, 0, 0])), ['the "top" of "table1" goes 80 cm into the "top" of "table2"']],
  'a crate too high for the table it is pushed under': [inRoom(table, prop('crate', [0, 0, 0.55], { size: [0.5, 0.73, 0.5] })), ['"crate" goes 10 cm into the "top" of "table"']],
  'a crate much too high for its table': [inRoom(table, prop('crate', [0, 0, 0], { size: [0.5, 1, 0.5] })), ['"crate" goes 65 cm into the "top" of "table"']],
  'a crate that fits neither the base nor the board of its rack': [inRoom(prop('rack'), prop('crate', [0, 0, 0], { size: [0.2, 0.65, 0.2] })), ['"crate" goes 40 cm into the "board" of "rack"']],
  'a thin crate much too high for its table': [inRoom(table, prop('crate', [0, 0, 0], { size: [0.2, 0.95, 0.2] })), ['"crate" goes 50 cm into the "top" of "table"']],
  'a thin crate in the floor and in its table': [inRoom(table, prop('crate', [0, -0.08, 0], { size: [0.2, 0.9, 0.2] })), ['"crate" goes 50 cm into the "top" of "table"', '"crate" sinks 8 cm into "floor"']],
  'a lantern that stands in drawers and goes through their front': [inRoom(prop('drawers'), prop('lantern', [0.03, 0, -0.04])), ['"lantern" goes 8 cm into "drawers"']],
  'a crate a little too high for one who sits over it': [scene([prop('floor'), prop('crate', [0, 0, 0.18], { size: [0.12, 0.47, 0.12] }), prop('sitter')], { from: { azimuth: 0, elevation: 2 } }), ['"crate" goes 2 cm into the "hips" of "sitter"']],
  'a table and drawers in one place': [inRoom(table, prop('drawers', [-0.13, 0, -0.05])), ['"drawers" goes 54 cm into the "top" of "table"']],
  'one who sits where a robot stands': [scene([prop('floor'), prop('sitter', [0.05, 0, 0.06])], { on: 'robot', cast: [someone()] }), ['the "trunk" of "sitter" goes 21 cm into the "trunk" of "robot"']],
  'a bowl in the plate it stands on': [inRoom(prop('vitrine'), prop('bowl', [-0.1, 0, -0.1])), ['"bowl" sinks 2 cm into "vitrine"']],
  'a chair up to its seat in the floor': [inRoom(prop('chair', [0, -0.5, 0])), ['"chair" sinks 50 cm into "floor"']],
  'a chair whose legs go through thin boards': [scene([prop('boards'), prop('chair', [0, -0.05, 0])]), ['"chair" sinks 5 cm into "boards"']],
  'a pole through thin boards': [scene([prop('boards'), prop('pole', [0, -0.05, 0])]), ['"pole" sinks 5 cm into "boards"']],
  'a ball through thin boards': [scene([prop('boards'), prop('ball', [0, -0.03, 0])]), ['"ball" sinks 3 cm into "boards"']],
  'a robot whose feet are under thin boards': [robotAt(-0.1, 'boards'), ['"robot" sinks 10 cm into "boards"']],
  'a mug through a table top': [inRoom(table, prop('mug', [0.2, TOP - 0.08, 0])), ['"mug" sinks 8 cm into "table"']],
  'a ball through a table top': [inRoom(table, prop('ball', [0.2, TOP - 0.05, 0])), ['"ball" sinks 5 cm into "table"']],
  'a ball in the shelf it is on': [inRoom(prop('bookcase'), prop('ball', [0, 0.045, 0])), ['"ball" sinks 2 cm into "bookcase"']],
  'two crates that share a tenth of a metre': [inRoom(prop('crate1'), prop('crate2', [0.4, 0, 0])), ['"crate1" goes 10 cm into "crate2"']],
  'two crates that stand askew, one nearly all in the other': [inRoom(prop('crate1', [0, 0, 0], { turn: 30, size: [0.8, 0.4, 0.8] }), prop('crate2', [0.1, 0, 0.1732], { turn: 30 })), ['"crate2" goes 45 cm into "crate1"']],
  'two balls that share a third': [inRoom(prop('ball1'), prop('ball2', [0.14, 0, 0])), ['"ball1" goes 8 cm into "ball2"']],
  'two bars that cross': [scene([prop('bar1'), prop('bar2', [0.2, 0, 0], { turn: 73 })]), ['"bar1" sinks 4 cm into "bar2"']],
  'a lamp whose shade is in the ceiling': [scene([prop('floor'), table, prop('ceiling', [0, TOP + 0.35, 0]), prop('lamp', [0, TOP, 0])], { from: { azimuth: 10, elevation: -8 } }), ['the "shade" of "lamp" goes 5 cm into "ceiling"']],
  'a table leg in a crate': [inRoom(table, prop('crate', [-0.43, 0, -0.13])), ['"crate" goes 5.5 cm into "table"']],
  'a crate whose foot is in the crate under it': [inRoom(prop('crate1'), prop('crate2', [0.1, 0.45, 0])), ['"crate2" sinks 5 cm into "crate1"']],
  'the same, written the other way round': [inRoom(prop('crate2'), prop('crate1', [0.1, 0.45, 0])), ['"crate1" sinks 5 cm into "crate2"']],
  'a robot in the step it should be on': [scene([prop('floor'), prop('step')], { on: 'robot', cast: [someone()] }), ['"robot" sinks 20 cm into "step"']],
  'a mug that stands where a book does': [inRoom(prop('book'), prop('mug', [0.02, 0, 0])), ['"mug" sinks 3.4 cm into "book"']],
  'a ball at the foot of the ground of a room': [scene([prop('room'), prop('ball', [0, -0.1, 1])]), ['"ball" sinks 10 cm into "room"']],
  'two balls that meet askew': [inRoom(prop('ball1'), prop('ball2', [0.1, 0, 0.1])), ['"ball1" goes 7.9 cm into "ball2"']],
  'a chair in a wall, its seat behind a crate': [scene([prop('floor'), prop('wall'), prop('crate', [0, 0.1, 0.8]), prop('chair', [0, 0, 0.25])], { from: { azimuth: 0, elevation: 4 } }), ['the "back" of "chair" goes 2.5 cm into "wall"', '"crate" floats 10 cm above "floor"']],
  'a ball well above the floor': [inRoom(prop('ball', [0, 0.15, 0])), []],
  'a lantern above the floor, its light on it': [inRoom(prop('beacon', [0, 0, 0])), ['"beacon" floats 5 cm above "floor"']],
  'a mug above a table in mist': [inRoom(prop('mist'), table, prop('mug', [0.2, TOP + 0.02, 0])), ['"mug" floats 2 cm above "table"']],
  'a robot above the floor in mist': [scene([prop('floor'), prop('mist')], { on: 'robot', cast: [someone({ at: [0, 0.08, 0] })] }), ['"robot" floats 7.7 cm above "floor"']],
  'a post and a beam in one plane': [scene([prop('cross')], { from: 'front' }), ['"cross": its "post" and its "beam" lie in the same plane, and will show as stripes']],
};
/** A scene with more in it. */
const withMore = (intent, more, rest = {}) => ({ ...intent, ...rest, models: { ...intent.models, ...scene(more).models }, props: [...intent.props, ...more] });
/** What the guide owns up to: two on one ground, in each other as it is said, and not the way an eye would have it. Here so that the guide is found out when that changes. */
export const MISLED = {
  'two desks pushed into each other': [inRoom(prop('desk1'), prop('desk2', [0.9, 0, 0])), ['the "top" of "desk1" goes 3 cm into the "top" of "desk2"']],
  'two desks with thin tops pushed into each other': [inRoom(prop('board1'), prop('board2', [0.9, 0, 0])), []],
  'an apple in the bottom of its bowl': [inRoom(table, prop('bowl', [0.3, TOP, 0]), prop('apple', [0.3, TOP + 0.003, 0])), ['"apple" goes 15 cm into "bowl"']],
  'a pencil in the bottom of its mug': [inRoom(table, prop('mug', [0.3, TOP, 0]), prop('pencil', [0.3, TOP + 0.005, 0])), ['"pencil" goes 4.4 cm into "mug"']],
  'one who sits a little into a chair, feet on the floor': [inRoom(prop('chair'), prop('sitter')), ['the "seat" of "chair" goes 38 cm into the "hips" of "sitter"']],
  'a crate too high for its table': [inRoom(table, prop('crate', [0, 0, 0], { size: [0.5, 0.73, 0.5] })), ['"crate" goes 65 cm into the "top" of "table"']],
  'a ball too high for the table over it': [inRoom(prop('table', [0, 0, 0], { size: [1.4, 0.222, 0.8] }), prop('ball', [0, 0, 0], { size: [0.24, 0.24, 0.24] })), ['"ball" goes 48 cm into the "top" of "table"']],
  'a thin crate a little too high for the table it is pushed under': [inRoom(table, prop('crate', [0, 0, 0.45], { size: [0.2, 0.73, 0.2] })), ['"crate" goes 3 cm into the "top" of "table"']],
  'one who sits a little into a small stool, half off it': [scene([prop('floor'), prop('crate', [0.16, 0, 0], { size: [0.24, 0.47, 0.24] }), prop('sitter')], { from: { azimuth: 0, elevation: 2 } }), ['"crate" goes 13 cm into the "hips" of "sitter"']],
  'one too tall for the booth they sit in': [inRoom(prop('booth'), prop('sitter')), ['the "hips" of "sitter" goes 38 cm into the "seat" of "booth"']],
  'a book against the foot of a lamp': [inRoom(prop('lamp'), prop('book', [0.1, 0, -0.05], { size: [0.16, 0.027, 0.224] })), ['"book" sinks 1.5 cm into "lamp"']],
  'a bust in a table, a little off the floor': [inRoom(table, prop('bust', [0.03, 0.04, 0.05])), ['"table" sinks 16 cm into "bust"']],
};
export { scene, prop, someone, withMore };
