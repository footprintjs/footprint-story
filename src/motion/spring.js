/**
 * Motion with weight: closed-form springs, so every value is a pure function of time (frame 812 is drawn
 * without drawing 0–811) and moves the way a thing with mass does — it accelerates, settles, and, when the feel
 * says so, overshoots a hair. A FEEL is a strategy: a stiffness and a damping by name (snappy, default, heavy,
 * playful), an object {k, d} of your own, or {zeta, hz} (a damping ratio and a frequency, 0.44.0).
 *
 *   spring(t - at, 'playful')         0 → 1 from `at`, with a visible overshoot (a pop)
 *   track(t, [[0, 800], [2.5, 420]])  a value with many targets: one spring per change, so it never jumps
 *   settleTime('heavy')               how long a feel takes to arrive for good (seconds)
 */

/** The named feels. snappy: buttons, leading edges; default: cards, containers; heavy: big type, cameras; playful: pops, stickers. */
export const FEELS = Object.freeze({
  snappy: Object.freeze({ k: 320, d: 30 }),
  default: Object.freeze({ k: 170, d: 26 }),
  heavy: Object.freeze({ k: 90, d: 20 }),
  playful: Object.freeze({ k: 220, d: 14 }),
});
export const FEEL_NAMES = Object.freeze(Object.keys(FEELS));

/** A value as a message shows it: a number as itself (NaN, Infinity), anything else as JSON. */
const shown = (v) => (typeof v === 'number' ? String(v) : JSON.stringify(v));

/** The most a {zeta, hz} feel may say: a damping ratio up to 4 (four times critical), a frequency up to 60 Hz (a frame's). */
const MOST_ZETA = 4, MOST_HZ = 60;
/** A stored field of an object, never a getter run (a getter is somebody's code). */
const field = (o, key) => { const d = Object.getOwnPropertyDescriptor(o, key); return d && 'value' in d ? d.value : undefined; };

/**
 * A feel as given (a name, {k, d}, or {zeta, hz}) → {k, d}; anything else refuses, naming the feels.
 *
 * {zeta, hz} (0.44.0) is the reading an animator uses: a damping ratio (1 arrives without overshoot, 0.5 overshoots a
 * visible hair) and a natural frequency in Hz. With ω = 2π·hz it is {k: ω², d: 2·zeta·ω}, the same spring, so spring(),
 * settleTime() and track() take either. WHY here and not beside the choreography's role table: one spring law, read one way.
 */
export function readFeel(feel = 'default') {
  if (typeof feel === 'string') {
    if (!Object.hasOwn(FEELS, feel)) throw new Error(`no feel called "${feel}" (the feels are ${FEEL_NAMES.join(', ')}, or {k, d} of your own)`);
    return FEELS[feel];
  }
  if (feel && typeof feel === 'object' && !Array.isArray(feel) && (Object.hasOwn(feel, 'zeta') || Object.hasOwn(feel, 'hz'))) {
    const zeta = field(feel, 'zeta'), hz = field(feel, 'hz');
    if (Object.keys(feel).some((key) => key !== 'zeta' && key !== 'hz')) throw new Error(`a feel by damping is {zeta, hz} alone — not ${shown(Object.keys(feel))}`);
    if (!(Number.isFinite(zeta) && zeta > 0 && zeta <= MOST_ZETA)) throw new Error(`a feel's zeta is its damping ratio, above 0 and at most ${MOST_ZETA} (1 arrives without overshoot) — not ${shown(zeta)}`);
    if (!(Number.isFinite(hz) && hz > 0 && hz <= MOST_HZ)) throw new Error(`a feel's hz is its natural frequency, above 0 and at most ${MOST_HZ} — not ${shown(hz)}`);
    const w = 2 * Math.PI * hz;
    return Object.freeze({ k: w * w, d: 2 * zeta * w });
  }
  if (!(feel && Number.isFinite(feel.k) && Number.isFinite(feel.d) && feel.k > 0 && feel.d > 0)) throw new Error(`a feel is a name (${FEEL_NAMES.join(', ')}) or {k, d}: a stiffness and a damping, both above 0`);
  return feel;
}

/** A damped spring from 0 to 1, `t` seconds after it starts (0 before). Under-damped feels overshoot. */
export function spring(t, feel = 'default') {
  if (!(t > 0)) return 0;
  const { k, d } = readFeel(feel), w0 = Math.sqrt(k), zeta = d / (2 * w0);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);   // critically damped (and heavier): no overshoot
}

// settleTime keeps each feel's answer: it scans the spring once, at 1/240 s steps.
const SETTLE_STEP = 1 / 240, SETTLE_LIMIT = 30, settled = new Map();

/**
 * How long a feel's spring takes to come within `within` of its end and stay there (seconds, to 1/240 s): snappy
 * about 0.4 s, heavy and playful about 0.8 s. What "still moving" means for a spring, which never quite arrives — a
 * camera that eases on a feel is moving until then.
 */
export function settleTime(feel = 'default', { within = .005 } = {}) {
  const f = readFeel(feel);
  if (!(Number.isFinite(within) && within > 0 && within < 1)) throw new Error(`settleTime: within is how near the end counts as arrived, above 0 and below 1 (0.005: half a percent), not ${shown(within)}`);
  const key = `${f.k}|${f.d}|${within}`;
  if (!settled.has(key)) {
    let last = 0;
    for (let i = 1; i * SETTLE_STEP <= SETTLE_LIMIT; i++) if (Math.abs(1 - spring(i * SETTLE_STEP, f)) > within) last = i;
    settled.set(key, (last + 1) * SETTLE_STEP);
  }
  return settled.get(key);
}

/** A pop: the scale of something arriving at `at`, 0 → 1 with the feel's overshoot (playful by default). */
export const pop = (t, at, feel = 'playful') => spring(t - at, feel);

/**
 * A value with several targets, [[time, value], …] in time order: the first value, plus one spring per change
 * starting at its own time — continuous however close the changes come, and still a pure function of t.
 */
export function track(t, keys, feel = 'default') {
  if (!Array.isArray(keys) || !keys.length || !keys.every((k) => Array.isArray(k) && Number.isFinite(k[0]) && Number.isFinite(k[1]))) throw new Error('track: keys are [[time, value], …] (numbers), at least one');
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * spring(t - keys[i][0], feel);
  return v;
}
