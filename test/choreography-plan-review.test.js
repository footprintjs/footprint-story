// Round 4's review round (0.44.0, before release): each fault the second reading found, rebuilt as a test. One law where
// a planner decides something is clear, fits or lasts: it asks the critic's own function.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planChoreography, planRoutes, planSchedule, planFrame, checkChoreography, choreographyAt, CHOREOGRAPHY } from '../choreography.js';
import { routeGraph, chainBetween } from '../src/choreography/planners/chains.js';
import { roleSettle } from '../src/choreography/planners/time.js';
import { drawPlan } from './support/plan-drawer.mjs';
import { rowKit, rowIntent } from './support/plan-kits.mjs';

const warns = (findings) => findings.filter((f) => f.level === 'warn');
/** Whether the plan's own findings name what a critic found (as the property test reads it). */
function excused(f, plan) {
  if (f.who !== null && plan.findings.some((p) => p.who === f.who)) return true;
  if (f.critic !== 'rests') return false;
  if (/ in the opening /.test(f.message)) return plan.findings.some((p) => p.who === 'opening');
  const at = Number(/ at (\d+(?:\.\d+)?) s/.exec(f.message)?.[1]);
  return plan.findings.some((p) => typeof p.who === 'string' && p.who.startsWith('still at ') && Math.abs(Number(p.who.slice(9, -2)) - at) <= 1);
}
const loose = (plan, kit, to, rates = [15, 30, 60]) => rates.flatMap((fps) => checkChoreography({ drawn: drawPlan(plan, kit, { fps, to }), ...plan.checkInput }).findings.filter((f) => f.level === 'warn' && !excused(f, plan)).map((f) => `${fps}/s ${f.critic} ${f.who}: ${f.message}`));

/** A snake of `n` stops, 40 a row, 400 px apart, joined by n − 1 routes; one go a stop. */
function snake(n) {
  const things = {}, routes = [], beats = [];
  for (let i = 0; i < n; i += 1) { const x = (i % 40) * 400, y = Math.floor(i / 40) * 400; things[`s${i}`] = { role: 'stop', box: [x, y, x + 120, y + 120], ports: { in: [x, y + 60], out: [x + 120, y + 60] } }; if (i) { routes.push({ from: `s${i - 1}`, to: `s${i}` }); beats.push({ go: 'hero', to: `s${i}`, at: [6 + i * 2, 7 + i * 2] }); } }
  return { kit: { things, pieces: { hero: { role: 'hero', size: [140, 84] } } }, intent: { pieces: [{ id: 'hero', starts: 's0' }], routes, beats } };
}

test('B1 chains keep one parent a stop and at most 16 trees: N stops chained, N − 1 gos, steps linear a tree and memory flat', () => {
  for (const n of [800, 1025]) {
    const centres = new Map(Array.from({ length: n }, (_, i) => [`s${i}`, [(i % 40) * 400, Math.floor(i / 40) * 400]]));
    const routes = Array.from({ length: n - 1 }, (_, i) => ({ id: `r${i}`, from: { stop: `s${i}` }, to: { stop: `s${i + 1}` }, oneWay: false }));
    let steps = 0, most = 0;
    const g = routeGraph(routes, centres, () => { steps += 1; });
    for (let i = 0; i < n - 1; i += 1) { assert.deepEqual(chainBetween(g, `s${i}`, `s${i + 1}`), [{ route: `r${i}`, reverse: false }]); most = Math.max(most, g.kept()); }
    assert.ok(steps <= (n - 1) * 2 * (n - 1) + 1, `${steps} steps: one pass over the edges a tree`);
    assert.ok(most <= 16 * n, `${most} entries kept at most (16 trees of ${n} stops)`);
    assert.deepEqual(chainBetween(g, 's0', `s${n - 1}`).length, n - 1);
  }
  // the whole planner on the routes bound: 1,025 stops, 1,024 routes, 1,024 gos, planned (it ran out of memory at 800)
  const { kit, intent } = snake(1025);
  const plan = planChoreography(intent, kit);
  assert.equal(plan.movers.length, 1024);
});

