# scene3d — a 3D scene as data

`footprint-story/scene3d`. An author writes who is in a scene, what is said, what they do and where the camera goes; the
planner works out the rest and gives small tracks. `poseAt(plan, t)` turns them into every number a renderer needs to draw
that moment. Nothing here draws, so the same scene can be a quick sketch while it is written and a full render at the end.

```js
import { planScene3d, poseAt } from 'footprint-story/scene3d';

const plan = planScene3d({
  seconds: 12,
  words,                                                       // a voice's timings: [{word, start, end, speaker?}]
  cast: [{ name: 'robo', speaks: true }],
  props: [{ name: 'card', at: [1.6, 0.8, 0.3], size: [1, 0.7, 0.05], text: 'DOM' }],
  acts: [{ who: 'card', at: 2, show: true }, { who: 'robo', at: 2, look: 'card' }, { who: 'robo', at: 2.2, gesture: 'point' }],
  shots: [{ at: 0, on: 'robo', drift: 'in' }, { at: 2, on: ['robo', 'card'] }, { at: 7, on: 'robo.face', size: 'close' }],
});
plan.findings;           // [{critic, level, shot, at, message, fix}]: what is wrong, in words, before a frame is drawn
plan.fixes;              // what the planner changed in the shots, and why
poseAt(plan, 2.5);       // { camera, eye, cast: { robo: { at, turn, head, eyes, lids, mouth, arms, … } }, props: { card: {…} } }
```

**Space.** y is up and the floor is y = 0. The front is +z, where the viewer sits; +x is the viewer's right. `at` is the
middle of a thing's foot. Angles are degrees, but the camera's, which are the shot door's radians. A `turn` of 0 faces the viewer.

**A place may be words.** Wherever a place goes, in `at` and in an act's `to`, say what it is on or beside, and the planner works the numbers out on the
other's own shapes, as they are drawn:

```js
props: [
  { name: 'table', model: 'table' },
  { name: 'books', model: 'books', at: { on: 'table' } },                                          // on top, in the middle
  { name: 'phone', model: 'phone', at: { on: 'books', off: [0.03, 0] }, turn: 12 },                // so far to their right, askew
  { name: 'mug', model: 'mug', at: { beside: 'books', side: 'left', gap: 0.04 } },                 // next to them, on what they stand on
  { name: 'tear', model: 'tear', at: { on: 'mina', part: 'cheek left', side: 'front' } },          // on a part of a face
],
acts: [{ who: 'phone', at: 3, to: { beside: 'mug', side: 'left' }, by: 'leap' }, { who: 'table', at: 5, to: [1, 0, 0] }],
```

- **What stands on a thing goes along with it**, from when it gets there until it is told to go elsewhere: the table is moved and the books, the phone and the mug
  go too; a hat goes with the nod of the head it is on, a cup with the drawer that opens, or with its own place on a cushion that swells. Its own turns and hops are told as on a floor that stands still.
- **`on`** lets it down from above until it touches: `part` is one of the other's named parts, `off` how far from the middle, to its right and to its front. On a
  `side` (`'front'`, `'back'`, `'left'`, `'right'`) it lies against the surface there and leans and faces as that does, so it takes no `turn`; `off` is then to the right and up.
- **`beside`** stands next to it, on the right unless `side` says, a quarter of its own width off unless `gap` does. Of what is on its way, that is where it comes to rest.
  It is not carried by what it is beside, only by what they both stand on.
- **Sides are the thing's own**, as its model was written: its front is where it faces, its right the viewer's when it faces the viewer. So "right of the table"
  is the same place on it however the table is turned, and `turn` is told from it too.
- **How long it takes** to be put somewhere, when nobody says: as its longest side is long, and never more than three seconds.
- `plan.placed` says what each came to: `{who, at, on, part, side, place, told}`, `place` as it is once what it is on stands still and upright.
- **On a part of a skin** it touches the skin as it is drawn there, melted into the rest. Where the rest covers that part, as a neck does the middle of the shoulders, it is refused: say how far `off`.
- **What it does not do.** It goes straight there, through what stands between: say `by: 'leap'`, or go round in two acts. Two things put in the middle of one table are in one
  place: `checkScene3d` says so. What stands on a table that comes or goes is drawn going up or down with it, but the camera looks where it stands when the table is all there.
  What only grazes an edge, by less than two thousandths of its size, goes past it, so a lid written as wide as its jar goes over it; a cap whose own wall is thinner than that may stand on top. A sheet with no thickness at all goes up to a hundredth of a ball's radius into it. What is told to turn on a slope, or to turn while it lies against a side, turns into it. Things that are each told from the other are refused.

**The cast.** `head` says where the middle of the head is and its radius, as shares of the height; a model draws it there,
and `<name>.face` is a thing a shot can be on. A model can say it (`body.face`, src/model3d/README.md), and `on` which part it goes with: the camera
and whoever looks at them then know where the face is when they bow. `follow: true` keeps it in the picture as they do; a shot that does not is told if it is cut off.

