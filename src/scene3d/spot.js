/**
 * A place said in words, as it is read: on a thing, on a side of it or of one of its parts, or beside it. rest.js works out where that is.
 *
 *   {on: 'books'}                                   on top of them, in the middle
 *   {on: 'table', off: [0.4, -0.1]}                 that far to its right and to its front
 *   {on: 'mina', part: 'cheek left', side: 'front'} on a part of it, from the front
 *   {beside: 'books', side: 'left', gap: 0.03}      next to them, on what they stand on
 *
 * WHY in the directions of the thing itself, as its model was written: its front is where it faces and its right is the viewer's when it faces the viewer. What is on a table that
 * stands askew is then as easy to say as on one that stands straight, and stays right when the table is turned.
 */
/** The sides a thing may be on, and those it may be beside. */
export const SIDES_3D = Object.freeze(['top', 'front', 'back', 'left', 'right']);
const ROUND = SIDES_3D.slice(1), ON = ['on', 'part', 'side', 'off'], BESIDE = ['beside', 'side', 'gap'];
/** Further off than this is a mistake, whatever a scene is measured in. */
const MOST_GAP = 1e6;
const SHAPE = "three numbers [x, y, z], or a place in words such as {on: 'table'} or {beside: 'books'}";

export const isInWords = (place) => place !== null && typeof place === 'object' && !Array.isArray(place);
/** The thing a place in words is told from. */
export const nearOf = (place) => place.on ?? place.beside;

const sideOf = (f, v, otherwise, sides, at) => (v === undefined ? otherwise : typeof v === 'string' && sides.includes(v) ? v : f.say(at, `must be ${sides.map((s) => `'${s}'`).join(' or ')}`));

/** A place: a point [x, y, z], or words: {on, part, side, off} or {beside, side, gap}, with `told`, where they are written. */
export function placeFrom(f, v, at) {
  if (!isInWords(v)) return f.numbers(v, at, 3, {}, SHAPE);
  if ((v.on === undefined) === (v.beside === undefined)) return f.say(at, `must be ${SHAPE}${v.on === undefined ? '' : ': one of the two'}`);
  const own = f.object(v, at, v.on === undefined ? BESIDE : ON);
  if (!own) return null;
  if (own.beside !== undefined) return { told: at, beside: f.name(own.beside, `${at}.beside`), side: sideOf(f, own.side, 'right', ROUND, `${at}.side`), gap: own.gap === undefined ? null : f.number(own.gap, `${at}.gap`, { least: 0, most: MOST_GAP }) };
  return { told: at, on: f.name(own.on, `${at}.on`), part: own.part === undefined ? null : f.name(own.part, `${at}.part`), side: sideOf(f, own.side, 'top', SIDES_3D, `${at}.side`),
    off: own.off === undefined ? [0, 0] : f.numbers(own.off, `${at}.off`, 2, {}, 'two numbers: how far to its right, and to its front or up its side') };
}

/** Whether what a place in words is told from is in the scene and is not the thing itself; a problem when not. */
export function checkKnown(f, place, who, names) {
  const near = nearOf(place), key = `${place.told}.${place.on === undefined ? 'beside' : 'on'}`;
  if (near === who) f.say(key, 'is itself: name something else');
  else if (near && !names.includes(near)) f.say(key, `"${near}" is not in the scene (it has ${names.filter((n) => n !== who).map((n) => `"${n}"`).slice(0, 8).join(', ') || 'nothing else'})`);
}