test('B1 the plan\'s check judges what never moves once and each resting state by what it shows: marks judged grow with the states, not with stops × states', async () => {
  const { checkPlan } = await import('../src/choreography/planners/still.js');
  for (const n of [200, 400]) {
    const { kit, intent } = snake(n);
    const plan = planChoreography(intent, kit);
    assert.ok(plan.findings.every((f) => !/not judged/.test(f.message)));
    let marks = 0;
    const { readKit } = await import('../src/choreography/planners/kit.js');
    const k = readKit(kit), states = Math.min(CHOREOGRAPHY.mostStates.value, n);
    let looked = 0;
    checkPlan(plan, k, plan.movers.map((m) => ({ from: m.leaves, to: m.still, what: 'go' })), new Map([['hero', [140, 84]]]), null, () => { looked += 1; }, () => { marks += 1; });
    // the way check asks an index: each stand and plate looks at the stretches near it, never every way
    assert.ok(looked <= 64 * n, `${looked} stretches looked at for ${n} stops`);
    // the stops once (home-frame), each route and its plugs once (route-shape), then each state: a hero and the few stops by it
    assert.ok(marks <= n + 3 * (n - 1) + states * 8, `${marks} marks judged for ${n} stops`);
  }
});

test('B2 a label or key word of a piece not on screen, a spot or close on one, a hide of what is hidden: refused naming both beats', () => {
  const kit = rowKit({ measured: { na: [40, 20], kw: [40, 20] } });
  const refusedWith = (intent, words) => assert.throws(() => planChoreography(intent, kit), (e) => e.message.includes(words), words);
  refusedWith(rowIntent({ labels: [{ id: 'na', of: 'hero', text: 'A' }], beats: [{ hide: 'hero', at: [1, 1.2] }, { show: 'na', at: [2, 2.2] }] }), 'beats[1] shows "na", a label of "hero", at 2 s, but "hero" is hidden then (beats[0] hides it at 1 s) — show "hero" first');
  refusedWith(rowIntent({ pieces: [{ id: 'hero', starts: 's0', hidden: true }], labels: [{ id: 'na', of: 'hero', text: 'A' }], beats: [{ show: 'na', at: 2 }] }), 'beats[0] shows "na", a label of "hero", at 2 s, but "hero" is hidden then (intent.pieces[0] starts hidden) — show "hero" first');
  refusedWith(rowIntent({ pieces: [{ id: 'hero', starts: 's0', hidden: true }], beats: [{ keyword: 'kw', text: 'GO', on: 'hero', at: 2 }] }), 'beats[0] shows the key word "kw" on "hero" at 2 s, but "hero" is hidden then (intent.pieces[0] starts hidden)');
  refusedWith(rowIntent({ beats: [{ hide: 'hero', at: 1 }, { spot: 'hero', at: 2, until: 3 }] }), 'beats[1] puts a spot on "hero" at 2 s, but "hero" is hidden then (beats[0] hides it at 1 s)');
  refusedWith(rowIntent({ beats: [{ hide: 'hero', at: 1 }, { close: 'hero', at: 2, until: 3, why: 'x' }] }), 'beats[1] closes in on "hero" at 2 s, but "hero" is hidden then');
  refusedWith(rowIntent({ beats: [{ hide: 'hero', at: 1 }, { hide: 'hero', at: 2 }] }), 'beats[1] hides "hero", but it is not shown then (beats[0] hides it at 1 s)');
  refusedWith(rowIntent({ labels: [{ id: 'na', of: 's0', text: 'A' }], beats: [{ hide: 'na', at: 1 }] }), 'beats[0] hides "na", but it is not shown then — leave the hide out');
  refusedWith(rowIntent({ labels: [{ id: 'na', of: 's0', text: 'A' }], beats: [{ show: 'na', at: 1, until: 2 }, { hide: 'na', at: 3 }] }), 'beats[1] hides "na", but it is not shown then');
  // a piece taken away while its label still shows: a warning naming both
  const s = planSchedule(rowIntent({ labels: [{ id: 'na', of: 'hero', text: 'A' }], beats: [{ show: 'na', at: 1 }, { hide: 'hero', at: 3 }] }), kit);
  assert.match(s.findings.find((f) => f.who === 'na').message, /^label "na" of "hero" is still shown when "hero" leaves at 3\.00 s \(beats\[1\]\): it would stand by nothing$/);
  // a label no beat shows is a note
  assert.match(planSchedule(rowIntent({ labels: [{ id: 'na', of: 's0', text: 'A' }] }), kit).findings.find((f) => f.who === 'na').message, /^label "na" is never shown/);
});