**What is sharp.** On someone, or on their face, it is their eyes, as far before the middle of the head as most eyes are; on several, the plane between theirs; on a thing, its middle.
`focus` names something else, `'all'` has all of it sharp, and `blur` is how soft the rest is. A held camera that creeps in keeps it sharp, and goes with a head as its own dials take it, a nod or a
back that bows. Who walks is soft while they are away from where the shot is framed, and do not wait to be told: a shot is judged where they come to rest, and someone who is only the `focus` is not judged. Where the head is, is what the model's `body.face` or the scene's `head` says: with neither it is taken to be where most have it.
The plan does not know where a look has turned the head. The drawing does, so `drawScene3d(…).camera.focus` is at the eyes that are drawn, for a model with a
`body.face` on a part or on a neck; `poseAt(…).camera.focus` is the plan's. A shot that names no `from` is from the first side on which what it is on is clear and sharp, or else from the one with least wrong.

**Models.** `models: {name: {parts, paints, …}}` are drawings as data (`footprint-story/model3d`), as many as you have: a scene reads the ones its
things name, 32 at the most. A thing takes one with `model: name`, its size with it, and its dials start where `set` says. A prop given a `size` too is stretched to it, and one of
the cast grows whole to its `height`. With no models, `model` is a name for the renderer. A model with a body may be a prop as well: it stands as
that body does when nothing is asked of it, its arms hanging and its eyes open, which is how a crowd or a statue goes in beside the twelve of the cast.
`look.lights` are the scene's lights, `look.sky` the colour round it, `look.bright` stops up or down, `look.wind` the air, `[x, y, z]` in units a
second or `{way, gusts}`, for what hangs loose; `look.light` and
`colours` are the renderer's own words. A light with `shadow: false` throws none, if what draws the plan can do that. It shines through walls
then, so keep it for a small lamp in a room that others light.

