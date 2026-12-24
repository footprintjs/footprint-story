/**
 * Acting: each of the cast's mouth, looks, blinks, nods, moods and gestures, from what is said and what the acts ask.
 *
 * WHY some of it is worked out: an author writes the looks that matter; someone who stands and stares while another speaks
 * is a fault nobody wrote. So a body with no looks of its own looks at whoever is speaking, at the viewer when it speaks, and
 * where it is going while it walks.
 */
import { GAZE } from '../face/gaze.js';
import { planBlinks } from '../face/blinks.js';
import { planMouth } from '../face/mouth.js';
import { planNods } from '../face/nods.js';
import { GESTURES } from '../face/gestures.js';
import { moodsOf } from './feel.js';
import { rideAt } from './ride.js';
import { turnAt } from './tracks.js';
import { headOf, middleOf, standsAt } from './things.js';

const DEG = Math.PI / 180, BEFORE = -10, TURN_GAP = 0.8, REACTS = 0.22, SEES = 0.6, AHEAD = 45;
const held = (deg) => { const d = ((deg + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d; };

/** The words `name` says: its own by name, and the words with no speaker when it is the one that speaks. */
export const wordsSaidBy = (words, c) => words.filter((w) => (w.speaker === null ? c.speaks : w.speaker === c.name));

/** Where a look goes at t, as a point; null for straight ahead. `eye` is the camera's, null while the film has no camera yet. */
export function lookPoint(plan, to, t, eye) {
  if (to === 'ahead') return null;
  if (to === 'camera') return eye;
  if (Array.isArray(to)) return to;
  const c = plan.cast.find((x) => x.name === to), thing = c ?? plan.props.find((x) => x.name === to);
  return (c ? headOf : middleOf)(thing, standsAt(thing, plan.moves, t), plan.moves, t);
}

/** The angles from a face to a point, in degrees from the way its body faces: yaw to its own left, pitch up. */
export function anglesTo(plan, c, point, t) {
  if (!point) return { yaw: 0, pitch: 0 };
  const stands = standsAt(c, plan.moves, t), from = headOf(c, stands, plan.moves, t), [x, y, z] = point.map((v, i) => v - from[i]), flat = Math.hypot(x, z);
  if (flat < 1e-6 && Math.abs(y) < 1e-6) return { yaw: 0, pitch: 0 };
  return { yaw: flat < 1e-6 ? 0 : held(Math.atan2(x, z) / DEG - stands.turn), pitch: Math.atan2(y, flat) / DEG };
}

/** Who speaks when: [{who, start, end}], a pause shorter than a breath joined. Only the cast; a voice nobody has is off screen. */
function turnsOf(plan) {
  const out = [];
  for (const w of plan.words) {
    const who = plan.cast.find((c) => wordsSaidBy([w], c).length)?.name;
    if (!who) continue;
    const last = out.at(-1);
    if (last?.who === who && w.start - last.end < TURN_GAP) last.end = Math.max(last.end, w.end); else out.push({ who, start: w.start, end: w.end });
  }
  return out;
}

/** Does a body face the way it walks: it was not told to go sideways or backwards, and it is more than the one step that is taken as it stands. */
const facesItsWay = (track, m) => m.walk.steps > 1 && Math.abs(held(Math.atan2(m.to[0] - m.from[0], m.to[2] - m.from[2]) / DEG - turnAt(track, m.at + m.seconds / 2))) < AHEAD;

/** Looks with the walks put in: ahead from when the body sets off until it is there, then wherever they would be by then. `again` marks the usual look at the viewer, taken up once more: nobody asked for it. */
function whileWalking(looks, track) {
  return track.places.filter((m) => m.walk && facesItsWay(track, m)).reduce((list, m) => {
    const until = +(m.at + m.seconds).toFixed(4), then = list.filter((l) => l.at <= until).at(-1);
    return [...list.filter((l) => l.at < m.at), { at: m.at, to: 'ahead', asked: false }, { ...then, at: until, again: then.at < 0 || then.again === true }, ...list.filter((l) => l.at > until)];
  }, looks);
}

function looksOf(plan, c, turns) {
  const own = plan.acts.filter((a) => a.who === c.name && a.do === 'look').map((a) => ({ at: a.at, to: a.to, asked: true })), track = plan.moves[c.name];
  const start = { at: BEFORE, to: 'camera', asked: false };
  if (own.length) return [start, ...own];
  if (!turns.some((s) => s.who !== c.name)) return whileWalking([start], track);
  const looks = [start];
  for (const s of turns) { const to = s.who === c.name ? 'camera' : s.who; if (looks.at(-1).to !== to) looks.push({ at: +(s.start + (s.who === c.name ? 0 : REACTS)).toFixed(4), to, asked: false }); }
  return whileWalking(looks, track);
}

/** Each of the cast's acting, and what is wrong with it: {faces: {name: {mouth, looks, blinks, nods, moods, gestures}}, findings}. */
export function planActing(plan, eyeAt) {
  const faces = {}, findings = [], turns = turnsOf(plan);
  for (const c of plan.cast) {
    const words = wordsSaidBy(plan.words, c), mine = plan.acts.filter((a) => a.who === c.name), looks = looksOf(plan, c, turns), big = [];
    looks.forEach((l, i) => {
      if (l.at < 0) return;
      const t = l.at + SEES, to = anglesTo(plan, c, lookPoint(plan, l.to, t, eyeAt(t)), t), was = anglesTo(plan, c, lookPoint(plan, looks[i - 1].to, l.at, eyeAt(l.at)), l.at);
      if (Math.hypot(to.yaw - was.yaw, to.pitch - was.pitch) >= GAZE.big) big.push(l.at);
      const most = GAZE.headYaw + GAZE.eyeYaw;
      if (Math.abs(to.yaw) > most && !l.again) findings.push({ critic: 'look-behind', level: 'warn', on: c.name, at: l.at, message: `"${c.name}" looks ${Math.round(Math.abs(to.yaw))}° round to ${Array.isArray(l.to) ? 'a point' : `"${l.to}"`}, and a head and its eyes reach ${most}°`, fix: `turn the body too: {who: '${c.name}', at: ${l.at}, turn: ${Math.round(held(turnAt(plan.moves[c.name], t) + to.yaw - (rideAt(plan.moves[c.name], t)?.turned ?? 0)))}}` });
    });
    const gestures = mine.filter((a) => a.do === 'gesture').map((a) => {
      const t = a.at + SEES, look = [...looks].reverse().find((l) => l.at <= t), aim = anglesTo(plan, c, lookPoint(plan, look.to, t, eyeAt(t)), t).yaw;
      // it points at what it looks at, with the arm on that side: an arm across the chest hides the face it belongs to
      return { at: a.at, name: a.to, seconds: a.seconds ?? GESTURES[a.to].seconds, hand: a.hand ?? (a.to === 'point' && aim > 0 ? 'left' : 'right'), aim: a.to === 'point' ? +Math.max(-80, Math.min(80, aim)).toFixed(2) : 0 };
    });
    faces[c.name] = { mouth: planMouth(words), looks: looks.map(({ at, to }) => ({ at, to })), blinks: planBlinks({ seconds: plan.seconds, words, looks: big, seed: c.name }), nods: planNods(words, c.name),
      // one with moods of its own shows them on its own dials (feel.js): its face's four numbers stay calm
      moods: moodsOf(plan.models, c) ? [] : mine.filter((a) => a.do === 'mood').map((a) => ({ at: a.at, mood: a.to })), gestures };
  }
  return { faces, findings };
}
