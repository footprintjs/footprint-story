// The face door: a mouth from a voice's words, blinks between them, eyes that lead the head, moods, gestures and nods.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { MOUTHS, shapesOf, MOUTH_TIMING, planMouth, mouthFromCues, mouthShapeAt, BLINKS, planBlinks, lidsAt, MOODS, MOOD_SECONDS, moodNumbersAt, GAZE, gazeAt, DARTS, dartAt, GESTURES, gestureAt, NODS, planNods, nodAt } from '../face.js';

const RUNS = { seed: 20261221, numRuns: Number(process.env.FC_RUNS ?? 100) };
const say = (...rows) => rows.map(([word, start, end]) => ({ word, start, end }));
const names = (word) => shapesOf(word).map(([s]) => s);
/** Words one after another, each at least as long as a short one is said, with some pauses. */
const speech = fc.array(fc.tuple(fc.constantFrom('hello', 'maybe', 'code', 'the', 'browser', 'moon', 'five', 'through', 'مرحبا', '42', 'I'), fc.integer({ min: 8, max: 60 }), fc.integer({ min: 0, max: 60 })), { maxLength: 30 })
  .map((rows) => { let t = 0; return rows.map(([word, long, gap]) => { const start = t + gap / 100; t = start + long / 100; return { word, start, end: t }; }); });

test('a word is read by its longest patterns: ee, igh and th are one shape each, a last e is silent, doubled letters join', () => {
  assert.deepEqual(names('see'), ['teeth']);
  assert.deepEqual(names('sigh'), ['teeth', 'open', 'teeth']);
  assert.deepEqual(names('light'), ['tongue', 'open', 'teeth']);
  assert.deepEqual(names('code'), ['teeth', 'rounded', 'teeth']);
  assert.deepEqual(names('the'), ['tongue', 'mid'], 'an only vowel is said');
  assert.deepEqual(names('moon'), ['closed', 'pucker', 'teeth']);
  assert.deepEqual(names('Bubble!'), names('bubble'), 'case and punctuation say nothing');
  assert.deepEqual(names('éa'), names('ea'), 'a letter with a mark is read as the letter');
});

test('a word in letters it does not read is said to be so, and its mouth opens and shuts by the syllable instead', () => {
  assert.equal(shapesOf('مرحبا'), null);
  assert.equal(shapesOf('42'), null);
  assert.equal(shapesOf(''), null);
  const keys = planMouth(say(['مرحبا', 1, 1.68]));
  assert.ok(keys.filter((k) => k.mouth === 'mid').length >= 3);
});

test('the lips meet on m, b and p, and stay met long enough for any frame of 24 a second to catch', () => {
  const keys = planMouth(say(['maybe', 1, 1.5]));
  const met = []; for (let t = 0.9; t < 1.6; t += 0.001) if (mouthShapeAt(keys, t).open < 0.001) met.push(t);
  assert.ok(met.some((t) => t > 1.2 && t < 1.45), 'the b in the middle');
  for (let phase = 0; phase < 1 / 24; phase += 0.004) { let least = 1; for (let f = 0; f < 60; f++) { const t = phase + f / 24; if (t > 1.2 && t < 1.45) least = Math.min(least, mouthShapeAt(keys, t).open); } assert.ok(least < 0.06, `a frame ${phase.toFixed(3)} s off sees ${least.toFixed(3)}`); }
});

test('the mouth is shut before the first word, in a pause, and after the last', () => {
  const keys = planMouth(say(['open', 1, 1.4], ['door', 3, 3.4]));
  for (const t of [0, 0.5, 2.2, 4, 100]) assert.deepEqual(mouthShapeAt(keys, t), { open: 0, wide: 0, round: 0 });
  assert.deepEqual(mouthShapeAt([], 1), { open: 0, wide: 0, round: 0 });
  assert.ok(mouthShapeAt(keys, 1.05).open > 0.1, 'and open in it');
});

