/**
 * The camera words: where it stands, how big the subject is, which lens. A view is a place round the subject and a height.
 * The camera stands at the named side: `front` is on the scene's +z side looking towards -z, with +x to the right of the
 * frame, so `left` stands on the -x side. The shares and lenses are starting choices, not measurements.
 */
import { deepFreeze, orRefuse, readAll } from './fields.js';

const DEG = Math.PI / 180, SAME = 1e-9;
const table = (entries) => deepFreeze(Object.assign(Object.create(null), entries));

/** Where the camera stands round the subject, in degrees. */
export const ROUNDS = table({ front: 0, 'front-right': 45, right: 90, 'back-right': 135, back: 180, 'back-left': -135, left: -90, 'front-left': -45 });
/** How high it stands, in degrees. */
export const HEIGHTS = table({ high: 30, level: 0, low: -30 });
/** How much of the frame's height the subject fills, by size word. */
export const SIZES = table({ wide: 0.2, medium: 0.4, close: 0.7, insert: 0.95 });
/** Where in the frame the subject sits, by thirds: shares from the left and from the top. */
export const PLACES = table({ middle: [1 / 2, 1 / 2], left: [1 / 3, 1 / 2], right: [2 / 3, 1 / 2], high: [1 / 2, 1 / 3], low: [1 / 2, 2 / 3], 'left high': [1 / 3, 1 / 3], 'right high': [2 / 3, 1 / 3], 'left low': [1 / 3, 2 / 3], 'right low': [2 / 3, 2 / 3] });
/** A lens as a share of the frame's height: `normal` sees about 44 degrees top to bottom. */
export const LENSES = table({ wide: 0.8, normal: 1.25, long: 2.2 });

/** The steepest view degrees may ask for: straight down has no up of its own. */
export const STEEPEST = 85;

const FORMS = "a named view such as 'front-left high': one of the eight round the subject, one of high, level, low, or both; or its angles in degrees, { azimuth: 20, elevation: 45 }";

/** A view given in degrees. It keeps them as `degrees`, so a shot read twice reads the same. */
function anglesFrom(v, f, at) {
  const own = f.object(v, at, ['azimuth', 'elevation']);
  if (!own) return null;
  const read = (key, most) => (own[key] === undefined ? 0 : f.number(own[key], `${at}.${key}`, { least: -most, most }));
  const azimuth = read('azimuth', 180), elevation = read('elevation', STEEPEST);
  if (azimuth === null || elevation === null) return null;
  return deepFreeze({ name: `${azimuth}° round, ${elevation}° up`, azimuth: azimuth * DEG, elevation: elevation * DEG, degrees: { azimuth, elevation } });
}

/** Reads a view into `f`: a name, or degrees. */
export function viewFrom(v, f, at) {
  if (v !== null && typeof v === 'object') return anglesFrom(v, f, at);
  if (typeof v !== 'string') return f.say(at, `must be ${FORMS}`);
  const parts = v.length <= 32 ? v.split(' ') : [], round = parts.find((p) => p in ROUNDS), height = parts.find((p) => p in HEIGHTS);
  if (!parts.length || parts.length > 2 || parts.length !== (round ? 1 : 0) + (height ? 1 : 0)) return f.say(at, `must be ${FORMS}`);
  const name = `${round ?? 'front'} ${height ?? 'level'}`;
  return deepFreeze({ name, azimuth: ROUNDS[round ?? 'front'] * DEG, elevation: HEIGHTS[height ?? 'level'] * DEG });
}

/** A view: frozen {name, azimuth, elevation, degrees?}, the angles in radians as a camera holds them. Throws, naming the words. */
export const readView = (from) => orRefuse(readAll((f) => viewFrom(from, f, 'from')), 'view');

/** The named view nearest a camera's angles, and whether the camera stands exactly there. */
export function viewOf(azimuth, elevation) {
  const c = Math.cos(elevation), az = Math.atan2(c * Math.sin(azimuth), c * Math.cos(azimuth)) / DEG, el = Math.asin(Math.sin(elevation)) / DEG;
  const nearest = (names, wanted, gap) => names.reduce((a, b) => (gap(b, wanted) < gap(a, wanted) ? b : a));
  const round = nearest(Object.keys(ROUNDS), az, (n, w) => { const d = Math.abs(ROUNDS[n] - w) % 360; return Math.min(d, 360 - d); });
  const height = nearest(Object.keys(HEIGHTS), el, (n, w) => Math.abs(HEIGHTS[n] - w));
  const off = Math.abs(ROUNDS[round] - az) % 360;
  return { name: `${round} ${height}`, exact: Math.min(off, 360 - off) < SAME && Math.abs(HEIGHTS[height] - el) < SAME };
}

/** A size read: one of the words, or the share itself. Past 1 the subject runs off the frame. */
export function sizeFrom(v, f, at) {
  return typeof v === 'number' ? f.number(v, at, { least: 0.02, most: 4 }) : typeof v === 'string' && Object.hasOwn(SIZES, v) ? v : f.say(at, `must be a size: ${Object.keys(SIZES).join(', ')}, or a share of the frame's height such as 0.55`);
}
/** How much of the frame's height a read size asks for. */
export const shareOf = (size) => (typeof size === 'number' ? size : SIZES[size]);

/** A place read: one of the words, or its shares of the frame, [from the left, from the top]. */
export const placeFrom = (v, f, at) => (typeof v === 'string' && Object.hasOwn(PLACES, v) ? v
  : Array.isArray(v) ? f.numbers(v, at, 2, { least: 0, most: 1 }, 'two shares of the frame, [from the left, from the top]')
    : f.say(at, `must be a place in the frame: ${Object.keys(PLACES).join(', ')}, or two shares of it such as [0.4, 0.45]`));
/** The lens shift that puts the subject there. WHY a shift and not a turn: the view stays the one that was asked for. */
export const shiftTo = (place) => { const [x, y] = typeof place === 'string' ? PLACES[place] : place; return [x - 0.5, 0.5 - y]; };

/** The size word nearest a share of the frame's height. */
export const sizeWord = (share) => Object.keys(SIZES).reduce((a, b) => (Math.abs(SIZES[b] - share) < Math.abs(SIZES[a] - share) ? b : a));

/** A lens's word, or the number when no word fits it. */
export const lensWord = (focal) => Object.keys(LENSES).find((n) => Math.abs(LENSES[n] - focal) < SAME) ?? Number(focal.toPrecision(3));

/** One word from a table of words, or null with a problem naming them. */
export function wordFrom(v, words, f, at, what) {
  if (typeof v === 'string' && Object.hasOwn(words, v)) return v;
  return f.say(at, `must be a ${what}: ${Object.keys(words).join(', ')}`);
}

