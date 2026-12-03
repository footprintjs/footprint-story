/**
 * Each planner on its own, by name (design §9): the steps up to it run once (pass 1 — no decide loop), and its own part
 * given back, frozen. `PLANNERS` is the table: {schedule, rest, callout, route: {'one-bend'}, frame: {home}}, the names
 * an intent's `strategies` chooses among (one of each this round).
 *
 *   planSchedule(intent, kit) → {movers, showings, changes, closes, activity, findings}
 *   planRests(intent, kit)    → {stands, findings}
 *   planCallouts(intent, kit) → {callouts, findings}
 *   planRoutes(intent, kit)   → {routes, findings}          (route: 'one-bend')
 *   planFrame(intent, kit)    → {framings, pushes, moments, plannedRests, findings}   (frame: 'home'; the still stretches
 *                               are read here, once the camera's moves are known)
 */
import { runUpTo } from './steps.js';

const only = (findings, planner) => findings.filter((f) => f.planner === planner);
export const planSchedule = (intent, kit) => runUpTo('schedule', intent, kit).schedule;
export function planRests(intent, kit) { const p = runUpTo('place', intent, kit); return Object.freeze({ stands: p.stands, findings: Object.freeze(only(p.placeFindings, 'rest')) }); }
export function planCallouts(intent, kit) { const p = runUpTo('place', intent, kit); return Object.freeze({ callouts: p.callouts, findings: Object.freeze(only(p.placeFindings, 'callout')) }); }
export function planRoutes(intent, kit) { const p = runUpTo('route', intent, kit); return Object.freeze({ routes: p.routes, findings: p.routeFindings }); }
export function planFrame(intent, kit) { const p = runUpTo('frame', intent, kit); return Object.freeze({ framings: p.framings, pushes: p.pushes, moments: p.moments, plannedRests: p.plannedRests, findings: Object.freeze([...p.frameFindings, ...p.stillFindings]) }); }

export const PLANNERS = Object.freeze({ schedule: planSchedule, rest: planRests, callout: planCallouts, route: Object.freeze({ 'one-bend': planRoutes }), frame: Object.freeze({ home: planFrame }) });
