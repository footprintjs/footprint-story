// footprint-story — what a film and a deck share. This door: what a voice says and what a caption shows. Pure: runs
// anywhere (browser or Node); nothing beneath it imports a Node module. The voice port and the clip cache are behind
// 'footprint-story/voice' (Node only); how things move is behind 'footprint-story/motion' (pure).

// spoken — one text as shown and as spoken
export { normSpeech } from './src/spoken/normSpeech.js';
export { wordsOf } from './src/spoken/words.js';
export { numberWords } from './src/spoken/digits.js';
export { SPELL, SAY, autoRules } from './src/spoken/rules.js';
export { findSlot, checkSlots } from './src/spoken/slots.js';
export { spokenMap, spokenOffset, unsaidDigits } from './src/spoken/map.js';
export { shownWords } from './src/spoken/shownWords.js';

// sentences — as a voice script splits them, and where each starts in a clip
export { sentences, saidSentences } from './src/sentences/sentences.js';
export { sentenceStarts } from './src/sentences/starts.js';

// captions — cues by sentence or by word, one file writer, its reader
export { captionCues } from './src/captions/cues.js';
export { captionChunks, captionAt, FILE_CHUNKS } from './src/captions/chunks.js';
export { stamp, captionFile, readCaptions } from './src/captions/file.js';

// chapters — YouTube's rule, its clock and its parser
export { clockText, readChapters, youtubeChapters } from './src/chapters/chapters.js';

// said — a row of a reply is one line, whatever a project's files put in it
export { oneLine, isOneLine, errorText } from './src/said/oneline.js';

// differs — a part that differs from the real thing says so: the rules and default words a deck and a film share
export { timeWords, analogyWords, differsFactors, foldDiffers, timeProblem, differsStatements, differsLines, differsProblem, differsEnglish, DIFFERS_MOST, DIFFERS_SAID_MOST, DIFFERS_TIME_MOST, DIFFERS_ANALOGY } from './src/differs/differs.js';
