/**
 * How a person feels, as turns of its dials, and the order a feeling goes through the body in: eyes, brows, mouth, head, shoulders, back.
 * A dial a mood does not name is where it rests. `beats` are what goes on after it has come: a breath let go, sobs, laughs.
 */
const ORDER = [
  { dials: ['wide', 'droop', 'squint', 'slope', 'water'], after: 0, seconds: 0.18 },
  { dials: ['brows', 'worry', 'knit', 'quirk'], after: 0.08, seconds: 0.3 },
  { dials: ['grin', 'smirk', 'frown', 'press', 'pout', 'round', 'stretch', 'open', 'quiver', 'sag', 'flare'], after: 0.18, seconds: 0.4 },
  { dials: ['breath'], after: 0.12, seconds: 0.6 },
  { dials: ['nod', 'tip', 'jut'], after: 0.28, seconds: 0.6 },
  { dials: ['shrug'], after: 0.42, seconds: 0.7 },
  { dials: ['slump', 'lean', 'sway', 'twist'], after: 0.5, seconds: 0.9 },
  // tears fade where they are; how far they had run goes back at once when they are gone, and so late that a quick mood after a slow one does not take it from under them
  { dials: ['tears'], after: 0, seconds: 0.3 }, { dials: ['fall'], after: 1.35, seconds: 0.01 },
];
const every = (from, step, count, make) => Array.from({ length: count }, (_, i) => make(+(from + i * step).toFixed(3), i)).flat();
/** A laugh: the shoulders and the chest bounce, less and less. */
const laughs = every(0.75, 0.36, 7, (after, i) => { const k = 1 - i * 0.1; return [{ after, seconds: 0.14, set: { heave: 0.9 * k } }, { after: after + 0.16, seconds: 0.18, set: { heave: -0.35 * k } }]; });
/** Sobs: a breath caught in two short pulls, then let go. */
const sobs = every(1.1, 1.7, 4, (after) => [{ after, seconds: 0.16, set: { heave: 0.7, shrug: 0.45 } }, { after: after + 0.24, seconds: 0.16, set: { heave: 1, shrug: 0.6 } }, { after: after + 0.55, seconds: 0.8, set: { heave: -0.3, shrug: 0 } }]);
/** Tears: what is left of older ones is gone first, then new ones run from the eye. */
const weeps = [{ after: 0.52, seconds: 0.01, set: { fall: 0 } }, { after: 0.55, seconds: 0.05, set: { tears: 1 } }, { after: 0.7, seconds: 2.6, set: { fall: 1 } }];
const trembles = (from, count) => every(from, 0.2, count, (after, i) => [{ after, seconds: 0.18, set: { quiver: i % 2 ? 0.15 : 0.9 } }]);

