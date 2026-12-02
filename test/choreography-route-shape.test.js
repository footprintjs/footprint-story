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
  // right 700, back 100, down 200: three bends (the reversal turns 180°, two bends as any U is, and the turn down one),
  // 1000 px over a straight 632, 95 px run back against the heading from start to end (100 × 600 ÷ 632), and 60 px
  // under the box each way along y = 300
  assert.deepEqual(r.findings.map((f) => f.message), [
    'route "a→b" bends 3 times (at most once)',
    'route "a→b": detour 1.58 (at most 1.25)',
    'route "a→b" runs back on itself for 95 px on its way from "a.out" to "b.in"',
    'route "a→b" passes under device "box-3" for 120 px',
    'route "w9" is in the plan but drawn in no frame (no mark "w9"), so its stroke, plugs and the devices over it go unchecked']);
});

// ---- bends are counted by turning, not by corner points (ways.js · turningOf): the five things one rule must hold ---
import fc from 'fast-check';
import { turningOf, bendsOf, backtrack } from '../src/choreography/ways.js';
import { CHOREOGRAPHY } from '../choreography.js';

const SEED = 20261202;
const rotate = (pts, spin) => pts.map(([x, y]) => [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin)]);
/** A 90° corner drawn as an arc of `n` stretches, radius `r`, between a lead-in and a lead-out of 200 px, turned by `spin` and either hand. */
function corner(n, r, spin, hand) {
  const pts = [[-200, 0]];
  for (let i = 0; i <= n; i += 1) { const a = (Math.PI / 2) * i / n; pts.push([r * Math.sin(a), hand * (r - r * Math.cos(a))]); }
  pts.push([r, hand * (r + 200)]);
  return rotate(pts, spin);
}

test('1 · a 1,000 px straight line whose heading jitters up to ±1° at each point (each stretch within 1° of the line), stretches of 5, 10, 30 and 41 px: no bend, no weave, no fold (seeded property)', () => {
  fc.assert(fc.property(fc.constantFrom(5, 10, 30, 41), fc.array(fc.double({ min: -1, max: 1, noNaN: true }), { minLength: 250, maxLength: 250 }), fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), (step, jitter, spin) => {
    const pts = [[0, 0]];
    for (let k = 0; pts.length * step < 1000 + step; k += 1) { const h = jitter[k % jitter.length] * Math.PI / 180; pts.push([pts.at(-1)[0] + step * Math.cos(h), pts.at(-1)[1] + step * Math.sin(h)]); }
    const way = rotate(pts, spin), { bends, weave } = turningOf(way);
    assert.deepEqual([bends, weave], [0, 0], `step ${step}`);
    assert.ok(backtrack(way) <= CHOREOGRAPHY.foldMost.value, `no fold: ${backtrack(way)}`);
  }), { numRuns: 300, seed: SEED });
  // the reviewer's case: ±0.5° at 10 px gave 1 bend and "runs back on itself for 2.09 px"
  const half = [[0, 0]];
  for (let k = 0; k < 100; k += 1) half.push([half.at(-1)[0] + 10 * Math.cos((k % 2 ? 0.5 : -0.5) * Math.PI / 180), half.at(-1)[1] + 10 * Math.sin((k % 2 ? 0.5 : -0.5) * Math.PI / 180)]);
  assert.deepEqual([bendsOf(half), turningOf(half).weave, backtrack(half)], [0, 0, 0]);
});

test('2 · one rounded 90° bend drawn as an arc of 4 to 64 stretches is exactly one bend, at any radius from 20 to 400 px, any direction, either hand (seeded property)', () => {
  fc.assert(fc.property(fc.integer({ min: 4, max: 64 }), fc.integer({ min: 20, max: 400 }), fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), fc.constantFrom(1, -1), (n, r, spin, hand) => {
    assert.deepEqual(turningOf(corner(n, r, spin, hand)), { bends: 1, weave: 0 });
  }), { numRuns: 300, seed: SEED });
  // the reviewer's cases: radius 300 drawn in 4 and in 8 stretches were 4 and 7 bends
  assert.deepEqual([4, 8, 16, 32].map((n) => bendsOf(corner(n, 300, 0, 1))), [1, 1, 1, 1]);
});

test('3 · two square corners count the same whatever their spacing: a U and a Z with corners 30 or 50 px apart are each two bends (so are 1, 39, 41 and 300 px)', () => {
  for (const gap of [1, 30, 39, 41, 50, 300]) {
    assert.equal(bendsOf([[0, 0], [300, 0], [300, gap], [0, gap]]), 2, `U, corners ${gap} px apart`);
    assert.equal(bendsOf([[0, 0], [300, 0], [300, gap], [600, gap]]), 2, `Z, corners ${gap} px apart`);
  }
});

test('4 · a weave of ten alternating 7° turns is reported — 70° of turning that cancels out, a finding of its own — never 0 and silent', () => {
  const weave = [[0, 0]];
  for (let i = 0; i < 11; i += 1) { const h = (i % 2 ? 7 : 0) * Math.PI / 180; weave.push([weave.at(-1)[0] + 20 * Math.cos(h), weave.at(-1)[1] + 20 * Math.sin(h)]); }
  const t = turningOf(weave);
  assert.equal(t.bends, 0);
  assert.ok(Math.abs(t.weave - 70) < 1e-9, `weave ${t.weave}`);
  const r = scene([route(weave.map(([x, y]) => [x + 400, y + 300]))]);
  assert.deepEqual(r.findings.map(said), ['route "a→b" weaves: 70° of turning that cancels out, in turns too small to be bends · fix: straighten it between its ports (a way that zig-zags reads as unsteady), or let the planner route it']);
  // ten 7° turns all one way are a gentle curve of 70°: one bend, no weave
  const curve = [[0, 0]];
  for (let i = 0; i < 11; i += 1) { const h = 7 * i * Math.PI / 180; curve.push([curve.at(-1)[0] + 20 * Math.cos(h), curve.at(-1)[1] + 20 * Math.sin(h)]); }
  assert.deepEqual(turningOf(curve), { bends: 1, weave: 0 });
});

test('5 · an S of two arcs is two bends; and a route with one rounded corner drawn in 8 stretches has no bend finding', () => {
  const s = corner(16, 60, 0, 1).slice(0, -1), end = s.at(-1);
  for (let i = 1; i <= 16; i += 1) { const a = (Math.PI / 2) * i / 16; s.push([end[0] + 60 - 60 * Math.cos(a), end[1] + 60 * Math.sin(a)]); }
  s.push([s.at(-1)[0] + 200, s.at(-1)[1]]);
  assert.deepEqual(turningOf(s), { bends: 2, weave: 0 });
  assert.deepEqual(scene([route(corner(8, 60, 0, 1).map(([x, y]) => [x + 400, y + 200]))]).findings.filter((f) => f.message.includes('bends') || f.message.includes('weaves')), []);
});
