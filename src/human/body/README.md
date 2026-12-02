# human/body — a body's moves: the human laws on the hand, IK on the joints

**Why:** a person reaching for a cup is many points held together. Keying each joint by hand comes out stiff, sliding or
off balance, differently each try. So the author writes one line — `{do: 'reach', body: 'ana', to}` — and this folder
decides the rest: the hand moves by the human laws (minimum jerk, its seconds from Fitts's law — the `min-jerk` model's
own plan, reused), and the joints follow by IK (`footprint-story/body`: the spine leans at its base, two-bone IK turns
the arm, each joint is held in its window). The critics then say in words what still looks wrong, with a fix in the
entry's own keys that was tried and works. Round 1C of `docs/design/2026-11-bodies.md`; the body maths stays in `src/body/`, which never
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
sampleMove(r.moves[0], 0.2, { bodies });   // { x, y (the centre of mass), points (17 part ends), angles (world), down: [1, 1], clamp, bound, clampPart, miss }
r.findings;           // []
planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to: [700, 330] }], { bodies }).findings[0].fix;
// "walk closer first — walking comes in round 2; until then stand there on \"ana\"'s first move: from: [597, 600]; or reach nearer: to: [505, 317]"
```

| file | holds |
|---|---|
| `bodies.js` | `BODY_DOS` (reach, point → `limb`), `USUAL_BODY_MODELS`, the `bodies` setting (`readBodies`: at most 8 rigs), `bodyOf`, where a body stands (`standingPose`, `floorOf`), `rigDigest` and `planWithRig` (a plan names its rig) |
| `limb.js` | the models `ik-reach` and `ik-point` and `buildLimb`: the hand's path (the driver), the arm, the spine, the head's look |
| `solve.js` | `solveAt` (look, lean, the arm solved free and held in its windows at one t), `sampleLimb`, `aroundRig`, the arm's whole turns |
| `measures.js` | what the critics and the fixes both read: the feet's support span, how far outside it, the worst of a sample number |
| `fixes.js` | `fixesFor`, `fixText`: each fix planned and tried before it is offered |
| `wrapBody.js` | `wrapBody(move, wraps, {bodies})`, `bodyAround(plan, driver, {bodies})`: a body's move wrapped through its driver |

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
- **The lean.** Once the hand's target is past `LEAN_FROM` (0.95) of the arm's reach from the shoulder, the spine turns
  at its base toward it — the least turn that brings the shoulder within that of the target (the gap falls steadily as
  it turns, so the least turn is one root, found by bisection), held in the base's window, and faded to nothing as the
  target comes to lie straight behind the base, where leaning either way is the same. Past what the window allows the
  hand stays short and `reach-range` says so.
- **Continuity.** The pose is a continuous function of time: the lean is; the arm's two angles are solved without
  limits and read so they run on unbroken (a limited joint nearest its window's middle, a free one nearest its start
  pose's; whole turns of the reading found when the plan is made, every fast interval halved to the last float so a
  hand swinging past its shoulder is never taken for a wrap); holding a continuous angle in its window is continuous. A
  property test samples every move 1 ms apart, bounds each step (25 px, 1 rad) and halves every visible step until it
  vanishes — straight down and up, behind, at the edges of reach, both facings, both hands, wrapped or not.
- **The point.** The hand goes to `POINT_REACH` (0.9) of the arm's reach on the line from the shoulder toward
  `toward`; the head turns to look by the hand's progress, held in its window (`basis.lookHeld` says when it was).
- **The record.** `model-<i>` names the body; `duration-<i>` holds the hand's Fitts numbers and the solve at the end:
  `body`, `hand`, `chain`, `miss` (px), `lean`, `leanTurn` (rad), `clamped` (the part a limit held at the end) and
  `clampMoved` (px); `findings-<i>` each critic, level and fix. Each stays well under the 1000 characters a record shows
  whole. **A plan names its rig** (`body`, `rigDigest`) and does not copy it: the 17 parts are in `bodies` once, so 64
  body moves stay under 1 MB of result (a test pins it); `sampleMove`, `sampleTrack`, `checkMove`, `wrapBody` and
  `bodyAround` take the same `{bodies}` again and refuse a rig of that name that is not the one planned on.

## The critics a body's move adds

Every fix below was planned and tried before it is offered (`fixes.js`): the entry with the fix applied keeps the hand
within 0.5 px of its path, the clamp under 0.5 px and the centre 0.5 px inside the feet — half each limit to spare. When
nothing works, the fix says "no reach from here works:" and why. A property test applies every fix offered and finds the
finding gone.

| critic | reads | finds fault | fixes tried |
|---|---|---|---|
| `reach-range` | each sample's `miss`: the hand against its driver's point (the end: `to`) | over 1 px (`REACH_RANGE_MOST`), at the end or mid-move (a wrapper carrying the hand past its reach) | "walk closer first — walking comes in round 2; until then stand there on "ana"'s first move: from: [x, y]" (a first move only), "reach nearer: to: [x, y]", "hand: 'far'", "leave out the overshoot" |
| `joint-limit` | each sample's `clamp` (how far holding the arm in its windows moved the hand) and `bound` | over 1 px (`JOINT_LIMIT_MOST`) warns, naming the joint; a limit that bound while the hand held is a note stating the hand's true worst miss | as above |
| `balance` | the centre of mass against the feet: each from its heel (a quarter of the foot behind the ankle, ours) to its toe, 5% of a foot inside | outside it at all (limit 0, ours), past the toes or the heels | "move the feet first — …from: [x, y]" (a first move), "reach nearer: to: [x, y]" |

`jerk` and `arc` run unchanged on the hand; for a body their fixes name the body's own model, or its wrappers.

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
- **The hand's bow is mirrored with the body:** `bend` is written for a body facing +x (as every angle of a rig is), so
  a body facing −1 bows the other way on screen and its whole move is the exact mirror of the facing +x one (pinned to
  1e-9); `basis.bend` keeps the value as written.
- **`point` takes `toward` and `hand` only** (the design's table); its seconds are Fitts's over the hand's travel.
- **"Walk closer first" names a place to stand,** tried, as `from` on the body's first move — walking itself is round
  2, and a later move says so instead. The place puts the target in front: a limb move never turns the body.
- **The lean turns the spine's base, not FABRIK:** with joint windows FABRIK's answer for a place out of reach is not a
  continuous function of the place (a straight-down reach flipped the spine a radian between two adjacent floats), so
  the lean is the least turn at the base, faded where the target lies straight behind it. FABRIK stays on the body door.
- **`balance` comes in round 1** (§11.3): the support runs from each heel — a quarter of the foot behind the ankle,
  ours, since a rig's foot starts at the ankle and a standing body's centre is over it — to the toe.
- **`reach-range` reads the hand at every sample** against its driver, not only at the end, and `ik-point` is checked
  by it and by `balance` too (the design's table names fewer critics; a check added is never a check loosened).
- **No `drive-<i>` yet:** `DRIVE_RULES` is round 3B; every round-1 move is voluntary.
- **The feet stay down** in a limb move (`down` is 1 a foot): the legs are never solved.
- **A free elbow folded flat is read on its bend's side** (p − s·π, not two-bone's rounding of the tie between p ± π),
  so a hand passing its shoulder keeps one reading through the fold instead of jumping a turn and back.
- **Whole turns are looked for on a grid** of 480 a second (at most 8192 steps), every fast interval halved to the last
  float; across the one place exactly opposite a joint's window nothing can be continuous in the target (a circle cannot
  be laid on an interval), and in time that place is crossed without a jump.

Sources: the design page's references (Flash & Hogan 1985, Fitts 1954, Aristidou & Lasenby 2011, Aristidou,
Chrysanthou & Lasenby 2016, Kahan 2014, Thomas & Johnston 1981), as `src/human/REFERENCES.md` and `src/body/REFERENCES.md` list them.
