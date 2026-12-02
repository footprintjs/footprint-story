/**
 * The plan, the framings and the glossary a check is handed beside the drawn record — what the critics cannot see in
 * drawing: who was meant to move, what may react, which rests were meant, the routes' ways, the named moments.
 *
 *   readPlan({ movers, reactions, groups, plannedRests, routes, keywords, moments, film, safe })   every key optional
 *     movers     [{id, why?}]                    marks judged as movers whatever their role (heroes and pieces always are)
 *     reactions  [{of, mark, because}]           `mark` may change while `of` travels; the record keeps `because`
 *     groups     '(a b) (c d)'                   pieces named in one breath move as one (motion/turns.js · readTurns' form)
 *     plannedRests [{at, why}]                   still stretches the plan means (R9): one holding `at` is planned — named
 *                                                apart from round 4's `rests` (where a resting piece stands)
 *     routes     [{id, from, to, points, width}] each route's way in world px, its ports' names, its stroke's world width
 *     keywords   [{id, text?, rides?}]           a key word's words (for the reading law) and the mark it rides with
 *     moments    [{at, until, why}]              the named moments the camera may leave home in (an overview)
 *     film       'overview' | 'drill-down'       the camera's grammar (R6); left out, an overview
 *     safe       [x0, y0, x1, y1]                the safe area, narrowed by the kit (inside StoryReel's)
 *   readFramings({ home: {z, tx, ty}, … })        named camera views, reused by value
 *   readGlossary({ thing: [name, …] })            read and kept; round 2's one-name critic judges it
 *
 * WHY each key is read whole and refused in words: a plan the check half read would make it judge something nobody
 * asked for. The shapes are the design's (§2 and §4) where it names them; `keywords` and `moments` are named here
 * (README.md · Readings).
 */
import { CHOREOGRAPHY } from './numbers.js';
import { refuse, shown, isRecord, onlyKeys, stored, readRecord, readList, readName, readWords, readNumber, readBox, readPoint, deepFreeze } from './read.js';
import { readView } from './drawn.js';
import { readTurns } from '../motion/turns.js';

export const PLAN_KEYS = Object.freeze(['movers', 'reactions', 'groups', 'plannedRests', 'routes', 'keywords', 'moments', 'film', 'safe']);
export const FILMS = Object.freeze(['overview', 'drill-down']);
/** The most entries a plan's list holds, and the most points a route's way holds. Ours: bounds. */
const MOST = 1024, MOST_POINTS = 256, MOST_FRAMINGS = 64, MOST_NAMES = 64;

const seconds = (v, what) => readNumber(v, what, { lo: 0 });
const list = (v, what, each) => Object.freeze(readList(v, what, MOST).map((x, i) => Object.freeze(each(x, `${what}[${i}]`))));
/** A record with some keys optional: the stored values of `keys`, `need` among them required (undefined when left out). */
function entry(v, keys, need, what) {
  const r = readRecord(v, keys, what);
  for (const k of need) if (r[k] === undefined) refuse(`${what} needs ${k} — {${keys.join(', ')}}`);
  return r;
}

