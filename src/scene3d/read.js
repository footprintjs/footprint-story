/**
 * Reading a 3D scene's intent: who is in it, what stands there, what is said, what they do and where the camera goes.
 * Every problem at once, each named where it is written; a key it does not know is a problem, never skipped.
 *
 * Space: y is up and the floor is y = 0; the front is +z, where the viewer sits, and +x is the viewer's right. `at` is where
 * a thing stands: the middle of its foot. Angles are degrees; `turn` 0 faces the viewer, and a positive one turns to +x.
 */
import { pointOf, saidName } from '../shot/fields.js';
import { sceneFrom } from '../shot/scene.js';
import { shotFrom } from '../shot/readShot.js';
import { MOODS } from '../face/moods.js';
import { GESTURES } from '../face/gestures.js';
import { modelFrom, stretchOf } from '../model3d/model.js';
import { colourOf } from '../model3d/parts.js';
import { moodsOf, turnsIn } from './feel.js';
import { checkKnown, isInWords, placeFrom } from './spot.js';
import { bodyOf, isFace, sceneAt } from './things.js';

/** The most a scene may hold: bounds, so no input can make a plan that never ends. */
export const SCENE3D_LIMITS = Object.freeze({ seconds: 600, cast: 12, props: 64, shots: 64, acts: 1000, words: 5000, text: 400, models: 32, lights: 32, turns: 20000 });
/** What an act may do: exactly one of these. */
export const ACT_VERBS = Object.freeze(['look', 'mood', 'gesture', 'to', 'turn', 'tilt', 'set', 'show', 'glow']);
/** How a shot is reached, how a held one creeps, and how a thing travels. */
export const SHOT_DOS = Object.freeze(['cut', 'fly']), DRIFTS = Object.freeze(['in', 'out', 'left', 'right']), TRAVELS = Object.freeze(['glide', 'hop', 'leap', 'walk']);
/** What a light may be: a soft panel, a bulb, a lamp with a cone, or the sun. */
export const LIGHTS_3D = Object.freeze(['panel', 'bulb', 'spot', 'sun']);

const INTENT = ['seconds', 'fps', 'frame', 'words', 'models', 'cast', 'props', 'look', 'shots', 'acts'];
const CAST = ['name', 'model', 'at', 'height', 'turn', 'speaks', 'tilt', 'head', 'idle', 'set', 'colours'], HEAD = ['at', 'r'];
const PROP = ['name', 'model', 'at', 'size', 'turn', 'tilt', 'round', 'glow', 'set', 'colours', 'text'], LOOK = ['light', 'colours', 'lights', 'sky', 'bright', 'wind'], WIND = ['way', 'gusts'];
const LIGHT = ['kind', 'at', 'to', 'size', 'power', 'colour', 'cone', 'shadow'];
const SHOT = ['at', 'on', 'from', 'size', 'place', 'lens', 'focus', 'blur', 'do', 'seconds', 'drift', 'follow'], ACT = ['who', 'at', ...ACT_VERBS, 'seconds', 'hand', 'by', 'high', 'much'], WORD = ['word', 'start', 'end', 'speaker'];
const PLAIN = ['robot', 'box', 'ball'];
const KEPT = new Set(['camera', 'ahead', 'all', '__proto__']), HEX = /^#[0-9a-f]{6}$/i, MOST_COLOURS = 24;
/** The shortest a change or a flight may take, in seconds: less is no time at all to the maths. */
const LEAST_SECONDS = 1e-3;

