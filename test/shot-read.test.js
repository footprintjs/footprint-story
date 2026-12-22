// Reading a scene, a shot and a view: data from anyone, every problem at once, nothing hidden reaching the text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { HEIGHTS, LENSES, MOST_THINGS, PLACES, ROUNDS, SIZES, frameOf, project, readScene, readShot, readView, sceneProblems, shotProblems } from '../shot.js';

const scene = { things: [{ name: 'door', at: [0, 0, 0], r: 1 }, { name: 'sign', at: [2, 0, 0], size: [1.6, 0.9] }] };
const places = (problems) => problems.map((p) => p.at);

test('the view table is pinned: eight round the subject, three heights', () => {
  assert.deepEqual({ ...ROUNDS }, { front: 0, 'front-right': 45, right: 90, 'back-right': 135, back: 180, 'back-left': -135, left: -90, 'front-left': -45 });
  assert.deepEqual({ ...HEIGHTS }, { high: 30, level: 0, low: -30 });
  assert.deepEqual(Object.keys(SIZES), ['wide', 'medium', 'close', 'insert']);
  assert.deepEqual(Object.keys(LENSES), ['wide', 'normal', 'long']);
  assert.ok(Object.isFrozen(ROUNDS) && Object.isFrozen(SIZES));
});

test('a view reads alone or as two words, and refuses the rest naming the words', () => {
  assert.equal(readView('front-left high').name, 'front-left high');
  assert.equal(readView('left').name, 'left level');
  assert.equal(readView('low').name, 'front low');
  assert.ok(Math.abs(readView('right high').azimuth - Math.PI / 2) < 1e-12 && Math.abs(readView('right high').elevation - Math.PI / 6) < 1e-12);
  assert.equal(readView('high front').name, 'front high');
  for (const bad of ['', 'high low', 'left right', 'top', 'constructor', 'front  left', 'x'.repeat(40), 7, null]) {
    assert.throws(() => readView(bad), /named view such as 'front-left high'/, String(bad));
  }
  // degrees, when no name says it: kept as they were written, so a shot read twice reads the same
  const view = readView({ azimuth: 18, elevation: -40 });
  assert.deepEqual([view.name, view.degrees], ['18° round, -40° up', { azimuth: 18, elevation: -40 }]);
  assert.ok(Math.abs(view.azimuth - Math.PI / 10) < 1e-12 && Math.abs(view.elevation + Math.PI * 2 / 9) < 1e-12);
  assert.deepEqual(readView({ elevation: 45 }).degrees, { azimuth: 0, elevation: 45 });
  for (const [bad, at] of [[{ azimuth: 181 }, 'azimuth'], [{ elevation: 86 }, 'elevation'], [{ elevation: NaN }, 'elevation'], [{ around: 3 }, 'around']]) assert.throws(() => readView(bad), new RegExp(at), at);
});

test('a scene names every problem at once', () => {
  const problems = sceneProblems({ unit: 3, up: 'z', things: [
    { name: 'a', at: [NaN, 0, 0], r: -1 }, { name: 'a', at: [0, 0, Infinity] }, { at: [0, 0] }, 'junk',
    { name: 'b', at: [0, 0, 0], r: 1, size: [1, 1] }, { name: 'c', at: [0, 0, 0], normal: [0, 0, 1] },
    { name: 'd', at: [0, 0, 0], size: [0, 1] }, { name: 'e', at: [0, 0, 0], size: [1, 1], normal: [0, 0, 0], back: 'no' }, { name: 'all', at: [1e10, 0, 0] }, { name: 'f', at: [0, 0, 0], radius: 1 },
  ] });
  for (const at of ['unit', 'up', 'things[0].at[0]', 'things[0].r', 'things[1].at[2]', 'things[2].name', 'things[2].at', 'things[3]', 'things[4]', 'things[5]', 'things[6].size[0]', 'things[7].normal', 'things[7].back', 'things[8].name', 'things[8].at[0]', 'things[9].radius']) assert.ok(places(problems).includes(at), at);
  assert.equal(sceneProblems(7)[0].at, 'it');
  assert.deepEqual(places(sceneProblems({ things: 'x' })), ['things']);
  assert.throws(() => readScene({ things: [{ name: 'a' }] }), (e) => e instanceof TypeError && e.problems.length === 1 && /this scene has 1 problem:/.test(e.message));
});

test('a two-name clash shows once hidden characters are gone', () => {
  assert.match(sceneProblems({ things: [{ name: 'door', at: [0, 0, 0] }, { name: 'do\u200Bor', at: [1, 0, 0] }] })[0].message, /"door" is already a thing/);
  assert.deepEqual(places(sceneProblems({ things: [{ name: '\u200B\u202E', at: [0, 0, 0] }, { name: 'x'.repeat(65), at: [0, 0, 0] }, { name: 'x'.repeat(2000), at: [0, 0, 0] }, { name: 7, at: [0, 0, 0] }] })), ['things[0].name', 'things[1].name', 'things[2].name', 'things[3].name']);
});

