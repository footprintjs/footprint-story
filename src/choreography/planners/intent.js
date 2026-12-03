/**
 * The intent (design §9), read against the kit: what an author hands planChoreography, written as a StoryReel entry is —
 * a verb, a thing, a phrase — with no coordinate and no start time.
 *
 *   readIntent(intent, kit) → { film, ends, strategies, pieces, routes, labels, keywords, beats, reactions, groups,
 *                               groupList, accept }   frozen; `kit` already read (kit.js)
 *
 * A time is a phrase `[start, end]` (what StoryReel's clock.places gives) or a moment (one number), seconds on the film
 * clock. Beats are put in time order whatever their written order (stable; each keeps its written `index`, which every
 * why names). Then the beats are walked once in that order, the way the film will play them, so what cannot be played is
 * refused before anything is placed: a go of a piece not shown by then, a group spread over two stops, two stops no chain
 * of routes joins, a change at a stop its piece is not at. Every refusal names the entry and the field.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { refuse, shown, isRecord, onlyKeys, stored, readList, readName, readWords, readNumber, deepFreeze, FAR } from '../read.js';
import { readTurns } from '../../motion/turns.js';
import { routeGraph, chainBetween } from './chains.js';

export const INTENT_KEYS = Object.freeze(['film', 'ends', 'strategies', 'pieces', 'routes', 'labels', 'beats', 'reactions', 'groups', 'accept']);
export const VERBS = Object.freeze(['go', 'show', 'hide', 'keyword', 'change', 'spot', 'close']);
const BEAT_KEYS = Object.freeze({
  go: ['go', 'to', 'at', 'seconds'], show: ['show', 'stop', 'at', 'until'], hide: ['hide', 'at'], keyword: ['keyword', 'text', 'on', 'at', 'until'],
  change: ['change', 'stop', 'from', 'to', 'beats'], spot: ['spot', 'at', 'until'], close: ['close', 'at', 'until', 'why'],
});
const NEED = Object.freeze({ go: ['to', 'at'], show: ['at'], hide: ['at'], keyword: ['text', 'on', 'at'], change: ['stop', 'from', 'to', 'beats'], spot: ['at', 'until'], close: ['at', 'until'] });
/** The bounds an intent is read within. Ours: a long film's with room to spare. */
export const INTENT_MOST = Object.freeze({ pieces: 64, routes: 1024, labels: 1024, beats: 4096, reactions: 1024, accept: 64 });
export const FILMS = Object.freeze(['overview', 'drill-down']);
export const STRATEGIES = Object.freeze({ route: Object.freeze(['one-bend']), frame: Object.freeze(['home']) });

const list = (v, what, most, each) => readList(v, what, most).map((x, i) => each(x, `${what}[${i}]`));
function record(v, keys, need, what) {
  if (!isRecord(v)) refuse(`${what} is {${keys.join(', ')}} — not ${shown(v)}`);
  onlyKeys(v, keys, what);
  const r = Object.fromEntries(keys.map((k) => [k, stored(v, k, `${what}.${k}`)]));
  for (const k of need) if (r[k] === undefined) refuse(`${what} needs ${k} — {${keys.join(', ')}}`);
  return r;
}
/** A time: a moment (a number of seconds) or a phrase [start, end] → {start, end}. */
export function readTime(v, what) {
  if (typeof v === 'number') { readNumber(v, what, { lo: 0 }); return { start: v, end: v }; }
  if (Array.isArray(v) && v.length === 2) {
    const [a, b] = [0, 1].map((i) => (Object.hasOwn(v, i) ? stored(v, i, `${what}[${i}]`) : undefined));
    if (typeof a === 'number' && typeof b === 'number' && Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= a && b <= FAR) return { start: a, end: b };
  }
  return refuse(`${what} is a moment (seconds, 0 or more) or a phrase [start, end] with start ≤ end — not ${shown(v)}`);
}
const names = (v, what) => (Array.isArray(v) ? (v.length ? list(v, what, INTENT_MOST.pieces, (x, at) => readName(x, at)) : refuse(`${what} names at least one — not an empty list`)) : [readName(v, what)]);

