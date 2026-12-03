/**
 * A film's script, read: its lines in the order said — the narration step's line (`{id, text}`, src/voice/narrate.js,
 * '' says nothing) with what a script check needs to time it.
 *
 *   readLines([{ id?, text, at?, words?, slots? }, …], what = 'lines', rules = DEFAULT_RULES)
 *     → the lines, checked and frozen, as given — or a refusal naming the line and the field:
 *       "choreography: lines[3].at is at or after lines[2]'s start (12.0 s) — not 10"
 *   sayingsOf(lines) → {words: [{raw, norm, line, start, end}], lines: [{who, at, end, voiced, count, unspaced}], rules}
 *
 *   id     the line's name (optional; a name once): findings name the line by it, else as lines[i]
 *   text   the line as written ('' says nothing), at most 10,000 letters
 *   at     its start on the film, seconds (optional): left out, it starts where the line before it ends (0 for the first)
 *          — so a script with no times yet is said back to back, no pause assumed between lines (a pause the film adds
 *          only moves sayings further apart: back to back reports more)
 *   words  the voice's timed words, [{text, start, end}] in seconds from the line's start (a clip's `words`, as
 *          footprint-story/voice · clipFor gives them): left out, the line is timed by the estimate (said.js)
 *   slots  the line's slots, [[shown, spoken], …], as src/spoken · spokenMap takes them: a number said by hand
 *
 * The lines' words as spoken — and so the reading's cost — are worked out once, as they are read, and remembered for the
 * frozen list (a WeakMap), so the two script critics read nothing twice. WHY refuse rather than skip: a check over a line it
 * could not time would pass what it never heard.
 */
import { CHOREOGRAPHY } from './numbers.js';
import { refuse, shown, readRecord, readList, readName, readNumber, guarded } from './read.js';
import { moment } from './words.js';
import { DEFAULT_RULES, saidWords, timed, endOf } from './said.js';
import { cutTo } from './words.js';
import { UNSPACED } from '../spoken/unspaced.js';

export const LINE_KEYS = Object.freeze(['id', 'text', 'at', 'words', 'slots']);
/** The most letters one line's text holds. Ours: a bound, ten times a storyboard's notes (src/storyboard/words.js · MOST.notes). */
export const MOST_TEXT = 10000;
const SAID = new WeakMap();

/**
 * The voice's timed words, read: [{text, start, end}], starts in order, each start at or before its end, and each end at
 * most CHOREOGRAPHY.wordOverlap past the next word's start — a voice says its words in turn. WHY end too: one word's end
 * stretched far into the future both hides a repeat after it and makes an earlier saying seem to end just before a later
 * one; a word's end is a time a check measures from, so it is held to the next word.
 */
function readVoice(v, what) {
  const most = CHOREOGRAPHY.mostWords.value, overlap = CHOREOGRAPHY.wordOverlap.value;
  return Object.freeze(readList(v, what, most).map((w, k) => {
    const at = `${what}[${k}]`, r = readRecord(w, ['text', 'start', 'end'], at);
    if (typeof r.text !== 'string' || r.text.length > MOST_TEXT) refuse(`${at}.text is the word as the voice said it — not ${shown(r.text)}`);
    readNumber(r.start, `${at}.start`, { lo: 0 });
    readNumber(r.end, `${at}.end`, { lo: r.start });
    return Object.freeze({ text: r.text, start: r.start, end: r.end });
  }).map((w, k, all) => {   // the order of the starts first, so a word said out of order is named as that
    if (k && w.start < all[k - 1].start) refuse(`${what}[${k}].start is at or after the word before it (${all[k - 1].start} s) — not ${w.start}: a voice says its words in order`);
    return w;
  }).map((w, k, all) => {
    if (k + 1 < all.length && w.end > all[k + 1].start + overlap) refuse(`${what}[${k}].end is at most the next word's start (${all[k + 1].start} s) plus ${overlap} s — not ${w.end}: a voice says its words in turn`);
    return w;
  }));
}

/** The slots, read as plain pairs (a getter is never run); spokenMap checks what they say. */
const readSlots = (v, what) => Object.freeze(readList(v, what, 1024).map((pair, k) => Object.freeze(readList(pair, `${what}[${k}]`, 2))));

/** The lines, read (see the module's header). */
export function readLines(v, what = 'lines', rules = DEFAULT_RULES) {
  return guarded(what, () => readAll(v, what, rules));
}

