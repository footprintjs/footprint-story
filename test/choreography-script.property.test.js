// Round 2 · the script checks as properties, seeded (FC_RUNS=20000 npm test runs a deep sweep):
//  1. a script with no repeated run of `least` words gives no said-again warning, whatever its case, punctuation, line
//     breaks or digits;
//  2. said-again warns exactly when a quadratic oracle finds two sayings of one `least`-word run, the later starting
//     after the earlier ended and within the window of its end — with times from the estimate or from a voice;
//  3. one-name warns once for each not-name said, at its word's time, and never for a script that says none.
// Every word comes from a made-up vocabulary.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { saidAgain, oneName, CHOREOGRAPHY } from '../choreography.js';

const RUNS = Number(process.env.FC_RUNS) || 300;
const SEED = 20261203;
/** Canonical words, as a voice says them; "three" and "seven" are sometimes written as digits. */
const WIDE = ['amber', 'river', 'stone', 'quiet', 'lamp', 'north', 'cedar', 'bell', 'paper', 'field', 'three', 'seven', 'cloud', 'iron', 'maple', 'tide', 'ember', 'glass', 'moss', 'wheel', 'harbor', 'linen', 'copper', 'meadow', 'pebble', 'lantern', 'willow', 'garnet', 'thistle', 'orchard', 'fern', 'basket', 'candle', 'ladder', 'mirror', 'pillow', 'saddle', 'tunnel', 'velvet', 'whistle'];
const NARROW = ['amber', 'river', 'three', 'stone', 'lamp'];
const DIGITS = { three: '3', seven: '7' };

/** One word as a script might write it: any case, maybe a digit, maybe punctuation after it. */
const shownArb = (word) => fc.record({ upper: fc.constantFrom('lower', 'Title', 'UPPER'), digit: fc.boolean(), mark: fc.constantFrom('', '', '', ',', '.', '!', '?', ';') })
  .map(({ upper, digit, mark }) => {
    const base = digit && DIGITS[word] ? DIGITS[word] : upper === 'UPPER' ? word.toUpperCase() : upper === 'Title' ? word[0].toUpperCase() + word.slice(1) : word;
    return base + mark;
  });

/** A script: canonical words, how each is written, where lines break, and — voiced — each word's duration and the pause after it. */
const scriptArb = (vocab, most, least = 0) => fc.array(fc.constantFrom(...vocab), { minLength: least, maxLength: most }).chain((words) => fc.record({
  words: fc.constant(words),
  shown: fc.tuple(...words.map(shownArb)),
  breaks: fc.array(fc.boolean(), { minLength: words.length, maxLength: words.length }),
  voice: fc.boolean(),
  times: fc.array(fc.record({ say: fc.double({ min: 0.05, max: 1.5, noNaN: true }), pause: fc.double({ min: 0, max: 2, noNaN: true }) }), { minLength: words.length, maxLength: words.length }),
}));

/** The script as lines, and each canonical word's start and end on the film (the oracle's own clock, worked out here). */
function linesOf({ words, shown, breaks, voice, times }) {
  const lines = [], clock = [], per = 1 / CHOREOGRAPHY.speakingRate.value;
  let line = null, t = 0;
  words.forEach((w, k) => {
    if (!line) { line = { text: [], at: t, words: [] }; lines.push(line); }
    const start = t, end = voice ? t + times[k].say : t + per;
    clock.push({ word: w, start, end });
    line.text.push(shown[k]);
    if (voice) line.words.push({ text: w, start: start - line.at, end: end - line.at });
    t = voice ? end + times[k].pause : end;
    if (breaks[k]) line = null;
  });
  // estimated lines are left to the check's own chaining from line to line (no `at`): the same back-to-back clock as here
  return { lines: lines.map((l) => (voice ? { text: l.text.join(' '), at: l.at, words: l.words } : { text: l.text.join(' ') })), clock };
}

/** The quadratic oracle: two sayings of one run of `least` words, the later starting after the earlier ended, within the window. */
function oracle(clock, least, window) {
  for (let j = 0; j + least <= clock.length; j += 1) {
    for (let i = 0; i + least <= j; i += 1) {
      let same = true;
      for (let k = 0; k < least && same; k += 1) same = clock[i + k].word === clock[j + k].word;
      if (same && clock[j].start - clock[i + least - 1].end <= window + 1e-9) return true;
    }
  }
  return false;
}
const anyRepeat = (words, least) => { const seen = new Set(); for (let j = 0; j + least <= words.length; j += 1) { const key = words.slice(j, j + least).join(' '); if (seen.has(key)) return true; seen.add(key); } return false; };

test('a script with no repeated run of `least` words gives no said-again warning — any case, punctuation, digits or line breaks', () => {
  let judged = 0;
  fc.assert(fc.property(scriptArb(WIDE, 40), fc.integer({ min: 2, max: 5 }), (script, least) => {
    fc.pre(!anyRepeat(script.words, least));
    const r = saidAgain(linesOf(script).lines, { least, window: 600 });
    assert.deepEqual(r.findings.filter((f) => f.level === 'warn'), []);
    if (script.words.length) judged += 1;
  }), { numRuns: RUNS, seed: SEED });
  assert.ok(judged > RUNS / 2, `most scripts say something (${judged} of ${RUNS})`);
});

test('said-again warns exactly when the quadratic oracle finds a run said again inside the window — estimated or voiced', () => {
  let found = 0, voicedFound = 0;
  fc.assert(fc.property(scriptArb(NARROW, 24, 8), fc.integer({ min: 2, max: 4 }), fc.double({ min: 0.2, max: 10, noNaN: true }), (script, least, window) => {
    const { lines, clock } = linesOf(script), r = saidAgain(lines, { least, window });
    const warned = r.findings.some((f) => f.level === 'warn'), expected = oracle(clock, least, window);
    assert.equal(warned, expected, JSON.stringify({ lines, least, window }));
    if (expected) { found += 1; if (script.voice) voicedFound += 1; }
  }), { numRuns: RUNS, seed: SEED + 1 });
  assert.ok(found > RUNS / 4 && voicedFound > RUNS / 10, `repeats are found, voiced ones too (${found}, ${voicedFound} of ${RUNS})`);
});

test('one-name warns once for each not-name said, at its word\'s time, and never for a script that says none', () => {
  const glossary = { lantern: { names: ['lantern'], not: ['lamp', 'torch light'] } }, vocab = WIDE.filter((w) => w !== 'lantern' && w !== 'lamp');
  fc.assert(fc.property(scriptArb(vocab, 30), fc.array(fc.nat(), { maxLength: 4 }), (script, places) => {
    const words = [...script.words], shown = [...script.shown], breaks = [...script.breaks], times = [...script.times];
    const at = [...new Set(places.map((p) => p % (words.length + 1)))].sort((a, b) => b - a);
    for (const p of at) { words.splice(p, 0, 'lamp'); shown.splice(p, 0, 'Lamp,'); breaks.splice(p, 0, false); times.splice(p, 0, { say: 0.3, pause: 0 }); }
    const { lines, clock } = linesOf({ ...script, words, shown, breaks, times }), r = oneName(lines, glossary);
    const called = r.findings.filter((f) => f.level === 'warn');
    const want = clock.filter((c) => c.word === 'lamp').map((c) => `"lantern" is called "Lamp" at ${script.voice ? '' : 'about '}${c.start.toFixed(1)} s; its names are "lantern"`);
    assert.deepEqual(called.map((f) => f.message), want.slice(0, CHOREOGRAPHY.mostFindings.value));
  }), { numRuns: RUNS, seed: SEED + 2 });
});