function readBeat(v, index) {
  const what = `beats[${index}]`;
  if (!isRecord(v)) refuse(`${what} is one verb and its thing — {${VERBS.map((x) => `${x}: …`).join('} or {')}} — not ${shown(v)}`);
  const verbs = VERBS.filter((x) => Object.hasOwn(v, x));
  if (verbs.length !== 1) refuse(verbs.length ? `${what} has ${verbs.length} verbs, ${verbs.join(' and ')} — one verb a beat` : `${what} has no verb: one of ${VERBS.join(', ')}`);
  const verb = verbs[0], r = record(v, BEAT_KEYS[verb], NEED[verb], what);
  const beat = { index, verb };
  if (verb === 'go') Object.assign(beat, { pieces: names(r.go, `${what}.go`), to: readName(r.to, `${what}.to`), seconds: r.seconds === undefined ? null : readNumber(r.seconds, `${what}.seconds`, { lo: 0, above: true, hi: 60 }) });
  if (verb === 'show' || verb === 'hide') Object.assign(beat, { names: names(r[verb], `${what}.${verb}`), stop: r.stop === undefined ? null : readName(r.stop, `${what}.stop`) });
  if (verb === 'keyword') Object.assign(beat, { id: readName(r.keyword, `${what}.keyword`), text: readWords(r.text, `${what}.text`), on: readName(r.on, `${what}.on`) });
  if (verb === 'change') {
    const steps = readList(r.beats, `${what}.beats`, 3);
    if (steps.length !== 3) refuse(`${what}.beats is [out, struck, in]: three moments or phrases — not ${steps.length}`);
    const [out, struck, inn] = steps.map((s, i) => readTime(s, `${what}.beats[${i}]`));
    if (!(struck.start >= out.start && inn.start >= struck.start)) refuse(`${what}.beats are in time order: out, then struck, then in`);
    Object.assign(beat, { piece: readName(r.change, `${what}.change`), stop: readName(r.stop, `${what}.stop`), from: readName(r.from, `${what}.from`), to: readName(r.to, `${what}.to`), steps: { out, struck, in: inn }, at: out });
  }
  if (verb === 'spot') beat.thing = readName(r.spot, `${what}.spot`);
  if (verb === 'close') Object.assign(beat, { thing: readName(r.close, `${what}.close`), why: r.why === undefined ? null : readWords(r.why, `${what}.why`) });
  if (verb !== 'change') beat.at = readTime(r.at, `${what}.at`);
  if (r.until !== undefined) {
    const until = readTime(r.until, `${what}.until`);
    beat.until = until.start; beat.untilEnd = until.end;   // it lets go at the phrase's start, at the latest by its end
    if (beat.until < beat.at.start) refuse(`${what}.until lets go at or after it starts (${beat.at.start} s) — not ${beat.until}`);
  } else { beat.until = null; beat.untilEnd = null; }
  return beat;
}

function readEndpoint(v, what, stops, end) {
  readName(v, what);
  const stop = stops.has(v) ? v : v.includes('.') ? v.slice(0, v.lastIndexOf('.')) : v, port = stops.has(v) ? end : v.slice(v.lastIndexOf('.') + 1);
  const s = stops.get(stop);
  if (!s) refuse(`${what} names "${stop}": no stop of the kit is called that (stops: ${[...stops.keys()].slice(0, 8).join(', ')}${stops.size > 8 ? ', …' : ''})`);
  if (!s.ports.some((p) => p.name === port)) refuse(`${what}: stop "${stop}" has no port "${port}" — name one of its ports (${s.ports.map((p) => `${stop}.${p.name}`).join(', ') || 'it has none: give it ports'})`);
  return { stop, port };
}

