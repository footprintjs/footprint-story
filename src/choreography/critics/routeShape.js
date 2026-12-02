/**
 * R4 · `route-shape`: each route of the plan runs port to port in one stroke — at most one bend, no fold, at most 1.25
 * times the straight way, a stroke at least 3 px at 1080p, never under a device, crossing no other route, a plug drawn at
 * both ends.
 *
 *   measure → entries {who: the route, value, basis: {check, …}}, one per route and check:
 *     drawn    0 when the route's mark (id = the route's id) is drawn in no frame — the checks below on the drawing skip it
 *     bends    how many bends it has, counted by turning, not by corner points (ways.js · turningOf) limit 1
 *     weave    its turning that cancels out, in curves too small to be bends, degrees             limit 8.1
 *     detour   its length ÷ the straight line between its ends                                   limit 1.25
 *     fold     how far it runs back against its heading from start to end, world px (backtrack)  limit 2
 *     stroke   its width at 1080p at the least zoom it is drawn at (width × z × 1.2)             limit 3
 *     under    how far it runs inside a device drawn over it, frame px, at the frame it runs most (one per device)
 *     crosses  how many times it crosses another route (one per pair that crosses)
 *     plug     at how many frames it is drawn with no plug at an end (one per end): a `part` mark it owns whose box
 *              reaches its end, give or take CHOREOGRAPHY.plugReach
 *   finding → "route \"a→b\" bends twice (at most once)" · fix "move port \"b.in\" level with \"a.out\", or let the planner
 *             route it"; "route \"a→b\": detour 1.41 (at most 1.25)"; "route \"a→b\": stroke 2.1 px at 1080p (needs 3)" · fix
 *             "width 3.6 at this zoom"; "route \"a→b\" passes under device \"D\" for 40 px"; "route \"a→b\" crosses route
 *             \"c→d\""; "route \"a→b\" has no plug at \"b.in\""
 *
 * The plan holds each way in world px (`routes: [{id, from, to, points, width}]`): the drawn record holds boxes, not ways.
 * A frame's view puts the way on the frame (frame = world × z + [tx, ty]). "Under" means a device drawn after the route
 * in that frame. A route whose own mark is drawn in no frame is a finding of its own (`drawn`), and its stroke, what runs
 * over it and its plugs are not checked — the finding says so.
 *
 * Pairs are looked up, never tried all: a device through a frame's device index and the route's segment index; a
 * crossing only between routes whose boxes meet, stretch by stretch through the other's segment index (index.js). All of
 * it counts against the critic's work bound (work.js): past CHOREOGRAPHY.mostPairs it stops and a note says how far.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, keeper, warn, seen, PAIR } from './critic.js';
import { pointToFrame, grow, toWorld, toFrame } from '../boxes.js';
import { wayLength, turningOf, backtrack, segmentIndex, timesCrossed, lengthInside } from '../ways.js';
import { boxIndex } from '../index.js';
import { workBound } from '../work.js';
import { indexOf } from '../marks.js';
import { moment, up, quoted } from '../words.js';

const EPS = 1e-9;
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const inside = ([x, y], [x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

/** A frame's devices (each with its place in the drawing order) and parts by owner, laid out once and shared by every route. */
function frameScene(f, scenes) {
  if (!scenes.has(f)) {
    const order = new Map(f.marks.map((m, i) => [m, i])), parts = new Map();
    for (const m of f.marks) if (m.role === 'part' && m.owner !== null && seen(m)) (parts.get(m.owner) ?? parts.set(m.owner, []).get(m.owner)).push(m);
    const devices = f.marks.filter((m) => m.role === 'device' && seen(m));
    scenes.set(f, { order, parts, devices: boxIndex(devices, (m) => m.box, scenes.tick) });
  }
  return scenes.get(f);
}

/**
 * The checks on the drawing of one route: its stroke, what it runs under, its plugs. A device is looked up from the
 * route's own stretches (its box put back into the world through the frame's view, then the route's segment index), so
 * a frame costs the stretches near each device, not every device by every stretch. Stops when the work bound is spent.
 */
