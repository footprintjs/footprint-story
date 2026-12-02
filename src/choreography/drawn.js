/**
 * The drawn record: what a kit drew, frame by frame, as plain data (design §3). A tool fills it — StoryReel's recording
 * canvas (round 3), later StoryDeck's DOM — and every choreography critic reads it. This file only reads it.
 *
 *   readDrawn([{ t, view: { z, tx, ty }, marks: [{ id, owner, role, box, alpha, kind, sig, note? }, …] }, …])
 *     → the same frames, checked and frozen — or a refusal naming the frame and the field:
 *       "choreography: frame 12, mark 3: role is one of hero, piece, … — not \"bogus\""
 *
 * A frame: `t` its time in seconds (0 or more, each frame later than the one before); `view` the camera it was drawn
 * under — frame = world × z + [tx, ty], the canvas's own setTransform(z, 0, 0, z, tx, ty); `marks` in the order drawn.
 * A mark: `id` its name, or null for a call drawn outside any mark (`unowned`: seen by every check, named by none);
 * A name keeps one role through the record (a role that changes is refused, naming both frames); anything thrown while
 * reading (a Proxy's trap) is refused naming the frame and the mark. `owner` the id of the mark it belongs to, or null (owners form chains that end: a ring is refused); `role` one of DRAWN_ROLES (null only when unowned); `box` its drawn
 * extent [x0, y0, x1, y1] in frame px at 1600 × 900; `alpha` its drawn alpha, 0 to 1; `kind` one of DRAWN_KINDS; `sig` a
 * digest of what was drawn under it, in its own coordinates (a pure move keeps it, a change of colour, text or drawing
 * changes it); `note` (optional) words the recorder adds — an opaque layer's reason.
 *
 * WHY refuse rather than skip: a check over a record it half understood would pass what it never saw. Decision 7: only
 * an unreadable record is refused; everything a readable record shows is judged, and the judgements warn.
 */
import { CHOREOGRAPHY, DRAWN_ROLES, DRAWN_KINDS } from './numbers.js';
import { refuse, shown, stored, isRecord, finite, onlyKeys, readBox, readNumber, readName, readWords, guarded, FAR } from './read.js';
import { findRing } from './owners.js';

const FRAME_KEYS = Object.freeze(['t', 'view', 'marks']);
const VIEW_KEYS = Object.freeze(['z', 'tx', 'ty']);
const MARK_KEYS = Object.freeze(['id', 'owner', 'role', 'box', 'alpha', 'kind', 'sig', 'note']);
const SIG = /^[\x21-\x7e]{1,128}$/;   // a digest: 1 to 128 visible ASCII letters

/** A camera view {z, tx, ty}: z above 0, the offsets finite (frame = world × z + [tx, ty]); a new frozen record. */
export function readView(v, what) {
  if (!isRecord(v)) refuse(`${what} is {z, tx, ty}: the camera the frame was drawn under (frame = world × z + [tx, ty]) — not ${shown(v)}`);
  onlyKeys(v, VIEW_KEYS, what);
  const z = stored(v, 'z', `${what}'s z`), tx = stored(v, 'tx', `${what}'s tx`), ty = stored(v, 'ty', `${what}'s ty`);
  readNumber(z, `${what}: z`, { lo: 0, above: true, hi: 1000 });
  readNumber(tx, `${what}: tx`);
  readNumber(ty, `${what}: ty`);
  return Object.freeze({ z, tx, ty });
}

/** One mark, read; `what` names it ("frame 12, mark 3"). */
function readMark(m, what) {
  if (!isRecord(m)) refuse(`${what} is {id, owner, role, box, alpha, kind, sig} — not ${shown(m)}`);
  onlyKeys(m, MARK_KEYS, what);
  const get = (k) => stored(m, k, `${what}: ${k}`);
  const id = get('id'), owner = get('owner'), role = get('role'), alpha = get('alpha'), kind = get('kind'), sig = get('sig'), note = get('note');
  if (id !== null) readName(id, `${what}: id`);
  if (owner !== null) readName(owner, `${what}: owner`);
  if (role !== null && !DRAWN_ROLES.includes(role)) refuse(`${what}: role is one of ${DRAWN_ROLES.join(', ')} — not ${shown(role)}`);
  if (id === null && (owner !== null || role !== null)) refuse(`${what}: an unowned mark (id null) has no owner and no role — give it an id, or leave both null`);
  if (id !== null && role === null) refuse(`${what}: a named mark ("${id}") has a role, one of ${DRAWN_ROLES.join(', ')} — not null`);
  if (id !== null && owner === id) refuse(`${what}: "${id}" cannot be its own owner`);
  const box = readBox(get('box'), `${what}: box`);
  if (!(finite(alpha) && alpha >= 0 && alpha <= 1)) refuse(`${what}: alpha is a number from 0 to 1 — not ${shown(alpha)}`);
  if (!DRAWN_KINDS.includes(kind)) refuse(`${what}: kind is one of ${DRAWN_KINDS.join(', ')} — not ${shown(kind)}`);
  if (typeof sig !== 'string' || !SIG.test(sig)) refuse(`${what}: sig is a digest, 1 to 128 visible letters — not ${shown(sig)}`);
  if (note !== undefined) readWords(note, `${what}: note`);
  return Object.freeze({ id, owner, role, box, alpha, kind, sig, ...(note !== undefined ? { note } : {}) });
}

