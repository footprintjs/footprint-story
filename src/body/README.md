# body/ — a body as data: parts, poses, limits and two-bone IK

**Why:** `footprint-story/human` moves a point well, but a person is many points held together, and keying every joint
by hand comes out stiff, sliding or off balance, differently each try. So a body is data here — a rig (a tree of parts)
and a pose (the root's place and turn, and each part's angle) — and the maths that turns a target into joint angles is
here once, pure and closed form, for both tools and for the body moves the human door will plan from intents (round 1C
of `docs/design/2026-11-bodies.md`). Nothing here draws and nothing here reads an intent. The folder has its own door,
`footprint-story/body`; it may reach only the shared leaves (`src/geom/`, `src/timing/`, `src/seed/`) and never
`src/human/` — the human door's body moves (`src/human/body/`, 0.40.0) import this folder, never the reverse
(test/doors.test.js).

| file | holds |
|---|---|
| `rig.js` | `readRig` (the rig checked and frozen, every refusal in words), `humanRig` (the usual person from a height) |
| `pose.js` | `restPose`, `placeParts` (forward kinematics), `centreOf` (the centre of mass) |
| `limits.js` | `windowAngle` (the window rule), `clampPose` (the one clamp), `mirrorPose` (the facing mirror) |
| `twoBone.js` | `twoBone`: an arm or a leg reaching a target, Kahan's triangle angles, the bend rule |
| `fabrik.js` | `fabrik`: a chain of 2 to 16 parts (a spine, a neck, a tail) reaching a point, by passes and an exact finish |
| `steps.js` | `planSteps`: footsteps from a path, the gait numbers from the leg (`gaitOf`), the contact phases (0.41.0) |
| `read.js` | reading what a caller hands in: stored fields only (a getter is never run), the name rule, bounded lists |
| `REFERENCES.md` | the sources, and what was taken from each |

## A person, standing, reaching

```js
import { humanRig, restPose, placeParts, centreOf, twoBone } from 'footprint-story/body';

const ana = humanRig({ name: 'ana', height: 350 });        // 17 parts; chains arm-n, arm-f, leg-n, leg-f (two-bone), spine (fabrik)
const pose = restPose(ana, { root: [400, 500] });          // the pelvis at [400, 500], arms down, legs straight, feet flat
placeParts(ana, pose)[13];                                 // { name: 'foot-n', start: [400, 671.85], end: [453.2, 671.85], angle: 0 }
centreOf(ana, placeParts(ana, pose));                      // [401.0, 490.5]: 0.557 of the height above the floor

const reach = twoBone(ana, pose, 'arm-n', [470, 420]);
reach.miss;                                                // 0: the wrist is on the target
reach.clamped;                                             // []: no joint had to be held at its limit
twoBone(ana, pose, 'arm-n', [600, 300]);                   // { miss: 107.05…, stretched: true, … }: past reach, said so
```

## Angles, limits and the mirror

Radians on the frame, y down, so a positive turn is clockwise on screen; 0 points along +x. A part's angle in a pose is
relative to its parent; `turn` is the root's world angle (so the root's own entry is 0). World angles are sums and are
never wrapped: a part that turns past ±π goes on turning, and a tool easing between samples never spins the long way.

A `limit: [min, max]` (within ±2π, narrower than a turn) is a window: an angle is read as itself plus the whole turns
that bring it nearest the window's middle, then clamped into it. WHY a window and not (−π, π]: a shoulder swings more
than half a turn. `clampPose` is the one clamp every solver ends in; it says which parts it clamped, by how much, and how
far each chain's point moved for it.

```js
import { windowAngle, clampPose, mirrorPose } from 'footprint-story/body';

windowAngle(-3, [0.5, 4.4]);        // 3.283…: the same direction, read in the shoulder's window
windowAngle(3.1, [0.5, 4.4]);       // 3.1, bit for bit: inside already
clampPose(ana, elbowBentBackwards); // { pose, clamped: [{ part: 'forearm-n', by: -0.5 }], moved: [{ chain: 'arm-n', by: 25.3 }] }
mirrorPose(ana, pose);              // the turn θ → π − θ, every angle → −angle: the same body facing the other way
```

