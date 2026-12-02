/**
 * Every number the choreography critics judge by, in one frozen table, each with its unit and its basis.
 *
 *   CHOREOGRAPHY.settle   → { value: 0.15, unit: 's', basis: 'trial setting', about: 'a mover has settled this long after its last moving frame' }
 *
 * WHY one table (docs/design/2026-12-choreography.md, "About the numbers"): every number of the design is the setting a
 * film trial chose by eye over five takes on one film — none is measured or published. Each says so here
 * (`'trial setting'`), so a later measurement replaces it in one place and every critic follows. A number taken from
 * another tool names that tool; a number this package chose says `ours:` and why. The critics read `.value` only.
 */

const n = (value, unit, basis, about) => Object.freeze({ value, unit, basis, about });
const TRIAL = 'trial setting';

export const CHOREOGRAPHY = Object.freeze({
  // R1 quiet stage
  moving: n(0.2, 'px a frame', TRIAL, 'a mark whose box moves faster than this is moving (frame px at that sample\'s zoom); a mark held this close to where it was has not changed'),
  filmRate: n(30, 'frames a second', 'the design\'s frames (§6: drawn-record frames at 30 a second unless said)', 'the frames "px a frame" counts in: two samples Δt apart moved when a box moved more than moving × filmRate × Δt px, so a record sampled at any rate reads alike'),
  settle: n(0.15, 's', TRIAL, 'a mover has settled this long after its last moving frame; nothing else may change before'),
  // R2 labels clear
  plateMargin: n(6, 'px', TRIAL, 'a label\'s plate reaches this far past its drawn box on every side'),
  labelAlpha: n(0.3, 'alpha', TRIAL, 'a label drawn under this alpha is not yet a label'),
  leastGap: n(0, 'px', TRIAL, 'the least gap between a plate and what it must keep clear of (touching is clear, overlapping is not)'),
  // R3 rest beside the stop
  restShows: n(0.9, 'share', TRIAL, 'a stop and its badge each stay at least this much visible beside a resting piece'),
  // R4 routes
  bends: n(1, 'bends', TRIAL, 'a route bends at most this many times'),
  detour: n(1.25, 'ratio', TRIAL, 'a route\'s way at most this many times the straight line between its ends'),
  stroke: n(3, 'px at 1080p', TRIAL, 'a route\'s stroke at least this wide at 1080p'),
  // R5 a part follows its owner
  partAlpha: n(0.02, 'alpha', TRIAL, 'a part\'s alpha at most its owner\'s plus this'),
  // R7 emphasis
  heroWidth: n(170, 'px at 1080p', TRIAL, 'the hero\'s least drawn width at 1080p'),
  readingPerWord: n(0.3, 's a word', 'StoryReel\'s reading law (reading.mjs); decision 3 of the design', 'a key word is held 0.3 s a word…'),
  readingLeast: n(1, 's', 'StoryReel\'s reading law (reading.mjs); decision 3 of the design', '…and at least this long'),
  // R9 motion measured
  opening: n(6, 's', TRIAL, 'no still stretch in the film\'s first this many seconds'),
  plannedRest: n(1, 's', `${TRIAL} (decision 4: here, not in motion/pace.js, until measured)`, 'a rest the plan lists lasts at most this long'),
  unplannedRest: n(0.5, 's', TRIAL, 'a still stretch the plan does not list lasts at most this long'),
  // R6 the frame
  frame: n(Object.freeze([1600, 900]), 'px', 'StoryReel\'s frame: the drawn record\'s boxes are frame px at 1600 × 900', 'the frame a drawn record is measured in'),
  safe: n(Object.freeze([40, 40, 1560, 700]), 'px', 'StoryReel\'s safe area (KEYWORD.safe: 40–1560 × 40–700 of 1600 × 900)', 'the safe area, unless the plan narrows it (plan.safe)'),
  at1080: n(1.2, 'ratio', '1920 ÷ 1600: the frame\'s px at 1080p', 'a width in frame px times this is its width at 1080p'),
  // ours — what the design leaves to the code
  seen: n(1 / 255, 'alpha', 'ours: one level of an 8-bit channel, the least change a screen shows', 'an alpha under this is not seen; alphas closer than this are equal'),
  bendTurn: n(Math.acos(0.99) * 180 / Math.PI, 'degrees', 'ours: the turn under which fs isometric/hairpins.js reads two stretches as one way (cosine 0.99, about 8.1°)', 'a run of turns that turns at least this much in all is a bend'),
  bendGap: n(40, 'world px', 'ours: longer than a rounded corner\'s stretches (a 90° corner of radius 100 px drawn in 4 stretches has 39 px ones)', 'a straight stretch longer than this ends a run of turns: the corners either side are two bends'),
  plugReach: n(1, 'px', 'ours: a route\'s end inside its plug\'s drawn box, give or take a pixel of rounding', 'how near a route\'s end a plug\'s box must reach'),
  mostPairs: n(1000000, 'comparisons', 'ours: about a second of box comparisons on a laptop, once per critic per check — a check is part of a build and must end; a record that needs more lays thousands of marks over each other, and its first findings already name the fault', 'the most box or segment comparisons one pairwise critic makes in a check; past it the critic stops and a note says how far it got'),
  mostFindings: n(100, 'findings', 'ours: a list a person reads — past it, the first are fixed and the check run again', 'the most findings one critic lists; one closing finding says how many more it found, and their fixes are not worked out'),
  mostFrames: n(216000, 'frames', 'ours: a bound — two hours at 30 samples a second', 'the most frames a drawn record holds'),
  mostMarks: n(4096, 'marks', 'ours: a bound', 'the most marks one frame holds'),
  mostAllMarks: n(4000000, 'marks', 'ours: a bound on the work a check does', 'the most marks a drawn record holds in all'),
});

/** The roles a mark may have: a closed list (design §3). */
export const DRAWN_ROLES = Object.freeze(['hero', 'piece', 'stop', 'badge', 'device', 'route', 'part', 'label', 'keyword', 'legend', 'ground']);
/**
 * The kinds of drawing a mark records (design §3): `path` (shapes, strokes), `text`, `image`, and `opaque` — a layer or
 * a pixel trick whose content the record cannot see, which every check treats as one box.
 */
export const DRAWN_KINDS = Object.freeze(['path', 'text', 'image', 'opaque']);
