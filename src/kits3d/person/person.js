/**
 * A person who can act, as a model: about 1.6 m tall, plain on purpose. Colours and hair are the author's; so is everything else, for what comes back is data like any model.
 */
import { between, own, told } from '../shape.js';
import { NECK, figure, onBack, onHead } from './body.js';
import { brows } from './brows.js';
import { eyes } from './eyes.js';
import { faceShapes, layingOn } from './face.js';
import { HAIR } from './hair.js';
import { PERSON_DIALS, moodsOfPerson } from './moods.js';
import { mouth } from './mouth.js';
import { tears } from './tears.js';

/** What a person's colours are when nobody says. The lips' own is worked out from the skin. */
const COLOURS = Object.freeze({ skin: '#c98f6b', hair: '#4a3226', eyes: '#5b4030', lips: null, top: '#5f86a6', bottom: '#3d4657', shoes: '#e8e2d6' });
const HEX = /^#[0-9a-f]{6}$/i, OPTIONS = ['hair', 'colours'];

function read(options) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) throw new TypeError(`person takes an object with ${OPTIONS.join(' and ')}`);
  for (const k of Object.keys(options)) if (!OPTIONS.includes(k)) throw new TypeError(`person has no "${k.slice(0, 40)}": it takes ${OPTIONS.join(' and ')}`);
  const { hair = 'short', colours = {} } = options;
  if (typeof hair !== 'string' || !Object.hasOwn(HAIR, hair)) throw new TypeError(`a person's hair must be one of ${Object.keys(HAIR).join(', ')}`);
  if (colours === null || typeof colours !== 'object' || Array.isArray(colours)) throw new TypeError(`a person's colours are by name: ${Object.keys(COLOURS).join(', ')}`);
  const given = { ...colours };
  for (const [k, v] of Object.entries(given)) if (!Object.hasOwn(COLOURS, k) || typeof v !== 'string' || !HEX.test(v)) throw new TypeError(`a person's colours are ${Object.keys(COLOURS).join(', ')}, each six hex digits such as '#5f86a6': "${k.slice(0, 40)}" is not`);
  const all = { ...COLOURS, ...given };
  return { hair, colours: { ...all, lips: all.lips ?? between(all.skin, '#8a2230', 0.5) } };
}

/** WHY tints are worked out from the skin: a cheek, a lid and a wet line are that skin, warmer, darker or lit. */
const paintsOf = (c) => ({
  skin: { colour: c.skin, rough: 0.55, soft: 0.35 }, blush: { colour: between(c.skin, '#c03a2a', 0.18), rough: 0.55, soft: 0.4 }, lid: { colour: between(c.skin, '#b0644c', 0.12), rough: 0.55 }, lip: { colour: c.lips, rough: 0.42, soft: 0.3 },
  white: { colour: '#f4efe8', rough: 0.14 }, iris: { colour: c.eyes, rough: 0.1 }, pupil: { colour: '#0d0706', rough: 0.05 }, glint: { colour: '#ffffff', glow: 2.5 }, lash: { colour: between(c.hair, '#0a0605', 0.7), rough: 0.6 }, brow: { colour: between(c.hair, '#0a0605', 0.25), rough: 0.7 },
  inside: { colour: '#1a0606', rough: 1 }, teeth: { colour: '#f7f1e6', rough: 0.25 }, hair: { colour: c.hair, rough: 0.5 }, wet: { colour: '#cfdde2', rough: 0.03, glow: 0.05 }, streak: { colour: between(c.skin, '#ffffff', 0.1), rough: 0.04 },
  top: { colour: c.top, rough: 0.95, fuzz: 0.5 }, rib: { colour: between(c.top, '#000000', 0.12), rough: 0.95, fuzz: 0.5 }, bottom: { colour: c.bottom, rough: 0.9 }, shoes: { colour: c.shoes, rough: 0.6 }, sole: { colour: between(c.shoes, '#ffffff', 0.6), rough: 0.7 },
});

/** What lies on every face, the same for all but its paints. WHY it is kept: the face is made once for each dial to be felt for, which takes nearly half a second. */
let kept;
const faceParts = (dials) => { if (!kept) { const on = layingOn(dials); kept = [...eyes(), brows(on), ...mouth(on), ...tears(on)]; } return kept; };

/** A person: {unit, paints, dials, body, moods, parts}. `hair` is one of PERSON_HAIR; `colours` are of skin, hair, eyes, lips, top, bottom and shoes. */
export function person(options = {}) {
  const { hair, colours } = read(options), dials = Object.fromEntries(PERSON_DIALS.map((d) => [d, 0])), face = faceShapes(), locks = HAIR[hair](), { body, parts } = figure();
  return own({ unit: 0.01, paints: paintsOf(colours), dials, body, moods: moodsOfPerson(), parts: [
    ...parts,
    { melt: face.melt, fine: face.fine, skin: [onBack([onHead(face.head), { at: NECK, parts: face.neck }])] },
    onBack([onHead(faceParts(dials))]),
    ...(locks.length ? [{ melt: 1.6, fine: 110, skin: [onBack([onHead(locks.map((p) => ({ ...p, paint: 'hair' })))])] }] : []),
  ].map(told) });
}
/** The hair a person can have. */
export const PERSON_HAIR = Object.freeze(Object.keys(HAIR));
