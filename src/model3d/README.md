# model3d — a drawing in 3D as data

`footprint-story/model3d`. A thing is written as parts: boxes with round edges, balls, bars, bent pipes, rings, outlines
turned on a lathe, letters, flat sheets, and groups of them, each with a paint; and what is soft: a skin with fur, a cloth. A dial is a number with a name; a part's `moves` say how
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
const built = buildScene3d(plan, models);                     // { objects: [{ name, paint, solids, hole? }], pictures, paints, look, frame, … }: once
drawScene3d(built, 1.5);                                      // { camera, eye, at: { object: twelve numbers }, lit, shown, holes, pictured }: each frame
```

**The parts**, one shape each, y up and the front at +z:

| part | what it is |
|---|---|
| `box: [w, h, d]`, `round?` | a box round its middle, its edges rounded by `round` |
| `ball: r` or `[rx, ry, rz]` | a ball, or one squeezed |
| `bar: [from, to]`, `thick` | a round rod |
| `pipe: [p, …]`, `thick` or `[across, up]` | a rod through points, or a flat strip |
| `ring: r`, `thick` | a hoop lying flat |
| `turned: [[radius, y], …]`, `sides?` | an outline spun about y: a cup, a lampshade, a wheel; one that ends where it began is open down the middle, as a tube is |
| `text`, `size`, `align?`, `font?` | letters facing +z; `font` is `'plain'` or `'mono'`, and which fonts those are is the renderer's |
| `sheet: [w, h]`, `round?` | a flat sheet facing +z: a screen, a poster, a label |
| `skin: [ … ]`, `melt?`, `fine?`, `comb?` | shapes melted into one surface that bends |
| `cloth: [w, h]`, `held?`, `limp?`, `airy?`, `thick?`, `fine?` | a cloth that hangs from where it is held |
| `parts: [ … ]` | a group |

Each takes `at`, `turn` (degrees), `grow`, `show` (0 … 1), `name`, `repeat: {count, step?, turn?}`, `moves`, `hole` and `loose`.

**Moves add up.** `{by: 'lid', from: 0, to: 1, turn: […]}`: as the dial goes from … to, the part goes from how it is written
to what the move says. Two moves of one part add, so a drawer can slide on one dial and light up on another. A body's acting
turns dials of its own (`SIGNALS`): `talk`, `lids`, `smile`, `look x`, `hand left`, `time` and the rest.

**A picture on a sheet.** A paint may have a `picture` in the colour's place, and only a sheet takes it. The model says its
name and no more: `{picture: 'poster'}`. Which file that is, is told to whoever draws. Several, and a dial turns them:
`{picture: {of: ['wave 1', 'wave 2'], rate: 12}}` runs with the time, round and round; `{of: ['page 1', 'page 2'], by: 'page'}`
goes to the page the dial says, 0 for the first, and stops at the last. It fills the sheet, so make the sheet the picture's shape. `glow` and
`lit` light it as they do a colour: a screen is `{picture: 'desktop', colour: '#000000', lit: {on: 1.2}}`.

**A hole.** `hole: {at?, r, edge?, wide?}` on a part (a group with all it holds, as a rule) is a ball of nothing: what lies
behind is seen through it. A dial opens it, `moves: [{by: 'opened', hole: 14}]`, and `edge`, a paint that is a colour, is its
rim, `wide` of it once the hole is that big: the two grow together.
On a flat lid a ball is a circle, so a lid can melt away from its middle and show what it covered:

```js
{ parts: lid, hole: { at: [0, 1, 0], r: 0, edge: 'light', wide: 0.4 }, moves: [{ by: 'opened', hole: 26 }] }
```

One part has one hole. It stays a ball when the part or the thing is stretched, as big as the stretch all ways taken together, so
a part flattened to nothing has none. Nothing is cut: a thick part shows it is hollow.

**A skin.** Balls, bars, pipes, boxes and turned outlines, and groups of them, run into one another like drops of water and
bend as one: an animal, a person, a plush toy. Write the shapes as if they were on their own; what a dial, a body or a `loose`
part moves carries the skin near it, a little of each where they meet, so an elbow has no gap. Its paints run into one another too.
It is made once, with its dials at rest. What sits on a part that swells goes in one group with it, with the `moves` on the group: a part that
swells by itself comes through what is on it. A part that rests at less than a quarter of the
size its dials take it to is made at that size, so a horn can grow out of it from nothing; whatever that size covers is not seen.

```js
import { softLimbs } from 'footprint-story/model3d';

