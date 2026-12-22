/**
 * Reading a 3D scene's intent: who is in it, what stands there, what is said, what they do and where the camera goes.
 * Every problem at once, each named where it is written; a key it does not know is a problem, never skipped.
 *
 * Space: y is up and the floor is y = 0; the front is +z, where the viewer sits, and +x is the viewer's right. `at` is where
 * a thing stands: the middle of its foot. Angles are degrees; `turn` 0 faces the viewer, and a positive one turns to +x.
 */
import { pointOf } from '../shot/fields.js';
import { sceneFrom } from '../shot/scene.js';
import { shotFrom } from '../shot/readShot.js';
import { MOODS } from '../face/moods.js';
import { GESTURES } from '../face/gestures.js';
import { sceneAt } from './things.js';

/** The most a scene may hold: bounds, so no input can make a plan that never ends. */
export const SCENE3D_LIMITS = Object.freeze({ seconds: 600, cast: 12, props: 64, shots: 64, acts: 256, words: 5000, text: 400 });
/** What an act may do: exactly one of these. */
export const ACT_VERBS = Object.freeze(['look', 'mood', 'gesture', 'to', 'turn', 'show', 'glow']);
/** How a shot is reached, how a held one creeps, and how a thing travels. */
export const SHOT_DOS = Object.freeze(['cut', 'fly']), DRIFTS = Object.freeze(['in', 'out', 'left', 'right']), TRAVELS = Object.freeze(['glide', 'hop']);

const INTENT = ['seconds', 'fps', 'frame', 'words', 'cast', 'props', 'look', 'shots', 'acts'];
const CAST = ['name', 'model', 'at', 'height', 'turn', 'speaks', 'head', 'idle', 'colours'], HEAD = ['at', 'r'];
const PROP = ['name', 'model', 'at', 'size', 'turn', 'round', 'glow', 'colours', 'text'], LOOK = ['light', 'colours'];
const SHOT = ['at', 'on', 'from', 'size', 'lens', 'focus', 'do', 'seconds', 'drift', 'follow'], ACT = ['who', 'at', ...ACT_VERBS, 'seconds', 'hand', 'by'], WORD = ['word', 'start', 'end', 'speaker'];
const KEPT = new Set(['camera', 'ahead', 'all']), HEX = /^#[0-9a-f]{6}$/i, FACE = '.face';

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
  const out = {};
  for (const [key, colour] of Object.entries(v).slice(0, 24)) {
    const name = f.name(key, `${at} name`, { most: 32 });
    if (typeof colour !== 'string' || !HEX.test(colour)) f.say(`${at}.${name}`, "must be a colour as six hex digits, such as '#1f6feb'");
    else if (name) out[name] = colour.toLowerCase();
  }
  return out;
}

function nameOf(f, v, at, seen) {
  const name = f.name(v, at);
  if (!name) return null;
  if (KEPT.has(name) || name.endsWith(FACE)) return f.say(at, `is "${name}", which a scene keeps for itself: choose another name`);
  if (seen.has(name)) return f.say(at, `"${name}" is already in the scene: names must differ`);
  seen.add(name);
  return name;
}

function castFrom(f, raw, at, seen) {
  const own = f.object(raw, at, CAST);
  if (!own) return null;
  const head = own.head === undefined ? {} : f.object(own.head, `${at}.head`, HEAD) ?? {}, part = { least: 0, most: 1, above: true };
  return { name: nameOf(f, own.name, `${at}.name`, seen), model: own.model === undefined ? 'robot' : f.name(own.model, `${at}.model`, { most: 40 }),
    at: own.at === undefined ? [0, 0, 0] : pointOf(f, own.at, `${at}.at`), height: own.height === undefined ? 1.6 : f.length(own.height, `${at}.height`, { least: 0, above: true }),
    turn: own.turn === undefined ? 0 : f.number(own.turn, `${at}.turn`, { least: -360, most: 360 }), speaks: flag(f, own.speaks, false, `${at}.speaks`),
    // where the head's middle is, and its radius, as shares of the height: a model draws its head there, and the camera frames it
    head: { at: head.at === undefined ? 0.72 : f.number(head.at, `${at}.head.at`, part), r: head.r === undefined ? 0.24 : f.number(head.r, `${at}.head.r`, part) },
    idle: own.idle === undefined ? 1 : f.number(own.idle, `${at}.idle`, { least: 0, most: 3 }), colours: coloursFrom(f, own.colours, `${at}.colours`) };
}

