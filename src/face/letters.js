/**
 * A word's mouth shapes, read from its letters: `code` → teeth, rounded, teeth.
 *
 * WHY letters and not sounds: the voice's timings give words, not phonemes, and a sound dictionary would be megabytes for
 * a mouth that has nine shapes. English spelling is read by the longest pattern first (`igh` before `i`), which is right
 * often enough for a cartoon mouth and wrong on some words (`ough`). For a close-up that must match, hand in a lip-sync
 * tool's cues instead (mouth.js · mouthFromCues). A word in letters this table does not hold (Arabic, digits) gives null,
 * and the mouth opens and shuts once a syllable instead (mouth.js): it never guesses at a script it cannot read.
 */
const VOWEL = 2, SOUND = 1;                      // a vowel is held about twice as long as a consonant
const v = (...shapes) => shapes.map((s) => [s, VOWEL / shapes.length]), c = (...shapes) => shapes.map((s) => [s, SOUND / shapes.length]);
const TABLE = Object.assign(Object.create(null), {
  eigh: v('mid', 'teeth'), ough: v('rounded'), augh: v('rounded'),
  igh: v('open', 'teeth'), tch: c('teeth'), sch: c('teeth'),
  ee: v('teeth'), ea: v('teeth'), ie: v('teeth'), oo: v('pucker'), ew: v('pucker'), ue: v('pucker'), ui: v('pucker'),
  ou: v('open', 'pucker'), ow: v('open', 'pucker'), oa: v('rounded', 'pucker'), oi: v('rounded', 'teeth'), oy: v('rounded', 'teeth'),
  ai: v('mid', 'teeth'), ay: v('mid', 'teeth'), ei: v('mid', 'teeth'), ey: v('mid', 'teeth'), au: v('rounded'), aw: v('rounded'),
  ar: v('open', 'rounded'), er: v('rounded'), ir: v('rounded'), or: v('rounded'), ur: v('rounded'),
  th: c('tongue'), sh: c('pucker'), ch: c('pucker'), ph: c('lip'), wh: c('pucker'), qu: c('teeth', 'pucker'), ck: c('teeth'), ng: c('teeth'),
  a: v('open'), e: v('mid'), i: v('teeth'), o: v('rounded'), u: v('mid'), y: v('teeth'),
  m: c('closed'), b: c('closed'), p: c('closed'), f: c('lip'), v: c('lip'), l: c('tongue'), w: c('pucker'), r: c('rounded'), j: c('pucker'),
});
/** No word anyone says is longer: more letters than this are not read, so a page of text handed in as one word costs nothing. */
const MOST_LETTERS = 64;
const LONGEST = 4, LATIN = /^[a-z]+$/;

/** The shapes of `word`, [[shape, weight]], neighbours that are the same joined; null when the word is not in letters this reads. */
export function shapesOf(word) {
  const letters = String(word).slice(0, MOST_LETTERS).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (!LATIN.test(letters)) return null;
  // a last e after a consonant is not said (code, make), unless it is the word's only vowel (the, be)
  const text = letters.length > 2 && /[^aeiouy]e$/.test(letters) && /[aeiouy]/.test(letters.slice(0, -1)) ? letters.slice(0, -1) : letters;
  const out = [];
  for (let i = 0; i < text.length;) {
    let n = Math.min(LONGEST, text.length - i);
    while (n > 1 && !TABLE[text.slice(i, i + n)]) n -= 1;
    for (const [shape, weight] of TABLE[text.slice(i, i + n)] ?? c('teeth')) {
      if (out.length && out.at(-1)[0] === shape) out.at(-1)[1] = Math.max(out.at(-1)[1], weight);
      else out.push([shape, weight]);
    }
    i += n;
  }
  return out;
}
