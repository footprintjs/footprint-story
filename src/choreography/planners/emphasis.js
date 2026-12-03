/**
 * `emphasise` (design §4 R7, R8, §9): the numbers of emphasis, each with its why, and each route's stroke.
 *
 *   emphasisOf({intent, kit, schedule, routes, framings}) → {emphasis, routes, findings}
 *     emphasis: {kind: 'spring', role, zeta, hz, settles} for each role the plan moves or fades;
 *               {kind: 'hero-size', piece, width, needs} for each hero under home;
 *               {kind: 'keyword', id, text, enters, whole, leaves, needs} for each key word's showing;
 *               {kind: 'change', piece, stop, out, struck, in, reads: [{label, whole, until, needs}]} for each change;
 *               {kind: 'spot', on, enters, whole, leaves, gone, share} for each spot (StoryReel's spotlight, share 0.35)
 *     routes:   the routes with each stroke at least CHOREOGRAPHY.stroke px at 1080p under the least zoom it is seen at
 */
import { CHOREOGRAPHY, SPRING_ROLES } from '../numbers.js';
import { settleOf, readingNeed } from './time.js';
import { quoted, span, need as needText } from '../words.js';

/** StoryReel's spotlight share for the trial's 35 % (design §4 R7: no new effect). */
export const SPOT_SHARE = 0.35;
const t2 = (t) => t.toFixed(2);

export function emphasisOf({ intent, schedule, routes, framings }) {
  const emphasis = [], scale = CHOREOGRAPHY.at1080.value, home = framings.home;
  const roles = [...new Set([...schedule.movers.map((m) => m.spring), ...(schedule.showings.length ? ['text'] : [])])];
  for (const role of ['hero', 'piece', 'device', 'text'].filter((r) => roles.includes(r))) emphasis.push({ kind: 'spring', role, ...SPRING_ROLES[role], settles: settleOf(role), why: role === 'text' ? 'every alpha the plan changes eases on it: whole once within one 8-bit level, an exit in half the time' : `the ${role}'s landing: R1 waits this long after each arrival, then the settle gap` });
  for (const p of intent.pieces.filter((x) => x.role === 'hero')) emphasis.push({ kind: 'hero-size', piece: p.id, width: Number((p.size[0] * home.z * scale).toFixed(4)), needs: CHOREOGRAPHY.heroWidth.value, why: `${p.size[0]} px × home zoom ${home.z} × ${scale} at 1080p` });
  for (const s of schedule.showings.filter((x) => x.kind === 'keyword')) {
    const needs = readingNeed(s.text);
    emphasis.push({ kind: 'keyword', id: s.id, text: s.text, enters: s.enters, whole: s.whole, leaves: s.leaves, needs, why: `the reading law: ${s.text.trim().split(/\s+/).length} word(s), ${needText(needs)} s; ${s.leaves === null ? 'it stays to the end' : `held ${span(s.leaves - s.whole)} s whole`}` });
  }
  for (const c of schedule.changes) {
    const old = schedule.showings.find((s) => s.id === c.from && s.change), fresh = schedule.showings.find((s) => s.id === c.to && s.change);
    emphasis.push({ kind: 'change', piece: c.piece, stop: c.stop, out: c.out, struck: c.struck, in: c.in, done: fresh.gone,
      reads: [{ label: c.from, whole: old.whole, until: c.struck, needs: readingNeed(old.text) }, { label: c.to, whole: fresh.whole, until: fresh.leaves, needs: readingNeed(fresh.text) }],
      why: `the one named exception to one word a stop: ${quoted(old.text)} reads ${span(c.struck - old.whole)} s whole before it is struck at ${t2(c.struck)} s, ${quoted(fresh.text)} ${span(fresh.leaves - fresh.whole)} s before it is taken in` });
  }
  for (const s of schedule.showings.filter((x) => x.kind === 'spot')) emphasis.push({ kind: 'spot', on: s.on, enters: s.enters, whole: s.whole, leaves: s.leaves, gone: s.gone, share: SPOT_SHARE, why: `StoryReel's spotlight, the rest at ${SPOT_SHARE * 100} % of its contrast` });
  const least = Math.min(...Object.values(framings).map((v) => v.z)), needWidth = CHOREOGRAPHY.stroke.value / (scale * least);
  const out = routes.map((r) => (r.width >= needWidth - 1e-9 ? r : { ...r, width: Math.ceil(needWidth * 10 - 1e-9) / 10, why: `${r.why}; stroke widened to ${(Math.ceil(needWidth * 10 - 1e-9) / 10).toFixed(1)} so it is ${CHOREOGRAPHY.stroke.value} px at 1080p at zoom ${least}` }));
  return { emphasis, routes: out, findings: [] };
}
