/**
 * The `foot-slide` critic (docs/design/2026-11-bodies.md §4, §6): the most a foot moves while it is down, per contact.
 * A planted foot that creeps along the floor is the plainest way a walk stops looking like walking (an ice skate). It
 * reads the samples alone: over every run of samples where a foot is `down`, how far its ankle (the end of the foot
 * part's parent) and its toe (the foot part's end) get from where the run began — and takes the lesser, since a foot
 * down holds at its ankle while flat and at its toe once its heel lifts (0.41.0's push-off). A planned walk holds
 * a planted foot exactly, so it never fires on one (a property test); it guards a tool's own drawing of a walk, and its
 * fix names the model that holds the feet. (0.41.0's first cut offered a slower pace "tried" against a walk planned
 * afresh — which always holds — so the trial proved nothing and is gone.)
 */
import { round } from '../models/options.js';
import { isRecord } from '../read.js';

/** The most a planted foot may move (px, ours): under a pixel cannot be seen. */
export const FOOT_SLIDE_MOST = 1;

export const footSlide = Object.freeze({
  name: 'foot-slide',
  limit: FOOT_SLIDE_MOST,
  measure(track) {
    const rig = track.plan?.rig, s = track.samples;
    if (!isRecord(rig) || !Array.isArray(rig.feet) || !rig.feet.length || !s.every((x) => Array.isArray(x.down) && Array.isArray(x.points))) return null;
    const names = rig.parts.map((p) => p.name);
    let value = 0, at = 0, foot = null, contacts = 0;
    rig.feet.forEach((name, j) => {
      // a foot down holds at its ankle (flat) or at its toe (its heel lifting at push-off): its slide is the lesser
      const toe = names.indexOf(name), ankle = names.indexOf(rig.parts[toe].parent);
      let run = null;
      const close = () => { if (run && Math.min(run.ankle, run.toe) > value) { value = Math.min(run.ankle, run.toe); at = run.at; foot = name; } run = null; };
      for (const x of s) {
        if (x.down[j] !== 1) { close(); continue; }
        if (!run) { run = { a0: x.points[ankle], t0: x.points[toe], ankle: 0, toe: 0, at: x.t }; contacts += 1; continue; }
        const da = Math.hypot(x.points[ankle][0] - run.a0[0], x.points[ankle][1] - run.a0[1]), dt = Math.hypot(x.points[toe][0] - run.t0[0], x.points[toe][1] - run.t0[1]);
        if (Math.min(Math.max(run.ankle, da), Math.max(run.toe, dt)) > Math.min(run.ankle, run.toe)) run.at = x.t;
        run.ankle = Math.max(run.ankle, da); run.toe = Math.max(run.toe, dt);
      }
      close();
    });
    return { value, basis: { most: value, at, foot, contacts } };
  },
  finding(most, who, basis, track) {
    if (!(most > FOOT_SLIDE_MOST)) return null;
    return { level: 'warn', message: `${who}: at ${round(basis.at)} s the ${basis.foot} slides ${round(most, 1)} px while it is down — a planted foot holds`,
      fix: "draw it with the footsteps model (model: 'footsteps'), which holds a planted foot at its ankle, then at its toe" };
  },
});