const limbs = softLimbs({ arms: { at: [6, 24, 0], long: [5, 5], thick: [4, 3.6], hand: 4 }, legs: { at: [3, 10, 0], long: [5, 4], thick: [5, 4], foot: [3, 2, 0], size: [4, 4, 7] }, paints: { limb: 'coat', hand: 'bib', foot: 'bib' } });
const cub = {
  unit: 0.01,
  paints: { coat: { colour: '#c06020', rough: 0.8, fur: { long: 2 } }, bib: { colour: '#fff0e0', rough: 0.8, fur: { long: 1.6 } }, dark: { colour: '#101010', rough: 0.1 }, wool: { colour: '#207090', fuzz: 0.6 } },
  body: { ...limbs.body, neck: [0, 28, 0] },                                          // the part named 'head' turns there
  parts: [
    { skin: [
      { ball: [7, 10, 6], at: [0, 18, 0], paint: 'coat' }, { ball: [5, 7, 3], at: [0, 17, 4], paint: 'bib' },
      { name: 'head', parts: [{ ball: 7, at: [0, 5, 0], paint: 'coat' }] },
      { name: 'tail', at: [0, 12, -5], turn: [-70, 0, 0], loose: true, parts: [{ bar: [[0, 0, 0], [0, 12, 0]], thick: 4, paint: 'coat' }] },
      ...limbs.parts,
    ] },
    { name: 'head', parts: [{ ball: 1, at: [3, 6, 6.6], paint: 'dark' }, { ball: 1, at: [-3, 6, 6.6], paint: 'dark' }] },   // eyes are beside the skin, not in it
    { cloth: [4, 12], held: 'top', at: [0, 20, 9], paint: 'wool' },
  ],
};
```

- `melt` is how far shapes run into one another, in the model's units (a sixteenth of its longest side when left out); a shape's
  own `melt` is for it alone, small for a finger, and is written on the shape and not on a group. `fine` is how many cells its longest side has
  (110, 24 … 240): what is thinner than one of them comes out in pieces. A skin has 60,000 points at the most, and is cut coarser than that when it would have more.
- A body's arms are held out and its legs apart while its skin is made, so an arm does not grow to its side. Two other parts that
  are close as they are written do melt together: write them apart, and let a dial close them.
- Its paints are colours, with no pattern, picture, glass or see-through; `show` and `hole` are of the whole skin. Eyes, a nose, a
  collar are parts beside it. The head on a neck and the limbs of a body go where the body puts them, by their names: another part named `head`
  beside the skin goes with the one in it. Anything else that moves is written with the same `at`, `moves` and `loose` in both.
- **Fur** is of a paint, and grows where a skin has it: `fur: {long, full?, thick?, lie?, wild?, curl?}`. `long` and `thick` (a hair's) are in the
  model's units, the others 0 … 1. `lie` 0 stands up and 1 lies flat, the way the skin is combed (`comb`, down and a little back).
  It is shorter near what stands beside the skin, so it does not cover an eye. Here is how long it is and which way it lies at each point;
  a renderer grows it.
- `soft` lets light into a paint, as skin and wax do; `fuzz` catches it at the edge, as wool and velvet do.

**A cloth** is a flat sheet of points before a scene begins, facing +z where it is written, and hangs from then on. `held` says what
of it stays with its part: its `top`, its `corners`, its `left` or `right` side, or `none`. `limp` 0 is stiff and 1 falls in folds;
`airy` is how much the air takes it. It stays out of its own model's balls, bars, pipes, boxes and turned parts, and off the
floor; it knows nothing of other things, of a letter or a sheet, or of itself. Where more than 256 of those are near it at once, it stays out
of the largest. Written inside what it should stay out of, it is pushed out by the nearest side as the scene begins: write it on the side it is worn.
It grows and stretches with its part. A part or a prop that comes in from nothing brings its cloth as it would hang; on a part, it begins to
swing once that is a quarter open. One that comes up through the floor with the part that holds it is laid on the floor only when all of it has been out.

Not right yet, and what to write instead. **It is only its points that keep out.** They stand a twentieth of its longer side apart, or a
`fine`-th (40 is the most), and between two of them a hard edge, a point or a thin bar comes through. What is written here was tried on ordinary
things, 6 or more of each (fur on one body), sizes in metres and depths from the middle of the cloth; look at a picture of yours all the same.
- **On a table or a crate**, as written, the edge shows, by up to 30 mm. Round the edge by 2 cm (`round: .0199` on a top 4 cm thick) and give the
  cloth `fine: 40, thick: .04`: then none showed, on cloths up to 2.1 long. A longer one wants `thick: .08` (tried up to 3.4). `thick` is also
  how thick a renderer may draw it, so it looks like a heavy cloth. Move the table over two seconds or more: moved in one second, a cloth slid off.
- **Things on that cloth** press the table through it. Write them 4 cm up, a `thick` of room, also one that comes in from nothing.
- **Over a rail or a line** a towel or a sheet falls through, or the rail shows, also one 6 cm thick. Hold it by its `top`, just in front of the
  rail, and a second one just behind if both sides are seen. To lay one over, make the rail 3 cm or more and the cloth `fine: 40, thick: .04`, or
  `thick: .08` when it is over 2.2 long.
- **Over the back of a chair** 3 cm thick it falls through or the back shows, and a thicker one shows. Make it 4 cm or more, and the cloth `fine: 40, thick: .04`.
- **On one post** it falls through, or the post's top shows. Put a ball 30 cm wide on the post, its top where the cloth lies.
- **Under a belt or a ring** that presses on it, the belt or the body shows by up to 15 mm, more often than not: hang the cloth by its `top` from
  just below the belt. A cape or an apron held by its `top` with nothing round it is right as written, and so is a veil laid on a bare head that
  does not hop; under a hat or a band the veil may slip off.
- **On long fur** a few hairs come through it: give it a `thick` of a third of the fur's `long`, or half where the fur is `wild`.
- Held by its `left` or `right`, or turned on its side, or laid flat and held by its `corners`: on a part that opens or shuts more one way
  than another (`grow: [1, 0, 1]`) it may be drawn far too long while that is nearly shut. Let the part grow evenly (`grow: 0`). One that hangs
  upright by its `top` or its `corners` is right however its part grows.
- Held by `none`: on a part that comes up through the floor, it lies on the floor before that and is lifted; on one shut flat above the floor
  it falls through. Let the part grow from the floor, evenly or in height.
- Close under a roof, in a thing that sinks through the floor and comes back: it may end on the roof. Make the thing small where it stands,
  or take the prop away with `show`.
- In a group that opens while a roof outside that group comes up past it: it is caught on the roof. Put it in the group of its roof, or open
  it once the roof is up.
- On a thing that goes or turns far in a third of a second, open or opening: it is flung, as a real one would be, and may come down on a roof.
  Give it more time, or open it once the thing is there.

**Loose.** `loose: true` on a part makes it come after its joint, late, and swing past: a tail, an ear, a plait. It swings about its `at`,
so draw it from there: a ball or a box, which is all round its `at`, goes in a group. Put one in another for a chain. Or say how: `{swings, calm, sags}`, times a second, how soon it is calm (0 … 1), and how far its weight pulls it down (a share of its length).

**A body.** `body: {arms, legs, folds?, neck?, face?}` says where limbs start and how long they are; the pieces are parts named for what
they are (`arm left upper`, `foot right`). The feet stay where they stand and the knees take up the rest; off the ground they
tuck. A scene walks the body on its legs (src/scene3d/README.md): give each foot a sole that is flat, for it rolls on the edge
of the one that is drawn. `robotLimbs` makes the pieces of a plain robot, `softLimbs` an animal's for a skin, and `faceScreen` a screen with two eyes: take them, change them, or
write others. With a `neck`, the part named `head` turns there as the scene's looks and nods say, and its own dials move it
too. The neck is a point of the model, whatever the head is in; if that is a group that rests at less than a quarter of the size
its dials take it to, the head comes to the neck as the group grows. A head with no `at` is drawn from the neck's own zero; one that says its
`at` is there, as any part is, and one with a `repeat` has to say it.

**What goes with what.** `arms: {…, on: 'chest'}` start from that part and go with it: a back that sinks takes the shoulders along, and the arms still hang down.
`on: 'shoulder'` is one part for both, or a `shoulder left` and a `shoulder right`, so that each can rise on its own. `face: {at, r, on: 'head'}` says how high the
middle of the head is and how big it is, in the model's units; the camera then frames `<name>.face` there, and goes on knowing where it is when a dial of the model
takes the head down. What a look turns by itself is not counted: a few centimetres on a person.

**What it feels.** A model with moods shows them its own way, by its own dials:

```js
dials: { droop: 0, brow: 0, nod: 0, back: 0 },
moods: {
  order: [{ dials: ['droop', 'brow'], after: 0, seconds: 0.2 }, { dials: ['nod'], after: 0.3, seconds: 0.6 }, { dials: ['back'], after: 0.5, seconds: 0.9 }],
  of: { sad: { set: { droop: 0.5, brow: 0.8, nod: 0.6, back: 0.7 }, pace: 1.8 },
        shaken: { set: { brow: 1 }, beats: [{ after: 1, seconds: 0.2, set: { nod: 0.4 } }, { after: 1.3, seconds: 0.4, set: { nod: 0 } }] } },
}
```

`order` is the order any change goes through the body in, seconds after the mood begins: a face that changes all at once is a mask being swapped, so the eyes go first
and the back last. A dial no group has takes 0.35 s from the start. `pace` 2 takes twice as long. `beats` are what goes on once it is there, a sob, a breath let go.
`calm` is there without being written: a mood that names no dial. A mood takes back what the one before it turned and it does not name, but not what a scene's own `set`
turned: a lid that was opened by hand stays open. What a dial does is the model's: this only says which, how far and when. A scene plays them (src/scene3d/README.md).

**Counted before it is built.** Repeats inside repeats multiply, so a model says how many shapes it makes before one is
made, and more than `MODEL_LIMITS.parts` is refused. What is slow to make or to move has limits of its own, `SOFT_LIMITS`: 12 skins, 200 shapes
and 2,000 points of turned outlines in them all, 4,000 points of cloth, 200 loose parts.

| file | its one job |
|---|---|
| `parts.js` | the part language read, every problem at once |
| `softParts.js` | what is soft, read: skins, cloths, loose parts, fur |
| `build.js` | parts as plain solids on the nodes they move with |
| `skin/` | a skin's shapes as one surface, and what carries each point of it |
| `nodes.js` | where each node is and how big its hole, its dials turned |
| `body.js` | arms and legs from the acting's angles and the ground |
| `moods.js` | how it shows what it feels, read: which dials, how far, in what order |
| `kit.js` | a face on a screen, a robot's limbs, an animal's |
| `model.js` | a model read, built and measured |
| `matrix.js` | placing things: twelve numbers |

Not here yet: one shape cut out of another, a picture round anything that is not flat, long hair that hangs, a cloth cut to a shape or worn as clothes.