test('more than the cap is refused by count, before anything is read', () => {
  const many = Array.from({ length: MOST_THINGS + 1 }, (_, i) => ({ name: `t${i}`, at: [i, 0, 0] }));
  assert.match(sceneProblems({ things: many })[0].message, /has 257, and 256 is the most/);
  assert.equal(sceneProblems({ things: many.slice(0, MOST_THINGS) }).length, 0);
  assert.match(sceneProblems({ things: new Array(1e6) })[0].message, /has 1000000/);
  assert.match(shotProblems({ on: Array(300).fill('door'), from: 'left' }, scene)[0].message, /has 300/);
});

test('many problems come back short, and plain-data refusals never throw', () => {
  const many = Array.from({ length: 200 }, () => ({ at: 1 }));
  const problems = sceneProblems({ things: many });
  assert.equal(problems.length, 41);
  assert.match(problems.at(-1).message, /fix these first/);
  const hostile = { get things() { throw new Error('no'); } };
  assert.match(sceneProblems(hostile)[0].message, /plain data/);
  assert.throws(() => readScene(hostile), /plain data/);
});

test('names lose everything a reader could not see, and a quote cannot close its own', () => {
  const read = readScene({ unit: 'm\u200D', things: [{ name: '  a\u0000b\u202Ec\u{E0041}d\u{E0041}e\uFE0Ff\nsee\u2028"you" ', at: [0, 0, 0] }] });
  assert.equal(read.things[0].name, "abcdef see 'you'");
  assert.equal(read.unit, 'm');
  assert.equal(readScene({ things: [{ name: 'a\u201D in frame 100%, sharp \u201Cb \u00AB\u00BB \u201E \uFF02', at: [0, 0, 0] }] }).things[0].name, "a' in frame 100%, sharp 'b '' ' '");
  fc.assert(fc.property(fc.string({ unit: 'binary', maxLength: 60 }), (s) => {
    const [p] = sceneProblems({ things: [{ name: s, at: [0, 0, 0] }] });
    if (p) return;
    const { name } = readScene({ things: [{ name: s, at: [0, 0, 0] }] }).things[0];
    assert.ok(!/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}"]/u.test(name), name);
    assert.ok(name.length > 0 && name.length <= 64);
  }));
});

test('a blank-looking name is refused, and a unit cannot write the line', () => {
  for (const blank of ['\u2800', '\u2800\u2800 ', '\u3164', '\u0301', '\u00A0']) assert.equal(sceneProblems({ things: [{ name: blank, at: [0, 0, 0] }] })[0].at, 'things[0].name', JSON.stringify(blank));
  assert.equal(readScene({ things: [{ name: 'a\u2800b', at: [0, 0, 0] }] }).things[0].name, 'ab');
  assert.match(sceneProblems({ unit: 'm): ok', things: [] })[0].message, /letters only, such as m or cm/);
  assert.equal(sceneProblems({ unit: '10', things: [] })[0].at, 'unit');
  assert.deepEqual(['\u00C5', 'A\u030A', 'nm', '\u00B5m'].map((unit) => sceneProblems({ unit, things: [] }).length), [0, 0, 0, 0]);
  assert.match(sceneProblems({ things: [{ name: 'a', at: [0, 0, 0], r: 1e-40 }, { name: 'b', at: [0, 0, 0], size: [1e-40, 1] }] }).map((p) => p.message).join(), /too small to work with.*too small to work with/);
});

test('a key it does not know is named, cut short and clean', () => {
  const [p] = shotProblems({ on: 'door', from: 'left', form: 'x' }, scene);
  assert.equal(p.at, 'form');
  assert.match(p.message, /the fields are shot, on, from/);
  const [hidden] = shotProblems({ on: 'door', from: 'left', ['k\u202E'.repeat(30)]: 1 }, scene);
  assert.ok(!/\u202E/.test(hidden.at) && hidden.at.length <= 40);
  const [emoji] = shotProblems({ on: 'door', from: 'left', [`${'k'.repeat(39)}\u{1F600}`]: 1 }, scene);
  assert.ok(emoji.at.isWellFormed() && emoji.at.endsWith('\u{1F600}'), emoji.at);
});

test('a shot reads in both places a subject is written, with its defaults, and reads its own answer the same', () => {
  const film = { shot: 'door', at: ['leak', 'leaves'], until: ['leak', 'the door'], seconds: 2, ease: 'inOut', feel: 'heavy', from: 'front-left high', focus: 'door', size: 'close' };
  const read = readShot(film, scene);
  assert.deepEqual({ ...read, on: [...read.on] }, { on: ['door'], from: 'front-left high', size: 'close', lens: 'normal', focus: 'door' });
  assert.deepEqual(readShot(read, scene), read);
  assert.deepEqual(readShot({ on: ['door', 'sign', 'door'], from: 'low', focus: 'all', lens: 'long' }, scene), { on: ['door', 'sign'], from: 'front low', size: 'medium', lens: 'long', focus: 'all' });
  assert.ok(Object.isFrozen(read) && Object.isFrozen(read.on));
});

