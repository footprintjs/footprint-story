/**
 * R5 · `stray-after-hide`: when an owner hides (its alpha falls under one 8-bit level, or it is no longer drawn), its
 * marks go with it. While it stays hidden none of its marks remains seen and nothing unowned remains in its last box;
 * and no other mark in that box changes (box, alpha or sig) as it fades.
 *
 *   measure → one entry per hide: {who: the owner, value: how many things stay or change, basis: {at, remain: [ids],
 *             unowned, changes: [ids], box}}; one clear entry when owned marks are drawn and no owner hides
 *   finding → "after \"route-2\" hides at 95.0 s, 2 of its marks remain" · fix "fade its marks with it: draw them inside its
 *             mark, or take them away by 95.0 s"
 *
 * Its last box is where the owner was last seen, kept in the world, so a camera move does not shift it. Its fade is the
 * run of frames before the hide in which its alpha only falls. Its marks are those whose chain of owners reaches it.
 */
import { defineCritic, warn, note, seen } from './critic.js';
import { indexOf, ownsUp, changeOf } from '../marks.js';
import { toWorld, overlapDepth } from '../boxes.js';
import { moment, quoted, together } from '../words.js';

/** Every owner some drawn mark names: those drawn in some frame, and those drawn in none (with how many marks name them). */
function ownersOf(frames) {
  const named = new Map(), drawn = new Set();
  for (const f of frames) for (const m of f.marks) { if (m.owner !== null) named.set(m.owner, (named.get(m.owner) ?? new Set()).add(m.id)); if (m.id !== null) drawn.add(m.id); }
  return { owners: [...named.keys()].filter((id) => drawn.has(id)), unseen: [...named].filter(([id]) => !drawn.has(id)).map(([id, marks]) => ({ id, marks: marks.size })) };
}

/** The hides of one owner: [{k, last (frame index it was last seen), until (first frame it is seen again, or the end)}]. */
function hidesOf(frames, id) {
  const shown = frames.map((f) => { const m = indexOf(f).byId.get(id); return Boolean(m && seen(m)); }), out = [];
  for (let k = 1; k < frames.length; k += 1) {
    if (!shown[k - 1] || shown[k]) continue;
    let until = k;
    while (until < frames.length && !shown[until]) until += 1;
    out.push({ k, last: k - 1, until });
  }
  return out;
}

function judgeHide(frames, id, { k, last, until }) {
  const owner = new Set([id]), lastFrame = frames[last], box = toWorld(indexOf(lastFrame).byId.get(id).box, lastFrame.view);
  const inBox = (m, f) => overlapDepth(toWorld(m.box, f.view), box) > 0;
  const remain = new Set();
  let unowned = 0;
  for (let j = k; j < until; j += 1) {
    const f = frames[j];
    for (const m of f.marks) if (m.id !== null && m.id !== id && seen(m) && ownsUp(f, m.id, owner)) remain.add(m.id);
    unowned = Math.max(unowned, indexOf(f).unowned.filter((m) => seen(m) && inBox(m, f)).length);
  }
  // its fade: back from the last frame seen, while its alpha only fell
  let from = last;
  const alphaAt = (j) => indexOf(frames[j]).byId.get(id)?.alpha;
  while (from > 0 && alphaAt(from - 1) !== undefined && alphaAt(from - 1) > alphaAt(from)) from -= 1;
  // compared with how each looked when the fade began, so a slow drift is a change too (as quiet-stage compares)
  const changes = new Set(), a = frames[from], ia = indexOf(a).byId;
  for (let j = from + 1; j <= k; j += 1) {
    const b = frames[j], ib = indexOf(b).byId;
    for (const mid of new Set([...ia.keys(), ...ib.keys()])) {
      if (mid === id || remain.has(mid) || changes.has(mid)) continue;
      const before = ia.get(mid), now = ib.get(mid);
      if ((now && ownsUp(b, mid, owner)) || (before && ownsUp(a, mid, owner))) continue;
      if (!((before && inBox(before, a)) || (now && inBox(now, b)))) continue;
      if (changeOf(before, a.view, now, b.view)) changes.add(mid);
    }
  }
  return { who: id, value: remain.size + unowned + changes.size, basis: { at: frames[k].t, remain: [...remain], unowned, changes: [...changes], box } };
}

export const strayAfterHide = defineCritic({
  name: 'stray-after-hide',
  limit: 0,
  idle: 'no mark is drawn with an owner',
  measure({ drawn: frames }) {
    const { owners, unseen } = ownersOf(frames);
    // an owner drawn in no frame never hides where a check can see it: a note each, never a silent pass
    const notes = unseen.map(({ id, marks }) => ({ who: id, value: 0, basis: { unseen: true, marks } }));
    if (!owners.length) return notes.length ? notes : null;
    const out = owners.flatMap((id) => hidesOf(frames, id).map((h) => judgeHide(frames, id, h)));
    return [...(out.length ? out : [{ who: null, value: 0, basis: { hides: 0, owners: owners.length } }]), ...notes];
  },
  finding(value, who, basis) {
    if (basis.unseen) return note(`${quoted(who)} owns ${basis.marks} mark${basis.marks === 1 ? '' : 's'} but is drawn in no frame, so when it hides is not seen`, `draw ${quoted(who)} as a mark (owned(…, {id: ${quoted(who)}})), or leave the owner out`);
    if (who === null || !(value > 0)) return null;
    const said = [];
    if (basis.remain.length) said.push(`${basis.remain.length} of its marks ${basis.remain.length === 1 ? 'remains' : 'remain'} (${together(basis.remain)})`);
    if (basis.unowned) said.push(`${basis.unowned} unowned mark${basis.unowned === 1 ? '' : 's'} ${basis.unowned === 1 ? 'remains' : 'remain'} in its last box`);
    if (basis.changes.length) said.push(`${together(basis.changes)} in its box ${basis.changes.length === 1 ? 'changes' : 'change'} as it goes`);
    return warn(`after ${quoted(who)} hides at ${moment(basis.at)} s, ${said.join('; ')}`, `fade its marks with it: draw them inside its mark, or take them away by ${moment(basis.at)} s`);
  },
});
