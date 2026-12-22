/**
 * Shooting: the shots as one camera over time, each held view reached by a cut or a flight that starts from exactly where the
 * camera is. The views, the flights and their pace are the shot door's (src/shot/); this only puts them end to end.
 *
 * Two rules of its own. A shot that names no `from` takes the first view, from the front round, in which its subject is
 * clear. And the floor is solid: a view from below stands as low as the floor lets it (a fix the check asks for).
 */
import { minJerk } from '../timing/minJerk.js';
import { frameOf } from '../shot/camera.js';
import { planCameraMove, sampleCameraMove } from '../shot/move.js';
import { placeAt } from './moves.js';
import { faultsAt, namedBy } from './seen.js';
import { sceneAt } from './things.js';

/** `drift` is how far a held shot creeps, as a share of its distance, over the whole hold; `floor` how high the eye stays, as
 *  a share of the distance. `views` are tried in this order when a shot names none. Starting choices, ours. */
export const SHOOTING = Object.freeze({ drift: 0.08, slide: 0.05, floor: 0.02, views: Object.freeze(['front', 'front-left', 'front-right', 'front high', 'front-left high', 'front-right high', 'left', 'right']) });

const wordsOfShot = (s, from) => ({ on: s.on, from, size: s.size, lens: s.lens, ...(s.place === undefined ? {} : { place: s.place }), ...(s.focus ? { focus: s.focus } : {}), ...(s.blur === undefined ? {} : { blur: s.blur }) });
export const eyeHeight = (c) => c.target[1] + c.distance * Math.sin(c.elevation);

const bodyOf = (name) => name.replace(/\.face$/, '');

/** When what a shot is on has come to rest in it: the end of the last travel that starts before the next view. */
export const restsAt = (moves, on, from, until) => on.reduce((t, name) => moves[bodyOf(name)].places.reduce((n, m) => (m.at < until ? Math.max(n, m.at + m.seconds) : n), t), from);

/** The view of a shot: {camera, from}. WHY framed where its subject comes to rest: a held camera waits where the action
 *  arrives, so a body walks into the picture and not out of it. One that follows is framed where the subject is as it lands. */
function viewOf3d(plan, s, landed, raise, until) {
  const when = s.follow ? landed : Math.min(until, restsAt(plan.moves, s.on, landed, until));
  const scene = sceneAt(plan, plan.moves, when, namedBy(s)), frame = (from) => frameOf(wordsOfShot(s, from), scene);
  let from = s.from, camera = null;
  if (s.chosen) {
    const tried = SHOOTING.views.map((v) => { const c = frame(v); return { from: v, camera: c, faults: faultsAt(plan, s, c, when).length }; });
    ({ from, camera } = tried.find((v) => !v.faults) ?? tried.reduce((a, b) => (b.faults < a.faults ? b : a)));
  }
  camera ??= frame(from);
  if (raise) camera = { ...camera, elevation: Math.max(camera.elevation, Math.asin(Math.max(-1, Math.min(1, (SHOOTING.floor * camera.distance - camera.target[1]) / camera.distance)))) };
  return { from, camera };
}

/** A held camera creeping at t: in or out along its look, or to a side, from rest to rest. */
function driftedAt(segment, t) {
  const { camera, drift, landed, until } = segment;
  if (!drift || until <= landed) return camera;
  const u = minJerk((t - landed) / (until - landed)), k = SHOOTING.drift * u;
  if (drift === 'in' || drift === 'out') { const by = drift === 'in' ? 1 - k : 1 + k; return { ...camera, distance: camera.distance * by, focus: (camera.focus ?? camera.distance) * by }; }
  const side = (drift === 'right' ? 1 : -1) * SHOOTING.slide * u * camera.distance;
  return { ...camera, target: [camera.target[0] + side * Math.cos(camera.azimuth), camera.target[1], camera.target[2] - side * Math.sin(camera.azimuth)] };
}

/** How far the named thing has come from a moment to t. */
const goneBy = (moves, name, from, t) => { const a = placeAt(moves[name], from).way, b = placeAt(moves[name], t).way; return b.map((v, i) => v - a[i]); };
const shifted = (camera, by, share = 1) => ({ ...camera, target: camera.target.map((v, i) => v + share * by[i]) });

