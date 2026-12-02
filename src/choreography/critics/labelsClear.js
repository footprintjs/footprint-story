/**
 * R2 · `labels-clear`: a label's plate keeps clear of devices, the hero, stops, the legend and every other label's plate,
 * and inside the safe area. A label or key word drawn under 0.3 alpha is not yet a label (case 13).
 *
 *   measure → one entry per label and what it lies over, at the frame where it lies over it most:
 *             {who: the label, value: the share of its plate covered (0 to 1) — or, against another label, how deep the
 *              two plates reach into each other in px — basis: {over, role, at, side, by, depth?}}
 *             and one per label whose plate reaches past the safe area: {value: px past, basis: {edge, at, side, by}}
 *   finding → "label \"L\" lies over device \"D\" (38 % of the plate)" · fix "place it as a callout (callout: true), or
 *             move it 46 px up, the nearest clear side"; "label \"L1\" over label \"L2\": their plates overlap by 8 px …"
 *
 * The plate is the label's drawn box grown by CHOREOGRAPHY.plateMargin on every side; plates may touch (the least gap
 * is 0) but not overlap. A key word the plan says rides with a mark (`keywords: [{id, rides}]`) has no pointer and grows
 * from it, so it may lie over that mark (case 12) — never over a device. The nearest clear side is the least whole-pixel
 * move that leaves the plate over nothing it must keep clear of, inside the safe area, found from the edges (nearest.js).
 * Pairs are found through a box index (index.js), so a frame costs n log n plus the pairs that meet; at most
 * CHOREOGRAPHY.mostFindings are kept whole, the rest counted in one closing entry, their fixes not worked out.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, keeper, warn, seen, safeOf, namer, PAIR } from './critic.js';
import { coveredShare, overlapDepth, grow, pastSafe, boxDiff } from '../boxes.js';
import { nearestSide } from '../nearest.js';
import { boxIndex } from '../index.js';
import { workBound } from '../work.js';
import { pct, px, moment, quoted } from '../words.js';

const LABELS = Object.freeze(['label', 'keyword']);
/** What a label's plate keeps clear of (design §4, R2: its rule names devices, the hero and other labels; its inputs stops and the legend). */
const KEEP_CLEAR = Object.freeze(['device', 'hero', 'stop', 'legend']);
const TOWARD = Object.freeze({ left: 'right', top: 'down', right: 'left', bottom: 'up' });

