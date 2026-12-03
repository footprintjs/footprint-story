# choreography — who moves, where, when, and what stays still meanwhile

`footprint-story/choreography`. Rounds 1 and 2 of [docs/design/2026-12-choreography.md](../../docs/design/2026-12-choreography.md):
the critics, over plain data — round 1 over a film's drawing, round 2 over its script ([below](#round-2--the-script-checks)). A tool records what its kit draws — frame by frame, each mark's box, alpha, owner, role
and a digest of its drawing (the **drawn record**, design §3) — and hands it here with what the drawing cannot say (the
plan: who may react, which rests are meant, the routes' ways). Each critic says in words what is wrong and the fix.
Nothing here draws or touches a canvas; StoryReel fills the record (round 3) and words the findings at their time.

```js
import { checkChoreography, readDrawn, quietStage, CHOREOGRAPHY } from 'footprint-story/choreography';

const { findings, notRun, measures } = checkChoreography({ drawn: frames, plan: { reactions: [{ of: 'hero', mark: 'b1', because: 'lights as it lands' }] }, framings: { home: { z: 0.62, tx: 800, ty: 370 } } });
// findings: [{ critic: 'quiet-stage', who: 'b1', level: 'warn',
//              message: '"b1" changes while "hero" travels (10.0–11.0 s, settled 11.15 s)',
//              fix: 'start it at 11.15 s or later, or declare it a reaction of "hero" with a reason' }, …]
// notRun:   [{ critic: 'route-shape', message: 'not run: the plan has no routes (plan.routes)' }, …]
// measures: { 'quiet-stage': [{ who, value, basis }, …] | null, … }   what each critic judged, and the numbers it read
```

**Why critics first.** A check over a kit's drawing needs nothing but the record, so a project can call these from its
own tools at once, before StoryReel can record a kit (round 3) and before any planner exists (round 4). The planners
will be pinned to pass these critics, or say why.

## The files

| file | one job |
|---|---|
| `numbers.js` | `CHOREOGRAPHY`: every number, its unit and its basis (`'trial setting'` for the trial's); `DRAWN_ROLES`, `DRAWN_KINDS` |
| `read.js` | reading a caller's values by their own stored fields, refusals in words (this door's own copy, as every door keeps) |
| `drawn.js` | `readDrawn`: the record checked, refused naming the frame and the field |
| `owners.js` | chains of owners in linear time: a ring found in one pass, who a mover owns settled once per frame |
| `plan.js` | the plan and the framings, read |
| `glossary.js` | the glossary, read: `{thing: [names]}` or `{thing: {names, not}}` (round 2) |
| `input.js` | the check's input read once, remembered, so ten critics read nothing twice |
| `boxes.js` | boxes in the world and on the frame; covered shares cut exactly by `src/plane/polygon.js` |
| `ways.js` | a route's way: length, bends, folds, crossings, how far it runs inside a box (`src/plane/slab.js`) |
| `marks.js` | marks across frames: by name, up their owners, compared between two samples |
| `flights.js` | when each mover travels, from its first moving frame to its settle |
| `work.js` | a pairwise critic's work bound: comparisons counted against `CHOREOGRAPHY.mostPairs`, then a stop note |
| `index.js` | a box index: the boxes meeting a box, from a sort, so a frame's pairs cost n log n plus the pairs that meet |
| `nearest.js` | the nearest clear side, the fix a label or a resting piece is offered — found from the edges, not by trying pixels |
| `words.js` | numbers as messages say them, one rule each |
| `finding.js` | a critic's finding checked |
| `critics/` | one critic a file (`critic.js` their shape, `all.js` their order) |
| `judge.js` | one critic judged: its findings listed by one rule (at most 100, warnings first, the rest counted), or why it did not run |
| `steps.js` | the check as named steps: `checkChoreography`, and the list `footprint-story/choreographyflow` runs as a chart |
| `lines.js` | round 2: a script's lines read, refused naming the line and the field; their words as said, worked out once |
| `said.js` | round 2: a line's words as a voice says them (the spoken map, the aligner's split), and each word's time on the film |
| `repeats.js` | round 2: runs of words said again — the one repeated-phrase rule, linear in the script's length |
| `names.js` | round 2: where a script says a glossary name, word by word, the longest name first |
| `script.js` | round 2: `saidAgain` and `oneName` on their own, before any drawing exists |
| `slack.js` | 0.44.0: how well a duration read from samples is known — one sample interval at each end; `keyword-hold` reports a hold short only past it |
| `reading.js` | 0.44.0: the reading law once — a text's need, its entrance, and how long a still screen may last while it is read |
| `planners/` | round 4: the planners, one job a file — [below](#round-4--the-planners) |

## The critics

| critic | rule (design §4) | judges | not run when |
|---|---|---|---|
| `quiet-stage` | R1: from a mover's first moving frame until it settles (0.15 s after), nothing else changes — box, alpha or sig — but its own marks and parts, the camera, and declared reactions | every flight; every change inside one (a note when the record ends before the mover settles) | one frame |
| `labels-clear` | R2: a label's plate (its box + 6 px) keeps clear of devices, the hero, stops, the legend and other plates; inside the safe area; under 0.3 alpha it is not yet a label | every label against what it lies over, at its worst frame | no label or key word |
| `rest-beside` | R3: a resting piece leaves its stop and the stop's badges each 90 % visible | every resting piece against each stop it covers | no piece rests while a stop is drawn |
| `route-shape` | R4: at most one bend (counted by turning), no weave, no fold, detour ≤ 1.25, stroke ≥ 3 px at 1080p, under no device, crossing no route, a plug at each end | each route of `plan.routes` | no routes in the plan |
| `owner-alpha` | R5: a part's alpha ≤ its owner's + 0.02 | every owned mark drawn beside its owner (a note for an owner drawn in no frame) | no owned mark; or none drawn in a frame with its owner |
| `stray-after-hide` | R5: when an owner hides, its marks go, nothing unowned stays in its last box, nothing in that box changes as it fades | every hide (a note for an owner drawn in no frame) | no mark has an owner |
| `home-frame` | R6: every stop inside the safe area under `framings.home`; an overview leaves home only on a named moment; a drill-down starts home and comes back | each stop; each stretch away from home (a note when no stop is drawn) | no `framings.home`; or no stop drawn and the camera never leaves home |
| `hero-size` | R7: the hero at least 170 px wide at 1080p | each hero, at its narrowest | no hero |
| `keyword-hold` | R7: a key word held by the reading law, 0.3 s a word and at least 1 s, from whole to leaving | each showing (a note for one cut by the record's ends short of its need) | no key word; or every showing cut short by the record's ends |
| `rests` | R9: a planned rest ≤ 1.0 s, an unplanned stillness ≤ 0.5 s, none in the opening 6 s | each still stretch (a note for one cut by the record's ends short of its limit) | one frame |
| `said-again` | R10 (round 2): no run of 3 or more words said again within 8 s | every run of the script's words (a note for a line written without spaces) | no lines; every line silent |
| `one-name` | R10 (round 2): a thing is called only by its glossary names, never by one on its not-list; no name two things share | the glossary; every name said in the lines (notes: a not-name another thing owns, a thing never named, a line without spaces, no lines, names on screen) | no glossary |

A record with **no marks** gives `not run: the kit marks nothing (owned(…))` from every drawn critic, never a pass (case 34);
the two script critics read the lines and the glossary, not the drawing, and give their own reasons.
A critic that had something to judge and found it clear says so in `measures` (a quiet stage with no flight, labels
that lie over nothing). What a critic **could not judge** is never passed in silence: a key word cut by the record's end,
an owner drawn in no frame, a record that ends before a mover settles are each a `note` finding naming what and why; when
nothing at all could be judged the critic is `not run` with its true reason (`idleFor`). So "passed", "could not tell"
and "never looked" are three different answers.

**At most 100 findings a critic** (`CHOREOGRAPHY.mostFindings`), **the most severe first**: every warning is listed before
any note. Past them one closing finding says exactly how many more of each level were found (`998900 more quiet-stage
warnings and 1000 more notes not listed (the first 100 are)`), their fixes are not worked out and their measures are
dropped: a frame of a thousand pieces moving at once is a list a person can read.

**At most 1,000,000 comparisons a critic** (`CHOREOGRAPHY.mostPairs`, once per check): every box or segment comparison
the pairwise critics make (labels-clear, rest-beside, route-shape's crossings and devices, quiet-stage's flights against
changes) counts against it. Past it the critic stops — between two frames, flights or pairs of routes — and adds a note,
always listed: `rest-beside stopped after 1191756 comparisons (…): frames 0 to 2 of 20 judged (to 3.00 s); the frames from
3.00 s on not judged — not passed`, with its fix (check fewer frames or routes at once). A check is part of a build: it
ends, and says how far it got.

**The critic shape** is StoryReel's and footprint-story/human's (`src/human/critics/contact.js`): `{name, limit, idle,
idleFor(input), measure(input, {count?}), finding(value, who, basis)}` (`count`: a test's counter of box comparisons). One difference, on purpose: `measure` gives a **list**, one entry
`{who, value, basis}` per thing judged, where a human critic gives one number for one move. A drawn record holds many
subjects — every label, every route — and one entry each keeps "which one, and how far over" in the record. Each critic
is exported by name and may be called alone (`quietStage.measure({drawn})`): the input is read first.

## Readings

Where the design leaves a choice, this is the reading taken — the one that reports more, unless said.

- **Messages.** The case table writes a finding as its message, then ` · fix: ` and its fix; `findings` keep the two
  apart (`message`, `fix`). Where the case table shortens a fix, section 4's words are used whole: quiet-stage's fix
  ends `… or declare it a reaction of "hero" with a reason` (case 2 stops at `"hero"`). Times on the film are said to a
  tenth (`95.0 s`), a time to wait for to a hundredth rounded up (`11.15 s`), a duration to a hundredth (`0.62 s`, `0.6 s`).
- **A view** is `{z, tx, ty}` with frame = world × z + [tx, ty] — the canvas's `setTransform(z, 0, 0, z, tx, ty)`.
  The design names the fields, not the law.
- **"px a frame" is a speed**: 0.2 px a frame at 30 frames a second (`CHOREOGRAPHY.filmRate`), so a record sampled at
  15 or 60 a second reads alike — two samples Δt apart moved when a box moved more than 0.2 × 30 × Δt px, both in the
  world and on the frame (so a camera move is no move). A mark that is not a mover has **changed** when it differs from
  itself at the flight's opening sample by more than 0.2 px, one 8-bit alpha level (1/255, `CHOREOGRAPHY.seen`), or its
  sig — a slow fade that never steps far in one frame is still a change.
- **Movers** are `hero` and `piece` marks, and any mark `plan.movers` names. A flight runs from the sample before the
  first moving sample to the last moving one; two runs closer than the settle gap are one flight. Groups are written
  as an order is (`'(a b)'`, read by footprint-story/motion's `readTurns`). Two movers that travel at once ungrouped are
  each found moving in the other's flight. The message says `enters`, `leaves`, `changes` (alpha or sig) or `moves`
  (box only); a change after the last moving frame and before the settle says `… 0.05 s after "hero" stops; it may
  enter at 11.15 s` (case 4).
- **Unowned marks** have no name to follow: they are paired in the order drawn, and one more or fewer is one entering
  or leaving. So one unowned mark entering ahead of N others reads as each of the N changing: it **over-reports, never
  under-reports** — the fix is the same, draw them inside `owned(…)`.
- **A named mark has a role** (null only for an unowned one) and **keeps it** through the record (a role that changes is
  refused, naming both frames); **ownership is a tree** — a ring of owners is refused. Anything thrown while reading (a
  Proxy's trap) is refused as this door's own refusal, naming the frame and the mark.
  Mark `kind` is a closed list (`path`, `text`, `image`, `opaque`), as roles are; `note` is optional words.
- **labels-clear** keeps plates clear of devices, the hero, stops and the legend (the rule names the first three; the
  inputs name stops and the legend too, so all are kept clear) and of other plates, and keeps plates inside the safe
  area. A key word is exempt from the mark it rides only when the plan says so (`keywords: [{id, rides}]`), never from
  a device. A label's text and pointer are not seen in a box, so pointers are not checked.
- **rest-beside**: a piece rests at every frame outside its flights; "its stop" is every stop it covers; a stop's
  badges are the `badge` marks it owns. The fix's room means no other device, stop, badge, piece, label or legend under
  the moved piece, inside the safe area. Both nearest-side fixes are the least whole-pixel move toward up, right, down
  or left (ties in that order), found from the edges of what lies in the way (`nearest.js`). A fix is worked out at the
  frame where the fault is worst; when the label (or piece) or what it lies over moves in the record, the fix says so
  (`… where it lies over most (6.0 s) — it moves, so check again`).
- **route-shape** reads each way from the plan (`routes: [{id, from, to, points, width}]`, world px): the drawn record
  holds boxes, not ways. **Bends are counted by turning, not by corner points — one rule** (`ways.js · turningOf`):
  1. a *curve* is a run of turns all one way; it ends where the turning changes hand, or at a stretch longer than
     `bendGap` (40 px) with a *corner* — one turn of at least `cornerTurn` (45°) — at either end;
  2. a curve turning less than `bendTurn` (8.1°, the cosine 0.99 isometric/hairpins.js reads stretches by) is no bend;
     otherwise it is max(1, round(turn ÷ 90°)) bends — a 90° corner one, a U two, square or round, near or apart;
  3. a curve too small to be a bend but at least `wiggleTurn` (5°) adds its turn to the route's **weave** — turning that
     cancels out — reported on its own when it reaches `weaveMost` (8.1°): `route "a→b" weaves: 70° of turning that
     cancels out, in turns too small to be bends`. Smaller curves are a line's own jitter and add nothing.
  So a straight line whose heading jitters ±1° (its one-way runs turn at most 2°) has no bend and no weave; one rounded
  corner of radius 20 to 400 px in 4 to 64 stretches is one bend; a U or a Z of square corners is two at any spacing; ten
  alternating 7° turns weave 70°; an S is two. **What a bare list of points cannot tell:** a round corner of radius 400
  drawn in 4 stretches (156 px apart, 22.5° each) and four separate 22.5° turns 156 px apart are the same points; the rule
  reads both as one curve — every rounded corner one bend, as the design asks — so two gentle turns the same way far
  apart (neither a corner) count as one bend of their summed turn. A square corner is never merged across a long
  stretch. A **fold** is measured against the route's heading from its start to its end (a way that only goes forward
  never runs against it, however it jitters sideways; a per-axis measure counted the jitter), and reads as one past
  `foldMost` (2 px, under the least stroke's width). A
  **fold** is measured per axis — how far the way runs back along x or y — because hairpins counts in tiles of the
  isometric grid. "Under" is a device drawn after the route in the frame. A plug is a `part` owned by the route whose
  box reaches the end, give or take 1 px. A route in the plan that is drawn in no frame is a finding of its own.
- **home-frame**: a frame is at home when its view puts each corner of the frame within 0.2 px of where home puts it.
  The fix prints the **whole home view**, `home {z, tx, ty}`: the zoom about the safe area's centre that keeps every stop
  inside, rounded down to a hundredth, its offsets to a hundredth, checked as printed (a zoom alone, with home's own
  offsets, would zoom about the frame's corner and not clear the finding). With no `plan.film` the film is an **overview** (the
  stricter grammar); named moments are spans, `moments: [{at, until, why}]`.
- **hero-size** judges every frame the hero is seen, an entrance that grows it from nothing included.
- **keyword-hold**: "whole" is the showing's fullest — alpha within one level of its highest, box within 0.2 px of its
  widest and tallest. Words are counted from `plan.keywords[].text`; a key word the plan does not spell is held to the
  least, 1 s, and named by its mark. A showing cut by an end of the record (`cut`: `start`, `end` or `both`) that has
  not yet held long enough cannot be judged — its length is unknown — so it is a `note` naming the word and the end (one
  that already held long enough read, and passes); when no showing can be judged the critic is `not run`.
- **A record that starts or ends inside a flight** says so in a note: `the record starts at 10.50 s with "hero" already
  travelling: a change before its start is not seen`, and its twin at the end (`… before "hero" settles (11.15 s)`, or
  `11.05 s at the earliest` when the mover is still moving at the last frame). Times compared with each other are said
  at one precision, a hundredth.
- **rests**: the screen changes when any mark enters, leaves, or changes alpha, sig or its frame box faster than 0.2 px
  a frame — a camera move is motion here. In the opening a stillness counts once it outlasts the settle gap (0.15 s),
  planned or not; a planned rest is a still stretch that holds its `at`, listed in `plan.plannedRests` (named apart from
  round 4's `rests`, where a resting piece stands). A stretch that runs off an end of the record is judged as far as it
  is seen: already past its limit, a warning; short of it, a note (it may run on past the record).
- **The glossary** is judged by round 2's `one-name` critic (its readings are below).
- **0.44.0 — durations read from samples, and the reading law in one place.** A change drawn between two samples is seen
  at the later one, so a key word's hold read from samples can be shorter than the truth: `keyword-hold` reports a hold
  short only past one sample interval (`slack.js`). A still stretch is the other way round (read ≤ real), so `rests` and
  quiet-stage's settle judge the read value as it is. A planned rest may name what is read, `plannedRests: [{at, why,
  reads?}]`, and is judged by what the reading law gives that text (`reading.js · readingHoldMost`: its reading time from
  whole plus its entrance, at least 1.0 s) — never by a number handed in. In the opening a still stretch is 0.5 s or more
  (`CHOREOGRAPHY.openingStill`: the trial's detector's own threshold). `keyword-hold` reads a word's size in the world (its
  frame box over the camera's zoom), so a word shown while the camera pushes is not read as never whole.

## Bounds

At most 216,000 frames, 4,096 marks a frame and 4,000,000 in all (`CHOREOGRAPHY.mostFrames`, `mostMarks`,
`mostAllMarks`), and 100 findings a critic (`mostFindings`). Owner chains are walked in time linear in a frame's marks
(`owners.js`). Each pairwise critic makes at most `mostPairs` comparisons (`work.js`), then stops with a note. Pairs of
marks — labels and what they lie over, pieces and stops, a route and the devices on its frames, two routes' stretches —
are found through a box index (`index.js`; a route's stretches in a segment index, two routes only when their boxes meet): n log n to sort, then the marks near each, so all n² only when every mark lies over every other, and each
of those pairs is then a finding (counted, not listed past 100). The nearest side sweeps the edges in its way, never
pixel by pixel. The changes inside one window of frames are found once, however many flights share it. All counted in
box comparisons, never timed: `test/choreography-cost.test.js` (4,096 marks: at most 4·n·(k + 1), k the most marks one
mark meets; at the bounds — 1,024 routes of 256 points in one region, 4,096 marks a frame over many frames — never more
than `mostPairs` plus one frame's or one pair's work, the note giving the exact count) and `test/choreography-owners.test.js`.

## Doors

This door reaches its own folder, the seed rule (`src/seed/seeded.js`, the record's digest), the plane leaf
(`src/plane/`), the turns reader (`src/motion/turns.js`) and, since round 2, the spoken leaf (`src/spoken/`: the shown↔spoken
map and the aligner's word split, the one law the main door hands out); since round 4 the spring law (`src/motion/spring.js`:
a role's settle, readFeel's `{zeta, hz}`), the timing leaf (`src/timing/minJerk.js`, `src/timing/cameraPace.js`: a ride and a
push on the minimum-jerk law at the shared camera pace, moved out of the shot door so both time a camera alike) and the
layout's framing rule (`src/layout/frame.js` · frameZoom) — each a file that imports nothing outside its own leaf; nothing
else (`test/doors.test.js`). It runs anywhere.

## Round 2 — the script checks

Two checks that read a film's **script**, so a wording fault is caught before any voice is recorded (design §4 R10,
§5 round 2, decision 6). They need no drawn record: call them on their own, or hand `lines` (and a `glossary`) to
`checkChoreography`, which runs them after the drawn critics.

```js
import { saidAgain, oneName } from 'footprint-story/choreography';

saidAgain([{ id: 'a', text: 'They waited in the same place.', at: 30, words }, { id: 'b', text: 'And then, in the same place, it rained.', at: 33, words }]);
// findings: [{ critic: 'said-again', who: 'b', level: 'warn', message: '"in the same place" again at 34.0 s (said at 31.2 s)', fix: 'reword one' }]
oneName([{ text: 'Pay at the till.', at: 11 }], { counter: { names: ['counter'], not: ['till'] } });
// findings: [{ critic: 'one-name', who: 'lines[0]', level: 'warn',
//              message: '"counter" is called "till" at about 12.0 s; its names are "counter"',
//              fix: 'say "counter", or add "till" to its names (and take it off its not-list)' }, …]
```

A line is the narration step's line (`{id, text}`, `src/voice/narrate.js`; `''` says nothing) with what a check needs to
time it: `at` (its start on the film, seconds; left out, where the line before it ends), `words` (the voice's timed
words `[{text, start, end}]` from the line's start, as `footprint-story/voice · clipFor` gives a clip's), `slots` (as
`spokenMap` takes them). `saidAgain(lines, {window, least, rules})` and `oneName(lines, glossary, {rules})` give
`checkChoreography`'s shape for their one critic: `{findings, notRun, measures}`.

### What already existed, and what this round built on it

- **`src/storyboard/toldTwice.js` covers none of `saidAgain`.** It is a storyboard *shape* ("one picture, told twice": a
  cast acts a system out, then the same story runs again for real) — a story told twice on purpose. It has no notion of
  a phrase, a window or a time, and nothing to generalise. Its `saysName` check (a callout says both names) is the one
  name rule the storyboard door has.
- **`src/storyboard/words.js · saysName`** asks whether a *text shows* a name, as written, whole word, any case. A script
  check asks whether a *voice says* it, and where (which word, so when). `one-name` therefore matches names in the line's
  words as spoken (`names.js`), the same words `said-again` compares. What `saysName` knew about scripts written without
  spaces (`UNSPACED`) moved to one leaf, `src/spoken/unspaced.js`, which both now read — not a second copy.
- **The one tokenizer**: a line's words as a voice's aligner splits them, each compared as `normSpeech` compares — the rule
  the recorded takes already matched lines by (`src/voice/takes.js · wordsOf, matchKey`). It moved to
  `src/spoken/words.js` (the voice door re-exports it from `takes.js` as before; the main door hands out `wordsOf`), so the
  voice door and the script checks split a line one way.
- **"Numbers and abbreviations as spoken"**: the shown↔spoken map (`src/spoken · spokenMap` with `autoRules()`, or the
  rules the voice was made with) — "3" is said "three", "UI" "U I". The checks never compare the text as written.
- **"A line"**: the narration step's `{id, text}` line; no second notion. Times come from a clip's `words` (the voice
  cache's own record) or from the estimate below; the storyboard door's scenes carry no times, so they are not a source.
- **Not there before, built here**: an estimate of speaking time (nothing in the library had one), the repeated-run
  search (`repeats.js`), the name search (`names.js`), and the glossary's `not` list.

### Readings

Where the design leaves a choice, the reading that reports more.

- **Where times come from, so the 8 s window means the same.** Every word as spoken has a start and an end on the film.
  With a voice (`words`), the voice's own: a word takes its start from the voice word its first letter is in and its end
  from the one its last letter is in (`said.js · timed`), so an aligner that splits or joins words still times each. The
  voice's words must spell the line as spoken, letter for letter, or they are refused as another text's (the line was
  edited after it was voiced). With no voice, the estimate: word k of a line from `at` is `[at + k/3, at + (k + 1)/3)` s —
  `CHOREOGRAPHY.speakingRate`, 3 words a second (180 a minute), chosen brisk so sayings sit as close as a brisk voice puts
  them; a slower estimate would report fewer. A line with no `at` starts one estimated word (1/3 s) after the last word of
  the line before it BEGAN — voiced or not — never at the largest end it was handed, so one stretched end moves nothing
  after it (no pause assumed: a pause only moves sayings apart). A voice's word ends are held to the next word: an end more
  than `CHOREOGRAPHY.wordOverlap` (0.02 s, one 20 ms frame of a wav2vec2-style aligner) past the next word's start, or past
  the next line's `at`, is refused naming the line and the word; the last word of a line followed back to back is taken
  to end where the next line starts, at the latest. The window is measured the same way in both: from the earlier saying's **last word's
  end** to the later saying's **first word's start** — the time a listener has had since hearing it, which is shorter than
  start to start (so it reports more). The message gives both starts; when either line was timed by the estimate it says
  "about" and "times estimated, no voice yet". Mixed scripts (some lines voiced) are timed line by line.
- **The same words.** Words as spoken (numbers in words; a slot says what it says), split as the aligner splits them (white
  space), compared as `normSpeech` compares: case, punctuation and Unicode forms aside ("In the same place!" = "in THE
  same, place"). "3 apples left" and "three apples left" are the same words; one line letting the rules say "1999" ("one
  thousand nine hundred ninety-nine") and another slotting it as a year ("nineteen ninety-nine") are not, though they show
  alike — the listener hears different words. A hyphenated word is one word ("ninety-nine" → "ninetynine"), as the
  aligner has it.
- **Across sentence and line ends.** A run may cross both: a listener hears one stream ("…by the / window" and later "by the
  window" is "by the window" said again). Time, not punctuation, decides.
- **The rule, in one sentence** (`repeats.js`; the property test's oracle is written from this sentence alone): *at word
  j, take the most recent earlier saying of j's first `least` words that ended before j began; grow the pair word by word
  while the two go on alike and the earlier still ends before j; the run is said again when j starts at most `window`
  seconds after the END of that grown earlier saying.* Growing comes before the gate: a 30-word sentence said twice back
  to back ends its first saying 10 s after it began, and the listener heard it end a moment ago (fixed in review: the
  first cut gated on the first 3 words and passed it).
- **A longer repeat once; overlaps.** A run is reported once, whole (quoted up to 12 words, then "…"). A later saying
  reported covers its words: a run that starts inside it is part of that finding — reported partly, never missed outright.
  So a phrase said three times is two findings (the second against the first, the third against the second), and in
  "b a b a b" (`least` 2) "b a" is said again at word 2 and the "a b" from word 3 is reported inside it. A saying that
  starts inside the earlier one is the same breath, not a saying again ("one two one two one" has no 3-word run said
  again; "one two three one two three" has one). "The most recent earlier saying" is the one compared, not every earlier
  one: an older saying can only end later than the most recent one when the earlier sayings overlap each other (a phrase
  repeating inside a longer one), and comparing every earlier saying would make the search quadratic.
- **Quotes.** A quote is cut first — at most 12 words and 120 letters (code points) of the caller's words — then its
  punctuation at either end is dropped by a scan from each end, so a word of 10,000 combining marks costs 121 steps, and
  no regex that backtracks runs over a caller's words (the spoken map's pause rule had one, `/[.?!]+$/`, quadratic on a run
  of marks: it is a scan now, same result). Combining marks are kept ("café" with a combining accent keeps it). A quote
  is built only for a finding that is kept.
- **Function words count.** "It is a … it is a" is reported. There is no list of function words to pad or skip: such a
  list is one language's and a guess about what matters, which the design leaves out (no synonyms, no stemming). The
  setting is the dial — `least: 4` stops three-word runs of small words. Said here so a reader knows why "of the …" can be
  a finding.
- **Scripts written without spaces** (Han, Kana, Thai, Lao, Khmer, Myanmar): each run between spaces is one "word", so a
  repeat (or a name) inside it is not found. Such a line is a `note` naming it — never a silent pass.
- **What `one-name` can honestly say from a glossary alone.** The glossary is its only knowledge; it never guesses that two
  words mean one thing. From `{thing: [names]}` alone it can say: a name two things share (a warning: said, it could mean
  either), and a thing no line names (a note). It can NOT say "the counter is called the till": nothing in `{counter:
  ['counter']}` ties "till" to the counter. **So the glossary takes one more field, `not`** — `{counter: {names:
  ['counter'], not: ['till']}}`: the words someone might call the thing that are not its names. With it, the design's
  example is produced honestly: `"counter" is called "till" at 12.0 s; its names are "counter"`. A not-name of one thing
  that is a name of another is taken as the other's when said, so calling the first by it cannot be found: a note, not a
  warning and not a pass. A name on its own thing's names and not-list is refused. The thing is quoted as named in the
  glossary (`"counter"`, not the design's "the counter": a thing named "Ana" would read "the Ana"). The longest name
  wins where two could start at one word ("front counter" before "counter"); a shared name said names each thing that
  owns it. Matching is leftmost-longest, so a not-name that starts inside an allowed name is not seen ("red big till", the
  name "red big" and the not-name "big till": the name takes "red big", and "big till" is never read). An empty glossary
  names nothing to judge: `not run: the glossary names no thing`.
- **`checkChoreography` judges the glossary now**, against `lines` when given (by the library's default rules; call
  `oneName` with `rules` for a voice made with others). With a glossary and no lines, the glossary itself is judged and a
  note says the narration was not. **Names on screen are not judged**: the drawn record carries no words (a mark's `note`
  is a recorder's remark, not drawn text), so every check with a glossary adds the note `names on screen are not judged:
  the drawn record carries no words yet (a later round) — not passed`. `checkChoreography` uses decision 6's 8 s and 3
  words; `saidAgain` takes others (`window` up to 600 s, `least` 2 to 32).

### Case table (round 2)

Each row is one test in `test/choreography-script.test.js`. Times "about" are the estimate (3 words a second).

| # | check | input | expected verdict | expected message (words) |
|---|---|---|---|---|
| S1 | said-again | voiced: "They waited in the same place." at 30 s, "And then, in the same place, it rained." at 33 s | warn | `"in the same place" again at 34.0 s (said at 31.2 s) · fix: reword one` |
| S2 | said-again | "the old gate" ends at 3.0 s; said again from 11.0 s (8.0 s later), then from 11.5 s (8.5 s) | warn at 8.0 s; pass at 8.5 s | `"the old gate" again at 11.0 s (said at 1.5 s)` |
| S3 | said-again | "the red door at the end of the hall" in two lines | warn once, whole | `"the red door at the end of the hall" again at about 4.0 s …` |
| S3b | said-again | a 14-word repeat; a 130-letter word | warn, quoted short | `"one two … twelve …"` |
| S4 | said-again | "They sat by the" / "window. All day." / "Now by the window…" | warn (across a line end) | `"by the window" again at about 2.7 s (said at about 0.7 s: …)` |
| S5 | said-again | "3 apples left" / "three apples left"; "It was 1999, then." twice, once slotted "nineteen ninety-nine" | warn; pass | `"three apples left" again …`; — |
| S6 | said-again | no repeat | pass, judged | — |
| S7 | said-again | "Turn the key." three times | two warnings | each against the saying before |
| S8 | said-again | "one two one two one"; "one two three one two three" | pass; warn | `"one two three" again …` |
| S9 | said-again | "It is a cat. It is a dog."; then `least: 4` | warn; pass | `"It is a" again …` |
| S10 | said-again | "In the same place!" / "in THE same, place" | warn | `"in THE same, place" again …` |
| S11 | said-again | a line without spaces | note | `"ja" has words in a script written without spaces (…)` |
| S12 | said-again | only silent lines; no lines | not run | `not run: no line says anything: every line is silent`; `not run: the script has no lines` |
| S13 | said-again | a voice timed as the estimate; a slow voice (2.5 s a word) | warn (no "about"); pass | `"The bridge at dawn" again at 3.3 s (said at 0.7 s)` |
| S14 | said-again | a repeat 9.0 s apart under 8 s, 9 s, 30 s with least 4, least 2 | pass; warn; pass; warn | `"Mix the paint" again at about 10.0 s …` |
| N1 | one-name | `{counter: {names: ['counter'], not: ['till']}}`; "Pay at the till…" voiced, then estimated | warn | `"counter" is called "till" at 11.8 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take it off its not-list)` |
| N2 | one-name | "order" a name of ticket and request | warn | `"order" is a name of "ticket" and "request": said, it could mean either` |
| N3 | one-name | "till" on counter's not-list and a name of drawer | note | `"till" is on "counter"'s not-list and a name of "drawer": … cannot be found` |
| N4 | one-name | a thing no line names | note | `"cup" is never named in the lines (its names are "cup" and "mug")` |
| N4b | one-name | five names; a 50-letter thing | note, quoted short | `… "beaker" and 2 more` |
| N5 | one-name | a clean script | pass, judged | — |
| N6 | one-name | names "front counter", not "counter" | pass; warn on "counter" alone | `"desk" is called "counter" at about 1.0 s` |
| N7 | one-name | name "gate 3"; "GATE three", "Gate 3" | pass | — |
| N8 | one-name | no lines | warn (shared) + note | `names in the narration are not judged: no lines were given (lines)` |
| N9 | one-name | things named `__proto__`, `constructor` | judged as data; no prototype touched | `"constructor" is called "maker" …` |
| N10 | one-name | a line without spaces | notes | `… so a name inside it is not found` |
| N11 | one-name | no glossary | not run | `not run: there is no glossary (glossary: {thing: [name, …]})` |
| N12 | checkChoreography | lines and a glossary beside a drawn record | both critics judge; screen note | `names on screen are not judged: the drawn record carries no words yet (a later round) — not passed` |
| N13 | one-name | `{}`, alone and in checkChoreography | not run | `not run: the glossary names no thing (glossary: {thing: [name, …]})` |
| S15 | said-again | a 30-word sentence twice: back to back; 1, 2, 5 s apart; at 0 and 12 s; a filler line between | warn, once, whole | `"amber river … iron …" again at about 10.0 s (said at about 0.0 s: …)` |
| S16 | said-again | a 9-word sentence ending at 3.0 s, again at 11.0 s (8.0 s), at 11.5 s | warn; pass | `"we walk along the quiet river to the mill" again at about 11.0 s` |
| S17 | said-again | "b a b a b", least 2 | warn once; "a b" inside it | `"b a" again at about 0.7 s` |
| S18 | said-again | 200 words of 10,000 combining marks; a word that counts its letters read; "café" decomposed | 65 warnings; ≤ 121 letters read; mark kept | `"at the café" again …` |
| S19 | (listing) | 5,000 entries offered to `capped` | 100 built, 4,900 counted | — |
| S20 | said-again | a 5000 s word end (hide); a word end at 1000 s (fake); 0.02 s overlap; a voice past the next line's `at` | warn; refused; taken; refused | `lines[0].words[2].end is at most the next word's start (3 s) plus 0.02 s — not 1000` |

Beside the table: every refusal (the line and the field: `lines[1].at is at or after lines[0]'s start (5.0 s) — not 4`;
`lines[0].words spell "other words" and the line as spoken is "two words": …`; the glossary's thing and name); the rules a
voice was made with; the chart (`runChoreographyCheck`) equal to `checkChoreography` with lines and a glossary. Properties
(`test/choreography-script.property.test.js`, seeded): a script with no repeated run of `least` words gives no warning;
said-again warns exactly when a quadratic oracle finds a run said again in the window, estimated or voiced; one-name warns
once per not-name said, at its time. Counted cost (`test/choreography-script-cost.test.js`).

### Bounds (round 2)

Growing on an alignment is remembered (`repeats.js`), so each word of an alignment is grown over at most once; growing on
many alignments together is counted against `CHOREOGRAPHY.mostPairs` (1,000,000) and past it the critic stops between two
words with a note (`said-again stopped after N comparisons …: the words before 12.3 s judged; the words from 12.3 s on not
judged — not passed`). The name index is the glossary's own size: at its bound (1,024 things × 64 names of 32 words,
about 380 letters each) it builds in about 1.1 s on the machine this was written on (the reviewer measured 3.4 s on
theirs; with full not-lists, twice that). That is linear in the glossary's letters, built once per check and before any
critic runs; it is left above the "about a second" of the work bound because a glossary that large is a dictionary, not
a film's, and refusing it would need a second bound on letters with no film that needs it.

At most 20,000 lines, 2,000,000 letters and 200,000 words as spoken (and as many timed words) in a script
(`CHOREOGRAPHY.mostLines`, `mostLetters`, `mostWords`); a line at most 10,000 letters; a glossary at most 1,024 things of 64
names, each name at most 32 words as spoken. The repeated-run search builds one key of `least` words a position, keeps at most
`least` earlier positions a key and grows each word at most once: at most (2·least + 1) steps a word, so 200,000 words of
"a a a …" cost under 1.4 million steps at `least` 3. The name search walks a trie of words from each position, at most as
deep as the longest name: at most 32 steps a word, however many names. Counted, never timed (`test/choreography-script-cost.test.js`).
At most 100 entries of each level are kept whole (`critic.js · capped`) and at most 100 findings listed in all, warnings
first, as every critic's are (`judge.js`); the rest are counted exactly in one closing finding (`66565 more said-again
warnings not listed (the first 100 are)`), the words of those past the kept ones never built.

## Round 4 — the planners

The author writes intent; the planners decide the rest (design §9, its rulings on review and its case table P1–P39).

```js
import { planChoreography, choreographyAt, checkChoreography } from 'footprint-story/choreography';

const plan = planChoreography(intent, kit);        // frozen plain data: what moves when, where it stands, every plate, every route, the views
const frame = choreographyAt(plan, 12.4);           // what a kit draws at 12.4 s: the view, each piece's box, each label's box, plate, pointer and alpha
checkChoreography({ drawn, ...plan.checkInput });   // the critics over the film drawn from it, with no hand translation
```

| file | one job |
|---|---|
| `planners/kit.js` | the kit's side read: things (stops with ports, devices, badges, the legend), pieces, measured texts — world px, bounded (`worldMost`, `portReach`) |
| `planners/intent.js` | the intent read against the kit, its beats walked once in time order so what cannot be played is refused before anything is placed |
| `planners/chains.js` | which routes a go rides: fewest routes, then the shorter distance, then the intent's order; either way unless `oneWay` |
| `planners/time.js` | the springs' times: an entrance's whole (within 1/255), an exit (half), a role's settle, alpha at t, the reading law |
| `planners/seen.js` | what a record sees change, read at 60 a second (the rate that sees least): an entrance's visible steps, a flight's visible motion |
| `planners/schedule.js` | `schedule`: one mover at a time, words after the settle, a change holds its piece |
| `planners/stills.js` | the still stretches a plan leaves, the camera's pushes counted: planned rests (with `most`) and notes |
| `planners/rests.js` | `rest`: where a resting piece stands (the plan's `stands`) |
| `planners/ways.js` | each piece's way, stand to stand along its chain, and the corridors it sweeps |
| `planners/callouts.js` | `callout`: each plate and pointer, each key word |
| `planners/routes.js` | `route: 'one-bend'` |
| `planners/geometry.js` | the plane for the planners: stretches, boxes, rounded bends, a grid walked cell by cell inside the room |
| `planners/views.js` | views: fitting boxes in the safe area, the room, one view between two (the one push law) |
| `planners/frame.js` | `frame: 'home'`: home, the closes, the pushes and what they do to labels |
| `planners/emphasis.js` | springs by role, hero size, key word holds, the change, spots, route strokes |
| `planners/still.js` | the plan's own check: round 1's five spatial critics over its resting states, and the planners' own laws |
| `planners/decide.js` | `decide`: a mechanical fix taken once, the rest reported |
| `planners/steps.js` | `PLAN_STEPS` and `planChoreography`; footprint-story/choreographyflow runs the same list as a chart |
| `planners/strategies.js` | each planner on its own, and `PLANNERS` |
| `planners/sampler.js` | `choreographyAt`: the plan at a moment |
| `planners/findings.js` | a planner's finding, and the listing rule |

### Readings round 4 took

Where the addendum leaves a choice, or where the build had to differ from it, the reading taken and why.

- **One law.** Wherever a planner decides that something is clear, fits or lasts long enough, it asks the critic's own
  function: a route's shape by `ways.js · shapeOf` / `SHAPE_FAULTS` and its crossings by `timesCrossed` (route-shape's own;
  the planner's port angle, clearance and touch tests sit beside them, stricter); a plate's margin in the critic's unit
  (6 frame px, so 6 ÷ home's zoom in the world); a reading hold by `reading.js`; the plan's own check by round 1's critics.
- **Still stretches are read once the camera's pushes are known** (the `frame` step writes `plannedRests`, the schedule the
  flights and changes it saw). A camera move is motion to the rests critic, so a reading hold the camera pushes through is
  no still stretch, and a close's hold is one. The camera is seen moving while any point the kit draws (the hull of its
  things' corners and its routes' ends) steps 0.2 px a frame.
- **A stretch is what a record sees, at the rate that sees least** (`seen.js`): an alpha's last steps under one 8-bit level a
  sample and a ride's first and last creep are drawn but not seen as change, so each change is read as briefly as 60
  samples a second sees it (a spot's veil at its drawn alpha, 1 − share), and every still stretch is kept
  `CHOREOGRAPHY.sampleMargin` (two intervals at 15 a second) under the limit it is judged by. So the plan's promise holds at
  15, 30 and 60 samples a second (the property draws at all three).
- **A reading hold names its text** (`reads`); the critic computes the limit. A stretch that runs out of the opening is
  classed both ways (an opening note and a planned rest or a note), because a record may sample its start just past 6 s.
- **Ports level with each other and something between them have no one-bend way**: every elbow lies on the straight line,
  so the route is kept straight, `clear: false`, and the warning says, kind by kind, what was tried and why it failed.
- **The room**: stands and plates stay inside the safe area under the view that fits the stops, so home is that view by
  construction, held `homeInset` (0.5 frame px) inside the safe area so a float's round trip through a push never tips a
  stop over.
- **Labels and plates live in the world**; a thing fixed to the screen is a legend. A close is checked for every label shown
  while the camera is away, at the close and at 24 views on the way.
- **One alpha law**: every entrance and exit — a label, a key word, a piece shown or hidden, a spot's veil, a strike —
  eases on the text spring; an exit takes half an entrance. A landing's run past is tapered to end exactly on its stand.
- **What is not on screen cannot be named**: a go, a label, a key word, a spot or a close on a piece not shown then, and a
  hide of what is not shown, are refused naming both beats; a group is a list in a go (or `intent.groups`), one group a piece.
- **The decide loop's fixes**: a plate over a drawn way (pass 1 knew only the straight lines), a plate labels-clear finds over
  something, a stand on another piece's way or one rest-beside finds; each is taken once, pass 2 places again with the ways
  known, and what pass 2 does not clear is reported with both tries.
- **Nothing is passed in silence**: a stop at a work bound is a warning; a label asked for and not placed is in `callouts`
  with `placed: false`; `clear` flags are set from the final check; a film that ends before its work is said.

### Bounds (round 4)

An intent holds at most 64 pieces, 1,024 routes and labels, 4,096 beats (a show or a go names at most 64) making at most
8,192 changes on screen and 1,024 closes, 1,024 reactions;
a kit 4,096 things of 16 ports, 64 pieces, 8,192 measured texts, every coordinate within `worldMost` (100,000 world px) of
0 and every port within `portReach` (64 px) of its stop — refused, naming the entry and the field, past any of them. Work
that grows with what the caller hands is counted against `mostPairs` per planner and ends with a note saying how far it got
(never a pass): the routes' candidate tests and the grid cells they walk (`geometry.js · grid` walks only the cells a stretch
crosses inside the room — a stretch 1e9 px long costs the room's width in cells), the callouts' comparisons, the check's
plate-and-stand-on-a-way look-ups (a grid of the ways' stretches); the still record judges what never moves once and at most
`mostStates` (256) resting states, each by what it shows and the things beside it; chains are found in layers, three numbers
a stop and at most 16 trees kept. Loops whose length a
caller could set are fixed or halved: 20 callout places; 22 route candidates, each bend at most 16 stretches; a ride's and a
push's seen motion found by halving (40 steps); a run past scanned over its own settle (under 2 s); a close's labels at 24
views; the schedule's queue a heap and its flights halved; stands against an index built once. Counted, never timed:
`test/choreography-plan-cost.test.js`.
