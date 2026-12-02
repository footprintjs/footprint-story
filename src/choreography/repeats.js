/**
 * Runs of words said again: the one repeated-phrase rule (R10 · said-again), over a script's words as spoken, in time
 * linear in its length.
 *
 *   repeats(words, { least, window, count? })
 *     words  [{norm, start, end}] in the order said (lines.js · sayingsOf: across sentence and line ends)
 *     → [{ earlier: [i0, i1], later: [j0, j1], gap }]   word indices, inclusive; gap in seconds (0 or more), from the
 *       earlier saying's last word's end to the later one's first word's start
 *
 * The rule:
 * 1. A run of `least` words (compared as normSpeech compares, so case, punctuation and a number's digits aside) is said
 *    again at j when the same run was said at an earlier i that ENDED before j began (i + least ≤ j: a saying that starts
 *    inside the one before it is the same breath, not a saying again), and j starts at most `window` seconds after that
 *    saying's last word ended. Of the earlier sayings the nearest is taken: it is the one in the window, if any is.
 * 2. Found at its first `least` words, a run said again is grown word by word while the two sayings go on alike (and the
 *    earlier still ends before the later begins), so a longer repeat is ONE finding, never one per `least`-word window
 *    inside it. The words of a later saying already reported are not looked at again as the start of another, but they
 *    are still remembered as sayings for what comes after — so a phrase said three times is two findings, the second
 *    against the first and the third against the second.
 *
 * WHY linear: a script is the caller's input, as long or as hostile as it likes ("the the the …"). Each position builds
 * one key of `least` words, keeps at most `least` earlier positions per key (the overlapping ones are all within
 * `least` of it, so the nearest that ended before it is always kept) and looks at those, and each word is grown over at
 * most once — at most about 2·least·n + n steps, `count` (a test's counter) called once for each.
 */

export function repeats(words, { least, window, count = undefined }) {
  const tick = count ?? (() => {}), recent = new Map(), out = [], n = words.length;
  let covered = -1;   // the last word of a later saying already reported
  for (let j = 0; j + least <= n; j += 1) {
    const parts = new Array(least);
    for (let k = 0; k < least; k += 1) { tick(); parts[k] = words[j + k].norm; }
    const key = parts.join(' '), seen = recent.get(key);
    if (seen && j > covered) {
      let i = -1;
      for (let k = seen.length - 1; k >= 0; k -= 1) { tick(); if (seen[k] + least <= j) { i = seen[k]; break; } }
      const gap = i < 0 ? Infinity : words[j].start - words[i + least - 1].end;
      if (gap <= window + 1e-9) {   // the window includes its edge; 1e-9 keeps 40.1 − 32.1 from missing 8
        let a = i + least - 1, b = j + least - 1;
        while (b + 1 < n && a + 1 < j && words[a + 1].norm === words[b + 1].norm) { tick(); a += 1; b += 1; }
        // the gap said is the whole run's: from the earlier saying's last word (grown) to the later one's first
        out.push({ earlier: [i, a], later: [j, b], gap: Math.max(0, words[j].start - words[a].end) });
        covered = b;
      }
    }
    if (seen) { seen.push(j); if (seen.length > least) seen.shift(); } else recent.set(key, [j]);
  }
  return out;
}