const oneOf = (f, v, words, at) => (typeof v === 'string' && words.includes(v) ? v : f.say(at, `must be ${words.map((w) => `'${w}'`).join(' or ')}`));
const flag = (f, v, otherwise, at) => (v === undefined ? otherwise : typeof v === 'boolean' ? v : f.say(at, 'must be true or false'));
const listOf = (f, v, most, at, each) => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) return f.say(at, 'must be a list') ?? [];
  if (v.length > most) return f.say(at, `has ${v.length}, and ${most} is the most`) ?? [];
  return v.map((one, i) => each(one, `${at}[${i}]`)).filter(Boolean);
};
/** Colours by the part's name; which parts a model has is the renderer's to say. */
function coloursFrom(f, v, at) {
  if (v === undefined) return {};
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return f.say(at, "must be colours by name, such as {body: '#f4f4f0'}");
  const out = {}, entries = Object.entries(v);
  if (entries.length > MOST_COLOURS) return f.say(at, `has ${entries.length} colours, and ${MOST_COLOURS} is the most`) ?? out;
  for (const [key, colour] of entries) {
    const name = f.name(key, `${at} name`, { most: 32 });
    if (typeof colour !== 'string' || !HEX.test(colour)) f.say(`${at}.${name}`, "must be a colour as six hex digits, such as '#1f6feb'");
    else if (name) out[name] = colour.toLowerCase();
  }
  return out;
}

function nameOf(f, v, at, seen) {
  const name = f.name(v, at);
  if (!name) return null;
  if (KEPT.has(name) || isFace(name)) return f.say(at, `is "${name}", which a scene keeps for itself: choose another name`);
  if (seen.has(name)) return f.say(at, `"${name}" is already in the scene: names must differ`);
  seen.add(name);
  return name;
}

/** The dials a thing starts with: its model's own, and what the scene says otherwise. */
function dialsOf(f, raw, model, at) {
  const out = { ...(model?.dials ?? {}) };
  if (raw === undefined) return out;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return f.say(at, 'must be dials by name, such as {open: 1}') ?? out;
  for (const [dial, v] of Object.entries(raw)) {
    if (!model) f.say(`${at}.${dial.slice(0, 48)}`, 'turns a dial, and this thing has no model of its own in `models`');
    else if (!Object.hasOwn(model.dials, dial)) f.say(`${at}.${dial.slice(0, 48)}`, `is not a dial of its model (it has ${Object.keys(model.dials).slice(0, 12).join(', ') || 'none'})`);
    else out[dial] = f.number(v, `${at}.${dial}`, { least: -1000, most: 1000 });
  }
  return out;
}

/** The legs a planner walks a body on, in the scene's units: how high its hip and its ankle are, how long a leg is, how far a foot stands from under its hip, and the dial that folds them away. */
function legsOf({ body, unit }) {
  if (!body?.legs) return null;
  const { at, long, foot } = body.legs;
  return { hip: at[1] * unit, ankle: foot[1] * unit, long: (long[0] + long[1]) * unit, apart: Math.hypot(foot[0] - at[0], foot[2] - at[2]) * unit, folds: body.folds };
}
/** The legs of a body whose model the scene does not bring, as shares of its height. */
const USUAL_LEGS = Object.freeze({ hip: 0.5, ankle: 0.05, long: 0.46, apart: 0, folds: null });
const grown = (legs, k) => ({ hip: legs.hip * k, ankle: legs.ankle * k, long: legs.long * k, apart: legs.apart * k, folds: legs.folds });

/** The parts from the model down to one of them, each in the one before it, and no more of each than where it goes. */
function wayTo(nodes, node) {
  const way = [];
  for (let i = node; i >= 0; i = nodes[i].parent) { const { m, at, turn, grow, moves } = nodes[i]; way.unshift(m ? { m } : { at, turn, grow, show: 1, moves: moves.map((v) => ({ ...v, show: null, hole: null })) }); }
  return way.map((n, i) => ({ ...n, parent: i - 1 }));
}
/** Where a body's face is, as shares of its height, when its model says; the camera frames it. `on` is what its model's dials move it with: {way, at, unit}, `unit` a height's share of the model's own unit. */
const faceOf = ({ body, unit, size, nodes }) => body?.face && { at: body.face.at * unit / size[1], r: body.face.r * unit / size[1], on: body.face.on && { way: wayTo(nodes, body.face.on.node), at: body.face.on.at, unit: unit / size[1] } };

/** The models a list of things names, as written; `otherwise` is the one a thing that names none takes. */
const namedIn = (list, most, otherwise) => (Array.isArray(list) ? list.slice(0, most).map((x) => (x?.model === undefined ? otherwise : x.model)) : []);

