/**
 * The planners as named, pure steps in one list (design §2), run in order — the shape of the check's steps (../steps.js):
 *
 *   read → schedule → place → route → frame → emphasise → check → decide ⟲ place (once) → collect
 *
 *   planChoreography(intent, kit) → the plan (see the README): frozen plain data
 *   PLAN_STEPS → [{name, about, reads, writes, run(state)}]   footprint-story/choreographyflow runs the same list as a chart
 *
 * Each step reads the keys it names from the state and writes the keys it names. `decide` takes a mechanical fix once and
 * asks for a second pass (`decision: 'fix'`), or ends (`'done'`); the second pass's decide always ends. WHY a loop at all:
 * `place` runs before any route is drawn (pass 1 keeps plates off the straight port-to-port lines), so a plate can lie on
 * a drawn way; pass 2 places again with the drawn ways known. WHY at most twice: a planner that can move things forever
 * hides the fault it cannot solve — what pass 2 does not clear is reported with both tries.
 */
import { SPRING_ROLES } from '../numbers.js';
import { deepFreeze } from '../read.js';
import { readKit } from './kit.js';
import { readIntent } from './intent.js';
import { scheduleOf } from './schedule.js';
import { standsOf } from './rests.js';
import { calloutsOf } from './callouts.js';
import { routesOf } from './routes.js';
import { waysOf, corridorsOf, straightRoutes } from './ways.js';
import { homeOf, frameOf } from './frame.js';
import { emphasisOf } from './emphasis.js';
import { checkPlan } from './still.js';
import { stillsOf } from './stills.js';
import { decideFixes } from './decide.js';
import { listFindings } from './findings.js';
import { CHOREOGRAPHY } from '../numbers.js';

const step = (name, about, reads, writes, run) => Object.freeze({ name, about, reads: Object.freeze(reads), writes: Object.freeze(writes), run });
const sizesOf = (intent) => new Map(intent.pieces.map((p) => [p.id, p.size]));

/** The plan's parts so far, as the sampler and the check read them. */
function planOf(s) {
  const pieces = s.intent.pieces.map((p) => ({ id: p.id, role: p.role, size: p.size, spring: SPRING_ROLES[p.role],
    shown: s.schedule.showings.filter((x) => x.kind === 'piece' && x.id === p.id).map((x) => ({ enters: x.enters, whole: x.whole, leaves: x.leaves, gone: x.gone })) }));
  const movers = s.schedule.movers.map((m) => {
    const ways = s.ways.filter((w) => w.mover === m.beat).map((w) => ({ piece: w.piece, points: w.points, length: w.length, runPast: w.runPast }));
    const length = Math.max(...ways.map((w) => w.length)), speed = length / (m.arrives - m.leaves);
    return { ...m, ways, length, speed: Number(speed.toFixed(2)), why: `${m.why}; rides ${Math.round(length)} px, ${Math.round(speed)} px a second (drawn)` };
  });
  const keywords = s.intent.keywords.map((k) => ({ id: k.id, text: k.text, ...(s.intent.pieces.some((p) => p.id === k.on) ? { rides: k.on } : {}) }));
  const movingPieces = [...new Set(s.schedule.movers.flatMap((m) => m.pieces))];
  const safeGiven = s.kit.safe.some((v, i) => v !== CHOREOGRAPHY.safe.value[i]);
  const checkInput = { plan: { movers: movingPieces.map((id) => ({ id })), reactions: s.intent.reactions, ...(s.intent.groups !== null ? { groups: s.intent.groups } : {}), plannedRests: s.plannedRests,
    routes: s.routes.map((r) => ({ id: r.id, from: r.from, to: r.to, points: r.points, width: r.width })), keywords, moments: s.moments, film: s.intent.film, ...(safeGiven ? { safe: s.kit.safe } : {}) }, framings: s.framings };
  return { pieces, movers, stands: s.stands, callouts: s.callouts, routes: s.routes, framings: s.framings, pushes: s.pushes, emphasis: s.emphasis, plannedRests: s.plannedRests, safe: s.kit.safe, checkInput };
}

