// R4 · route-shape: the design's case table rows 16–22, and a control. A route's way is in world px (plan.routes); a
// frame's view puts it on the frame (frame = world × z + [tx, ty]); 1080p widths are frame widths × 1.2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, mark, said, check } from './choreographyFrames.js';

const bound = (points, view) => { const xs = points.map((p) => p[0] * view.z + view.tx), ys = points.map((p) => p[1] * view.z + view.ty); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const plug = ([x, y], view, id, owner) => mark(id, 'part', [x * view.z + view.tx - 4, y * view.z + view.ty - 4, x * view.z + view.tx + 4, y * view.z + view.ty + 4], { owner });
/** A route as the plan writes it and as the record draws it: its mark, a plug at each end (unless `plugs` says fewer), and `more` marks after it. */
function scene(routes, { view = { z: 1, tx: 0, ty: 0 }, plugs = ['start', 'end'], more = [] } = {}) {
  const drawn = film({ from: 2, to: 2.2, view }, () => [
    ...routes.flatMap((r) => [mark(r.id, 'route', bound(r.points, view)), ...(plugs.includes('start') ? [plug(r.points[0], view, `${r.id}:plug-a`, r.id)] : []), ...(plugs.includes('end') ? [plug(r.points.at(-1), view, `${r.id}:plug-b`, r.id)] : [])]),
    ...more]);
  return check('route-shape', { drawn, plan: { routes } });
}
const route = (points, extra = {}) => ({ id: 'a→b', from: 'a.out', to: 'b.in', points, width: 3, ...extra });

test('case 16 · route-shape: port to port, one bend, detour 1.10, stroke 3.6 px at 1080p, plugged at both ends — pass', () => {
  const r = scene([route([[100, 100], [500, 100], [500, 142.5]])]);
  assert.deepEqual(r.findings, []);
  const by = Object.fromEntries(r.measures.map((m) => [m.basis.check + (m.basis.end ?? ''), m.value]));
  assert.equal(by.bends, 1);
  assert.equal(by.detour.toFixed(2), '1.10');
  assert.ok(Math.abs(by.stroke - 3.6) < 1e-12, `3 world px at zoom 1, × 1.2: ${by.stroke}`);
  assert.deepEqual([by.fold, by.plugstart, by.plugend], [0, 0, 0]);
});

test('case 17 · route-shape: two bends — warn: bends twice (at most once)', () => {
  const r = scene([route([[100, 100], [300, 100], [300, 200], [500, 200]])]);
  assert.deepEqual(r.findings.map(said), ['route "a→b" bends twice (at most once) · fix: move port "b.in" level with "a.out", or let the planner route it']);
});

test('case 18 · route-shape: detour 1.41 — warn: detour 1.41 (at most 1.25)', () => {
  const r = scene([route([[100, 100], [400, 100], [400, 400]])]);
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.includes('detour 1.41 (at most 1.25)'));
  assert.equal(said(r.findings[0]), 'route "a→b": detour 1.41 (at most 1.25) · fix: shorten its way to at most 530 px (now 600 px), or let the planner route it');
});

test('case 19 · route-shape: a stroke 2.5 px wide in the world at zoom 0.7 (1.75 px in frame, 2.1 px at 1080p) — warn, and the width at this zoom', () => {
  const r = scene([route([[100, 300], [700, 300]], { width: 2.5 })], { view: { z: 0.7, tx: 100, ty: 50 } });
  assert.deepEqual(r.findings.map(said), ['route "a→b": stroke 2.1 px at 1080p (needs 3) · fix: width 3.6 at this zoom']);
});

test('case 20 · route-shape: a stretch inside a device drawn over it — warn: passes under device "D" for 120 px (a device drawn first, under the route, is no fault)', () => {
  const r = scene([route([[100, 300], [700, 300]])], { more: [mark('D', 'device', [300, 250, 420, 350])] });
  assert.deepEqual(r.findings.map(said), ['route "a→b" passes under device "D" for 120 px · fix: route it round "D", or let the planner route it']);
  const drawnFirst = check('route-shape', { drawn: film({ from: 2, to: 2.2 }, () => [mark('D', 'device', [300, 250, 420, 350]), mark('a→b', 'route', [100, 300, 700, 300]), plug([100, 300], { z: 1, tx: 0, ty: 0 }, 'pa', 'a→b'), plug([700, 300], { z: 1, tx: 0, ty: 0 }, 'pb', 'a→b')]), plan: { routes: [route([[100, 300], [700, 300]])] } });
  assert.deepEqual(drawnFirst.findings, []);
});

test('case 21 · route-shape: a route crosses another — warn: crosses route "c→d" (sharing a port is no crossing)', () => {
  const r = scene([route([[100, 300], [700, 300]]), { id: 'c→d', from: 'c.out', to: 'd.in', points: [[400, 100], [400, 500]], width: 3 }]);
  assert.deepEqual(r.findings.map((f) => f.message), ['route "a→b" crosses route "c→d"']);
  const shared = scene([route([[100, 300], [700, 300]]), { id: 'a→c', from: 'a.out', to: 'c.in', points: [[100, 300], [100, 600]], width: 3 }]);
  assert.deepEqual(shared.findings, []);
});