export function readIntent(intent, kit) {
  if (!isRecord(intent)) refuse(`an intent is {${INTENT_KEYS.join(', ')}}: pieces and beats at least — not ${shown(intent)}`);
  onlyKeys(intent, INTENT_KEYS, 'the intent');
  const get = (k) => stored(intent, k, `intent.${k}`);
  const film = get('film') ?? 'overview';
  if (!FILMS.includes(film)) refuse(`intent.film is ${FILMS.map((f) => `'${f}'`).join(' or ')} — not ${shown(film)}`);
  const ends = get('ends') === undefined ? null : readNumber(get('ends'), 'intent.ends', { lo: 0, above: true });
  const strategies = { route: 'one-bend', frame: 'home' };
  if (get('strategies') !== undefined) {
    const r = record(get('strategies'), ['route', 'frame'], [], 'intent.strategies');
    for (const k of ['route', 'frame']) if (r[k] !== undefined) { if (!STRATEGIES[k].includes(r[k])) refuse(`intent.strategies.${k} is ${STRATEGIES[k].map((x) => `'${x}'`).join(' or ')} (the only one this round) — not ${shown(r[k])}`); strategies[k] = r[k]; }
  }
  const stops = new Map(kit.things.filter((t) => t.role === 'stop').map((t) => [t.id, t])), things = new Map(kit.things.map((t) => [t.id, t]));
  const kitPieces = new Map(kit.pieces.map((p) => [p.id, p])), measured = new Map(kit.measured.map((m) => [m.id, m.size]));
  if (get('pieces') === undefined) refuse('the intent needs pieces: what travels and where each starts, [{id, starts}]');
  const pieces = list(get('pieces'), 'intent.pieces', INTENT_MOST.pieces, (v, what) => {
    const r = record(v, ['id', 'starts', 'hidden'], ['id', 'starts'], what), id = readName(r.id, `${what}.id`);
    if (!kitPieces.has(id)) refuse(`${what}.id names "${id}": the kit has no piece called that (kit.pieces: ${[...kitPieces.keys()].join(', ') || 'none'})`);
    if (!stops.has(readName(r.starts, `${what}.starts`))) refuse(`${what}.starts names "${r.starts}": no stop of the kit is called that (stops: ${[...stops.keys()].slice(0, 8).join(', ')})`);
    if (r.hidden !== undefined && typeof r.hidden !== 'boolean') refuse(`${what}.hidden is true or false — not ${shown(r.hidden)}`);
    return { id, starts: r.starts, hidden: r.hidden === true, role: kitPieces.get(id).role, size: kitPieces.get(id).size };
  });
  const seen = new Map();
  const claim = (id, what) => { const was = seen.get(id) ?? (things.has(id) ? 'a thing of the kit' : null); if (was) refuse(`${what}: "${id}" is already ${was} — one name, one mark`); seen.set(id, what); };
  pieces.forEach((p, i) => claim(p.id, `intent.pieces[${i}]`));
  const routes = list(get('routes') ?? [], 'intent.routes', INTENT_MOST.routes, (v, what) => {
    const r = record(v, ['id', 'from', 'to', 'oneWay'], ['from', 'to'], what);
    const from = readEndpoint(r.from, `${what}.from`, stops, 'out'), to = readEndpoint(r.to, `${what}.to`, stops, 'in');
    if (from.stop === to.stop) refuse(`${what} joins "${from.stop}" to itself — a route joins two stops`);
    if (r.oneWay !== undefined && typeof r.oneWay !== 'boolean') refuse(`${what}.oneWay is true or false — not ${shown(r.oneWay)}`);
    const id = r.id === undefined ? `${from.stop}→${to.stop}` : readName(r.id, `${what}.id`);
    return { id, from, to, oneWay: r.oneWay === true };
  });
  routes.forEach((r, i) => claim(r.id, `intent.routes[${i}]`));
  const labels = list(get('labels') ?? [], 'intent.labels', INTENT_MOST.labels, (v, what) => {
    const r = record(v, ['id', 'of', 'text'], ['id', 'of', 'text'], what), id = readName(r.id, `${what}.id`), of = readName(r.of, `${what}.of`);
    if (!things.has(of) && !kitPieces.has(of)) refuse(`${what}.of names "${of}": no stop, device or piece is called that`);
    if (!measured.has(id)) refuse(`kit.measured has no size for label "${id}" (${JSON.stringify(r.text)}) — measure its text in the kit's label style`);
    return { id, of, text: readWords(r.text, `${what}.text`), size: measured.get(id) };
  });
  labels.forEach((l, i) => claim(l.id, `intent.labels[${i}]`));
  if (get('beats') === undefined) refuse('the intent needs beats: what happens, each a verb on a phrase, [{go: piece, to: stop, at: [start, end]}, …]');
  const written = readList(get('beats'), 'intent.beats', INTENT_MOST.beats).map((b, i) => readBeat(b, i));
  const beats = [...written].sort((a, b) => a.at.start - b.at.start || a.index - b.index);
  const groupsText = get('groups');
  let groupList = [];
  if (groupsText !== undefined) {
    if (typeof groupsText !== 'string') refuse(`intent.groups is written as an order is, '(a b) (c d)' — not ${shown(groupsText)}`);
    let turns;
    try { turns = readTurns(groupsText, { where: 'intent.groups' }); } catch (e) { refuse(e instanceof Error ? e.message : String(e)); }
    groupList = turns.filter((t) => t.names.length > 1).map((t) => [...t.names]);
    const inGroup = new Set();
    for (const g of groupList) for (const n of g) { if (inGroup.has(n)) refuse(`intent.groups: "${n}" is in two groups — a piece moves with one group`); inGroup.add(n); }
  }
  const reactions = list(get('reactions') ?? [], 'intent.reactions', INTENT_MOST.reactions, (v, what) => { const r = record(v, ['of', 'mark', 'because'], ['of', 'mark', 'because'], what); return { of: readName(r.of, `${what}.of`), mark: readName(r.mark, `${what}.mark`), because: readWords(r.because, `${what}.because`) }; });
  const accept = list(get('accept') ?? [], 'intent.accept', INTENT_MOST.accept, (v, what) => { const r = record(v, ['critic', 'who', 'because'], ['critic', 'because'], what); return { critic: readName(r.critic, `${what}.critic`), who: r.who === undefined ? null : readName(r.who, `${what}.who`), because: readWords(r.because, `${what}.because`) }; });
  const keywords = [];
  for (const b of written) if (b.verb === 'keyword') {
    claim(b.id, `beats[${b.index}].keyword`);
    if (!measured.has(b.id)) refuse(`kit.measured has no size for key word "${b.id}" (${JSON.stringify(b.text)}) — measure its text in the kit's key word style`);
    keywords.push({ id: b.id, text: b.text, on: b.on, size: measured.get(b.id) });
  }
  walk(beats, { pieces, routes, labels, stops, things, kitPieces, keywords, groupList });
  return deepFreeze({ film, ends, strategies, pieces, routes, labels, keywords, beats, reactions, groups: groupsText ?? null, groupList, accept });
}

