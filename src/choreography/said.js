/**
 * A line as said: its words as a voice says them, each with its time on the film. The script checks (R10) compare and
 * time these words, never the text as written.
 *
 *   saidWords(text, {slots, rules}, what)  → [{raw, norm}]   the line's words as spoken (src/spoken · spokenMap, then
 *                                            src/spoken/words.js · wordsOf — the aligner's split), each compared as
 *                                            normSpeech compares (case, punctuation and NFKC forms aside); a word with
 *                                            nothing said is dropped
 *   timed(words, voice, at, what)          → [{raw, norm, start, end}]   each word's seconds on the film
 *   endOf(words, at)                       → where the line is taken to end: its last word's start plus one estimated
 *                                            word (1 ÷ rate), or `at` when it says nothing — where a next line with no
 *                                            `at` starts
 *
 * WHY as spoken: a listener hears "three apples" whether the script shows "3 apples" or "three apples", and hears two
 * different things when one line slots "1999" as "nineteen ninety-nine" and another lets the rules say "one thousand
 * nine hundred ninety-nine" — so a phrase said again, and a name said, are matched in the words the voice says. It is
 * also the only split a voice's timed words line up with: the aligner times the spoken text, word by word.
 *
 * WHY one time law for both sources: before a voice exists, word k of a line said from `at` is given
 * [at + k ÷ rate, at + (k + 1) ÷ rate) at CHOREOGRAPHY.speakingRate (3 words a second, chosen brisk); once it exists,
 * the voice's own word [start, end] (seconds from the line's start, as a clip's `words` and a caption track's are) is
 * moved to `at`. Either way a word has a start and an end on the film, so a window in seconds means the same thing.
 *
 * WHY a line ends at its last word's START plus one estimated word, not at the largest end it was handed: one far end
 * (a voice word stretched to 5000 s) would push every later line away and hide a repeat. Voiced or estimated, the next
 * line starts one brisk word after the last one began — back to back, which reports more.
 */
import { spokenMap } from '../spoken/map.js';
import { checkSlots } from '../spoken/slots.js';
import { autoRules } from '../spoken/rules.js';
import { normSpeech } from '../spoken/normSpeech.js';
import { wordsOf } from '../spoken/words.js';
import { CHOREOGRAPHY } from './numbers.js';
import { refuse } from './read.js';
import { cutTo } from './words.js';

/** The rules a line is said by unless the caller hands its own (the voice was made with them): the library's defaults. */
export const DEFAULT_RULES = autoRules();

/** Words for a refusal: the first few, cut at 60 letters (the first 61 read, however many there are). */
const brief = (words) => JSON.stringify(cutTo(words.slice(0, 61).join(' '), 60));
/** One estimated word, in seconds. */
const PER = () => 1 / CHOREOGRAPHY.speakingRate.value;

/** A line's words as spoken (see the module's header). A slot or a rule the spoken map refuses is refused naming the line. */
export function saidWords(text, { slots, rules }, what) {
  try { if (slots !== undefined) checkSlots(text, slots, { name: what, field: 'slots' }); } catch (e) { refuse(e.message); }
  let map;
  // what fails past the slots is the rules': the spoken map's own refusal says how ("spokenMap: the rules … returned …");
  // anything else a caller's strategy threw is said as the rules' failure, with what they must give back
  try { map = spokenMap(text, { slots, rules }); } catch (e) {
    let said;
    try { said = e instanceof Error ? String(e.message) : String(e); } catch { said = 'a value that cannot be shown'; }
    refuse(said.startsWith('spokenMap:') ? `${what}: ${said}` : `${what}: the rules ${JSON.stringify(cutTo(String(rules?.name ?? ''), 40))} failed (${cutTo(said, 120)}): rules.apply(pieces) gives back the pieces, a list of {shown, spoken, kind}`);
  }
  return wordsOf(map.spoken).map((raw) => ({ raw, norm: normSpeech(raw) })).filter((w) => w.norm);
}

/**
 * Each word's start and end on the film (see the module's header). `voice` is the line's timed words [{text, start, end}]
 * (read and checked by lines.js) or null. The voice's words must spell the line as spoken, letter for letter as normSpeech
 * compares — else they are another text's (the line was edited after it was voiced) and are refused, naming the line.
 * A word of the line takes its start from the voice word its first letter is in, and its end from the one its last
 * letter is in, so a voice that splits a word in two, or runs two together, still times every word.
 */
export function timed(words, voice, at, what) {
  if (!voice) { const per = PER(); return words.map((w, k) => ({ ...w, start: at + k * per, end: at + (k + 1) * per })); }
  const said = voice.map((v) => normSpeech(v.text));
  if (said.join('') !== words.map((w) => w.norm).join('')) {
    refuse(`${what}.words spell ${brief(said.filter(Boolean))} and the line as spoken is ${brief(words.map((w) => w.norm))}: they are another text's words — voice the line again, or give the slots it was voiced with`);
  }
  // the voice words' letter ranges, then each line word's first and last letter found in them, in one pass
  const out = [];
  let v = 0, from = 0;   // voice word v covers letters [from, from + said[v].length)
  const seek = (letter) => { while (from + said[v].length <= letter) { from += said[v].length; v += 1; } return voice[v]; };
  let letter = 0;
  for (const w of words) {
    const first = seek(letter), last = seek(letter + w.norm.length - 1);
    out.push({ ...w, start: at + first.start, end: at + last.end });
    letter += w.norm.length;
  }
  return out;
}

/** Where a line is taken to end (see the module's header). */
export const endOf = (words, at) => (words.length ? words.at(-1).start + PER() : at);
