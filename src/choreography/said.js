/**
 * A line as said: its words as a voice says them, each with its time on the film. The script checks (R10) compare and
 * time these words, never the text as written.
 *
 *   saidWords(text, {slots, rules}, what)  → [{raw, norm}]   the line's words as spoken (src/spoken · spokenMap, then
 *                                            src/spoken/words.js · wordsOf — the aligner's split), each compared as
 *                                            normSpeech compares (case, punctuation and NFKC forms aside); a word with
 *                                            nothing said is dropped
 *   timed(words, voice, at, what)          → {words: [{raw, norm, start, end}], end}   each word's seconds on the film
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
 */
import { spokenMap } from '../spoken/map.js';
import { checkSlots } from '../spoken/slots.js';
import { autoRules } from '../spoken/rules.js';
import { normSpeech } from '../spoken/normSpeech.js';
import { wordsOf } from '../spoken/words.js';
import { CHOREOGRAPHY } from './numbers.js';
import { refuse } from './read.js';

/** The rules a line is said by unless the caller hands its own (the voice was made with them): the library's defaults. */
export const DEFAULT_RULES = autoRules();

/** Words for a refusal: the first few, cut at 60 letters. */
const brief = (words) => { const s = words.join(' '); return JSON.stringify(s.length > 60 ? `${s.slice(0, 60)}…` : s); };

/** A line's words as spoken (see the module's header). A slot or a rule the spoken map refuses is refused naming the line. */
export function saidWords(text, { slots, rules }, what) {
  let map;
  try {
    if (slots !== undefined) checkSlots(text, slots, { name: what, field: 'slots' });
    map = spokenMap(text, { slots, rules });
  } catch (e) { refuse(e.message.startsWith(what) ? e.message : `${what}: ${e.message}`); }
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
  if (!voice) {
    const per = 1 / CHOREOGRAPHY.speakingRate.value;
    return { words: words.map((w, k) => ({ ...w, start: at + k * per, end: at + (k + 1) * per })), end: at + words.length * per };
  }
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
  return { words: out, end: at + voice.reduce((most, x) => Math.max(most, x.end), 0) };   // a reduce: a spread of 200,000 would overflow the call
}