/** What a planner needs to know of each model its things name (`named`): how big it is, its dials, how its arms hang and its legs. The drawing itself stays out of the plan. `known` are the
 *  names of all it was given, but for `__proto__`, which is no name: what is kept under it is lost. WHY only those named: a film has one lot of models for all its scenes, and what one scene does not use is not its to read, to count or to be changed by. */
function modelsFrom(f, raw, named) {
  if (raw === undefined) return { models: {}, known: [] };
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) { f.say('models', 'must be models by name'); return { models: {}, known: [] }; }
  const known = Object.keys(raw).filter((key) => key !== '__proto__'), used = known.filter((key) => named.has(key)), models = {};
  if (used.length > SCENE3D_LIMITS.models) f.say('models', `has ${used.length} that its cast and props name, and ${SCENE3D_LIMITS.models} is the most`);
  for (const key of used.slice(0, SCENE3D_LIMITS.models)) {
    const at = `models.${saidName(key)}`, name = f.name(key, at, { most: 40 }), model = name && modelFrom(raw[key], f, at);
    if (model) models[name] = { size: model.size, middle: model.middle, pivot: model.pivot.map((v) => v * model.unit), dials: model.dials, rest: model.body?.arms?.rest ?? null, legs: legsOf(model), moods: model.moods, face: faceOf(model) };
  }
  return { models, known };
}

/** The model a thing names. WHY refused when the scene brings its models and this is not one: a slip in a name would be drawn as a plain block. */
function modelNamed(f, v, otherwise, at, known) {
  const name = v === undefined ? otherwise : f.name(v, at, { most: 40 });
  if (name && known.length && !known.includes(name) && !PLAIN.includes(name)) f.say(at, `"${name}" is not one of the scene's models (${known.slice(0, 8).map((k) => `"${saidName(k)}"`).join(', ')})`);
  return name;
}

/** Where a thing begins: {at}, or {at, spot} for a place in words, which moves.js finds; until then it stands in the middle. */
function beginsFrom(f, v, at, own) {
  const place = v === undefined ? [0, 0, 0] : placeFrom(f, v, at);
  if (!isInWords(place)) return { at: place };
  if (own.turn !== undefined && place.on !== undefined && place.side !== 'top') f.say(at.replace(/at$/, 'turn'), `is told from what it is on, and on its ${place.side} a thing faces out from it: leave \`turn\` out`);
  return { at: [0, 0, 0], spot: place };
}

function castFrom(f, raw, at, seen, { models, known }) {
  const own = f.object(raw, at, CAST);
  if (!own) return null;
  const model = typeof own.model === 'string' && Object.hasOwn(models, own.model) ? models[own.model] : null;
  const head = own.head === undefined ? {} : f.object(own.head, `${at}.head`, HEAD) ?? {}, part = { least: 0, most: 1, above: true };
  const height = own.height === undefined ? model?.size[1] ?? 1.6 : f.length(own.height, `${at}.height`, { least: 0, above: true });
  return { name: nameOf(f, own.name, `${at}.name`, seen), model: modelNamed(f, own.model, 'robot', `${at}.model`, known),
    ...beginsFrom(f, own.at, `${at}.at`, own), height, pivot: model ? model.pivot.map((v) => v * height / model.size[1]) : [0, height / 2, 0],
    turn: own.turn === undefined ? 0 : f.number(own.turn, `${at}.turn`, { least: -360, most: 360 }), tilt: own.tilt === undefined ? 0 : f.number(own.tilt, `${at}.tilt`, { least: -360, most: 360 }), speaks: flag(f, own.speaks, false, `${at}.speaks`),
    // where the head's middle is, and its radius, as shares of the height: a model draws its head there, and the camera frames it
    head: { at: head.at === undefined ? model?.face?.at ?? 0.72 : f.number(head.at, `${at}.head.at`, part), r: head.r === undefined ? model?.face?.r ?? 0.24 : f.number(head.r, `${at}.head.r`, part), ...(head.at === undefined && model?.face?.on ? { on: model.face.on } : {}) },
    idle: own.idle === undefined ? 1 : f.number(own.idle, `${at}.idle`, { least: 0, most: 3 }), dials: dialsOf(f, own.set, model, `${at}.set`), rest: model?.rest ?? null, legs: model ? model.legs && grown(model.legs, height / model.size[1]) : grown(USUAL_LEGS, height), colours: coloursFrom(f, own.colours, `${at}.colours`) };
}