test('S1 a route is clear only when route-shape\'s own measures say so: the fold case, and none faulted of a thousand random routes', () => {
  const kit = { things: { s0: { role: 'stop', box: [855, 377, 948, 470], ports: { out: [855, 423.5] } }, s1: { role: 'stop', box: [497, 415, 589, 507], ports: { in: [543, 507] } } }, pieces: { hero: { role: 'hero', size: [146, 89] } } };
  const r = planRoutes({ pieces: [{ id: 'hero', starts: 's0' }], routes: [{ from: 's0', to: 's1' }], beats: [] }, kit).routes[0];
  const judge = (routes, things) => {
    const marks = [];
    for (const rt of routes) { const xs = rt.points.map((p) => p[0]), ys = rt.points.map((p) => p[1]); marks.push({ id: rt.id, owner: null, role: 'route', box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], alpha: 1, kind: 'path', sig: 'r' }, ...[rt.points[0], rt.points.at(-1)].map((p, k) => ({ id: `${rt.id} p${k}`, owner: rt.id, role: 'part', box: [p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], alpha: 1, kind: 'path', sig: 'p' }))); }
    for (const [id, t] of Object.entries(things)) if (t.role === 'device') marks.push({ id, owner: null, role: 'device', box: t.box, alpha: 1, kind: 'path', sig: 'd' });
    return checkChoreography({ drawn: [{ t: 0, view: { z: 1, tx: 0, ty: 0 }, marks }], plan: { routes: routes.map(({ id, from, to, points, width }) => ({ id, from, to, points, width })) } }).findings.filter((f) => f.critic === 'route-shape' && f.level === 'warn');
  };
  assert.ok(!r.clear || judge([r], kit.things).length === 0, `clear ${r.clear}: ${JSON.stringify(judge([r], kit.things).map((f) => f.message))}`);
  const side = (box, s) => { const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return s === 0 ? [x1, cy] : s === 1 ? [cx, y1] : s === 2 ? [x0, cy] : [cx, y0]; };
  const arb = fc.record({ n: fc.integer({ min: 2, max: 4 }), xs: fc.array(fc.integer({ min: 0, max: 1300 }), { minLength: 4, maxLength: 4 }), ys: fc.array(fc.integer({ min: 0, max: 600 }), { minLength: 4, maxLength: 4 }), ports: fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 8, maxLength: 8 }), dev: fc.array(fc.tuple(fc.integer({ min: 0, max: 1400 }), fc.integer({ min: 0, max: 700 })), { maxLength: 3 }) });
  let routes = 0;
  fc.assert(fc.property(arb, (x) => {
    const things = {};
    for (let i = 0; i < x.n; i += 1) { const box = [x.xs[i], x.ys[i], x.xs[i] + 93, x.ys[i] + 93]; things[`s${i}`] = { role: 'stop', box, ports: { out: side(box, x.ports[2 * i]), in: side(box, x.ports[2 * i + 1]) } }; }
    x.dev.forEach(([dx, dy], k) => { things[`d${k}`] = { role: 'device', box: [dx, dy, dx + 60, dy + 40] }; });
    const ids = Object.keys(things).filter((k) => k.startsWith('s'));
    const got = planRoutes({ pieces: [{ id: 'hero', starts: 's0' }], routes: ids.slice(1).map((id, i) => ({ from: ids[i], to: id })), beats: [] }, { things, pieces: { hero: { role: 'hero', size: [146, 89] } } }).routes;
    routes += got.length;
    const faulted = new Set(judge(got, things).map((f) => f.who));
    assert.deepEqual(got.filter((rt) => rt.clear && faulted.has(rt.id)).map((rt) => rt.id), []);
  }), { numRuns: 560, seed: 99 });
  assert.ok(routes >= 1000, `${routes} routes judged`);
});

