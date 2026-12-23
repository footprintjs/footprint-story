// footprint-story/scene3d — a 3D scene as plain data: who is in it, what is said, what they do and where the camera goes, in;
// small tracks and the numbers of any moment, out. Pure: runs anywhere, no dependency, draws nothing. Any renderer can draw
// a pose; the planner has already looked through the camera and says what is wrong. See src/scene3d/README.md.
//
//   const plan = planScene3d({ seconds: 6, cast: [{ name: 'robo', speaks: true }], shots: [{ at: 0, on: 'robo' }], words });
//   plan.findings                      → [{critic, message, fix, …}]
//   poseAt(plan, 1.5)                  → { camera, eye, cast: { robo: { at, turn, head, eyes, lids, mouth, arms, … } }, props }
//   const built = buildScene3d(plan, models);  drawScene3d(built, 1.5)   → where every shape is, for a renderer
//   checkScene3d(built, { metres: 1 }).findings   → '"cup" floats 2 cm above "table"', and how to put it right
export { SCENE3D_LIMITS, ACT_VERBS, SHOT_DOS, DRIFTS, TRAVELS, LIGHTS_3D } from './src/scene3d/read.js';
export { MOVES_3D } from './src/scene3d/tracks.js';
export { SHOOTING } from './src/scene3d/shoot.js';
export { IDLE, poseAt } from './src/scene3d/pose.js';
export { sceneAt } from './src/scene3d/things.js';
export { planScene3d } from './src/scene3d/steps.js';
export { buildScene3d, drawScene3d } from './src/scene3d/draw.js';
export { bentBy } from './src/model3d/skin/skin.js';
export { checkScene3d } from './src/check3d/steps.js';
