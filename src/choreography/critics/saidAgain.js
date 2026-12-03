/**
 * R10 · `said-again`: the same run of words spoken again within a few seconds — a wording fault, caught in the script
 * before any voice is spent (design §4, decision 6: 3 words, 8 s, as settings).
 *
 *   measure → one entry per run said again: {who: the line it is said again in, value: the seconds between the earlier
 *             saying's end and this one's start, basis: {kind: 'repeat', phrase, words, at, said, line, saidIn, estimated,
 *             earlier: [i0, i1], later: [j0, j1] (word indices in the script as spoken), window, least}}; a note per line
 *             written without spaces; a stop note past CHOREOGRAPHY.mostPairs growing steps; one clear entry
 *             {who: null, basis: {kind: 'judged', …}}
 *   finding → "\"in the same place\" again at 34.0 s (said at 31.2 s)" · fix "reword one"
 *
 * The run is found by repeats.js (one rule: case, punctuation and a number's digits aside, across sentence and line ends,
 * a longer repeat reported once); its words and their times by lines.js (the voice's word times, else the estimate at
 * CHOREOGRAPHY.speakingRate — then the message says "about", because no voice has fixed the times yet).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineScriptCritic, capped, warn, note } from './critic.js';
import { sayingsOf } from '../lines.js';
import { repeats } from '../repeats.js';
import { moment, phrase, quoted, cutTo } from '../words.js';

/** The setting a check uses when it is given none: decision 6's. */
export const SAID_DEFAULTS = Object.freeze({ window: CHOREOGRAPHY.saidAgainWindow.value, least: CHOREOGRAPHY.saidAgainLeast.value });

/** A line written in a script without spaces: what a script critic cannot count, said as a note entry. */
export const unspacedEntry = (line, what) => ({ who: line.who, value: line.unspaced.length, basis: { kind: 'unspaced', first: cutTo(line.unspaced[0], 40), what } });
export const unspacedNote = (who, basis) => note(`${quoted(who)} has words in a script written without spaces (${quoted(basis.first)}): each run between spaces counts as one word, so ${basis.what} inside it is not found`,
  'check it by ear: this check counts the words between spaces');

export const saidAgainCritic = defineScriptCritic({
  name: 'said-again',
  limit: CHOREOGRAPHY.saidAgainWindow.value,
  idle: 'there are no lines (lines: [{text, at?, words?}, …])',
  idleFor: ({ lines }) => (!lines ? 'there are no lines (lines: [{text, at?, words?}, …])' : !lines.length ? 'the script has no lines' : 'no line says anything: every line is silent'),
  measure({ lines, said }, { count }) {
    if (!lines) return null;
    const s = sayingsOf(lines), { window, least } = said ?? SAID_DEFAULTS;
    if (!s.words.length) return null;
    const { found, stopped } = repeats(s.words, { least, window, count, most: CHOREOGRAPHY.mostPairs.value }), list = capped();
    for (const { earlier, later, gap } of found) {
      const first = s.words[later[0]], was = s.words[earlier[0]], line = s.lines[first.line], before = s.lines[was.line];
      // the quote is cut from the caller's words only for a finding that is kept (capped · add)
      list.add('warn', () => ({ who: line.who, value: gap, basis: { kind: 'repeat', phrase: phrase(s.words, later[0], later[1] + 1), words: later[1] - later[0] + 1, at: first.start, said: was.start, line: line.who, saidIn: before.who, estimated: !line.voiced || !before.voiced, earlier, later, window, least } }));
    }
    for (const line of s.lines) if (line.unspaced.length) list.add('note', () => unspacedEntry(line, 'a repeat'));
    const voiced = s.lines.filter((l) => l.voiced).length;
    const stop = stopped ? [{ who: null, value: stopped.used, basis: { stopped: true, used: stopped.used, most: CHOREOGRAPHY.mostPairs.value, judged: `the words before ${moment(s.words[stopped.at].start)} s judged`, unjudged: `the words from ${moment(s.words[stopped.at].start)} s on`, fix: 'check the script in parts' } }] : [];
    return [...list.entries(), ...stop, { who: null, value: found.length, basis: { kind: 'judged', lines: s.lines.length, words: s.words.length, voiced, estimated: s.lines.length - voiced, window, least } }];
  },
  finding(value, who, basis) {
    if (basis.kind === 'unspaced') return unspacedNote(who, basis);
    if (basis.kind !== 'repeat') return null;
    const about = basis.estimated ? 'about ' : '';
    return warn(`${quoted(basis.phrase)} again at ${about}${moment(basis.at)} s (said at ${about}${moment(basis.said)} s${basis.estimated ? ': times estimated, no voice yet' : ''})`, 'reword one');
  },
});