test('S2 a planned rest before a push holds at 15, 30 and 60 a second, here and at 65 nearby timings', () => {
  const kit = { things: { a: { role: 'stop', box: [150, 350, 260, 460], ports: { out: [260, 405] } }, b: { role: 'stop', box: [900, 350, 1010, 460], ports: { in: [900, 405] } } }, pieces: { hero: { role: 'hero', size: [150, 90] } }, measured: { kw: [164, 48] } };
  const film = (d) => ({ pieces: [{ id: 'hero', starts: 'a' }], routes: [{ from: 'a', to: 'b' }], beats: [{ go: 'hero', to: 'b', at: [6.2, 7.6] }, { keyword: 'kw', text: 'NOW HERE', on: 'b', at: [9 + d, 9.4 + d] }, { close: 'b', at: [10.45 + d, 10.75 + d], until: [13.45 + d, 13.75 + d], why: 'the stop' }], ends: 17.45 + d });
  const p0 = planChoreography(film(0), kit);
  assert.deepEqual(p0.plannedRests.map((r) => [r.why, r.reads]), [['reading "NOW HERE" (1.06 s)', 'NOW HERE']]);
  for (let k = -32; k <= 32; k += 1) { const d = k / 100, p = planChoreography(film(d), kit); assert.deepEqual(loose(p, kit, 17.45 + d), [], `shifted ${d} s`); }
});

test('S3 plates keep the critic\'s 6 frame px from a landing hero: five stops, hero 146 × 98, labels on all, home near 0.86', () => {
  fc.assert(fc.property(fc.integer({ min: 380, max: 420 }), fc.array(fc.integer({ min: -60, max: 60 }), { minLength: 5, maxLength: 5 }), (gap, jit) => {
    const things = {}, ids = [], measured = {};
    for (let i = 0; i < 5; i += 1) { const x = 120 + i * gap, y = 340 + jit[i]; things[`s${i}`] = { role: 'stop', box: [x, y, x + 110, y + 110], ports: { in: [x, y + 55], out: [x + 110, y + 55] } }; ids.push(`s${i}`); measured[`n${i}`] = [70, 28]; }
    const beats = [{ show: ids.map((_, i) => `n${i}`), at: 0 }];
    for (let i = 1; i < 5; i += 1) beats.push({ go: 'hero', to: ids[i], at: [0.5 + (i - 1) * 2.2, 1.4 + (i - 1) * 2.2] });
    const kit = { things, pieces: { hero: { role: 'hero', size: [146, 98] } }, measured };
    const plan = planChoreography({ pieces: [{ id: 'hero', starts: 's0' }], routes: ids.slice(1).map((id, i) => ({ from: ids[i], to: id })), labels: ids.map((id, i) => ({ id: `n${i}`, of: id, text: id })), beats, ends: 10.3 }, kit);
    assert.ok(plan.framings.home.z < 0.95);
    assert.deepEqual(loose(plan, kit, 10.3).filter((s) => s.includes('labels-clear')), []);
  }), { numRuns: 20, seed: 3 });
});

test('S4 home holds every stop half a pixel inside the safe area, so a close\'s round trip never tips one over', () => {
  // two stops whose fit is exact on the safe edge at zoom 1
  const kit = { things: { a: { role: 'stop', box: [40, 300, 160, 420], ports: { out: [160, 360] } }, b: { role: 'stop', box: [1440, 300, 1560, 420], ports: { in: [1440, 360] } } }, pieces: { hero: { role: 'hero', size: [150, 90] } } };
  const plan = planChoreography({ pieces: [{ id: 'hero', starts: 'a' }], routes: [{ from: 'a', to: 'b' }], beats: [{ close: 'b', at: 6.5, until: 9, why: 'the far stop' }], ends: 12 }, kit);
  const h = plan.framings.home, safe = CHOREOGRAPHY.safe.value;
  for (const t of Object.values(kit.things)) { const x0 = t.box[0] * h.z + h.tx, x1 = t.box[2] * h.z + h.tx; assert.ok(x0 >= safe[0] + CHOREOGRAPHY.homeInset.value - 1e-9 && x1 <= safe[2] - CHOREOGRAPHY.homeInset.value + 1e-9); }
  assert.deepEqual(loose(plan, kit, 12).filter((s) => s.includes('home-frame')), []);
});

