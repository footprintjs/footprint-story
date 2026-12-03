// Round 2 · the script checks as properties, seeded (FC_RUNS=20000 npm test runs a deep sweep):
//  1. a script with no repeated run of `least` words gives no said-again warning, whatever its case, punctuation, line
//     breaks or digits;
//  2. said-again agrees with an oracle written from the README's sentence alone (the most recent earlier saying, grown,
//     gated on its END) — with times from the estimate or from a voice;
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

/**
 * The oracle, written from the README's sentence and nothing else (quadratic, on purpose): at word j, take the most recent
 * earlier saying of j's first `least` words that ended before j began; grow the pair while the two go on alike and the
 * earlier still ends before j; j is a saying again when it starts within `window` of that grown saying's END.
 * → for each such j, {j, i, a}: the earlier saying runs from i to a.
 */
function oracle(clock, least, window) {
  const out = [], same = (x, y, k) => { for (let m = 0; m < k; m += 1) if (clock[x + m].word !== clock[y + m].word) return false; return true; };
  for (let j = 0; j + least <= clock.length; j += 1) {
    let i = -1;
    for (let x = j - least; x >= 0; x -= 1) if (same(x, j, least)) { i = x; break; }
    if (i < 0) continue;
    let length = least;
    while (i + length < j && j + length < clock.length && clock[i + length].word === clock[j + length].word) length += 1;
    if (clock[j].start - clock[i + length - 1].end <= window + 1e-9) out.push({ j, i, a: i + length - 1 });
  }
  return out;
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

test('said-again agrees with the oracle written from the README\'s sentence: every saying again it names is reported (whole, or inside a reported one), and every report is one — estimated or voiced', () => {
  let found = 0, voicedFound = 0;
  fc.assert(fc.property(scriptArb(NARROW, 24, 8), fc.integer({ min: 2, max: 4 }), fc.double({ min: 0.2, max: 10, noNaN: true }), (script, least, window) => {
    const { lines, clock } = linesOf(script), r = saidAgain(lines, { least, window }), why = JSON.stringify({ lines, least, window });
    const reported = r.measures['said-again'].filter((m) => m.basis.kind === 'repeat').map((m) => m.basis), expected = oracle(clock, least, window);
    // every report starts at a j the oracle names, with the same earlier saying
    for (const b of reported) assert.deepEqual(expected.find((e) => e.j === b.later[0]) && [b.earlier[0], b.earlier[1]], [expected.find((e) => e.j === b.later[0])?.i, expected.find((e) => e.j === b.later[0])?.a], why);
    // every j the oracle names is reported: at its start, or inside a later saying already reported (partly, never missed)
    for (const { j } of expected) assert.ok(reported.some((b) => b.later[0] <= j && j <= b.later[1]), `${why}: j = ${j} is not reported`);
    // reports go forward and never share a later word
    reported.forEach((b, k) => { if (k) assert.ok(b.later[0] > reported[k - 1].later[1], why); });
    assert.equal(r.findings.some((f) => f.level === 'warn'), expected.length > 0, why);
    if (expected.length) { found += 1; if (script.voice) voicedFound += 1; }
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
