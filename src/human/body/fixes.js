/**
 * The fixes a body's critics offer, each one TRIED before it is offered (docs/design/2026-11-bodies.md §6: "every finding
 * names the entry and the fix"). A fix that would not clear the finding is worse than none, so each candidate is planned
 * as the entry would be with the fix applied, sampled, and kept only when the hand stays on its path, no joint is held
 * past what shows and the centre of mass stays over the feet — the numbers the critics read (measures.js), with half
 * their limit to spare. When nothing works, the fix says so, and why.
 *
 *   fixesFor(plan)   (a limb plan, its rig resolved) → {hand, unwrap, from, aim, why}: each a fix that works, or null
 *   fixText(plan, lead)   the words: the fixes that work, "; or " between them, or "no reach from here works: why"
 *
 * Tried, in this order, and each kept when it works: the other hand (same place); the same move without its wrappers;
 * on a body's FIRST move, another place to stand (`from`: walking comes in round 2, and `from` places only a first
 * move); a nearer or more forward place (`to`), or a more forward way to point (`toward`), the nearest that works.
 */
import { standingPose } from './bodies.js';
import { buildLimb, hasArm, wrapsOf } from './limb.js';
import { sampleLimb } from './solve.js';
import { supportOf, overSupport } from './measures.js';

/** The rate a candidate is sampled at (ours: twice a track's base rate), and the share of each limit it must keep under. */
const RATE = 240;
const SPARE = 0.5;
const cache = new WeakMap();

/** Whether a candidate plan keeps every number under half its limit: the hand's miss and clamp under 0.5 px, the centre 0.5 px inside the feet. */
function works(rig, plan) {
  const r = { ...plan, rig }, span = supportOf(rig, plan.start), n = Math.max(2, Math.ceil(plan.seconds * RATE) + 1);
  for (let i = 0; i < n; i += 1) {
    const s = sampleLimb(r, i === n - 1 ? plan.seconds : i / RATE);
    if (s.miss > SPARE || s.clamp > SPARE || (span && overSupport(s.x, span) > -SPARE)) return false;
  }
  return true;
}

/** The entry's own spec again, as buildLimb took it, with a change. */
function specOf(plan, change) {
  const b = plan.driver && plan.basis ? plan.basis : {}, given = {};
  if (b.targetDefaulted === false) given.target = b.target;
  if (b.secondsGiven === true) given.seconds = b.seconds;
  const options = Object.fromEntries(['bend', 'a', 'b'].filter((k) => typeof b[k] === 'number').map((k) => [k, b[k]]));
  return { who: 'a fix', options, hand: plan.hand, do: plan.aim === 'toward' ? 'point' : 'reach', given, first: plan.first, wraps: wrapsOf(plan.driver),
    ...(plan.aim === 'toward' ? { toward: plan.toward } : { to: plan.target }), ...change };
}

/** A candidate planned and tried: true when it works, false when it does not (or cannot be planned). */
function tried(rig, start, spec) {
  try { return works(rig, buildLimb(rig, start, spec)); } catch { return false; }
}

const at = (p) => [Math.round(p[0]), Math.round(p[1])];

