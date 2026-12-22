/**
 * Nods: the small dips of the head a speaker makes on the words that carry the line.
 *
 * WHY: a head held still while its mouth moves reads as a mask. People dip on a stressed word and on the first word after
 * a pause; a long word stands in for a stressed one here, since the timings say nothing of stress.
 */
import { seeded } from '../seed/seeded.js';

/** Degrees, and seconds. Starting choices, ours. */
export const NODS = Object.freeze({ least: 2, most: 4.5, apart: 0.9, long: 0.32, letters: 5, pause: 0.3, down: 0.12, up: 0.3 });

/** The nods of what is said: frozen [{at, deg}], times rising, at least `apart` from each other. */
export function planNods(words, seed = 'nod') {
  const next = seeded(`nods:${seed}`), out = [];
  words.forEach((w, i) => {
    const first = i === 0 || w.start - words[i - 1].end > NODS.pause, long = w.end - w.start >= NODS.long && w.word.length >= NODS.letters;
    if ((first || long) && (!out.length || w.start - out.at(-1).at >= NODS.apart)) out.push(Object.freeze({ at: +w.start.toFixed(4), deg: +(NODS.least + (NODS.most - NODS.least) * next()).toFixed(2) }));
  });
  return Object.freeze(out);
}

/** How far down the head is at t, in degrees, 0 or more. */
export function nodAt(nods, t) {
  let deg = 0;
  for (const n of nods) {
    const s = t - n.at;
    if (s > 0 && s < NODS.down + NODS.up) deg = Math.max(deg, n.deg * Math.sin(Math.PI / 2 * (s < NODS.down ? s / NODS.down : 1 - (s - NODS.down) / NODS.up)));
  }
  return deg;
}
