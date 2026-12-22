// footprint-story/face — acting for a face, as plain data: mouth shapes from a voice's word timings, blinks that fall
// between words, eyes that lead the head, moods, and gestures. Pure: runs anywhere, no dependency, draws nothing — a flat
// drawing, a robot's screen and a 3D mesh each show the same numbers their own way. See src/face/README.md.
export { MOUTHS } from './src/face/shapes.js';
export { shapesOf } from './src/face/letters.js';
export { MOUTH_TIMING, planMouth, mouthFromCues, mouthShapeAt } from './src/face/mouth.js';
export { BLINKS, planBlinks, lidsAt } from './src/face/blinks.js';
export { MOODS, MOOD_SECONDS, moodNumbersAt } from './src/face/moods.js';
export { GAZE, gazeAt, DARTS, dartAt } from './src/face/gaze.js';
export { GESTURES, gestureAt } from './src/face/gestures.js';
export { NODS, planNods, nodAt } from './src/face/nods.js';
