// Round 2 · the script checks (R10): said-again and one-name, one test per row of src/choreography/README.md's case table
// (rows S1–S14, N1–N12), then every refusal in words naming the line and the field, the glossary's keys taken as data,
// and checkChoreography and runChoreographyCheck judging the same lines. Every sentence is made up for the case it tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saidAgain, oneName, checkChoreography, CHOREOGRAPHY } from '../choreography.js';
import { runChoreographyCheck } from '../choreographyflow.js';
import { autoRules } from '../index.js';
import { film, mark, said } from './choreographyFrames.js';

/** A voice's timed words for `text` as spoken: each word `per` seconds, starting `lead` seconds into the line. */
const voiced = (spoken, { per = 0.25, lead = 0 } = {}) => spoken.split(' ').map((text, k) => ({ text, start: lead + k * per, end: lead + (k + 1) * per }));
const warnings = (r) => r.findings.filter((f) => f.level === 'warn').map(said);
const notes = (r) => r.findings.filter((f) => f.level === 'note').map(said);

// ── said-again ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('S1 · a repeat inside the window, voiced: the design\'s own message, with the times the voice gave', () => {
  const r = saidAgain([
    { id: 'a', text: 'They waited in the same place.', at: 30, words: [{ text: 'They', start: 0, end: 0.3 }, { text: 'waited', start: 0.3, end: 0.8 }, { text: 'in', start: 1.2, end: 1.3 }, { text: 'the', start: 1.3, end: 1.4 }, { text: 'same', start: 1.4, end: 1.7 }, { text: 'place.', start: 1.7, end: 2.1 }] },
    { id: 'b', text: 'And then, in the same place, it rained.', at: 33, words: [{ text: 'And', start: 0, end: 0.2 }, { text: 'then,', start: 0.2, end: 0.6 }, { text: 'in', start: 1, end: 1.1 }, { text: 'the', start: 1.1, end: 1.2 }, { text: 'same', start: 1.2, end: 1.5 }, { text: 'place,', start: 1.5, end: 1.9 }, { text: 'it', start: 2, end: 2.1 }, { text: 'rained.', start: 2.1, end: 2.6 }] },
  ]);
  assert.deepEqual(warnings(r), ['"in the same place" again at 34.0 s (said at 31.2 s) · fix: reword one']);
  assert.deepEqual(r.findings.map((f) => [f.critic, f.who]), [['said-again', 'b']]);
  assert.deepEqual(r.notRun, []);
  const entry = r.measures['said-again'].find((m) => m.basis.kind === 'repeat');
  assert.deepEqual({ ...entry.basis, gap: +entry.value.toFixed(6) }, { kind: 'repeat', phrase: 'in the same place', words: 4, at: 34, said: 31.2, line: 'b', saidIn: 'a', estimated: false, earlier: [2, 5], later: [8, 11], window: 8, least: 3, gap: 1.9 });   // from "place." (32.1 s) to "in" (34.0 s)
});

test('S2 · outside the window: the gap from the earlier saying\'s end to the later one\'s start is past 8 s — nothing; exactly 8 s is inside', () => {
  const a = { text: 'Meet me at the old gate.', at: 0, words: voiced('Meet me at the old gate.', { per: 0.5 }) };   // "old gate." ends at 3.0 s
  const at = (start) => saidAgain([a, { text: 'We left the old gate open.', at: start, words: voiced('We left the old gate open.', { per: 0.5 }) }]);
  // "the old gate" ends at 3.0 s (said at 1.5 s); its second saying starts 1.0 s into the later line
  assert.deepEqual(warnings(at(10)), ['"the old gate" again at 11.0 s (said at 1.5 s) · fix: reword one']);   // 8.0 s: inside
  assert.deepEqual(warnings(at(10.5)), []);                                                                 // 8.5 s: outside
  assert.equal(at(10.5).measures['said-again'].find((m) => m.basis.kind === 'judged').value, 0, 'judged, and clear');
});

