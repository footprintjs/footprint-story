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
 * from it, so it may lie over that mark (case 12) — never over a device. The nearest clear side moves the plate a whole
 * pixel at a time until it lies over nothing it must keep clear of, inside the safe area (nearest.js).
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, seen, safeOf } from './critic.js';
import { coveredShare, overlapDepth, grow, pastSafe } from '../boxes.js';
import { nearestSide } from '../nearest.js';
import { pct, px, quoted } from '../words.js';

const LABELS = Object.freeze(['label', 'keyword']);
/** What a label's plate keeps clear of (design §4, R2: its rule names devices, the hero and other labels; its inputs stops and the legend). */
const KEEP_CLEAR = Object.freeze(['device', 'hero', 'stop', 'legend']);
const TOWARD = Object.freeze({ left: 'right', top: 'down', right: 'left', bottom: 'up' });

export const labelsClear = defineCritic({
  name: 'labels-clear',
  limit: CHOREOGRAPHY.leastGap.value,
  idle: 'no label or key word is drawn',
  measure({ drawn: frames, plan }) {
    const margin = CHOREOGRAPHY.plateMargin.value, least = CHOREOGRAPHY.labelAlpha.value, safe = safeOf(plan);
    const rides = new Map((plan.keywords ?? []).filter((k) => k.rides !== undefined).map((k) => [k.id, k.rides]));
    const worst = new Map();
    let labelled = 0;
    const keep = (key, entry, frame) => { const was = worst.get(key); if (!was || entry.value > was.entry.value) worst.set(key, { entry, frame }); };
    /** What label `m` keeps clear of in frame `f`, and whether a plate at `box` does. */
    const scene = (f) => {
      const blockers = f.marks.filter((b) => b.id !== null && KEEP_CLEAR.includes(b.role) && seen(b));
      const plates = f.marks.filter((l) => l.id !== null && LABELS.includes(l.role) && l.alpha >= least).map((l) => ({ m: l, plate: grow(l.box, margin) }));
      const clearFor = (m) => (box) => blockers.every((b) => (b.id === rides.get(m.id) && b.role !== 'device') || coveredShare(box, b.box) === 0) && plates.every((p) => p.m === m || overlapDepth(box, p.plate) === 0);
      return { blockers, plates, clearFor };
    };
    for (const f of frames) {
      if (f.marks.some((m) => m.id !== null && LABELS.includes(m.role))) labelled += 1;
      const { blockers, plates } = scene(f);
      for (const [i, { m, plate }] of plates.entries()) {
        for (const b of blockers) {
          if (b.id === rides.get(m.id) && b.role !== 'device') continue;   // a key word over the mark it rides with
          const share = coveredShare(plate, b.box);
          if (share > 0) keep(`${m.id}\u0000${b.id}`, { who: m.id, value: share, basis: { over: b.id, role: b.role, at: f.t } }, f);
        }
        for (const { m: other, plate: theirs } of plates.slice(i + 1)) {
          const depth = overlapDepth(plate, theirs);
          if (depth > 0) keep(`${m.id}\u0000${other.id}`, { who: m.id, value: depth, basis: { over: other.id, role: other.role, at: f.t } }, f);
        }
        const past = pastSafe(plate, safe);
        if (past.by > 0) keep(`${m.id}\u0000#safe`, { who: m.id, value: past.by, basis: { over: null, role: null, edge: past.edge, at: f.t, side: TOWARD[past.edge], by: Math.ceil(past.by - 1e-9) } }, f);
      }
    }
    if (!labelled) return null;
    // the fix is worked out once per finding, at the frame where it lies over most (nearest.js tries every pixel)
    const out = [...worst.values()].map(({ entry, frame }) => {
      if (entry.basis.over === null) return entry;
      const { clearFor } = scene(frame), m = frame.marks.find((x) => x.id === entry.who);
      return { ...entry, basis: { ...entry.basis, ...(nearestSide(grow(m.box, margin), clearFor(m), safe) ?? { side: null, by: null }) } };
    });
    // a record whose labels lie over nothing still says it judged them (a label under 0.3 alpha is not yet one: case 13)
    return out.length ? out : [{ who: null, value: 0, basis: { over: null, role: null, frames: labelled } }];
  },
  finding(value, who, basis) {
    if (!(value > CHOREOGRAPHY.leastGap.value) || who === null) return null;
    const side = basis.side ? `move it ${basis.by} px ${basis.side}, the nearest clear side` : 'no side is clear inside the safe area: make it smaller, or move what it lies over';
    if (basis.over === null) return warn(`label ${quoted(who)} sits ${px(value)} px past the safe area's ${basis.edge} edge`, `move it ${basis.by} px ${basis.side}, inside the safe area`);
    if (LABELS.includes(basis.role)) return warn(`label ${quoted(who)} over label ${quoted(basis.over)}: their plates overlap by ${Math.ceil(value - 1e-9)} px (each keeps ${CHOREOGRAPHY.plateMargin.value} px round it)`, side.replace('move it', `move ${quoted(who)}`));
    return warn(`label ${quoted(who)} lies over ${basis.role} ${quoted(basis.over)} (${pct(value)} % of the plate)`, `place it as a callout (callout: true), or ${side}`);
  },
});
