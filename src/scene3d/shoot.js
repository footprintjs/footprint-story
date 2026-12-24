/**
 * Shooting: the shots as one camera over time, each held view reached by a cut or a flight that starts from exactly where the
 * camera is. The views, the flights and their pace are the shot door's (src/shot/); this only puts them end to end.
 *
 * A shot that names no `from` takes the first view, from the front round, in which its subject is clear. One that cannot be as
 * it was asked is put right (mend.js) before the next is planned, because the next starts from where this one leaves the camera.
 */
import { minJerk } from '../timing/minJerk.js';
import { shotCamera } from '../shot/camera.js';
import { orRefuse, readAll } from '../shot/fields.js';
import { dot, refocused } from '../shot/lens.js';
import { planCameraMove, sampleCameraMove } from '../shot/move.js';
import { readScene } from '../shot/scene.js';
import { FLOOR, mendFor, raised } from './mend.js';
import { faultsAt } from './seen.js';
import { bodyOf, bowOf, faceName, flatOf, sceneAt, wayOf } from './things.js';

/** `drift` is how far a held shot creeps, as a share of its distance, over the whole hold; `floor` how high the eye stays, as
 *  a share of the distance. `views` are tried in this order when a shot names none (viewsFor). Starting choices, ours. */
export const SHOOTING = Object.freeze({ drift: 0.08, slide: 0.05, floor: FLOOR, views: Object.freeze(['front', 'front-left', 'front-right', 'front high', 'front-left high', 'front-right high', 'left', 'right']) });

const DEG = Math.PI / 180;
const wordsOfShot = (s, from) => ({ on: s.on, from, size: s.size, lens: s.lens, ...(s.place === undefined ? {} : { place: s.place }), ...(s.focus ? { focus: s.focus } : {}), ...(s.blur === undefined ? {} : { blur: s.blur }) });
/** Everything a shot names, its focus too. */
const namedBy = (s) => [...s.on, ...(s.focus && s.focus !== 'all' ? [s.focus] : [])];

/** What a shot's lens is on: what it says, or else all it is on, and then it is sharp at the plane between them; nothing when all of the picture is sharp. */
const lensOn = (s) => (s.focus === 'all' ? [] : s.focus ? [s.focus] : s.on);

/** When what a shot is on has come to rest in it: the end of the last travel that starts before the next view, its own or of what it is on then. */
export const restsAt = (moves, on, from, until) => on.reduce((t, name) => lastRest(moves, bodyOf(name), t, from, until), from);
function lastRest(moves, name, t, from, until) {
  const { places, rides = [] } = moves[name], own = places.reduce((n, m) => (m.at < until ? Math.max(n, m.at + m.seconds) : n), t);
  return rides.reduce((n, r) => (r.from < until && (r.until === null || r.until > from) ? lastRest(moves, r.on, n, Math.max(from, r.from), Math.min(until, r.until ?? until)) : n), own);
}

/** The views tried for a shot that names none: for what lies flat, those from above first, for from the front it is a line. */
const viewsFor = (plan, on) => (flatOf(plan, on) ? [...SHOOTING.views].sort((a, b) => b.endsWith('high') - a.endsWith('high')) : SHOOTING.views);

/** The first view in which a shot's subject is clear, else the one with least wrong: {from, camera}. A view the shot cannot
 *  have (its focus is behind the camera from there) is passed over, and refused only when there is no other. */
function clearView(plan, s, view, when) {
  let best = null, refused = null;
  for (const from of viewsFor(plan, s.on)) {
    const read = view(from);
    if (read.problems.length) { refused ??= read; continue; }
    const faults = faultsAt(plan, s, read.value, when).length;
    if (!faults) return { from, camera: read.value };
    if (!best || faults < best.faults) best = { from, camera: read.value, faults };
  }
  return best ?? orRefuse(refused, '3D scene');
}

/** The view of a shot: {camera, from, framed}, `framed` the moment it is put right for. WHY framed where its subject comes to rest: a held camera waits where the action
 *  arrives, so a body walks into the picture and not out of it. One that follows is framed where the subject is as it lands. */
