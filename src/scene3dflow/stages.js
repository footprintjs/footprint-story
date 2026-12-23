// What the charts of footprint-story/scene3dflow share: a step's keys taken from and put on the scope, and a run's options read.
export const QUIET = Object.freeze({ info() {}, log() {}, debug() {}, error() {}, warn: (...args) => console.warn(...args) });
const RUN_KEYS = Object.freeze(['sink', 'recorders']);

export const take = (s, keys) => Object.fromEntries(keys.map((k) => [k, s.$getValue(k)]));
export const put = (s, out, keys) => { for (const k of keys) s.$setValue(k, out[k]); };

/** A run's options, {sink, recorders}, for the function of that name. */
export function keysOf(name, options) {
  if (options === undefined || options === null) return { sink: undefined, recorders: [] };
  if (typeof options !== 'object' || Array.isArray(options)) throw new TypeError(`${name}'s options are {${RUN_KEYS.join(', ')}}, or none — not ${Array.isArray(options) ? 'a list' : typeof options}`);
  for (const k of Object.keys(options)) if (!RUN_KEYS.includes(k)) throw new TypeError(`${name}'s options are ${RUN_KEYS.join(', ')} — not ${JSON.stringify(k)}`);
  const { sink, recorders = [] } = options;
  if (!Array.isArray(recorders)) throw new TypeError(`${name}'s recorders are a list of combined recorders (controlDepRecorder(), …)`);
  return { sink, recorders };
}
