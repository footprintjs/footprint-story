/**
 * R6 · `home-frame`: one home framing holds every stop inside the safe area, and the camera keeps its grammar — an
 * overview leaves home only on a named moment; a drill-down starts at home, and every push-in pulls back to it.
 *
 *   measure → per stop {who: the stop, value: px past the safe area under home, basis: {check: 'stop', edge, zoom}}
 *             (zoom: the home zoom about the safe area's centre that keeps every stop inside, rounded down), and per
 *             stretch of frames away from home {who: 'camera', value, basis: {check: 'away', film, from, to, …}} — for an
 *             overview, how many of its frames lie in no named moment (`first`: the first of them); for a drill-down, 1
 *             when the stretch starts the record or never comes back (`start`, `back`), else 0
 *   finding → "stop \"S7\" sits 36 px past the safe area's right edge under \"home\"" · fix "home {z: 0.59, tx: 800,
 *             ty: 370} keeps every stop inside" (the whole view, checked as printed); "the camera leaves \"home\" at 52.0 s on no named moment (an overview)" · fix "name the
 *             moment, or stay"
 *
 * Needs framings.home (a view {z, tx, ty}). A stop's place is read in the world from every frame it is seen in (frame
 * boxes through that frame's view), then put on the frame under home. A frame is at home when its view puts each corner
 * of the frame within CHOREOGRAPHY.moving (0.2 px) of where home puts it — the drift under which nothing reads as
 * moving. The film is an overview unless the plan says `film: 'drill-down'`; its named moments are `plan.moments`
 * ([{at, until, why}]): the camera may be away from home from `at` to `until`.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, note, seen, safeOf } from './critic.js';
import { toWorld, toFrame, pastSafe } from '../boxes.js';
import { moment, down, quoted } from '../words.js';

/** Whether a view is home's: every corner of the frame lands within 0.2 px of where home puts it. */
function atHome(view, home) {
  const [w, h] = CHOREOGRAPHY.frame.value;
  return [[0, 0], [w, 0], [w, h], [0, h]].every(([x, y]) => {
    const wx = (x - view.tx) / view.z, wy = (y - view.ty) / view.z;
    return Math.hypot(wx * home.z + home.tx - x, wy * home.z + home.ty - y) <= CHOREOGRAPHY.moving.value;
  });
}

/** The zoom about the safe area's centre (as home sees it) that keeps every world box inside the safe area: at most home's. */
function keepingZoom(boxes, home, safe) {
  const sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2], c = [(sc[0] - home.tx) / home.z, (sc[1] - home.ty) / home.z];
  let z = home.z;
  for (const b of boxes) for (const [axis, lo, hi] of [[0, 0, 2], [1, 1, 3]]) {
    if (b[hi] > c[axis]) z = Math.min(z, (safe[hi] - sc[axis]) / (b[hi] - c[axis]));
    if (b[lo] < c[axis]) z = Math.min(z, (sc[axis] - safe[lo]) / (c[axis] - b[lo]));
  }
  return z;
}

/**
 * The home view the fix prints, {z, tx, ty}: the keeping zoom rounded down to a hundredth, about the same centre, its
 * offsets to a hundredth — then checked as printed, every stop put on the frame under it inside the safe area, and
 * stepped down a hundredth until it is (a rounded offset can tip a stop on the edge over it). null when no zoom from a
 * hundredth up keeps them. WHY the whole view: a zoom alone, with home's own offsets, zooms about the frame's corner and
 * moves the stops — the fix would not clear its finding.
 */
function keepingView(boxes, home, safe, zoom) {
  const sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2], c = [(sc[0] - home.tx) / home.z, (sc[1] - home.ty) / home.z];
  const r2 = (v) => Number(v.toFixed(2));
  for (let z = Number(down(zoom)); z >= 0.01 - 1e-12; z = r2(z - 0.01)) {
    const view = { z, tx: r2(sc[0] - c[0] * z), ty: r2(sc[1] - c[1] * z) };
    if (boxes.every((b) => !(pastSafe(toFrame(b, view), safe).by > 0))) return view;
  }
  return null;
}