/** The beats walked in time order, as the film plays them: each refers to what exists then, or is refused (see the header). */
function walk(beats, { pieces, routes, labels, stops, things, kitPieces, keywords, groupList }) {
  const centres = new Map([...stops.values()].map((s) => [s.id, [(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2]]));
  const graph = routeGraph(routes, centres), at = new Map(pieces.map((p) => [p.id, p.starts])), shownNow = new Map(pieces.map((p) => [p.id, !p.hidden]));
  const pieceIds = new Set(pieces.map((p) => p.id)), labelIds = new Set(labels.map((l) => l.id)), keywordIds = new Set(keywords.map((k) => k.id));
  const known = (id) => things.has(id) || pieceIds.has(id) || labelIds.has(id) || keywordIds.has(id);
  const later = (id, b) => beats.find((x) => x.verb === 'show' && x.names.includes(id) && x.at.start > b.at.start);
  for (const b of beats) {
    const what = `beats[${b.index}]`;
    if (b.verb === 'go') {
      for (const id of b.pieces) {
        if (!pieceIds.has(id)) refuse(`${what}.go names "${id}": no piece of the intent is called that (pieces: ${[...pieceIds].join(', ')})`);
        if (!shownNow.get(id)) { const s = later(id, b); refuse(s ? `${what} asks "${id}" to go at ${b.at.start} s, but it is shown only at ${s.at.start} s (beats[${s.index}]) — show it first` : `${what} asks "${id}" to go, but it is not shown then — show it first ({show: "${id}", stop, at})`); }
      }
      const from = at.get(b.pieces[0]);
      if (b.pieces.some((id) => at.get(id) !== from)) refuse(`${what}: ${b.pieces.map((id) => `"${id}"`).join(', ')} go together but stand at different stops (${b.pieces.map((id) => at.get(id)).join(', ')}) — send them one at a time`);
      if (b.pieces.length > 1 && !groupList.some((g) => b.pieces.every((id) => g.includes(id)))) refuse(`${what}: ${b.pieces.map((id) => `"${id}"`).join(' and ')} go together, so they are named in one breath — write them in intent.groups, '(${b.pieces.join(' ')})'`);
      if (!stops.has(b.to)) refuse(`${what}.to names "${b.to}": no stop of the kit is called that`);
      if (from === b.to) refuse(`${what}: "${b.pieces[0]}" is already at "${b.to}" then — name another stop`);
      const chain = chainBetween(graph, from, b.to);
      if (!chain) refuse(`${what}: no chain of routes joins "${from}" to "${b.to}"${routes.some((r) => r.oneWay) ? ' (a oneWay route is ridden only from its from to its to)' : ''} — add a route, or go by a stop the routes reach`);
      b.from = from; b.chain = chain;
      for (const id of b.pieces) at.set(id, b.to);
    } else if (b.verb === 'show' || b.verb === 'hide') {
      for (const id of b.names) {
        if (pieceIds.has(id)) {
          if (b.verb === 'show' && shownNow.get(id)) refuse(`${what} shows "${id}", but it is already shown then — hide it first, or leave the show out`);
          if (b.verb === 'hide' && !shownNow.get(id)) refuse(`${what} hides "${id}", but it is not shown then`);
          if (b.verb === 'show' && b.stop !== null) { if (!stops.has(b.stop)) refuse(`${what}.stop names "${b.stop}": no stop of the kit is called that`); at.set(id, b.stop); }
          if (b.until !== null) refuse(`${what}.until: a piece is taken away by a hide beat, not by until`);
          shownNow.set(id, b.verb === 'show');
        } else if (!labelIds.has(id)) refuse(`${what}.${b.verb} names "${id}": no label or piece is called that`);
        else if (b.stop !== null) refuse(`${what}.stop: a label stands by what it names (its of) — stop is for a piece`);
      }
      if (b.verb === 'show') b.stops = b.names.map((id) => (pieceIds.has(id) ? at.get(id) : null));
    } else if (b.verb === 'keyword') {
      if (!stops.has(b.on) && !pieceIds.has(b.on)) refuse(`${what}.on names "${b.on}": a key word stands by a stop or rides a piece`);
    } else if (b.verb === 'change') {
      if (!pieceIds.has(b.piece)) refuse(`${what}.change names "${b.piece}": no piece is called that`);
      if (!shownNow.get(b.piece)) refuse(`${what}: "${b.piece}" is not shown at ${b.at.start} s`);
      if (at.get(b.piece) !== b.stop) refuse(`${what}: the change at "${b.stop}" asks "${b.piece}", which stands at "${at.get(b.piece)}" then — change it where it stands`);
      for (const k of ['from', 'to']) if (!labelIds.has(b[k])) refuse(`${what}.${k} names "${b[k]}": no label is called that`);
      if (b.from === b.to) refuse(`${what}: from and to are two labels — the old and the new`);
    } else if (!known(b.thing)) refuse(`${what}.${b.verb} names "${b.thing}": nothing of the kit or the intent is called that`);
  }
  for (const k of keywords) if (!known(k.on)) refuse(`the key word "${k.id}" is on "${k.on}": nothing is called that`);
  return CHOREOGRAPHY;
}
