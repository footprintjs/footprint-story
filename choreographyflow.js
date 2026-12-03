// footprint-story/choreographyflow — the choreography check built as a footprintjs chart: the steps of
// footprint-story/choreography's check, one stage each, so a check leaves a record of what every critic read and found —
// the director's notes, kept by the run. Needs footprintjs (the caller's: an optional peer), as /mapflow and /humanflow
// do. See src/choreographyflow/README.md.
export { runChoreographyCheck } from './src/choreographyflow/flow.js';
// round 4 (0.44.0): the planners as a chart — read → schedule → place → route → frame → emphasise → check → decide ⟲ place
export { runChoreographyFlow, choreographyFlow } from './src/choreographyflow/planFlow.js';