test('S3 · a longer repeat is reported once, whole — not once per 3-word window inside it', () => {
  const r = saidAgain([{ text: 'Go through the red door at the end of the hall.' }, { text: 'Yes, the red door at the end of the hall, again.' }]);
  assert.deepEqual(warnings(r), ['"the red door at the end of the hall" again at about 4.0 s (said at about 0.7 s: times estimated, no voice yet) · fix: reword one']);
  // eleven words at 3 a second: the second line starts at 3.67 s and says "the" second
});

test('S3b · a repeat longer than 12 words is quoted by its first 12 and "…", so the message stays a line', () => {
  const text = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen';
  assert.deepEqual(warnings(saidAgain([{ text }, { text }])).map((m) => m.split(' again')[0]), ['"one two three four five six seven eight nine ten eleven twelve …"']);
  const long = 'x'.repeat(130);
  assert.deepEqual(warnings(saidAgain([{ text: `${long} b c` }, { text: `${long} b c` }])).map((m) => m.split(' again')[0]), [`"${'x'.repeat(120)} …"`]);
});

test('S4 · a run that crosses a line end (and a sentence end) is one run, as a listener hears it', () => {
  const r = saidAgain([{ id: 'one', text: 'They sat by the' }, { id: 'two', text: 'window. All day.' }, { id: 'three', text: 'Now by the window it is cold.' }]);
  assert.deepEqual(warnings(r), ['"by the window" again at about 2.7 s (said at about 0.7 s: times estimated, no voice yet) · fix: reword one']);
  assert.equal(r.findings[0].who, 'three');
  const across = saidAgain([{ text: 'It ends here. Then we' }, { text: 'Start again.' }, { text: 'It ends here. Then we stop.' }]);
  assert.deepEqual(warnings(across).map((m) => m.split(' again')[0]), ['"It ends here. Then we"']);
});

test('S5 · numbers: shown differently but said alike is a repeat; shown alike but said differently is not', () => {
  // "3" is said "three": the listener hears the same three words
  assert.deepEqual(warnings(saidAgain([{ text: 'There are 3 apples left.' }, { text: 'Only three apples left now.' }])).map((m) => m.split(' again')[0]), ['"three apples left"']);
  // one line lets the rules say 1999, the other slots it as a year: the voice says different words, so no run of 3 repeats
  const r = saidAgain([{ text: 'It was 1999, then.' }, { text: 'It was 1999, then.', slots: [['1999', 'nineteen ninety-nine']] }]);
  assert.deepEqual(r.findings, []);
  assert.equal(r.measures['said-again'].find((m) => m.basis.kind === 'judged').basis.words, 13, 'eight words, then five: as spoken');
});

test('S6 · a script with no repeat gives nothing, and says it judged every word', () => {
  const r = saidAgain([{ id: 'a', text: 'A small boat crosses the bay.' }, { id: 'b', text: 'Its sail is bright and new.' }]);
  assert.deepEqual([r.findings, r.notRun], [[], []]);
  assert.deepEqual(r.measures['said-again'], [{ who: null, value: 0, basis: { kind: 'judged', lines: 2, words: 12, voiced: 0, estimated: 2, window: 8, least: 3 } }]);
});

test('S7 · said three times: two findings, each against the saying before it', () => {
  const r = saidAgain([{ text: 'Turn the key. Turn the key. Turn the key.' }]);
  assert.deepEqual(warnings(r), ['"Turn the key" again at about 1.0 s (said at about 0.0 s: times estimated, no voice yet) · fix: reword one', '"Turn the key" again at about 2.0 s (said at about 1.0 s: times estimated, no voice yet) · fix: reword one']);
});

test('S8 · a saying that starts inside the one before is the same breath: "one two one two one" has no 3-word run said again; "one two three one two three" has', () => {
  assert.deepEqual(saidAgain([{ text: 'one two one two one' }]).findings, []);
  assert.deepEqual(warnings(saidAgain([{ text: 'one two three one two three' }])).map((m) => m.split(' again')[0]), ['"one two three"']);
});

test('S9 · function words count: "it is a" said again is a repeat (no word list decides what matters)', () => {
  assert.deepEqual(warnings(saidAgain([{ text: 'It is a cat. It is a dog.' }])).map((m) => m.split(' again')[0]), ['"It is a"']);
  // and least is the dial: at 4 words it is not
  assert.deepEqual(saidAgain([{ text: 'It is a cat. It is a dog.' }], { least: 4 }).findings, []);
});

