# check3d — is everything in a 3D scene where it should be

Part of `footprint-story/scene3d`. `checkScene3d(built, {metres})` looks at a built scene at many moments, before anything is drawn, and
says in words what a picture of it would show wrong:

```js
import { buildScene3d, checkScene3d, planScene3d } from 'footprint-story/scene3d';

const { findings, looked, every } = checkScene3d(buildScene3d(planScene3d(intent), intent.models), { metres: 1 });
for (const f of findings) console.log(f.level, f.message, '—', f.fix);
// warn "cup" floats 2 cm above "table" — lower it 2 cm: its foot at 0.74 high
// warn "ana": its "hand" goes 2.7 cm into its "chest" from 3.1 s to 4 s — move one of them clear of the other, or …
```

| `critic` | what is wrong | what is meant, and not told |
|---|---|---|
| `floats` | nothing holds it: it touches neither the floor nor anything that is held, and hangs a little above something, or a little beside it | what is on its way, what is light or mist |
| `sinks` | its foot is in what it stands on | less than a thirtieth of how big it is |
| `goes-into` | one thing is in another, or a part of a thing in a part it was well apart from as it was made | parts drawn into each other, the arms of a round body where they hang, and what a dial brings out from nothing, limbs that fold out too |
| `flickers` | two flat fronts in one plane, facing one way, in two paints that look different: a renderer shows stripes of both | what lies back to back |
| `comes-loose` | a part near the rest of its thing that touches none of it, as the thing is first there | what is far from it, as a moon is |

- **A `warn` is seen.** Each is asked of the camera at that moment: in the picture, with nothing before it. What floats, sinks or goes into
  something where the camera does not see it is a `note`, and says so. Something high in the air is a note too: it may be meant.
- **A length** is in the scene's units, or in mm, cm and m with `metres`, how many of them a unit is.
- **`at`** is the moment it was worst, `from` and `until` the first and the last look that saw it, and `more` the words of others like it.
- **`view`** is a camera close to the fault, on a side from which nothing stands before it, the scene's own when it can be:
  `drawScene3d(built, finding.at, finding.view)` is the frame a renderer draws of it.
- **The moments** are the scene's beginning and end, the end of each move, and one at least every half second, 60 at most; `most` and
  `times` say otherwise. `looked` has them and `every` the longest stretch between two: what is wrong only in between is not told.
- **To see why** a sentence is there, run it as a chart: `runCheckScene3dFlow(built, {metres})` of `footprint-story/scene3dflow` gives the same
  report and a record of what each look found.

**It is an estimate, made to miss little and to say little that is not so.** What it does not do:

- a cloth is not looked at, nor what lies on one: a mug on a tablecloth is told as floating by the cloth's thickness;
- a skin is taken as the shapes it is melted from, without the bridges between them, so two of them that nearly touch are a little further apart here than drawn;
- fur, letters and flat sheets go through nothing (they do flicker);
- a hole in a part is not a way through it;
- the floor is y = 0 and holds things up; it stops nothing unless it is drawn.

## How

Every shape says how far a point is from it (`model3d/skin/field.js`), so a ball, a box and a turned cup are one case: how deep two go into
each other is the thickest ball of what they share, found by looking and halving (`meet.js`); how far one falls is stepped by those distances
until it lies on the other. Only shapes whose boxes meet are compared, swept along one axis.

| file | its one job |
|---|---|
| `shapes.js` | what is there at a moment, as shapes that know how far a point is from them |
| `meet.js` | how far apart two are, how deep, how far one falls, how far it is lifted out |
| `held.js` | what holds each thing up |
| `through.js` | what is in what it should not be in |
| `flicker.js` | fronts in one plane |
| `loose.js` | parts that touch nothing |
| `sight.js` | what the camera sees |
| `moments.js` | when to look |
| `look.js` | one look, as facts; and the looks added up |
| `say.js` | the facts in words |
| `steps.js` | the steps in order: run here, or as a chart by `footprint-story/scene3dflow` |