function viewOf3d(plan, i, landed, raise, until) {
  const s = plan.shots[i], when = s.follow ? landed : Math.min(until, restsAt(plan.moves, s.on, landed, until));
  const scene = readScene(sceneAt(plan, plan.moves, when, namedBy(s), s.on)), view = (from) => readAll((f) => shotCamera(wordsOfShot(s, from), scene, f, `shots[${i}]`));
  // from higher up, what the lens is on is as deep as it is from there; what is behind the camera then leaves the lens as it was
  const lifted = (camera) => { const up = raised(camera), { value } = view({ azimuth: up.azimuth / DEG, elevation: up.elevation / DEG }); return value ? { ...value, azimuth: up.azimuth, elevation: up.elevation } : up; };
  const { from, camera } = s.chosen ? clearView(plan, s, view, when) : { from: s.from, camera: orRefuse(view(s.from), '3D scene') };
  return { from, camera: raise ? lifted(camera) : camera, framed: when };
}

/** A held camera creeping at t: in or out along its look, or to a side, from rest to rest. */
function driftedAt(segment, t) {
  const { camera, drift, landed, until } = segment;
  if (!drift || until <= landed) return camera;
  const u = minJerk((t - landed) / (until - landed)), k = SHOOTING.drift * u;
  if (drift === 'in' || drift === 'out') {
    const by = drift === 'in' ? 1 - k : 1 + k, distance = camera.distance * by;
    // what is sharp stays where it is, so its depth changes by as much as the camera goes, and never to nothing
    return { ...camera, distance, focus: camera.focus === undefined ? distance : refocused(camera.focus, distance - camera.distance) };
  }
  const side = (drift === 'right' ? 1 : -1) * SHOOTING.slide * u * camera.distance;
  return { ...camera, target: [camera.target[0] + side * Math.cos(camera.azimuth), camera.target[1], camera.target[2] - side * Math.sin(camera.azimuth)] };
}

/** How far the named thing has come from a moment to t. */
const goneBy = (scene, name, from, t) => { const a = wayOf(scene, name, from), b = wayOf(scene, name, t); return b.map((v, i) => v - a[i]); };
const shifted = (camera, by, share = 1) => ({ ...camera, target: camera.target.map((v, i) => v + share * by[i]) });

/** Which shot it is at t. */
const nowAt = (segments, t) => { let now = 0; while (now + 1 < segments.length && segments[now + 1].at <= t) now++; return now; };
/** How much of the picture at t is each shot's, [{shot, share}]: one's own while it holds, and in a flight that of the one it leaves too, which held until then: a flight lands before the next begins. */
export function sharesAt(segments, t) {
  const i = nowAt(segments, t), { move, at, landed } = segments[i];
  if (!move || t >= landed) return [{ shot: i, share: 1 }];
  const { progress } = sampleCameraMove(move, t - at);
  return [{ shot: i - 1, share: 1 - progress }, { shot: i, share: progress }];
}

/** The way a camera looks. */
export const wayInto = ({ azimuth, elevation }) => { const c = Math.cos(elevation); return [-c * Math.sin(azimuth), -Math.sin(elevation), -c * Math.cos(azimuth)]; };
/**
 * How much deeper whom a shot's lens is on have taken their heads since a moment, by their own dials. WHY only by those: a lens that is held on someone goes with them as they bow, and stays
 * where it is when they walk away. A camera that goes with that very face has gone as deep itself.
 */
function bowedBy(scene, { focus = [], follow }, from, t, into) {
  return focus.reduce((n, name) => n + (follow === faceName(bodyOf(name)) ? 0 : dot(bowOf(scene, bodyOf(name), from, t), into)), 0) / (focus.length || 1);
}

/** The camera at t: flying, or held with its creep, and carried along with what it follows. `scene` is the plan as far as it is
 *  made: its cast and its moves. WHY a flight is carried at both
 *  ends: one that leaves a moving thing lets go of it as it goes, and one that lands on a moving thing is taken up by it, so
 *  the camera has no sudden start and its subject stays in sight. */
