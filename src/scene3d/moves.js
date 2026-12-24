/**
 * Moves: how the cast and the props travel, turn, appear and light up. Each is a short list of changes; tracks.js reads them at a t.
 *
 * WHY tracks and not frames: the plan stays small and says what was meant (at 2 s, to here, hopping); any frame is worked
 * out from it. Each change starts from where the thing is at that moment, so one that interrupts another never jumps.
 *
 * What stands on another goes along with it (ride.js): its own changes are told as though that had stood still since it got there.
 */
import { shortestTurn } from '../geom/angles.js';
import { moodsOf, setsOf } from './feel.js';
import { planFeet } from './feet.js';
import { goingBy, timed } from './go.js';
import { dialsAt, ownPlace, placesIn } from './put.js';
import { carryIn, rideAt, takenBy } from './ride.js';
import { isInWords } from './spot.js';
import { MOVES_3D as M, current, dialAt, glowAt, placeAt, shownAt, tiltAt, turnAt } from './tracks.js';
import { WALK } from './walk.js';

const DEG = Math.PI / 180, SAME = 1e-9;
/** How many times a landing is worked out again, for one that lands on what moves. Ours. */
const TRIES = 12;

/** One turn: the short way round, unless what was asked, `said`, is more than half a turn. */
function turnTo(track, at, to, seconds, said = to) {
  const from = turnAt(track, at), by = Math.abs(said) > 180 ? to - from : shortestTurn(from * DEG, to * DEG) / DEG;
  track.turns.push({ at, seconds: seconds ?? timed({}, Math.abs(by) / M.turnPace), from, to: from + by });
}
/** The turn back after a walk: the short way, however far round it was told to stand. */
const turnBack = (track, at, to) => turnTo(track, at, shortestTurn(0, to * DEG) / DEG);
/** How a thing will face when its last turn is done. */
const facesAfter = (track, t) => current(track.turns, t)?.to ?? track.start.turn;

/** A walk's turns: the body turned the way it goes and back again after. Gives what to turn back to and when: `home`, what a walk just before it had yet to turn
 *  back to, or how it was last told to face (not how far a turn it cuts had come). Null when there is nothing to turn back from. */
function walkTurns(track, { travel: { at, seconds, walk }, round, turning }, home) {
  const facing = turnAt(track, at), to = home?.to ?? facesAfter(track, at);
  if (walk.turned) track.turns.push({ at, seconds: turning, from: facing, to: facing + round });
  // one step is not turned for: a body still turned from the walk before turns back as it takes it
  else if (home && Math.abs(round) > SAME) { turnBack(track, at, to); return null; }
  return walk.turned || home ? { at: at + seconds, to } : null;
}

/** A thing gets off what it is on, or is on its way to: from t on its tracks are the scene's again. How far that turns it, in degrees. */
function getOff(track, t, carry) {
  const ride = track.rides?.at(-1);
  if (!ride || ride.until !== null) return 0;
  if (t <= ride.from) { track.rides.pop(); return 0; }
  const from = { at: placeAt(track, t).ground, turn: turnAt(track, t) }, { at, turn } = carry ? takenBy(carry, { ...from, tilt: 0 }) : from, by = turn - from.turn, turning = current(track.turns, t);
  Object.assign(ride, { until: t, left: { from, to: { at, turn } } });
  if (Math.abs(by) > SAME) {
    const rest = turning ? turning.at + turning.seconds - t : 0;
    track.turns.push(rest > 0 ? { at: t, seconds: rest, from: turn, to: turning.to + by } : { at: t, seconds: M.gather, from: turn, to: turn });
  }
  return by;
}