function drawnChecks(frames, route, ways, scenes, work) {
  const drawnAt = frames.filter((f) => { const m = indexOf(f).byId.get(route.id); return m && seen(m); });
  if (!drawnAt.length) return { out: [{ who: route.id, value: 0, basis: { check: 'drawn' } }], done: true };
  const out = [];
  // stroke: at the least zoom it is drawn at
  const [low] = [...drawnAt].sort((a, b) => a.view.z - b.view.z || a.t - b.t);
  out.push({ who: route.id, value: route.width * low.view.z * CHOREOGRAPHY.at1080.value, basis: { check: 'stroke', width: route.width, zoom: low.view.z, at: low.t } });
  const under = new Map(), missing = { start: { n: 0, first: null }, end: { n: 0, first: null } };
  let seenFrames = 0;
  for (const f of drawnAt) {
    if (work.spent()) return { out: [...out, ...under.values()], done: false };
    seenFrames += 1;
    const { order, parts, devices } = frameScene(f, scenes), mine = order.get(indexOf(f).byId.get(route.id));
    // under: a device drawn after it, the frame where it runs inside most (frame px = world px × the frame's zoom)
    for (const d of devices.meeting(toFrame(ways.box, f.view).map((v, k) => v + (k < 2 ? -1 : 1)))) {
      if (order.get(d) < mine) continue;
      const length = lengthInside(route.points, toWorld(d.box, f.view), ways.index, work.tick) * f.view.z;
      if (length > EPS && length > (under.get(d.id)?.value ?? 0)) under.set(d.id, { who: route.id, value: length, basis: { check: 'under', device: d.id, at: f.t } });
    }
    // plugs: a part it owns reaching each end
    for (const [end, point] of [['start', route.points[0]], ['end', route.points.at(-1)]]) {
      const at = pointToFrame(point, f.view);
      if (!(parts.get(route.id) ?? []).some((m) => inside(at, grow(m.box, CHOREOGRAPHY.plugReach.value)))) { missing[end].n += 1; missing[end].first ??= f.t; }
    }
  }
  out.push(...under.values());
  for (const [end, port] of [['start', route.from], ['end', route.to]]) out.push({ who: route.id, value: missing[end].n, basis: { check: 'plug', end, port, at: missing[end].first, frames: seenFrames } });
  return { out, done: true };
}

