/**
 * The kit's side (design §9), read: plain data a kit hands the planner, in world px — the planner never touches a canvas.
 *
 *   readKit({ frame?, safe?, things: {id: {role, box, owner?, ports?: {name: [x, y]}}}, pieces: {id: {role, size}},
 *             measured: {id: [w, h]}, routeWidth? })
 *     → { frame, safe, things: [{id, role, box, owner, ports: [{name, at, faces}]}], pieces: [{id, role, size}],
 *         measured: [{id, size}], routeWidth }   frozen, every list in the order written
 *
 * `things` are what stays still: stops (with ports), devices, badges (`owner`: the stop they belong to) and the legend
 * (anything fixed to the screen). A port faces out of the side of its thing's box it lies nearest (ties: right, bottom,
 * left, top). `measured` holds the drawn box of each label's and key word's text, measured by the tool that draws it
 * (StoryReel measures on its canvas). An owner ring is refused, as round 1 refuses one in a drawn record.
 *
 * WHY lists and not the caller's objects: a caller's keys become data (an id `__proto__` is an id like any other), and
 * the read kit travels through a chart's state, which keeps plain data only.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { refuse, shown, isRecord, onlyKeys, stored, readName, readNumber, readBox, readPoint, deepFreeze } from '../read.js';
import { findRing } from '../owners.js';

export const KIT_KEYS = Object.freeze(['frame', 'safe', 'things', 'pieces', 'measured', 'routeWidth']);
export const THING_ROLES = Object.freeze(['stop', 'device', 'badge', 'legend']);
export const PIECE_ROLES = Object.freeze(['hero', 'piece']);
/** The bounds a kit is read within. Ours. */
export const KIT_MOST = Object.freeze({ things: 4096, pieces: 64, measured: 8192, ports: 16 });

/** A record's own keys as entries, at most `most`, each value read by its own stored field. */
function entriesOf(v, what, most) {
  if (!isRecord(v)) refuse(`${what} is {id: …, …} — not ${shown(v)}`);
  const keys = Object.keys(v);
  if (keys.length > most) refuse(`${what} holds at most ${most} — not ${keys.length}`);
  return keys.map((k) => [readName(k, `a name in ${what}`), stored(v, k, `${what}.${k}`)]);
}

/** The side of a box a point lies nearest: the way a port on it faces. */
export function facing(box, [x, y]) {
  const d = [['right', Math.abs(x - box[2])], ['down', Math.abs(y - box[3])], ['left', Math.abs(x - box[0])], ['up', Math.abs(y - box[1])]];
  return d.reduce((a, b) => (b[1] < a[1] - 1e-9 ? b : a))[0];
}

const MOST = () => CHOREOGRAPHY.worldMost.value;
function readSize(v, what) {
  const p = readPoint(v, what);
  if (!(p[0] > 0 && p[1] > 0 && p[0] <= MOST() && p[1] <= MOST())) refuse(`${what} is [w, h], both above 0 and at most ${MOST()} (CHOREOGRAPHY.worldMost) — not ${shown(v)}`);
  return p;
}
/** A world box or point within CHOREOGRAPHY.worldMost of 0: a kit drawn further out is refused, naming it. */
function within(v, what, read) {
  const got = read(v, what);
  if (got.some((x) => Math.abs(x) > MOST())) refuse(`${what} lies within ${MOST()} world px of 0 (CHOREOGRAPHY.worldMost) — not ${shown(v)}`);
  return got;
}
/** How far a point lies from a box (0 inside or on it). */
const offBox = (b, [x, y]) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));