export function cameraAt(segments, scene, t) {
  const i = nowAt(segments, t), camera = placedAt(segments[i], scene, t), into = wayInto(camera);
  // a flight starts from the lens as it was then
  const deeper = sharesAt(segments, t).reduce((n, { shot, share }) => n + share * bowedBy(scene, segments[shot], shot === i ? segments[shot].framed : segments[i].at, t, into), 0);
  return deeper ? { ...camera, focus: refocused(camera.focus, deeper) } : camera;
}

/** That camera with its lens as it was framed. */
function placedAt(now, scene, t) {
  if (now.move && t < now.landed) {
    const { camera, progress } = sampleCameraMove(now.move, t - now.at);
    const left = now.leaves ? shifted(camera, goneBy(scene, now.leaves, now.at, t), 1 - progress) : camera;
    return now.follow ? shifted(left, goneBy(scene, now.follow, now.landed, t), progress) : left;
  }
  const camera = driftedAt(now, Math.min(t, now.until));
  return now.follow ? shifted(camera, goneBy(scene, now.follow, now.landed, t)) : camera;
}

/** A flight as the eye judges it: the planned move, or, when it is carried, its path beside what it follows, which then stands
 *  still where it lands. WHY beside it: a camera that keeps up with a runner does not rush past anything it is looking at. */
export function pathOf(segments, scene, s, rate = 12) {
  if (!s.follow && !s.leaves) return s.move;
  const n = Math.max(2, Math.ceil(s.move.seconds * rate));
  return { samples: Array.from({ length: n + 1 }, (_, i) => {
    // the last look is a hair before it lands, so it is the flight's and not the hold's
    const t = i === n ? s.landed - 1e-6 : s.at + (s.move.seconds * i) / n, camera = cameraAt(segments, scene, t);
    return { t: t - s.at, progress: sampleCameraMove(s.move, t - s.at).progress, camera: s.follow ? shifted(camera, goneBy(scene, s.follow, s.landed, t), -1) : camera };
  }) };
}

/** Shot `i` as a segment, reached from the segments before it, with the fixes it was given. */
function segmentOf(plan, segments, i, fixes) {
  const s = plan.shots[i], until = plan.shots[i + 1]?.at ?? plan.seconds, mine = (what) => fixes.find((x) => x.shot === i && x.do === what), raise = Boolean(mine('raise')), cut = mine('cut');
  const base = { at: s.at, until, on: s.on, focus: lensOn(s), drift: s.drift, follow: s.follow ? s.on[0] : null, leaves: segments.at(-1)?.follow ?? null };
  let reason = cut ? cut.why : i ? 'do: \'cut\', as asked' : 'the first view';
  if (s.do === 'fly' && !cut) {
    const from = cameraAt(segments, plan, s.at), seconds = mine('seconds')?.to ?? s.seconds;
    const fly = (landed) => { const view = viewOf3d(plan, i, landed, raise, until); return { ...view, move: planCameraMove({ do: 'fly', from, to: view.camera, who: `shot ${i + 1}`, ...(seconds ? { seconds } : {}) }) }; };
    // framed where things stand when it lands, and when that is depends on the flight: one more look settles it
    let shot = fly(s.at + (seconds ?? 1.5));
    if (shot.move.kind !== 'cut') shot = fly(s.at + shot.move.seconds);
    if (shot.move.kind !== 'cut') return { ...base, do: 'fly', from: shot.from, landed: s.at + shot.move.seconds, framed: shot.framed, camera: shot.move.to, move: shot.move, reason: shot.move.reason };
    reason = shot.move.reason;
  }
  const { from, camera, framed } = viewOf3d(plan, i, s.at, raise, until);
  return { ...base, do: 'cut', from, landed: s.at, framed, camera, move: null, reason };
}

/** The shots as segments, end to end: [{at, landed, framed, until, do, on, focus, from, camera, move, drift, follow, leaves, reason}], as far
 *  as the first that needs putting right with a fix it was not given. `soFar` is what an earlier call gave, whose last shot the
 *  newest fix is for: the shots before it are settled and stay as they are. */
export function planShooting(plan, fixes = [], soFar = []) {
  const segments = soFar.slice(0, -1);
  while (segments.length < plan.shots.length) {
    segments.push(segmentOf(plan, segments, segments.length, fixes));
    if (mendFor(plan, segments, fixes)) break;
  }
  return segments;
}