/** The tracks of one thing. `tracks` holds those planned before it, and it is put there itself; `words` puts it where words say (put.js); `placed` is told each time they do. */
function trackOf(thing, mine, tracks, words, placed) {
  const { name } = thing, firstShow = mine.find((a) => a.do === 'show'), tilt = thing.tilt ?? 0, dials = thing.dials ?? {}, seat = thing.spot ? words.put(name, thing.spot, 0, { turn: thing.turn, tilt, dials }) : null;
  // a prop whose first word on the matter is "show it" is not there before; one first told to go is there from the start
  const start = { at: seat?.at ?? thing.at, turn: seat?.turn ?? thing.turn, tilt: seat?.tilt ?? tilt, shown: firstShow?.to === true ? 0 : 1, glow: thing.glow ?? 0, dials };
  const track = { start, places: [], turns: [], tilts: [], shows: [], glows: [], dials: Object.fromEntries(Object.keys(dials).map((d) => [d, []])), feet: null };
  tracks[name] = track;
  /** How what it is on, or on its way to, faces and tips it: its own turns and tilts are told from there. */
  let frame = { turned: 0, tipped: 0 };
  // the turn back after a walk waits here: another turn or walk just after the walk is done instead of it, not after it
  let back = null;
  const comeBack = (until) => { if (back && back.at + WALK.rests <= until) { turnBack(track, back.at, back.to); back = null; } };
  /** It has got somewhere words say. */
  const lands = (goal, at, from, told) => {
    words.keeps(name, at, goal);
    if (goal.ride) (track.rides ??= []).push({ ...goal.ride, at, from, until: null, left: null });
    placed.push({ who: name, at, on: goal.on, part: goal.part, side: goal.side, place: goal.at, told });
  };
  if (seat) { frame = seat; lands(seat, 0, 0, thing.spot.told); }

  const said = mine.filter((a) => a.do === 'turn'), sideways = (a) => said.some((x) => x.at === a.at);
  /** Goes there, in numbers or in words. */
  const goTo = (a) => {
    // where it was on its way to it never gets
    for (let i = placed.length - 1; i >= 0; i--) if (placed[i].who === name && placed[i].at > a.at) placed.splice(i, 1);
    const carry = carryIn(tracks, name, a.at), ride = rideAt(track, a.at), inOwn = { at: placeAt(track, a.at).ground, turn: turnAt(track, a.at), tilt: 0 }, inScene = carry ? takenBy(carry, inOwn) : inOwn, turnedBy = inScene.turn - inOwn.turn;
    const after = back?.to ?? facesAfter(track, a.at), ownTilt = (current(track.tilts, a.at)?.to ?? start.tilt) - frame.tipped, spot = isInWords(a.to) ? a.to : null, sets = track.rides?.at(-1)?.until === null;
    /** Where it goes from and to, when it gets there at t: in its own places while it `stays` on what it is on, else in the scene's. As though that stood upright: how it leans as it goes is no part of a place on it. */
    const aimAt = (t, stays) => {
      const upright = carryIn(tracks, name, t, true), then = stays ? upright : null, told = said.filter((x) => x.at >= a.at && x.at < t).at(-1), faces = then ? takenBy(then, { ...inOwn, turn: after }).turn : after + (stays ? 0 : turnedBy);
      const goal = words.put(name, spot, t, { tilt: ownTilt, dials: dialsAt(track, t), ...(told ? { turn: told.to } : { turn: 0, faces }) });
      if (!goal) return null;
      const still = Boolean(ride && goal.ride && ride.on === goal.ride.on && ride.node === goal.ride.node), own = still ? ownPlace(upright, goal) : goal;
      return { goal, stays: still, to: own.at, turn: own.turn, tilt: own.tilt, turned: own.turn - goal.turn + goal.turned, from: still ? inOwn : inScene };
    };
    const wayTo = (aim, seconds = a.seconds) => goingBy({ ...a, seconds }, thing, { from: aim.from.at, to: aim.to, facing: aim.from.turn, sideways: sideways(a), isPut: Boolean(spot || sets) });
    let aim = { from: inScene, to: a.to, stays: false, turned: 0, tilt: ownTilt }, way = null, there = a.at;
    if (spot) {
      for (let i = 0; i < TRIES; i++) {
        const next = aimAt(there, aim.stays);
        if (!next) return;
        const was = aim; aim = next; way = wayTo(aim);
        const then = a.at + (way?.travel.seconds ?? 0);
        if (then === there && was.stays === aim.stays) break;
        // what moves is never where it was a moment ago: the last look is the one it goes by
        if (i === TRIES - 1) { way = wayTo(aim, there - a.at || undefined); break; }
        there = then;
      }
    } else way = wayTo(aim);
    if (!aim.stays && sets) {
      const by = getOff(track, a.at, carry);
      if (back) back = { ...back, to: back.to + by };
      words.keeps(name, a.at, { on: null });
      // its feet are off what it was on, however little further it goes
      way ??= { travel: { at: a.at, seconds: timed(a, 0), from: aim.from.at, to: aim.to, hops: 0, high: 0, leap: false }, round: null };
      if (Math.abs(by) > SAME) way.travel.turned = by;
    }
    if (way) {
      track.places.push(way.travel);
      if (way.round !== null) back = walkTurns(track, way, back);
    }
    const seconds = way?.travel.seconds;
    if (spot && spot.side !== undefined && spot.on !== undefined && spot.side !== 'top' && Math.abs(shortestTurn(facesAfter(track, a.at) * DEG, aim.turn * DEG)) > SAME) turnTo(track, a.at, aim.turn, seconds);
    if (Math.abs(aim.tilt - (current(track.tilts, a.at)?.to ?? start.tilt)) > SAME) track.tilts.push({ at: a.at, seconds: seconds ?? timed(a, 0), from: tiltAt(track, a.at), to: aim.tilt });
    frame = { turned: aim.turned, tipped: aim.goal?.tipped ?? 0 };
    if (spot) lands(aim.stays ? { ...aim.goal, ride: null } : aim.goal, there, Math.max(a.at, there - M.gather), spot.told);
  };

  // where it goes says what its turns are told from: at one moment, that comes first
  const inOrder = thing.spot || mine.some((a) => a.do === 'to' && isInWords(a.to)) ? [...mine].sort((a, b) => a.at - b.at || (b.do === 'to') - (a.do === 'to')) : mine;
  for (const a of inOrder) {
    comeBack(a.at);
    if (a.do === 'to') goTo(a);
    else if (a.do === 'turn') { back = null; turnTo(track, a.at, frame.turned + a.to, a.seconds, a.to); }
    else if (a.do === 'tilt') track.tilts.push({ at: a.at, seconds: timed(a, Math.abs(frame.tipped + a.to - tiltAt(track, a.at)) / M.turnPace), from: tiltAt(track, a.at), to: frame.tipped + a.to });
    else if (a.do === 'set') for (const [dial, to] of Object.entries(a.to)) track.dials[dial].push({ at: a.at, seconds: a.seconds ?? M.show, from: dialAt(track, dial, a.at), to });
    else if (a.do === 'show') track.shows.push({ at: a.at, seconds: a.seconds ?? M.show, from: Math.min(1, shownAt(track, a.at)), to: a.to ? 1 : 0 });
    else if (a.do === 'glow') track.glows.push({ at: a.at, seconds: a.seconds ?? M.glow, from: glowAt(track, a.at), to: a.to });
  }
  comeBack(Infinity);
  if (thing.legs) track.feet = planFeet(track, thing);
  return track;
}

