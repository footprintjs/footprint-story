/**
 * The plan's own check (design §2 `check`, §9): the plan drawn as plain boxes at each of its resting states and judged by
 * round 1's five spatial critics, beside the planners' own laws.
 *
 *   restingTimes(activity, ends)     a moment inside each still stretch the schedule leaves (its middle), in order
 *   stillFrame(plan, kit, t)         the drawn record's frame of the plan at t (sampler.js · choreographyAt), every mark a box
 *   checkPlan(plan, kit, activity, sizes, ends) → findings: [{planner: 'check', critic, who, level, message, fix, at, fixable}]
 *
 * What never moves is judged once (home-frame over the stops, route-shape over the routes in batches a frame holds); each
 * resting state as a record of its own (one frame: everything rests) holding what it shows and the things beside it, so
 * rest-beside sees every piece at rest, no motion is read between two states, and a state costs what it shows. The critics are round 1's own objects (labels-clear, rest-beside,
 * route-shape, home-frame, hero-size), over the plan's checkInput — so the planners and the critics cannot drift apart.
 * The planners' own laws: a plate or a stand over a piece's way while that piece rides (`way`), and a ride drawn faster
 * than travelTop (`speed`). At most CHOREOGRAPHY.mostStates states are judged; past them, or past a frame's mark bound, a
 * warning says what was not judged (0.44.0 review: a stop is never a note while the plan says it is clean).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { readDrawn } from '../drawn.js';
import { readPlan, readFramings } from '../plan.js';
import { asRead } from '../input.js';
import { judgeCritic } from '../judge.js';
import { labelsClear } from '../critics/labelsClear.js';
import { restBeside } from '../critics/restBeside.js';
import { routeShape } from '../critics/routeShape.js';
import { homeFrame } from '../critics/homeFrame.js';
import { heroSize } from '../critics/heroSize.js';
import { toFrame, pointToFrame } from '../boxes.js';
import { fnv1a } from '../../seed/seeded.js';
import { choreographyAt } from './sampler.js';
import { corridorsOf } from './ways.js';
import { meets, grid } from './geometry.js';
import { quoted } from '../words.js';
import { workBound } from '../work.js';
import { boxIndex } from '../index.js';

export const STILL_CRITICS = Object.freeze([labelsClear, restBeside, routeShape, homeFrame, heroSize]);
const sig = (...parts) => `fnv1a32:${fnv1a(JSON.stringify(parts)).toString(16).padStart(8, '0')}`;
const t2 = (t) => t.toFixed(2);

export function restingTimes(activity, ends) {
  const spans = [...activity].sort((a, b) => a.from - b.from), out = [];
  let at = 0;
  for (const s of spans) { if (s.from > at + 1e-6) out.push((at + s.from) / 2); at = Math.max(at, s.to); }
  out.push(ends !== null && ends > at + 1e-6 ? (at + ends) / 2 : at + 0.5);
  return out.map((t) => Number(t.toFixed(4)));
}

const routeMarks = (r, v) => {
  const pts = r.points.map((p) => pointToFrame(p, v)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [{ id: r.id, owner: null, role: 'route', box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], alpha: 1, kind: 'path', sig: sig('route', r.id) },
    ...[r.points[0], r.points.at(-1)].map((p, k) => ({ id: `${r.id}#plug${k}`, owner: r.id, role: 'part', box: toFrame([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], v), alpha: 1, kind: 'path', sig: sig('plug') }))];
};
const thingMark = (th, v) => ({ id: th.id, owner: th.owner, role: th.role, box: toFrame(th.box, v), alpha: 1, kind: 'path', sig: sig(th.id) });
const worldBox = (b) => [Math.min(...b.map((p) => p[0])), Math.min(...b.map((p) => p[1])), Math.max(...b.map((p) => p[0])), Math.max(...b.map((p) => p[1]))];

/**
 * The resting state at t as one frame, holding only what the state's critics read (labels-clear, rest-beside,
 * hero-size): the pieces and labels on screen and the things near them (an index built once, `near`) — so a kit of
 * thousands of things costs each state the things beside what it shows, never all of them. An owner a near thing names
 * comes with it (a badge with its stop), so the record reads.
 */
