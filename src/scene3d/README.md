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

**The cast.** `head` says where the middle of the head is and its radius, as shares of the height; a model draws it there,
and `<name>.face` is a thing a shot can be on. `model`, `colours` and `look.light` are names for the renderer: this door
passes them on and reads nothing from them.

**Acts**, one verb each: `look` (a name, a point, `'camera'`, `'ahead'`), `mood`, `gesture`, `to` (`by: 'glide'` or `'hop'`),
`turn`, and for a prop `show` and `glow`. A prop whose first `show` is true is not there before it. What nobody wrote is
worked out: the mouth from the words, blinks and nods, breathing; someone with no looks of their own looks at whoever is
speaking, and at the viewer when it is their turn; a `point` goes to what they look at, with the arm on that side.

**The camera** is the shot door's (`src/shot/`): its words, its flights, its limits.
- With no `from`, a shot takes the first view, from the front round, in which its subject is clear.
- With no `do`, it flies there if there is time and cuts if there is not. `drift` creeps while it holds; `follow` keeps a
  moving subject in the same place; otherwise a held camera waits where the action arrives.
- What the camera can put right by itself it does: a flight with no time to land is flown faster or cut, a view from
  below stops at the floor. What an author asked for is changed only when it cannot be; the rest is a finding with its fix.

**Why balls and cards.** The camera's maths sees a body as a ball and a prop as its front card (`round: true`: a ball).
That is enough to know whether a face is hidden or a view is cut off, and needs no mesh and no renderer. It is an estimate:
a renderer whose model is wider than its height says can still cross the edge of the frame.

| file | its one job |
|---|---|
| `read.js` | the intent read, every problem at once |
| `moves.js` | travels, turns, what appears and lights up |
| `things.js` | the scene as the camera knows it at a moment |
| `seen.js` | what the camera sees of a shot's subjects |
| `shoot.js` | the shots put end to end |
| `check.js` | what is wrong with them, and what can be put right |
| `act.js` | each of the cast's mouth, looks, blinks, nods, moods and gestures |
| `pose.js` | one moment of the plan, as numbers |
| `steps.js` | the steps in order: run here, or as a chart by `footprint-story/scene3dflow` |

Not here yet: bodies that walk on legs, hands that hold things, hair and fur, things that push one another.
