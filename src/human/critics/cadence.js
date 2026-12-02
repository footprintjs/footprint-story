/**
 * The `cadence` critic (0.41.0): a walk's steps a minute against what people measure (90 to 140 for adults over the pace
 * words). WHY a note and not a warning: the cadence comes from the leg by the laws (v / step, each ∝ √L), so a body drawn
 * small walks with a small body's quick steps — right for a child, wrong for an adult drawn small. A rig's height is its
 * WORLD size (the package's 200 px a metre: humanRig({height: 350}) is 1.75 m), and this note says so when the cadence
 * leaves the adult range, with a fix that was checked against the gait: a pace that brings it back, or the height.
 */
import { round } from '../models/options.js';
import { isRecord } from '../read.js';
import { gaitOf, PACE_FROUDE } from '../../body/steps.js';

/** Adults' measured cadence over slow to fast walking, steps a minute (the range the design pins, §9). */
export const CADENCE_RANGE = Object.freeze([90, 140]);

export const cadence = Object.freeze({
  name: 'cadence',
  limit: 0,
  measure(track) {
    const b = track.plan?.basis;
    if (!isRecord(b) || typeof b.perMinute !== 'number' || track.plan.kind !== 'walk') return null;
    const [lo, hi] = CADENCE_RANGE, n = b.perMinute;
    return { value: Math.max(lo - n, n - hi, 0), basis: { perMinute: n, legLength: b.legLength, height: round(b.legLength / 0.53, 0) } };
  },
  finding(value, who, basis, track) {
    if (!(value > 0)) return null;
    const fast = basis.perMinute > CADENCE_RANGE[1], rig = track?.plan?.rig;
    // a pace word that brings the cadence back into the range, checked by the gait itself
    let pace = null;
    if (rig) for (const w of fast ? ['stroll', 'walk'] : ['brisk', 'walk']) { const n = gaitOf(rig, { pace: w }).perMinute; if (n >= CADENCE_RANGE[0] && n <= CADENCE_RANGE[1] && PACE_FROUDE[w] !== track.plan.basis.froude) { pace = w; break; } }
    const height = `its height is world size (200 px a metre): ${basis.height} px is ${round(basis.height / 200, 2)} m`;
    return { level: 'note', message: `${who}: it walks ${Math.round(basis.perMinute)} steps a minute, ${fast ? 'quicker' : 'slower'} than the ${CADENCE_RANGE[0]} to ${CADENCE_RANGE[1]} adults measure — ${fast ? 'a small body' : 'a large body'}'s steps`,
      fix: `${pace ? `pace: '${pace}'; or ` : ''}if it is ${fast ? 'an adult drawn small' : 'not a giant'}, hand in its rig at its world height (humanRig({height: 350}) for 1.75 m) — ${height}${fast ? '; a child steps this quickly' : ''}` };
  },
});
