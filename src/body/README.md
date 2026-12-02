# body/ — a body's parts, poses and solvers, as numbers

## FABRIK — a chain of 2 to 16 parts reaching for a point (`fabrik.js`)

**Why:** a spine leaning toward a cup, a neck, a tail: a chain of more than two parts has many answers, and no closed
form. FABRIK (Aristidou & Lasenby 2011) works on the joints' positions, not their angles: it keeps every part's length
exactly on every pass, settles in few passes and bends a chain along its length, where cyclic coordinate descent curls
the last joints first. Pure: the same chain and target give the same answer, bit for bit.

```js
import { fabrik } from './fabrik.js';   // the body door hands it out once round 1A's door lands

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
| windows | §1's rule: a relative angle is read as the value plus the multiple of 2π nearest the window's middle (`geom/angles.js · wrapAngle`), then held at the nearer end |
| no direction | a direction shorter than 1e-9 of the chain's length is rounding: that part keeps its way in the start pose (a start part with none takes its parent's) |
| in a line | every joint and the target on one line: FABRIK alone never leaves it, so the start is first bent `IN_LINE_BEND` (0.1 rad, ours) a joint, clockwise on screen |
| angles out | a limited part's in its window; an unlimited part's the turn nearest its start pose's, so it never jumps a whole turn between two solves of one move |
| refused | anything §10 bounds, in words naming the field: 2 to 16 parts, points and target within ±1e6 px, lengths 0 < l ≤ 10,000, NaN and Infinity, a window that cannot hold, a getter (never run), an unknown key |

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
src/geom/README.md). The window rule here is a local copy of the bodies design's §1 rule until round 1A's `limits.js`
lands; the door's wiring swaps it in.
