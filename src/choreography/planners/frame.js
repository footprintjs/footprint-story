/**
 * `frame: 'home'` (design §4 R6, §9): the home view, each close's view, the pushes in and back, and what a view does to the
 * labels on it.
 *
 *   homeOf(intent, kit)   → the view that holds every stop in the safe area (views.js · fitView, at most homeMost): home,
 *                           and its room — where `place` keeps every stand and plate, so home holds them by construction
 *   frameOf({intent, kit, schedule, stands, callouts}) → {framings, pushes, moments, findings}
 *
 * The hero floor: a hero drawn `w` px wide is at least heroWidth px at 1080p only at zoom heroWidth ÷ (at1080 × w) or more;
 * stops that fit only below it are a warning (home still holds the stops: an overview shows its map). A close frames its
 * subject and what shows with it there — the labels and key words on it, the pieces standing at it and their labels, in
 * its window — at `closeShare` of the safe area (layout's frameZoom), from home's zoom to `closeMost`; it pushes in at
 * `at` and back home at `until`, each over the seconds the shared camera pace allows (src/timing/cameraPace.js: zoom by
 * equal ratios, the centre in a line, minimum-jerk progress — the shot door's limits). An overview's close with no `why`
 * is a warning and is not taken. Labels live in the world and scale with the camera: a label shown during a push that the
 * close puts outside the safe area, or whose text any view shows under `textLeast` px at 1080p, is a warning.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { frameZoom } from '../../layout/frame.js';
import { CAMERA_PACE, paceNeeds } from '../../timing/cameraPace.js';
import { toFrame } from '../boxes.js';
import { fitView, roomOf, union, between } from './views.js';
import { finding } from './findings.js';
import { quoted, up, down, px } from '../words.js';

const r2 = (v) => Number(v.toFixed(2));
const t2 = (t) => t.toFixed(2);
/** The views on a push's way the label check reads (ours: a plate drifts smoothly, so 24 steps see any drift past a pixel on a push of ×4). */
const PUSH_STEPS = 24;
const ceil2 = (v) => Math.ceil(v * 100 - 1e-9) / 100;
const during = (a0, a1, b0, b1) => a0 < (b1 ?? Infinity) - 1e-9 && b0 < (a1 ?? Infinity) - 1e-9;

export function homeOf(intent, kit) {
  const stops = kit.things.filter((t) => t.role === 'stop').map((t) => t.box);
  const home = fitView(stops, kit.safe, CHOREOGRAPHY.homeMost.value, CHOREOGRAPHY.homeInset.value);   // inset: a float's round trip through a push view never tips a stop over
  return { home, room: roomOf(home, kit.safe), stops };
}

/** The world point a view puts at the safe area's centre. */
const centreOf = (view, safe) => [((safe[0] + safe[2]) / 2 - view.tx) / view.z, ((safe[1] + safe[3]) / 2 - view.ty) / view.z];

/** The seconds a push from one view to another takes at the shared camera pace (no turn: a flat view). */
export function pushSeconds(a, b, safe) {
  const [ca, cb] = [centreOf(a, safe), centreOf(b, safe)], tight = CHOREOGRAPHY.frame.value[1] / Math.max(a.z, b.z);
  const need = paceNeeds({ turn: 0, slide: Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) / tight, zoom: Math.abs(Math.log(b.z / a.z)) });
  return Math.max(CAMERA_PACE.leastSeconds, ceil2(Math.max(need.slide, need.zoom)));
}

