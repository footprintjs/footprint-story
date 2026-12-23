# check3d — is everything in a 3D scene where it should be

Part of `footprint-story/scene3d`. `checkScene3d(built, {metres})` looks at a built scene at many moments, before anything is drawn, and
says in words what a picture of it would show wrong:

```js
import { buildScene3d, checkScene3d, planScene3d } from 'footprint-story/scene3d';

const { findings, looked, every } = checkScene3d(buildScene3d(planScene3d(intent), intent.models), { metres: 1 });
for (const f of findings) console.log(f.level, f.message, '—', f.fix);
// warn "cup" floats 2 cm above "table" — lower it 2 cm: its foot at 0.74 high
// warn "crate" goes 8 cm into "wall" — move "crate" 8 cm back, by [0, 0, 0.08]; or nothing, if it is meant to be in it
// warn "ana": its "hand" goes 2.7 cm into its "chest" from 3.1 s to 4 s — move one of them clear of the other, or …
```

| `critic` | what is wrong | what is meant, and not told |
|---|---|---|
| `hidden` | the camera sees next to nothing of anything the shot is on: a wall is in the way | what comes into sight, or goes out of it, while the shot lasts is a note; what the planner told as `blocked` is not told again |
| `floats` | nothing holds it: it touches neither the floor nor anything that is held, and hangs a little above something, or a little beside it | what is on its way, what is light or mist |
| `sinks` | it is in what is under it, and the shortest way out is up | less than a thirtieth of how big it is, for `goes-into` too |
| `goes-into` | one thing is in another, and the shortest way out is to a side or down; or a part of a thing is in a part it was well apart from as it was made | parts drawn into each other, the arms of a round body where they hang, and what a dial brings out from nothing, limbs that fold out too |
| `flickers` | two flat fronts in one plane, facing one way, in two paints that look different: a renderer shows stripes of both | what lies back to back |
| `comes-loose` | a part near the rest of its thing that touches none of it, as the thing is first there | what is far from it, as a moon is |

- **A `warn` is seen.** Each is asked of the camera at that moment: in the picture, with nothing before it. What floats, sinks or goes into
  something where the camera does not see it is a `note`, and says so. Something high in the air is a note too: it may be meant.
- **`by`** is how far a thing has to go to be clear, and the `fix` says which way: "lift it 2 cm", "move it 8 cm back, by [0, 0, 0.08]". One move
  clears it of that one part; where things stand close, look again after it. `goes-into` names the smaller of two things as the one that is in the other.
- **What is set into something on purpose is told too**, when it is a thing of its own: a door in its wall, two walls that cross at a corner. That is what "or nothing, if it is
  meant to be in it" is for; parts of one model are never told so.
- **A length** is in the scene's units, or in mm, cm and m with `metres`, how many of them a unit is.
- **`at`** is the moment it was worst, `from` and `until` the first and the last look that saw it, and `more` the words of others like it: of twelve, and then how many more.
- **`view`** is a camera close to the fault, on a side from which it shows and nothing stands before it, the scene's own when it can be, and where every side has something before it the one with the least:
  `drawScene3d(built, finding.at, finding.view)` is the frame a renderer draws of it.
- **The moments** are the scene's beginning and end, the end of each move, and one at least every half second, 60 at most; `most` and
  `times` say otherwise. `looked` has them and `every` the longest stretch between two: what is wrong only in between is not told.
- **To see why** a sentence is there, run it as a chart: `runCheckScene3dFlow(built, {metres})` of `footprint-story/scene3dflow` gives the same
  report and a record of what each look found.

**It is an estimate, made to miss little and to say little that is not so.** What it does not do:

- **which way to move it can be wrong when both things stand on one ground.** That they are in each other is so; how far and which way may not be. It looks for a way aside where an eye
  would lift one a little: an apple 5 mm into the bottom of its bowl "goes 15 cm into" it, someone 2 cm into a chair with their feet on the floor "38 cm", a crate 3 cm too high for its
  table "65 cm". And of two pushed into each other, two bookcases or two people, one may be told to be lifted or lowered, even into the floor: two desks with tops 3 cm thick, 30 cm into each
  other, "3 cm" down. The same can happen when one stands on a low step. Look at the finding's `view` before doing what its `fix` says;
- **what is thin is let off.** Of two desks with tops thinner than about a thirtieth of the desk's size, 2 cm on an ordinary one, nothing is said however far they are pushed into each other;
- a cloth is not looked at, nor what lies on one: a mug on a tablecloth is told as floating by the cloth's thickness;
- a skin is taken as the shapes it is melted from, without the bridges between them, so two of them that nearly touch are a little further apart here than drawn;
- fur, letters and flat sheets go through nothing (they do flicker);
- a thing that is mostly light or mist is not judged, and neither light nor mist holds anything up;
- a hole in a part is not a way through it;
- the floor is y = 0 and holds things up; it stops nothing unless it is drawn.

## How

Every shape says how far a point is from it (`model3d/skin/field.js`), so a ball, a box and a turned cup are one case: what two share is the
thickest ball that fits in both, found by looking and halving ([../shapes3d](../shapes3d/README.md) · `meet.js`); how far one falls is stepped by those distances until it lies on the
other. How far a thing is in another is how far it has to go to be out, tried up, down and to every side the two shapes have (`out.js`): out on top is
`sinks`, anything else `goes-into` (`between.js`). Only shapes whose boxes meet are compared, swept along one axis.

| file | its one job |
|---|---|
| `held.js` | what holds each thing up |
| `through.js` | which shapes are in which they should not be in, and a thing's own parts in each other |
| `between.js` | of two things in each other: which is in the other, and whether it is lifted out or moved |
| `flicker.js` | fronts in one plane |
| `loose.js` | parts that touch nothing |
| `sight.js` | what the camera sees, and from where a place is seen best |
| `hidden.js` | a shot that shows nothing of what it is on |
| `moments.js` | when to look |
| `look.js` | one look, as facts; and the looks added up |
| `say.js` | the facts in words |
| `steps.js` | the steps in order: run here, or as a chart by `footprint-story/scene3dflow` |
