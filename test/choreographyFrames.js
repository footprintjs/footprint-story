// Drawn records for the choreography tests, as plain data: the shape a recording canvas fills (design §3). Nothing
// here comes from a film: every scene is a hero, stops, routes and labels made up for the case it tests.
import { checkChoreography } from '../choreography.js';

export const HOME = Object.freeze({ z: 1, tx: 0, ty: 0 });
/** A named mark: alpha 1, a path, its sig its name's (so it changes only when a test changes it). */
export const mark = (id, role, box, extra = {}) => ({ id, owner: null, role, box, alpha: 1, kind: 'path', sig: `${id.replace(/[^\x21-\x7e]/g, '_')}-sig`, ...extra });
/** A mark drawn outside any mark. */
export const unowned = (box, extra = {}) => ({ id: null, owner: null, role: null, box, alpha: 1, kind: 'path', sig: 'loose-sig', ...extra });
/** Frames from `from` to `to` seconds at `rate` a second (whole frame numbers, so 10.0 and 11.0 fall on frames), each frame's marks from `at(t)`. */
export function film({ from, to, rate = 30, view = HOME }, at) {
  const out = [];
  for (let k = Math.round(from * rate); k <= Math.round(to * rate); k += 1) { const t = k / rate; out.push({ t, view: typeof view === 'function' ? view(t) : view, marks: at(t).filter(Boolean) }); }
  return out;
}
/** A value going from `a` to `b` between t0 and t1, held either side. */
export const ramp = (t, t0, t1, a, b) => (t <= t0 ? a : t >= t1 ? b : a + (b - a) * (t - t0) / (t1 - t0));
/** The hero of case 1: 140 × 100 px, moving 150 px right over 10.0–11.0 s (5 px a frame at 30 a second, 7.5 at 20). */
export const hero = (t, extra = {}) => { const x = ramp(t, 10, 11, 0, 150); return mark('hero', 'hero', [100 + x, 400, 240 + x, 500], extra); };
/** A finding as the case table writes it: its message, then " · fix: " and its fix. */
export const said = (f) => `${f.message} · fix: ${f.fix}`;
/** The check's findings and not-run reason for one critic. */
export function check(critic, input) {
  const r = checkChoreography(input);
  return { findings: r.findings.filter((f) => f.critic === critic), notRun: r.notRun.find((n) => n.critic === critic)?.message ?? null, measures: r.measures[critic], all: r };
}
