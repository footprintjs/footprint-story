/**
 * Numbers as the critics' messages say them, one rule each, so every message reads alike:
 *   moment(t)    a time on the film, to a tenth: "95.0"               after(t)  a time to wait for, rounded UP to a hundredth: "11.15"
 *   span(d)      a duration, to a hundredth, trailing zeros dropped: "0.6", "1.07"   need(d)  a need, to a hundredth: "1.00"
 *   pct(share)   a share as whole per cent: "38"                     px(v)     whole px, rounded down for a size: "151"
 *   up(v, k)     rounded UP to k places (a zoom or a width to reach): "0.71"
 *   down(v, k)   rounded DOWN to k places (a zoom that must keep things inside): "0.59"
 *   boxText(b)   "[x0, y0, x1, y1]" in whole px                      quoted(id) "\"name\""
 * WHY up and down: a fix the author follows to the letter must clear the finding, so a time to wait for and a size to
 * reach round up, a zoom that must keep stops inside rounds down. The 1e-9 keeps 11.15 from rounding to 11.16.
 */
const EPS = 1e-9;
export const up = (v, k = 2) => (Math.ceil(v * 10 ** k - EPS) / 10 ** k).toFixed(k);
export const down = (v, k = 2) => (Math.floor(v * 10 ** k + EPS) / 10 ** k).toFixed(k);
export const moment = (t) => t.toFixed(1);
export const after = (t) => up(t, 2);
export const span = (d) => { const s = (Math.round(d * 100) / 100).toFixed(2).replace(/0$/, ''); return s; };
export const need = (d) => d.toFixed(2);
export const pct = (share) => String(Math.round(share * 100));
export const px = (v) => String(Math.floor(v + EPS));
export const boxText = (b) => `[${b.map((v) => Math.round(v)).join(', ')}]`;
export const quoted = (id) => JSON.stringify(id);
/** Names said together: "hero", or "a" and "b", or "a", "b" and "c". */
export const together = (ids) => (ids.length === 1 ? quoted(ids[0]) : `${ids.slice(0, -1).map(quoted).join(', ')} and ${quoted(ids.at(-1))}`);
/**
 * Words said, as a script check quotes them: the words as the voice says them (a number in words), the punctuation at
 * either end dropped, at most 12 words and 120 letters — past that the first are shown, then "…", so a message stays a
 * line a person reads (and within a finding's 400 letters) however long the repeat.
 */
export function phrase(words) {
  const MOST_WORDS = 12, MOST_LETTERS = 120;
  let s = words.slice(0, MOST_WORDS).map((w) => w.raw).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const cut = words.length > MOST_WORDS || s.length > MOST_LETTERS;
  if (s.length > MOST_LETTERS) s = s.slice(0, MOST_LETTERS);
  return cut ? `${s} …` : s;
}
/**
 * Names said together, a few at most: up to `most` of them, each cut at 40 letters, then how many more — `"a", "b" and 4
 * more` — so a glossary of long names or many things still gives a message a person reads (and within 400 letters).
 */
export function someOf(ids, most = 3) {
  const cut = (id) => (id.length > 40 ? `${id.slice(0, 40)}…` : id), shownIds = ids.slice(0, most).map(cut);
  return ids.length > most ? `${shownIds.map(quoted).join(', ')} and ${ids.length - most} more` : together(shownIds);
}