test('S5 a spot\'s veil: the sampler gives the alpha drawn (w × (1 − share)), and the still stretches read that same value', () => {
  const kit = rowKit();
  const plan = planChoreography(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [6.2, 7.2] }, { spot: 's1', at: [7.2, 7.5], until: [8.4, 8.6] }, { go: 'hero', to: 's0', at: [9, 10] }], ends: 11.2 }), kit);
  const sp = choreographyAt(plan, 7.9).spots[0];
  assert.equal(sp.alpha, sp.w * (1 - sp.share));
  assert.deepEqual(loose(plan, kit, 11.2), []);
});

test('S8 a stop at a bound and anything not placed is a warning; the decision never says clean then', () => {
  const kit = rowKit({ measured: { na: [40, 20] } });
  const beats = [];
  for (let k = 0; k < 300; k += 1) beats.push({ show: 'na', at: 6 + k * 2 }, { hide: 'na', at: 7 + k * 2 });
  const plan = planChoreography(rowIntent({ labels: [{ id: 'na', of: 's0', text: 'A' }], beats }), kit);
  const stop = plan.findings.find((f) => /resting states/.test(f.message));
  assert.equal(stop.level, 'warn');
  assert.match(stop.message, /^the plan's check judged 256 of its \d+ resting states/);
  assert.doesNotMatch(plan.decisions.label, /clean/);
});

test('S9 bounds a valid intent cannot reach later: closes and changes are counted at read time, naming the author\'s beats', () => {
  const kit = rowKit();
  assert.throws(() => planChoreography(rowIntent({ film: 'drill-down', beats: Array.from({ length: 1025 }, (_, k) => ({ close: 's0', at: k * 10, until: k * 10 + 1 })) }), kit), /intent\.beats hold at most 1024 closes — not 1025/);
});

test('S10 a film that ends before the work: the entry and the seconds missing are said', () => {
  const kit = rowKit({ measured: { na: [40, 20] } });
  const s = planSchedule(rowIntent({ labels: [{ id: 'na', of: 's1', text: 'A' }], beats: [{ go: 'hero', to: 's1', at: [6.2, 7.6] }, { show: 'na', at: 7.8 }], ends: 7.9 }), kit);
  assert.match(s.findings.find((f) => f.who === 'hero').message, /^"hero" is still travelling to "s1" when the film ends at 7\.90 s \(beats\[0\]\): it is still 0\.19 s later$/);
  assert.match(s.findings.find((f) => f.who === 'na' && /whole only/.test(f.message)).message, /^"na" is whole only at \d+\.\d\d s, \d+\.\d+ s after the film ends at 7\.90 s/);
});

test('small: a role spring that does not settle is refused; accept names a planner or critic; route failures in words', () => {
  assert.throws(() => roleSettle({ zeta: 1e-9, hz: 3 }, 'hero'), /the hero spring \{zeta: 1e-9, hz: 3\} takes 30\.00 s to settle — a role spring settles within 2 s/);
  assert.throws(() => planChoreography(rowIntent({ accept: [{ critic: 'quiet', because: 'x' }] }), rowKit()), /intent\.accept\[0\]\.critic is the planner or critic whose finding is kept as a note — one of schedule, rest, callout, route, frame, check, labels-clear/);
  const f = planFrame(rowIntent({ beats: [{ go: 'hero', to: 's1', at: [6.2, 7.2] }] }), rowKit());
  assert.ok(Array.isArray(f.plannedRests));
});
