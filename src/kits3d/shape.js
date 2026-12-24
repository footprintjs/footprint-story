/**
 * Small words for writing a model's parts: both sides at once, dials that go two ways, and moves told as how far a part goes.
 */
const plus = (a, b) => a.map((v, i) => v + b[i]);

/** What `make(s, side)` gives for the body's left, s 1, and its right, s −1. A body's left is at +x. */
export const sides = (make) => [make(1, 'left'), make(-1, 'right')].flat();
/** The two moves of a dial that goes from −1 to 1, `move(1)` and `move(-1)` being all the way each way. */
export const both = (by, move) => [{ by, ...move(1) }, { by, from: 0, to: -1, ...move(-1) }];

/**
 * A part, and all in it, whose moves say how far it goes, as the library reads it: where it goes to. WHY: a shape that several dials move is
 * written once, and a dial's own numbers stay the same when the shape is put somewhere else.
 */
export function told(part) {
  const { at = [0, 0, 0], turn = [0, 0, 0], moves, parts, skin } = part;
  return { ...part, ...(moves ? { moves: moves.map((m) => ({ ...m, ...(m.at ? { at: plus(at, m.at) } : {}), ...(m.turn ? { turn: plus(turn, m.turn) } : {}) })) } : {}), ...(parts ? { parts: parts.map(told) } : {}), ...(skin ? { skin: skin.map(told) } : {}) };
}

/** Data of its own for whoever asked, to read and to change: nothing shared with the next, and no number longer than anyone can see. */
export const own = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : Array.isArray(v) ? v.map(own) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x)])) : v);

/** Points on part of a circle, [radius, y], from one angle to another in degrees, 0 straight up: an outline to turn. */
export const arc = (r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [+(r * Math.sin(a)).toFixed(4), +(r * Math.cos(a)).toFixed(4)]; });

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** One colour part of the way to another, `share` 0 … 1. */
export const between = (from, to, share) => { const b = channels(to); return `#${channels(from).map((v, i) => Math.round(v + (b[i] - v) * share).toString(16).padStart(2, '0')).join('')}`; };
