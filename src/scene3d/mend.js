/**
 * What the camera puts right by itself, a shot at a time: it stands no lower than the floor lets it, flies faster, or cuts.
 *
 * WHY one shot at a time, in order: a flight starts from where the shot before it left the camera. Judged before that shot is
 * settled, it is measured from a place the camera will never be, and is cut for a reason that is not true. What a shot asked
 * for is changed only when it cannot be.
 */

/** The least time a view is held before the camera leaves it, in seconds: a view nobody can look at is a blur. Ours. */
export const LEAST_HOLD = 0.5;
/** A flight squeezed to under this share of its comfortable time is a rush: a cut reads cleaner. Ours. */
export const RUSH = 0.75;
/** How high the eye stays, as a share of its distance. Ours. */
export const FLOOR = 0.02;
/** Two times closer than this are the same moment: a thirtieth of a frame, and more than any sum of written seconds is out by. */
export const NEARLY = 1e-3;

export const secs = (t) => `${Number(t.toFixed(2))} s`;
export const eyeHeight = (c) => c.target[1] + c.distance * Math.sin(c.elevation);
export const isUnderFloor = (c) => eyeHeight(c) < FLOOR * c.distance * 0.99;
/** The same view, standing no lower than the floor lets it. */
export const raised = (c) => ({ ...c, elevation: Math.max(c.elevation, Math.asin(Math.max(-1, Math.min(1, (FLOOR * c.distance - c.target[1]) / c.distance)))) });

/** Whether a flight lands with too little time to look before the next view. The last shot may land as the scene ends. */
export const landsShort = (s, last) => Boolean(s.move) && !last && s.until - s.landed < LEAST_HOLD - NEARLY;

/** What the last of `segments` still needs, or null: {shot, do: 'raise' | 'seconds' | 'cut', to?, why}. WHY it ends: a shot
 *  takes each kind of fix once, and one that cuts is never late. */
export function mendFor({ shots }, segments, taken) {
  const i = segments.length - 1, s = segments[i], last = i === shots.length - 1, who = `shot ${i + 1}`, has = (what) => taken.some((x) => x.shot === i && x.do === what);
  // a subject so far under the floor that no view of it stands above is the author's to lift
  if (isUnderFloor(s.camera) && !has('raise') && !isUnderFloor(raised(s.camera))) return { shot: i, do: 'raise', why: `${who} stands as low as the floor lets it` };
  // the seconds an author gave are theirs when they fit: views passed through without a rest are one long move
  const over = Boolean(s.move) && s.until - s.landed < -NEARLY;
  if (!over && !(landsShort(s, last) && shots[i].seconds === undefined)) return null;
  const room = s.until - s.at - (last ? 0 : LEAST_HOLD), comfort = s.move.basis.comfortSeconds;
  return room >= RUSH * comfort && !has('seconds') ? { shot: i, do: 'seconds', to: room, why: `${who} flies in ${secs(room)}, not ${secs(comfort)}, so there is time to look` }
    : { shot: i, do: 'cut', why: `${who} cuts: a comfortable flight takes ${secs(comfort)} and there is ${secs(Math.max(0, room))}` };
}
