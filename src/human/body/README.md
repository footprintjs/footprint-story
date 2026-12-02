# human/body — a body's moves: the human laws on the hand, IK on the joints, footsteps for a walk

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
// "walk closer first: {do: 'walk', body: 'ana', to: [597, 600]} before it; or stand there on \"ana\"'s first move: from: [597, 600]; or reach nearer: to: [505, 317]"
```

A walk (round 2, 0.41.0) is one line too, and the next move starts where it ends:

```js
const w = planIntents([
  { do: 'walk', body: 'ana', from: [400, 600], to: [900, 600] },          // pace: 'stroll' | 'walk' | 'brisk', or speed (px/s)
  { do: 'reach', body: 'ana', to: [970, 380] },                           // from where the walk ended
], { bodies });
w.moves[0].reason;    // "do: 'walk' → footsteps, the usual for do: 'walk' — 5 footsteps over 500 px: a step of 125 px at 123 steps a
                      //  minute (Froude 0.2: pace 'walk'), the stride from the leg's 185.5 px"
w['duration-0'];      // { seconds: 2.54, body: 'ana', legLength: 185.5, froude: 0.2, pace: 'walk', speed: 269.7, stride: 263.3, step: 125, steps: 4, cadence: 2.05, perMinute: 122.9 }
w['contacts-0'];      // { footsteps: 5, first: [525, 600], last: [900, 600], lead: 'foot-n', stance: 0.586, double: 0.098, stepSeconds: 0.488, seconds: 2.54 }
w.findings;           // []
```

| file | holds |
|---|---|
| `bodies.js` | `BODY_DOS` (reach, point → `limb`), `USUAL_BODY_MODELS`, the `bodies` setting (`readBodies`: at most 8 rigs), `bodyOf`, where a body stands (`standingPose`, `floorOf`), `rigDigest` and `planWithRig` (a plan names its rig) |
| `limb.js` | the models `ik-reach` and `ik-point` and `buildLimb`: the hand's path (the driver), the arm, the spine, the head's look |
| `solve.js` | `solveAt` (look, lean, the arm solved free and held in its windows at one t), `sampleLimb`, `aroundRig`, the arm's whole turns |
| `measures.js` | what the critics and the fixes both read: the feet's support span, how far outside it, the worst of a sample number |
| `fixes.js` | `fixesFor`, `fixText`: each fix planned and tried before it is offered |
| `wrapBody.js` | `wrapBody(move, wraps, {bodies})`, `bodyAround(plan, driver, {bodies})`: a body's move wrapped through its driver |
| `walk.js` | the `walk` family's model `footsteps` and `buildWalk`: the hip's arc, the feet, the legs by IK, the arms and the lean at any t (`walkPoseAt`, `sampleWalk`); `walkBalance` (0.41.0) |
| `walkFixes.js` | a walk's fixes, each tried: a slower pace that holds the feet and the balance (0.41.0) |
| `strategy.js` | `STRATEGY_RULES` and `chooseStrategy`: as written, or a corrective step first for a reach that leaves the support (§11.3, 0.41.0) |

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

## A walk (round 2, 0.41.0)

`{do: 'walk', body, to}` or `path: [[x, y], …]` (the places walked through), and `pace` or `speed`. The footsteps come
from `footprint-story/body` · `planSteps` (the gait from the leg, the contact phases: src/body/README.md). At each t,
every solve from the walk's start pose and the plan alone:

1. **The hip rides an arc over the stance foot** (an inverted pendulum, Cavagna, Heglund & Taylor 1977): in single
   support it rises toward the arc about the stance ankle whose radius is the leg's reach with the knee bent `KNEE_SOFT`
   (0.1 rad), by sin²; in double support it is held at the height from which both planted ankles lie on or inside that
   arc. So every planted knee bends at least `KNEE_SOFT` while the body walks and every planted ankle is in reach: put
   on its footstep by two-bone IK, it holds — under 1e-9 px (a test samples every contact at 1000 a second). The hip
   starts and stops at rest (a Hermite curve into and out of the steady line, a step every T, over the middle of each
   double support) and leaves and regains the start's height over the first and last step.
2. **A planted foot** lies flat, its ankle held exactly — until the ankle would bend past its window. Then a pitch
   planned when the plan is made turns the foot about the point that holds: walking on, the heel lifts and the foot
   turns about its **toe** to toe-off (about 0.9 rad at a walk: a foot leaves the floor steep); stepping back, the foot
   lands toe first and its toe lifts about the ankle. Each planned pitch is a smooth curve — the earliest heel-off and
   the least pitch that keep the ankle in its window at every check — since the least pitch at each instant jumps (a
   knee near straight turns the shin faster than the foot pitches). The toe holds under 1e-9 px; no part ever goes below
   the floor (a property over heights 150 to 800 px and every pace).
3. **A swinging foot** goes from where it left the floor to where it sets down by minimum jerk, lifted 16u²(1 − u)² by
   `FOOT_LIFT` (0.08 of the hip height), its path held within the leg's reach: no further from the hip than at its two
   ends, and through mid-swing no further than the leg with its knee bent `SWING_KNEE` (1 rad, about mid-swing's
   measured flexion). So the swing knee is never straighter than at its ends, folds through mid-swing, and the ankle
   follows its path exactly (never below standing height); the toe pitches down and back (`TOE_PITCH`, 0.25 rad) as far
   as the ankle's window holds it, never below the floor. The legs by two-bone IK from the hip.
4. **The arms swing opposite to the legs**, each with its own side's leg (`ARM_SWING`, 0.3 rad either way, read against
   the gait's step so a short step swings them a little); the torso leans into the walk (`WALK_LEAN`, 0.05 rad) as the hip
   moves at the walk's speed.

The walk ends standing in its start pose moved along the floor, so a body's next move starts from it. A sample is a body
sample (`down` 1 or 0 a foot); the plan keeps the whole list of contacts (`plan.contacts`), and the record keeps
`contacts-<i>` (how many, the first and the last, the lead foot, the stance and double support seconds) beside the gait
numbers on `duration-<i>` (§8). A walk takes no wrap (a wrapper would slide its planted feet: refused).

## The corrective step (§11.3, 0.41.0)

A reach that leaves the support — its centre of mass past the toes or the heels at any sample, read as the fixes read
it — is not silently changed and is not left to fall: the decider reads `STRATEGY_RULES` (footprintjs decide() rules,
first match, the label is the reason) and, when a step keeps it over the feet, plans a **corrective step**: the least
step tried (every eighth of the body's step at its pace, out to two steps, never out of the frame when one is given) after which the reach
as written works — the hand on its path, no joint held past what shows, the centre over the feet, the step itself
balanced, half each limit to spare — then the reach from where the step ended. Past the toes it steps forward; past the
heels it steps back (`back: true`: the body still faces its way, at `BACK_PACE`, a stroll). It is named on the move
(`move.strategy`), written under `strategy-<i>` (`{strategy, rule, over, side, stepTo}`) and in the reason ("a corrective
step first — …"), and its plan is the two made one (`kind: 'corrective-step'`: `step`, `reach`, `reachFrom`). Where no
step works, the reach is planned as written and the balance critic says so with a fix that was tried. The hand's critics
(`jerk`, `arc`) read the reach from where the step ends; `balance` reads the step as a walk and the reach over the feet
where it ended.

**Which 0.40.0 plans change:** a class — every reach that leaves the support where a step keeps it over the feet (a
reviewer's sweep found 18 of 630 random 0.40.0 body plans). Among 1C's own cases it is one: `to: [260, 320]` from
`[400, 600]`, past the heels — now a step back to `[213, 600]` (two steps: the place is out of reach too, and the
shortest step that works must also bring it in reach), then the reach, with no finding. Every other 0.40.0 body plan is unchanged (pinned from 0.40.0's own code, test/human-body-0.40.0.test.js;
the move gains its `strategy` beside the plan).

## The critics a body's move adds

Every fix below was planned and tried before it is offered (`fixes.js`): the entry with the fix applied keeps the hand
within 0.5 px of its path, the clamp under 0.5 px and the centre 0.5 px inside the feet — half each limit to spare. When
nothing works, the fix says "no reach from here works:" and why. A property test applies every fix offered and finds the
finding gone.

| critic | reads | finds fault | fixes tried |
|---|---|---|---|
| `reach-range` | each sample's `miss`: the hand against its driver's point (the end: `to`) | over 1 px (`REACH_RANGE_MOST`), at the end or mid-move (a wrapper carrying the hand past its reach) | "walk closer first: {do: 'walk', body: 'ana', to: [x, y]} before it" (0.41.0: planned from the move's start, the move then planned from the walk's end; forward only), "stand there on "ana"'s first move: from: [x, y]" (a first move only), "reach nearer: to: [x, y]", "hand: 'far'", "leave out the overshoot" |
| `joint-limit` | each sample's `clamp` (how far holding the arm in its windows moved the hand) and `bound` | over 1 px (`JOINT_LIMIT_MOST`) warns, naming the joint; a limit that bound while the hand held is a note stating the hand's true worst miss | as above |
| `balance` | a reach, a point: the centre of mass against the feet, each from its heel (a quarter of the foot behind the ankle, ours) to its toe, 5% of a foot inside. A walk (0.41.0): at each heel strike the extrapolated centre (XCoM = x + v / √(g / L), Hof, Gazendam & Sinke 2005) behind the new foot's toe (in front of its heel stepping back), 5% of a foot inside, and over the feet standing at either end | outside it at all (limit 0, ours), past the toes or the heels | a reach: "move the feet first: {do: 'walk', …} before it", "stand there …: from", "reach nearer: to: [x, y]"; a walk: "slow it: pace: 'stroll'" |
| `foot-slide` | a walk (0.41.0): over every run of samples where a foot is `down`, the lesser of how far its ankle and its toe move (flat it holds at the ankle, heel up at the toe) | over 1 px (`FOOT_SLIDE_MOST`); a planned walk never fires it, so it guards a tool's own drawing | "draw it with the footsteps model (model: 'footsteps')" — not "tried": a walk planned afresh always holds, so a trial would prove nothing |
| `contact` | a walk (0.41.0): every part end against the walk's floor (`plan.world`) | deeper than 0.5 px | as foot-slide |
| `cadence` | a walk (0.41.0): steps a minute against the 90 to 140 adults measure (`CADENCE_RANGE`) | outside it: a **note** — a rig's height is its WORLD size (200 px a metre), so an adult drawn small walks at a child's cadence | a pace that brings it back, checked by the gait; or the rig at its world height |

`jerk` and `arc` run unchanged on the hand; for a body their fixes name the body's own model, or its wrappers.

## How this reads the design

Where the design left a choice open, the code takes the safer reading; each is pinned by a test.

- **Bodies ride beside the state, as the tools do,** not in it: `planIntents(intents, {bodies})`, `humanFlow({bodies})`,
  `runHumanFlow(intents, {bodies})`. Each rig a move uses lands in its plan, so a record still holds the rig every body
  move was solved on, and a list with no body writes exactly what 0.39.0 wrote (a byte pin, test/human-bytes.test.js).
- **`from` is the floor point under the root:** the body stands with its ankles the rig's foot height above it, as a
  footstep's place is the ankle's point on the floor (§1). Required on a body's first move, refused on any later one.
- **`BODY_DOS` holds only what is built** (reach, point; walk since 0.41.0); look, wave, sit, stand, jump and fall are
  refused with words saying they come in later rounds. Their usual model is per `do` word (`USUAL_BODY_MODELS`), since one family
  serves both; `CHOOSE_RULES` is unchanged.
- **A check's `point` names a role the plan resolves** (`point: 'hand'`, `plan.points.hand: 'forearm-n'`), not a part
  name: a model's checks are fixed, and which arm moves is the intent's `hand`.
- **The lean starts where the hand starts when that is further out** (`plan.leanFrom`): a hanging arm is almost
  straight, so a lean from 0.95 would already bend the spine at t = 0 and the body would jump from its start pose.
- **The hand's bow is mirrored with the body:** `bend` is written for a body facing +x (as every angle of a rig is), so
  a body facing −1 bows the other way on screen and its whole move is the exact mirror of the facing +x one (pinned to
  1e-9); `basis.bend` keeps the value as written.
- **`point` takes `toward` and `hand` only** (the design's table); its seconds are Fitts's over the hand's travel.
- **"Walk closer first" names a walk** (0.41.0), tried: `{do: 'walk', body, to}` before the move, from any move, forward
  only (a walk intent cannot step back or turn); on a first move a place to stand (`from`) is offered too. The place
  puts the target in front: a limb move never turns the body.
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

### Round 2 (0.41.0)

- **The corrective step is chosen when the move is planned** (`planMove`, so planMove and planIntents never choose
  apart), by the decider's own table (`STRATEGY_RULES`), and written by the choose step's plan (`strategy-<i>`) — the
  only place each body's start pose is known. Its facts are read at 240 samples a second, as the fixes read.
- **A step back for the heels side**: the design's §11.3 names a corrective step, not its way; a reach past the heels
  (1C's own off-balance case) is caught by stepping back, the body still facing its way — never by a turn, which flips
  the rig's facing (a later round). A walk intent itself still goes only forward.
- **A corrective step must keep its own balance** (its XCoM at each strike, half the limit to spare), and steps back go
  at a stroll (`BACK_PACE`): at a walk's pace the closing step back carried the centre past the heel.
- **`walk` checks `foot-slide`, `balance`, `joint-limit`, `contact` and `cadence`;** its plan names its floor
  (`world: {floor}`), so `contact` reads it.
- **A rig's height is world size:** 200 px a metre (`humanRig({height: 350})` is 1.75 m). The gait comes from the leg,
  so cadence goes as L^−½: a 150 px body walks 188 steps a minute — right for a 0.75 m toddler, wrong for an adult drawn
  small — and the `cadence` note says so. A seven-year-old (1.22 m, 244 px) walks 147 a minute, within 10% of the 144
  measured (Sutherland et al. 1980; a test pins it).
- **The design's `LIFT` and `LEAN` are `FOOT_LIFT` and `WALK_LEAN` on the door**: `LIFT` was already a sketch's.
- **`contacts-<i>` is the summary; the whole list is the plan's `contacts`** (in `plans`, at most 512 footsteps), so the
  per-intent value stays under the thousand characters a record shows whole.
- **The XCoM's velocity is a central difference over 1e-5 s**: a millisecond each side overstated a child's centre
  speed at a heel strike by a tenth.

Sources: the design page's references (Flash & Hogan 1985, Fitts 1954, Aristidou & Lasenby 2011, Aristidou,
Chrysanthou & Lasenby 2016, Kahan 2014, Thomas & Johnston 1981; round 2: Alexander 1976 and 1984, Perry & Burnfield
2010, Cavagna, Heglund & Taylor 1977, Hof, Gazendam & Sinke 2005), as `src/human/REFERENCES.md` and `src/body/REFERENCES.md` list them.