/** One frame, read; `i` its index; `roles` each name's role and the frame it was first read in (one name, one role). */
function readFrame(f, i, before, total, roles) {
  const what = `frame ${i}`;
  if (!isRecord(f)) refuse(`${what} is {t, view, marks} — not ${shown(f)}`);
  onlyKeys(f, FRAME_KEYS, what);
  const t = stored(f, 't', `${what}: t`), marks = stored(f, 'marks', `${what}: marks`);
  if (!(finite(t) && t >= 0 && t <= FAR)) refuse(`${what}: t is its time in seconds, 0 or more — not ${shown(t)}`);
  if (before !== null && !(t > before)) refuse(`${what}: t is later than frame ${i - 1}'s (${before} s) — not ${t}`);
  const view = readView(stored(f, 'view', `${what}: view`), `${what}: view`);
  const most = CHOREOGRAPHY.mostMarks.value;
  if (!Array.isArray(marks) || marks.length > most) refuse(`${what}: marks is a list of at most ${most} marks — not ${Array.isArray(marks) ? `${marks.length} of them` : shown(marks)}`);
  if (total + marks.length > CHOREOGRAPHY.mostAllMarks.value) refuse(`${what}: a drawn record holds at most ${CHOREOGRAPHY.mostAllMarks.value} marks in all — sample fewer frames`);
  const ids = new Set();
  const read = Array.from({ length: marks.length }, (_, k) => {
    if (!Object.hasOwn(marks, k)) refuse(`${what}, mark ${k} is missing (a hole in the list)`);
    const mark = guarded(`${what}, mark ${k}`, () => readMark(stored(marks, k, `${what}, mark ${k}`), `${what}, mark ${k}`));
    if (mark.id !== null) {
      if (ids.has(mark.id)) refuse(`${what}, mark ${k}: "${mark.id}" is drawn twice in one frame — one mark a name (draw both parts inside one owned(…), or name them apart)`);
      ids.add(mark.id);
      // a name keeps its role through the record: a critic that followed "hero" as a hero must not meet it as a stop
      const was = roles.get(mark.id);
      if (!was) roles.set(mark.id, { role: mark.role, frame: i });
      else if (was.role !== mark.role) refuse(`${what}, mark ${k}: "${mark.id}" is a ${mark.role} here and a ${was.role} in frame ${was.frame} — one name keeps one role (name them apart)`);
    }
    return mark;
  });
  // ownership is a tree (owned(…) calls nest): a chain of owners that comes back to where it began is refused — found
  // in one pass over the frame's marks (owners.js), however long the chains
  const ring = findRing(new Map(read.filter((m) => m.id !== null).map((m) => [m.id, m.owner])));
  if (ring) refuse(`${what}: ${[...ring, ring[0]].slice(0, 6).map((x) => `"${x}"`).join(' → ')}${ring.length > 5 ? ` … (${ring.length} marks)` : ''} own each other in a ring — a mark's owners are a chain that ends (owned(…) calls nest)`);
  return Object.freeze({ t, view, marks: Object.freeze(read) });
}

/** The drawn record, read: a frozen list of frames (see the module's header). */
export function readDrawn(frames) {
  return guarded('the drawn record', () => readFrames(frames));
}

function readFrames(frames) {
  const most = CHOREOGRAPHY.mostFrames.value;
  if (!Array.isArray(frames)) refuse(`a drawn record is a list of frames [{t, view, marks}, …] — not ${shown(frames)}`);
  if (frames.length > most) refuse(`a drawn record holds at most ${most} frames — not ${frames.length}: sample fewer a second`);
  const out = [], roles = new Map();
  let before = null, total = 0;
  for (let i = 0; i < frames.length; i += 1) {
    const f = guarded(`frame ${i}`, () => {
      if (!Object.hasOwn(frames, i)) refuse(`frame ${i} is missing (a hole in the list)`);
      return readFrame(stored(frames, i, `frame ${i}`), i, before, total, roles);
    });
    out.push(f);
    before = f.t;
    total += f.marks.length;
  }
  return Object.freeze(out);
}