A rig is written facing +x. `facing: -1` mirrors it about the vertical through the root: every world angle θ becomes
π − θ, so every relative angle and both ends of every limit change sign (and swap). `humanRig({..., facing: -1})` and
`restPose` give the mirrored body; a pose is always in the frame the body faces, and the mirror twice gives it back.

## Two-bone IK

`twoBone(rig, pose, chain, target)` solves the chain's two angles in closed form; every other angle stays as handed in.
The law of cosines on the triangle of the two parts (l1, l2) and the reach d, with d held in [|l1 − l2|, l1 + l2]; each
angle by Kahan's needle-triangle form, 2·atan(√(…)) on sorted sides, never acos — acos loses its digits near 0 and π,
which is full reach, where a leg most often is. The elbow's bend (π minus its inner angle) is taken as one angle, so a
limb almost straight keeps every digit of how far it bends (pinned against an exact-rational oracle).

- **The bend rule.** In the plane there are two answers, mirror images; the chain's `bend` picks one (knees `front`,
  elbows `back`, read as the rig is written). The answer never flips between frames.
- **What it guarantees:** a target in reach is met within `REACH_TOLERANCE` × (l1 + l2) = 1e-9 of the reach; lengths
  exact (a placed part is its length); no iteration.
- **What it reports:** `miss` (px, after the clamp), `stretched` (past reach: the chain points straight at the target),
  `folded` (inside |l1 − l2|: it folds as far as it goes), `clamped` and `moved` (from `clampPose`).
- **Pure.** The answer depends only on the pose handed in — a move's start pose, which its plan holds — never on the
  last answer, so a move sampled at any rate gives the same pose at the same time.
- **Degenerate targets are rules, never a division by zero:** a target within 0.5e-9 × (l1 + l2) of the chain's root
  has no direction, so the first part keeps its angle from the pose handed in; one at or past full reach is straight,
  and just inside it the triangle's own angles go to 0, so the bend never snaps (0.40.0: a band "within 0.5e-9 of full
  reach is straight" made the elbow jump by about √(0.5e-9) rad between two adjacent targets). (Half the guarantee, so a
  target on the edge of the root's rule is still met within it.) A joint with no limit
  takes the reading of its new angle nearest its angle in the pose handed in.

## The rig, as data

```js
{ name: 'arm', plane: 'side', facing: 1, footHeight: 0,
  parts: [                                              // parents before children: a cycle cannot be written
    { name: 'base',  parent: null,   length: 0,  mass: 1 },
    { name: 'upper', parent: 'base', length: 60, mass: 1, rest: 0.4, limit: [-1, 2.5], width: 12, layer: 'near' },
    { name: 'lower', parent: 'upper', length: 50, mass: 1 },          // no limit: a free joint
  ],
  chains: [{ name: 'reach', parts: ['upper', 'lower'], solver: 'two-bone', bend: 'back' }],
  feet: [], loose: [] }
```

