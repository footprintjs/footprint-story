/**
 * Marks across frames: found by name, followed up their owners, and compared between two samples.
 *
 *   indexOf(frame)                 → {byId: Map(id → mark), unowned: [mark, …]} (remembered per frame)
 *   ownsUp(frame, id, ids)         whether `id`'s chain of owners, in that frame, reaches one of `ids` (its own name counts)
 *   boxMoved(a, va, b, vb)         whether a mark's box moved between two samples (views va, vb): beyond CHOREOGRAPHY.moving
 *                                  both in the world and on the frame — so a camera move is no move, and neither is a mark
 *                                  held still on the frame while the camera moves under it
 *   changeOf(a, va, b, vb)         how a mark differs between two samples: null (the same), 'enters', 'leaves', 'changes'
 *                                  (its alpha or its sig), 'moves' (its box only)
 *   allIds(frames, roles?)         every named mark of the record (of those roles), in the order first drawn
 *
 * WHY "changed" is box, alpha or sig (design §3): box and alpha miss a piece that changes colour, text or inner drawing
 * in place; its sig — a digest of its own draw calls in its own coordinates — catches that, and stays equal on a pure move.
 * An alpha step under one 8-bit level (CHOREOGRAPHY.seen) is no change a screen shows.
 */
import { CHOREOGRAPHY } from './numbers.js';
import { boxDiff, toWorld } from './boxes.js';

const INDEX = new WeakMap();
export function indexOf(frame) {
  let ix = INDEX.get(frame);
  if (!ix) {
    ix = { byId: new Map(), unowned: [] };
    for (const m of frame.marks) { if (m.id === null) ix.unowned.push(m); else ix.byId.set(m.id, m); }
    INDEX.set(frame, ix);
  }
  return ix;
}

/** Whether `id`, or the chain of its owners in this frame, reaches one of `ids` (a Set). A chain that loops stops. */
export function ownsUp(frame, id, ids) {
  const { byId } = indexOf(frame), seen = new Set();
  for (let at = id; at !== null && at !== undefined && !seen.has(at); at = byId.get(at)?.owner ?? null) {
    if (ids.has(at)) return true;
    seen.add(at);
  }
  return false;
}

export function boxMoved(a, va, b, vb) {
  const most = CHOREOGRAPHY.moving.value;
  return boxDiff(a.box, b.box) > most && boxDiff(toWorld(a.box, va), toWorld(b.box, vb)) * vb.z > most;
}

export function changeOf(a, va, b, vb) {
  if (!a && !b) return null;
  if (!a) return 'enters';
  if (!b) return 'leaves';
  if (a.sig !== b.sig || Math.abs(a.alpha - b.alpha) >= CHOREOGRAPHY.seen.value) return 'changes';
  return boxMoved(a, va, b, vb) ? 'moves' : null;
}

export function allIds(frames, roles = null) {
  const out = new Set();
  for (const f of frames) for (const m of f.marks) if (m.id !== null && (!roles || roles.includes(m.role))) out.add(m.id);
  return [...out];
}
