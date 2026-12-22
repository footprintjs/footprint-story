// Random 3D scenes for the planner's property tests: small casts, props, words, acts and shots, always readable.
import fc from 'fast-check';

export const RUNS = { seed: Number(process.env.FC_SEED ?? 20261221), numRuns: Number(process.env.FC_RUNS ?? 40) };
export const VIEWS = [{ azimuth: 18, elevation: 46 }, 'front', 'front-left', 'right low', 'back', 'front high', 'front-right low', 'left'];
const place = fc.tuple(fc.integer({ min: -30, max: 30 }), fc.constant(0), fc.integer({ min: -30, max: 30 })).map((p) => p.map((v) => v / 10));
const pick = (list) => fc.constantFrom(...list), tenths = (min, max) => fc.integer({ min: min * 10, max: max * 10 }).map((v) => v / 10);
const names = ['robo', 'ana', 'card', 'ball'], cast = ['robo', 'ana'], props = ['card', 'ball'];

const act = fc.oneof(
  fc.record({ who: pick(cast), at: tenths(0, 20), look: fc.oneof(pick(['card', 'ball', 'camera', 'ahead']), place) }),
  fc.record({ who: pick(cast), at: tenths(0, 20), mood: pick(['happy', 'sad', 'curious']) }),
  fc.record({ who: pick(cast), at: tenths(0, 20), gesture: pick(['wave', 'point', 'nod', 'think']) }),
  fc.record({ who: pick(names), at: tenths(0, 20), to: place, by: pick(['glide', 'hop', 'leap']) }),
  fc.record({ who: pick(cast), at: tenths(0, 20), to: place, by: fc.constant('walk') }),
  fc.record({ who: pick(names), at: tenths(0, 20), tilt: fc.integer({ min: -90, max: 90 }) }),
  fc.record({ who: pick(names), at: tenths(0, 20), turn: fc.integer({ min: -180, max: 180 }) }),
  fc.record({ who: pick(props), at: tenths(0, 20), show: fc.boolean() }),
  fc.record({ who: pick(props), at: tenths(0, 20), glow: tenths(0, 1) }),
);
const shot = fc.record({ gap: tenths(1, 6), on: pick(['robo', 'ana', 'robo.face', 'card', ['robo', 'card'], ['robo', 'ana']]), from: fc.option(pick(VIEWS), { nil: undefined }), size: pick(['wide', 'medium', 'close']), do: fc.option(pick(['cut', 'fly']), { nil: undefined }), drift: fc.option(pick(['in', 'out', 'left', 'right']), { nil: undefined }), follow: fc.boolean() });
const word = fc.tuple(pick(['hello', 'the', 'browser', 'maybe', 'paints']), fc.integer({ min: 8, max: 60 }), fc.integer({ min: 0, max: 80 }), fc.option(pick(cast), { nil: undefined }));

/** A scene of up to six shots. */
export const scenes = fc.record({ places: fc.tuple(place, place, place, place), acts: fc.array(act, { maxLength: 10 }), shots: fc.array(shot, { minLength: 1, maxLength: 6 }), words: fc.array(word, { maxLength: 14 }) }).map(({ places, acts, shots, words }) => {
  let at = 0, said = 0;
  const rows = shots.map(({ gap, follow, ...s }, i) => { const row = { at: +at.toFixed(1), ...s, ...(i === 0 ? { do: 'cut' } : {}), ...(follow && typeof s.on === 'string' ? { follow } : {}) }; at += gap; return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined)); });
  return { seconds: Math.max(21, +at.toFixed(1)), cast: [{ name: 'robo', at: places[0], speaks: true }, { name: 'ana', at: places[1], height: 1.2 }], props: [{ name: 'card', at: places[2], size: [1.2, 0.8, 0.05], text: 'DOM' }, { name: 'ball', at: places[3], size: [0.5, 0.5, 0.5], round: true }],
    words: words.map(([w, long, gap, speaker]) => { const start = said + gap / 100; said = start + long / 100; return { word: w, start, end: said, ...(speaker ? { speaker } : {}) }; }), acts, shots: rows };
});