/** A prop's box in its own space: how big, where its middle is, and what it tips about. Its model's, stretched to the size asked for. */
function boxFrom(size, model) {
  if (!size) return { size, middle: null, pivot: null };
  if (!model) return { size, middle: [0, size[1] / 2, 0], pivot: [0, size[1] / 2, 0] };
  const grow = stretchOf(size, model.size);
  return { size: size.map((v, i) => (grow[i] === 1 ? model.size[i] : v)), middle: model.middle.map((v, i) => v * grow[i]), pivot: model.pivot.map((v, i) => v * grow[i]) };
}

function propFrom(f, raw, at, seen, { models, known }) {
  const own = f.object(raw, at, PROP);
  if (!own) return null;
  const model = typeof own.model === 'string' && Object.hasOwn(models, own.model) ? models[own.model] : null;
  const text = own.text === undefined ? null : typeof own.text === 'string' && own.text.length <= SCENE3D_LIMITS.text ? own.text : f.say(`${at}.text`, `must be text, at most ${SCENE3D_LIMITS.text} characters`);
  const asked = own.size === undefined && model ? model.size : f.numbers(own.size, `${at}.size`, 3, { least: 0, above: true }, 'three numbers [width, height, depth], above 0');
  return { name: nameOf(f, own.name, `${at}.name`, seen), model: modelNamed(f, own.model, 'box', `${at}.model`, known),
    ...beginsFrom(f, own.at, `${at}.at`, own), ...boxFrom(asked, model),
    turn: own.turn === undefined ? 0 : f.number(own.turn, `${at}.turn`, { least: -360, most: 360 }), tilt: own.tilt === undefined ? 0 : f.number(own.tilt, `${at}.tilt`, { least: -360, most: 360 }), round: flag(f, own.round, own.model === 'ball', `${at}.round`),
    glow: own.glow === undefined ? 0 : f.number(own.glow, `${at}.glow`, { least: 0, most: 1 }), dials: dialsOf(f, own.set, model, `${at}.set`), colours: coloursFrom(f, own.colours, `${at}.colours`), text };
}

const timeOf = (f, v, seconds, at) => f.number(v, at, { least: 0, most: seconds ?? SCENE3D_LIMITS.seconds });

/** A word may run past the scene's end (a voice's timings are the whole film's), never past the longest scene. */
function wordFrom3d(f, raw, at) {
  const own = f.object(raw, at, WORD);
  if (!own) return null;
  const word = f.name(own.word, `${at}.word`, { most: 120 }), start = timeOf(f, own.start, null, `${at}.start`), end = timeOf(f, own.end, null, `${at}.end`);
  if (start !== null && end !== null && end < start) f.say(`${at}.end`, 'is before its start');
  return { word, start, end, speaker: own.speaker === undefined ? null : f.name(own.speaker, `${at}.speaker`) };
}

