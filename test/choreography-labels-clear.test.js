// R2 · labels-clear: the design's case table rows 10–13, and a control. Boxes in frame px; a plate is the label's box
// grown 6 px on every side (CHOREOGRAPHY.plateMargin).
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, hero, said, check } from './choreographyFrames.js';

const still = (marks) => film({ from: 5, to: 5.1 }, () => marks);
const labels = (input) => check('labels-clear', input);

test('case 10 · labels-clear: a label\'s plate lies 38 % over a device — warn, with the nearest clear side', () => {
  // the plate [94, 94, 194, 130] is 100 × 36; the device covers x 156–194 of it, all its height: 38 × 36 = 38 %
  const r = labels({ drawn: still([mark('D', 'device', [156, 80, 260, 160]), mark('L', 'label', [100, 100, 188, 124])]) });
  assert.equal(r.findings.length, 1);
  assert.ok(said(r.findings[0]).startsWith('label "L" lies over device "D" (38 % of the plate) · fix: '));
  assert.ok(said(r.findings[0]).endsWith('nearest clear side'));
  // up needs 50 px, right 166, down 66, left 38: left is nearest
  assert.equal(said(r.findings[0]), 'label "L" lies over device "D" (38 % of the plate) · fix: place it as a callout (callout: true), or move it 38 px left, the nearest clear side');
  const m = r.measures.find((x) => x.basis.over === 'D');
  assert.ok(Math.abs(m.value - 0.38) < 1e-12, `the share is cut exactly: ${m.value}`);
});

test('case 11 · labels-clear: two label plates 4 px apart (margins of 6 px each overlap by 8) — warn: "L1" over "L2"', () => {
  const r = labels({ drawn: still([mark('L1', 'label', [100, 100, 180, 124]), mark('L2', 'label', [184, 100, 264, 124])]) });
  assert.equal(r.findings.length, 1);
  assert.ok(said(r.findings[0]).startsWith('label "L1" over label "L2"'), said(r.findings[0]));
  assert.equal(said(r.findings[0]), 'label "L1" over label "L2": their plates overlap by 8 px (each keeps 6 px round it) · fix: move "L1" 8 px left, the nearest clear side');
  // 12 px apart, the plates touch: the least gap is 0, so that is clear
  assert.deepEqual(labels({ drawn: still([mark('L1', 'label', [100, 100, 180, 124]), mark('L2', 'label', [192, 100, 272, 124])]) }).findings, []);
});

test('case 12 · labels-clear: key word "K" with rides: "hero" over the hero — pass; over a device it still warns', () => {
  const scene = [mark('hero', 'hero', [400, 400, 540, 500]), mark('K', 'keyword', [420, 380, 520, 410])];
  assert.deepEqual(labels({ drawn: still(scene), plan: { keywords: [{ id: 'K', rides: 'hero' }] } }).findings, []);
  // without the plan saying it rides, a key word over the hero is a fault: its plate [414, 374, 526, 416] is 16 of its 42 px
  // tall over the hero, 38 %, cleared 16 px up
  assert.deepEqual(labels({ drawn: still(scene) }).findings.map(said), ['label "K" lies over hero "hero" (38 % of the plate) · fix: place it as a callout (callout: true), or move it 16 px up, the nearest clear side']);
  // riding the hero it is still kept off a device: 26 of its 112 px wide, 23 %; 26 px left clears it (up needs 46)
  const onDevice = labels({ drawn: still([...scene, mark('D', 'device', [500, 370, 600, 420])]), plan: { keywords: [{ id: 'K', rides: 'hero' }] } });
  assert.deepEqual(onDevice.findings.map(said), ['label "K" lies over device "D" (23 % of the plate) · fix: place it as a callout (callout: true), or move it 26 px left, the nearest clear side']);
});

test('case 13 · labels-clear: a label at alpha 0.2 over a device — pass (not yet a label), and the critic still says it judged', () => {
  const r = labels({ drawn: still([mark('D', 'device', [156, 80, 260, 160]), mark('L', 'label', [100, 100, 188, 124], { alpha: 0.2 })]) });
  assert.deepEqual(r.findings, []);
  assert.equal(r.notRun, null);
  assert.deepEqual(r.measures.map((m) => m.who), [null]);
});

test('control · labels-clear finds its fault rebuilt as plain data: a name plate on its own device while the hero passes, a stop\'s name past the safe area', () => {
  const drawn = film({ from: 30, to: 31 }, (t) => [hero(t + 0), mark('box-2', 'device', [700, 300, 820, 420]), mark('name-2', 'label', [720, 330, 800, 352]),
    mark('stop-9', 'stop', [1500, 600, 1560, 660]), mark('name-9', 'label', [1500, 670, 1590, 690])]);
  const r = labels({ drawn });
  assert.deepEqual(r.findings.map((f) => f.message), ['label "name-2" lies over device "box-2" (100 % of the plate)', 'label "name-9" sits 36 px past the safe area\'s right edge']);
  assert.equal(r.findings[1].fix, 'move it 36 px left, inside the safe area');
});

test('a device named "#safe" under a label whose plate is also past the safe area: both are found — the safe-area check has its own list (the reviewer\'s probe)', () => {
  // the plate [1504, 634, 1596, 670]: 86 of its 92 px wide over the device (93 %), and 36 px past x 1560
  const r = labels({ drawn: still([mark('#safe', 'device', [1500, 600, 1590, 700]), mark('L', 'label', [1510, 640, 1590, 664])]) });
  assert.deepEqual(r.findings.map((f) => f.message), ['label "L" lies over device "#safe" (93 % of the plate)', 'label "L" sits 36 px past the safe area\'s right edge']);
});
