/**
 * `callout` (design §4 R2, §9): where each label's plate and pointer go, and where each key word stands.
 *
 *   calloutsOf({intent, kit, schedule, stands, corridors, room, after}) → {callouts, findings}
 *
 * Each showing of a label (or key word) is placed in the order they enter. Its subject is what it names (`of`): a stop's
 * or a device's box, or a piece's stand when it enters. Places are tried in a fixed order — a label below, above, right,
 * left; a key word above, below, right, left, with no pointer — at `calloutGap` from the subject, then out by
 * `calloutStep`, `calloutSteps` times: 20 places. The plate is the measured text box grown by `plateMargin` (round 1's
 * plate); a place is clear when the plate lies inside the room and over nothing it must keep clear of: a stop, a device,
 * a badge or the legend, always; another plate, a piece's stand, or a piece's way (`corridors`), only while both are on the
 * screen. The pointer joins the nearest points of the plate and the subject. With no clear place the plate goes where it
 * overlaps least, `clear: false`, with a warning naming the first thing in each side's way. `after` (pass 2 of the decide
 * loop): {id → the index of the place pass 1 took}, so a fixed label takes its next place.
 *
 * Labels live in the world and scale with the camera, as the kit's drawing does; a thing fixed to the screen is a legend.
 * A piece's label (or a key word on a piece) is placed at its stand and rides with it; along the way only the drawn check
 * judges it (a note says so when it is shown while its piece travels).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { finding } from './findings.js';
import { meets, overlapArea } from './geometry.js';
import { quoted } from '../words.js';
import { boxIndex } from '../index.js';
import { workBound } from '../work.js';

const LABEL_ORDER = Object.freeze(['below', 'above', 'right', 'left']), KEYWORD_ORDER = Object.freeze(['above', 'below', 'right', 'left']);
const r4 = (v) => Number(v.toFixed(4));
const during = (a, b) => a.from < (b.to ?? Infinity) - 1e-9 && b.from < (a.to ?? Infinity) - 1e-9;

/** The label's text box on `side` of `subject`, `d` px out, centred along that side. */
function placeOn(subject, [w, h], side, d) {
  const cx = (subject[0] + subject[2]) / 2, cy = (subject[1] + subject[3]) / 2;
  if (side === 'below') return [cx - w / 2, subject[3] + d, cx + w / 2, subject[3] + d + h];
  if (side === 'above') return [cx - w / 2, subject[1] - d - h, cx + w / 2, subject[1] - d];
  if (side === 'right') return [subject[2] + d, cy - h / 2, subject[2] + d + w, cy + h / 2];
  return [subject[0] - d - w, cy - h / 2, subject[0] - d, cy + h / 2];
}

/** The nearest points of two boxes that do not overlap: [from the plate, to the subject]. */
export function pointerOf(plate, subject) {
  const axis = (a0, a1, b0, b1) => (a1 < b0 ? [a1, b0] : b1 < a0 ? [a0, b1] : (() => { const m = (Math.max(a0, b0) + Math.min(a1, b1)) / 2; return [m, m]; })());
  const [px, sx] = axis(plate[0], plate[2], subject[0], subject[2]), [py, sy] = axis(plate[1], plate[3], subject[1], subject[3]);
  return [[r4(px), r4(py)], [r4(sx), r4(sy)]];
}