/** One act, its verb and what the verb takes: {who, at, do, …}. */
function actFrom(f, raw, at, { seconds, cast, props, models }) {
  const own = f.object(raw, at, ACT);
  if (!own) return null;
  const verbs = ACT_VERBS.filter((v) => own[v] !== undefined), who = f.name(own.who, `${at}.who`), actor = cast.find((c) => c.name === who), prop = props.find((p) => p.name === who);
  if (who && !actor && !prop) return f.say(`${at}.who`, `"${who}" is not in the scene (it has ${[...cast, ...props].map((x) => `"${x.name}"`).slice(0, 8).join(', ')})`);
  if (!who) return null;
  if (verbs.length !== 1) return f.say(at, `must do exactly one of ${ACT_VERBS.join(', ')}${verbs.length ? `, not ${verbs.join(' and ')}: write two acts` : ''}`);
  const [verb] = verbs, v = own[verb], act = { who, at: timeOf(f, own.at, seconds, `${at}.at`), do: verb };
  if (own.seconds !== undefined) act.seconds = f.number(own.seconds, `${at}.seconds`, { least: LEAST_SECONDS, most: SCENE3D_LIMITS.seconds });
  if (own.hand !== undefined) act.hand = oneOf(f, own.hand, ['left', 'right'], `${at}.hand`);
  if (own.by !== undefined) act.by = oneOf(f, own.by, TRAVELS, `${at}.by`);
  if (own.hand !== undefined && verb !== 'gesture') f.say(`${at}.hand`, 'belongs to a gesture');
  if (own.by !== undefined && verb !== 'to') f.say(`${at}.by`, 'says how a thing travels: it belongs to a `to`');
  if (act.by === 'walk' && verb === 'to' && !actor) f.say(`${at}.by`, `"${who}" is a prop: only the cast can walk`);
  if (act.by === 'walk' && actor && !actor.legs) f.say(`${at}.by`, `"${who}" has no legs to walk on: give its model \`body: {legs}\`, or say how else it goes (${TRAVELS.filter((x) => x !== 'walk').map((x) => `'${x}'`).join(', ')})`);
  else if (act.by === 'walk' && actor && !(actor.legs.hip > actor.legs.ankle * 1.01 && actor.legs.hip > 0)) f.say(`${at}.by`, `"${who}" cannot walk: its legs start no higher than its ankles. Put its model's body.legs.at above its body.legs.foot`);
  if (own.high !== undefined) { act.high = f.number(own.high, `${at}.high`, { least: 0, above: true }); if (own.by !== 'leap') f.say(`${at}.high`, 'is how high a leap goes: it belongs to `by: \'leap\'`'); }
  if (own.much !== undefined) { act.much = f.number(own.much, `${at}.much`, { least: 0, most: 1 }); if (verb !== 'mood') f.say(`${at}.much`, 'is how much of a mood is shown: it belongs to a `mood`'); else if (actor && !moodsOf(models, actor)) f.say(`${at}.much`, `is for a model with moods of its own, and "${who}"'s has none`); }
  if (['look', 'mood', 'gesture'].includes(verb) && !actor) return f.say(`${at}.who`, `"${who}" is a prop: only the cast can ${verb === 'look' ? 'look' : `have a ${verb}`}`);
  if (['show', 'glow'].includes(verb) && !prop) return f.say(`${at}.who`, `"${who}" is in the cast: only a prop can ${verb}`);
  if (verb === 'to') act.to = placeFrom(f, v, `${at}.to`);
  else if (verb === 'turn' || verb === 'tilt') act.to = f.number(v, `${at}.${verb}`, { least: -720, most: 720 });
  else if (verb === 'set') { const has = (actor ?? prop).dials, to = dialsOf(f, v, Object.keys(has).length ? { dials: has } : null, `${at}.set`); act.to = Object.fromEntries(Object.keys(v ?? {}).filter((k) => Object.hasOwn(has, k)).map((k) => [k, to[k]])); if (!Object.keys(act.to).length) f.say(`${at}.set`, 'turns no dial: name one, such as {open: 1}'); }
  else if (verb === 'show') act.to = flag(f, v, true, `${at}.show`);
  else if (verb === 'glow') act.to = f.number(v, `${at}.glow`, { least: 0, most: 1 });
  else if (verb === 'mood') act.to = oneOf(f, v, Object.keys(moodsOf(models, actor)?.of ?? MOODS), `${at}.mood`);
  else if (verb === 'gesture') act.to = oneOf(f, v, Object.keys(GESTURES), `${at}.gesture`);
  else if (Array.isArray(v)) act.to = pointOf(f, v, `${at}.look`);
  else {
    act.to = f.name(v, `${at}.look`);
    if (act.to === who) f.say(`${at}.look`, 'is itself: name something else, a point, the camera, or ahead');
    else if (act.to && act.to !== 'camera' && act.to !== 'ahead' && ![...cast, ...props].some((x) => x.name === act.to)) f.say(`${at}.look`, `"${act.to}" is not in the scene: name a thing, a point [x, y, z], 'camera' or 'ahead'`);
  }
  return act;
}