function readAll(v, what, rules) {
  const list = readList(v, what, CHOREOGRAPHY.mostLines.value), ids = new Set(), out = [], words = [], lines = [];
  let end = 0, start = null, letters = 0, timedWords = 0, before = null;   // before: the last line's voice and start
  list.forEach((x, i) => {
    const at = `${what}[${i}]`, r = readRecord(x, LINE_KEYS, at);
    if (typeof r.text !== 'string' || r.text.length > MOST_TEXT) refuse(`${at}.text is the line as written ('' says nothing), at most ${MOST_TEXT} letters — not ${shown(r.text)}`);
    letters += r.text.length;
    if (letters > CHOREOGRAPHY.mostLetters.value) refuse(`${what}: a script check reads at most ${CHOREOGRAPHY.mostLetters.value} letters — ${at} passes it: check the script in parts`);
    if (r.id !== undefined) {
      readName(r.id, `${at}.id`);
      if (ids.has(r.id)) refuse(`${at}.id is ${JSON.stringify(cutTo(r.id, 40))} again: one line a name`);
      ids.add(r.id);
    }
    if (r.at !== undefined) {
      readNumber(r.at, `${at}.at`, { lo: 0 });
      if (start !== null && r.at < start) refuse(`${at}.at is at or after ${what}[${i - 1}]'s start (${moment(start)} s) — not ${r.at}: lines are listed in the order said`);
    }
    const slots = r.slots === undefined ? undefined : readSlots(r.slots, `${at}.slots`);
    const voice = r.words === undefined ? null : readVoice(r.words, `${at}.words`);
    // a voice's words count against the same bounds as the lines' (a hostile list of empty words must not grow the work)
    if (voice) {
      timedWords += voice.length;
      letters += voice.reduce((sum, w) => sum + w.text.length, 0);
      if (timedWords > CHOREOGRAPHY.mostWords.value || letters > CHOREOGRAPHY.mostLetters.value) refuse(`${what}: a script check reads at most ${CHOREOGRAPHY.mostWords.value} timed words and ${CHOREOGRAPHY.mostLetters.value} letters in all — ${at}.words passes it: check the script in parts`);
    }
    const said = saidWords(r.text, { slots, rules }, at);
    if (words.length + said.length > CHOREOGRAPHY.mostWords.value) refuse(`${what}: a script check reads at most ${CHOREOGRAPHY.mostWords.value} words as spoken — ${at} passes it: check the script in parts`);
    start = r.at ?? end;
    // the line before's voice ends where this line starts, at the latest: given an `at`, a word past it is refused; with
    // none (back to back), its last word's end is taken to be this start — one stretched end moves nothing after it
    if (before?.voice?.length) {
      const k = before.voice.length - 1, ends = before.at + before.voice[k].end;
      if (r.at !== undefined && ends > r.at + CHOREOGRAPHY.wordOverlap.value) refuse(`${what}[${i - 1}].words[${k}].end runs to ${ends} s, past ${at}'s start (${r.at} s) by more than ${CHOREOGRAPHY.wordOverlap.value} s: a line's voice ends before the next line starts`);
      const w = before.lastSaid;
      if (w !== null && words[w].end > start) words[w] = Object.freeze({ ...words[w], end: Math.max(words[w].start, start) });
    }
    const t = timed(said, voice, start, at);
    const unspaced = said.filter((w) => UNSPACED.test(w.raw)).map((w) => w.raw);
    for (const w of t) words.push(Object.freeze({ ...w, line: i }));
    end = endOf(t, start);
    before = { voice, at: start, lastSaid: t.length ? words.length - 1 : null };
    lines.push(Object.freeze({ who: r.id ?? at, at: start, end, voiced: voice !== null, count: said.length, unspaced: Object.freeze(unspaced) }));
    out.push(Object.freeze({ ...(r.id !== undefined ? { id: r.id } : {}), text: r.text, ...(r.at !== undefined ? { at: r.at } : {}), ...(voice ? { words: voice } : {}), ...(slots ? { slots } : {}) }));
  });
  const read = Object.freeze(out);
  SAID.set(read, Object.freeze({ words: Object.freeze(words), lines: Object.freeze(lines), rules }));
  return read;
}

/** The lines as said, worked out when they were read; a list read elsewhere (a copy) is read again, by the default rules. */
export function sayingsOf(lines) {
  if (!SAID.has(lines)) return SAID.get(readLines(lines));
  return SAID.get(lines);
}
