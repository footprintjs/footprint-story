# model3d — a drawing in 3D as data

`footprint-story/model3d`. A thing is written as parts: boxes with round edges, balls, bars, bent pipes, rings, outlines
turned on a lathe, letters, and groups of them, each with a paint. A dial is a number with a name; a part's `moves` say how
the dial opens, folds, slides or lights it. Nothing here draws. A scene (`footprint-story/scene3d`) stands the model, poses
it and gives any renderer plain solids and where they are.

```js
import { modelProblems } from 'footprint-story/model3d';
import { planScene3d, buildScene3d, drawScene3d } from 'footprint-story/scene3d';

const chest = {
  unit: 0.01,                                                 // written in centimetres, stood in a scene of metres
  paints: { wood: { colour: '#6d4336', pattern: { kind: 'wood', size: 20 } }, gold: { colour: '#fbb655', metal: 0.8 } },
  dials: { lid: 0 },
  parts: [
    { box: [60, 30, 40], at: [0, 15, 0], round: 1.5, paint: 'wood' },
    { at: [0, 30, -20], moves: [{ by: 'lid', turn: [-100, 0, 0] }], parts: [{ box: [60, 6, 40], at: [0, 3, 20], round: 1.5, paint: 'wood' }] },
    { box: [1, 32, 41], at: [-20, 15, 0], paint: 'gold', repeat: { count: 5, step: [10, 0, 0] } },
  ],
};
modelProblems(chest);                                         // [] or every problem at once, [{at, message}]

const models = { chest };
const plan = planScene3d({ seconds: 4, models, props: [{ name: 'chest', model: 'chest' }],
  acts: [{ who: 'chest', at: 1, set: { lid: 1 } }], shots: [{ at: 0, on: 'chest', from: { azimuth: 25, elevation: 20 } }] });
const built = buildScene3d(plan, models);                     // { objects: [{ name, paint, solids }], paints, look, frame, … }: once
drawScene3d(built, 1.5);                                      // { camera, eye, at: { object: twelve numbers }, lit, shown }: each frame
```

**The parts**, one shape each, y up and the front at +z:

| part | what it is |
|---|---|
| `box: [w, h, d]`, `round?` | a box round its middle, its edges rounded by `round` |
| `ball: r` or `[rx, ry, rz]` | a ball, or one squeezed |
| `bar: [from, to]`, `thick` | a round rod |
| `pipe: [p, …]`, `thick` or `[across, up]` | a rod through points, or a flat strip |
| `ring: r`, `thick` | a hoop lying flat |
| `turned: [[radius, y], …]`, `sides?` | an outline spun about y: a cup, a lampshade, a wheel |
| `text`, `size`, `align?`, `font?` | letters facing +z; `font` is `'plain'` or `'mono'`, and which fonts those are is the renderer's |
| `parts: [ … ]` | a group |

Each takes `at`, `turn` (degrees), `grow`, `show` (0 … 1), `name`, `repeat: {count, step?, turn?}` and `moves`.

**Moves add up.** `{by: 'lid', from: 0, to: 1, turn: […]}`: as the dial goes from … to, the part goes from how it is written
to what the move says. Two moves of one part add, so a drawer can slide on one dial and light up on another. A body's acting
turns dials of its own (`SIGNALS`): `talk`, `lids`, `smile`, `look x`, `hand left`, `time` and the rest.

**A body.** `body: {arms, legs, folds?}` says where limbs start and how long they are; the pieces are parts named for what
they are (`arm left upper`, `foot right`). The feet stay where they stand and the knees take up the rest; off the ground they
tuck. A scene walks the body on its legs (src/scene3d/README.md): give each foot a sole that is flat, for it rolls on the edge
of the one that is drawn. `robotLimbs` makes the pieces of a plain robot, and `faceScreen` a screen with two eyes: take them, change them, or
write others.

**Counted before it is built.** Repeats inside repeats multiply, so a model says how many shapes it makes before one is
made, and more than `MODEL_LIMITS.parts` is refused.

| file | its one job |
|---|---|
| `parts.js` | the part language read, every problem at once |
| `build.js` | parts as three plain solids on the nodes they move with |
| `nodes.js` | where each node is, its dials turned |
| `body.js` | arms and legs from the acting's angles and the ground |
| `kit.js` | a face on a screen, a robot's limbs |
| `model.js` | a model read, built and measured |
| `matrix.js` | placing things: twelve numbers |

Not here yet: skin that bends, cloth, hair, a part cut out of another, pictures on a surface.
