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
  // R10 script checks (round 2): decision 6 sets the window and the run as settings — this design's own choice, not
  // measured and not the trial's (the trial had no script check)
  saidAgainWindow: n(8, 's', 'design setting (decision 6): this design\'s own choice, not measured', 'a run of words said again within this long after its last saying ended is said again'),
  saidAgainLeast: n(3, 'words', 'design setting (decision 6): this design\'s own choice, not measured', 'the fewest words a run said again has'),
  speakingRate: n(3, 'words a second', 'ours: a brisk narrator, 180 words a minute — chosen fast, so before a voice exists two sayings are put as close as a brisk voice would say them (a slower estimate would report fewer); not measured', 'before a line is voiced, each of its words as spoken is given 1 ÷ this many seconds, from the line\'s start'),
  wordOverlap: n(0.02, 's', 'ours: one frame of the voice kit\'s aligner (wav2vec2-style models such as MMS_FA step 20 ms), so a word that ends on the frame the next begins is not refused', 'a voice\'s word may end at most this far past the next word\'s start, and a line\'s voice this far past the next line\'s `at`'),
  mostLines: n(20000, 'lines', 'ours: a bound — a long film\'s script with room to spare', 'the most lines a script check reads'),
  mostLetters: n(2000000, 'letters', 'ours: a bound — 200,000 words of ten letters; it bounds the work of saying every line (src/spoken) however the letters fall into words', 'the most letters a script check reads, in all its lines\' texts and their voices\' words'),
  mostWords: n(200000, 'words', 'ours: a bound — over 18 hours of speech at the speaking rate', 'the most words as spoken a script check reads, in all its lines (and the most timed words its voices give, in all)'),
  // ours — what the design leaves to the code
  seen: n(1 / 255, 'alpha', 'ours: one level of an 8-bit channel, the least change a screen shows', 'an alpha under this is not seen; alphas closer than this are equal'),
  bendTurn: n(Math.acos(0.99) * 180 / Math.PI, 'degrees', 'ours: the turn under which fs isometric/hairpins.js reads two stretches as one way (cosine 0.99, about 8.1°)', 'a curve (a run of turns one way) turning at least this much in all is a bend'),
  cornerTurn: n(45, 'degrees', 'ours: half a square corner — a round corner drawn in 4 or more stretches turns at most 22.5° a point, a square one 90°', 'a single turn this large is a corner: a long stretch after it ends its curve'),
  bendGap: n(40, 'world px', 'ours: a stretch longer than this between two square corners keeps them two curves (nearer, they are one curve of their summed turn, which counts the same: two)', 'a stretch longer than this with a corner at either end ends a curve'),
  wiggleTurn: n(5, 'degrees', 'ours: above the 2° a straight line drawn with its heading jittering ±1° turns in any one-way run, below the 8.1° a bend needs', 'a curve too small to be a bend but at least this adds its turn to the weave: turning that cancels out'),
  weaveMost: n(Math.acos(0.99) * 180 / Math.PI, 'degrees', 'ours: the turning one bend needs (bendTurn): a route that zig-zags that much has turned as much as a bend, and cancelled it', 'a route whose turning that cancels out reaches this weaves: a finding of its own'),
  foldMost: n(2, 'world px', 'ours: under a route\'s least stroke (3 px at 1080p, 2.5 frame px): a going-back narrower than the stroke itself does not read as a fold', 'a route running back against its heading by more than this folds'),
  plugReach: n(1, 'px', 'ours: a route\'s end inside its plug\'s drawn box, give or take a pixel of rounding', 'how near a route\'s end a plug\'s box must reach'),
  mostPairs: n(1000000, 'comparisons', 'ours: about a second of box comparisons on a laptop, once per critic per check — a check is part of a build and must end; a record that needs more lays thousands of marks over each other, and its first findings already name the fault', 'the most box or segment comparisons one pairwise critic makes in a check; past it the critic stops and a note says how far it got'),
  mostFindings: n(100, 'findings', 'ours: a list a person reads — past it, the first are fixed and the check run again', 'the most findings one critic lists; one closing finding says how many more it found, and their fixes are not worked out'),
  mostFrames: n(216000, 'frames', 'ours: a bound — two hours at 30 samples a second', 'the most frames a drawn record holds'),
  mostMarks: n(4096, 'marks', 'ours: a bound', 'the most marks one frame holds'),
  mostAllMarks: n(4000000, 'marks', 'ours: a bound on the work a check does', 'the most marks a drawn record holds in all'),
  // round 4 — the planners (design §9). A planned rest's own limit, the sample slack and every planner number.
  openingStill: n(0.5, 's', `${TRIAL}: the trial's freeze detector read still stretches of half a second or more — what "no still stretch in the opening" was measured by`, 'in the opening, a still stretch this long or longer is one (0.44.0; was the settle gap, 0.15 s)'),
  sampleMargin: n(2 / 15, 's', 'ours: two sample intervals at 15 a second, the coarsest rate the plan promises — motion too small to see at a stretch\'s ends lengthens what a record reads by up to that', 'the planners keep each still stretch this far under its limit'),
  homeInset: n(0.5, 'frame px', 'ours: a stop exactly on the safe edge tips over it by a float\'s width after a round trip through a push view; half a pixel no one sees', 'the home framing holds every stop this far inside the safe area'),
  springSettleMost: n(2, 's', 'ours: a role spring that takes longer than this to settle never reads as landing', 'a role\'s spring settles within this, or the planner refuses it'),
  standGap: n(6, 'world px', TRIAL, 'a resting piece stands this far clear of its stop'),
  travelLeast: n(0.6, 's', 'ours: the shortest ride that still reads as travel, not a jump', 'the least time a go takes'),
  travelSpeed: n(800, 'world px a second', 'ours: half a 1600 px frame in a second at zoom 1', 'a go takes at least the stops\' centre-to-centre distance over this'),
  travelMost: n(2.5, 's', 'ours: a ride longer than this drags under a long phrase', 'the most time a go takes, however long its phrase'),
  travelTop: n(1200, 'world px a second', 'ours: 1.5 × travelSpeed — what a 1.25 detour and the docks may add to a ride planned at travelSpeed', 'a drawn ride faster than this, on average, is a finding'),
  runPast: n(6, 'world px', 'ours: a hair past the stand, back on the piece\'s spring (the landing\'s overshoot)', 'how far a landing piece runs past its stand'),
  calloutGap: n(20, 'world px', 'ours: a pointer long enough to read as one', 'a plate\'s first place stands this far from its subject'),
  calloutStep: n(24, 'world px', 'ours: a plate\'s height, nearly', 'each further place stands this much further out'),
  calloutSteps: n(4, 'steps', 'ours: four steps out (to 116 px) before a label has no clear place', 'how many steps out a plate tries'),
  portStub: n(40, 'world px', 'ours: a route leaves its port straight for this long before an elbow', 'the nearest elbow to a port'),
  bendStep: n(40, 'world px', 'ours: as portStub', 'each further elbow stands this much further from its port'),
  bendSteps: n(8, 'steps', 'ours: elbows out to 360 px', 'how many further elbows a route tries from each port'),
  bendRadius: n(40, 'world px', 'ours: inside the 20–400 px round 1 reads as one rounded bend', 'a bend is rounded on this radius, cut to fit its legs'),
  bendArc: n(11.25, 'degrees', 'ours: eight stretches to a square corner — round 1 counts a rounded corner of 4 to 64 stretches as one bend', 'a rounded bend is drawn as one stretch per this much turn, at least 4'),
  routeClear: n(8, 'world px', 'ours: clear of a device by more than a stroke', 'a route\'s stroke keeps this far from every device and other stop'),
  portAngle: n(60, 'degrees', 'ours: a stroke that leaves a port within this of its facing reads as leaving it', 'each end stretch of a route lies within this of its port\'s facing'),
  homeMost: n(1.5, 'zoom', 'ours: an overview\'s home never zooms in further than this', 'the most zoom the home framing takes'),
  closeShare: n(0.8, 'share', 'ours: a close fills most of the safe area', 'a close frames its subject and what shows with it at this share of the safe area'),
  closeMost: n(2.5, 'zoom', 'ours: StoryReel refuses past ×4; the trial\'s closes were about ×2', 'the most zoom a close takes'),
  textLeast: n(16, 'px at 1080p', 'ours: a caption\'s least height on a phone held at arm\'s length', 'a label\'s text is at least this tall on the screen'),
  worldMost: n(100000, 'world px', 'ours: a bound — sixty frames across at zoom 1; a kit drawn further out is a different picture, and the planners\' indexes stay bounded', 'every coordinate and size a kit hands the planner is within this of 0'),
  portReach: n(64, 'world px', 'ours: a port is on its stop\'s face, a plug\'s width or so in front of it — never far off', 'a port lies at most this far from its stop\'s box'),
  mostStates: n(256, 'states', 'ours: a bound — the still record judged by the plan\'s own check', 'the most resting states the plan\'s check samples; past it a note'),
});

/**
 * The springs a planner gives each role (design §4 R7, §9): a damping ratio — the trial's — and a frequency, ours (a
 * hero's landing settles in about half a second). Read by footprint-story/motion's readFeel as {zeta, hz}.
 */
export const SPRING_ROLES = Object.freeze({
  hero: Object.freeze({ zeta: 0.5, hz: 3 }),
  piece: Object.freeze({ zeta: 0.8, hz: 3 }),
  device: Object.freeze({ zeta: 0.8, hz: 3 }),
  text: Object.freeze({ zeta: 1, hz: 3 }),
});

/** The roles a mark may have: a closed list (design §3). */
export const DRAWN_ROLES = Object.freeze(['hero', 'piece', 'stop', 'badge', 'device', 'route', 'part', 'label', 'keyword', 'legend', 'ground']);
/**
 * The kinds of drawing a mark records (design §3): `path` (shapes, strokes), `text`, `image`, and `opaque` — a layer or
 * a pixel trick whose content the record cannot see, which every check treats as one box.
 */
export const DRAWN_KINDS = Object.freeze(['path', 'text', 'image', 'opaque']);
