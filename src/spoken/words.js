// Words — a line's words as a voice's aligner splits them, and how two lines' words are compared. ONE rule, read by
// the recorded takes (src/voice/takes.js: a line finds its take by these words) and by the script checks
// (src/choreography: a phrase said again, a name said): moved here from src/voice/takes.js in 0.43.0 so the voice door and
// a page that checks a script split a line the same way, with one copy of the rule.
import { normSpeech } from './normSpeech.js';

/** A line's words, as the aligner splits them (on white space). */
export const wordsOf = (text) => text.trim().split(/\s+/);

/** How a line finds its take: its words, each as normSpeech compares it, those with none dropped, one space between. */
export const matchKey = (text) => wordsOf(text).map(normSpeech).filter(Boolean).join(' ');