/**
 * Where everything in a scene is over time: {moves, placed}. `moves` are the tracks by name, {start, places, turns, tilts, shows, glows, dials, feet, rides?}, and `placed` what each place in words came
 * to: [{who, at, on, part, side, place, told}]. `models` are the scene's own drawings, which only those words need; `say(at, message)` is told of one that cannot be.
 */
export function planMoves({ cast, props, acts, models: known = {} }, models = {}, say = () => null) {
  const things = [...cast, ...props], tracks = {}, done = new Set(), placed = [];
  /** Plans a thing once, what it is told from first; false while that waits for this one. */
  const plan = (name) => {
    if (done.has(name)) return true;
    if (doing.has(name)) return false;
    doing.add(name);
    const thing = things.find((x) => x.name === name), own = acts.filter((a) => a.who === name), moods = cast.includes(thing) ? moodsOf(known, thing) : null;
    // what is felt first, so that what is set by hand at that moment stays
    trackOf(thing, moods ? [...setsOf(own, moods, thing.dials), ...own].sort((a, b) => a.at - b.at) : own, tracks, words, placed);
    done.add(name);
    return true;
  };
  const doing = new Set(), words = placesIn({ cast, props }, models, tracks, plan, say);
  for (const { name } of things) plan(name);
  return { moves: Object.fromEntries(things.map(({ name }) => [name, tracks[name]])), placed: placed.sort((a, b) => a.at - b.at) };
}
