// Unspaced — the scripts written without spaces between words, where a name runs straight on into the next word and a
// word is not what lies between two spaces. ONE pattern, imports nothing: the storyboard door finds a name anywhere in
// such a script (src/storyboard/words.js · saysName), and the script checks say they cannot count its words
// (src/choreography). Moved here from src/storyboard/words.js in 0.43.0, so both read one copy.

/** A letter of a script written without spaces between words (Han, Hiragana, Katakana, Thai, Lao, Khmer, Myanmar). */
export const UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmr}\p{scx=Mymr}]/u;
