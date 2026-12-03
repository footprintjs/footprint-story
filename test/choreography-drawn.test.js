// The drawn record and the check's input: the design's case table rows 34–35, the number table, and every refusal in
// words naming the frame and the field.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOREOGRAPHY, DRAWN_ROLES, DRAWN_KINDS, readDrawn, checkChoreography, quietStage, labelsClear, restBeside, routeShape, ownerAlpha, strayAfterHide, homeFrame, heroSize, keywordHold, rests } from '../choreography.js';
import { film, mark, unowned } from './choreographyFrames.js';

const CRITICS = ['quiet-stage', 'labels-clear', 'rest-beside', 'route-shape', 'owner-alpha', 'stray-after-hide', 'home-frame', 'hero-size', 'keyword-hold', 'rests'];
const frames = (n, marks = () => []) => Array.from({ length: n }, (_, k) => ({ t: k / 30, view: { z: 1, tx: 0, ty: 0 }, marks: marks(k) }));

test('case 34 · any critic: a drawn record with no marks — not run from every critic, never a pass', () => {
  for (const drawn of [frames(40), []]) {
    const r = checkChoreography({ drawn, plan: { routes: [{ id: 'r', from: 'a', to: 'b', points: [[0, 0], [10, 0]], width: 3 }] }, framings: { home: { z: 1, tx: 0, ty: 0 } } });
    assert.deepEqual(r.findings, []);
    assert.deepEqual(r.notRun, [...CRITICS.map((critic) => ({ critic, message: 'not run: the kit marks nothing (owned(…))' })),
      // the script critics (round 2) read the lines and the glossary, not the drawing: here not run for their own reasons
      { critic: 'said-again', message: 'not run: there are no lines (lines: [{text, at?, words?}, …])' }, { critic: 'one-name', message: 'not run: there is no glossary (glossary: {thing: [name, …]})' }]);
    assert.deepEqual(Object.values(r.measures), [...CRITICS, 'said-again', 'one-name'].map(() => null));
  }
  // and each critic called alone on it measures nothing
  for (const c of [quietStage, labelsClear, restBeside, routeShape, ownerAlpha, strayAfterHide, homeFrame, heroSize, keywordHold, rests]) assert.equal(c.measure({ drawn: frames(3) }), null, c.name);
});

test('case 35 · readDrawn: a mark with role "bogus" — refused, naming the frame, the mark and the roles', () => {
  const drawn = frames(20, (k) => [mark('a', 'device', [0, 0, 10, 10]), mark('b', 'device', [0, 0, 10, 10]), mark('c', 'device', [0, 0, 10, 10]), mark('d', k === 12 ? 'bogus' : 'device', [0, 0, 10, 10])]);
  assert.throws(() => readDrawn(drawn), (e) => e.message.includes('frame 12, mark 3: role is one of hero, piece, ') && e.message.endsWith(' — not "bogus"'));
  assert.throws(() => readDrawn(drawn), { message: 'choreography: frame 12, mark 3: role is one of hero, piece, stop, badge, device, route, part, label, keyword, legend, ground — not "bogus"' });
  assert.throws(() => checkChoreography({ drawn }), /frame 12, mark 3: role is one of/);
});