export function stillFrame(plan, kit, t, near = null) {
  const s = choreographyAt(plan, t), v = s.view, marks = [], ids = new Set();
  const reach = 64 + CHOREOGRAPHY.plateMargin.value / v.z;
  const wanted = near ? [...s.pieces.map((p) => p.box), ...s.labels.map((l) => l.plate)].flatMap((b) => near.meeting([b[0] - reach, b[1] - reach, b[2] + reach, b[3] + reach])) : kit.things;
  const byId = new Map(kit.things.map((th) => [th.id, th]));
  const add = (th) => { if (ids.has(th.id)) return; ids.add(th.id); if (th.owner && byId.has(th.owner)) add(byId.get(th.owner)); marks.push(thingMark(th, v)); };
  for (const th of wanted) add(th);
  for (const p of s.pieces) marks.push({ id: p.id, owner: null, role: p.role, box: toFrame(p.box, v), alpha: p.alpha, kind: 'path', sig: sig(p.id) });
  for (const l of s.labels) marks.push({ id: l.id, owner: l.owner, role: l.role, box: toFrame(l.box, v), alpha: l.alpha, kind: 'text', sig: sig(l.id, l.text, Math.round(l.struck * 100)) });
  return { t, view: { z: v.z, tx: v.tx, ty: v.ty }, marks };
}

/** Batches of routes whose frame (each route, its plugs and the devices its box meets) holds at most mostMarks marks. */
function routeBatches(routes, devices, home, out = []) {
  if (!routes.length) return out;
  const near = new Set(routes.flatMap((r) => devices.meeting(worldBox(r.points).map((x, k) => x + (k < 2 ? -1 : 1)))));
  if (routes.length * 3 + near.size <= CHOREOGRAPHY.mostMarks.value) { out.push({ routes, devices: [...near] }); return out; }
  if (routes.length === 1) { out.push({ routes, devices: null }); return out; }
  const half = Math.ceil(routes.length / 2);
  routeBatches(routes.slice(0, half), devices, home, out);
  return routeBatches(routes.slice(half), devices, home, out);
}