export function readKit(kit) {
  if (!isRecord(kit)) refuse(`a kit is {${KIT_KEYS.join(', ')}}: what it draws still, its pieces and its measured texts, in world px — not ${shown(kit)}`);
  onlyKeys(kit, KIT_KEYS, 'the kit');
  const get = (k) => stored(kit, k, `kit.${k}`);
  const frame = get('frame') === undefined ? CHOREOGRAPHY.frame.value : readSize(get('frame'), 'kit.frame');
  if (frame[0] !== 1600 || frame[1] !== 900) refuse(`kit.frame is StoryReel's [1600, 900] (the drawn record's frame) — not ${shown(get('frame'))}`);
  let safe = CHOREOGRAPHY.safe.value;
  if (get('safe') !== undefined) {
    safe = readBox(get('safe'), 'kit.safe');
    const [x0, y0, x1, y1] = CHOREOGRAPHY.safe.value;
    if (safe[0] < x0 || safe[1] < y0 || safe[2] > x1 || safe[3] > y1 || !(safe[2] > safe[0] && safe[3] > safe[1])) refuse(`kit.safe narrows the safe area, inside [${x0}, ${y0}, ${x1}, ${y1}] — not ${shown(get('safe'))}`);
  }
  if (get('things') === undefined) refuse('the kit needs things: its stops (with ports), devices, badges and legend, {id: {role, box, …}}');
  const things = entriesOf(get('things'), 'kit.things', KIT_MOST.things).map(([id, v]) => {
    const what = `kit.things.${id}`;
    if (!isRecord(v)) refuse(`${what} is {role, box, owner?, ports?} — not ${shown(v)}`);
    onlyKeys(v, ['role', 'box', 'owner', 'ports'], what);
    const role = stored(v, 'role', `${what}.role`), owner = stored(v, 'owner', `${what}.owner`), ports = stored(v, 'ports', `${what}.ports`);
    if (!THING_ROLES.includes(role)) refuse(`${what}.role is one of ${THING_ROLES.join(', ')} — not ${shown(role)}`);
    const box = within(stored(v, 'box', `${what}.box`), `${what}.box`, readBox);
    if (owner !== undefined) readName(owner, `${what}.owner`);
    if (owner === id) refuse(`${what}.owner: "${id}" cannot be its own owner`);
    if (ports !== undefined && role !== 'stop') refuse(`${what}.ports: only a stop has ports — "${id}" is a ${role}`);
    const read = ports === undefined ? [] : entriesOf(ports, `${what}.ports`, KIT_MOST.ports).map(([name, p]) => {
      const at = within(p, `${what}.ports.${name}`, readPoint);
      if (offBox(box, at) > CHOREOGRAPHY.portReach.value) refuse(`${what}.ports.${name} lies ${Math.round(offBox(box, at))} px from its stop's box: a port is on its face, at most ${CHOREOGRAPHY.portReach.value} px off (CHOREOGRAPHY.portReach)`);
      return { name, at, faces: facing(box, at) };
    });
    return { id, role, box, owner: owner ?? null, ports: read };
  });
  const ids = new Set(things.map((t) => t.id));
  for (const t of things) if (t.owner !== null && !ids.has(t.owner)) refuse(`kit.things.${t.id}.owner names "${t.owner}": no thing of the kit is called that`);
  const ring = findRing(new Map(things.map((t) => [t.id, t.owner])));
  if (ring) refuse(`kit.things: ${[...ring, ring[0]].slice(0, 6).map((x) => `"${x}"`).join(' → ')}${ring.length > 5 ? ` … (${ring.length} things)` : ''} own each other in a ring — an owner chain ends`);
  if (get('pieces') === undefined) refuse('the kit needs pieces: what travels, {id: {role: \'hero\' | \'piece\', size: [w, h]}}');
  const pieces = entriesOf(get('pieces'), 'kit.pieces', KIT_MOST.pieces).map(([id, v]) => {
    const what = `kit.pieces.${id}`;
    if (!isRecord(v)) refuse(`${what} is {role, size} — not ${shown(v)}`);
    onlyKeys(v, ['role', 'size'], what);
    const role = stored(v, 'role', `${what}.role`);
    if (!PIECE_ROLES.includes(role)) refuse(`${what}.role is one of ${PIECE_ROLES.join(', ')} — not ${shown(role)}`);
    if (ids.has(id)) refuse(`${what}: "${id}" is also a thing of the kit — one name, one mark`);
    return { id, role, size: readSize(stored(v, 'size', `${what}.size`), `${what}.size`) };
  });
  const measured = get('measured') === undefined ? [] : entriesOf(get('measured'), 'kit.measured', KIT_MOST.measured).map(([id, v]) => ({ id, size: readSize(v, `kit.measured.${id}`) }));
  const routeWidth = get('routeWidth') === undefined ? 6 : readNumber(get('routeWidth'), 'kit.routeWidth', { lo: 0, above: true, hi: 1000 });
  return deepFreeze({ frame: [...frame], safe: [...safe], things, pieces, measured, routeWidth });
}
