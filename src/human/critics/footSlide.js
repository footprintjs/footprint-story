/**
 * The `foot-slide` critic (docs/design/2026-11-bodies.md §4, §6): the most a foot moves while it is down, per contact.
 * A planted foot that creeps along the floor is the plainest way a walk stops looking like walking (an ice skate). It
 * reads the samples alone: each foot's ankle (the start of the rig's foot part: the end of its parent) over every run of
 * samples where that foot is `down`, and measures how far the ankle gets from where the run began. A planned walk holds
 * a planted ankle exactly, so it should never fire; it guards a tool's own model and a wrapped walk. The fix is in the
 * walk's own keys and was tried (body/walkFixes.js): a slower pace that holds the feet, or none works and why.
 */
import { round } from '../models/options.js';
import { isRecord } from '../read.js';
import { walkFixText } from '../body/walkFixes.js';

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
      const ankle = names.indexOf(rig.parts[names.indexOf(name)].parent);
      let from = null;
      for (const x of s) {
        if (x.down[j] !== 1) { from = null; continue; }
        const p = x.points[ankle];
        if (!from) { from = p; contacts += 1; continue; }
        const d = Math.hypot(p[0] - from[0], p[1] - from[1]);
        if (d > value) { value = d; at = x.t; foot = name; }
      }
    });
    return { value, basis: { most: value, at, foot, contacts } };
  },
  finding(most, who, basis, track) {
    if (!(most > FOOT_SLIDE_MOST)) return null;
    return { level: 'warn', message: `${who}: at ${round(basis.at)} s the ${basis.foot} slides ${round(most, 1)} px while it is down — a planted foot holds`,
      fix: track && track.plan.rig ? walkFixText(track.plan, 'foot-slide') : "slow it: pace: 'stroll'" };
  },
});
