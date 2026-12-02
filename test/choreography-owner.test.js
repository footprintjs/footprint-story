// R5 · owner-alpha and stray-after-hide: the design's case table rows 23–25, and a control each. A part's alpha is at
// most its owner's plus 0.02; when an owner hides, its marks go with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, unowned, ramp, said, check } from './choreographyFrames.js';

const cable = (alpha, plugAlpha = alpha) => [mark('route-2', 'route', [100, 300, 700, 304], { alpha }), mark('plug-a', 'part', [96, 296, 104, 308], { owner: 'route-2', alpha: plugAlpha }), mark('plug-b', 'part', [696, 296, 704, 308], { owner: 'route-2', alpha: plugAlpha })];
const still = (marks) => film({ from: 5, to: 5.1 }, () => marks);

test('case 23 · owner-alpha: the route at alpha 0.07, its plug at 0.80 — warn, in the case table\'s words', () => {
  const r = check('owner-alpha', { drawn: still([mark('route-2', 'route', [100, 300, 700, 304], { alpha: 0.07 }), mark('plug-a', 'part', [96, 296, 104, 308], { owner: 'route-2', alpha: 0.8 })]) });
  assert.equal(r.findings.length, 1);
  assert.ok(said(r.findings[0]).startsWith('part "plug-a" of "route-2" drawn at 0.80 while its owner is at 0.07 · fix: draw the part inside its owner\'s mark'));
  assert.equal(r.findings[0].fix, 'draw the part inside its owner\'s mark so it fades as one group');
});

test('case 24 · owner-alpha: the route at 0.50, its plug at 0.51 — pass (within 0.02; 0.52 passes too, 0.53 does not)', () => {
  for (const [plug, found] of [[0.51, 0], [0.52, 0], [0.53, 1]]) {
    const r = check('owner-alpha', { drawn: still([mark('route-2', 'route', [100, 300, 700, 304], { alpha: 0.5 }), mark('plug-a', 'part', [96, 296, 104, 308], { owner: 'route-2', alpha: plug })]) });
    assert.equal(r.findings.length, found, `plug at ${plug}`);
  }
});

test('case 25 · stray-after-hide: the owner reaches 0 at 95.0 s and 2 of its marks stay at 0.8 — warn: 2 of its marks remain', () => {
  const drawn = film({ from: 94, to: 96 }, (t) => cable(ramp(t, 94.5, 95, 1, 0), 0.8));
  const r = check('stray-after-hide', { drawn });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.startsWith('after "route-2" hides at 95.0 s, 2 of its marks remain'), r.findings[0].message);
  assert.equal(said(r.findings[0]), 'after "route-2" hides at 95.0 s, 2 of its marks remain ("plug-a" and "plug-b") · fix: fade its marks with it: draw them inside its mark, or take them away by 95.0 s');
});

test('control · owner-alpha finds its fault rebuilt as plain data: plugs drawn at full alpha while their cable fades to 0.07', () => {
  const r = check('owner-alpha', { drawn: film({ from: 40, to: 41 }, (t) => cable(ramp(t, 40.2, 40.8, 1, 0.07), 1)) });
  assert.deepEqual(r.findings.map((f) => f.message), ['part "plug-a" of "route-2" drawn at 1.00 while its owner is at 0.07', 'part "plug-b" of "route-2" drawn at 1.00 while its owner is at 0.07']);
  // the same scene with the plugs drawn inside the cable's fade passes
  assert.deepEqual(check('owner-alpha', { drawn: film({ from: 40, to: 41 }, (t) => cable(ramp(t, 40.2, 40.8, 1, 0.07))) }).findings, []);
});

test('control · stray-after-hide finds its fault rebuilt as plain data: a cable fades out, something unowned stays in its box, a device beside it pulses as it goes', () => {
  const drawn = film({ from: 60, to: 62 }, (t) => [...cable(ramp(t, 60.5, 61, 1, 0)), unowned([300, 298, 320, 306], { alpha: 0.6 }),
    mark('box-1', 'device', [650, 280, 760, 340], { sig: t > 60.7 && t < 60.8 ? 'box-1-lit' : 'box-1' }), mark('far', 'device', [100, 600, 200, 700], { sig: t > 60.7 ? 'far-2' : 'far-1' })]);
  const r = check('stray-after-hide', { drawn });
  assert.deepEqual(r.findings.map((f) => f.message), ['after "route-2" hides at 61.0 s, 1 unowned mark remains in its last box; "box-1" in its box changes as it goes']);
  // the plugs faded with it, so none of its marks remain; the far device changes outside its box, which is no fault
});
