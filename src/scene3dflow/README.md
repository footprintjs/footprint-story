# scene3dflow — the 3D scene planner as a footprintjs chart

`footprint-story/scene3dflow`. The steps of `footprint-story/scene3d` run as a flowchart, one stage a step, so a run's
record answers "why did shot 3 cut" and "why does the camera stand higher than I asked" without anyone guessing.

```js
import { runScene3dFlow } from 'footprint-story/scene3dflow';
import { whyFromRecord, controlEdges } from 'footprint-story/record';
import { fileSink } from 'footprintjs/sinks';
import { controlDepRecorder } from 'footprintjs/trace';

const sink = fileSink('runs/scene.record.jsonl'), control = controlDepRecorder();
const { plan, snapshot } = await runScene3dFlow(intent, { sink, recorders: [control] });
await sink.close();
console.log(await whyFromRecord({ file: 'runs/scene.record.jsonl', control: controlEdges(snapshot.commitLog, control), key: 'camera' }));
```

The check on where things are (`checkScene3d`) runs as a chart too, so a record says what each look found:
`const { report, snapshot } = await runCheckScene3dFlow(built, { metres: 1 }, { sink })`. Its stages are choose → look → again, back to look
while there are moments left, then say; `checkScene3dFlow(built)` is the chart, to mount in another.

<!-- chart: generated from the chart itself; UPDATE_README=1 node --test test/scene3dflow.test.js -->
```mermaid
flowchart TD
read["read"]
read --> move
move["move"]
move --> shoot
shoot["shoot"]
shoot --> decide
decide["decide"]
decide --> fix
fix["shoot again"]
fix --> shoot
decide --> done
done["check"]
decide --> act
act["act"]
act --> collect
collect["collect"]
```

## Stages

- **read** (`read`, stage) — Read the scene: who, what, the words, the acts and the shots; every problem at once
- **move** (`move`, stage) — Where each thing is over time: what stands on what, travels, turns, each footstep of a walk, what appears and what lights up
- **shoot** (`shoot`, stage) — Put the shots end to end: frame each subject, fly or cut to it, and stop at one that cannot be as it was asked
- **decide** (`decide`, decision) — Put the shot it stopped at right and go on from there, or go on when every shot has its time and its place
- **shoot again** (`fix`, stage) — Shoot again from that shot, with its fix taken
- **check** (`done`, stage) — Look through the camera with no renderer: is each subject there and seen, does each flight go at a pace an eye follows, is the eye above the floor
- **act** (`act`, stage) — Give each of the cast a mouth, looks, blinks, nods, moods and gestures
- **collect** (`collect`, stage) — The plan: small tracks any renderer turns into frames

## Loops

- `fix` → `shoot`
<!-- /chart -->

**Why the same steps.** `planScene3d` runs the steps at once, for a tool that compiles a film on a synchronous path; this
chart runs the very same functions. The plans are equal for any scene (a property test), so the two cannot drift.

**Why a shot at a time.** `shoot` stops at the first shot that cannot be as it was asked, `decide` takes its one fix, and `shoot`
goes on from there. A flight starts from where the shot before it left the camera, so each reason in the record is true of the
finished plan. It ends because a shot can take each kind of fix once.

An intent that holds what a run cannot keep, such as a function, is refused in the planner's words with no record.

`scene3dFlow()` is the chart itself. Its input is `{intent}` and its result the state's `plan`, so a film's own chart can
mount it as one step. `footprintjs` is an optional peer, the caller's.
