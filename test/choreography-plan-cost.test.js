// Round 4's bounds, counted, never timed: the planners' indexes and searches do work bounded by what the planner can
// place, whatever a caller's numbers are — and past CHOREOGRAPHY.mostPairs a planner stops with a note, never in silence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planChoreography, CHOREOGRAPHY } from '../choreography.js';
import { grid } from '../src/choreography/planners/geometry.js';
import { readKit } from '../src/choreography/planners/kit.js';
import { readIntent } from '../src/choreography/planners/intent.js';
import { routesOf } from '../src/choreography/planners/routes.js';
import { calloutsOf } from '../src/choreography/planners/callouts.js';
import { scheduleOf } from '../src/choreography/planners/schedule.js';
import { standsOf } from '../src/choreography/planners/rests.js';
import { homeOf } from '../src/choreography/planners/frame.js';

const MOST = CHOREOGRAPHY.mostPairs.value;

test('the grid walks only the cells a stretch crosses inside the room: one stretch 1e9 px long, and 1,000 across the room', () => {
  const room = [0, 0, 4000, 2000];
  let ticks = 0;
  const g = grid(200, room, () => { ticks += 1; });
  g.add([-1e9, 1000], [1e9, 1000], 'long');
  assert.ok(ticks <= 4000 / 200 + 3, `${ticks} cells for a stretch of 2e9 px clipped to a room 20 cells wide`);
  assert.deepEqual(g.near([1999, 900], [2001, 1100]).map((e) => e.item), ['long']);
  ticks = 0;
  for (let i = 0; i < 1000; i += 1) g.add([0, i * 2], [4000, 2000 - i * 2], `s${i}`);
  // each crosses the room corner to corner: at most (20 + 10) cells and a corner step each, never the room's area
  assert.ok(ticks <= 1000 * (20 + 10 + 2) * 2, `${ticks} ticks for 1,000 stretches across the room`);
  ticks = 0;
  const away = grid(1e-3, room, () => { ticks += 1; });
  away.add([5e8, 5e8], [6e8, 6e8], 'outside');   // a tiny cell and a stretch outside the room: no cells at all
  assert.equal(ticks, 0);
});

/** A kit of `n` stops in rows of 40, 400 px apart, joined in a snake by n − 1 routes. */
function city(n) {
  const things = {}, routes = [];
  for (let i = 0; i < n; i += 1) { const x = (i % 40) * 400, y = Math.floor(i / 40) * 400; things[`s${i}`] = { role: 'stop', box: [x, y, x + 120, y + 120], ports: { in: [x, y + 60], out: [x + 120, y + 60] } }; if (i) routes.push({ from: `s${i - 1}`, to: `s${i}` }); }
  return { kit: { things, pieces: { hero: { role: 'hero', size: [140, 84] } } }, routes };
}

test('P29 a thousand stops and 999 routes: routed within the work bound (counted), home under the hero floor said', () => {
  const { kit, routes } = city(1000), intent = { pieces: [{ id: 'hero', starts: 's0' }], routes, beats: [{ go: 'hero', to: 's1', at: [6.5, 8] }] };
  let count = 0;
  const r = routesOf({ intent: readIntent(intent, readKit(kit)), kit: readKit(kit), count: () => { count += 1; } });
  assert.equal(r.routes.length, 999);
  assert.ok(count <= MOST + 4096, `${count} comparisons (bound ${MOST}, plus one route's work)`);
  const stopped = r.findings.find((f) => f.who === null);
  if (stopped) assert.match(stopped.message, /^route stopped after \d+ comparisons \(the most a planner makes, CHOREOGRAPHY\.mostPairs: 1000000\): \d+ of 999 routes routed; the rest drawn straight — not passed$/);
  const plan = planChoreography(intent, kit);
  assert.match(plan.findings.find((f) => f.planner === 'frame' && f.who === 'hero').message, /^every stop fits the safe area only at home zoom 0\.0\d or less; "hero" needs 1\.02 or more/);
});

test('callouts at the bound: a thousand labels shown at once over one stop stop with a note naming how far they got', () => {
  const things = { s0: { role: 'stop', box: [700, 300, 820, 420], ports: { out: [820, 360] } } }, measured = {}, labels = [];
  for (let i = 0; i < 1000; i += 1) { measured[`n${i}`] = [40, 20]; labels.push({ id: `n${i}`, of: 's0', text: `N${i}` }); }
  const kit = readKit({ things, pieces: { hero: { role: 'hero', size: [140, 84] } }, measured });
  const beats = Array.from({ length: 20 }, (_, k) => ({ show: labels.slice(k * 50, k * 50 + 50).map((l) => l.id), at: 1 }));
  const intent = readIntent({ pieces: [{ id: 'hero', starts: 's0' }], labels, beats }, kit);
  const schedule = scheduleOf(intent, kit), { room } = homeOf(intent, kit), { stands } = standsOf({ intent, kit, schedule, room });
  let count = 0;
  const c = calloutsOf({ intent, kit, schedule, stands, corridors: [], room, count: () => { count += 1; } });
  assert.ok(count <= MOST + 1000 * 21 + 1000, `${count} comparisons (bound ${MOST}, plus one label's work)`);
  const note = c.findings.find((f) => f.who === null);
  assert.match(note.message, /^callout stopped after \d+ comparisons \(the most a planner makes, CHOREOGRAPHY\.mostPairs: 1000000\): \d+ of 1000 labels placed; the labels entering from 1\.00 s on not placed — not passed$/);
});

test('the schedule is n log n in its beats: 8,192 changes (128 shows and hides of 64 names) plan without a quadratic queue', () => {
  const things = { s0: { role: 'stop', box: [700, 300, 820, 420] } }, measured = {}, labels = [];
  for (let i = 0; i < 64; i += 1) { measured[`n${i}`] = [40, 20]; labels.push({ id: `n${i}`, of: 's0', text: `N${i}` }); }
  const kit = readKit({ things, pieces: { hero: { role: 'hero', size: [140, 84] } }, measured });
  const beats = [];
  for (let k = 0; k < 64; k += 1) { beats.push({ show: labels.map((l) => l.id), at: k * 2 }, { hide: labels.map((l) => l.id), at: k * 2 + 1 }); }
  const s = scheduleOf(readIntent({ pieces: [{ id: 'hero', starts: 's0' }], labels, beats }, kit), kit);
  assert.equal(s.showings.filter((x) => x.kind === 'label').length, 64 * 64);
  // one more change than the bound is refused at read time, naming the author's own beats (S9)
  assert.throws(() => readIntent({ pieces: [{ id: 'hero', starts: 's0' }], labels, beats: [...beats, { show: 'n0', at: 999 }] }, kit), /intent\.beats make at most 8192 changes on screen .* — not 8193/);
});
