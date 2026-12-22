// footprint-story/model3d — a drawing in 3D as plain data: boxes, balls, bars, rings, turned outlines, letters and sheets, each
// with a paint, skins with fur, cloths, and the dials that open, fold, light or slide them. A scene stands it, poses it and hands a renderer its solids.
// Pure: runs anywhere, no dependency, draws nothing. See src/model3d/README.md.
//
//   const lamp = { paints: { brass: { colour: '#b68249', metal: 0.8 }, light: { colour: '#ffcb83', lit: { glow: 4 } } },
//     parts: [{ turned: [[0, 0], [4, 0], [4, 0.5], [0, 0.5]], paint: 'brass' }, { ball: 2, at: [0, 12, 0], paint: 'light' }] };
//   modelProblems(lamp)                → [] or [{at, message}], all of them at once
//   planScene3d({ …, models: { lamp }, props: [{ name: 'lamp', model: 'lamp' }] })
export { modelProblems, readModel } from './src/model3d/model.js';
export { SOFT_LIMITS } from './src/model3d/softParts.js';
export { FONTS, MODEL_LIMITS, PATTERNS, SHAPES, SIGNALS } from './src/model3d/parts.js';
export { faceScreen, robotLimbs, softLimbs } from './src/model3d/kit.js';