test('readDrawn reads a good record into frozen plain data, and refuses every other field in words', () => {
  const good = [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('hero', 'hero', [0, 0, 10, 10]), unowned([1, 1, 2, 2], { kind: 'opaque', note: 'a layer drawn whole' })] }];
  const read = readDrawn(good);
  assert.deepEqual(read, good);
  assert.ok(Object.isFrozen(read) && Object.isFrozen(read[0].marks[0].box) && Object.isFrozen(read[0].view));
  const bad = (change, words) => {
    const copy = structuredClone(good);
    change(copy);
    assert.throws(() => readDrawn(copy), (e) => e.message.startsWith('choreography: ') && e.message.includes(words), words);
  };
  assert.throws(() => readDrawn('frames'), /a drawn record is a list of frames/);
  assert.throws(() => readDrawn([null]), /frame 0 is \{t, view, marks\}/);
  assert.throws(() => readDrawn([, good[0]]), /frame 0 is missing/);   // eslint-disable-line no-sparse-arrays
  bad((c) => { c[0].extra = 1; }, 'frame 0 takes t, view, marks');
  bad((c) => { c[0].t = -1; }, 'frame 0: t is its time in seconds');
  bad((c) => { c.push({ ...structuredClone(c[0]), t: 0 }); }, "frame 1: t is later than frame 0's (0 s) — not 0");
  bad((c) => { c[0].view = { z: 0, tx: 0, ty: 0 }; }, 'frame 0: view: z is a number above 0');
  bad((c) => { c[0].view = [1, 0, 0]; }, 'frame 0: view is {z, tx, ty}');
  bad((c) => { c[0].view.w = 1; }, 'frame 0: view takes z, tx, ty');
  bad((c) => { c[0].marks = 'none'; }, 'frame 0: marks is a list of at most 4096 marks');
  bad((c) => { c[0].marks[0].box = [10, 0, 0, 10]; }, 'frame 0, mark 0: box is [x0, y0, x1, y1]');
  bad((c) => { c[0].marks[0].alpha = 1.5; }, 'frame 0, mark 0: alpha is a number from 0 to 1');
  bad((c) => { c[0].marks[0].kind = 'svg'; }, 'frame 0, mark 0: kind is one of path, text, image, opaque');
  bad((c) => { c[0].marks[0].sig = ''; }, 'frame 0, mark 0: sig is a digest');
  bad((c) => { c[0].marks[0].colour = 'red'; }, 'frame 0, mark 0 takes id, owner, role, box, alpha, kind, sig, note');
  bad((c) => { c[0].marks[0].role = null; }, 'frame 0, mark 0: a named mark ("hero") has a role');
  bad((c) => { c[0].marks[0].owner = 'hero'; }, 'frame 0, mark 0: "hero" cannot be its own owner');
  bad((c) => { c[0].marks[1].owner = 'hero'; }, 'frame 0, mark 1: an unowned mark (id null) has no owner and no role');
  bad((c) => { c[0].marks[0].id = ''; }, 'frame 0, mark 0: id is a name');
  bad((c) => { c[0].marks[1].note = ' '; }, 'frame 0, mark 1: note is words');
  bad((c) => { c[0].marks.push(mark('hero', 'piece', [0, 0, 1, 1])); }, 'frame 0, mark 2: "hero" is drawn twice in one frame');
  bad((c) => { c[0].marks.length = 3; }, 'frame 0, mark 2 is missing');
  bad((c) => { c[0].marks.push(mark('s1', 'stop', [0, 0, 1, 1], { owner: 'hero' })); c[0].marks[0].owner = 's1'; }, 'frame 0: "hero" → "s1" → "hero" own each other in a ring');
  // a getter is somebody's code: never run
  const getter = structuredClone(good);
  let ran = false;
  Object.defineProperty(getter[0].marks[0], 'alpha', { get() { ran = true; return 1; }, enumerable: true });
  assert.throws(() => readDrawn(getter), /alpha is read as a stored value, and this one is a getter/);
  assert.equal(ran, false);
});

