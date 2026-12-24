/**
 * Reading how a model shows what it feels: which of its dials each mood turns, and the order a change goes through the body in.
 *
 *   moods: {
 *     order: [{dials: ['wide', 'droop'], after: 0, seconds: 0.2}, {dials: ['nod'], after: 0.2, seconds: 0.5}],
 *     of: {hopeful: {set: {wide: 0.6, nod: -0.1}, pace?: 1, beats?: [{after, seconds, set}]}},
 *   }
 *
 * WHY an order: a face that changes all at once is a mask being swapped. Eyes go first, then the brows and the mouth, then the head, and the shoulders and the back after it.
 */
const SPEC = ['order', 'of'], GROUP = ['dials', 'after', 'seconds'], MOOD = ['set', 'pace', 'beats'], BEAT = ['after', 'seconds', 'set'];
/** The most groups, moods, beats of one mood, and turns of a dial that one mood may come to, its beats' among them. */
export const MOOD_LIMITS = Object.freeze({ groups: 24, moods: 64, beats: 64, turns: 512 });
/** What a mood lasts and starts at the most, in seconds, and how long a dial takes that no group has. */
const LATE = { least: 0, most: 20 }, TAKES = { least: 0.01, most: 20 }, USUAL = Object.freeze({ after: 0, seconds: 0.35 });
/** The mood every body has: each dial where it rests. */
export const CALM = 'calm';

const listOf = (f, raw, most, at, one) => (Array.isArray(raw) && raw.length <= most ? raw.map((x, i) => one(x, `${at}[${i}]`)) : f.say(at, `must be a list of at most ${most}`) ?? []);

/** Dials and where each goes: {name: number}. */
function setFrom(f, raw, at, dials) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return f.say(at, 'must be dials by name, such as {open: 1}') ?? {};
  return Object.fromEntries(Object.entries(raw).flatMap(([name, v]) => (Object.hasOwn(dials, name) ? [[name, f.number(v, `${at}.${name}`, { least: -1000, most: 1000 })]] : (f.say(`${at}.${name}`.slice(0, 200), `is not a dial of this model (${Object.keys(dials).slice(0, 12).join(', ')})`), []))));
}

function groupFrom(f, raw, at, dials, seen) {
  const own = f.object(raw, at, GROUP);
  if (!own) return null;
  const names = listOf(f, own.dials, 64, `${at}.dials`, (d, here) => {
    if (typeof d !== 'string' || !Object.hasOwn(dials, d)) return f.say(here, `must be a dial of this model (${Object.keys(dials).slice(0, 12).join(', ')})`);
    if (seen.has(d)) return f.say(here, `"${d}" is in two groups: a dial goes once`);
    seen.add(d);
    return d;
  });
  return { dials: names, after: own.after === undefined ? 0 : f.number(own.after, `${at}.after`, LATE), seconds: own.seconds === undefined ? USUAL.seconds : f.number(own.seconds, `${at}.seconds`, TAKES) };
}

function moodFrom(f, raw, at, dials) {
  const own = f.object(raw, at, MOOD);
  if (!own) return null;
  const beats = own.beats === undefined ? [] : listOf(f, own.beats, MOOD_LIMITS.beats, `${at}.beats`, (b, here) => {
    const beat = f.object(b, here, BEAT);
    return beat && { after: f.number(beat.after, `${here}.after`, LATE), seconds: f.number(beat.seconds, `${here}.seconds`, TAKES), set: setFrom(f, beat.set, `${here}.set`, dials) };
  });
  return { set: setFrom(f, own.set, `${at}.set`, dials), pace: own.pace === undefined ? 1 : f.number(own.pace, `${at}.pace`, { least: 0.1, most: 10 }), beats };
}

/** How many turns of a dial one mood comes to: every dial goes somewhere in it, and what its beats turn goes again. */
export const turnsOf = ({ order }, { beats }) => [...order.map((g) => g.dials.length), ...beats.map((b) => Object.keys(b.set).length)].reduce((a, b) => a + b, 0);

/** A model's moods read into `f`: {order: [{dials, after, seconds}], of: {name: {set, pace, beats}}}, `calm` among them; null when it has none. */
export function moodsFrom(f, raw, at, dials) {
  if (raw === undefined) return null;
  const own = f.object(raw, at, SPEC);
  if (!own) return null;
  const before = f.problems.length, seen = new Set(), order = own.order === undefined ? [] : listOf(f, own.order, MOOD_LIMITS.groups, `${at}.order`, (g, here) => groupFrom(f, g, here, dials, seen)), rest = Object.keys(dials).filter((d) => !seen.has(d));
  if (own.of === null || typeof own.of !== 'object' || Array.isArray(own.of)) return f.say(`${at}.of`, 'must be moods by name, such as {happy: {set: {smile: 1}}}');
  const entries = Object.entries(own.of);
  if (entries.length > MOOD_LIMITS.moods) return f.say(`${at}.of`, `has ${entries.length}, and ${MOOD_LIMITS.moods} is the most`);
  const of = Object.fromEntries([[CALM, { set: {}, pace: 1, beats: [] }], ...entries.map(([name, mood]) => [f.name(name, `${at}.of`, { most: 40 }), moodFrom(f, mood, `${at}.of.${name.slice(0, 40)}`, dials)])]);
  if (f.problems.length > before) return null;
  const moods = { order: rest.length ? [...order, { dials: rest, ...USUAL }] : order, of };
  for (const [name, mood] of Object.entries(moods.of)) if (turnsOf(moods, mood) > MOOD_LIMITS.turns) f.say(`${at}.of.${name}`, `turns ${turnsOf(moods, mood)} dials in all, its beats' among them, and ${MOOD_LIMITS.turns} is the most`);
  return moods;
}
