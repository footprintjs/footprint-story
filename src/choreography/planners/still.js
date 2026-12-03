/**
 * The plan's own check (design §2 `check`, §9): the plan drawn as plain boxes at each of its resting states and judged by
 * round 1's five spatial critics, beside the planners' own laws.
 *
 *   restingTimes(activity, ends)     a moment inside each still stretch the schedule leaves (its middle), in order
 *   stillFrame(plan, kit, t)         the drawn record's frame of the plan at t (sampler.js · choreographyAt), every mark a box
 *   checkPlan(plan, kit, activity, sizes, ends) → findings: [{planner: 'check', critic, who, level, message, fix, at, fixable}]
 *
 * Each resting state is judged as a record of its own (one frame: everything rests), so rest-beside sees every piece at
 * rest and no motion is read between two states. The critics are round 1's own objects (labels-clear, rest-beside,
 * route-shape, home-frame, hero-size), over the plan's checkInput — so the planners and the critics cannot drift apart.
 * The planners' own laws: a plate or a stand over a piece's way while that piece rides (`way`), and a ride drawn faster
 * than travelTop (`speed`). At most CHOREOGRAPHY.mostStates states are judged; past them a note says how far it got.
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
import { meets } from './geometry.js';
import { quoted } from '../words.js';
import { workBound } from '../work.js';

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

export function stillFrame(plan, kit, t) {
  const s = choreographyAt(plan, t), v = s.view, marks = [];
  for (const r of plan.routes) {
    const pts = r.points.map((p) => pointToFrame(p, v)), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    marks.push({ id: r.id, owner: null, role: 'route', box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], alpha: 1, kind: 'path', sig: sig('route', r.id) });
    for (const [k, p] of [r.points[0], r.points.at(-1)].entries()) marks.push({ id: `${r.id}#plug${k}`, owner: r.id, role: 'part', box: toFrame([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], v), alpha: 1, kind: 'path', sig: sig('plug') });
  }
  for (const th of kit.things) marks.push({ id: th.id, owner: th.owner, role: th.role, box: toFrame(th.box, v), alpha: 1, kind: 'path', sig: sig(th.id) });
  for (const p of s.pieces) marks.push({ id: p.id, owner: null, role: p.role, box: toFrame(p.box, v), alpha: p.alpha, kind: 'path', sig: sig(p.id) });
  for (const l of s.labels) marks.push({ id: l.id, owner: l.owner, role: l.role, box: toFrame(l.box, v), alpha: l.alpha, kind: 'text', sig: sig(l.id, l.text, Math.round(l.struck * 100)) });
  return { t, view: { z: v.z, tx: v.tx, ty: v.ty }, marks };
}

export function checkPlan(plan, kit, activity, sizes, ends, count = undefined) {
  const findings = [], times = restingTimes(activity, ends), most = CHOREOGRAPHY.mostStates.value, seen = new Set();
  const planRead = readPlan(plan.checkInput.plan), framings = readFramings(plan.checkInput.framings);
  for (const t of times.slice(0, most)) {
    const drawn = readDrawn([stillFrame(plan, kit, t)]), input = asRead({ drawn, plan: planRead, framings, glossary: null, lines: null });
    for (const critic of STILL_CRITICS) for (const f of judgeCritic(critic, input).findings) {
      if (f.level !== 'warn' || f.who === null) continue;
      const key = `${critic.name}|${f.who}|${f.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({ planner: 'check', critic: critic.name, who: f.who, level: 'warn', message: f.message, fix: f.fix, at: t, fixable: critic.name === 'labels-clear' || critic.name === 'rest-beside' });
    }
  }
  if (times.length > most) findings.push({ planner: 'check', critic: null, who: null, level: 'note', message: `the plan's check judged ${most} of its ${times.length} resting states (to ${t2(times[most - 1])} s); the states from ${t2(times[most])} s on not judged — not passed`, fix: 'check the drawn record of the film', at: null, fixable: false });
  // the planners' own laws: nothing placed over a way while its piece rides on it; no ride faster than travelTop
  const corridors = corridorsOf(plan.movers.flatMap((m) => m.ways.map((w) => ({ ...w, from: m.leaves, to: m.still }))), sizes);
  const during = (a0, a1, b0, b1) => a0 < (b1 ?? Infinity) - 1e-9 && b0 < (a1 ?? Infinity) - 1e-9;
  // each plate and stand against each way's stretch is counted (work.js): past the bound the rest are not judged — said
  const work = workBound(count);
  const meetsWay = (k, box, from, to, piece) => { work.tick(); return k.piece !== piece && during(from, to, k.from, k.to) && meets(k.box, box); };
  let halted = null;
  for (const [n, c] of plan.callouts.entries()) {
    if (work.spent()) { halted = `${n} of ${plan.callouts.length} plates`; break; }
    const hit = corridors.find((k) => meetsWay(k, c.plate, c.enters, c.gone, c.owner));
    if (hit) findings.push({ planner: 'check', critic: 'way', who: c.id, level: 'warn', message: `${c.role === 'keyword' ? 'key word' : 'label'} ${quoted(c.id)} lies on ${hit.what} (${t2(hit.from)}–${t2(hit.to)} s)`, fix: 'its next place', at: hit.from, fixable: true });
  }
  for (const [n, s] of plan.stands.entries()) {
    if (halted || work.spent()) { halted ??= `every plate, ${n} of ${plan.stands.length} stands`; break; }
    const hit = corridors.find((k) => meetsWay(k, s.box, s.from, s.until, s.piece));
    if (hit) findings.push({ planner: 'check', critic: 'way', who: s.piece, level: 'warn', message: `${quoted(s.piece)} stands at ${quoted(s.stop)} on ${hit.what} (${t2(hit.from)}–${t2(hit.to)} s)`, fix: 'its next side', at: s.from, fixable: true, stand: { piece: s.piece, stop: s.stop, boxes: corridors.filter((k) => k.piece === hit.piece && during(s.from, s.until, k.from, k.to)).map((k) => k.box), what: hit.what } });
  }
  if (halted) findings.push({ planner: 'check', critic: 'way', who: null, level: 'note', message: `the way check stopped after ${work.used} comparisons (CHOREOGRAPHY.mostPairs: ${CHOREOGRAPHY.mostPairs.value}): ${halted} judged; the rest not judged — not passed`, fix: 'plan fewer labels and pieces at once', at: null, fixable: false });
  for (const m of plan.movers) {
    const speed = Math.max(...m.ways.map((w) => w.length)) / (m.arrives - m.leaves);
    if (speed > CHOREOGRAPHY.travelTop.value + 1e-9) findings.push({ planner: 'check', critic: 'speed', who: m.id, level: 'warn', message: `${quoted(m.id)} rides ${Math.round(speed)} px a second on average to ${quoted(m.to)} (at most ${CHOREOGRAPHY.travelTop.value})`, fix: 'name a longer phrase, or a nearer stop', at: m.leaves, fixable: false });
  }
  return findings;
}
