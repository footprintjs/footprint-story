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

/** Each list's digest: the whole result as text, or the refusal's words; and each move's samples at 60 a second and its findings. */
export function digests(report = false) {
  const lists = fc.sample(fc.array(intentArb, { minLength: 1, maxLength: 3 }), { seed: 390, numRuns: 40 });
  return lists.map((intents) => {
    let text;
    try {
      const r = planIntents(intents);
      const tracks = r.moves.map((m) => sampleTrack(m, { rate: 60 }).samples);
      text = JSON.stringify([r, tracks, r.moves.map((m) => checkMove(m).findings)]);
    } catch (e) { text = `refused: ${e.message}`; if (report) console.log(e.message.slice(0, 90)); }
    return fnv1a(text).toString(16);
  });
}
export const single = () => { const m = planMove({ do: 'reach', from: [200, 600], to: [500, 200] }); return fnv1a(JSON.stringify([m, sampleTrack(m).samples, checkMove(m)])).toString(16); };
