# face — acting for a face, as numbers

`footprint-story/face`. What a face does while someone talks: the mouth, the eyes, the head, the mood and the arms, each as
plain numbers at a time t. It draws nothing. A flat drawing, a robot's screen and a 3D mesh show the same numbers their own way.

```js
import { planMouth, mouthShapeAt, planBlinks, lidsAt, gazeAt } from 'footprint-story/face';

const words = [{ word: 'Hello', start: 0.5, end: 0.9 }, { word: 'maybe', start: 1.0, end: 1.4 }];   // a voice's timings
const mouth = planMouth(words), blinks = planBlinks({ seconds: 4, words, seed: 'robo' });
mouthShapeAt(mouth, 0.7);                                    // { open, wide, round }
lidsAt(blinks, 0.7);                                         // 0 open … 1 shut
gazeAt([{ at: 1, to: { yaw: 35, pitch: -5 } }], 1.2);        // { head: {yaw, pitch}, eyes: {yaw, pitch} }, in degrees
```

**Why.** A face that only opens and shuts its mouth, blinks on a timer and turns its head in one piece reads as a puppet.
Each file holds one thing hand animators do, with its reason:

| file | what it knows |
|---|---|
| `shapes.js` | nine mouth shapes, the classic Hanna-Barbera set, each as three numbers; `letter` is Rhubarb Lip Sync's name for it |
| `letters.js` | a word's shapes from its spelling, longest pattern first |
| `mouth.js` | the shapes over time: lips that really meet on m, b and p, a mouth that leads the sound a little, small shapes dropped from a fast word |
| `blinks.js` | an uneven rhythm, blinks moved into the gaps between words, one on each big look |
| `gaze.js` | the eyes jump, the head follows with most of a big look, a small look is the eyes alone; tiny jumps while they rest |
| `moods.js` | nine moods as smile, brow, frown and lids, easing from one to the next |
| `gestures.js` | wave, point, cheer, shrug, think, nod, shake, as arm and head angles |
| `nods.js` | small dips of the head on the first word after a pause and on long words |

**What it does not know.** The mouth is read from spelling, not from sound: right often enough for a cartoon mouth, wrong
on some words (`through`, `cough`). For a close-up, run a lip-sync tool on the voice and hand its cues to `mouthFromCues`.
A word in letters the table does not hold (Arabic, digits) opens and shuts the mouth once a syllable or so. The numbers in
every table are ours, starting choices and not measurements.

Everything seeded is the same each time a frame is drawn, in whatever order.