test('S10 · case and punctuation aside; the later saying is quoted as the voice says it', () => {
  assert.deepEqual(warnings(saidAgain([{ text: 'In the same place!' }, { text: 'in THE same, place' }])).map((m) => m.split(' again')[0]), ['"in THE same, place"']);
});

test('S11 · a line in a script written without spaces is a note: its words cannot be counted — not passed', () => {
  const r = saidAgain([{ id: 'ja', text: '駅で待つ。駅で待つ。' }, { text: 'Then we left.' }]);
  assert.deepEqual(notes(r), ['"ja" has words in a script written without spaces ("駅で待つ。駅で待つ。"): each run between spaces counts as one word, so a repeat inside it is not found · fix: check it by ear: this check counts the words between spaces']);
});

test('S12 · nothing to judge is not run, with its reason — never a pass', () => {
  assert.deepEqual(saidAgain([{ text: '' }, { text: '— …' }]).notRun, [{ critic: 'said-again', message: 'not run: no line says anything: every line is silent' }]);
  assert.deepEqual(saidAgain([]).notRun, [{ critic: 'said-again', message: 'not run: the script has no lines' }]);
  assert.deepEqual(saidAgain([]).measures, { 'said-again': null });
});

test('S13 · the same window either way: a voice whose words fall where the estimate puts them gives the same verdict, without "about"', () => {
  const texts = ['We cross the bridge at dawn and walk for miles.', 'The bridge at dawn is cold.'];
  const estimated = saidAgain(texts.map((text) => ({ text })));
  const third = 1 / CHOREOGRAPHY.speakingRate.value;
  const voice = saidAgain([{ text: texts[0], words: voiced(texts[0], { per: third }) }, { text: texts[1], at: 10 * third, words: voiced(texts[1], { per: third }) }]);
  assert.deepEqual(warnings(estimated), ['"The bridge at dawn" again at about 3.3 s (said at about 0.7 s: times estimated, no voice yet) · fix: reword one']);
  assert.deepEqual(warnings(voice), ['"The bridge at dawn" again at 3.3 s (said at 0.7 s) · fix: reword one']);
  // and a slower voice can push a repeat out of the window the estimate kept it in (the estimate is the brisk one, so it
  // reports more): at 2.5 s a word, "dawn" ends at 15 s and the second saying starts at 25 s
  const slow = saidAgain([{ text: texts[0], words: voiced(texts[0], { per: 2.5 }) }, { text: texts[1], at: 25, words: voiced(texts[1], { per: 2.5 }) }]);
  assert.deepEqual(warnings(slow), []);
});

