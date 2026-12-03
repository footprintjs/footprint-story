// footprint-story/choreography — who moves, where, when, and what stays still meanwhile (docs/design/2026-12-choreography.md):
// the critics over a film's drawn record and its script (rounds 1 and 2), and the planners that decide it from an author's
// intent (round 4, 0.44.0). Nothing here draws — StoryReel records what a kit draws, words the findings at their time and
// entry, and draws what choreographyAt says is on screen.
//
//   const read = readDrawn(frames)                       → the frames checked and frozen, or a refusal naming the frame and the field
//   checkChoreography({ drawn: frames, plan, framings })  → { findings: [{critic, who, level, message, fix}], notRun: [{critic, message}], measures }
//   quietStage.measure({ drawn: frames })                → [{who, value, basis}] | null — one critic by name
//   saidAgain(lines, { window, least })                  → { findings, notRun, measures } — a run of words said again (round 2)
//   oneName(lines, glossary)                             → { findings, notRun, measures } — a thing called by a name not its own
//   planChoreography(intent, kit)                        → the plan: { pieces, movers, stands, callouts, routes, framings, pushes,
//                                                          emphasis, plannedRests, findings, decisions, checkInput, safe } (round 4)
//   choreographyAt(plan, t)                              → what a kit draws at t: { t, camera, view, pieces, labels, spots, change }
//   checkChoreography({ drawn, ...plan.checkInput })     → the critics over a film drawn from the plan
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
// round 4 — the planners: the intent in, the plan out; each planner by name; the plan sampled at a moment
export { SPRING_ROLES } from './src/choreography/numbers.js';
export { planChoreography } from './src/choreography/planners/steps.js';
export { PLANNERS, planSchedule, planRests, planCallouts, planRoutes, planFrame } from './src/choreography/planners/strategies.js';
export { choreographyAt } from './src/choreography/planners/sampler.js';