export function fixesFor(plan) {
  const kept = cache.get(plan);
  if (kept) return kept;
  const rig = plan.rig, start = plan.start, R = plan.armReach, [sx, sy] = plan.shoulder, f = rig.facing;
  const out = { hand: null, unwrap: null, from: null, aim: null, why: null };
  const other = plan.hand === 'near' ? 'far' : 'near';
  if (hasArm(rig, other) && tried(rig, start, specOf(plan, { hand: other }))) out.hand = other;
  const wraps = wrapsOf(plan.driver);
  // the fewest wrappers left out: each alone first, then all
  if (wraps.length) {
    const one = wraps.findIndex((_, k) => tried(rig, start, specOf(plan, { wraps: wraps.filter((__, j) => j !== k) })));
    if (one >= 0) out.unwrap = [wraps[one].wrapper];
    else if (wraps.length > 1 && tried(rig, start, specOf(plan, { wraps: [] }))) out.unwrap = wraps.map((w) => w.wrapper);
  }
  const goal = plan.aim === 'toward' ? plan.toward : plan.target;
  if (plan.first) {
    // stand so the place is in front, within POINT_REACH of the arm's reach of the shoulder (the shoulder above the root)
    const dy = goal[1] - sy, k = 0.9 * R;
    if (Math.abs(dy) < k) {
      const x0 = goal[0] - f * Math.sqrt(k * k - dy * dy);
      for (const off of [0, -0.1, 0.1, -0.2, 0.2, -0.35, 0.35]) {
        const from = at([plan.stand[0] + (x0 + off * R - sx), plan.stand[1]]);
        if (Math.abs(from[0] - plan.stand[0]) >= 1 && tried(rig, standingPose(rig, from), specOf(plan, { first: true }))) { out.from = from; break; }
      }
    }
  }
  // a nearer or more forward place: shares of the arm's reach from the shoulder, the way blended toward straight ahead
  const ahead = Math.atan2(0, f), way = Math.atan2(goal[1] - sy, goal[0] - sx), turn = Math.atan2(Math.sin(ahead - way), Math.cos(ahead - way));
  const candidates = [];
  if (plan.aim === 'toward') {
    const d = Math.max(Math.hypot(goal[0] - sx, goal[1] - sy), R);
    for (const b of [0.25, 0.5, 0.75, 1]) candidates.push(at([sx + d * Math.cos(way + b * turn), sy + d * Math.sin(way + b * turn)]));
  } else {
    for (const share of [0.9, 0.8, 0.7, 0.6, 0.5]) for (const b of [0, 1 / 3, 2 / 3, 1]) candidates.push(at([sx + share * R * Math.cos(way + b * turn), sy + share * R * Math.sin(way + b * turn)]));
  }
  candidates.sort((p, q) => Math.hypot(p[0] - goal[0], p[1] - goal[1]) - Math.hypot(q[0] - goal[0], q[1] - goal[1]));
  for (const c of candidates) {
    if (c[0] === Math.round(goal[0]) && c[1] === Math.round(goal[1])) continue;
    if (tried(rig, start, specOf(plan, plan.aim === 'toward' ? { toward: c } : { to: c }))) { out.aim = c; break; }
  }
  if (!out.hand && !out.unwrap && !out.from && !out.aim) {
    const s = sampleLimb({ ...plan, rig }, plan.seconds), span = supportOf(rig, start);
    out.why = s.miss > 1 ? `the place is past the arm's reach and the spine's lean from where "${plan.body}" stands`
      : s.clamp > 1 ? 'every way there holds a joint past its limit' : span && overSupport(s.x, span) > 0 ? `every reach there tips "${plan.body}" past its feet` : 'no nearer place, other hand or place to stand kept the hand on its path';
  }
  const frozen = Object.freeze(out);
  cache.set(plan, frozen);
  return frozen;
}

/** The fixes that work, in words, after a lead for moving the feet ("walk closer first"); or why none does. */
export function fixText(plan, lead) {
  const fx = fixesFor(plan), said = [], body = plan.body;
  if (fx.from) said.push(`${lead ?? 'stand elsewhere'} — walking comes in round 2; until then stand there on "${body}"'s first move: from: [${fx.from[0]}, ${fx.from[1]}]`);
  if (fx.aim) said.push(plan.aim === 'toward' ? `point more ahead: toward: [${fx.aim[0]}, ${fx.aim[1]}]` : `reach nearer: to: [${fx.aim[0]}, ${fx.aim[1]}]`);
  if (fx.hand) said.push(`hand: '${fx.hand}'`);
  if (fx.unwrap) said.push(`leave out the ${fx.unwrap.join(' and the ')}`);
  if (said.length) return said.join('; or ');
  return `no reach from here works: ${fx.why} — ${lead ? `${lead.replace(/ first$/, '')}: ` : ''}walking comes in round 2${plan.first ? '' : `, and from places only "${body}"'s first move`}`;
}

