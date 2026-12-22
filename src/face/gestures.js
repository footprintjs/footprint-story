/**
 * Gestures: what the arms and the head do for a moment, as angles any body can take.
 *   an arm    {raise, out, bend} in degrees: raise 0 hangs, 90 points ahead, 180 is straight up; out is away from the body;
 *             bend is the elbow
 *   the head  {pitch, yaw, roll} in degrees, added to where the face looks
 *
 * A gesture eases in, plays, and eases out: `gestureAt` gives the pose at a second of it, already weighted.
 */
import { minJerk } from '../timing/minJerk.js';

const DOWN = Object.freeze({ raise: 0, out: 6, bend: 10 }), wave = Math.PI * 2;
/** s: seconds into it; whole: how long it lasts. `aim` is how far round a pointed-at thing is, in degrees. */
export const GESTURES = Object.freeze({
  wave: { seconds: 1.4, right: (s) => ({ raise: 150, out: 28 + 14 * Math.sin(wave * 2.2 * s), bend: 35 }) },
  point: { seconds: 1.2, right: (s, { aim = 0 } = {}) => ({ raise: 84, out: -aim, bend: 4 }) },
  cheer: { seconds: 1.2, right: (s) => ({ raise: 168 + 6 * Math.sin(wave * 3 * s), out: 22, bend: 8 }), left: (s) => ({ raise: 168 + 6 * Math.sin(wave * 3 * s), out: 22, bend: 8 }) },
  shrug: { seconds: 1, right: () => ({ raise: 38, out: 34, bend: 80 }), left: () => ({ raise: 38, out: 34, bend: 80 }), head: () => ({ pitch: 0, yaw: 0, roll: 7 }) },
  think: { seconds: 1.8, right: () => ({ raise: 62, out: -14, bend: 122 }), head: () => ({ pitch: 5, yaw: 0, roll: 6 }) },
  nod: { seconds: 0.7, head: (s, { whole }) => ({ pitch: -11 * Math.sin(wave * 2 * s / whole) ** 2, yaw: 0, roll: 0 }) },
  shake: { seconds: 0.8, head: (s, { whole }) => ({ pitch: 0, yaw: 13 * Math.sin(wave * 2 * s / whole), roll: 0 }) },
});
const EASE = 0.22;
const NONE = Object.freeze({ left: DOWN, right: DOWN, head: Object.freeze({ pitch: 0, yaw: 0, roll: 0 }) });

const unknown = (name) => { throw new TypeError(`"${String(name).slice(0, 40)}" is not a gesture (${Object.keys(GESTURES).join(', ')})`); };

/** The arms and the head at t from [{at, name, seconds, hand?, aim?}] in time order: {left, right, head}. A left-handed one is mirrored. */
export function gestureAt(gestures, t) {
  const out = { left: { ...DOWN }, right: { ...DOWN }, head: { ...NONE.head } };
  for (const g of gestures) {
    const s = t - g.at, whole = g.seconds;
    if (s <= 0 || s >= whole) continue;
    const kind = Object.hasOwn(GESTURES, g.name) ? GESTURES[g.name] : unknown(g.name), ease = Math.min(EASE, whole / 3), w = Math.min(minJerk(s / ease), minJerk((whole - s) / ease)), given = { whole, aim: g.aim };
    for (const side of ['left', 'right']) {
      const from = g.hand === 'left' && !kind.left ? (side === 'left' ? 'right' : 'left') : side, to = kind[from]?.(s, given);
      if (to) for (const k of ['raise', 'out', 'bend']) out[side][k] += (to[k] * (k === 'out' && g.name === 'point' && side === 'left' ? -1 : 1) - out[side][k]) * w;
    }
    const head = kind.head?.(s, given);
    if (head) for (const k of ['pitch', 'yaw', 'roll']) out.head[k] += head[k] * w;
  }
  return out;
}
