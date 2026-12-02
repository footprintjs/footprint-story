// A pin's maker: non-body intent lists drawn from a fixed seed, each planned, sampled and checked; digests taken at 0.39.0.
import fc from 'fast-check';
import { planIntents, planMove, sampleTrack, checkMove } from '../human.js';
import { fnv1a } from '../src/seed/seeded.js';

const xy = fc.tuple(fc.integer({ min: 0, max: 1200 }), fc.integer({ min: 0, max: 800 }));
const named = fc.option(fc.constantFrom('hand', 'ball', 'pen', 'rope'), { nil: undefined });
const wrapArb = fc.option(fc.array(fc.oneof(
  fc.record({ wrapper: fc.constant('anticipate'), share: fc.double({ min: 0.05, max: 0.5, noNaN: true }) }),
  fc.record({ wrapper: fc.constant('follow-through') }),
  fc.record({ wrapper: fc.constant('overshoot'), by: fc.integer({ min: 0, max: 30 }) }),
  fc.record({ wrapper: fc.constant('hold'), at: fc.constant(0), seconds: fc.double({ min: 0.05, max: 0.5, noNaN: true }) })), { maxLength: 2 }), { nil: undefined });
const intentArb = fc.tuple(fc.oneof(
  fc.record({ do: fc.constant('reach'), from: xy, to: xy, target: fc.option(fc.integer({ min: 4, max: 120 }), { nil: undefined }), model: fc.option(fc.constantFrom('min-jerk', { name: 'min-jerk', bend: 0 }), { nil: undefined }) }, { requiredKeys: ['do', 'from', 'to'] }),
  fc.record({ do: fc.constant('throw'), from: xy, to: xy }),
  fc.record({ do: fc.constant('fall'), from: xy, floor: fc.constant(900) }),
  fc.record({ do: fc.constant('settle'), from: xy, to: xy }),
  fc.record({ do: fc.constant('draw'), path: fc.array(xy, { minLength: 2, maxLength: 4 }) }),
  fc.record({ do: fc.constant('write'), points: fc.array(xy, { minLength: 2, maxLength: 3 }) }),
  fc.record({ do: fc.constant('hang'), from: xy, to: xy }),
  fc.record({ do: fc.constant('roll'), from: xy, to: xy }),
  fc.record({ do: fc.constant('slide'), from: xy, to: xy }),
  fc.record({ do: fc.constant('wave'), from: xy })), named, wrapArb).map(([intent, name, wrap]) => ({ ...intent, ...(name ? { name } : {}), ...(wrap ? { wrap } : {}) }));

/**
 * Each list's planned data — the whole result, each move's samples at 60 a second and its findings — or the refusal's
 * words, in a form a platform cannot change. WHY not a digest of the raw floats: sin, cos and sqrt differ in their last
 * digits between platforms and V8 versions (the seed fixture's precedent: seeds and words exact, points to 1e-6).
 *   - the SHAPE, every integer, word and true/false exact: the JSON with each other number replaced by '#', digested;
 *   - every other number on a grid of STEP (1e-6 px, s, rad — whatever it measures), by a rule with no rounding edge:
 *     when the pin is made each number is given the one of two grids, offset by half a step, on which it lies at least a
 *     quarter step from a cell's edge (`grids`, one bit a number), and the cells are digested. So a number drifting by
 *     under a quarter step (2.5e-7) keeps its cell on every platform, and any change past a step changes the digest.
 */
export const STEP = 1e-6;
function canonical(value) {
  const floats = [];
  const skeleton = JSON.stringify(value, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? (floats.push(v), '#') : v));
  return { skeleton: fnv1a(skeleton).toString(16), floats };
}
/** The cell each number lies in, on its grid (0: cells from 0; 1: cells offset by half a step). */
const cellOf = (v, grid) => Math.floor(v / STEP + grid / 2);
/** The grids for a pin: each number's, as one bit, where it lies a quarter step or more from an edge. */
const gridsOf = (floats) => floats.map((v) => { const f = v / STEP - Math.floor(v / STEP); return f >= 0.25 && f <= 0.75 ? 0 : 1; });
const pack = (bits) => Buffer.from(Uint8Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((b, x, j) => b | (x << j), 0))).toString('base64');
const unpack = (text, n) => { const bytes = Buffer.from(text, 'base64'); return Array.from({ length: n }, (_, i) => (bytes[i >> 3] >> (i & 7)) & 1); };
const cellsDigest = (floats, grids) => fnv1a(floats.map((v, i) => cellOf(v, grids[i])).join(',')).toString(16);

/** A pin of one value: its shape's digest, how many numbers, their grids, their cells' digest. */
export function pinOf(value) {
  const { skeleton, floats } = canonical(value), grids = gridsOf(floats);
  return { skeleton, count: floats.length, grids: pack(grids), cells: cellsDigest(floats, grids) };
}
/** Whether a value matches its pin: the same shape and words, as many numbers, each in its pinned cell. Gives the first
 *  difference in words, or null. */
export function differs(value, pin) {
  const { skeleton, floats } = canonical(value);
  if (skeleton !== pin.skeleton) return 'a shape, an integer or a word differs';
  if (floats.length !== pin.count) return `${floats.length} numbers, pinned ${pin.count}`;
  return cellsDigest(floats, unpack(pin.grids, floats.length)) === pin.cells ? null : `a number moved past a quarter of ${STEP} from its pinned cell`;
}

const planned = (intents) => {
  try {
    const r = planIntents(intents);
    return [r, r.moves.map((m) => sampleTrack(m, { rate: 60 }).samples), r.moves.map((m) => checkMove(m).findings)];
  } catch (e) { return `refused: ${e.message}`; }
};
export const lists = () => fc.sample(fc.array(intentArb, { minLength: 1, maxLength: 3 }), { seed: 390, numRuns: 40 });
export const values = () => lists().map(planned);
export const singleValue = () => { const m = planMove({ do: 'reach', from: [200, 600], to: [500, 200] }); return [m, sampleTrack(m).samples, checkMove(m)]; };