test('S14 · window and least as settings: decision 6\'s 8 s and 3 words, each with its basis; both may be given', () => {
  assert.deepEqual([CHOREOGRAPHY.saidAgainWindow.value, CHOREOGRAPHY.saidAgainLeast.value, CHOREOGRAPHY.speakingRate.value], [8, 3, 3]);
  for (const k of ['saidAgainWindow', 'saidAgainLeast']) assert.match(CHOREOGRAPHY[k].basis, /^design setting \(decision 6\): this design's own choice, not measured$/);
  assert.match(CHOREOGRAPHY.speakingRate.basis, /^ours: .*not measured$/);
  // 4 words, then 26 that repeat nothing, then the first three again: 9.0 s from "paint" (1.0 s) to "Mix" (10.0 s)
  const lines = [{ text: 'Mix the paint well.' }, { text: 'Then we rest for a long time by the warm fire and talk about the small boats that sail across the wide grey bay each morning.' }, { text: 'Mix the paint again.' }];
  assert.deepEqual(saidAgain(lines).findings, []);
  assert.deepEqual(warnings(saidAgain(lines, { window: 9 })), ['"Mix the paint" again at about 10.0 s (said at about 0.0 s: times estimated, no voice yet) · fix: reword one']);
  assert.deepEqual(saidAgain(lines, { window: 30, least: 4 }).findings, []);
  assert.deepEqual(warnings(saidAgain(lines, { window: 30, least: 2 })).map((m) => m.split(' again')[0]), ['"Mix the paint"']);
});

// ── one-name ────────────────────────────────────────────────────────────────────────────────────────────────────────

const COUNTER = { counter: { names: ['counter'], not: ['till'] } };

test('N1 · a thing called by a name on its not-list: the design\'s example, from the glossary alone', () => {
  const r = oneName([{ id: 'pay', text: 'Pay at the till, then wait at the counter.', at: 11, words: voiced('Pay at the till, then wait at the counter.', { per: 0.25 }) }], COUNTER);
  // "till," is the voice's fourth word: 11 + 3 × 0.25 is 11.75, said to a tenth
  assert.deepEqual(warnings(r), ['"counter" is called "till" at 11.8 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take it off its not-list)']);
  assert.equal(r.findings[0].who, 'pay');
  const estimated = oneName([{ text: 'Pay at the till.', at: 11 }], COUNTER);
  assert.deepEqual(warnings(estimated), ['"counter" is called "till" at about 12.0 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take it off its not-list)']);
});

test('N2 · a name two things go by: said, it could mean either — a warning on the glossary, whatever the lines say', () => {
  const r = oneName([{ text: 'Print the ticket for the request.' }], { ticket: ['ticket', 'order'], request: ['request', 'order'] });
  assert.deepEqual(warnings(r), ['"order" is a name of "ticket" and "request": said, it could mean either · fix: give each thing a name of its own']);
  assert.equal(r.findings[0].who, 'order');
});

test('N3 · a not-name of one thing that is another\'s name: said, it is taken as the other\'s, so it is a note — not a warning, not a pass', () => {
  const r = oneName([{ text: 'Open the till and wait at the counter.' }], { ...COUNTER, drawer: ['drawer', 'till'] });
  assert.deepEqual(warnings(r), []);
  assert.deepEqual(notes(r), ['"till" is on "counter"\'s not-list and a name of "drawer": said, it is taken as "drawer"\'s name, so "counter" called "till" cannot be found · fix: if "till" means only "drawer", take it off "counter"\'s not-list; else give "drawer" another name']);
});

test('N4 · a thing no line names is a note', () => {
  const r = oneName([{ text: 'Wait at the counter.' }], { ...COUNTER, cup: ['cup', 'mug'] });
  assert.deepEqual(notes(r), ['"cup" is never named in the lines (its names are "cup" and "mug") · fix: name it where it first comes in, or take it out of the glossary']);
});

test('N4b · a glossary of many or long names is quoted a few at a time, each cut at 40 letters', () => {
  const r = oneName([{ text: 'Hello.' }], { cup: ['cup', 'mug', 'beaker', 'tumbler', 'goblet'], ['a'.repeat(50)]: ['b'.repeat(45)] });
  assert.deepEqual(notes(r).map((m) => m.split(' · ')[0]), ['"cup" is never named in the lines (its names are "cup", "mug", "beaker" and 2 more)', `"${'a'.repeat(40)}…" is never named in the lines (its names are "${'b'.repeat(40)}…")`]);
});

test('N5 · a clean script gives nothing, and says it judged', () => {
  const r = oneName([{ text: 'Wait at the counter.' }, { text: 'The counter is busy.' }], COUNTER);
  assert.deepEqual([r.findings, r.notRun], [[], []]);
  assert.deepEqual(r.measures['one-name'], [{ who: null, value: 2, basis: { kind: 'judged', things: 1, lines: 2, said: 2 } }]);
});

test('N6 · the longest name first: "front counter" is a name, and the "counter" inside it is not read again', () => {
  const glossary = { desk: { names: ['front counter', 'desk'], not: ['counter'] } };
  assert.deepEqual(oneName([{ text: 'Go to the front counter.' }], glossary).findings, []);
  assert.deepEqual(warnings(oneName([{ text: 'Go to the counter.' }], glossary)).map((m) => m.split(';')[0]), ['"desk" is called "counter" at about 1.0 s']);
});

test('N7 · a name is matched as it is said: case, punctuation and digits aside', () => {
  const r = oneName([{ text: 'Board at GATE three, please.' }, { text: 'Gate 3 is open.' }], { gate: { names: ['gate 3'], not: ['door 3'] } });
  assert.deepEqual(r.findings, []);
  assert.equal(r.measures['one-name'].at(-1).value, 2, 'both lines name the gate');
});

test('N8 · no lines: the glossary alone is judged, and a note says the narration was not', () => {
  const r = oneName(null, { ticket: ['ticket', 'order'], request: ['request', 'order'] });
  assert.deepEqual(r.findings.map((f) => f.level), ['warn', 'note']);
  assert.equal(notes(r)[0], 'names in the narration are not judged: no lines were given (lines) · fix: hand the script\'s lines to the check');
});

test('N9 · a thing named __proto__ or constructor is a thing like any other, and reaches no prototype', () => {
  const glossary = JSON.parse('{"__proto__": ["hatch"], "constructor": {"names": ["builder"], "not": ["maker"]}}');
  const r = oneName([{ text: 'The maker opens the hatch.' }], glossary);
  assert.deepEqual(warnings(r), ['"constructor" is called "maker" at about 0.3 s; its names are "builder" · fix: say "builder", or add "maker" to its names (and take it off its not-list)']);
  assert.deepEqual(notes(r), ['"constructor" is never named in the lines (its names are "builder") · fix: name it where it first comes in, or take it out of the glossary']);
  assert.equal({}.hatch, undefined);
  assert.equal(Object.prototype.names, undefined);
  assert.equal(typeof Object.prototype.constructor, 'function');
  // and a __proto__ thing's own not-list is read as its own
  const proto = oneName([{ text: 'Open the door.' }], JSON.parse('{"__proto__": {"names": ["hatch"], "not": ["door"]}}'));
  assert.deepEqual(warnings(proto), ['"__proto__" is called "door" at about 0.7 s; its names are "hatch" · fix: say "hatch", or add "door" to its names (and take it off its not-list)']);
  assert.equal({}.names, undefined);
});

test('N10 · a script written without spaces is a note: a name inside its runs is not found', () => {
  const r = oneName([{ id: 'ja', text: 'カウンターで待つ' }], { counter: ['counter', 'カウンター'] });
  assert.deepEqual(notes(r), ['"counter" is never named in the lines (its names are "counter" and "カウンター") · fix: name it where it first comes in, or take it out of the glossary',
    '"ja" has words in a script written without spaces ("カウンターで待つ"): each run between spaces counts as one word, so a name inside it is not found · fix: check it by ear: this check counts the words between spaces']);
});

test('N11 · no glossary: not run, with its reason', () => {
  assert.deepEqual(oneName([{ text: 'Hello.' }], null).notRun, [{ critic: 'one-name', message: 'not run: there is no glossary (glossary: {thing: [name, …]})' }]);
});

test('N12 · in checkChoreography: the lines are judged by both script critics, and names on screen are a note — the drawn record carries no words', () => {
  const drawn = film({ from: 0, to: 0.1 }, () => [mark('hero', 'hero', [0, 0, 220, 100])]);
  const r = checkChoreography({ drawn, glossary: COUNTER, lines: [{ text: 'Pay at the till.' }, { text: 'Then pay at the till again.' }] });
  assert.deepEqual(r.findings.filter((f) => f.critic === 'said-again').map(said), ['"pay at the till" again at about 1.7 s (said at about 0.0 s: times estimated, no voice yet) · fix: reword one']);
  assert.deepEqual(r.findings.filter((f) => f.critic === 'one-name').map(said), [
    '"counter" is called "till" at about 1.0 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take it off its not-list)',
    '"counter" is called "till" at about 2.7 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take it off its not-list)',
    '"counter" is never named in the lines (its names are "counter") · fix: name it where it first comes in, or take it out of the glossary',
    'names on screen are not judged: the drawn record carries no words yet (a later round) — not passed · fix: check the names shown on screen by eye until the drawn record carries its words']);
  // a glossary and no lines: the glossary is judged, the narration is a note, the screen is a note
  const g = checkChoreography({ drawn, glossary: COUNTER });
  assert.deepEqual(g.findings.filter((f) => f.critic === 'one-name').map((f) => f.message.split(':')[0]), ['names in the narration are not judged', 'names on screen are not judged']);
  assert.deepEqual(g.notRun.find((n) => n.critic === 'said-again'), { critic: 'said-again', message: 'not run: there are no lines (lines: [{text, at?, words?}, …])' });
});

test('the chart judges the same lines: runChoreographyCheck equals checkChoreography with lines and a glossary, and keeps both in its record', async () => {
  const drawn = film({ from: 0, to: 0.2 }, () => [mark('hero', 'hero', [0, 0, 220, 100])]);
  for (const input of [{ drawn, glossary: COUNTER, lines: [{ id: 'l1', text: 'Pay at the till.' }, { id: 'l2', text: 'Then pay at the till again.' }] }, { drawn, lines: [{ text: 'Nothing is said twice here.' }] }, { drawn, glossary: { a: ['b'], c: ['b'] } }]) {
    const { result, snapshot } = await runChoreographyCheck(input);
    assert.deepStrictEqual(result, checkChoreography(input));
    assert.deepEqual(snapshot.sharedState.lines, input.lines ?? null);
  }
});

// ── refusals ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('a bad script is refused, naming the line and the field', () => {
  const refused = (lines, words, options) => assert.throws(() => saidAgain(lines, options), (e) => e.message.startsWith('choreography: ') && e.message.includes(words), words);
  refused('one line', 'lines is a list');
  refused([{ text: 3 }], 'lines[0].text is the line as written');
  refused([{ text: 'x'.repeat(10001) }], 'lines[0].text is the line as written (\'\' says nothing), at most 10000 letters');
  refused([{ text: 'Hi.', voice: 1 }], 'lines[0] takes id, text, at, words, slots — not "voice"');
  refused([{ text: 'Hi.', at: -1 }], 'lines[0].at is a number from 0');
  refused([{ text: 'Hi.', at: 5 }, { text: 'Then.', at: 4 }], 'lines[1].at is at or after lines[0]\'s start (5.0 s) — not 4: lines are listed in the order said');
  refused([{ id: 'a', text: 'Hi.' }, { id: 'a', text: 'Then.' }], 'lines[1].id is "a" again: one line a name');
  refused([{ id: '', text: 'Hi.' }], 'lines[0].id is a name');
  refused([{ text: 'Two words.', words: voiced('Other words.') }], 'lines[0].words spell "other words" and the line as spoken is "two words": they are another text\'s words');
  refused([{ text: 'Two words.', words: [{ text: 'Two', start: 1, end: 2 }, { text: 'words.', start: 0.5, end: 3 }] }], 'lines[0].words[1].start is at or after the word before it (1 s) — not 0.5');
  refused([{ text: 'Two words.', words: [{ text: 'Two', start: 1, end: 0.5 }] }], 'lines[0].words[0].end is a number from 1');
  refused([{ text: 'Two words.', words: [{ text: 2, start: 0, end: 1 }] }], 'lines[0].words[0].text is the word as the voice said it');
  refused([{ text: 'It took 12 ms.', slots: [['13 ms', 'thirteen milliseconds']] }], 'lines[0]: slots[0] shows "13 ms", which the narration does not have');
  refused([{ text: 'It took 12 ms.', slots: [['12 ms', '12 milliseconds']] }], 'lines[0]: slots[0] "12 milliseconds" has digits');
  refused([{ text: 'Hi.' }], 'saidAgain\'s least is a whole number of words from 2 to 32 — not 1', { least: 1 });
  refused([{ text: 'Hi.' }], 'saidAgain\'s least is a whole number of words from 2 to 32 — not 2.5', { least: 2.5 });
  refused([{ text: 'Hi.' }], 'saidAgain\'s window, in seconds, is a number above 0 to 600 — not 0', { window: 0 });
  refused([{ text: 'Hi.' }], 'saidAgain\'s window, in seconds, is a number above 0 to 600 — not 601', { window: 601 });
  refused([{ text: 'Hi.' }], 'saidAgain takes window, least, rules — not "pace"', { pace: 1 });
  refused([{ text: 'Hi.' }], 'saidAgain\'s rules are a strategy {name, apply(pieces)}', { rules: 'auto' });
  refused(Array.from({ length: 20001 }, () => ({ text: '' })), 'lines holds at most 20000 — not 20001');
  refused(Array.from({ length: 201 }, () => ({ text: 'x'.repeat(10000) })), 'lines: a script check reads at most 2000000 letters — lines[200] passes it: check the script in parts');
  refused([{ text: 'Hi.', words: [{ text: 'Hi.', start: 0, end: 1 }] }, { text: 'Ho.', words: Array.from({ length: 200000 }, (_, k) => ({ text: k ? '—' : 'Ho.', start: k, end: k })) }], 'lines: a script check reads at most 200000 timed words and 2000000 letters in all — lines[1].words passes it');
  const long = Array.from({ length: 5000 }, () => 'a').join(' ');
  refused(Array.from({ length: 41 }, () => ({ text: long })), 'lines: a script check reads at most 200000 words as spoken — lines[40] passes it: check the script in parts');
  // a getter is never run; a trap that throws is this door's refusal
  let ran = false;
  const sneaky = { get text() { ran = true; return 'Hi.'; } };
  refused([sneaky], 'lines[0]\'s text is read as a stored value, and this one is a getter');
  assert.equal(ran, false);
  refused([new Proxy({ text: 'x' }, { ownKeys() { throw new TypeError('no keys'); } })], 'lines could not be read: reading it threw (no keys)');
  // in checkChoreography too
  assert.throws(() => checkChoreography({ drawn: [], lines: [{ text: 'Hi.', at: 'soon' }] }), /choreography: lines\[0\]\.at is a number from 0 — not "soon"/);
});

