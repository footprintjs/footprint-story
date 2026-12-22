/**
 * Reading what is soft in a model: a skin, a cloth, a part that hangs loose, and a paint's fur. The part language (parts.js)
 * calls these for the keys they own; the shapes they make are in build.js and skin/.
 *
 *   {skin: [parts], melt?, fine?, comb?}        balls, bars, pipes, boxes and turned shapes melted into one surface that bends
 *   {cloth: [w, h], held?, limp?, airy?, thick?, fine?}     a cloth that hangs from where it is held
 *   loose: true | {swings?, calm?, sags?}       a part that follows late and swings: a tail, an ear, a plait
 *   fur: {long, full?, thick?, lie?, wild?, curl?}          in a paint: what grows where a skin has that paint
 */
const share = { least: 0, most: 1 }, above = { least: 0, above: true };
const LOOSE = ['swings', 'calm', 'sags'], FUR = ['long', 'full', 'thick', 'lie', 'wild', 'curl'];

/** The shapes a skin can be melted from. */
export const SKIN_SHAPES = Object.freeze(['ball', 'bar', 'pipe', 'box', 'turned', 'parts']);
/** Which points of a cloth are held where the part is; the others hang, blow and fall. */
export const HELD = Object.freeze(['top', 'corners', 'left', 'right', 'none']);
/** How finely soft things are cut: the longest side of a skin and of a cloth, in cells. More is slower and shows more. */
export const FINE = Object.freeze({ skin: { usual: 110, least: 24, most: 240 }, cloth: { usual: 20, least: 4, most: 40 } });

/** The most a model may hold of what is slow to make or to move, every repeat counted: skins, shapes melted into them all
 *  together, points in the outlines of those that are turned, points of all its cloths together, and loose parts. */
export const SOFT_LIMITS = Object.freeze({ skins: 12, melted: 200, outlines: 2000, points: 4000, loose: 200 });
/** A cloth's points, across and down. */
export const cutOf = ({ size, fine }) => size.map((v) => Math.max(3, Math.round(v * fine / Math.max(...size)) + 1));

const optional = (v, otherwise, read) => (v === undefined ? otherwise : read(v));
const fineOf = (f, v, at, { usual, least, most }) => optional(v, usual, (n) => (Number.isInteger(n) ? f.number(n, at, { least, most }) : f.say(at, `must be a whole number from ${least} to ${most}`)));

export function skinFrom(f, own, at) {
  return { melt: optional(own.melt, null, (v) => f.number(v, `${at}.melt`, { least: 0 })), fine: fineOf(f, own.fine, `${at}.fine`, FINE.skin), comb: optional(own.comb, [0, -1, -0.45], (v) => f.numbers(v, `${at}.comb`, 3, {}, 'a direction [x, y, z] the fur is combed')) };
}

export function clothFrom(f, own, at) {
  const size = f.numbers(own.cloth, `${at}.cloth`, 2, above, 'two sizes [width, height], above 0');
  return size && { size, held: optional(own.held, 'top', (v) => (HELD.includes(v) ? v : f.say(`${at}.held`, `must be one of ${HELD.join(', ')}`))), limp: optional(own.limp, 0.5, (v) => f.number(v, `${at}.limp`, share)), airy: optional(own.airy, 0.4, (v) => f.number(v, `${at}.airy`, share)),
    thick: optional(own.thick, Math.min(...size) * 0.02, (v) => f.number(v, `${at}.thick`, above)), fine: fineOf(f, own.fine, `${at}.fine`, FINE.cloth) };
}

/** Shapes that are all round where they are: loose, they would have nothing to swing by. */
const ROUND_ABOUT = ['ball', 'box', 'ring', 'sheet', 'text', 'cloth'];
export function looseFrom(f, raw, at, kind) {
  if (ROUND_ABOUT.includes(kind)) return f.say(at, `is on a ${kind}, and a ${kind} is all round its own \`at\`, so it has nothing to swing by: put it in a group that is loose, {parts: [{${kind}: …, at: […]}], loose: true}, and the group swings about its \`at\``);
  const own = raw === true ? {} : raw !== null && typeof raw === 'object' ? f.object(raw, at, LOOSE) : f.say(at, 'must be true, or {swings, calm, sags}');
  return own && { swings: optional(own.swings, 1.8, (v) => f.number(v, `${at}.swings`, { least: 0.1, most: 12 })), calm: optional(own.calm, 0.3, (v) => f.number(v, `${at}.calm`, share)), sags: optional(own.sags, 0.05, (v) => f.number(v, `${at}.sags`, share)) };
}

export function furFrom(f, raw, at) {
  const own = f.object(raw, at, FUR);
  if (!own) return null;
  const long = f.number(own.long, `${at}.long`, above);
  return { long, full: optional(own.full, 0.6, (v) => f.number(v, `${at}.full`, share)), thick: optional(own.thick, (long ?? 1) * 0.05, (v) => f.number(v, `${at}.thick`, above)), lie: optional(own.lie, 0.5, (v) => f.number(v, `${at}.lie`, share)), wild: optional(own.wild, 0.3, (v) => f.number(v, `${at}.wild`, share)), curl: optional(own.curl, 0, (v) => f.number(v, `${at}.curl`, share)) };
}

/** What a skin cannot be painted with: it is one surface, and its paints run into one another. */
const NOT_ON_SKIN = Object.freeze({ glass: 'glass', pattern: 'a pattern', picture: 'a picture', lit: 'a light a dial turns' });
/** Why a paint cannot go on a skin, or null. */
export const unfitForSkin = (paint) => Object.keys(NOT_ON_SKIN).filter((k) => paint[k]).map((k) => NOT_ON_SKIN[k])[0] ?? (paint.show < 1 ? 'see-through' : null);
