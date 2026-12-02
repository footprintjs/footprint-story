# human/body — a body's moves: the human laws on the hand, IK on the joints

**Why:** a person reaching for a cup is many points held together. Keying each joint by hand comes out stiff, sliding or
off balance, differently each try. So the author writes one line — `{do: 'reach', body: 'ana', to}` — and this folder
decides the rest: the hand moves by the human laws (minimum jerk, its seconds from Fitts's law — the `min-jerk` model's
own plan, reused), and the joints follow by IK (`footprint-story/body`: FABRIK leans the spine, two-bone IK turns the
arm, the one clamp holds every joint in its window). The critics then say in words what still looks wrong, with the fix
in the entry's own keys. Round 1C of `docs/design/2026-11-bodies.md`; the body maths stays in `src/body/`, which never
imports this folder.

```js
import { planIntents, sampleMove } from 'footprint-story/human';
import { humanRig } from 'footprint-story/body';

const bodies = [humanRig({ name: 'ana', height: 350 })];
const r = planIntents([
  { do: 'reach', body: 'ana', from: [400, 600], to: [470, 380] },             // she stands at x 400 on the floor at y 600
  { do: 'point', body: 'ana', toward: [900, 100], wrap: [{ wrapper: 'anticipate' }] },   // from where the reach ended
], { bodies });
r.moves[0].reason;    // "do: 'reach' → ik-reach, the usual for do: 'reach' — the hand over 0.42 s from Fitts's law: 80 px
                      //  to a 40 px target (the usual: none was given), 1.58 bits, bowed 6% of its length; the near arm by two-bone IK"
sampleMove(r.moves[0], 0.2);   // { x, y (the centre of mass), points (17 part ends), angles (world), down: [1, 1], clamp, bound, clampPart }
r.findings;           // []
planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [700, 330] }], { bodies }).findings[0].fix;
// "walk closer first: {do: 'walk', body: 'ana', to: [597, 600]}, or reach nearer: to: [504, 319]"
```

| file | holds |
|---|---|
| `bodies.js` | `BODY_DOS` (reach, point → `limb`), `USUAL_BODY_MODELS`, the `bodies` setting (`readBodies`: at most 8 rigs), `bodyOf`, where a body stands (`standingPose`, `floorOf`) |
| `limb.js` | the models `ik-reach` and `ik-point`: the hand's path (the driver), the arm, the spine, the head's look |
| `solve.js` | `solveAt` (look, lean, two-bone, clamp at one t), `sampleLimb`, `bodyAround`, the whole turns of a free joint |
| `wrapBody.js` | `wrapBody(move, wraps)`: a body's move wrapped through its driver |

## The three changes to the human door (design §6)

1. **A start pose.** `planMove(intent, {bodies, start})`: a body's move starts from `start`, else from the rig's rest
   pose standing at the intent's `from`; only a body's first move gives `from`. `planIntents` folds each body's moves in
   list order, handing each the end pose (`plan.end`) of the one before. The start pose is in the plan, so a record
   holds it and every sample reads it.
2. **Wrapping the driver, not the body.** A wrapper moves x, y and every point rigidly, which would slide a planted
   foot. A body's plan holds its driving track as an ordinary point move (`plan.driver`: the hand's min-jerk plan);
   the intent's wraps go to the driver and the body is made again around it (`bodyAround`). An anticipated reach winds
   the hand back and the arm follows by IK. A wrapper handed a body's move refuses and names `wrapBody`.
