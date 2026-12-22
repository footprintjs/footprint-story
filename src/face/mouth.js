/**
 * The mouth over time: the voice's words in, keys out, and the mouth at any second between them.
 *
 *   const keys = planMouth([{ word: 'Hello', start: 0.5, end: 0.9 }]);   // [{ at, mouth }, …]
 *   mouthShapeAt(keys, 0.7)                                              // { open, wide, round }
 *
 * WHY keys and a blend: a mouth that jumps from shape to shape reads as a flip book; one that eases through them reads as
 * speech. Three rules from hand animation: the lips really meet on m, b and p and stay met long enough for a frame to
 * catch them; the mouth leads the sound a little; and a fast word loses its small shapes before its big ones.
 */
import { MOUTHS, REST_MOUTH } from './shapes.js';
import { shapesOf } from './letters.js';

/** The mouth's numbers, in seconds. WHY each: `closed` is over one frame at 24 a second, so a met lip is always drawn;
 *  `least` is the shortest a shape can last and still be seen; `lead` is about one frame. Ours, not measured. */
export const MOUTH_TIMING = Object.freeze({ lead: 0.03, least: 0.06, closed: 0.05, settle: 0.12, syllable: 0.17 });

const byLetter = Object.freeze(Object.fromEntries(Object.entries(MOUTHS).map(([name, s]) => [s.letter, name])));
/** The latest time a word may have, in seconds (ten hours), and the most beats one unread word gets: a longer one is a wrong timing, not a word. */
const MOST_SECONDS = 36000, MOST_BEATS = 64;
const isTime = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MOST_SECONDS;
const smooth = (u) => u * u * (3 - 2 * u);

function readTimed(list, what, field) {
  if (!Array.isArray(list)) throw new TypeError(`${what} must be a list of {${field}, start, end}, in seconds`);
  return list.map((w, i) => {
    if (!w || typeof w[field] !== 'string' || !isTime(w.start) || !isTime(w.end) || w.end < w.start) throw new TypeError(`${what}[${i}] must be {${field}, start, end}, with end at or after start, in seconds from 0 to ${MOST_SECONDS}`);
    return { name: w[field], start: w.start, end: w.end };
  }).sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Shapes that fit in `seconds`: while there are too many, the lightest that is not a met lip goes first (the earliest of equals). */
function fitted(shapes, seconds) {
  const kept = shapes.map((s) => [...s]), most = Math.max(1, Math.floor(seconds / MOUTH_TIMING.least));
  while (kept.length > most) {
    let drop = -1;
    kept.forEach(([name, weight], i) => { if (name !== 'closed' && (drop < 0 || weight < kept[drop][1])) drop = i; });
    if (drop < 0) drop = kept.length - 1;
    kept.splice(drop, 1);
  }
  return kept;
}

/** A word this cannot read: open and nearly shut, once a syllable or so. */
const beats = (seconds) => Array.from({ length: Math.min(MOST_BEATS, Math.max(1, Math.round(seconds / MOUTH_TIMING.syllable))) }, () => [['mid', 2], ['teeth', 1]]).flat();

/** The keys of timed shapes: each shape at the middle of its time, a met lip held; the rest shape wherever nobody talks. */
function keysOf(spans) {
  const keys = [], T = MOUTH_TIMING;
  const add = (at, mouth) => { const t = +Math.max(0, at - T.lead).toFixed(4); if (!keys.length || t > keys.at(-1).at) keys.push(Object.freeze({ at: t, mouth })); };
  let until = -Infinity;
  for (const { mouth, start, end } of spans) {
    if (start - until > T.settle) {
      if (until > -Infinity) add(until + T.settle / 2, 'rest');
      add(start, 'rest');
    }
    const middle = (start + end) / 2, hold = Math.min(T.closed, end - start) / 2;
    if (mouth === 'closed' && hold > 0) { add(middle - hold, mouth); add(middle + hold, mouth); } else add(middle, mouth);
    until = Math.max(until, end);
  }
  if (until > -Infinity) add(until + T.settle, 'rest');
  return Object.freeze(keys);
}

/** The mouth's keys for what was said: `words` as a voice's timings give them, [{word, start, end}]. Frozen [{at, mouth}], times rising. */
export function planMouth(words) {
  return keysOf(readTimed(words, 'words', 'word').flatMap(({ name, start, end }) => {
    const shapes = fitted(shapesOf(name) ?? beats(end - start), end - start), whole = shapes.reduce((n, [, w]) => n + w, 0);
    let at = start;
    return shapes.map(([mouth, weight]) => { const from = at; at += (end - start) * weight / whole; return { mouth, start: from, end: at }; });
  }));
}

/** The same keys from a lip-sync tool's own cues, [{value: 'A'…'H' | 'X', start, end}], as Rhubarb Lip Sync writes them. */
export function mouthFromCues(cues) {
  return keysOf(readTimed(cues, 'cues', 'value').map(({ name, start, end }) => {
    if (!byLetter[name]) throw new TypeError(`cues: "${name.slice(0, 20)}" is not a mouth letter (${Object.keys(byLetter).join(', ')})`);
    return { mouth: byLetter[name], start, end };
  }));
}

/** The mouth at t: {open, wide, round}, eased between the two keys round it; at rest before the first and after the last. */
export function mouthShapeAt(keys, t) {
  let lo = 0, hi = keys.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (keys[mid].at <= t) lo = mid + 1; else hi = mid; }
  const a = keys[lo - 1], b = keys[lo], from = a ? MOUTHS[a.mouth] : REST_MOUTH, to = b ? MOUTHS[b.mouth] : from;
  const u = a && b ? smooth((t - a.at) / (b.at - a.at)) : 0;
  return { open: from.open + (to.open - from.open) * u, wide: from.wide + (to.wide - from.wide) * u, round: from.round + (to.round - from.round) * u };
}