**To draw it**, `buildScene3d(plan, models)` gives the shapes once and `drawScene3d(built, t)` where each is at a moment. Knees,
blinks, drawers and the camera are all worked out here, so a renderer only places what it is told to, and two of them agree.
A frame says `at` (twelve numbers for each object; for a skin twelve for each of its bones, for a cloth where each of its points is), `lit` and `shown` where they are not as painted, `holes` (the ball of nothing
an object has now, in the scene's space, with its rim) and `pictured` (the name of the picture on each sheet). `drawScene3d(built, t, camera)`
is the same moment through another camera, one of the shot door's: a close look, or the scene from behind.

**What hangs and swings** (a model's cloths and `loose` parts) is worked out sixty times a second from the scene's first moment, once it has
settled there, and any moment can be asked for: one far on waits for what comes before it, and the same moment is always the same. How
heavy things are goes by the tallest of the cast, as someone 1.75 m tall, so a small creature's scarf falls as in a film of small creatures and not as in life.

**What is where it should not be**: `checkScene3d(built, {metres: 1})` says before a frame is drawn what floats, what sinks in, what goes through
what, and which fronts will show as stripes ([../check3d](../check3d/README.md)).

**Acts**, one verb each: `look` (a name, a point, `'camera'`, `'ahead'`), `mood`, `gesture`, `to` (`by: 'glide'`, `'hop'`,
`'leap'` with how `high`, or `'walk'`), `turn`, `tilt`, `set` (a model's dials), and for a prop `show` and `glow`. A prop whose first `show` is true is not there before it. What nobody wrote is
worked out: the mouth from the words, blinks and nods, breathing; someone with no looks of their own looks at whoever is
speaking, and at the viewer when it is their turn; a `point` goes to what they look at, with the arm on that side.

**A mood** is one of nine for every face (`calm`, `happy`, `sad` …), four numbers a renderer draws. One of the cast whose model has `moods` of its own has those
instead: `{who: 'ana', at: 3, mood: 'hopeful', much: 0.6, seconds: 2}` turns its dials, eyes first and the back last, `much` of the way (all of it when left out), in
as long as it takes unless `seconds` says: that is for the whole body, so a mood of the eyes alone is over sooner. The next mood takes back what it does not turn itself, and what one had not come to yet when the next began it never does.
**A dial is whose turned it last.** `set` one at the moment a mood begins, or while it is still coming, and it is yours: neither the rest of that mood nor its beats touch it.
The next mood that names that dial takes it again; one that does not, `calm` too, leaves it as you set it, so `set` it back yourself. All the moods of a scene come to at most `SCENE3D_LIMITS.turns` turns of a dial.

**A walk** is for one of the cast with legs: its model's (`body: {legs}`), or the usual ones when it has no model.

- **Nobody writes a speed.** The stride and the pace come from the leg (`src/timing/gait.js`), so a small robot takes many
  quick steps and a tall one a few slow ones. Give `seconds` and the steps are fitted to them.
- **A foot on the floor stays where it was put** until it is lifted. It lands on its heel and leaves from its toes, about the
  edge of its own sole; the knees take up the rest, and the body comes down when a foot is out of its leg's reach.
- **It turns the way it goes**, opening a foot first when that is far round, looks there, and turns back when it has
  arrived, unless it turns or walks on within 0.6 s. A `turn` of its own at the same moment says which way it faces all the
  way (backwards, sideways); one on the way says how it ends.
- **Sent somewhere else on the way**, it goes from where it is, and a foot that is up goes on first. On a body whose feet stand
  further apart than about half a leg, a sharp turn half way can stretch a leg for a moment: let it arrive first.
- A turn on the spot is stepped too, past 12 degrees. A gesture takes its arm from the swing. A hop, a glide and a leap carry
  the feet along.
- What is said of it: `faster-than-a-walk` (with the seconds it needs), `legs-away` at any time of the walk, `still-walking` as the scene or its next
  travel comes, `goes-nowhere`.

`poseAt(…).cast[name].feet` is `{left: {at, turn, roll}, right}`: the ground a body would stand on for that foot to be there,
so a model's own stance is kept. A travel that is cut short lets go of its height, its lean and its bend softly.

**The camera** is the shot door's (`src/shot/`): its words, its flights, its limits.
- With no `from`, a shot takes the first view, from the front round, in which its subject is clear. `from` may be a name or
  `{azimuth, elevation}` in degrees; `size` a word or a share of the frame's height (of several subjects, the ball round them all: a pair side by side fills a wide frame at about 1.2); `place` where in the frame the subject sits, a word
  (`'left high'`, by thirds) or two shares; `blur` how soft what is out of focus goes.
- With no `do`, it flies there if there is time and cuts if there is not. `drift` creeps while it holds; `follow` keeps a
  moving subject in the same place, a face too as its body tips, and a flight to one is carried along by it, so it starts from rest and never loses it; otherwise a held camera waits where the action arrives.
- What the camera can put right by itself it does, a shot at a time from the first: a flight with no time to land and half a second to look is flown faster or cut (one whose own `seconds` fit is kept, so views can be flown through), a view from
  below stops at the floor. What an author asked for is changed only when it cannot be; the rest is a finding with its fix.

**Why balls and cards.** The camera's maths sees a body as a ball and a prop as its front card (`round: true`: a ball). A shot on
one prop that lies flat, a rug or a closed book, frames it by its longest side, and with no `from` looks from above. A prop
the subject stands in (a chip in its board, everyone in the room) hides nothing.
That is enough to know whether a face is hidden or a view is cut off, and needs no mesh and no renderer. It is an estimate:
a renderer whose model is wider than its height says can still cross the edge of the frame.

| file | its one job |
|---|---|
| `read.js` | the intent read, every problem at once |
| `moves.js` | travels, turns, what appears and lights up, planned |
| `spot.js` | a place in words, read |
| `rest.js` | where a thing is when it is on another or beside it: let down on its shapes until it touches |
| `put.js` | those words at a moment, for the planner: what is told from what is planned first |
| `go.js` | how a thing goes from one place to another, and how long that takes |
| `ride.js` | what stands on a thing goes along with it |
| `stand.js` | where every part of a thing's model is, given its pose: asked by the planner and by the drawing |
| `tracks.js` | the same read at a moment: every file that asks where a thing is asks here |
| `walk.js` | how many steps a distance takes on those legs, and how the body goes over them |
| `feet.js` | where each foot is, step by step |
| `things.js` | the scene as the camera knows it at a moment, and where a thing is however it stands |
| `seen.js` | what the camera sees of a shot's subjects |
| `shoot.js` | the shots put end to end |
| `mend.js` | what the camera puts right by itself, a shot at a time |
| `check.js` | what is wrong with them, for the author |
| `checkWalks.js` | what is wrong with the walks |
| `act.js` | each of the cast's mouth, looks, blinks, nods, moods and gestures |
| `feel.js` | a mood on a model's own dials: what turns, when, and what the next mood takes back |
| `pose.js` | one moment of the plan, as numbers |
| `draw.js` | what a renderer draws: the shapes once, and where they are at a moment |
| `sharp.js` | the lens on the eyes that are drawn, wherever a look has turned them |
| `softly.js` | what hangs and swings in each thing, at a moment: who wears which cloth, and what it stays out of |
| `carried.js` | a cloth, and all round it, taken along when what wears it is stretched: a curtain that opens stays on its rail, and under its roof |
| `steps.js` | the steps in order: run here, or as a chart by `footprint-story/scene3dflow` |

Not here yet: a run, a floor that is not flat, hands that hold things, things that push one another, a cloth on one thing that lies on another.