/** The camera at t: flying, or held with its creep, and carried along with what it follows. WHY a flight is carried at both
 *  ends: one that leaves a moving thing lets go of it as it goes, and one that lands on a moving thing is taken up by it, so
 *  the camera has no sudden start and its subject stays in sight. */
export function cameraAt(segments, moves, t) {
  let now = segments[0];
  for (const s of segments) { if (s.at > t) break; now = s; }
  if (now.move && t < now.landed) {
    const { camera, progress } = sampleCameraMove(now.move, t - now.at);
    const left = now.leaves ? shifted(camera, goneBy(moves, now.leaves, now.at, t), 1 - progress) : camera;
    return now.follow ? shifted(left, goneBy(moves, now.follow, now.landed, t), progress) : left;
  }
  const camera = driftedAt(now, Math.min(t, now.until));
  return now.follow ? shifted(camera, goneBy(moves, now.follow, now.landed, t)) : camera;
}

/** A flight as the eye judges it: the planned move, or, when it is carried, its path beside what it follows, which then stands
 *  still where it lands. WHY beside it: a camera that keeps up with a runner does not rush past anything it is looking at. */
export function pathOf(segments, moves, s, rate = 12) {
  if (!s.follow && !s.leaves) return s.move;
  const n = Math.max(2, Math.ceil(s.move.seconds * rate));
  return { samples: Array.from({ length: n + 1 }, (_, i) => {
    // the last look is a hair before it lands, so it is the flight's and not the hold's
    const t = i === n ? s.landed - 1e-6 : s.at + (s.move.seconds * i) / n, camera = cameraAt(segments, moves, t);
    return { t: t - s.at, progress: sampleCameraMove(s.move, t - s.at).progress, camera: s.follow ? shifted(camera, goneBy(moves, s.follow, s.landed, t), -1) : camera };
  }) };
}

/** The shots as segments, end to end: [{at, landed, until, do, on, from, camera, move, drift, follow, leaves, reason}]. `fixes` are what a check asked for. */
export function planShooting(plan, fixes = []) {
  const segments = [];
  plan.shots.forEach((s, i) => {
    const until = plan.shots[i + 1]?.at ?? plan.seconds, mine = fixes.filter((x) => x.shot === i), raise = mine.some((x) => x.do === 'raise'), squeeze = mine.find((x) => x.do === 'seconds'), cut = mine.some((x) => x.do === 'cut');
    const base = { at: s.at, until, on: s.on, drift: s.drift, follow: s.follow ? bodyOf(s.on[0]) : null, leaves: segments.at(-1)?.follow ?? null };
    if (s.do === 'fly' && !cut) {
      const from = cameraAt(segments, plan.moves, s.at), seconds = squeeze?.to ?? s.seconds;
      const fly = (landed) => { const view = viewOf3d(plan, s, landed, raise, until); return { ...view, move: planCameraMove({ do: 'fly', from, to: view.camera, who: `shot ${i + 1}`, ...(seconds ? { seconds } : {}) }) }; };
      // framed where things stand when it lands, and when that is depends on the flight: one more look settles it
      let shot = fly(s.at + (seconds ?? 1.5));
      if (shot.move.kind !== 'cut') shot = fly(s.at + shot.move.seconds);
      if (shot.move.kind !== 'cut') { segments.push({ ...base, do: 'fly', from: shot.from, landed: +(s.at + shot.move.seconds).toFixed(4), camera: shot.move.to, move: shot.move, reason: shot.move.reason }); return; }
      const view = viewOf3d(plan, s, s.at, raise, until);
      segments.push({ ...base, do: 'cut', from: view.from, landed: s.at, camera: view.camera, move: null, reason: shot.move.reason });
      return;
    }
    const { from, camera } = viewOf3d(plan, s, s.at, raise, until);
    segments.push({ ...base, do: 'cut', from, landed: s.at, camera, move: null, reason: cut ? mine.find((x) => x.do === 'cut').why : i ? 'do: \'cut\', as asked' : 'the first view' });
  });
  return segments;
}