Each part owns the joint at its start, so there is no joint list. `length` and `width` in px (the root may be 0, every
other part above 0, at most 10,000). `mass` is a share; the rig scales them to sum to 1. `rest` lies inside `limit`
(0 when left out); the root has neither. A two-bone chain is exactly two parts, a FABRIK chain 2 to 16, each the child of the one before, and neither starts at the root (the root's turn moves the whole body).
Every refusal is an `Error` starting `body:` that names the rig, the part and the fix; at most 64 parts; a getter is
never run; names follow the human door's rule (lower case, `upper-arm-n`). Every answer is frozen plain data.

`humanRig({name, height, build?, facing?})`: lengths as shares of height (Drillis & Contini, as Winter tabulates them:
upper arm 0.186, forearm 0.146, hand 0.108, thigh 0.245, shin 0.246, foot 0.152, the ankle 0.039 up, the hip 0.530, the
shoulder 0.818, the chin 0.870) and mass shares (Dempster, via Winter). The joint windows and the widths are ours,
written beside each part; `build` (0.5 to 2) scales the widths only.

## FABRIK — a chain of 2 to 16 parts reaching for a point (`fabrik.js`)

**Why:** a spine leaning toward a cup, a neck, a tail: a chain of more than two parts has many answers, and no closed
form. FABRIK (Aristidou & Lasenby 2011) works on the joints' positions, not their angles: it keeps every part's length
exactly on every pass, settles in few passes and bends a chain along its length, where cyclic coordinate descent curls
the last joints first. Pure: the same chain and target give the same answer, bit for bit.

```js
import { fabrik } from 'footprint-story/body';

fabrik({ points: [[0, 0], [3, 0], [7, 0]], target: [0, 5] });
// → { points: [[0, 0], [2.39, 1.82], [-0.01, 5.02]], angles: [0.65, 1.56], reached: true, miss: 0.025, passes: 1, by: 'passes', bound: [] }

fabrik({ points: [[0, 0], [3, 0], [7, 0]], target: [0, 5], limits: [[-0.5, 0.5], null] });
// → the first part held at 0.5 rad: reached false, miss 0.43 (the closest the window allows), bound [0]
```

In: `points`, the start pose's joints from the root to the end (3 to 17); `target`; optional `lengths` (else the start's
own distances), `limits` (one `[min, max]` or `null` a part, on its angle relative to its parent), `parentAngle` (the
world angle of the part the chain hangs from, 0) and `passes` (at most 64). Out, frozen: the solved `points`, each part's
relative `angles`, `reached`, `miss` (px), `passes`, `by` (what made the answer) and `bound` (the parts whose window held
them).

**The law:** with no limits a reachable target is always reached, under 0.1 px, within the cap; a target past an edge of
reach gets that edge's pose. With limits the answer is reached, or `reached: false` with `miss` the true distance from the
end to the target. Property tests assert it for every random chain (test/body-fabrik.property.test.js).