const mood = (set, more = {}) => ({ set, ...more });
const MOODS = { order: ORDER, of: {
  calm: mood({}),
  happy: mood({ grin: 0.85, squint: 0.45, brows: 0.3, breath: 0.4, nod: -0.12, tip: 0.12, shrug: 0.1, lean: 0.08 }),
  hopeful: mood({ wide: 0.35, brows: 0.55, worry: 0.45, grin: 0.35, water: 0.35, breath: 0.8, nod: -0.25, lean: 0.35, jut: 0.4 }, { pace: 1.3 }),
  proud: mood({ droop: 0.25, grin: 0.4, press: 0.25, brows: 0.2, nod: -0.4, breath: 1, shrug: -0.4, lean: -0.45 }, { pace: 1.4 }),
  curious: mood({ wide: 0.45, brows: 0.45, quirk: 0.75, grin: 0.38, open: 0.06, tip: 0.75, jut: 0.8, lean: 0.4 }),
  surprised: mood({ wide: 1, brows: 1, open: 0.7, round: 0.55, nod: -0.25, breath: 1, shrug: 0.45, lean: -0.4 }, { pace: 0.55 }),
  thinking: mood({ squint: 0.35, knit: 0.6, quirk: 0.45, press: 0.5, smirk: 0.25, tip: -0.45, nod: -0.15, twist: 0.2 }, { pace: 1.2 }),
  worried: mood({ wide: 0.3, slope: 0.6, worry: 0.9, knit: 0.5, frown: 0.45, stretch: 0.35, shrug: 0.45, jut: 0.3, slump: 0.2 }),
  afraid: mood({ wide: 0.95, slope: 0.45, brows: 0.45, worry: 0.9, knit: 0.35, stretch: 0.9, open: 0.25, nod: 0.15, shrug: 1, lean: -0.7, breath: 0.7 }, { pace: 0.6, beats: trembles(1, 10) }),
  sad: mood({ droop: 0.4, slope: 0.85, worry: 1, frown: 1, pout: 0.4, sag: 0.8, nod: 0.6, shrug: -0.7, slump: 0.8 }, { pace: 1.9, beats: [{ after: 2.4, seconds: 0.9, set: { breath: 0.8 } }, { after: 3.4, seconds: 1.6, set: { breath: 0 } }] }),
  hurt: mood({ water: 1, slope: 0.7, squint: 0.35, worry: 1, knit: 0.35, press: 0.85, pout: 0.35, frown: 0.3, nod: 0.12, breath: 0.6, shrug: 0.3 }, { pace: 1.2, beats: trembles(1.3, 14) }),
  crying: mood({ droop: 0.45, squint: 0.6, slope: 1, water: 1, worry: 1, knit: 0.55, frown: 0.7, open: 0.3, stretch: 0.55, sag: 0.4, nod: 0.45, slump: 0.7, fall: 1 }, { pace: 1.1, beats: [...weeps, ...sobs] }),
  relieved: mood({ droop: 0.45, slope: 0.4, brows: 0.35, worry: 0.6, grin: 0.44, open: 0.1, nod: 0.2, tip: 0.3, shrug: -0.9, slump: 0.35 }, { pace: 1.6, beats: [{ after: 0, seconds: 0.45, set: { breath: 1, shrug: 0.5 } }, { after: 0.5, seconds: 1.3, set: { breath: 0, shrug: -0.9 } }, { after: 0.45, seconds: 0.3, set: { droop: 1.9 } }, { after: 2, seconds: 0.5, set: { droop: 0.45 } }] }),
  laughing: mood({ grin: 1, open: 0.85, squint: 0.7, brows: 0.5, nod: -0.4, tip: 0.2, lean: -0.35, shrug: 0.3 }, { pace: 0.75, beats: laughs }),
  angry: mood({ squint: 0.4, slope: -1, brows: -0.8, knit: 1, frown: 0.4, press: 0.8, flare: 1, nod: 0.3, jut: 0.8, shrug: 0.45, lean: 0.55, breath: 0.7 }, { pace: 0.7 }),
  determined: mood({ squint: 0.3, slope: -0.45, brows: -0.45, knit: 0.55, press: 0.6, nod: 0.12, breath: 0.8, shrug: -0.25, lean: 0.35 }),
  tired: mood({ droop: 1.2, slope: 0.5, worry: 0.3, sag: 0.8, frown: 0.25, open: 0.14, nod: 0.45, tip: 0.25, shrug: -0.9, slump: 1 }, { pace: 2.2 }),
  bored: mood({ droop: 0.75, slope: -0.1, press: 0.3, frown: 0.45, sag: 0.3, tip: 0.6, nod: -0.05, shrug: -0.6, slump: 0.6 }, { pace: 1.8 }),
} };
/** A person's moods as a model has them (model3d/moods.js). */
export const moodsOfPerson = () => MOODS;
/** The names of what a person can feel. */
export const PERSON_MOODS = Object.freeze(Object.keys(MOODS.of));
/** Every dial that moods turn, and that of the laughs and the sobs. */
export const PERSON_DIALS = Object.freeze([...ORDER.flatMap((g) => g.dials), 'heave']);