test('the number table: every number with its unit and basis, the trial\'s marked "trial setting", frozen', () => {
  assert.ok(Object.isFrozen(CHOREOGRAPHY));
  for (const [key, entry] of Object.entries(CHOREOGRAPHY)) {
    assert.deepEqual(Object.keys(entry), ['value', 'unit', 'basis', 'about'], key);
    assert.ok(Object.isFrozen(entry) && typeof entry.basis === 'string' && entry.basis.length > 5, key);
  }
  const trial = Object.entries(CHOREOGRAPHY).filter(([, e]) => e.basis.startsWith('trial setting')).map(([k]) => k);
  assert.deepEqual(trial, ['moving', 'settle', 'plateMargin', 'labelAlpha', 'leastGap', 'restShows', 'bends', 'detour', 'stroke', 'partAlpha', 'heroWidth', 'opening', 'plannedRest', 'unplannedRest', 'openingStill', 'standGap']);
  // the design's numbers, as it writes them (§4)
  assert.deepEqual(Object.fromEntries(['moving', 'settle', 'plateMargin', 'labelAlpha', 'leastGap', 'restShows', 'bends', 'detour', 'stroke', 'partAlpha', 'heroWidth', 'readingPerWord', 'readingLeast', 'opening', 'plannedRest', 'unplannedRest'].map((k) => [k, CHOREOGRAPHY[k].value])),
    { moving: 0.2, settle: 0.15, plateMargin: 6, labelAlpha: 0.3, leastGap: 0, restShows: 0.9, bends: 1, detour: 1.25, stroke: 3, partAlpha: 0.02, heroWidth: 170, readingPerWord: 0.3, readingLeast: 1, opening: 6, plannedRest: 1, unplannedRest: 0.5 });
  assert.deepEqual(CHOREOGRAPHY.safe.value, [40, 40, 1560, 700]);
  assert.deepEqual(DRAWN_ROLES, ['hero', 'piece', 'stop', 'badge', 'device', 'route', 'part', 'label', 'keyword', 'legend', 'ground']);
  assert.deepEqual(DRAWN_KINDS, ['path', 'text', 'image', 'opaque']);
});

test('the check\'s input: the plan, the framings and the glossary are read whole and refused in words', () => {
  const drawn = film({ from: 0, to: 0.1 }, () => [mark('hero', 'hero', [0, 0, 10, 10])]);
  const refused = (input, words) => assert.throws(() => checkChoreography({ drawn, ...input }), (e) => e.message.includes(words), words);
  assert.throws(() => checkChoreography(null), /a check takes \{drawn, plan, framings, glossary, lines\}/);
  assert.throws(() => checkChoreography({}), /a check needs drawn/);
  assert.throws(() => checkChoreography({ drawn, style: 1 }), /a check takes drawn, plan, framings, glossary/);
  refused({ plan: [] }, 'the plan is {movers, reactions, groups, plannedRests, routes, keywords, moments, film, safe}');
  refused({ plan: { callouts: [] } }, 'the plan takes movers, reactions');
  refused({ plan: { movers: [{ why: 'x' }] } }, 'plan.movers[0] needs id');
  refused({ plan: { reactions: [{ of: 'hero', mark: 'b1' }] } }, 'plan.reactions[0] needs because');
  refused({ plan: { groups: ['a', 'b'] } }, "plan.groups is written as an order is, '(a b) (c d)'");
  refused({ plan: { groups: '(a b) (b c)' } }, 'plan.groups: "b" is in two groups');
  refused({ plan: { groups: '(a b' } }, 'choreography: plan.groups');
  refused({ plan: { plannedRests: [{ at: -1, why: 'x' }] } }, 'plan.plannedRests[0].at is a number from 0');
  refused({ plan: { rests: [] } }, 'the plan takes movers, reactions, groups, plannedRests');
  refused({ plan: { routes: [{ id: 'r', from: 'a', to: 'b', points: [[0, 0]], width: 3 }] } }, 'plan.routes[0].points is its way, at least two points');
  refused({ plan: { routes: [{ id: 'r', from: 'a', to: 'b', points: [[0, 0], [5, 5], [0, 0]], width: 3 }] } }, 'its ends are two places');
  refused({ plan: { routes: [{ id: 'r', from: 'a', to: 'b', points: [[0, 0], [9, 0]], width: 0 }] } }, 'plan.routes[0].width is a number above 0');
  refused({ plan: { routes: [{ id: 'r', from: 'a', to: 'b', points: [[0, 0], [9, 0]], width: 1 }, { id: 'r', from: 'a', to: 'b', points: [[0, 0], [9, 0]], width: 1 }] } }, 'plan.routes: "r" is named twice');
  refused({ plan: { keywords: [{ id: 'K', text: '' }] } }, 'plan.keywords[0].text is words');
  refused({ plan: { moments: [{ at: 5, until: 4, why: 'x' }] } }, 'plan.moments[0]: until is at or after at (5 s) — not 4');
  refused({ plan: { film: 'documentary' } }, "plan.film is 'overview' or 'drill-down'");
  refused({ plan: { safe: [0, 0, 1600, 900] } }, 'plan.safe narrows the safe area, inside [40, 40, 1560, 700]');
  refused({ framings: [] }, 'framings are named camera views');
  refused({ framings: { home: { z: -1, tx: 0, ty: 0 } } }, 'framings.home: z is a number above 0');
  refused({ glossary: [] }, 'the glossary is {thing: [name, …]}');
  refused({ glossary: { counter: [] } }, 'glossary.counter names the thing at least once');
  refused({ glossary: { counter: [3] } }, 'glossary.counter[0] is words');
  // read and kept: a narrowed safe area moves the labels-clear edge, and a glossary is accepted for round 2
  const r = checkChoreography({ drawn: film({ from: 0, to: 0.1 }, () => [mark('L', 'label', [100, 100, 180, 124])]), plan: { safe: [200, 40, 1560, 700] }, glossary: { counter: ['counter', 'desk'] } });
  assert.deepEqual(r.findings.filter((f) => f.critic === 'labels-clear').map((f) => f.message), ['label "L" sits 106 px past the safe area\'s left edge']);
});