export function calloutsOf({ intent, kit, schedule, stands, corridors, room, after = new Map(), count = undefined, zoom = 1 }) {
  const things = new Map(kit.things.map((t) => [t.id, t])), labels = new Map(intent.labels.map((l) => [l.id, l])), keywords = new Map(intent.keywords.map((k) => [k.id, k]));
  // the plate's margin is the critic's: plateMargin FRAME px, so in the world it is that over the least zoom a label is
  // shown under (home's; a close only makes it larger on the frame) — 0.44.0 review: 6 world px at zoom 0.86 was 5.2 on screen
  const pieces = new Set(intent.pieces.map((p) => p.id)), margin = CHOREOGRAPHY.plateMargin.value / zoom, findings = [], callouts = [];
  const fixed = boxIndex(kit.things.map((t) => ({ box: t.box, what: `${t.role} ${quoted(t.id)}` })), (x) => x.box, count), work = workBound(count);
  let stopped = null;
  const standAt = (piece, t) => stands.find((s) => s.piece === piece && s.from <= t + 1e-9 && (s.until === null || t < s.until - 1e-9));
  const shows = schedule.showings.filter((s) => s.kind === 'label' || s.kind === 'keyword').sort((a, b) => a.enters - b.enters);
  for (const [n, s] of shows.entries()) {
    // past the work bound, the rest are not placed: said, never passed (work.js)
    if (work.spent()) { stopped = { n, at: s.enters }; break; }
    const keyword = s.kind === 'keyword', def = keyword ? keywords.get(s.id) : labels.get(s.id), of = keyword ? def.on : def.of;
    const span = { from: s.enters, to: s.gone };
    const stand = pieces.has(of) ? standAt(of, s.enters) : null, subject = stand ? stand.box : things.get(of).box;
    // what is on the screen with it: every candidate looked at is counted (work.js), so many labels, stands and ways
    // together end the planner with a note, never an hour of comparisons
    const at = (list, test) => list.filter((x) => { work.tick(); return test(x); });
    const blockers = [
      ...at(callouts, (c) => c.placed && during(span, { from: c.enters, to: c.gone })).map((c) => ({ box: c.plate, what: `label ${quoted(c.id)}` })),
      ...at(stands, (st) => during(span, { from: st.from, to: st.until })).map((st) => ({ box: st.box, what: `${quoted(st.piece)} standing at ${quoted(st.stop)}` })),
      ...at(corridors, (c) => during(span, c)).map((c) => ({ box: c.box, what: c.what }))];
    const order = keyword ? KEYWORD_ORDER : LABEL_ORDER, places = [];
    for (let k = 0; k <= CHOREOGRAPHY.calloutSteps.value; k += 1) for (const side of order) places.push({ side, step: k, d: CHOREOGRAPHY.calloutGap.value + k * CHOREOGRAPHY.calloutStep.value });
    const skip = after.get(`${s.id}@${s.enters}`) ?? -1;
    const test = (p) => {
      const box = placeOn(subject, def.size, p.side, p.d), plate = [box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin];
      const inRoom = plate[0] >= room[0] - 1e-9 && plate[1] >= room[1] - 1e-9 && plate[2] <= room[2] + 1e-9 && plate[3] <= room[3] + 1e-9;
      const near = [...fixed.meeting(plate), ...blockers.filter((b) => { work.tick(); return meets(b.box, plate); })];
      const hits = near.filter((b) => meets(b.box, plate));
      return { box, plate, inRoom, hits, cost: hits.reduce((a, b) => a + overlapArea(b.box, plate), 0) + (inRoom ? 0 : 1e6) };
    };
    let chosen = null, index = -1;
    for (let i = skip + 1; i < places.length && !chosen; i += 1) { const t = test(places[i]); if (t.inRoom && !t.hits.length) { chosen = t; index = i; } }
    let why;
    if (chosen) why = `${places[index].side} ${quoted(of)}${places[index].step ? ` at ${places[index].d} px` : ''}: the first place clear${index > 0 ? ` (${index} tried before it)` : ''}`;
    else {
      const tried = places.map((p, i) => ({ ...test(p), i })).filter((t) => t.i > skip), best = tried.reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a), tried[0] ?? { ...test(places[0]), i: 0 });
      chosen = best; index = best.i;
      const blockedBy = order.map((side) => { const t = test({ side, d: CHOREOGRAPHY.calloutGap.value }); return `${side} ${t.hits[0]?.what ?? 'the safe area\'s edge'}`; }).join(', ');
      why = `no clear place: ${places[index].side} at ${places[index].d} px overlaps least`;
      const reach = CHOREOGRAPHY.calloutGap.value + CHOREOGRAPHY.calloutSteps.value * CHOREOGRAPHY.calloutStep.value;
      findings.push(finding('callout', s.id, 'warn', `${keyword ? 'key word' : 'label'} ${quoted(s.id)} has no clear place within ${reach} px of ${quoted(of)}: ${blockedBy}`, `a shorter ${keyword ? 'key word' : 'label'}, or move what is in the way`));
    }
    const box = chosen.box.map(r4), plate = chosen.plate.map(r4);
    callouts.push({ id: s.id, of, role: keyword ? 'keyword' : 'label', text: s.text, box, plate, pointer: keyword ? null : pointerOf(plate, subject), side: places[index].side, step: places[index].step, place: index,
      enters: s.enters, whole: s.whole, leaves: s.leaves, gone: s.gone, struck: s.struck ?? null, owner: stand ? of : null, anchor: stand ? stand.box : null, placed: true, clear: chosen.inRoom && !chosen.hits.length, why });
    if (stand) {
      const rides = schedule.movers.filter((m) => m.pieces.includes(of) && during(span, { from: m.leaves, to: m.still }));
      if (rides.length) findings.push(finding('callout', s.id, 'note', `${quoted(s.id)} is shown while ${quoted(of)} travels (${rides[0].leaves.toFixed(2)} s): it is placed at its stand at ${quoted(stand.stop)} and rides along; along the way only the drawn check judges it`, 'hide it before the piece goes, if it must be judged here'));
    }
  }
  if (stopped) {
    // every label asked for is in the plan: the ones not placed say so (placed: false), and the stop is a warning
    for (const s of shows.slice(stopped.n)) {
      const keyword = s.kind === 'keyword', def = keyword ? keywords.get(s.id) : labels.get(s.id);
      callouts.push({ id: s.id, of: keyword ? def.on : def.of, role: keyword ? 'keyword' : 'label', text: s.text, box: null, plate: null, pointer: null, side: null, step: null, place: null,
        enters: s.enters, whole: s.whole, leaves: s.leaves, gone: s.gone, struck: s.struck ?? null, owner: null, anchor: null, placed: false, clear: false, why: 'not placed: the planner reached its work bound first' });
    }
    findings.push(finding('callout', null, 'warn', `callout stopped after ${work.used} comparisons (the most a planner makes, CHOREOGRAPHY.mostPairs: ${CHOREOGRAPHY.mostPairs.value}): ${stopped.n} of ${shows.length} labels placed; the labels entering from ${stopped.at.toFixed(2)} s on not placed — not passed`, 'plan fewer labels at once'));
  }
  return { callouts, findings };
}