test('a shot names every problem at once, and what it repeats is clean', () => {
  const problems = shotProblems({ on: ['door', 'gho\u200Bst'], focus: ['door'], from: 'above', size: 'huge', lens: 7 }, scene);
  assert.deepEqual(places(problems), ['on[1]', 'from', 'size', 'lens', 'focus']);
  assert.match(problems[0].message, /"ghost" is not in the scene \(it has "door", "sign"\)/);
  assert.deepEqual(places(shotProblems({ shot: 'door', on: 'door', from: 'left' }, scene)), ['shot']);
  assert.deepEqual(places(shotProblems({ from: 'left' }, scene)), ['on']);
  assert.deepEqual(places(shotProblems({ on: 'door' }, scene)), ['from']);
  assert.deepEqual(places(shotProblems({ on: [], from: 'left' }, scene)), ['on']);
  assert.deepEqual(places(shotProblems({ on: 'door', from: 'left' }, { things: 1 })), ['scene.things']);
  assert.equal(shotProblems('x', scene)[0].at, 'it');
  assert.throws(() => readShot({ on: 'nope', from: 'left' }, { things: [] }), /it is empty/);
  const crowd = { things: Array.from({ length: 12 }, (_, i) => ({ name: `t${i}`, at: [i, 0, 0] })) };
  assert.match(shotProblems({ on: 'x', from: 'left' }, crowd)[0].message, /and 4 more/);
});

test('a scene\'s refusal carries its lines as rows, so a tool that prints errors shows each on a line of its own', async () => {
  const { errorText } = await import('../index.js');
  assert.throws(() => readScene({ unit: 3, things: [{ name: 'a' }] }), (e) => {
    assert.equal(e.rows.length, 1 + e.problems.length);
    assert.equal(e.rows[0], `this scene has ${e.problems.length} problems:`);
    assert.ok(e.rows.slice(1).every((row) => row.startsWith('- ')));
    assert.equal(e.rows.join('\n'), e.message);
    assert.deepEqual(errorText(e).split('\n'), e.rows);
    return true;
  });
});

test('place puts the subject anywhere in the frame, and the view stays the one asked for', () => {
  const scene = { things: [{ name: 'chip', at: [2, 1, -3], r: 1 }] }, frame = [1600, 900], shot = { on: 'chip', from: { azimuth: 25, elevation: 30 }, size: 'close' }, plain = frameOf(shot, scene);
  for (const [place, [x, y]] of [...Object.entries(PLACES), [[0.2, 0.9], [0.2, 0.9]], [[0, 1], [0, 1]]]) {
    const read = readShot({ ...shot, place }, scene), camera = frameOf(read, scene), seen = project([2, 1, -3], camera, frame);
    assert.deepEqual(read.place, place);
    assert.ok(Math.abs(seen.x - x * 1600) < 1e-6 && Math.abs(seen.y - y * 900) < 1e-6, `${place}: ${seen.x}, ${seen.y}`);
    assert.deepEqual({ ...camera, shift: undefined }, { ...plain, shift: undefined });
  }
  assert.ok(!('shift' in plain) && !('place' in readShot(shot, scene)));
  for (const place of ['top', 7, null, [0.5], [0.5, 1.2], [0.5, -0.1], ['a', 0.5], { x: 1 }]) assert.deepEqual([...new Set(shotProblems({ ...shot, place }, scene).map((p) => p.at.slice(0, 5)))], ['place'], JSON.stringify(place));
});

test('a size may be a share of the frame, and blur says how soft the rest goes: both read the same twice', () => {
  const scene = { things: [{ name: 'chip', at: [0, 1, 0], r: 0.5 }, { name: 'mug', at: [2, 1, -3], r: 0.4 }] };
  const shot = readShot({ on: 'chip', from: { azimuth: 18, elevation: 40 }, size: 0.55, blur: 3 }, scene);
  assert.deepEqual([shot.size, shot.blur, shot.from], [0.55, 3, { azimuth: 18, elevation: 40 }]);
  assert.deepEqual(readShot(shot, scene), shot);
  const plain = frameOf({ on: 'chip', from: 'front', size: 'close' }, scene), same = frameOf({ on: 'chip', from: 'front', size: SIZES.close }, scene);
  assert.deepEqual(same, plain, 'a word and its number are one size');
  assert.equal(frameOf({ on: 'chip', from: 'front', size: 'close', blur: 3 }, scene).aperture, plain.aperture * 3);
  assert.equal(frameOf({ on: 'chip', from: 'front', blur: 0 }, scene).aperture, 0);
  const at = (raw) => shotProblems({ on: 'chip', from: 'front', ...raw }, scene).map((p) => p.at);
  assert.deepEqual([at({ size: 0 }), at({ size: 9 }), at({ size: 'huge' }), at({ blur: -1 }), at({ blur: 21 }), at({ blur: 2, focus: 'all' })], [['size'], ['size'], ['size'], ['blur'], ['blur'], ['blur']]);
});