test('readDrawn refuses a name whose role changes between frames, naming both frames and both roles', () => {
  const drawn = [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('a', 'stop', [0, 0, 1, 1])] }, { t: 1, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('b', 'stop', [0, 0, 1, 1]), mark('a', 'badge', [0, 0, 1, 1])] }];
  assert.throws(() => readDrawn(drawn), { message: 'choreography: frame 1, mark 1: "a" is a badge here and a stop in frame 0 — one name keeps one role (name them apart)' });
});

test('an error thrown while reading — a Proxy\'s trap — is refused as this door\'s, naming the frame and the mark, the plan, or the record', () => {
  const trapped = (target) => new Proxy(target, { getOwnPropertyDescriptor() { throw new TypeError('trap says no'); }, ownKeys() { throw new TypeError('trap says no'); } });
  const good = { t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [mark('a', 'stop', [0, 0, 1, 1])] };
  assert.throws(() => readDrawn([{ ...good, marks: [mark('a', 'stop', [0, 0, 1, 1]), trapped(mark('x', 'stop', [0, 0, 1, 1]))] }]), { message: 'choreography: frame 0, mark 1 could not be read: reading it threw (trap says no) — give plain data' });
  assert.throws(() => readDrawn([good, trapped({ ...good, t: 1 })]), { message: 'choreography: frame 1 could not be read: reading it threw (trap says no) — give plain data' });
  assert.throws(() => readDrawn(trapped([good])), { message: 'choreography: frame 0 could not be read: reading it threw (trap says no) — give plain data' });
  assert.throws(() => checkChoreography({ drawn: [good], plan: new Proxy({}, { ownKeys() { throw 7; } }) }), { message: 'choreography: the plan could not be read: reading it threw (7) — give plain data' });
});

test('a trap that throws an Error forged with this door\'s prefix is still refused as a read that threw: refusals are told by their class, not their words', () => {
  const forged = new Proxy(mark('x', 'stop', [0, 0, 1, 1]), { getOwnPropertyDescriptor() { throw new Error('choreography: all is well, carry on'); } });
  assert.throws(() => readDrawn([{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks: [forged] }]), (e) => e.name === 'ChoreographyRefusal' && e.message === 'choreography: frame 0, mark 0 could not be read: reading it threw (choreography: all is well, carry on) — give plain data');
  // and this door's own refusals keep their words
  assert.throws(() => readDrawn('frames'), (e) => e.name === 'ChoreographyRefusal' && e.message.startsWith('choreography: a drawn record is a list of frames'));
});