/** One shot: the camera words read by the shot door's own reader, so a view means the same thing here. */
function shotFrom3d(f, raw, at, { seconds, scene }) {
  const own = f.object(raw, at, SHOT);
  if (!own) return null;
  const words = Object.fromEntries(['on', 'from', 'size', 'place', 'lens', 'focus', 'blur'].filter((k) => own[k] !== undefined).map((k) => [k, own[k]]));
  const read = scene && shotFrom({ from: 'front', ...words }, scene, f, at), when = timeOf(f, own.at, seconds, `${at}.at`);
  const shot = { at: when, do: own.do === undefined ? null : oneOf(f, own.do, SHOT_DOS, `${at}.do`), ...(read ?? {}), chosen: own.from === undefined, asked: own.do !== undefined };
  if (own.seconds !== undefined) shot.seconds = f.number(own.seconds, `${at}.seconds`, { least: LEAST_SECONDS, most: SCENE3D_LIMITS.seconds });
  if (own.seconds !== undefined && own.do === 'cut') f.say(`${at}.seconds`, 'belongs to a fly: a cut takes no time');
  shot.drift = own.drift === undefined ? null : oneOf(f, own.drift, DRIFTS, `${at}.drift`);
  // a body has its face with it: named beside it, the face is no second subject, and neither hides the other
  if (read) shot.on = read.on.filter((n) => !isFace(n) || !read.on.includes(bodyOf(n)));
  shot.follow = flag(f, own.follow, false, `${at}.follow`);
  if (shot.follow && read && shot.on.length !== 1) f.say(`${at}.follow`, 'follows one thing: name one in `on`');
  return shot;
}

/** One light: {kind, at, to, size, power, colour, cone, shadow}. Power is watts where one unit is a metre, so it grows with the square of the scene. WHY a light may throw no shadow:
 *  shadows are most of what a picture costs, and nobody misses those of a small lamp in a room that others light. */
function lightFrom(f, raw, at) {
  const own = f.object(raw, at, LIGHT);
  if (!own) return null;
  return { kind: own.kind === undefined ? 'panel' : oneOf(f, own.kind, LIGHTS_3D, `${at}.kind`), at: pointOf(f, own.at, `${at}.at`), to: own.to === undefined ? [0, 0, 0] : pointOf(f, own.to, `${at}.to`),
    size: own.size === undefined ? 1 : f.number(own.size, `${at}.size`, { least: 0, above: true }), power: f.number(own.power, `${at}.power`, { least: 0 }), colour: own.colour === undefined ? '#ffffff' : colourOf(f, own.colour, `${at}.colour`), cone: own.cone === undefined ? 45 : f.number(own.cone, `${at}.cone`, { least: 1, most: 180 }), shadow: flag(f, own.shadow, true, `${at}.shadow`) };
}

/** The air: which way it goes and how fast, in the scene's units a second, and how much it comes and goes. Still when nobody says. */
function windFrom(f, raw) {
  const own = raw === undefined ? {} : Array.isArray(raw) ? { way: raw } : f.object(raw, 'look.wind', WIND) ?? {};
  return { way: own.way === undefined ? [0, 0, 0] : f.numbers(own.way, 'look.wind', 3, { least: -1000, most: 1000 }, 'a way [x, y, z], in units a second'), gusts: own.gusts === undefined ? 0.5 : f.number(own.gusts, 'look.wind.gusts', { least: 0, most: 1 }) };
}