export const PLAN_STEPS = Object.freeze([
  step('read', 'the intent and the kit, read: what was asked, and what the kit draws still, in world px — refused in words, naming the entry and the field', ['args'], ['intent', 'kit', 'pass', 'fixes'],
    ({ args }) => { const kit = readKit(args.kit); return { kit, intent: readIntent(args.intent, kit), pass: 1, fixes: { after: [], avoid: [] } }; }),
  step('schedule', 'when each mover leaves, lands and settles; when every other change happens; the still stretches it leaves', ['intent', 'kit'], ['schedule'],
    ({ intent, kit }) => ({ schedule: scheduleOf(intent, kit) })),
  step('place', 'where each resting piece stands, and where each label\'s plate and pointer and each key word go — inside the room home gives the stops', ['intent', 'kit', 'schedule', 'routes', 'fixes'], ['stands', 'callouts', 'placeFindings'],
    ({ intent, kit, schedule, routes, fixes }) => {
      const { room, home } = homeOf(intent, kit), rest = standsOf({ intent, kit, schedule, room, avoid: fixes.avoid });
      const ways = waysOf({ intent, kit, schedule, stands: rest.stands, routes: routes ?? straightRoutes(intent, kit) });
      const call = calloutsOf({ intent, kit, schedule, stands: rest.stands, corridors: corridorsOf(ways, sizesOf(intent)), room, after: new Map(fixes.after), zoom: home.z });
      return { stands: rest.stands, callouts: call.callouts, placeFindings: [...rest.findings, ...call.findings] };
    }),
  step('route', 'each route\'s way, port to port, at most one rounded bend; each piece\'s way along them', ['intent', 'kit', 'schedule', 'stands'], ['routes', 'ways', 'routeFindings'],
    ({ intent, kit, schedule, stands }) => { const r = routesOf({ intent, kit }); return { routes: r.routes, ways: waysOf({ intent, kit, schedule, stands, routes: r.routes }), routeFindings: r.findings }; }),
  step('frame', 'the home view, each close\'s view, the pushes in and back, what the views do to the labels — and the still stretches the plan leaves, the camera\'s moves counted', ['intent', 'kit', 'schedule', 'stands', 'callouts', 'routes'], ['framings', 'pushes', 'moments', 'frameFindings', 'plannedRests', 'stillFindings', 'activity'],
    ({ intent, kit, schedule, stands, callouts, routes }) => {
      const f = frameOf({ intent, kit, schedule, stands, callouts }), still = stillsOf({ schedule, pushes: f.pushes, framings: f.framings, safe: kit.safe, ends: intent.ends, kit, routes });
      return { framings: f.framings, pushes: f.pushes, moments: f.moments, frameFindings: f.findings, plannedRests: still.plannedRests, stillFindings: still.findings, activity: still.activity };
    }),
  step('emphasise', 'springs by role, hero size, key word holds, the change beat, spots, each route\'s stroke', ['intent', 'kit', 'schedule', 'routes', 'framings'], ['emphasis', 'routes'],
    ({ intent, kit, schedule, routes, framings }) => { const e = emphasisOf({ intent, kit, schedule, routes, framings }); return { emphasis: e.emphasis, routes: e.routes }; }),
  step('check', 'round 1\'s five spatial critics over the plan at each resting state, and the planners\' own laws', ['intent', 'kit', 'schedule', 'stands', 'callouts', 'routes', 'ways', 'framings', 'pushes', 'moments', 'emphasis', 'plannedRests', 'activity'], ['checkFindings'],
    (s) => ({ checkFindings: checkPlan(planOf(s), s.kit, s.activity, sizesOf(s.intent), s.intent.ends) })),
  step('decide', 'a finding with a mechanical fix is taken once and the plan placed again; the rest is reported', ['pass', 'callouts', 'stands', 'checkFindings', 'placeFindings', 'routeFindings', 'frameFindings', 'stillFindings', 'schedule', 'decisions', 'fixes'], ['pass', 'fixes', 'decisions', 'decision'],
    (s) => decideFixes(s)),
  step('collect', 'the plan: every part, its findings listed, the decisions, and the check\'s own input', ['intent', 'kit', 'schedule', 'stands', 'callouts', 'routes', 'ways', 'framings', 'pushes', 'moments', 'emphasis', 'plannedRests', 'checkFindings', 'placeFindings', 'routeFindings', 'frameFindings', 'stillFindings', 'decisions'], ['plan'],
    (s) => {
      const findings = listFindings([...s.schedule.findings, ...s.stillFindings, ...s.placeFindings, ...s.routeFindings, ...s.frameFindings, ...s.checkFindings.map(({ at, fixable, stand, ...f }) => f)], s.intent.accept);
      const { safe, ...plan } = planOf(s);
      // `clear` is set from the final check: a plate or a route the check (or a crossing laid later) found at fault is not
      // clear, whatever its planner thought when it placed it (0.44.0 review: the flags went stale)
      const faulted = new Set(s.checkFindings.filter((f) => f.level === 'warn' && f.who !== null).map((f) => `${f.critic}|${f.who}`));
      plan.callouts = plan.callouts.map((c) => (c.clear && (faulted.has(`labels-clear|${c.id}`) || faulted.has(`way|${c.id}`)) ? { ...c, clear: false, why: `${c.why}; the plan's check found it at fault` } : c));
      plan.routes = plan.routes.map((r) => (r.clear && faulted.has(`route-shape|${r.id}`) ? { ...r, clear: false, why: `${r.why}; the plan's check found it at fault` } : r));
      plan.stands = plan.stands.map((st) => (st.clear && (faulted.has(`rest-beside|${st.piece}`) || faulted.has(`way|${st.piece}`)) ? { ...st, clear: false } : st));
      return { plan: { ...plan, safe, findings, decisions: s.decisions } };
    }),
]);

export const pick = (state, keys) => Object.fromEntries(keys.map((k) => [k, state[k]]));
const named = (name) => PLAN_STEPS.find((x) => x.name === name);

/** The steps run in order, with the decide loop (place … decide once more when it asks): the plan, frozen. */
export function planChoreography(intent, kit) {
  const state = { args: { intent, kit } };
  const run = (name) => Object.assign(state, named(name).run(pick(state, named(name).reads)));
  for (const name of ['read', 'schedule']) run(name);
  for (;;) {
    for (const name of ['place', 'route', 'frame', 'emphasise', 'check', 'decide']) run(name);
    if (state.decision !== 'fix') break;
  }
  run('collect');
  return deepFreeze(structuredClone(state.plan));
}

/** One strategy on its own: the steps up to it run, and its own keys given back (PLANNERS, the README). */
export function runUpTo(name, intent, kit) {
  const state = { args: { intent, kit } }, order = ['read', 'schedule', 'place', 'route', 'frame', 'emphasise'];
  for (const n of order.slice(0, order.indexOf(name) + 1)) Object.assign(state, named(n).run(pick(state, named(n).reads)));
  return deepFreeze(structuredClone(pick(state, named(name).writes)));
}
