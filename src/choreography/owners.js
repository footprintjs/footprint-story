/**
 * Chains of owners in one frame, walked in time linear in the number of marks — a drawn record is a kit's input, and a
 * long or hostile chain must not stall a check.
 *
 *   findRing(owners, count?)       → null, or the ids of a ring of owners in the order walked ([a, b] for a → b → a)
 *     owners  Map(id → owner id | null): one frame's named marks
 *     count   called once per owner look-up (a test counts them: at most one per mark, test/choreography-owners.test.js)
 *   ownedBy(frame, ids)            → Set of the ids in a frame whose chain of owners reaches one of `ids` (a Set), its
 *                                    own name included — remembered per frame and set of ids
 *
 * WHY linear: each walk stops as soon as it meets an id already settled (known to end, or known to reach `ids`), and
 * the chain being walked is a Set, so every mark is looked up at most once however the chains are laid out.
 */

export function findRing(owners, count = undefined) {
  const settled = new Set();
  for (const start of owners.keys()) {
    if (settled.has(start)) continue;
    const walk = new Map();   // id → its place in this walk
    let at = start;
    while (at !== null && at !== undefined && owners.has(at) && !settled.has(at)) {
      if (walk.has(at)) { const ring = [...walk.keys()]; return ring.slice(walk.get(at)); }
      walk.set(at, walk.size);
      if (count) count();
      at = owners.get(at);
    }
    for (const id of walk.keys()) settled.add(id);
  }
  return null;
}

const OWNED = new WeakMap();
/** The ids of a frame (`indexOf(frame).byId`, a Map id → mark) whose chain of owners reaches `ids`; read rings end. */
export function ownedBy(byId, ids) {
  let perSet = OWNED.get(byId);
  if (!perSet) { perSet = new WeakMap(); OWNED.set(byId, perSet); }
  let out = perSet.get(ids);
  if (out) return out;
  const reach = new Map();   // id → whether its chain reaches ids
  for (const start of byId.keys()) {
    if (reach.has(start)) continue;
    const walk = [], inWalk = new Set();
    let at = start, found = false;
    while (at !== null && at !== undefined && !inWalk.has(at)) {
      if (ids.has(at)) { found = true; break; }
      if (reach.has(at)) { found = reach.get(at); break; }
      if (!byId.has(at)) break;
      walk.push(at); inWalk.add(at);
      at = byId.get(at).owner;
    }
    for (const id of walk) reach.set(id, found);
  }
  out = new Set([...ids, ...[...reach].filter(([, yes]) => yes).map(([id]) => id)]);
  perSet.set(ids, out);
  return out;
}
