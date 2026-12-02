// R6 · home-frame: the design's case table rows 26–27, a drill-down, and a control. The safe area is StoryReel's,
// 40–1560 × 40–700 of 1600 × 900; a frame is at home when its view puts the frame's corners within 0.2 px of home's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, said, check } from './choreographyFrames.js';

const HOME = Object.freeze({ z: 0.62, tx: 800, ty: 370 });
const STOPS = [mark('S1', 'stop', [200, 200, 260, 260]), mark('S2', 'stop', [900, 500, 960, 560])];
/** A push-in from home to zoom 1 about the frame's centre and back: away from home over (from, to). */
const pushView = (from, to) => (t) => { const z = t > from && t < to ? 1 : HOME.z; return { z, tx: 800 - (800 - HOME.tx) * z / HOME.z, ty: 370 - (370 - HOME.ty) * z / HOME.z }; };

test('case 26 · home-frame: one stop 36 px past the safe area\'s right edge under home — warn, with the home zoom that keeps every stop inside', () => {
  const r = check('home-frame', { drawn: film({ from: 1, to: 1.2, view: HOME }, () => [...STOPS, mark('S7', 'stop', [1556, 300, 1596, 340])]), framings: { home: HOME } });
  assert.equal(r.findings.length, 1);
  assert.ok(said(r.findings[0]).startsWith('stop "S7" sits 36 px past the safe area\'s right edge'));
  // 0.62 × (1560 − 800) ÷ (1596 − 800) = 0.59196…, rounded down so the stop lands inside; about the safe area's centre,
  // which home puts at world (0, 0), so the offsets stay 800 and 370 — the whole view printed, as the fix must be applied
  assert.ok(said(r.findings[0]).endsWith('fix: home {z: 0.59, tx: 800, ty: 370} keeps every stop inside'));
  assert.equal(said(r.findings[0]), 'stop "S7" sits 36 px past the safe area\'s right edge under "home" · fix: home {z: 0.59, tx: 800, ty: 370} keeps every stop inside');
  assert.ok(Math.abs(r.measures.find((m) => m.who === 'S7').basis.zoom - 0.62 * 760 / 796) < 1e-12);
});

test('case 27 · home-frame: an overview whose camera leaves home on a named moment — pass; off the moment it warns', () => {
  const drawn = film({ from: 49, to: 54, view: pushView(50, 52.5) }, () => STOPS);
  const named = check('home-frame', { drawn, framings: { home: HOME }, plan: { film: 'overview', moments: [{ at: 50, until: 52.5, why: 'the close-up on the hero' }] } });
  assert.deepEqual(named.findings, []);
  const early = check('home-frame', { drawn, framings: { home: HOME }, plan: { moments: [{ at: 50, until: 52, why: 'the close-up on the hero' }] } });
  assert.deepEqual(early.findings.map(said), ['the camera leaves "home" at 52.0 s on no named moment (an overview) · fix: name the moment (plan.moments: [{at, until, why}]), or stay']);
});

test('a drill-down pushes in from home and pulls back to it: a push that never comes back, or a film that starts away, warns', () => {
  const back = check('home-frame', { drawn: film({ from: 49, to: 54, view: pushView(50, 52) }, () => STOPS), framings: { home: HOME }, plan: { film: 'drill-down' } });
  assert.deepEqual(back.findings, []);
  const stays = check('home-frame', { drawn: film({ from: 49, to: 54, view: pushView(50, 99) }, () => STOPS), framings: { home: HOME }, plan: { film: 'drill-down' } });
  assert.deepEqual(stays.findings.map(said), ['the camera does not pull back to "home" after 50.0 s (a drill-down) · fix: end the push-in back on "home"']);
  const starts = check('home-frame', { drawn: film({ from: 49, to: 54, view: pushView(40, 50) }, () => STOPS), framings: { home: HOME }, plan: { film: 'drill-down' } });
  assert.deepEqual(starts.findings.map((f) => f.message), ['the camera starts away from "home" (a drill-down pushes in from home)']);
});