function propFrom(f, raw, at, seen) {
  const own = f.object(raw, at, PROP);
  if (!own) return null;
  const text = own.text === undefined ? null : typeof own.text === 'string' && own.text.length <= SCENE3D_LIMITS.text ? own.text : f.say(`${at}.text`, `must be text, at most ${SCENE3D_LIMITS.text} characters`);
  return { name: nameOf(f, own.name, `${at}.name`, seen), model: own.model === undefined ? 'box' : f.name(own.model, `${at}.model`, { most: 40 }),
    at: own.at === undefined ? [0, 0, 0] : pointOf(f, own.at, `${at}.at`), size: f.numbers(own.size, `${at}.size`, 3, { least: 0, above: true }, 'three numbers [width, height, depth], above 0'),
    turn: own.turn === undefined ? 0 : f.number(own.turn, `${at}.turn`, { least: -360, most: 360 }), round: flag(f, own.round, own.model === 'ball', `${at}.round`),
    glow: own.glow === undefined ? 0 : f.number(own.glow, `${at}.glow`, { least: 0, most: 1 }), colours: coloursFrom(f, own.colours, `${at}.colours`), text };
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
function actFrom(f, raw, at, { seconds, cast, props }) {
  const own = f.object(raw, at, ACT);
  if (!own) return null;
  const verbs = ACT_VERBS.filter((v) => own[v] !== undefined), who = f.name(own.who, `${at}.who`), actor = cast.find((c) => c.name === who), prop = props.find((p) => p.name === who);
  if (who && !actor && !prop) return f.say(`${at}.who`, `"${who}" is not in the scene (it has ${[...cast, ...props].map((x) => `"${x.name}"`).slice(0, 8).join(', ')})`);
  if (verbs.length !== 1) return f.say(at, `must do exactly one of ${ACT_VERBS.join(', ')}${verbs.length ? `, not ${verbs.join(' and ')}: write two acts` : ''}`);
  const [verb] = verbs, v = own[verb], act = { who, at: timeOf(f, own.at, seconds, `${at}.at`), do: verb };
  if (own.seconds !== undefined) act.seconds = f.number(own.seconds, `${at}.seconds`, { least: 0, most: SCENE3D_LIMITS.seconds, above: true });
  if (own.hand !== undefined) act.hand = oneOf(f, own.hand, ['left', 'right'], `${at}.hand`);
  if (own.by !== undefined) act.by = oneOf(f, own.by, TRAVELS, `${at}.by`);
  if (own.hand !== undefined && verb !== 'gesture') f.say(`${at}.hand`, 'belongs to a gesture');
  if (own.by !== undefined && verb !== 'to') f.say(`${at}.by`, 'says how a thing travels: it belongs to a `to`');
  if (['look', 'mood', 'gesture'].includes(verb) && !actor) return f.say(`${at}.who`, `"${who}" is a prop: only the cast can ${verb === 'look' ? 'look' : `have a ${verb}`}`);
  if (['show', 'glow'].includes(verb) && !prop) return f.say(`${at}.who`, `"${who}" is in the cast: only a prop can ${verb}`);
  if (verb === 'to') act.to = pointOf(f, v, `${at}.to`);
  else if (verb === 'turn') act.to = f.number(v, `${at}.turn`, { least: -720, most: 720 });
  else if (verb === 'show') act.to = flag(f, v, true, `${at}.show`);
  else if (verb === 'glow') act.to = f.number(v, `${at}.glow`, { least: 0, most: 1 });
  else if (verb === 'mood') act.to = oneOf(f, v, Object.keys(MOODS), `${at}.mood`);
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
  const words = Object.fromEntries(['on', 'from', 'size', 'lens', 'focus'].filter((k) => own[k] !== undefined).map((k) => [k, own[k]]));
  const read = scene && shotFrom({ from: 'front', ...words }, scene, f, at), when = timeOf(f, own.at, seconds, `${at}.at`);
  const shot = { at: when, do: own.do === undefined ? null : oneOf(f, own.do, SHOT_DOS, `${at}.do`), ...(read ?? {}), chosen: own.from === undefined, asked: own.do !== undefined };
  if (own.seconds !== undefined) shot.seconds = f.number(own.seconds, `${at}.seconds`, { least: 0, most: SCENE3D_LIMITS.seconds, above: true });
  if (own.seconds !== undefined && own.do === 'cut') f.say(`${at}.seconds`, 'belongs to a fly: a cut takes no time');
  shot.drift = own.drift === undefined ? null : oneOf(f, own.drift, DRIFTS, `${at}.drift`);
  shot.follow = flag(f, own.follow, false, `${at}.follow`);
  if (shot.follow && read && read.on.length !== 1) f.say(`${at}.follow`, 'follows one thing: name one in `on`');
  return shot;
}

/** The intent read into `f`; null when it has a problem. */
export function scene3dFrom(raw, f) {
  const own = f.object(raw, '', INTENT);
  if (!own) return null;
  const L = SCENE3D_LIMITS, seen = new Set(), seconds = f.number(own.seconds, 'seconds', { least: 0, most: L.seconds, above: true });
  const fps = own.fps === undefined ? 30 : f.number(own.fps, 'fps', { least: 1, most: 120 }), frame = own.frame === undefined ? [1600, 900] : f.numbers(own.frame, 'frame', 2, { least: 1, most: 65536 }, 'two numbers [width, height], in pixels');
  const cast = listOf(f, own.cast, L.cast, 'cast', (c, at) => castFrom(f, c, at, seen)), props = listOf(f, own.props, L.props, 'props', (p, at) => propFrom(f, p, at, seen));
  const words = listOf(f, own.words, L.words, 'words', (w, at) => wordFrom3d(f, w, at)), look = own.look === undefined ? {} : f.object(own.look, 'look', LOOK) ?? {};
  if (!cast.length && !props.length) f.say('cast', 'and props are both empty: a scene needs something in it');
  if (cast.filter((c) => c.speaks === true).length > 1) f.say('cast', 'has more than one that speaks: give each word its speaker instead');
  const acts = listOf(f, own.acts, L.acts, 'acts', (a, at) => actFrom(f, a, at, { seconds, cast, props }));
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
  return { seconds, fps, frame, words: words.sort((a, b) => a.start - b.start || a.end - b.end), cast, props, look: { light: look.light === undefined ? 'studio' : f.name(look.light, 'look.light', { most: 40 }), colours: coloursFrom(f, look.colours, 'look.colours') },
    shots: shots.map((s, i) => ({ ...s, do: s.do ?? (i ? 'fly' : 'cut') })), acts: acts.sort(byTime) };
}
