// footprint-story/choreography — who moves, where, when, and what stays still meanwhile, checked over a film's drawn
// record as plain data (docs/design/2026-12-choreography.md, rounds 1 and 2). Critics only: the planners come in a later round,
// and nothing here draws — StoryReel records what a kit draws and words the findings at their time and entry.
//
//   const read = readDrawn(frames)                       → the frames checked and frozen, or a refusal naming the frame and the field
//   checkChoreography({ drawn: frames, plan, framings })  → { findings: [{critic, who, level, message, fix}], notRun: [{critic, message}], measures }
//   quietStage.measure({ drawn: frames })                → [{who, value, basis}] | null — one critic by name
//   saidAgain(lines, { window, least })                  → { findings, notRun, measures } — a run of words said again (round 2)
//   oneName(lines, glossary)                             → { findings, notRun, measures } — a thing called by a name not its own
//
// Pure: runs anywhere (browser or Node), imports nothing outside its folder and the shared leaves. See
// src/choreography/README.md; footprint-story/choreographyflow runs the same check as a footprintjs chart.
export { CHOREOGRAPHY, DRAWN_ROLES, DRAWN_KINDS } from './src/choreography/numbers.js';
export { readDrawn } from './src/choreography/drawn.js';
export { checkChoreography } from './src/choreography/steps.js';
export { quietStage } from './src/choreography/critics/quietStage.js';
export { labelsClear } from './src/choreography/critics/labelsClear.js';
export { restBeside } from './src/choreography/critics/restBeside.js';
export { routeShape } from './src/choreography/critics/routeShape.js';
export { ownerAlpha } from './src/choreography/critics/ownerAlpha.js';
export { strayAfterHide } from './src/choreography/critics/strayAfterHide.js';
export { homeFrame } from './src/choreography/critics/homeFrame.js';
export { heroSize } from './src/choreography/critics/heroSize.js';
export { keywordHold } from './src/choreography/critics/keywordHold.js';
export { rests } from './src/choreography/critics/rests.js';
// round 2 — the script checks, before any voice is recorded (they need no drawn record; checkChoreography runs them too)
export { saidAgain, oneName } from './src/choreography/script.js';
