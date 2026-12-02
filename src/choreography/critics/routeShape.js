/**
 * R4 · `route-shape`: each route of the plan runs port to port in one stroke — at most one bend, no fold, at most 1.25
 * times the straight way, a stroke at least 3 px at 1080p, never under a device, crossing no other route, a plug drawn at
 * both ends.
 *
 *   measure → entries {who: the route, value, basis: {check, …}}, one per route and check:
 *     drawn    0 when the route's mark (id = the route's id) is drawn in no frame — the checks below on the drawing skip it
 *     bends    how many bends it has, counted by turning, not by corner points (ways.js · bendsOf)  limit 1
 *     detour   its length ÷ the straight line between its ends                                   limit 1.25
 *     fold     how far it runs back on itself along x or y, world px (ways.js · backtrack)       limit 0
 *     stroke   its width at 1080p at the least zoom it is drawn at (width × z × 1.2)             limit 3
 *     under    how far it runs inside a device drawn over it, frame px, at the frame it runs most (one per device)
 *     crosses  how many times it crosses another route (one per pair)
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
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, seen } from './critic.js';
import { pointToFrame, grow } from '../boxes.js';
import { wayLength, bendsOf, backtrack, timesCrossed, lengthInside } from '../ways.js';
import { indexOf } from '../marks.js';
import { moment, up, quoted } from '../words.js';

const EPS = 1e-9;
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const inside = ([x, y], [x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

/** The checks on the drawing of one route: its stroke, what it runs under, its plugs. */
function drawnChecks(frames, route) {
  const drawnAt = frames.map((f, k) => [f, k]).filter(([f]) => { const m = indexOf(f).byId.get(route.id); return m && seen(m); });
  const out = [];
  if (!drawnAt.length) return [{ who: route.id, value: 0, basis: { check: 'drawn' } }];
  // stroke: at the least zoom it is drawn at
  const [[low]] = [...drawnAt].sort(([a], [b]) => a.view.z - b.view.z || a.t - b.t);
  out.push({ who: route.id, value: route.width * low.view.z * CHOREOGRAPHY.at1080.value, basis: { check: 'stroke', width: route.width, zoom: low.view.z, at: low.t } });
  // under: a device drawn after it, the frame where it runs inside most
  const under = new Map();
  for (const [f] of drawnAt) {
    const way = route.points.map((p) => pointToFrame(p, f.view)), mine = f.marks.indexOf(indexOf(f).byId.get(route.id));
    for (const [i, d] of f.marks.entries()) {
      if (d.role !== 'device' || !seen(d) || i < mine) continue;
      const length = lengthInside(way, d.box);
      if (length > EPS && length > (under.get(d.id)?.value ?? 0)) under.set(d.id, { who: route.id, value: length, basis: { check: 'under', device: d.id, at: f.t } });
    }
  }
  out.push(...under.values());
  // plugs: a part it owns reaching each end, at every frame it is drawn
  for (const [end, port, point] of [['start', route.from, route.points[0]], ['end', route.to, route.points.at(-1)]]) {
    let missing = 0, first = null;
    for (const [f] of drawnAt) {
      const at = pointToFrame(point, f.view);
      if (!f.marks.some((m) => m.role === 'part' && m.owner === route.id && seen(m) && inside(at, grow(m.box, CHOREOGRAPHY.plugReach.value)))) { missing += 1; first ??= f.t; }
    }
    out.push({ who: route.id, value: missing, basis: { check: 'plug', end, port, at: first, frames: drawnAt.length } });
  }
  return out;
}

export const routeShape = defineCritic({
  name: 'route-shape',
  limit: CHOREOGRAPHY.bends.value,
  idle: 'the plan has no routes (plan.routes)',
  measure({ drawn: frames, plan }) {
    const routes = plan.routes ?? [];
    if (!routes.length) return null;
    const out = [];
    for (const route of routes) {
      const p = route.points, straight = Math.hypot(p.at(-1)[0] - p[0][0], p.at(-1)[1] - p[0][1]);
      out.push({ who: route.id, value: bendsOf(p), basis: { check: 'bends', from: route.from, to: route.to } });
      out.push({ who: route.id, value: wayLength(p) / straight, basis: { check: 'detour', length: wayLength(p), straight } });
      out.push({ who: route.id, value: backtrack(p), basis: { check: 'fold', from: route.from, to: route.to } });
      out.push(...drawnChecks(frames, route));
    }
    for (const [i, a] of routes.entries()) for (const b of routes.slice(i + 1)) out.push({ who: a.id, value: timesCrossed(a.points, b.points), basis: { check: 'crosses', other: b.id } });
    return out;
  },
  finding(value, who, basis) {
    const route = `route ${quoted(who)}`, planner = 'or let the planner route it';
    switch (basis.check) {
      case 'drawn': return warn(`${route} is in the plan but drawn in no frame (no mark ${quoted(who)}), so its stroke, plugs and the devices over it go unchecked`, `draw it inside owned(…, {id: ${quoted(who)}, role: "route"})`);
      case 'bends': return value > CHOREOGRAPHY.bends.value ? warn(`${route} bends ${times(value)} (at most ${times(CHOREOGRAPHY.bends.value)})`, `move port ${quoted(basis.to)} level with ${quoted(basis.from)}, ${planner}`) : null;
      case 'detour': return value > CHOREOGRAPHY.detour.value + EPS ? warn(`${route}: detour ${value.toFixed(2)} (at most ${CHOREOGRAPHY.detour.value})`, `shorten its way to at most ${Math.floor(basis.straight * CHOREOGRAPHY.detour.value)} px (now ${Math.round(basis.length)} px), ${planner}`) : null;
      case 'fold': return value > EPS ? warn(`${route} runs back on itself for ${Math.round(value)} px on its way from ${quoted(basis.from)} to ${quoted(basis.to)}`, `move port ${quoted(basis.to)} so the way only goes forward, ${planner}`) : null;
      case 'stroke': return value < CHOREOGRAPHY.stroke.value - EPS ? warn(`${route}: stroke ${value.toFixed(1)} px at 1080p (needs ${CHOREOGRAPHY.stroke.value})`, `width ${up(CHOREOGRAPHY.stroke.value / CHOREOGRAPHY.at1080.value / basis.zoom, 1)} at this zoom`) : null;
      case 'under': return warn(`${route} passes under device ${quoted(basis.device)} for ${Math.round(value)} px`, `route it round ${quoted(basis.device)}, ${planner}`);
      case 'crosses': return value > 0 ? warn(`${route} crosses route ${quoted(basis.other)}${value > 1 ? ` ${times(value)}` : ''}`, 'move a port so the two need not cross, or let the planner route them') : null;
      case 'plug': return value > 0 ? warn(`${route} has no plug at ${quoted(basis.port)} (from ${moment(basis.at)} s, ${value} of ${basis.frames} frames)`, `draw a plug at each end as a part of the route (owned(…, {owner: ${quoted(who)}, role: "part"}))`) : null;
      default: return null;
    }
  },
});