test('a lip-sync tool\'s cues give the same kind of keys, and a letter it does not know is named', () => {
  const keys = mouthFromCues([{ value: 'X', start: 0, end: 0.2 }, { value: 'D', start: 0.2, end: 0.5 }, { value: 'A', start: 0.5, end: 0.6 }]);
  assert.ok(keys.some((k) => k.mouth === 'open') && keys.some((k) => k.mouth === 'closed'));
  assert.ok(Math.abs(mouthShapeAt(keys, 0.35 - MOUTH_TIMING.lead).open - MOUTHS.open.open) < 1e-9);
  assert.throws(() => mouthFromCues([{ value: 'Q', start: 0, end: 1 }]), /"Q" is not a mouth letter \(A, B/);
});

test('words that are not timed words are refused where they are', () => {
  assert.throws(() => planMouth('hello'), /words must be a list/);
  assert.throws(() => planMouth([{ word: 'a', start: 0, end: 1 }, { word: 'b', start: 2, end: 1 }]), /words\[1\] must be/);
  assert.throws(() => planMouth([{ word: 'a', start: NaN, end: 1 }]), /words\[0\]/);
  assert.throws(() => planMouth([{ word: 'مرحبا', start: 0, end: 1e9 }]), /from 0 to 36000/);
});

test('no word costs more than a word: one that lasts for hours, or a page of text as one, plans a short list at once', () => {
  assert.ok(planMouth([{ word: 'مرحبا', start: 0, end: 36000 }]).length <= 140);
  const t0 = performance.now();
  assert.ok(planMouth([{ word: 'mississippi'.repeat(100000), start: 0, end: 1 }]).length < 40);
  assert.ok(performance.now() - t0 < 500);
});

test('any speech: keys rise in time, name known shapes, and the mouth stays in range and never jumps', () => {
  fc.assert(fc.property(speech, (words) => {
    const keys = planMouth(words);
    keys.forEach((k, i) => { assert.ok(MOUTHS[k.mouth]); if (i) assert.ok(k.at > keys[i - 1].at); });
    let was = mouthShapeAt(keys, 0);
    for (let t = 0; t < (words.at(-1)?.end ?? 0) + 1; t += 1 / 240) {
      const now = mouthShapeAt(keys, t);
      assert.ok(now.open >= 0 && now.open <= 1 && Math.abs(now.wide) <= 1 && now.round >= 0 && now.round <= 1);
      assert.ok(Math.abs(now.open - was.open) < 0.75, `at ${t}`);
      was = now;
    }
  }), RUNS);
});

test('blinks keep apart, fit in the film, are the same every time, and one mid-word moves to a gap in reach', () => {
  fc.assert(fc.property(speech, fc.integer({ min: 0, max: 60 }), fc.string({ maxLength: 8 }), (words, seconds, seed) => {
    const blinks = planBlinks({ seconds, words, seed });
    assert.deepEqual(blinks, planBlinks({ seconds, words, seed }));
    blinks.forEach((at, i) => { assert.ok(at >= 0 && at <= seconds); if (i) assert.ok(at - blinks[i - 1] >= BLINKS.apart); });
  }), RUNS);
  const word = { word: 'extraordinary', start: 0, end: 0 }, plain = planBlinks({ seconds: 6, seed: 'a' })[0];
  const [moved] = planBlinks({ seconds: 6, seed: 'a', words: [{ ...word, start: plain - 0.3, end: plain + 0.5 }] });
  assert.ok(moved < plain && moved > plain - 0.5, `${moved} beside ${plain}`);
  assert.equal(planBlinks({ seconds: 60, every: Infinity }).length, 0);
  assert.ok(planBlinks({ seconds: 6, looks: [2] }).includes(2), 'a big look brings its own');
  assert.throws(() => planBlinks({ seconds: 6, every: 0 }), /every/);
  assert.throws(() => planBlinks({ seconds: -1 }), /seconds/);
});

test('the lids shut fast, stay, and open slower', () => {
  assert.equal(lidsAt([1], 1), 0);
  assert.equal(lidsAt([1], 1 + BLINKS.close + BLINKS.shut / 2), 1);
  assert.ok(lidsAt([1], 1 + BLINKS.close / 2) > 0.4 && lidsAt([1], 1 + BLINKS.close + BLINKS.shut + BLINKS.open / 2) > 0.4);
  assert.equal(lidsAt([1], 2), 0);
});

test('a mood eases in from the one before it, and an unknown one is named', () => {
  assert.equal(moodNumbersAt([], 5), MOODS.calm);
  const keys = [{ at: 1, mood: 'happy' }, { at: 1.1, mood: 'sad' }];
  assert.ok(Math.abs(moodNumbersAt(keys, 1.1 + MOOD_SECONDS).smile - MOODS.sad.smile) < 1e-9);
  let was = moodNumbersAt(keys, 0.9); for (let t = 0.9; t < 2; t += 0.005) { const now = moodNumbersAt(keys, t); assert.ok(Math.abs(now.smile - was.smile) < 0.09); was = now; }
  assert.throws(() => moodNumbersAt([{ at: 0, mood: 'constructor' }], 1), /"constructor" is not a mood \(calm/);
});

test('the eyes get there first, the head follows with most of a big look, and a small look is the eyes alone', () => {
  const look = (yaw, t) => gazeAt([{ at: 1, to: { yaw, pitch: 0 } }], t);
  assert.deepEqual(look(40, 1), { head: { yaw: 0, pitch: 0 }, eyes: { yaw: 0, pitch: 0 } });
  const early = look(28, 1 + GAZE.eyes);
  assert.ok(early.eyes.yaw > 20 && early.head.yaw < 3);
  const late = look(40, 3);
  assert.ok(Math.abs(late.head.yaw + late.eyes.yaw - 40) < 1e-9 && late.head.yaw > late.eyes.yaw);
  assert.ok(look(6, 3).head.yaw === 0 && Math.abs(look(6, 3).eyes.yaw - 6) < 1e-9);
  const far = look(170, 5);
  assert.ok(far.head.yaw === GAZE.headYaw && far.eyes.yaw === GAZE.eyeYaw, 'neither turns further than it can');
  const moving = gazeAt([{ at: 0, to: (t) => ({ yaw: t, pitch: 0 }) }], 20);
  assert.ok(Math.abs(moving.head.yaw + moving.eyes.yaw - 20) < 1e-9, 'a moving thing is followed');
});

test('the eyes\' small jumps are held, small, and the same in whatever order frames are drawn', () => {
  assert.deepEqual(dartAt('a', 0.1), dartAt('a', DARTS.seconds - 0.1));
  assert.notDeepEqual(dartAt('a', 0.1), dartAt('a', DARTS.seconds + 0.1));
  for (let t = 0; t < 40; t += 0.7) { const d = dartAt('b', t); assert.ok(Math.abs(d.yaw) <= DARTS.yaw && Math.abs(d.pitch) <= DARTS.pitch); }
});

test('a gesture starts and ends with the arms at rest, and a left-handed one is its mirror', () => {
  const rest = gestureAt([], 0);
  for (const [name, g] of Object.entries(GESTURES)) {
    const at = (t, hand) => gestureAt([{ at: 1, name, seconds: g.seconds, hand, aim: 20 }], t);
    assert.deepEqual(at(1), rest, name);
    assert.deepEqual(at(1.001 + g.seconds), rest, name);
    const middle = at(1 + g.seconds * 0.4);
    assert.notDeepEqual(middle, rest, name);
    if (g.right && !g.left) { const left = at(1 + g.seconds * 0.4, 'left'); assert.equal(left.left.raise, middle.right.raise); assert.deepEqual(left.right, rest.right); }
  }
  const aimed = (hand) => gestureAt([{ at: 0, name: 'point', seconds: 2, hand, aim: 30 }], 1);
  assert.equal(aimed('left').left.out, 30, 'to its own left is outward for the left arm');
  assert.equal(aimed('right').right.out, -30, 'and across the body for the right');
  assert.throws(() => gestureAt([{ at: 0, name: 'dab', seconds: 1 }], 0.5), /"dab" is not a gesture \(wave/);
});

test('a speaker nods on the first word after a pause and on a long one, not on every word', () => {
  const nods = planNods(say(['Every', 0, 0.3], ['page', 0.3, 0.5], ['you', 0.5, 0.6], ['extraordinary', 2, 2.9], ['is', 2.9, 3]));
  assert.deepEqual(nods.map((n) => n.at), [0, 2]);
  assert.ok(nods.every((n) => n.deg >= NODS.least && n.deg <= NODS.most));
  assert.equal(nodAt(nods, 0), 0);
  assert.ok(Math.abs(nodAt(nods, NODS.down) - nods[0].deg) < 1e-9);
  assert.equal(nodAt(nods, 1.5), 0);
});