3. **Which point a critic reads.** A body sample's x, y is its centre of mass. A body model's `checks` name a point
   beside a critic (`{critic: 'arc', point: 'hand'}`); `checkMove` builds that point's track from the samples' `points`
   (`plan.points.hand`: the arm chain's last part, whose end IK puts on `to`).

## The laws, and what is guaranteed

- **Purity.** Every solve at t starts from the move's start pose; no sample reads another. A sample is the same alone,
  in a track, or at any rate (a property test).
- **The lean.** The spine leans by FABRIK once the hand's target is past `LEAN_FROM` (0.95) of the arm's reach from
  the shoulder: its point is given the place nearest the shoulder within that of the target, then the arm is solved.
  Past what the spine's windows allow, the hand stays short and `reach-range` says so.
- **The point.** The hand goes to `POINT_REACH` (0.9) of the arm's reach on the line from the shoulder toward
  `toward`; the head turns to look by the hand's progress, held in its window (`basis.lookHeld` says when it was).
- **Continuity.** A limited joint is read in its window, so it never jumps a turn. A free joint is read nearest its
  start pose's angle, which jumps a whole turn where the solve passes half a turn from it; those jumps are found when
  the plan is made (`plan.turns`, each placed by bisection to the last float, at most `MOST_WHOLE_TURNS`) and added back
  at sample time. A real jump — a joint held at one end of its window, then the other — is a pose, and `joint-limit`
  warns.
- **The record.** `model-<i>` names the body; `duration-<i>` holds the hand's Fitts numbers and the solve at the end:
  `body`, `hand`, `chain`, `miss` (px), `stretched`, `lean`, `passes` (FABRIK's), `clamped` (the parts a limit held,
  in words) and `clampMoved` (px); `findings-<i>` each critic, level and fix. Each stays well under the 1000 characters
  a record shows whole.

## The critics a body's move adds

| critic | reads | finds fault | fix |
|---|---|---|---|
| `reach-range` | the hand's end against `to` | over 1 px (`REACH_RANGE_MOST`) | "walk closer first: {do: 'walk', body: 'ana', to: [x, y]}, or reach nearer: to: [x, y]" — where the shoulder comes within 0.9 of the arm's reach with the place in front; only "reach nearer" when the place is above or below any walk |
| `joint-limit` | each sample's `clamp` (how far the one clamp moved the hand) and `bound` | over 1 px (`JOINT_LIMIT_MOST`) warns; a limit that bound while the hand held is a note | "to: [x, y] (where the hand can get), or hand: 'far'" |

`jerk` and `arc` run unchanged on the hand; for a body their fixes name the body's own model and a place in reach.

## How this reads the design

Where the design left a choice open, the code takes the safer reading; each is pinned by a test.

- **Bodies ride beside the state, as the tools do,** not in it: `planIntents(intents, {bodies})`, `humanFlow({bodies})`,
  `runHumanFlow(intents, {bodies})`. Each rig a move uses lands in its plan, so a record still holds the rig every body
  move was solved on, and a list with no body writes exactly what 0.39.0 wrote (a byte pin, test/human-bytes.test.js).
- **`from` is the floor point under the root:** the body stands with its ankles the rig's foot height above it, as a
  footstep's place is the ankle's point on the floor (§1). Required on a body's first move, refused on any later one.
- **`BODY_DOS` holds only what is built** (reach, point); walk, look, wave, sit, stand, jump and fall are refused with
  words saying they come in later rounds. Their usual model is per `do` word (`USUAL_BODY_MODELS`), since one family
  serves both; `CHOOSE_RULES` is unchanged.
- **A check's `point` names a role the plan resolves** (`point: 'hand'`, `plan.points.hand: 'forearm-n'`), not a part
  name: a model's checks are fixed, and which arm moves is the intent's `hand`.
- **The lean starts where the hand starts when that is further out** (`plan.leanFrom`): a hanging arm is almost
  straight, so a lean from 0.95 would already bend the spine at t = 0 and the body would jump from its start pose.
- **`point` takes `toward` and `hand` only** (the design's table); its seconds are Fitts's over the hand's travel.
- **The reach-range walk puts the place in front:** a limb move never turns the body, so a place behind it is walked
  past (said so in the fix). The walk itself is round 2; the fix also names a place in reach now.
- **No `drive-<i>` yet:** `DRIVE_RULES` is round 3B; every round-1 move is voluntary. **No `balance` yet:** round 2B.
- **The feet stay down** in a limb move (`down` is 1 a foot): the legs are never solved.
- **A free elbow folded flat is read on its bend's side** (p − s·π, not two-bone's rounding of the tie between p ± π),
  so a hand passing its shoulder keeps one reading through the fold instead of jumping a turn and back.
- **Free-joint turns are looked for on a grid** of 240 a second (at most 4096 steps) before bisection: a free joint
  that swings past half a turn within one grid step — a hand path through the shoulder itself — is a real swing, not a
  wrap, and is left as drawn.

Sources: the design page's references (Flash & Hogan 1985, Fitts 1954, Aristidou & Lasenby 2011, Aristidou,
Chrysanthou & Lasenby 2016, Kahan 2014, Thomas & Johnston 1981), as `src/human/REFERENCES.md` and `src/body/REFERENCES.md` list them.