/** The intent read into `f`; null when it has a problem. */
export function scene3dFrom(raw, f) {
  const own = f.object(raw, '', INTENT);
  if (!own) return null;
  const L = SCENE3D_LIMITS, seen = new Set(), seconds = f.number(own.seconds, 'seconds', { least: 0, most: L.seconds, above: true });
  const fps = own.fps === undefined ? 30 : f.number(own.fps, 'fps', { least: 1, most: 120 }), frame = own.frame === undefined ? [1600, 900] : f.numbers(own.frame, 'frame', 2, { least: 1, most: 65536 }, 'two numbers [width, height], in pixels');
  const drawings = modelsFrom(f, own.models, new Set([...namedIn(own.cast, L.cast, 'robot'), ...namedIn(own.props, L.props, 'box')])), { models } = drawings;
  const cast = listOf(f, own.cast, L.cast, 'cast', (c, at) => castFrom(f, c, at, seen, drawings)), props = listOf(f, own.props, L.props, 'props', (p, at) => propFrom(f, p, at, seen, drawings));
  const words = listOf(f, own.words, L.words, 'words', (w, at) => wordFrom3d(f, w, at)), look = own.look === undefined ? {} : f.object(own.look, 'look', LOOK) ?? {};
  if (!cast.length && !props.length) f.say('cast', 'and props are both empty: a scene needs something in it');
  if (cast.filter((c) => c.speaks === true).length > 1) f.say('cast', 'has more than one that speaks: give each word its speaker instead');
  const acts = listOf(f, own.acts, L.acts, 'acts', (a, at) => actFrom(f, a, at, { seconds, cast, props, models }));
  const turns = cast.reduce((n, c) => n + (moodsOf(models, c) ? turnsIn(acts.filter((a) => a.who === c.name), moodsOf(models, c)) : 0), 0);
  if (turns > L.turns) f.say('acts', `have moods that turn ${turns} dials in all, and ${L.turns} is the most`);
  const names = [...cast, ...props].map((x) => x.name);
  for (const { name, spot } of [...cast, ...props]) if (spot) checkKnown(f, spot, name, names);
  for (const a of acts) if (a.do === 'to' && isInWords(a.to)) checkKnown(f, a.to, a.who, names);
  // the shots' names are read against the scene, so only once the scene itself can be read
  const scene = f.problems.length ? null : sceneFrom(sceneAt({ cast, props }, null, 0, null), f, 'scene');
  if (!Array.isArray(own.shots) || !own.shots.length) f.say('shots', 'must be a list with at least one shot: {at: 0, on: a name}');
  const shots = Array.isArray(own.shots) ? listOf(f, own.shots, L.shots, 'shots', (s, at) => shotFrom3d(f, s, at, { seconds, scene })) : [];
  shots.forEach((s, i) => {
    if (i === 0 && s.at !== 0 && s.at !== null) f.say('shots[0].at', 'must be 0: the film needs a camera from its first frame');
    if (i && s.at !== null && s.at <= shots[i - 1].at) f.say(`shots[${i}].at`, `is ${s.at}, at or before the shot before it (${shots[i - 1].at}): list them in time order`);
  });
  if (shots[0]?.do === 'fly') f.say('shots[0].do', 'is a fly, and there is no view before it to fly from');
  if (f.problems.length) return null;
  const byTime = (a, b) => a.at - b.at;
  return { seconds, fps, frame, words: words.sort((a, b) => a.start - b.start || a.end - b.end), models, cast, props, look: { light: look.light === undefined ? 'studio' : f.name(look.light, 'look.light', { most: 40 }), colours: coloursFrom(f, look.colours, 'look.colours'),
      lights: look.lights === undefined ? null : listOf(f, look.lights, L.lights, 'look.lights', (l, at) => lightFrom(f, l, at)), sky: look.sky === undefined ? null : colourOf(f, look.sky, 'look.sky'), bright: look.bright === undefined ? 0 : f.number(look.bright, 'look.bright', { least: -10, most: 10 }), wind: windFrom(f, look.wind) },
    shots: shots.map((s, i) => ({ ...s, do: s.do ?? (i ? 'fly' : 'cut') })), acts: acts.sort(byTime) };
}
