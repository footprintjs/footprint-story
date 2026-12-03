// Round 2 · the script checks' work, counted, never timed: a script is the caller's input, as long or as hostile as it
// likes, and the repeated-phrase search and the name search must stay linear in its length at the bounds
// (CHOREOGRAPHY.mostWords words as spoken). `count` is called once per step (repeats.js, names.js); each test states its bound.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saidAgain, oneName, CHOREOGRAPHY } from '../choreography.js';
import { readLines, sayingsOf } from '../src/choreography/lines.js';
import { repeats } from '../src/choreography/repeats.js';
import { nameIndex } from '../src/choreography/names.js';
import { readGlossary } from '../src/choreography/glossary.js';
import { DEFAULT_RULES } from '../src/choreography/said.js';

const MOST = CHOREOGRAPHY.mostWords.value;
/** A script of `n` one-letter words in lines of 5,000 (10,000 letters, a line's most), the words from `word(k)`. */
function script(n, word) {
  const lines = [];
  for (let k = 0; k < n; k += 5000) lines.push({ text: Array.from({ length: Math.min(5000, n - k) }, (_, i) => word(k + i)).join(' ') });
  return readLines(lines);
}
const counted = (run) => { let steps = 0; run(() => { steps += 1; }); return steps; };

test('said-again at the bound: the same word 200,000 times, a short cycle, and a long run each cost at most (2·least + 1) steps a word', () => {
  for (const [name, word] of [['one word', () => 'a'], ['a cycle of three', (k) => 'xyz'[k % 3]], ['a cycle of seven', (k) => 'abcdefg'[k % 7]]]) {
    const { words } = sayingsOf(script(MOST, word));
    assert.equal(words.length, MOST, name);
    for (const least of [2, 3, 32]) {
      const steps = counted((count) => repeats(words, { least, window: 600, count }));
      assert.ok(steps <= (2 * least + 1) * MOST, `${name}, least ${least}: ${steps} steps for ${MOST} words (at most ${(2 * least + 1) * MOST})`);
    }
  }
});

test('said-again at the bound lists 100 and counts the rest exactly: "a" said 200,000 times is 66,665 sayings again of "a a a"', () => {
  const lines = [];
  for (let k = 0; k < MOST; k += 5000) lines.push({ text: Array.from({ length: 5000 }, () => 'a').join(' ') });
  const r = saidAgain(lines);
  assert.equal(r.findings.length, CHOREOGRAPHY.mostFindings.value + 1);
  assert.equal(r.findings.at(-1).message, '66565 more said-again warnings not listed (the first 100 are)');
  assert.equal(r.findings[0].message, '"a a a" again at about 1.0 s (said at about 0.0 s: times estimated, no voice yet)');
  assert.ok(r.measures['said-again'].length <= CHOREOGRAPHY.mostFindings.value + 2, 'the measures of the unlisted are dropped');
});

test('one-name at the bound: the deepest name (32 words) over 200,000 words costs at most 32 steps a word, however many names the glossary holds', () => {
  const { words } = sayingsOf(script(MOST, () => 'a'));
  // a name of 31 "a" and one "b": every word of the script starts a walk 31 deep that never ends in a name
  const deep = readGlossary({ thing: [`${Array.from({ length: 31 }, () => 'a').join(' ')} b`], ...Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`t${i}`, [`name ${i}`]])) });
  const steps = counted((count) => nameIndex(deep, DEFAULT_RULES).said(words, count));
  assert.ok(steps <= 32 * MOST, `${steps} steps for ${MOST} words (at most ${32 * MOST})`);
  assert.ok(steps >= 31 * (MOST - 31), 'and it is that deep: the bound is reached, not dodged');
  // the whole check over it ends, and says what it found
  const r = oneName([{ text: 'a b' }], { thing: ['a b'] });
  assert.deepEqual(r.findings, []);
});