export const labelsClear = defineCritic({
  name: 'labels-clear',
  limit: CHOREOGRAPHY.leastGap.value,
  idle: 'no label or key word is drawn',
  measure({ drawn: frames, plan }, { count }) {
    const work = workBound(count), tick = work.tick;
    let halted = null;
    const margin = CHOREOGRAPHY.plateMargin.value, least = CHOREOGRAPHY.labelAlpha.value, safe = safeOf(plan);
    const rides = new Map((plan.keywords ?? []).filter((k) => k.rides !== undefined).map((k) => [k.id, k.rides]));
    const exempt = (label, b) => b.id === rides.get(label.id) && b.role !== 'device';   // a key word over the mark it rides with
    // the worst of each label and what it lies over, and apart (a separate keeper: no name can be taken for it) of each
    // label past the safe area
    const over = keeper((a, b) => a.value > b.value), past = keeper((a, b) => a.value > b.value), number = namer();
    // for each kept pair, the two boxes first seen and whether they ever changed: a fix worked out at one frame clears
    // that frame; when either moves, the fix says so
    const firstBoxes = new Map(), moved = new Set();
    const watch = (key, a, b) => {
      if (!over.isKept(key)) return;
      const was = firstBoxes.get(key);
      if (!was) firstBoxes.set(key, [a, b]); else if (boxDiff(was[0], a) > 0 || boxDiff(was[1], b) > 0) moved.add(key);
    };
    let labelled = 0;
    /** One frame's labels, what they keep clear of, and an index of each (built once a frame). */
    const scenes = new WeakMap();
    const scene = (f) => {
      if (!scenes.has(f)) {
        const blockers = f.marks.filter((b) => b.id !== null && KEEP_CLEAR.includes(b.role) && seen(b));
        const plates = f.marks.filter((l) => l.id !== null && LABELS.includes(l.role) && l.alpha >= least).map((m, i) => ({ m, i, box: grow(m.box, margin) }));
        scenes.set(f, { blockers, plates, blockerIndex: boxIndex(blockers, (b) => b.box, tick), plateIndex: boxIndex(plates, (p) => p.box, tick) });
      }
      return scenes.get(f);
    };
    for (const [k, f] of frames.entries()) {
      // past the work bound, stop before the next frame and say how far it got (work.js)
      if (work.spent()) { halted = work.stopped({ judged: `frames 0 to ${k - 1} of ${frames.length} judged (to ${f.t.toFixed(2)} s)`, unjudged: `the frames from ${f.t.toFixed(2)} s on`, fix: 'check fewer frames at once (sample the record more sparsely), or fewer labels over each other' }); break; }
      if (f.marks.some((m) => m.id !== null && LABELS.includes(m.role))) labelled += 1;
      const { plates, blockerIndex, plateIndex } = scene(f);
      for (const { m, i, box: plate } of plates) {
        for (const b of blockerIndex.meeting(plate)) {
          if (exempt(m, b)) continue;
          const key = number(m.id) * PAIR + number(b.id);
          over.offer(key, () => ({ who: m.id, value: coveredShare(plate, b.box), basis: { over: b.id, role: b.role, at: f.t }, frame: f, key }));
          watch(key, m.box, b.box);
        }
        for (const other of plateIndex.meeting(plate)) {
          if (other.i <= i) continue;   // each pair once, the first drawn named first
          const key = number(m.id) * PAIR + number(other.m.id);
          over.offer(key, () => ({ who: m.id, value: overlapDepth(plate, other.box), basis: { over: other.m.id, role: other.m.role, at: f.t }, frame: f, key }));
          watch(key, m.box, other.m.box);
        }
        const out = pastSafe(plate, safe);
        if (out.by > 0) past.offer(number(m.id), () => ({ who: m.id, value: out.by, basis: { over: null, role: null, edge: out.edge, at: f.t, side: TOWARD[out.edge], by: Math.ceil(out.by - 1e-9) } }));
      }
    }
    if (!labelled) return null;
    // the fix is worked out once per kept finding, at the frame where it lies over most (nearest.js, from the edges)
    const found = over.entries().map(({ frame, key, ...entry }) => {
      if (work.spent()) return { ...entry, basis: { ...entry.basis, moves: false, side: null, by: null, unworked: true } };
      const { blockerIndex, plateIndex } = scene(frame), m = frame.marks.find((x) => x.id === entry.who), plate = grow(m.box, margin);
      // what it must keep clear of, read from the frame's own indexes: every blocker it is not exempt from, every other plate
      const index = { meeting: (box) => [...blockerIndex.meeting(box).filter((b) => !exempt(m, b)).map((b) => b.box), ...plateIndex.meeting(box).filter((p) => p.m !== m).map((p) => p.box)] };
      return { ...entry, basis: { ...entry.basis, moves: moved.has(key), ...(nearestSide(plate, { index }, safe, tick) ?? { side: null, by: null }) } };
    });
    const all = [...found, ...over.closing(), ...past.entries(), ...past.closing(), ...(halted ? [halted] : [])];
    // a record whose labels lie over nothing still says it judged them (a label under 0.3 alpha is not yet one: case 13)
    return all.length ? all : [{ who: null, value: 0, basis: { over: null, role: null, frames: labelled } }];
  },
  finding(value, who, basis) {
    if (!(value > CHOREOGRAPHY.leastGap.value) || who === null) return null;
    const side = basis.unworked ? 'move it clear (the nearest clear side was not worked out: the critic reached its work bound)'
      : !basis.side ? 'no side is clear inside the safe area: make it smaller, or move what it lies over'
      : basis.moves ? `move it ${basis.by} px ${basis.side}, the nearest clear side where it lies over most (${moment(basis.at)} s) — it moves, so check again` : `move it ${basis.by} px ${basis.side}, the nearest clear side`;
    if (basis.over === null) return warn(`label ${quoted(who)} sits ${px(value)} px past the safe area's ${basis.edge} edge`, `move it ${basis.by} px ${basis.side}, inside the safe area`);
    if (LABELS.includes(basis.role)) return warn(`label ${quoted(who)} over label ${quoted(basis.over)}: their plates overlap by ${Math.ceil(value - 1e-9)} px (each keeps ${CHOREOGRAPHY.plateMargin.value} px round it)`, side.replace('move it', `move ${quoted(who)}`));
    return warn(`label ${quoted(who)} lies over ${basis.role} ${quoted(basis.over)} (${pct(value)} % of the plate)`, `place it as a callout (callout: true), or ${side}`);
  },
});
