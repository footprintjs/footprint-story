# kits3d — ready-made things for a 3D scene, by name

`footprint-story/kits3d`. A good person takes days to write as shapes. Here is one, plain on purpose, that can walk, talk and
feel. What comes back is a model like any you write yourself (`footprint-story/model3d`): plain data, yours to change.

```js
import { person } from 'footprint-story/kits3d';
import { planScene3d, buildScene3d, drawScene3d } from 'footprint-story/scene3d';

const models = { ana: person({ hair: 'bob', colours: { skin: '#8d5a3b', hair: '#241812', top: '#c4703f' } }) };
const plan = planScene3d({
  seconds: 8, models, cast: [{ name: 'ana', model: 'ana' }],
  acts: [{ who: 'ana', at: 0.4, mood: 'hopeful' }, { who: 'ana', at: 4, mood: 'sad' }],   // the face, then the head, then the shoulders
  shots: [{ at: 0, on: 'ana.face', follow: true }],                                  // the camera stays with the face as it goes down
});
drawScene3d(buildScene3d(plan, models), 6);                                         // what any renderer draws
```

**The person** is about 1.6 m tall with its hair, and as tall as a cast member's `height` says, hair and all. The other choices:

- `hair`: `short`, `bob`, `bun`, `curls` or `none`.
- `colours`: `skin`, `hair`, `eyes`, `lips`, `top`, `bottom`, `shoes`, each like `'#5f86a6'`. A cheek, a lid and the lips take theirs from the skin.

**What it can feel** (`PERSON_MOODS`): calm, happy, hopeful, proud, curious, surprised, thinking, worried, afraid, sad, hurt,
crying, relieved, laughing, angry, determined, tired, bored. Each is a `mood` act; `much: 0.5` is half of it. A feeling goes
through the body as it does through people: the eyes first, then the brows, the mouth, the head, the shoulders, and the back
last. Some go on: a laugh bounces, a sob catches, tears run, relief lets a breath go. Tears are two dials: `tears` is how much of
them is there and `fall` how far down they have run. What is felt next lets them fade where they are. By hand, set both,
`set: { tears: 1, fall: 1 }`, and `set: { tears: 0 }` to take them away.

**To change it**, change the data. A feeling is dials and how far each goes: `ana.moods.of.shy = { set: { droop: 0.5, grin: 0.3, tip: 0.5, nod: 0.3 } }`
is one more. `Object.keys(ana.dials)` are the dials, and a `set` act turns any of them alone: `{ who: 'ana', at: 2, set: { quirk: 1 } }`
lifts one brow.

**What it wears** can be a thing of its own, put there in words: a prop `{ name: 'hat', model: 'hat', at: { on: 'ana' } }` sits on the hair (on
a `bun` it sits up on the bun) and goes with the head, as does anything put on its part `head`. A part you add to `ana.parts` goes with
an arm or a leg by its name, as in any model (`arm left lower`, or `hand left` for the wrist), but not with the head: how this one bends
its back and its head is in its own parts, and one named `head` would stay behind as it hangs down.

**Close to a face**, give the shot `follow: true`. Sad, crying, angry and tired take the head some ten centimetres forward and down, and a camera
that stays where it is may cut it off at the edge.

**What it is not.** One build and one set of clothes, and a face like a figure's in a drawn film and not like a photograph.
A head bent far down goes into its collar a little.
It has 11 of the 12 skins a model may have, so add shapes of other kinds. Each skin is worked out anew in every frame, so a crowd of people is slow.

## Files

| file | its one job |
|---|---|
| `person/person.js` | the choices read, the colours worked out, the model put together |
| `person/moods.js` | each feeling as turns of the dials, and the order one goes through the body in |
| `person/body.js`, `person/limbs.js` | the back, the shoulders and the clothes; arms, hands, legs and shoes |
| `person/face.js` | the head's shapes and what the dials do to them, and where a thing laid on the face lies |
| `person/eyes.js`, `brows.js`, `mouth.js`, `tears.js`, `hair.js` | one part of the face each |
| `front.js` | how far forward a skin is at a place, so a brow lies on the forehead and not in it |
| `shape.js` | small words for shapes: both sides at once, a dial that goes two ways, a colour between two |

**A kit of your own** is a function that gives a model. A kit joins this folder when it is of use to many films and says
nothing of any one of them.
