/**
 * Runs of words said again: the one repeated-phrase rule (R10 · said-again), over a script's words as spoken.
 *
 *   repeats(words, { least, window, count?, most? })
 *     words  [{norm, start, end}] in the order said (lines.js · sayingsOf: across sentence and line ends)
 *     → { found: [{ earlier: [i0, i1], later: [j0, j1], gap }], stopped: null | { at, used } }
 *       word indices, inclusive; gap in seconds (0 or more), from the earlier saying's last word's END to the later
 *       saying's first word's start
 *
 * THE RULE (the README's sentence; the property test's oracle is written from it, not from this code):
 *   At word j, take the most recent earlier saying of j's first `least` words that ended before j began (at i, with
 *   i + least ≤ j: a saying that starts inside the one before it is the same breath, not a saying again). Grow the pair
 *   word by word while the two go on alike and the earlier still ends before j. The run is said again when j starts at
 *   most `window` seconds after the END of that grown earlier saying.
 * A later saying reported covers its words: a run that starts inside it is part of that finding — reported partly, never
 * missed outright — so a longer repeat is ONE finding, and a phrase said three times is two (each against the one before).
 *
 * WHY grow before the gate: a 30-word sentence said twice back to back ends its first saying 10 s after it began; gated on
 * its first three words it was never "within 8 s". The listener heard the whole sentence end a moment ago.
 *
 * WHY it stays linear: each position builds one key of `least` words and keeps at most `least` earlier positions per key
 * (the overlapping ones are all within `least` of it, so the nearest that ended before it is always kept) — 2·least steps a
 * word. Growing walks an ALIGNMENT (the offset j − i): the matching stretch found on an alignment is remembered, so a later
 * pair on the same alignment inside it reads its end in one step instead of growing again ("when a grown pair is outside
 * the window, the starts inside it on that alignment end at the same place, or at j − 1 when the two sayings abut"). Each
 * word of an alignment is grown over at most once. Growing on many alignments at once is counted against `most`
 * (CHOREOGRAPHY.mostPairs) and, past it, the search stops between two words and says where (`stopped`) — never a silent
 * stop, never a pass for what it did not reach. `count` (a test's counter) is called once per step.
 */

export function repeats(words, { least, window, count = undefined, most = Infinity }) {
  const tick = count ?? (() => {}), recent = new Map(), stretches = new Map(), found = [], n = words.length;
  let covered = -1, grown = 0;   // covered: the last word of a later saying already reported
  for (let j = 0; j + least <= n; j += 1) {
    if (grown > most) return { found, stopped: { at: j, used: grown } };
    const parts = new Array(least);
    for (let k = 0; k < least; k += 1) { tick(); parts[k] = words[j + k].norm; }
    const key = parts.join(' '), seen = recent.get(key);
    if (seen && j > covered) {
      let i = -1;
      for (let k = seen.length - 1; k >= 0; k -= 1) { tick(); if (seen[k] + least <= j) { i = seen[k]; break; } }
      if (i >= 0) {
        // the stretch of the alignment d where earlier word x matches later word x + d, from at or before i: its last x
        const d = j - i, known = stretches.get(d);
        let last;
        if (known && i >= known.from && i <= known.to) { tick(); last = known.to; } else {
          last = i + least - 1;
          while (last + 1 + d < n && words[last + 1].norm === words[last + 1 + d].norm) { tick(); grown += 1; last += 1; }
          stretches.set(d, { from: i, to: last });
        }
        const a = Math.min(last, j - 1), gap = words[j].start - words[a].end;   // the earlier saying ends before j begins
        if (gap <= window + 1e-9) {   // the window includes its edge; 1e-9 keeps 40.1 − 32.1 from missing 8
          found.push({ earlier: [i, a], later: [j, a + d], gap: Math.max(0, gap) });
          covered = a + d;
        }
      }
    }
    if (seen) { seen.push(j); if (seen.length > least) seen.shift(); } else recent.set(key, [j]);
  }
  return { found, stopped: null };
}
