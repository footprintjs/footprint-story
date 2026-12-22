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

<!-- chart: generated from the chart itself; UPDATE_README=1 node --test test/scene3dflow.test.js -->
```mermaid
flowchart TD
read["read"]
read --> move
move["move"]
move --> shoot
shoot["shoot"]
shoot --> check
check["check"]
check --> decide
decide["decide"]
decide --> fix
fix["shoot again"]
fix --> shoot
decide --> done
done["act"]
decide --> collect
collect["collect"]
```

## Stages

- **read** (`read`, stage) — Read the scene: who, what, the words, the acts and the shots; every problem at once
- **move** (`move`, stage) — Where each thing is over time: travels, turns, what appears and what lights up
- **shoot** (`shoot`, stage) — Put the shots end to end: frame each subject, fly or cut to it, take the fixes the check asked for
- **check** (`check`, stage) — Look through the camera with no renderer: is the subject seen, does each flight land in time, is the eye above the floor
- **decide** (`decide`, decision) — Shoot again with what can be put right, or go on
- **shoot again** (`fix`, stage) — Shoot again with the fixes taken
- **act** (`done`, stage) — Give each of the cast a mouth, looks, blinks, nods, moods and gestures
- **collect** (`collect`, stage) — The plan: small tracks any renderer turns into frames

## Loops

- `fix` → `shoot`
<!-- /chart -->

**Why the same steps.** `planScene3d` runs the steps at once, for a tool that compiles a film on a synchronous path; this
chart runs the very same functions. The plans are equal for any scene (a property test), so the two cannot drift.

**Why it ends.** Each time round, `decide` takes at least one fix it has not taken, and a shot can take each kind once.

`scene3dFlow()` is the chart itself. Its input is `{intent}` and its result the state's `plan`, so a film's own chart can
mount it as one step. `footprintjs` is an optional peer, the caller's.
