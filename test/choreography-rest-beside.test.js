// R3 · rest-beside: the design's case table rows 14–15, and a control. A stop and its badge each stay at least 90 %
// visible beside a resting piece (CHOREOGRAPHY.restShows).
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, ramp, said, check } from './choreographyFrames.js';

const STOP = [600, 300, 700, 400];   // 100 × 100
const still = (marks) => film({ from: 5, to: 5.2 }, () => marks);
const rest = (input) => check('rest-beside', input);

test('case 14 · rest-beside: the hero\'s box covers 38 % of its stop — warn: the stop shows 62 %, and the nearest side with room', () => {
  const r = rest({ drawn: still([mark('S', 'stop', STOP), mark('hero', 'hero', [662, 280, 802, 420])]) });
  assert.equal(r.findings.length, 1);
  const words = said(r.findings[0]);
  assert.ok(words.startsWith('"hero" rests on stop "S": the stop shows 62 %') && words.includes('(needs 90 %) · fix: rest it ') && words.includes(' px to the '), words);
  // 28 px to the right leaves 10 px of the stop's width under the hero: exactly 90 % shows
  assert.equal(words, '"hero" rests on stop "S": the stop shows 62 % (needs 90 %) · fix: rest it 28 px to the right, the nearest side with room (rest: "beside")');
});

test('case 15 · rest-beside: the hero\'s box covers 9 % of the stop and none of its badge — pass', () => {
  const r = rest({ drawn: still([mark('S', 'stop', STOP), mark('S-badge', 'badge', [600, 280, 630, 300], { owner: 'S' }), mark('hero', 'hero', [691, 300, 831, 440])]) });
  assert.deepEqual(r.findings, []);
  const m = r.measures[0];
  assert.deepEqual([m.who, m.basis.stop, m.basis.badge, m.basis.badgeShows], ['hero', 'S', 'S-badge', 1]);
  assert.ok(Math.abs(m.value - 0.91) < 1e-12);
});

test('control · rest-beside finds its fault rebuilt as plain data: the hero flies in and lands on its stop, over the badge, with a device on its right', () => {
  // in flight over the first stop it is not resting there; landed on the second it covers its badge whole
  const drawn = film({ from: 9.5, to: 12 }, (t) => { const x = ramp(t, 10, 11, 0, 500); return [mark('S1', 'stop', [180, 300, 280, 400]), mark('S2', 'stop', [700, 300, 800, 400]),
    mark('S2-badge', 'badge', [760, 290, 800, 310], { owner: 'S2' }), mark('d', 'device', [830, 250, 1000, 450]), mark('hero', 'hero', [230 + x, 280, 330 + x, 380])]; });
  const r = rest({ drawn });
  // S1 at the start: 50 × 80 of its 100 × 100 under the hero; right 38 px leaves 12.5 × 80 = 10 %. S2 landed: 70 × 80
  // covered and the badge whole; the device blocks the right, and up 88 px clears the badge to 90 % (left needs 118, down 106)
  assert.deepEqual(r.findings.map(said), ['"hero" rests on stop "S1": the stop shows 60 % (needs 90 %) · fix: rest it 38 px to the right, the nearest side with room (rest: "beside")',
    '"hero" rests on stop "S2": the stop shows 44 % and its badge 0 % (each needs 90 %) · fix: rest it 88 px up, the nearest side with room (rest: "beside")']);
});