| | |
|---|---|
| a pass | forward (the end on the target, each joint back to its length, end to root), then backward (the root back on its place, root to end); with limits each sweep turns a child back into its window about its joint (Aristidou, Chrysanthou & Lasenby 2016) |
| guarantees, after every pass | the root where it was given; every length to 1e-9 of itself; every limited angle in its window |
| stops | at 64 passes (ours: 16 left too many short, see below), or once the end is under 0.1 px from the target; one fixed order, so the same answer every time |
| the finish (`by: 'finish'`) | no limits and still over 0.1 px after the passes: from the root, each part keeps its way if the parts after it can still reach the target from its end, else turns the least way until they just can; the last two are a two-bone solve on the side they bend to. It always lands (a reachable target stays reachable for the rest of the chain at every joint), and keeps the passes' shape where it can |
| past an edge, no limits | at or past full reach: straight toward the target (`by: 'straight'`); nearer than the fold, when one part is longer than the rest together: that part toward the target, the rest back along it (`by: 'fold'`); no pass |
| windows | §1's rule, the one copy (`limits.js · inWindow`): a relative angle is read as the value plus the multiple of 2π nearest the window's middle (one already inside, bit for bit), then held at the nearer end |
| no direction | a direction shorter than 1e-9 of the chain's length is rounding: that part keeps its way in the start pose (a start part with none takes its parent's) |
| in a line | every joint and the target on one line: FABRIK alone never leaves it, so the start is first bent `IN_LINE_BEND` (0.1 rad, ours) a joint, clockwise on screen |
| angles out | a limited part's in its window; an unlimited part's the turn nearest its start pose's, so it never jumps a whole turn between two solves of one move |
| refused | anything §10 bounds, in words naming the field (the body door's one reader, `read.js`): 2 to 16 parts, points and target within ±1e6 px, lengths 0 < l ≤ 10,000, NaN and Infinity, a window that cannot hold, `parentAngle: null` (left out is 0; null is not left out), a hole in a list, a getter (never run), an unknown key, symbols too |
| points out | the root where it was given and every part its length, so a solved point lies within the chain's length (at most 160,000 px) of the root: past ±1e6 px only when the root is near that edge; nothing is refused on the way out |

**Why the finish (measured, a note and not the law):** FABRIK settles slowly at the edges of its reach, where the chain
is almost straight or almost folded: five parts [200, 15, 166, 3, 1] need 605 passes to come under 0.1 px of a target
0.11 px inside full reach, and 12,220 just outside the fold. Measured on 50,000 random reachable chains (2 to 16 parts of
5 to 100 px, every angle uniform round the turn, the start and the target the ends of two such poses: the generator of
the seeded sweep in test/body-fabrik.test.js, run for 50,000 chains with `passes: 16` and with the default), the passes
alone reach under 0.1 px on 96.3% within 16 passes and on 99.1% within 64. The finish closes the other 0.9%; there it
turns a joint by 0.085 rad at the median, 0.53 at the 95th percentile and at most 1.72 (the passes had left a nearly
straight or folded chain, which only a large turn of its last joints bends to the target). A textbook FABRIK gives the
same passes' points to 1e-11 px. With limits there is no finish: the windows may hold the end short of a reachable
target, and the miss says by how much.

**Sources:** A. Aristidou, J. Lasenby, "FABRIK: A fast, iterative solver for the Inverse Kinematics problem",
*Graphical Models* 73 (5), 2011 (the passes); A. Aristidou, Y. Chrysanthou, J. Lasenby, "Extending FABRIK with model
constraints", *Computer Animation and Virtual Worlds* 27 (1), 2016 (a child turned back into its window about its joint,
in both sweeps). The finish's turns: the law of cosines by its half-angle form, never acos (the warning in
src/geom/README.md). The window rule is 1A's (`limits.js · inWindow`), one copy for both solvers.

## Footsteps from a path (`steps.js`, 0.41.0)

**A rig's height is its world size** — the package's 200 px a metre (`humanRig({height: 350})` is 1.75 m) — because the
gait comes from the leg: a body drawn small walks with a small body's quick steps (cadence goes as L^−½).

**Why:** a walk that slides, or steps to a rhythm no leg could keep, reads as wrong at once. So the step comes from the
leg, by the laws gait studies measure, and the footsteps from the path — the walk model of the human door
(`src/human/body/walk.js`) puts the feet there and holds them. Pure, testable alone: no intent, no pose, no drawing.

```js
import { humanRig, gaitOf, planSteps } from 'footprint-story/body';

const ana = humanRig({ name: 'ana', height: 350 });            // L, the hip height: 185.5 px
gaitOf(ana);           // { pace: 'walk', froude: 0.2, speed: 269.7, stride: 263.3, step: 131.6, cadence: 2.05, perMinute: 122.9, … }
const p = planSteps(ana, [[400, 600], [900, 600]]);            // the floor point it stands on, then where it goes
p.steps;               // 4: ⌈500 / 131.6⌉ steps of 125 px, so the last lands on [900, 600]
p.footsteps;           // [{ foot: 'foot-n', place: [525, 600], down: [0.488, 1.074] }, …, { foot: 'foot-f', place: [900, 600], … }, { foot: 'foot-n', place: [900, 600], … }]
p.standing;            // the two feet where it stood: the lead foot lifts at 0.2 T, the other at 1.2 T
```