export const routeShape = defineCritic({
  name: 'route-shape',
  limit: CHOREOGRAPHY.bends.value,
  idle: 'the plan has no routes (plan.routes)',
  measure({ drawn: frames, plan }, { count }) {
    const routes = plan.routes ?? [];
    if (!routes.length) return null;
    const work = workBound(count), out = [], scenes = Object.assign(new WeakMap(), { tick: work.tick });
    // each route's stretches in an index (index.js), built once and shared by the device and crossing look-ups
    const ways = routes.map((r) => ({ index: segmentIndex(r.points, work.tick), box: [Math.min(...r.points.map((p) => p[0])), Math.min(...r.points.map((p) => p[1])), Math.max(...r.points.map((p) => p[0])), Math.max(...r.points.map((p) => p[1]))] }));
    let halted = null;
    for (const [n, route] of routes.entries()) {
      const p = route.points, straight = Math.hypot(p.at(-1)[0] - p[0][0], p.at(-1)[1] - p[0][1]), { bends, weave } = turningOf(p);
      out.push({ who: route.id, value: bends, basis: { check: 'bends', from: route.from, to: route.to } });
      out.push({ who: route.id, value: weave, basis: { check: 'weave', from: route.from, to: route.to } });
      out.push({ who: route.id, value: wayLength(p) / straight, basis: { check: 'detour', length: wayLength(p), straight } });
      out.push({ who: route.id, value: backtrack(p), basis: { check: 'fold', from: route.from, to: route.to } });
      if (halted) continue;   // the shape of each route is its own (linear): only the pairs below are bounded
      const drawn = drawnChecks(frames, route, ways[n], scenes, work);
      out.push(...drawn.out);
      if (!drawn.done) halted = work.stopped({ judged: `the drawing of routes 0 to ${n - 1} of ${routes.length} judged, and of "${route.id}" partly`, unjudged: `what runs over the rest, their plugs, and every crossing`, fix: 'check fewer routes or fewer frames at once' });
    }
    // crossings: only routes whose boxes meet, and only their stretches that meet (index.js); kept up to mostFindings
    const crossing = keeper(() => false), routeIndex = boxIndex(routes.map((_, i) => i), (i) => { const b = ways[i].box; return [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1]; }, work.tick);
    let pairs = 0;
    for (let i = 0; i < routes.length && !halted; i += 1) {
      const partners = routeIndex.meeting(ways[i].box.map((v, k) => v + (k < 2 ? -1 : 1))).filter((j) => j > i).sort((a, b) => a - b);
      for (const [done, j] of partners.entries()) {
        // a pair at a time: past the work bound, stop between two pairs and say how far it got
        if (work.spent()) { halted = work.stopped({ judged: `the crossings of ${pairs} pairs of routes judged (${i ? `every pair that includes one of routes 0 to ${i - 1} of ${routes.length}, and ` : ''}"${routes[i].id}" with ${done} of the ${partners.length} later routes its box meets)`, unjudged: 'the crossings of the pairs after them', fix: 'check fewer routes at once' }); break; }
        const times = timesCrossed(routes[i].points, routes[j].points, ways[j].index, work.tick);
        pairs += 1;
        if (times > 0) crossing.offer(i * PAIR + j, () => ({ who: routes[i].id, value: times, basis: { check: 'crosses', other: routes[j].id } }));
      }
    }
    return [...out, ...crossing.entries(), ...crossing.closing(), ...(halted ? [halted] : [])];
  },
  finding(value, who, basis) {
    const route = `route ${quoted(who)}`, planner = 'or let the planner route it';
    switch (basis.check) {
      case 'drawn': return warn(`${route} is in the plan but drawn in no frame (no mark ${quoted(who)}), so its stroke, plugs and the devices over it go unchecked`, `draw it inside owned(…, {id: ${quoted(who)}, role: "route"})`);
      case 'bends': return value > CHOREOGRAPHY.bends.value ? warn(`${route} bends ${times(value)} (at most ${times(CHOREOGRAPHY.bends.value)})`, `move port ${quoted(basis.to)} level with ${quoted(basis.from)}, ${planner}`) : null;
      case 'detour': return value > CHOREOGRAPHY.detour.value + EPS ? warn(`${route}: detour ${value.toFixed(2)} (at most ${CHOREOGRAPHY.detour.value})`, `shorten its way to at most ${Math.floor(basis.straight * CHOREOGRAPHY.detour.value)} px (now ${Math.round(basis.length)} px), ${planner}`) : null;
      case 'weave': return value >= CHOREOGRAPHY.weaveMost.value - EPS ? warn(`${route} weaves: ${Math.round(value)}° of turning that cancels out, in turns too small to be bends`, `straighten it between its ports (a way that zig-zags reads as unsteady), ${planner}`) : null;
      case 'fold': return value > CHOREOGRAPHY.foldMost.value + EPS ? warn(`${route} runs back on itself for ${Math.round(value)} px on its way from ${quoted(basis.from)} to ${quoted(basis.to)}`, `move port ${quoted(basis.to)} so the way only goes forward, ${planner}`) : null;
      case 'stroke': return value < CHOREOGRAPHY.stroke.value - EPS ? warn(`${route}: stroke ${value.toFixed(1)} px at 1080p (needs ${CHOREOGRAPHY.stroke.value})`, `width ${up(CHOREOGRAPHY.stroke.value / CHOREOGRAPHY.at1080.value / basis.zoom, 1)} at this zoom`) : null;
      case 'under': return warn(`${route} passes under device ${quoted(basis.device)} for ${Math.round(value)} px`, `route it round ${quoted(basis.device)}, ${planner}`);
      case 'crosses': return value > 0 ? warn(`${route} crosses route ${quoted(basis.other)}${value > 1 ? ` ${times(value)}` : ''}`, 'move a port so the two need not cross, or let the planner route them') : null;
      case 'plug': return value > 0 ? warn(`${route} has no plug at ${quoted(basis.port)} (from ${moment(basis.at)} s, ${value} of ${basis.frames} frames)`, `draw a plug at each end as a part of the route (owned(…, {owner: ${quoted(who)}, role: "part"}))`) : null;
      default: return null;
    }
  },
});