export function checkPlan(plan, kit, activity, sizes, ends, count = undefined, countMarks = undefined) {
  const findings = [], times = restingTimes(activity, ends), most = CHOREOGRAPHY.mostStates.value, seen = new Set();
  const planRead = readPlan(plan.checkInput.plan), framings = readFramings(plan.checkInput.framings), home = plan.framings.home;
  const judge = (frame, critics, t) => {
    if (countMarks) for (let k = 0; k < frame.marks.length; k += 1) countMarks();
    const input = asRead({ drawn: readDrawn([frame]), plan: planRead, framings, glossary: null, lines: null });
    for (const critic of critics) for (const f of judgeCritic(critic, input).findings) {
      if (f.level !== 'warn' || f.who === null) continue;
      const key = `${critic.name}|${f.who}|${f.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({ planner: 'check', critic: critic.name, who: f.who, level: 'warn', message: f.message, fix: f.fix, at: t, fixable: critic.name === 'labels-clear' || critic.name === 'rest-beside' });
    }
  };
  const notJudged = (message) => findings.push({ planner: 'check', critic: null, who: null, level: 'warn', message, fix: 'check the drawn record of the film', at: null, fixable: false });
  // what never moves is judged once, under home: every stop inside the safe area (home-frame), and each route's shape,
  // stroke, devices and plugs (route-shape) in batches a frame can hold — crossings between batches are the route
  // planner's own, stricter test (it lays no route across one laid before it)
  const t0 = times[0] ?? 0, stops = kit.things.filter((th) => th.role === 'stop');
  judge({ t: t0, view: { ...home }, marks: stops.map((th) => thingMark(th, home)) }, [homeFrame], t0);
  const devices = boxIndex(kit.things.filter((th) => th.role === 'device'), (th) => th.box);
  for (const batch of routeBatches(plan.routes, devices, home)) {
    if (!batch.devices) { notJudged(`route ${quoted(batch.routes[0].id)} was not judged by route-shape: the devices its box meets are more than one frame holds (${CHOREOGRAPHY.mostMarks.value} marks) — not passed`); continue; }
    judge({ t: t0, view: { ...home }, marks: [...batch.routes.flatMap((r) => routeMarks(r, home)), ...batch.devices.map((th) => thingMark(th, home))] }, [routeShape], t0);
  }
  // each resting state, as one frame of what is on screen and the things beside it
  const near = boxIndex(kit.things, (th) => th.box);
  for (const t of times.slice(0, most)) {
    const frame = stillFrame(plan, kit, t, near);
    if (frame.marks.length > CHOREOGRAPHY.mostMarks.value) { notJudged(`the resting state at ${t2(t)} s was not judged: it shows ${frame.marks.length} marks, more than one frame holds (${CHOREOGRAPHY.mostMarks.value}) — not passed`); continue; }
    judge(frame, [labelsClear, restBeside, heroSize], t);
  }
  if (times.length > most) notJudged(`the plan's check judged ${most} of its ${times.length} resting states (to ${t2(times[most - 1])} s); the states from ${t2(times[most])} s on not judged — not passed`);
  // the planners' own laws: nothing placed over a way while its piece rides on it; no ride faster than travelTop
  const corridors = corridorsOf(plan.movers.flatMap((m) => m.ways.map((w) => ({ ...w, from: m.leaves, to: m.still }))), sizes);
  const during = (a0, a1, b0, b1) => a0 < (b1 ?? Infinity) - 1e-9 && b0 < (a1 ?? Infinity) - 1e-9;
  // each plate and stand against each way's stretch is counted (work.js): past the bound the rest are not judged — said
  // the ways' stretches in a grid (geometry.js, walked cell by cell): a plate or a stand asks the cells its box covers, never
  // every way (0.44.0 review: every stand against every way grew as stops × goes), each one looked at counted (work.js)
  const work = workBound(count), all = [...plan.stands.map((x) => x.box), ...plan.callouts.filter((c) => c.placed !== false).map((c) => c.plate), ...corridors.map((k) => k.box)];
  const room = all.length ? [Math.min(...all.map((b) => b[0])), Math.min(...all.map((b) => b[1])), Math.max(...all.map((b) => b[2])), Math.max(...all.map((b) => b[3]))] : [0, 0, 1, 1];
  const ways = grid(200, room, () => work.tick()), reach = Math.max(0, ...corridors.map((k) => Math.max(...k.half)));
  for (const k of corridors) ways.add(k.a, k.b, k);
  const hitOf = (box, from, to, piece) => ways.nearBox([box[0] - reach, box[1] - reach, box[2] + reach, box[3] + reach]).map((e) => e.item).find((k) => k.piece !== piece && during(from, to, k.from, k.to) && meets(k.box, box));
  let halted = null;
  for (const [n, c] of plan.callouts.entries()) {
    if (work.spent()) { halted = `${n} of ${plan.callouts.length} plates`; break; }
    if (c.placed === false) continue;
    const hit = hitOf(c.plate, c.enters, c.gone, c.owner);
    if (hit) findings.push({ planner: 'check', critic: 'way', who: c.id, level: 'warn', message: `${c.role === 'keyword' ? 'key word' : 'label'} ${quoted(c.id)} lies on ${hit.what} (${t2(hit.from)}–${t2(hit.to)} s)`, fix: 'its next place', at: hit.from, fixable: true });
  }
  for (const [n, s] of plan.stands.entries()) {
    if (halted || work.spent()) { halted ??= `every plate, ${n} of ${plan.stands.length} stands`; break; }
    const hit = hitOf(s.box, s.from, s.until, s.piece);
    if (hit) findings.push({ planner: 'check', critic: 'way', who: s.piece, level: 'warn', message: `${quoted(s.piece)} stands at ${quoted(s.stop)} on ${hit.what} (${t2(hit.from)}–${t2(hit.to)} s)`, fix: 'its next side', at: s.from, fixable: true, stand: { piece: s.piece, stop: s.stop, boxes: corridors.filter((k) => k.piece === hit.piece && during(s.from, s.until, k.from, k.to)).map((k) => k.box), what: hit.what } });
  }
  if (halted) findings.push({ planner: 'check', critic: 'way', who: null, level: 'warn', message: `the way check stopped after ${work.used} comparisons (CHOREOGRAPHY.mostPairs: ${CHOREOGRAPHY.mostPairs.value}): ${halted} judged; the rest not judged — not passed`, fix: 'plan fewer labels and pieces at once', at: null, fixable: false });
  for (const m of plan.movers) {
    const speed = Math.max(...m.ways.map((w) => w.length)) / (m.arrives - m.leaves);
    if (speed > CHOREOGRAPHY.travelTop.value + 1e-9) findings.push({ planner: 'check', critic: 'speed', who: m.id, level: 'warn', message: `${quoted(m.id)} rides ${Math.round(speed)} px a second on average to ${quoted(m.to)} (at most ${CHOREOGRAPHY.travelTop.value})`, fix: 'name a longer phrase, or a nearer stop', at: m.leaves, fixable: false });
  }
  return findings;
}
