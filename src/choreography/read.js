/**
 * Reading what a caller hands in, for every file of src/choreography: each value by its own stored field (a getter is
 * somebody's code and is never run), every number finite, and a refusal that names the entry and the fix.
 * WHY its own copy and not the human or isometric one: a door loads only its own folder and the shared leaves
 * (test/doors.test.js), so a page that checks a film's choreography never loads the human models or the isometric maths.
 */

/** The furthest a place or a box edge may be from 0, in px. */
export const FAR = 1e6;

/**
 * This door's refusal: an Error of its own class, its message starting `choreography:` and saying what to give. WHY a
 * class and not the prefix alone: `guarded` must tell this door's refusals from anything a caller's code throws, and a
 * Proxy's trap can throw an Error with any message it likes — the class it cannot forge from outside.
 */
export class ChoreographyRefusal extends Error {
  constructor(message) { super(message); this.name = 'ChoreographyRefusal'; }
}
export function refuse(fix) { throw new ChoreographyRefusal(`choreography: ${fix}`); }

/** A value's own stored field: undefined when it has none; a getter refused (never run). */
export function stored(o, key, what) {
  const d = Object.getOwnPropertyDescriptor(o, key);
  if (d && !('value' in d)) refuse(`${what} is read as a stored value, and this one is a getter (code, never run) — give the value itself`);
  return d ? d.value : undefined;
}

/** A value as a refusal shows it: a list by its first stored values, an object only named. */
export function shown(v) {
  if (Array.isArray(v)) return `[${Array.from({ length: Math.min(v.length, 6) }, (_, i) => { const d = Object.getOwnPropertyDescriptor(v, i); return d && 'value' in d ? shown(d.value) : 'nothing'; }).join(', ')}${v.length > 6 ? ', …' : ''}]`;
  if (v !== null && typeof v === 'object') return 'an object';
  if (typeof v === 'string') return JSON.stringify(v.length > 60 ? `${v.slice(0, 60)}…` : v);
  return typeof v === 'function' ? 'a function' : String(v);
}

export const finite = (v) => typeof v === 'number' && Number.isFinite(v);
export const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** An object's keys checked: a key it does not take is refused, naming the ones it does. */
export function onlyKeys(o, keys, what) {
  for (const k of Object.keys(o)) if (!keys.includes(k)) refuse(`${what} takes ${keys.join(', ')} — not ${shown(k)}`);
}

/** A record (a plain object) read field by field: {key: value} of its own stored values for `keys`, others refused. */
export function readRecord(v, keys, what) {
  if (!isRecord(v)) refuse(`${what} is {${keys.join(', ')}} — not ${shown(v)}`);
  onlyKeys(v, keys, what);
  return Object.fromEntries(keys.map((k) => [k, stored(v, k, `${what}'s ${k}`)]));
}

/** A list read index by index (a hole is refused), at most `most` long. */
export function readList(v, what, most) {
  if (!Array.isArray(v)) refuse(`${what} is a list — not ${shown(v)}`);
  if (v.length > most) refuse(`${what} holds at most ${most} — not ${v.length}`);
  return Array.from({ length: v.length }, (_, i) => {
    if (!Object.hasOwn(v, i)) refuse(`${what}[${i}] is missing (a hole in the list)`);
    return stored(v, i, `${what}[${i}]`);
  });
}

/** A name: words of 1 to 128 letters, none hidden (a control or format character). */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Zl}\p{Zp}]/u;
export function readName(v, what) {
  if (typeof v !== 'string' || !v.length || v.length > 128 || HIDDEN.test(v)) refuse(`${what} is a name, 1 to 128 letters with none hidden — not ${shown(v)}`);
  return v;
}

/** Words a person wrote (a reason): 1 to 400 letters, not only spaces. */
export function readWords(v, what) {
  if (typeof v !== 'string' || !v.trim() || v.length > 400) refuse(`${what} is words, 1 to 400 letters — not ${shown(v)}`);
  return v;
}

/** A number from `lo` to `hi` (either end open with `above`). */
export function readNumber(v, what, { lo = -FAR, hi = FAR, above = false } = {}) {
  if (!(finite(v) && (above ? v > lo : v >= lo) && v <= hi)) refuse(`${what} is a number ${above ? 'above' : 'from'} ${lo}${hi === FAR ? '' : ` to ${hi}`} — not ${shown(v)}`);
  return v;
}

/** A box [x0, y0, x1, y1]: four numbers no further than FAR from 0, x0 ≤ x1 and y0 ≤ y1; a new frozen list. */
export function readBox(v, what) {
  const b = Array.isArray(v) && v.length === 4 ? [0, 1, 2, 3].map((i) => (Object.hasOwn(v, i) ? stored(v, i, `${what}[${i}]`) : undefined)) : null;
  if (!b || !b.every((x) => finite(x) && Math.abs(x) <= FAR) || !(b[0] <= b[2] && b[1] <= b[3])) refuse(`${what} is [x0, y0, x1, y1], four numbers no further than ${FAR} from 0, with x0 ≤ x1 and y0 ≤ y1 — not ${shown(v)}`);
  return Object.freeze(b);
}

/** A point [x, y]: two numbers no further than FAR from 0; a new frozen pair. */
export function readPoint(v, what) {
  const p = Array.isArray(v) && v.length === 2 ? [0, 1].map((i) => (Object.hasOwn(v, i) ? stored(v, i, `${what}[${i}]`) : undefined)) : null;
  if (!p || !p.every((x) => finite(x) && Math.abs(x) <= FAR)) refuse(`${what} is a point [x, y], two numbers no further than ${FAR} from 0 — not ${shown(v)}`);
  return Object.freeze(p);
}

/**
 * Reading `what` with `read()`: a refusal of this door's passes as it is; anything else thrown on the way — a Proxy's trap,
 * a host object that refuses to be looked at — is said as this door's refusal, naming `what`, never a bare error.
 */
export function guarded(what, read) {
  try { return read(); } catch (e) {
    if (e instanceof ChoreographyRefusal) throw e;   // this door's own, by class (a trap can forge a message, not this)
    let said;
    try { said = e instanceof Error ? String(e.message) : String(e); } catch { said = 'a value that cannot be shown'; }
    refuse(`${what} could not be read: reading it threw (${said.length > 120 ? `${said.slice(0, 120)}…` : said}) — give plain data`);
  }
}

/** A value frozen all the way down (plain data, no cycles). */
export function deepFreeze(v) {
  if (v && typeof v === 'object') { Object.freeze(v); for (const k of Object.keys(v)) deepFreeze(v[k]); }
  return v;
}