export const homeFrame = defineCritic({
  name: 'home-frame',
  limit: 0,
  idle: 'there is no home framing (framings.home: {z, tx, ty})',
  measure({ drawn: frames, plan, framings }) {
    const home = framings.home;
    if (!home) return null;
    const safe = safeOf(plan), out = [];
    // stops: every place each was seen, put on the frame under home
    const stops = new Map();
    for (const f of frames) for (const m of f.marks) if (m.role === 'stop' && seen(m)) (stops.get(m.id) ?? stops.set(m.id, []).get(m.id)).push(toWorld(m.box, f.view));
    const all = [...stops.values()].flat(), zoom = keepingZoom(all, home, safe);
    let view;   // worked out once, when some stop is past the safe area
    for (const [id, places] of stops) {
      let worst = { by: 0, edge: null };
      for (const w of places) { const p = pastSafe(toFrame(w, home), safe); if (p.by > worst.by) worst = p; }
      if (worst.by > 0 && view === undefined) view = keepingView(all, home, safe, zoom);
      out.push({ who: id, value: worst.by, basis: { check: 'stop', edge: worst.edge, zoom, view: worst.by > 0 ? view : null } });
    }
    // the camera's grammar: each stretch of frames away from home
    const film = plan.film ?? 'overview', moments = plan.moments ?? [];
    for (let k = 0; k < frames.length;) {
      if (atHome(frames[k].view, home)) { k += 1; continue; }
      let end = k;
      while (end + 1 < frames.length && !atHome(frames[end + 1].view, home)) end += 1;
      const from = frames[k].t, to = frames[end].t, start = k === 0, back = end + 1 < frames.length;
      if (film === 'overview') {
        const loose = frames.slice(k, end + 1).filter((f) => !moments.some((m) => f.t >= m.at - 1e-9 && f.t <= m.until + 1e-9));
        out.push({ who: 'camera', value: loose.length, basis: { check: 'away', film, from, to, first: loose[0]?.t ?? null } });
      } else {
        out.push({ who: 'camera', value: start || !back ? 1 : 0, basis: { check: 'away', film, from, to, start, back } });
      }
      k = end + 1;
    }
    // the camera was judged but no stop is drawn: the safe area under home holds nothing to check — said, not passed
    if (out.length && !stops.size) out.push({ who: null, value: 0, basis: { check: 'stops' } });
    return out.length ? out : null;
  },
  idleFor({ drawn: frames, framings }) {
    if (!framings.home) return 'there is no home framing (framings.home: {z, tx, ty})';
    return frames.some((f) => f.marks.some((m) => m.role === 'stop' && seen(m))) ? 'nothing to judge' : 'no stop is drawn and the camera never leaves "home", so the home framing has nothing to hold';
  },
  finding(value, who, basis) {
    if (basis.check === 'stops') return note('no stop is drawn, so whether "home" keeps every stop inside the safe area is not checked', 'draw the stops inside owned(…, {role: "stop"})');
    if (!(value > 0)) return null;
    if (basis.check === 'stop') return warn(`stop ${quoted(who)} sits ${Math.round(value)} px past the safe area's ${basis.edge} edge under "home"`,
      basis.view ? `home {z: ${basis.view.z}, tx: ${basis.view.tx}, ty: ${basis.view.ty}} keeps every stop inside` : 'no home view from zoom 0.01 up keeps every stop inside the safe area: narrow what home must show');
    if (basis.film === 'overview') return warn(`the camera leaves "home" at ${moment(basis.first)} s on no named moment (an overview)`, 'name the moment (plan.moments: [{at, until, why}]), or stay');
    if (basis.start) return warn(`the camera starts away from "home" (a drill-down pushes in from home)`, 'start on "home", then push in');
    return warn(`the camera does not pull back to "home" after ${moment(basis.from)} s (a drill-down)`, 'end the push-in back on "home"');
  },
});