| number | rule | at L = 185.5 px, Fr 0.2 |
|---|---|---|
| speed | v = √(Fr · g · L), Fr from `pace` (stroll 0.1, walk 0.2, brisk 0.35), or Fr = v² / (g L) from a `speed`; g = 1960 px/s² | 270 px/s |
| stride | λ = 2.3 · L · Fr^0.3 (Alexander 1976) | 263 px |
| step | λ / 2, evened: n = ⌈distance / step⌉ steps of distance / n | 132 px (125 over 500 px) |
| cadence | v / step, kept when the steps are evened | 2.05 a second, 123 a minute |
| contact | each foot down 0.6 of a cycle (1.2 T), both down 0.1 of a cycle (0.2 T) after each landing (Perry & Burnfield) | T = 0.49 s |

Over the pace words the cadence of a person 1.70 to 1.90 m tall lies within the 90 to 140 steps a minute gait studies
measure (107, 123, 137 at 1.75 m; a test pins it). The footsteps: standing, then the lead foot (the rig's first foot) a
step on at T, each foot a step past the other T apart, the last on the path's end at n T and the other foot beside it at
(n + 1) T; the body still at (n + 1.2) T. A path is the side plane's floor: every point on the start's floor (stairs and
slopes later), none behind the one before the way the body faces — or, with `back: true`, the way behind it (a step
back, the body still facing its way: the corrective step's). Refused, in words: a walk past Fr 0.5 (the walk–run change,
Alexander 1984), naming the fastest walk; pace and speed both; a path off the floor or behind (a turn round flips facing,
the rig's own: a later round); a walk that ends where it stands; past 1e5 px or 512 footsteps; a rig not on two feet,
each under a two-bone leg.

## How this reads the design

Where `docs/design/2026-11-bodies.md` left a choice open, the code takes the safer reading; each is pinned by a test.

- **The root's entry in `angles` is 0**, and `turn` is the root's world angle: one number for one meaning. A pose with
  anything else there is refused.
- **A chain may not start at the root:** the root has no joint, and its turn moves the whole body.
- **The degenerate band is 0.5e-9 × (l1 + l2)** (no direction at the root; straight only at or past full reach, since 0.40.0): half the 1e-9
  guarantee, so a target on the edge of either band is still met within it.
- **Elbows bend with `limit: [-2.6, 0]`:** with y down and the body facing +x, a forearm that comes forward turns
  anticlockwise (negative); a knee bends the other way, `[0, 2.5]`.
- **`humanRig` has 17 parts:** pelvis, back-low, back-high, neck, head, and per side thigh, shin, foot, upper arm,
  forearm, hand.
- **`build` scales the widths only**, a number from 0.5 to 2 (the design names the key, not its meaning); lengths and
  masses stay the tables'.
- **`footHeight`** is a rig field (0 to 10,000 px, default 0): the design's "the rig's foot height", the ankle above the
  floor while a foot is down; `humanRig` sets it to 0.039 of the height.
- **A width is at most 10,000 px**, as a length is (the design bounds only width ≥ 0).
- **The name rule is one leaf**, `src/names/name.js`, shared with the human door's strategy names; the body door never
  loads `src/human/`.
- **Double support is 0.1 of the cycle** (0.41.0): the design's "both feet down for the first and last 10% of each
  stance" read with stance 60% and swing 40% of a cycle, the only reading in which both hold (60 = 40 + 2 × 10).
- **The cadence is kept when the steps are evened** (the design names v / step; the steps can only get shorter, so a
  walk goes a little slower than its pace, never faster). `L` is the shorter leg's two parts and the foot's height.
- **The first foot in `feet` leads**, ours; a walk needs exactly two feet (a gait on four comes later).
- **A path lies on one floor and goes one way** (the side plane): turning round is refused, not made, because facing is
  the rig's own field; `back: true` is the one way to step behind, and the walk intent cannot ask for it.
- **The gravity is the human door's 1960 px/s²**, written again here (the body door may not import `src/human`); a test
  holds the two equal.
