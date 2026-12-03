# choreographyflow — the choreography check as a footprintjs chart

`footprint-story/choreographyflow`. The check of `footprint-story/choreography` run as a flowchart, one stage per step,
so a check leaves a record of what every critic read and found:

```
read → quiet-stage → labels-clear → rest-beside → route-shape → owner-alpha → stray-after-hide → home-frame → hero-size → keyword-hold → rests → said-again → one-name → collect
```

```js
import { runChoreographyCheck } from 'footprint-story/choreographyflow';
import { whyFromRecord, controlEdges } from 'footprint-story/record';
import { fileSink } from 'footprintjs/sinks';
import { controlDepRecorder } from 'footprintjs/trace';

const sink = fileSink('runs/check.record.jsonl'), control = controlDepRecorder();
const { result, snapshot } = await runChoreographyCheck({ drawn, plan, framings }, { sink, recorders: [control] });
await sink.close();
console.log(await whyFromRecord({ file: 'runs/check.record.jsonl', control: controlEdges(snapshot.commitLog, control), key: 'findings' }));
// findings = [{"critic":"quiet-stage","who":"b1","level":"warn","message":"\"b1\" changes while \"hero\" travels (10.0–11.0 s, settled 11.15 s)", …}, …]
// collect (collect#13) [wrote: findings, notRun, measures]
//   quiet-stage (quiet-stage#1) ← via quiet-stage [wrote: quiet-stage]
//     read (read#0) ← via drawn [wrote: drawn, plan, framings, glossary, lines]
//   labels-clear (labels-clear#2) ← via labels-clear [wrote: labels-clear]
//   …
```

**Why.** The design asks that the run's record replace a film's hand-written director's notes (§2): when each beat
landed, every check's result, what is still wrong and its fix. A check run as stages keeps each critic's measures,
findings and the reason it did not run under its own key, with the keys it read.

**Why a second composition, not a second copy.** A footprintjs run is asynchronous; a film's check is called on a
synchronous path. So `checkChoreography` runs the steps (`src/choreography/steps.js · CHECK_STEPS`) in order, and this
chart runs the same list, each stage calling the very function the synchronous check calls. The result is equal for the
same input — a seeded property test over random records and plans (`test/choreographyflow.test.js`) — so the two cannot
drift.

**What the record keeps.** The `read` stage writes the drawn record as a summary — `{frames, marks, from, to, digest}`,
the digest FNV-1a over the record's JSON (`src/seed/seeded.js`) — and the plan, the framings, the glossary and the script's lines whole. The
frames themselves are handed to each stage beside the state, never put in it: a film's frames are megabytes, the record
keeps what must be explained, and the digest names the very record judged (the mapflow precedent,
`src/mapflow/README.md`). Each drawn critic's stage reads `drawn`, `plan` and `framings`, each script critic's (round 2:
`said-again`, `one-name`) `lines` and `glossary`, and writes its own key; `collect` reads the twelve and writes `findings`,
`notRun` and `measures`. Run with `writeProvenance: 'reads-prefix'`.

**What it gives.** `runChoreographyCheck(input, {sink, recorders})` → `{result, snapshot}`: the result (frozen plain
data, equal to `checkChoreography`'s) and the run's snapshot. The input is read before the run, so a refusal rejects in
`checkChoreography`'s words and no stage sees anything unread. The sink is the caller's to close.

`footprintjs` (14) is a peer dependency, optional. This door reaches footprintjs, its own folder and what the check's
steps reach — nothing else (`test/doors.test.js`).

## The planners as a chart (0.44.0)

```
read → schedule → place → route → frame → emphasise → check → decide? (fix ⟲ place | done → collect)
```

```js
import { runChoreographyFlow } from 'footprint-story/choreographyflow';
const { plan, snapshot } = await runChoreographyFlow(intent, kit, { sink, recorders: [controlDepRecorder()] });
```

`runChoreographyFlow(intent, kit, {sink, recorders})` runs footprint-story/choreography's `PLAN_STEPS`
(`src/choreography/planners/steps.js`), one stage each, the very functions `planChoreography` runs; `choreographyFlow()` is
the chart, its input `{planIntent, planKit}` (a run's input keys are read-only, so they are named apart from the state's
`intent` and `kit`, which the `read` stage writes as read). `decide` is a decider: its label is the decision's reason
(`clean in one pass`, `2 fixes taken: placed again`, `1 of 1 fix cleared on pass 2`), so the run's control edge carries
the words; its `fix` branch writes `replanned` and loops back to `place` (a `loopTo`) — at most once, because the step itself
always ends on its second pass; `done` runs `collect`, which writes `plan`. The plan is equal to `planChoreography`'s for
the same intent and kit (a seeded property, `test/choreography-plan.property.test.js`), and an intent either refuses is
refused by both in one set of words. Every stage reads its keys through the scope and writes the keys it names
(`writeProvenance: 'reads-prefix'`), so "why does this label sit below" walks back from `collect` to `place` to `schedule`.