test('control · home-frame finds its fault rebuilt as plain data: a stop drawn while the camera is pushed in, past the safe area once home frames it; a drift under 0.2 px stays home', () => {
  // the stop is drawn only during the close-up: its place is read in the world, then put under home
  const view = pushView(10, 12);
  const drawn = film({ from: 9, to: 13, view: (t) => { const v = view(t); return { ...v, tx: v.tx + 0.1 * Math.sin(t) }; } }, (t) => {
    const v = view(t), w = [1300, -480, 1340, -440];   // world: under home it lands at x 1606–1631, y 72–97
    return [...STOPS, t > 10 && t < 12 ? mark('S9', 'stop', [w[0] * v.z + v.tx, w[1] * v.z + v.ty, w[2] * v.z + v.tx, w[3] * v.z + v.ty]) : null];
  });
  const r = check('home-frame', { drawn, framings: { home: HOME }, plan: { moments: [{ at: 10, until: 12, why: 'the close-up' }] } });
  assert.deepEqual(r.findings.map((f) => f.message), ['stop "S9" sits 71 px past the safe area\'s right edge under "home"']);
  // the stop's right edge, 1340 world px from home's centre, fits the 760 px to the safe edge at 760 ÷ 1340 = 0.567…
  assert.equal(r.findings[0].fix, 'home {z: 0.56, tx: 800, ty: 370} keeps every stop inside');
});

/** The view a home-frame fix prints, read back from its words. */
const printedView = (fix) => { const m = /^home \{z: ([\d.-]+), tx: ([\d.-]+), ty: ([\d.-]+)\} keeps every stop inside$/.exec(fix); assert.ok(m, fix); return { z: Number(m[1]), tx: Number(m[2]), ty: Number(m[3]) }; };

test('the home-frame fix, applied exactly as printed, clears its finding — the reviewer\'s probe (home at the frame\'s corner, a stop at world x 0–20) and case 26', () => {
  for (const [home, stops] of [[{ z: 1, tx: 0, ty: 0 }, [mark('S0', 'stop', [0, 300, 20, 320]), mark('S1', 'stop', [700, 300, 760, 360])]], [HOME, [...STOPS, mark('S7', 'stop', [1556, 300, 1596, 340])]]]) {
    const drawn = film({ from: 1, to: 1.2, view: home }, () => stops);
    const before = check('home-frame', { drawn, framings: { home } });
    assert.equal(before.findings.length, 1);
    const fixed = printedView(before.findings[0].fix);
    // the stops stay where they are in the world: drawn again under the printed home
    const again = film({ from: 1, to: 1.2, view: fixed }, () => stops.map((m) => ({ ...m, box: [0, 1, 2, 3].map((i) => (m.box[i] - (i % 2 ? home.ty : home.tx)) / home.z * fixed.z + (i % 2 ? fixed.ty : fixed.tx)) })));
    assert.deepEqual(check('home-frame', { drawn: again, framings: { home: fixed } }).findings, [], `home ${JSON.stringify(fixed)}`);
  }
  // a zoom alone, with home's own offsets, would not have cleared it: the probe the reviewer ran
  const zoomOnly = check('home-frame', { drawn: film({ from: 1, to: 1.2, view: { z: 0.95, tx: 0, ty: 0 } }, () => [mark('S0', 'stop', [0, 300, 19, 319])]), framings: { home: { z: 0.95, tx: 0, ty: 0 } } });
  assert.equal(zoomOnly.findings.length, 1);
});

test('home-frame says why it did not run, truly: no home framing; or a home framing with no stop drawn and a camera that never leaves it', () => {
  const plain = film({ from: 1, to: 1.2, view: HOME }, () => [mark('hero', 'hero', [700, 400, 900, 500])]);
  assert.equal(check('home-frame', { drawn: plain }).notRun, 'not run: there is no home framing (framings.home: {z, tx, ty})');
  assert.equal(check('home-frame', { drawn: plain, framings: { home: HOME } }).notRun, 'not run: no stop is drawn and the camera never leaves "home", so the home framing has nothing to hold');
  // the camera judged, no stop drawn: a note says the safe area went unchecked
  const away = check('home-frame', { drawn: film({ from: 49, to: 54, view: pushView(50, 52) }, () => [mark('hero', 'hero', [700, 400, 900, 500])]), framings: { home: HOME }, plan: { film: 'drill-down' } });
  assert.deepEqual(away.findings.map((f) => [f.level, f.message]), [['note', 'no stop is drawn, so whether "home" keeps every stop inside the safe area is not checked']]);
});
