/**
 * Blinks: when they come, and how shut the eyes are at t.
 *
 * WHY they are planned and not a timer: people blink in the gaps of what they say, and as they look somewhere else; a
 * blink in the middle of a stressed word looks like a fault. So the rhythm is uneven (seeded: the same film blinks the
 * same way every time it is drawn), a blink that lands in a word moves to the nearest gap, and a big look brings its own.
 */
import { seeded } from '../seed/seeded.js';

/** In seconds. `every` is about what a calm person does; the lids shut faster than they open. Starting choices, ours. */
export const BLINKS = Object.freeze({ every: 3.8, uneven: 0.35, apart: 0.8, reach: 0.7, close: 0.07, shut: 0.03, open: 0.14 });

/** The blinks from 0 to `seconds`: frozen times, rising, at least `apart` from each other. `looks` are the times of big looks. */
export function planBlinks({ seconds, words = [], looks = [], seed = 'blink', every = BLINKS.every }) {
  if (!(typeof seconds === 'number' && seconds >= 0 && seconds <= 36000)) throw new TypeError('planBlinks: seconds is how long the face is on screen, 0 to 36000');
  if (every === Infinity) return Object.freeze([]);
  if (!(typeof every === 'number' && every >= BLINKS.apart * 1.6)) throw new TypeError(`planBlinks: every is the seconds between blinks, at least ${BLINKS.apart * 1.6} (Infinity: never)`);
  const next = seeded(`blinks:${seed}`), whole = BLINKS.close + BLINKS.shut + BLINKS.open, wanted = looks.map((at) => ({ at, look: true }));
  for (let t = every * (0.3 + next() * 0.5); t < seconds; t += every * (1 - BLINKS.uneven + 2 * BLINKS.uneven * next())) wanted.push({ at: gapNear(t, words, whole), look: false });
  // a look's own blink wins over a rhythm one beside it
  const kept = [];
  for (const b of [...wanted].sort((x, y) => Number(y.look) - Number(x.look) || x.at - y.at)) if (b.at >= 0 && b.at + whole <= seconds && kept.every((k) => Math.abs(k - b.at) >= BLINKS.apart)) kept.push(+b.at.toFixed(4));
  return Object.freeze(kept.sort((a, b) => a - b));
}

/** The moment a blink wanted at t starts: t itself when nobody is mid-word, else the nearest edge of a word within reach. */
function gapNear(t, words, whole) {
  const during = words.filter((w) => w.start < t + whole && w.end > t);
  if (!during.length) return t;
  const before = Math.min(...during.map((w) => w.start)) - whole / 2, after = Math.max(...during.map((w) => w.end)) - whole / 3;
  const best = t - before <= after - t ? before : after;
  return best >= 0 && Math.abs(best - t) <= BLINKS.reach ? best : t;
}

/** How shut the eyes are at t, 0 open … 1 shut. */
export function lidsAt(blinks, t) {
  for (const at of blinks) {
    const s = t - at;
    if (s <= 0 || s >= BLINKS.close + BLINKS.shut + BLINKS.open) continue;
    if (s < BLINKS.close) return s / BLINKS.close;
    return s < BLINKS.close + BLINKS.shut ? 1 : 1 - (s - BLINKS.close - BLINKS.shut) / BLINKS.open;
  }
  return 0;
}