export function frameOf({ intent, kit, schedule, stands, callouts: all }) {
  const callouts = all.filter((c) => c.placed !== false);
  const { home } = homeOf(intent, kit), findings = [], safe = kit.safe, scale = CHOREOGRAPHY.at1080.value;
  const things = new Map(kit.things.map((t) => [t.id, t]));
  // the hero floor
  for (const p of intent.pieces.filter((x) => x.role === 'hero')) {
    const floor = CHOREOGRAPHY.heroWidth.value / (scale * p.size[0]);
    if (home.z < floor - 1e-9) findings.push(finding('frame', p.id, 'warn', `every stop fits the safe area only at home zoom ${down(home.z)} or less; ${quoted(p.id)} needs ${up(floor)} or more to stay ${CHOREOGRAPHY.heroWidth.value} px wide at 1080p`, `draw ${quoted(p.id)} ${up(floor / home.z, 1)}× wider, or make the film a drill-down`));
  }
  const framings = { home }, pushes = [], moments = [], names = new Set(['home']);
  let lastBack = -Infinity;
  for (const c of schedule.closes) {
    if (c.at < lastBack - 1e-9) { findings.push(finding('frame', 'camera', 'warn', `the close on ${quoted(c.thing)} at ${t2(c.at)} s starts before the camera is back home from the close before it (${t2(lastBack)} s): it is not taken`, 'push in later, or let the first close go sooner')); continue; }
    if (intent.film === 'overview' && c.why === null) { findings.push(finding('frame', 'camera', 'warn', `the camera would leave "home" at ${t2(c.at)} s on no named moment (an overview)`, `name the moment (why), or stay`)); continue; }
    const shown = callouts.filter((x) => (x.of === c.thing || x.id === c.thing || (x.owner && stands.some((s) => s.piece === x.owner && s.stop === c.thing))) && during(x.enters, x.gone, c.at, c.until));
    const standing = stands.filter((s) => (s.stop === c.thing || s.piece === c.thing) && during(s.from, s.until, c.at, c.until));
    const subject = things.get(c.thing)?.box ?? callouts.find((x) => x.id === c.thing)?.plate ?? standing[0]?.box;
    const box = union([subject, ...shown.map((x) => x.plate), ...standing.map((s) => s.box)].filter(Boolean));
    const z = Math.floor(frameZoom([Math.max(1, box[2] - box[0]), Math.max(1, box[3] - box[1])], [safe[2] - safe[0], safe[3] - safe[1]], { share: CHOREOGRAPHY.closeShare.value, least: home.z, most: CHOREOGRAPHY.closeMost.value }) * 100 + 1e-9) / 100;
    const sc = [(safe[0] + safe[2]) / 2, (safe[1] + safe[3]) / 2], cc = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const view = { z, tx: r2(sc[0] - cc[0] * z), ty: r2(sc[1] - cc[1] * z) };
    let name = `close-${c.thing}`;
    for (let k = 2; names.has(name); k += 1) name = `close-${c.thing}-${k}`;
    names.add(name); framings[name] = view;
    const inSeconds = pushSeconds(home, view, safe), backSeconds = inSeconds, backEnd = c.until + backSeconds;
    if (c.until < c.at + inSeconds - 1e-9) findings.push(finding('frame', 'camera', 'warn', `the close on ${quoted(c.thing)} needs ${t2(inSeconds)} s to push in, and lets go at ${t2(c.until)} s, ${t2(c.until - c.at)} s after it starts: it turns back before it arrives`, `let go later (until), or push in sooner`));
    const why = c.why ?? `a close on ${quoted(c.thing)}`;
    pushes.push({ framing: name, at: c.at, inSeconds, until: c.until, backSeconds, backEnd: Number(backEnd.toFixed(4)), back: 'home', beat: c.beat, why: `${c.why ? `the named moment ${quoted(c.why)}` : `a close on ${quoted(c.thing)} (a drill-down)`}: in over ${t2(inSeconds)} s and back over ${t2(backSeconds)} s at the shared camera pace` });
    moments.push({ at: c.at, until: Number(backEnd.toFixed(4)), why });
    lastBack = backEnd;
    // what the close does to the labels shown while the camera is away
    // along the push as well as at its end: a view between home and the close can carry a plate out that both ends hold
    // (PUSH_STEPS views on the way, a fixed count: the check's cost does not grow with the push's length)
    const path = [view, ...Array.from({ length: PUSH_STEPS + 1 }, (_, k) => between(home, view, k / PUSH_STEPS, safe))];
    for (const x of callouts.filter((l) => during(l.enters, l.gone, c.at, backEnd))) {
      const out = path.find((v) => { const f = toFrame(x.plate, v); return f[0] < safe[0] - 1e-6 || f[1] < safe[1] - 1e-6 || f[2] > safe[2] + 1e-6 || f[3] > safe[3] + 1e-6; });
      if (out) findings.push(finding('frame', x.id, 'warn', `label ${quoted(x.id)} lies outside the safe area ${out === view ? 'under' : 'on the way to'} ${quoted(name)} (${t2(c.at)}–${t2(backEnd)} s)`, 'hide it before the close, or frame wider'));
    }
  }
  // labels live in the world: under every view they are shown in, their text keeps a readable height
  const views = [['home', home, null], ...pushes.map((p) => [p.framing, framings[p.framing], p])];
  for (const x of callouts) for (const [name, view, push] of views) {
    if (push && !during(x.enters, x.gone, push.at, push.backEnd)) continue;
    const tall = (x.box[3] - x.box[1]) * view.z * scale;
    if (tall < CHOREOGRAPHY.textLeast.value - 1e-9) { findings.push(finding('frame', x.id, 'warn', `label ${quoted(x.id)} is ${px(tall)} px tall at 1080p under ${quoted(name)} (needs ${CHOREOGRAPHY.textLeast.value})`, `measure it larger, or ${quoted(name)} zoom ${up(view.z * CHOREOGRAPHY.textLeast.value / tall)} or more`)); break; }
  }
  return { framings, pushes, moments, findings };
}
