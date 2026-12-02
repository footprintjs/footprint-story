/**
 * The bodies an intent may name, and where a body stands (docs/design/2026-11-bodies.md §6).
 *
 *   readBodies(list, call)        the `bodies` setting: at most MOST_BODIES rigs (footprint-story/body · readRig), each
 *                                 name once — frozen
 *   bodyOf(intent, bodies, who)   the rig an intent's `body` names, or null for a thing's move (no `body`)
 *   bodyFamilyOf(do, who)         the family a body's `do` means (BODY_DOS), or a refusal naming the words there are
 *   standingPose(rig, from)       the rig's rest pose standing at `from`: the floor point under its root
 *   floorOf(rig, pose)            the floor point under a pose's root, the rest pose's way (the legs never move in a limb move)
 *
 * WHY its own map of words (BODY_DOS beside HUMAN_DOS): an intent that names a body is a body's move, and its `do` means a
 * body's family (`reach` → `limb`), while a thing's `reach` stays a point's (`reach` → `reach`); one key, `body`, decides
 * which table is read, so no thing's plan changes when bodies come.
 */
import { refuse, shown, stored, isRecord } from '../read.js';
import { readRig } from '../../body/rig.js';
import { restPose, placeParts } from '../../body/pose.js';
import { fnv1a } from '../../seed/seeded.js';

/** The `do` words a body's move may say, and the family each means. Round 1C: a reach and a point; round 2: a walk (look,
 *  wave, sit, stand, jump and fall come in later rounds of docs/design/2026-11-bodies.md). */
export const BODY_DOS = Object.freeze({ reach: 'limb', point: 'limb', walk: 'walk' });
/** The model each body `do` uses when the intent names none: per word, since one family (`limb`) serves several. */
export const USUAL_BODY_MODELS = Object.freeze({ reach: 'ik-reach', point: 'ik-point', walk: 'footsteps' });
/** The most bodies one list may move (§10): bounded work and record per run. */
export const MOST_BODIES = 8;

const NONE = Object.freeze([]);
const cache = new WeakMap();

/** The `bodies` setting read: none, or a list of at most MOST_BODIES rigs, each read by footprint-story/body · readRig
 *  and named once. Read once per list (a list changed since is read again). */
export function readBodies(list, call) {
  if (list === undefined || list === null) return NONE;
  if (!Array.isArray(list) || list.length > MOST_BODIES) refuse(`${call}'s bodies are a list of at most ${MOST_BODIES} rigs ([humanRig({name: 'ana', height: 350})]) — not ${Array.isArray(list) ? `${list.length} of them` : shown(list)}`);
  const kept = cache.get(list);
  if (kept && kept.items.length === list.length && kept.items.every((x, i) => { const d = Object.getOwnPropertyDescriptor(list, i); return d && 'value' in d && d.value === x; })) return kept.out;
  const items = Array.from({ length: list.length }, (_, i) => (Object.hasOwn(list, i) ? stored(list, i, `${call}'s bodies[${i}]`) : undefined));
  const out = Object.freeze(items.map((r, i) => {
    if (!isRecord(r)) refuse(`${call}'s bodies[${i}] is a rig ({name, parts, chains, …}, or humanRig({name, height})) — not ${shown(r)}`);
    return readRig(r);
  }));
  out.forEach((r, i) => { const j = out.findIndex((x) => x.name === r.name); if (j !== i) refuse(`${call}'s bodies name "${r.name}" twice (bodies[${j}] and bodies[${i}]): give each body its own name`); });
  cache.set(list, { items, out });
  return out;
}

/** The rig an intent's `body` names (null when it names none: a thing's move), refused when no rig of that name was handed in. */
export function bodyOf(intent, bodies, who) {
  const name = stored(intent, 'body', `${who}'s body`);
  if (name === undefined) return null;
  const rig = typeof name === 'string' ? bodies.find((r) => r.name === name) : undefined;
  if (!rig) refuse(`${who}'s body is the name of a rig handed in as bodies (${bodies.length ? bodies.map((r) => `"${r.name}"`).join(', ') : 'none was'}) — not ${shown(name)}: planIntents(intents, {bodies: [humanRig({name: ${typeof name === 'string' && name.length <= 32 ? JSON.stringify(name) : "'ana'"}, height: 350})]})`);
  return rig;
}

/** The family a body's `do` means (BODY_DOS), or a refusal naming the words there are. */
export function bodyFamilyOf(doWord, who) {
  if (typeof doWord !== 'string' || !Object.hasOwn(BODY_DOS, doWord)) refuse(`${who} names a body, so its do is a body's move: ${Object.keys(BODY_DOS).map((d) => `'${d}'`).join(', ')} — not ${shown(doWord)} (look, wave, sit, stand, jump and fall come in later rounds)`);
  return BODY_DOS[doWord];
}

/** How far the floor lies below the root in the rig's rest pose: the lowest ankle plus the foot's height, or, with no
 *  feet, the lowest point of any part. */
function floorDrop(rig) {
  const placed = placeParts(rig, restPose(rig)), names = rig.parts.map((p) => p.name);
  if (rig.feet.length) return Math.max(...rig.feet.map((f) => placed[names.indexOf(f)].start[1])) + rig.footHeight;
  return Math.max(0, ...placed.map((p) => p.end[1]));
}

/** The rig's rest pose standing at `from`: the root straight above the floor point `from`, as high as the rest pose's legs hold it. */
export const standingPose = (rig, from) => restPose(rig, { root: [from[0], from[1] - floorDrop(rig)] });
/** The floor point under a pose's root. */
export const floorOf = (rig, pose) => Object.freeze([pose.root[0], pose.root[1] + floorDrop(rig)]);

// ---- a plan names its rig; it does not copy it -------------------------------------------------------------------
/** A read rig's digest: FNV-1a over its JSON, so a plan can name the rig it was solved on and refuse another of that name. */
const digests = new WeakMap();
export function rigDigest(rig) {
  let d = digests.get(rig);
  if (d === undefined) { d = fnv1a(JSON.stringify(rig)).toString(16).padStart(8, '0'); digests.set(rig, d); }
  return d;
}

const resolved = new WeakMap();
/**
 * A body's plan with its rig beside it, for sampling and critics: the plan names its body and the rig's digest (a record
 * keeps 17 parts once, in `bodies`, not in every move); the rig is found in the bodies handed in again. Refused when none
 * of that name was handed in, or one of that name that is not the rig the move was planned on. A plan that names no
 * rig digest (a thing's move, or a tool's own model that keeps its rig in its plan) comes back as it is.
 */
export function planWithRig(plan, bodies, who) {
  if (!isRecord(plan) || typeof plan.body !== 'string' || typeof plan.rigDigest !== 'string' || plan.rig !== undefined) return plan;
  const list = readBodies(bodies, 'sampleMove'), rig = list.find((r) => r.name === plan.body);
  if (!rig) refuse(`${who} moves body "${plan.body}", whose rig is not here: hand it in again ({bodies: [rig]}) — a plan names its rig, it does not copy it`);
  if (rigDigest(rig) !== plan.rigDigest) refuse(`${who} was planned on another rig named "${plan.body}" (digest ${plan.rigDigest}, this one ${rigDigest(rig)}): hand in the rig it was planned on`);
  let byRig = resolved.get(plan);
  if (!byRig) { byRig = new WeakMap(); resolved.set(plan, byRig); }
  let out = byRig.get(rig);
  if (!out) { out = Object.freeze({ ...plan, rig }); byRig.set(rig, out); }
  return out;
}
