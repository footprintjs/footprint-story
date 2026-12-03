/**
 * `route: 'one-bend'` (design §4 R4, §9): each route's way, port to port, with at most one rounded bend.
 *
 *   routesOf({intent, kit, count?}) → {routes: [{id, from, to, points, width, bends, detour, clear, family, why}], findings}
 *
 * Candidates, in this order: the straight way; an elbow `portStub + k·bendStep` out of the from-port along its facing
 * (k 0 to bendSteps), then straight in; the same in front of the to-port; the two square corners. A bend is rounded on
 * `bendRadius` (cut to 45 % of its shorter leg) and drawn as max(4, ⌈turn ÷ bendArc⌉) stretches, so round 1's bend counter
 * reads it as one bend (a rounded corner of 4 to 64 stretches is one). A candidate passes when each end stretch lies within
 * `portAngle` of its port's facing (out of the from-port, into the to-port), its detour (length ÷ port to port) is at
 * most CHOREOGRAPHY.detour, its stroke keeps `routeClear` from every device and every stop but its own two, and it crosses
 * no route routed before it (intent order). The least detour wins; ties in the order above. None passes: the candidate
 * that fails fewest rules is kept (`clear: false`), and a warning says what each family failed. Work is counted against
 * CHOREOGRAPHY.mostPairs: past it the rest are drawn straight, `clear: false`, and a note says so.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { boxIndex } from '../index.js';
import { workBound } from '../work.js';
import { finding } from './findings.js';
import { rounded, segmentBox, segmentsCross, dist, angleBetween, grid } from './geometry.js';
import { shapeOf, SHAPE_FAULTS, lengthInside, timesCrossed, segmentIndex } from '../ways.js';
import { quoted, span } from '../words.js';

const FACE = Object.freeze({ up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] });
const r4 = (p) => [Number(p[0].toFixed(4)), Number(p[1].toFixed(4))];

export function routesOf({ intent, kit, count = undefined }) {
  const things = new Map(kit.things.map((t) => [t.id, t])), width = kit.routeWidth, findings = [], routes = [], work = workBound(count);
  const C = CHOREOGRAPHY, clearance = C.routeClear.value + width / 2;
  // indexed by their boxes; a stretch asks for what meets its own box grown by the clearance (a level stretch's box has no
  // height, and the index finds only boxes that share some area with the query)
  const obstacles = boxIndex(kit.things.filter((t) => t.role === 'device' || t.role === 'stop'), (t) => t.box, count);
  // the room routes are laid in: the kit's things, grown by the furthest an elbow and its bend reach from a port
  const reach = C.portStub.value + C.bendSteps.value * C.bendStep.value + C.bendRadius.value + CHOREOGRAPHY.portReach.value;
  const all = kit.things.map((t) => t.box), room = [Math.min(...all.map((b) => b[0])) - reach, Math.min(...all.map((b) => b[1])) - reach, Math.max(...all.map((b) => b[2])) + reach, Math.max(...all.map((b) => b[3])) + reach];
  const laid = grid(200, room, () => work.tick()), laidRoutes = new Map();
  let halted = null;
  for (const [n, r] of intent.routes.entries()) {
    const fromPort = things.get(r.from.stop).ports.find((p) => p.name === r.from.port), toPort = things.get(r.to.stop).ports.find((p) => p.name === r.to.port);
    const P = fromPort.at, Q = toPort.at, f = FACE[fromPort.faces], g = FACE[toPort.faces], straight = dist(P, Q);
    if (halted || work.spent()) {
      halted ??= { n };
      routes.push({ id: r.id, from: `${r.from.stop}.${r.from.port}`, to: `${r.to.stop}.${r.to.port}`, points: [r4(P), r4(Q)], width, bends: 0, detour: 1, clear: false, family: 'not routed', why: 'not routed: the planner reached its work bound first' });
      continue;
    }
    const fromName = `${r.from.stop}.${r.from.port}`, toName = `${r.to.stop}.${r.to.port}`;
    const candidates = [{ family: 'straight', kind: 'straight', points: [P, Q] }];
    for (let k = 0; k <= C.bendSteps.value; k += 1) { const d = C.portStub.value + k * C.bendStep.value; candidates.push({ family: `an elbow ${d} px out of "${fromName}"`, kind: 'from', corner: [P[0] + f[0] * d, P[1] + f[1] * d] }); }
    for (let k = 0; k <= C.bendSteps.value; k += 1) { const d = C.portStub.value + k * C.bendStep.value; candidates.push({ family: `an elbow ${d} px before "${toName}"`, kind: 'to', corner: [Q[0] + g[0] * d, Q[1] + g[1] * d] }); }
    candidates.push({ family: 'a square corner', kind: 'square', corner: [Q[0], P[1]] }, { family: 'a square corner', kind: 'square', corner: [P[0], Q[1]] });
    const judged = [], flat = { from: 0, to: 0, square: 0 };
    for (const c of candidates) {
      if (work.spent()) break;   // past the bound mid-route: what was judged is all it has (the warning says so)
      let points = c.points, radius = null, stretches = 0;
      if (c.corner) {
        const round = rounded(P, c.corner, Q, C.bendRadius.value, C.bendArc.value);
        if (!round) { flat[c.kind] += 1; continue; }   // it does not turn: it is the straight way
        ({ points, radius, stretches } = round);
      }
      points = points.map(r4);   // judged as it will be stored and drawn
      // its shape by route-shape's own measures and rules (ways.js · shapeOf, SHAPE_FAULTS): one law for planner and critic
      const shape = shapeOf(points), fails = [];
      if (SHAPE_FAULTS.bends(shape.bends)) fails.push(`bends ${shape.bends} times`);
      if (SHAPE_FAULTS.weave(shape.weave)) fails.push(`weaves ${Math.round(shape.weave)}°`);
      if (SHAPE_FAULTS.fold(shape.fold)) fails.push(`runs back on itself for ${Math.round(shape.fold)} px`);
      if (SHAPE_FAULTS.detour(shape.detour)) fails.push(`detours ${span(shape.detour)}`);
      // the planner's own, stricter: each end leaves or meets its port along its facing; clear of a device by routeClear
      const out = [points[1][0] - P[0], points[1][1] - P[1]], into = [Q[0] - points.at(-2)[0], Q[1] - points.at(-2)[1]];
      if (angleBetween(out, f) > C.portAngle.value + 1e-9 || angleBetween(into, [-g[0], -g[1]]) > C.portAngle.value + 1e-9) fails.push('meets a port at a slant');
      let near = null, crossed = [];
      for (let i = 1; i < points.length && !near; i += 1) {
        const a = points[i - 1], b = points[i];
        for (const t of obstacles.meeting([Math.min(a[0], b[0]) - clearance, Math.min(a[1], b[1]) - clearance, Math.max(a[0], b[0]) + clearance, Math.max(a[1], b[1]) + clearance])) {
          work.tick();
          if (t.id === r.from.stop || t.id === r.to.stop) continue;
          if (segmentBox(a, b, t.box) < clearance - 1e-9) { near = t; break; }
        }
      }
      if (near) fails.push(lengthInside(points, near.box) > 1e-9 ? `passes under ${near.role} ${quoted(near.id)}` : `comes within ${C.routeClear.value} px of ${near.role} ${quoted(near.id)}`);
      // crossings: route-shape's own count (ways.js · timesCrossed, strictly through each other) against every earlier route
      // the grid finds near, and the planner's stricter touch test beside it
      const nearIds = new Set(), crossing = new Set();
      for (let i = 1; i < points.length; i += 1) for (const e of laid.near(points[i - 1], points[i])) { work.tick(); nearIds.add(e.item); if (segmentsCross(points[i - 1], points[i], e.a, e.b)) crossing.add(e.item); }
      for (const id of nearIds) { if (crossing.has(id)) continue; const other = laidRoutes.get(id); if (timesCrossed(points, other.points, other.index, () => work.tick()) > 0) crossing.add(id); }
      crossed = [...crossing];
      if (crossed.length) fails.push(`crosses route ${quoted(crossed[0])}${crossed.length > 1 ? ` and ${crossed.length - 1} more` : ''}`);
      judged.push({ ...c, points, radius, stretches, detour: shape.detour, fails, crossed });
    }
    if (!judged.length) judged.push({ family: 'straight', kind: 'straight', points: [P, Q].map(r4), radius: null, stretches: 0, detour: 1, fails: ['not judged: the work bound was reached'], crossed: [] });
    if (work.spent()) halted ??= { n: n + 1 };
    const passing = judged.filter((c) => !c.fails.length);
    const pick = passing.length ? passing.reduce((a, b) => (b.detour < a.detour - 1e-9 ? b : a)) : judged.reduce((a, b) => (b.fails.length < a.fails.length || (b.fails.length === a.fails.length && b.detour < a.detour - 1e-9) ? b : a));
    const before = judged.filter((c) => c !== pick && c.fails.length && judged.indexOf(c) < judged.indexOf(pick));
    const said = [...new Set(before.flatMap((c) => c.fails))].slice(0, 3).join('; ');
    const shape = pick.corner ? `one bend, ${pick.family}, rounded (radius ${Math.round(pick.radius)}, ${pick.stretches} stretches)` : 'straight';
    const why = passing.length ? `${shape}: detour ${span(pick.detour)} (at most ${C.detour.value})${said ? `; nearer ways fail: ${said}` : ''}` : `no way with one bend passes: kept ${shape}, which ${pick.fails.join(' and ')}`;
    if (!passing.length) findings.push(finding('route', r.id, 'warn', `route ${quoted(r.id)}: no way with one bend passes — ${triedInWords(judged, flat, fromName, toName)}`, `move a port of ${quoted(r.from.stop)} or ${quoted(r.to.stop)}, or what is in the way`));
    for (let i = 1; i < pick.points.length; i += 1) laid.add(pick.points[i - 1], pick.points[i], r.id);
    laidRoutes.set(r.id, { points: pick.points, index: segmentIndex(pick.points) });
    routes.push({ id: r.id, from: fromName, to: toName, points: pick.points, width, bends: pick.corner ? 1 : 0, detour: Number(pick.detour.toFixed(4)), clear: passing.length > 0, family: pick.corner ? pick.family : 'straight', why, crosses: pick.crossed });
  }
  // a crossing makes both routes of the pair unclear, the earlier one too (its flag was set before the later was laid)
  for (const r of routes) for (const id of r.crosses) { const other = routes.find((x) => x.id === id); if (other?.clear) { other.clear = false; other.why += `; crossed by route ${quoted(r.id)}, laid after it`; } }
  for (const r of routes) delete r.crosses;
  if (halted) findings.push(finding('route', null, 'warn', `route stopped after ${work.used} comparisons (the most a planner makes, CHOREOGRAPHY.mostPairs: ${CHOREOGRAPHY.mostPairs.value}): ${halted.n} of ${intent.routes.length} routes routed; the rest drawn straight — not passed`, 'route fewer routes at once'));
  return { routes, findings };
}

/** What each kind of way tried was, and why it failed, in words (one clause a kind). */
function triedInWords(judged, flat, fromName, toName) {
  const reasons = (kind) => [...new Set(judged.filter((c) => c.kind === kind).flatMap((c) => c.fails))];
  const clause = (kind, label) => {
    const tried = judged.filter((c) => c.kind === kind).length, onLine = flat[kind] ?? 0;
    if (!tried && !onLine) return null;
    const parts = [];
    if (tried) parts.push(`${tried === 1 ? '' : `${tried} of them `}${reasons(kind).slice(0, 3).join(', ')}`);
    if (onLine) parts.push(`${onLine === tried + onLine && onLine > 1 ? 'all' : onLine} lie on the straight line, so they bend nowhere`);
    return `${label}: ${parts.join('; ')}`;
  };
  return [clause('straight', 'the straight way'), clause('from', `the ${judged.filter((c) => c.kind === 'from').length + flat.from} elbows out of "${fromName}"`), clause('to', `the ${judged.filter((c) => c.kind === 'to').length + flat.to} elbows before "${toName}"`), clause('square', 'the two square corners')].filter(Boolean).join('; ');
}