const READERS = {
  movers: (v, w) => list(v, w, (x, at) => { const r = entry(x, ['id', 'why'], ['id'], at); return { id: readName(r.id, `${at}.id`), ...(r.why !== undefined ? { why: readWords(r.why, `${at}.why`) } : {}) }; }),
  reactions: (v, w) => list(v, w, (x, at) => { const r = entry(x, ['of', 'mark', 'because'], ['of', 'mark', 'because'], at); return { of: readName(r.of, `${at}.of`), mark: readName(r.mark, `${at}.mark`), because: readWords(r.because, `${at}.because`) }; }),
  groups: (v, w) => {
    if (typeof v !== 'string') refuse(`${w} is written as an order is, '(a b) (c d)': pieces in one pair of brackets move as one — not ${shown(v)}`);
    let turns;
    try { turns = readTurns(v, { where: w }); } catch (e) { refuse(e instanceof Error ? e.message : String(e)); }   // the turns reader's words, as this door's refusal
    const groups = turns.filter((t) => t.names.length > 1).map((t) => t.names);
    const seen = new Set();
    for (const g of groups) for (const name of g) { if (seen.has(name)) refuse(`${w}: "${name}" is in two groups — a piece moves with one group`); seen.add(name); }
    return Object.freeze(groups.map((g) => Object.freeze([...g])));
  },
  plannedRests: (v, w) => list(v, w, (x, at) => { const r = entry(x, ['at', 'why'], ['at', 'why'], at); return { at: seconds(r.at, `${at}.at`), why: readWords(r.why, `${at}.why`) }; }),
  routes: (v, w) => {
    const routes = list(v, w, (x, at) => {
      const r = entry(x, ['id', 'from', 'to', 'points', 'width'], ['id', 'from', 'to', 'points', 'width'], at);
      const points = readList(r.points, `${at}.points`, MOST_POINTS).map((p, i) => readPoint(p, `${at}.points[${i}]`));
      if (points.length < 2) refuse(`${at}.points is its way, at least two points [[x, y], …] in world px — not ${points.length}`);
      if (Math.hypot(points.at(-1)[0] - points[0][0], points.at(-1)[1] - points[0][1]) < 1e-9) refuse(`${at}.points: a route runs from one port to another, so its ends are two places — not one`);
      return { id: readName(r.id, `${at}.id`), from: readName(r.from, `${at}.from`), to: readName(r.to, `${at}.to`), points: Object.freeze(points), width: readNumber(r.width, `${at}.width`, { lo: 0, above: true, hi: 1000 }) };
    });
    const ids = routes.map((r) => r.id), twice = ids.find((id, i) => ids.indexOf(id) !== i);
    if (twice !== undefined) refuse(`${w}: "${twice}" is named twice — one route a name`);
    return routes;
  },
  keywords: (v, w) => list(v, w, (x, at) => {
    const r = entry(x, ['id', 'text', 'rides'], ['id'], at);
    return { id: readName(r.id, `${at}.id`), ...(r.text !== undefined ? { text: readWords(r.text, `${at}.text`) } : {}), ...(r.rides !== undefined ? { rides: readName(r.rides, `${at}.rides`) } : {}) };
  }),
  moments: (v, w) => list(v, w, (x, at) => {
    const r = entry(x, ['at', 'until', 'why'], ['at', 'until', 'why'], at), from = seconds(r.at, `${at}.at`), until = seconds(r.until, `${at}.until`);
    if (until < from) refuse(`${at}: until is at or after at (${from} s) — not ${until}`);
    return { at: from, until, why: readWords(r.why, `${at}.why`) };
  }),
  film: (v, w) => { if (!FILMS.includes(v)) refuse(`${w} is ${FILMS.map((f) => `'${f}'`).join(' or ')} — not ${shown(v)}`); return v; },
  safe: (v, w) => {
    const box = readBox(v, w), [x0, y0, x1, y1] = CHOREOGRAPHY.safe.value;
    if (box[0] < x0 || box[1] < y0 || box[2] > x1 || box[3] > y1) refuse(`${w} narrows the safe area, inside [${x0}, ${y0}, ${x1}, ${y1}] — not ${shown(v)}`);
    return box;
  },
};

/** The plan, read: a frozen record of the keys given (see the module's header); none given, {}. */
export function readPlan(plan) {
  if (plan === undefined || plan === null) return Object.freeze({});
  if (!isRecord(plan)) refuse(`the plan is {${PLAN_KEYS.join(', ')}}, every key optional — not ${shown(plan)}`);
  onlyKeys(plan, PLAN_KEYS, 'the plan');
  const out = {};
  for (const k of PLAN_KEYS) { const v = stored(plan, k, `plan.${k}`); if (v !== undefined) out[k] = READERS[k](v, `plan.${k}`); }
  return Object.freeze(out);
}

/** The framings, read: {name: {z, tx, ty}} — frozen; none given, {}. */
export function readFramings(framings) {
  if (framings === undefined || framings === null) return Object.freeze({});
  if (!isRecord(framings)) refuse(`framings are named camera views {home: {z, tx, ty}, …} — not ${shown(framings)}`);
  const names = Object.keys(framings);
  if (names.length > MOST_FRAMINGS) refuse(`framings hold at most ${MOST_FRAMINGS} views — not ${names.length}`);
  return Object.freeze(Object.fromEntries(names.map((name) => [readName(name, 'a framing\'s name'), readView(stored(framings, name, `framings.${name}`), `framings.${name}`)])));
}

/** The glossary, read: {thing: [name, …]} — frozen; none given, null. Judged by round 2's one-name critic, not here. */
export function readGlossary(glossary) {
  if (glossary === undefined || glossary === null) return null;
  if (!isRecord(glossary)) refuse(`the glossary is {thing: [name, …]}: each thing's names — not ${shown(glossary)}`);
  const things = Object.keys(glossary);
  if (things.length > MOST) refuse(`the glossary holds at most ${MOST} things — not ${things.length}`);
  return deepFreeze(Object.fromEntries(things.map((thing) => {
    const names = readList(stored(glossary, thing, `glossary.${thing}`), `glossary.${thing}`, MOST_NAMES).map((n, i) => readWords(n, `glossary.${thing}[${i}]`));
    if (!names.length) refuse(`glossary.${thing} names the thing at least once`);
    return [readName(thing, 'a glossary thing'), names];
  })));
}