test('a bad glossary is refused, naming the thing and the name', () => {
  const refused = (glossary, words) => assert.throws(() => oneName([{ text: 'Hi.' }], glossary), (e) => e.message.startsWith('choreography: ') && e.message.includes(words), words);
  refused([], 'the glossary is {thing: [name, …]} (or {thing: {names: [name, …], not: [name, …]}})');
  refused({ counter: 'counter' }, 'glossary.counter is the thing\'s names, [name, …] or {names: [name, …], not: [name, …]} — not "counter"');
  refused({ counter: { not: ['till'] } }, 'glossary.counter needs names');
  refused({ counter: { names: ['counter'], also: [] } }, 'glossary.counter takes names, not — not "also"');
  refused({ counter: { names: [] } }, 'glossary.counter names the thing at least once');
  refused({ counter: { names: ['counter'], not: [''] } }, 'glossary.counter.not[0] is words');
  refused({ counter: { names: ['counter', 'Till'], not: ['till'] } }, 'glossary.counter: "till" is one of its names and on its not-list — it is one or the other');
  refused({ counter: ['— …'] }, 'glossary.counter: the name "— …" has no word a voice says');
  refused({ counter: [Array.from({ length: 33 }, () => 'a').join(' ')] }, 'is 33 words as spoken — a name is at most 32');
  refused({ '': ['x'] }, 'a glossary thing is a name');
  assert.throws(() => oneName([{ text: 'Hi.' }], { a: ['b'] }, { speed: 1 }), /oneName takes rules — not "speed"/);
  // checkChoreography refuses a glossary it cannot say before any critic runs
  assert.throws(() => checkChoreography({ drawn: [], glossary: { counter: { names: ['till'], not: ['till'] } } }), /glossary\.counter: "till" is one of its names and on its not-list/);
});

test('the rules a voice was made with are the rules a line is said by', () => {
  const rules = autoRules({ spell: { SQL: 'sequel' } }), text = 'Write the SQL here.';
  const words = voiced('Write the sequel here.');
  assert.throws(() => saidAgain([{ text, words }]), /lines\[0\]\.words spell "write the sequel here" and the line as spoken is "write the sql here"/);
  assert.deepEqual(saidAgain([{ text, words }], { rules }).findings, []);
  assert.deepEqual(warnings(oneName([{ text, words }], { query: { names: ['query'], not: ['sequel'] } }, { rules })).map((m) => m.split(' at')[0]), ['"query" is called "sequel"']);
});

test('results are frozen plain data, the input is not edited', () => {
  const lines = [{ text: 'Turn the key. Turn the key.' }], before = JSON.stringify(lines), r = saidAgain(lines);
  assert.equal(JSON.stringify(lines), before);
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.findings) && Object.isFrozen(r.measures['said-again']));
});