test('case 22 · route-shape: no plug part at one end — warn: has no plug at "b.in"', () => {
  const r = scene([route([[100, 300], [700, 300]])], { plugs: ['start'] });
  assert.equal(r.findings.length, 1);
  assert.ok(r.findings[0].message.startsWith('route "a→b" has no plug at "b.in"'), r.findings[0].message);
  assert.equal(said(r.findings[0]), 'route "a→b" has no plug at "b.in" (from 2.0 s, 7 of 7 frames) · fix: draw a plug at each end as a part of the route (owned(…, {owner: "a→b", role: "part"}))');
});

test('control · route-shape finds its fault rebuilt as plain data: a cable that folds back past its port, runs under a box, and is never drawn', () => {
  const plan = { routes: [route([[100, 300], [800, 300], [700, 300], [700, 500]]), { id: 'w9', from: 'x.out', to: 'y.in', points: [[100, 700], [500, 700]], width: 3 }] };
  const drawn = film({ from: 2, to: 2.2 }, () => [mark('a→b', 'route', [100, 300, 800, 500]), plug([100, 300], { z: 1, tx: 0, ty: 0 }, 'pa', 'a→b'), plug([700, 500], { z: 1, tx: 0, ty: 0 }, 'pb', 'a→b'), mark('box-3', 'device', [740, 260, 860, 340])]);
  const r = check('route-shape', { drawn, plan });
  // right 700, back 100, down 200: two bends (the reversal is one), 1000 px over a straight 632, 100 px folded back,
  // and 60 px under the box each way along y = 300
  assert.deepEqual(r.findings.map((f) => f.message), [
    'route "a→b" bends twice (at most once)',
    'route "a→b": detour 1.58 (at most 1.25)',
    'route "a→b" runs back on itself for 100 px on its way from "a.out" to "b.in"',
    'route "a→b" passes under device "box-3" for 120 px',
    'route "w9" is in the plan but drawn in no frame (no mark "w9"), so its stroke, plugs and the devices over it go unchecked']);
});

// ---- bends are counted by turning, not by corner points (ways.js · bendsOf) ----------------------------------------
import fc from 'fast-check';
import { bendsOf } from '../src/choreography/ways.js';

/** A 90° corner drawn as an arc of `n` stretches, radius `r`, after a lead-in and before a lead-out of 200 px, turned by `spin` and either hand. */
function corner(n, r, spin, hand) {
  const pts = [[-200, 0]];
  for (let i = 0; i <= n; i += 1) { const a = (Math.PI / 2) * i / n; pts.push([r * Math.sin(a), hand * (r - r * Math.cos(a))]); }
  pts.push([r, hand * (r + 200)]);
  return pts.map(([x, y]) => [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin)]);
}

test('one rounded 90° bend drawn as an arc of 4 to 64 stretches is exactly one bend, whatever its radius (20–100 px), direction or hand (seeded property)', () => {
  fc.assert(fc.property(fc.integer({ min: 4, max: 64 }), fc.integer({ min: 20, max: 100 }), fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), fc.constantFrom(1, -1), (n, r, spin, hand) => {
    assert.equal(bendsOf(corner(n, r, spin, hand)), 1);
  }), { numRuns: 300, seed: 20261202 });
  // the case the reviewer found: 4 and 8 stretches were 5 and 7 bends, 16 and 32 were none
  assert.deepEqual([4, 8, 16, 32].map((n) => bendsOf(corner(n, 60, 0, 1))), [1, 1, 1, 1]);
});

test('an S of two arcs is two bends; a U with 100 px between its corners is two; ten small turns are counted by their sum, one way or weaving', () => {
  const s = corner(16, 60, 0, 1).slice(0, -1), end = s.at(-1);
  for (let i = 1; i <= 16; i += 1) { const a = (Math.PI / 2) * i / 16; s.push([end[0] + 60 - 60 * Math.cos(a), end[1] + 60 * Math.sin(a)]); }
  s.push([s.at(-1)[0] + 200, s.at(-1)[1]]);
  assert.equal(bendsOf(s), 2);
  assert.equal(bendsOf([[0, 0], [300, 0], [300, 100], [0, 100]]), 2);
  /** Ten turns of 7°, 20 px apart: all one way (70° in all), or weaving back and forth (70° of turning in all). */
  const turns = (weave) => { const p = [[0, 0]]; let heading = 0; for (let i = 0; i < 11; i += 1) { p.push([p.at(-1)[0] + 20 * Math.cos(heading), p.at(-1)[1] + 20 * Math.sin(heading)]); heading = weave ? (i % 2 ? 0 : 7 * Math.PI / 180) : heading + 7 * Math.PI / 180; } return p; };
  assert.equal(bendsOf(turns(false)), 1, 'a gentle curve of 70° is a bend');
  assert.equal(bendsOf(turns(true)), 1, 'a weave of ten 7° turns is a bend, not none');
  assert.equal(bendsOf([[0, 0], [100, 0], [200, 5]]), 0, 'one turn of 3° is no bend');
  // and the critic says so: a route with one rounded corner drawn in 8 stretches has no bend finding
  assert.deepEqual(scene([route(corner(8, 60, 0, 1).map(([x, y]) => [x + 400, y + 200]))]).findings.filter((f) => f.message.includes('bends')), []);
});
