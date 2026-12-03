# Choreography — a director for pieces that travel, as one chart

Status: design, 2026-12-02. Round 1 built in 0.42.0 (`footprint-story/choreography`, `footprint-story/choreographyflow`;
the readings it took are in `src/choreography/README.md`). Round 2 built in 0.43.0, in the same door (its readings, case
table and the two changes it made to this page — the door, and the glossary's `not` list — are in that README's "Round 2"). Round 4's addendum, the intent and the plan, is section 9; its first half (the planners) is built in 0.44.0, and the readings the build took where it had to differ are in `src/choreography/README.md` · "Readings round 4 took". It follows `docs/design/2026-11-map-flow.md` (a feature as a footprintjs
chart) and the critic shape of `docs/design/2026-11-human-motion.md`. Round 1's case table is at the end of section 6.

## Why

A film trial just finished. One short animated explainer was directed by hand over five takes on top of StoryReel. A
hero piece travelled from stop to stop along routes, names and key words came and went, and the camera kept one wide
home view with a few close-ups. Everything StoryReel could not do was built inside the film project: four checks that
read the film's own frames, a spotlight, a spring law, a cable router, a "change at a stop" beat. The owner locked the
result. The next film should be made with the library and need far less hand direction. That is the test of this page.

Most of what was built by hand is not drawing. It is planning (who moves when, where a label goes, how a route runs)
and checking (did anything else move, does a label sit on a device). Those are numbers in, numbers out, so they belong
here, in footprint-story, where StoryReel and StoryDeck read the same rules. StoryReel draws and words its messages.

The new door is **choreography**: who moves, where, when, and what stays still meanwhile. Film people call this job
blocking; the door is not named that because in code `checkBlocking` reads as "does this check block the build" and
programmers hear blocking I/O ("staging" and "stage" are taken by footprintjs and StoryReel, and "direction" is a
vector in a motion library). It is also kept apart from StoryReel's existing `director` (the camera and acting
proposals of `footprint-storyreel/director`), which this design reuses rather than replaces.

## Rules this design keeps

1. **The author writes intent; the tool decides the rest.** "The hero goes to the next stop on this phrase." Not a
   start time, not a path, not a label's x and y.
2. **The build says in words what it could not do, and gives the fix**, in the entry's own keys.
3. **Every number traces to the record.** The planners and the critics run as a footprintjs chart; its run record
   answers "why does this label sit on the left" and replaces hand-written director's notes.
4. **Numbers here, drawing in the tools.** footprint-story never touches a canvas.
5. **Interface, adapter, strategy.** A planner is a named strategy behind one interface; a kit is an adapter.
6. **Same input, same output.** Every plan is a pure function of its input and of t.
7. **No file over 1000 lines.** Each critic and planner is its own small file with its test beside it.

**About the numbers.** Every number on this page is the trial's setting, chosen by eye over five takes on one film.
None is measured or published. Each lands in one frozen table with its basis written beside it (`'trial setting'`),
so a later measurement replaces it in one place.

## 1. Gap table: what exists today, what is missing

Read from `origin/main` of footprint-story (0.41.0) and footprint-storyreel (0.52.0).

| need | what exists today (file · symbol) | what is missing |
|---|---|---|
| 1. Quiet stage: one mover at a time | sr `attention.mjs` · the `emphasis` check (two focuses or two pulses at once); fs `motion/turns.js` · `readTurns` (`(a b)` = together) | nothing knows what a kit's own pieces are doing; no rule "nothing else changes while a piece travels"; no settle gap; no declared arrival reactions |
| 1. See a kit's drawing | sr `review.mjs` · `wordsAt` (wraps `fillText`), `film/regions.mjs` · `regionsAt` (`{box, path, drawing?}`), `geometry.mjs` · `parts(t)`, `decorative.mjs` · `decorative(ctx, fn)` | no owner, alpha or role for non-text drawing; a check cannot tell a cable from its plug |
| 2. Labels clear of devices, hero, labels | sr `review.mjs` · `words-overlap`, `words-over-drawing` (regions marked `drawing`); fs `isometric/cable.js` · `labelPlace` (a cable's label) | label × hero and label × device for a kit's own drawing; a planner that places a name as a callout (plate + pointer) in clear space on a flat picture |
| 3. A resting piece beside its stop | fs `isometric/cover.js` · `hiddenNames` (a block at rest over a name, isometric only) | a flat-picture rest place, and a critic on how much of the stop and its badge stays visible |
| 4. Routes port to port | fs `isometric/routes.js` · `routes` (no passing under, `crosses`), `isometric/ports.js`, `isometric/hairpins.js` · `hairpins`, `isometric/cable.js` · `cableWay`; fs `motion/ride.js` · `rideProfile`; sr `kits/isometric/ride.mjs` | all of it is on the isometric grid. Missing for a flat kit: a one-bend router; and, for any kit, a critic with a bend limit, a detour bound and a least stroke at 1080p |
| 5. A part inherits its owner's alpha | sr `geometry.mjs` · `mount` (a part stays ON its body, by position) | nothing about alpha or visibility; no stray-mark check after a hide |
| 6. One home frame | fs `layout/frame.js` · `frameZoom`; fs `shot/move.js` · `planCameraMove`; sr `attention.mjs` focus `on: "wide"`, `director/framing.mjs` | a named framing reused by value; a check that every stop sits inside the safe area under it; the overview grammar (stay home, close-ups only on named moments, a push-in always pulls back) |
| 7. Spotlight | sr `attention.mjs` · `spotlight` / `dim` with `share` (0.15–0.85), `pulse`; `speaks.mjs` · `FOCUS_SHARE` | nothing for the trial's 35 %: `share: 0.35` already says it. The veil spares a thing only if `regionsAt` names it, so a kit-drawn hero needs the drawn record (round 3) |
| 7. Spring law by role | fs `motion/spring.js` · `spring`, `readFeel` (`{k, d}`), `settleTime` | a reading by damping ratio `{zeta, hz}` and a role table (hero 0.5, device 0.8, text 1.0) |
| 7. Key word | sr `attention.mjs` · `keyword` (grows from its subject, travels with it); `reading.mjs` (0.3 s a word, at least 1 s) | a key word held to the reading law is not checked (the trial used its own rule; decision 3 keeps the reading law) |
| 7. Hero size | nothing | a critic on the hero's least drawn width at 1080p |
| 8. A stop that changes the piece | nothing (the trial's own kit) | a `change` beat: old label out, struck, new label in, each readable for its reading time |
| 9. Motion measured | sr `review.mjs` · `still` (5 s), `hook` (3 s), `stale`; fs `motion/pace.js` (lesson / promo holds) | a list of planned rests and a limit on each (trial: about 1 s); no still stretch in the opening seconds |
| 10. Script checks | sr `anchors` (a keyed phrase said twice); fs `storyboard/words.js` · `saysName` | the same phrase again within a few seconds; one name per thing across the script (a glossary) — built in round 2 (0.43.0) |

**The three findings that matter most for what NOT to build.**
- The spotlight, the pulse and the key word exist in StoryReel 0.52.0. The trial built them by hand because its
  hero is drawn by its own kit and so has no name `regionsAt` can give. The gap is the **name**, not the effect.
- Closed-form springs with a settle time exist (`motion/spring.js`). The gap is one reading (`{zeta, hz}`) and one
  table, not a second spring.
- Routing, ports, hairpins, label places on a cable and riding a line exist for the isometric grid. The gap is the
  flat case and a shared route critic.

**The three gaps that matter most.**
- **Checks cannot see what a project's own kit draws** (owner, alpha, role, motion). Every rule below waits on this.
- **No quiet-stage rule.** It was the trial's most used check and the one the owner named first.
- **No placement for names and rests on a flat picture.** Labels on devices and pieces on their stops were the most
  common faults the owner pointed at.

## 2. The choreography chart

One chart, `runChoreographyFlow`, with each stage a sub-flow chart of its own. Built the `mapflow` way: a synchronous
`planChoreography(intent, kit)` that a film's compile calls, and the asynchronous chart that composes the very same
functions for the record, pinned equal by a property test. Work is done twice per build, never per frame.

```
read intent → schedule → place → route → frame → emphasise → check → decide? (fix → place … | report)
```

| stage | decides | records (keys written, with reason) | where |
|---|---|---|---|
| read intent | what was asked: pieces, stops, routes, beats on phrases, declared reactions, framings; refuses what cannot be read, naming the entry | `intent`, `refused` | fs reads; sr hands the voice clock as seconds |
| schedule | when each mover leaves and settles; when each word may enter (after the settle gap); which pieces move as one | `movers[]` `{id, from, to, settles, why}` | fs |
| place | where a resting piece stands beside its stop; where each name's callout plate and pointer go; where a key word rides | `stands[]` (*round 4: was `rests[]`*), `callouts[]` with the side chosen and the sides refused | fs numbers; the kit hands sizes and boxes |
| route | each route's way, port to port, at most one rounded bend; the ride along the drawn way | `routes[]` `{points, bends, detour, why}` | fs numbers; sr draws the stroke |
| frame | the home framing's zoom and centre so every stop is inside the safe area; which beats may push in, and the pull back | `framings`, `pushes[]` | fs numbers (`frameZoom`); sr's `director` turns them into focus keys |
| emphasise | spring per role, spotlight share, key word holds, hero scale | `emphasis[]` | fs numbers; sr draws the veil, the plate, the change beat |
| check | runs every critic over the plan and, after a draw, over the drawn record | `findings[]` | fs critics; sr gathers the drawn record and words the messages |
| decide | a finding with a mechanical fix (move a label to its next side, delay a word to after the settle) is taken once and re-checked; anything else is reported | `taken[]`, `reported[]`, the decision's label | fs |

**The loop is bounded.** `decide` loops back to `place` once, so `place` runs at most twice (a `loopTo` with a stated
limit; *round 4 reading*, decision 5's two passes). A fix that does not clear its finding on the second pass is reported
with both tries in the record. WHY: a planner that can move
things forever hides the fault it cannot solve.

**The record replaces the director's notes.** The trial's notes listed, by hand, when each beat landed, how long each
label was readable, every check's result, and why one rest ran over its limit. Each of those is a key in this run:
`movers` (the beats and their seconds), `emphasis` (each readable span), `findings` (the check table), `reported`
(what is still wrong and its fix). `whyFromRecord` (fs `record/why.js`) walks back "why did this word enter at 41.3 s"
to the mover it waited for. What stays human: a taste decision. It goes in the intent as `accept: [critic]` with a
`because` sentence, as StoryReel's motion entries already do, so the record keeps the reason, too.

**Where the doors go.** fs: `footprint-story/choreography` (planners, critics, the numbers; plain data) and
`footprint-story/choreographyflow` (the chart; footprintjs is an optional peer, as for `mapflow`). sr: the recording
canvas, the drawn record of a film, wiring into `storyreel check`, and the new drawn roles.

## 3. The hard problem: how a check sees what a kit draws

The trial's kit drew on a canvas the library cannot see. Its checks reached into the kit with globals (hide this
piece, hold the camera) and compared pixels. Every critic in section 4 needs, per moment: what is drawn, where, at
what alpha, owned by whom, in which role. Four ways to get it:

**(a) The kit declares it.** A function `drawnAt(t) → [{id, owner, role, box, alpha}]` beside the kit's `draw`.
- Cost: low to run. High to write: every kit keeps a second description of its drawing in step with the first.
- Honesty: it reports what the kit **means** to draw. The trial's worst bug was exactly a gap between the two: plugs
  drawn at full black while their cable faded. A declaration would have said "plug alpha = cable alpha" and passed.
- Failure mode: silent. A mark the kit forgets to declare does not exist for any check.

**(b) A pixel witness**, as in the trial: render twice with the mover hidden and the camera held, compare pixels.
- Cost: two renders a sample, 15 samples a second over every flight; the trial's audit was the slowest step of a take.
  It also needs hooks in the kit to hide a piece and hold the camera.
- Honesty: it sees what is really on screen, including things nobody declared. But it cannot say **whose** pixels
  changed: the trial guessed from act windows and printed "unattributed" with a box.
- Failure mode: thresholds. Antialiasing, sub-pixel drift and shadows need tolerances (the trial used 6 of 255, 4
  pixels a cell), and a tolerance hides faint faults. It cannot check alpha inheritance or label roles at all.

**(c) Both, with (b) as a cross-check.** The cost of both and the write burden of (a). The witness catches the
undeclared; the declaration names the owner. Two sources can disagree, and then a person must decide which is true.

**(d) Marked drawing on a recording canvas.** The kit wraps each piece's drawing in one call, the way it already marks
decorative words: `owned(ctx, {id, owner, role}, () => draw…)`. StoryReel hands the kit a canvas that records every
call as it is made, the way `wordsAt` already records every `fillText`: its real extent through the current
transform, its real alpha (`globalAlpha` × the fill's alpha × any layer it lands on), and the mark it was drawn under.
- Cost: one recorded draw per sample, no pixel compare, no hiding, no held camera (the record carries the view, and
  StoryReel knows the view). The kit writes one wrapper per piece, not a second description.
- Honesty: the geometry and alpha are **what was drawn**, not what was meant. The owner is what the kit marked. A call
  drawn outside any mark is recorded as `unowned`: visible to every check, never invisible.
- Failure modes, each said by the check rather than hidden:
  - a piece drawn into an offscreen canvas then stamped with `drawImage`: the layer is one opaque box unless it was
    made with StoryReel's recording `layer()`; the record says `opaque` and the check names it;
  - pixel tricks (`putImageData`, filters): recorded as opaque at the frame's size, with a note;
  - shadows and blur: the extent grows by the blur radius, which the canvas knows.

**Recommendation: (d), with the pixel witness kept as an opt-in, sparse cross-check (`--witness`).** (d) would have
caught the trial's plug bug (a plug recorded at alpha 0.8 under a cable at 0.07) and every label fault, at a fraction
of (b)'s cost, and names the owner exactly. The witness stays for the one thing (d) can miss: content inside an opaque
layer. It is required once: round 3 opens by proving with it that the recorded box equals the painted extent. When the two disagree, the check reports both and passes neither. A kit that marks nothing gets `not run` from
every drawn check, never `passed`, as StoryReel's verdicts already do.

**Where it lives.** The drawn record's shape and every critic over it: fs (`choreography/drawn.js`, plain data). The
recording canvas, `owned`, `layer` and sampling: sr (`footprint-storyreel/drawn`). StoryDeck could fill the same shape
from the DOM later; this page does not cover it.

```js
// the drawn record, one frame (fs reads it; sr fills it)
{ t, view: { z, tx, ty }, marks: [
  { id: 'hero', owner: null, role: 'hero', box: [x0, y0, x1, y1], alpha: 1, kind: 'path', sig: '9f3a…' },
  { id: 'plug-a', owner: 'route-2', role: 'part', box: […], alpha: 0.8, kind: 'path', sig: '41c0…' },
  { id: null, owner: null, role: null, box: […], alpha: 0.4, kind: 'path', sig: 'e7d2…' } ] }   // unowned
```

Roles are a closed list: `hero`, `piece`, `stop`, `badge`, `device`, `route`, `part`, `label`, `keyword`, `legend`,
`ground`. Motion is never declared: a critic finds it by comparing a mark between two samples.

**A mark's content signature (`sig`).** Box and alpha alone miss a piece that changes colour, text or inner drawing
inside the same box at the same alpha. So each mark carries `sig`: a digest of the draw calls recorded under it
(their kinds, styles and arguments), taken in the mark's own coordinates (the transform at the mark's start removed),
so a pure move changes the box and leaves `sig` equal, and a change of content changes `sig` wherever the mark is.
A mark has **changed** between two samples when its box, its alpha or its `sig` differs. An `opaque` layer's `sig`
covers only its own call (the layer's content is unseen; section 3 says so).

## 4. Each rule as a critic or a planner

Every critic has StoryReel's shape (`human/critics/contact.js`): `{name, limit, measure(input) → {value, basis} |
null, finding(value, who, basis) → {level, message, fix} | null}`. `null` from `measure` means "nothing to judge" and
reaches the check as `not run`. Every number lives in one frozen table, `choreography/numbers.js` · `CHOREOGRAPHY`, each with
its basis. Messages are written here in words; StoryReel adds the time and the entry.

**R1. Quiet stage** (critic `quiet-stage`; planner `schedule`).
- Inputs: the drawn record; the movers (from the plan, or found: a `hero`/`piece` mark moving more than 0.2 px a
  frame); declared reactions `{of: mover, mark, because}`; declared groups (pieces named in one breath, written as
  `readTurns`' `(a b)`).
- Numbers: `moving` 0.2 px a frame; `settle` 0.15 s after the last moving frame.
- Rule: from a mover's first moving frame to its settle, no mark changes (box, alpha or `sig`) except the mover's own marks
  and parts, the camera, and declared reactions. A change that matches a reaction and also an undeclared mark counts
  as undeclared.
- Message: `"badge-3" changes while "hero" travels (40.6–41.9 s, settled 42.05 s) · fix: start it at 42.05 s or
  later, or declare it a reaction of "hero" with a reason`. An `unowned` change says `something drawn outside any
  mark changes at [x0, y0, x1, y1] · fix: draw it inside owned(…) so the check can name it`.
- Planner: `schedule` places each word and each non-mover change after the settle gap, and reports one it cannot
  move without passing its phrase.

**R2. Labels clear** (critic `labels-clear`; planner `callout`).
- Inputs: `label` and `keyword` marks; `device`, `hero`, `stop`, `legend` marks; the frame's safe area.
- Numbers: plate margin 6 px; a label under 0.3 alpha is not yet a label; least gap 0.
- Rule: no label's plate overlaps a device, the hero or another label's plate. Names sit on plates with a pointer
  line; a key word that rides with the hero has no pointer and is exempt from the hero, never from devices.
- Message: `label "name-2" lies over device "box-2" (38 % of the plate) · fix: place it as a callout (callout: true),
  or move it 46 px up, the nearest clear side`.
- Planner: `callout` tries the four sides of the subject, then out by steps, in a fixed order; picks the first clear
  place inside the safe area; the pointer runs from the plate's nearest edge to the subject's box. No clear place is a
  finding naming the nearest blocker.

**R3. Rest beside the stop** (critic `rest-beside`; planner `rest`).
- Inputs: the resting piece's mark; its stop's `stop` and `badge` marks.
- Number: the stop and its badge each at least 90 % visible.
- Message: `"hero" rests on stop "stop-4": the stop shows 62 % and its badge 40 % (each needs 90 %) · fix: rest it 84 px
  to the right, the nearest side with room (rest: "beside")`.
- Planner: `rest` puts the piece beside the stop on the side its route leaves by, else the nearest side with room.

**R4. Routes** (critic `route-shape`; planner `route`).
- Inputs: the route's drawn way; the ports at both ends; `device` marks; other routes; the view's zoom.
- Numbers: at most 1 bend, rounded; detour (way length ÷ straight port to port) at most 1.25; stroke at least 3 px at
  1080p; plugs at both ends (each a `part` of the route).
- Rules: one stroke from a visible port to a visible port; no back-tracking or fold (fs `hairpins`); never under a
  device's drawn marks; no crossings; the piece's ride is the drawn way (`rideProfile` over the same points).
- Messages, one each: `route "a→b" bends twice (at most once) · fix: move port "b.in" level with "a.out", or let the
  planner route it`; `detour 1.41 (at most 1.25)`; `stroke 2.1 px at 1080p (needs 3) · fix: width 3.6 at this zoom`;
  `passes under device "box-3" for 40 px`; `crosses route "c→d"`; `the piece leaves its route by 9 px at 12.4 s · fix:
  ride the drawn way`.

**R5. A part follows its owner** (critics `owner-alpha`, `stray-after-hide`).
- Inputs: the drawn record.
- Numbers: a part's alpha at most its owner's plus 0.02; after an owner reaches alpha 0, none of its marks and no
  unowned mark in its last box remains, and no other mark in that box changes (box, alpha or `sig`) as it goes.
- Messages: `part "plug-a" of "route-2" drawn at 0.82 while its owner is at 0.07 · fix: draw the part inside its
  owner's mark so it fades as one group`; `after "route-2" hides at 95.0 s, 2 of its marks remain`.

**R6. One home frame** (critic `home-frame`; planner `frame`).
- Inputs: framings `{home: {…}}`; camera keys naming a framing; stop marks; the safe area; the film's kind
  (`overview` or `drill-down`) and its named close-up moments.
- Numbers: the safe area is StoryReel's (`KEYWORD.safe`: 40–1560 × 40–700 of 1600 × 900) unless the kit narrows it.
- Rules: every stop inside the safe area under home; a key naming home compiles to home's values (by construction,
  since it is read from one entry); an overview leaves home only on a named moment; a drill-down pushes in from home
  and pulls back to it.
- Messages: `stop "stop-7" sits 36 px past the safe area's right edge under "home" · fix: home {z: 0.59, tx: 800, ty: 370}
  keeps every stop inside` (the whole view: a zoom alone, with home's offsets, would not clear it); `the camera leaves "home" at 52.0 s on no named moment (an overview) · fix: name the moment, or stay`.

**R7. Emphasis** (planner numbers; critics `hero-size`, `keyword-hold`).
- Springs by role: `{hero: {zeta: 0.5}, device: {zeta: 0.8}, text: {zeta: 1.0}}`, each at `hz: 3` (*round 4*, section 9),
  read by `motion/spring.js` as `{zeta, hz}` (new) beside `{k, d}`; settle time from `settleTime`, so R1 knows when a mover has come to rest.
- Spotlight: StoryReel's `spotlight` with `share: 0.35`. No new effect.
- `hero-size`: least drawn width 170 px at 1080p. `the hero is 152 px wide at 62.0 s (needs 170) · fix: camera zoom
  0.71 or more there`.
- `keyword-hold`: one hold law, StoryReel's reading law (`reading.mjs`: 0.3 s a word, at least 1 s, counted from
  when the whole word is shown until it starts to leave); a key word is a line to read. The trial's own rule (0.3 s a
  word + 0.5 s) is dropped (decision 3). `"LANDS" held 0.62 s (needs 1.00) · fix: hold it to 13.8 s`.

**R8. A stop that changes the piece** (a drawn role, sr; timing planner, fs).
- Intent: `{change: piece, stop, from: label, to: label, beats: [phrase, phrase, phrase]}`: out, struck, in (*round 4*:
  `stop` for `at`, which names a time in every other beat).
- Rules: the piece rests through the whole beat (R1 holds); each label readable for its reading time; the exception
  to "one word a stop" is named in the record, not silently allowed.
- Message: `the old label reads 0.9 s whole (needs 1.4) · fix: move "struck" 0.5 s later`.

**R9. Motion measured** (critic `rests`).
- Inputs: the drawn record's change per sample; the planned rests the plan lists (`plannedRests: [{at, why}]`, named
  apart from round 4's `stands[]`, where a resting piece stands).
- Numbers: no still stretch in the first 6 s; a planned rest at most 1.0 s; an unplanned rest is a finding at 0.5 s.
- Message: `still 1.07 s at 101.2 s, not a planned rest (unplanned: at most 0.5 s; planned: 1.0 s) · fix: shorten the hold before it by 0.6 s, or
  start the fade sooner`.

**R10. Script checks** (critics `said-again`, `one-name`; fs `choreography` door, at the script, before any voice is spent).
- `said-again`: the same run of 3 or more words (as the voice says them) again within 8 s of its last saying's end.
  `"in the same place" again at 34.0 s (said at 31.2 s) · fix: reword one`. Before a voice exists, words are timed at
  3 words a second and the message says "about".
- `one-name`: a glossary `{thing: [names]}` or `{thing: {names: [names], not: [names]}}`; a thing called by a name on its
  `not` list, a name two things share, a thing never named — in the narration (on screen waits for a drawn record that
  carries words: a note says so).
  `"counter" is called "till" at 12.0 s; its names are "counter" · fix: say "counter", or add "till" to its names (and take
  it off its not-list)`.
- *Changed in round 2 (0.43.0):* the glossary gained `not`. From names alone no check can tell that "till" was meant for
  the counter — that takes knowing the word, and the library knows no words; `not` is the smallest shape that makes this
  example honest. The thing is quoted as the glossary names it (`"counter"`), not "the counter".

## 5. Rounds

**The order the brief proposed:** checks, then planners, then drawn roles, then script checks. **The code changes it
in two places.** First, a check over a kit's drawing cannot reach `storyreel check` before StoryReel can record a kit's
drawing, so the critics (fs) and the recording canvas (sr) are two rounds, the critics first because they need nothing
else and a project can call them from its own tools at once. Second, the script checks are pure, tiny, need nothing
from either round, and act before voice is spent, where a fault is cheapest; they move up to round 2.

**Round 1 — the critics over plain data (fs, `footprint-story/choreography`).**
- API: `CHOREOGRAPHY` (numbers with basis); `readDrawn(frames)` (refuses a bad record, naming the frame and the field);
  `checkChoreography({drawn, plan?, framings?, glossary?}) → {findings, notRun}` (the plan's planned rests in
  `plan.plannedRests`); each critic exported by name
  (`quietStage`, `labelsClear`, `restBeside`, `routeShape`, `ownerAlpha`, `strayAfterHide`, `homeFrame`, `heroSize`,
  `keywordHold`, `rests`).
- The chart's `check` sub-flow (`footprint-story/choreographyflow` · `runChoreographyCheck`) so a check leaves its record.
- Tests: a unit test per critic from the case table; a property test that a record with no change passes R1 and R5;
  a control test that each critic finds the trial's fault rebuilt as plain data (never the trial's code or frames).
- Left out: planners, any drawing, anything StoryReel-specific.

**Round 2 — script checks (fs, `footprint-story/choreography`; built in 0.43.0).**
- API: `saidAgain(lines, {window, least, rules?})`, `oneName(lines, glossary, {rules?})`; both findings with fixes, in
  `checkChoreography`'s shape. A line is the narration step's `{id, text}` with `at?`, `words?` (the voice's timed words) and
  `slots?`. `checkChoreography({…, glossary?, lines?})` runs both after the drawn critics.
- *Changed in round 2:* the door. This page said `footprint-story/storyboard`; the storyboard door reaches only its own
  folder by rule and holds no times, while the number table (`CHOREOGRAPHY`, where decision 6's settings live), the finding
  shape, the listing rule and `checkChoreography`'s glossary are all in `choreography`. The glossary gained `not` (R10).
- Tests: a case table row by row; a property test that a script with no repeated 3-word run gives nothing, and one against
  a quadratic oracle; a counted-cost test at 200,000 words.
- Left out: synonyms (a name is the exact words written), other languages' stemming, names on screen (the drawn record
  carries no words yet).

**Round 3 — the drawn record (sr, `footprint-storyreel/drawn`).**
- **First deliverable: a proof, before any wiring.** A test that the recorded box equals the painted extent, found by
  pixels (the pixel witness, required here and only here), within 1 px, on a small set of calls: a transformed path,
  a clipped path, stroked text, a shadow, and a `drawImage` of a recording layer. It also pins that a pure move leaves
  `sig` equal and a change of colour or text changes it. **If the 1 px bound cannot be met, the round stops and comes
  back to this page** with the calls that failed and by how much; nothing is wired on an unproven record.
- API: `owned(ctx, {id, owner?, role}, fn)`, `layer(ctx, w, h)` (a recording offscreen canvas), `film.drawnAt(t)`;
  one review check `choreography` that samples the film, calls `checkChoreography`, and words each finding at its time and
  entry; `storyreel check --witness` for the sparse pixel cross-check.
- Also: a mark with a role becomes a name `regionsAt` gives, so the existing spotlight, pulse and keyword reach a
  kit-drawn hero with no new effect.
- Tests: golden pins unchanged for every film that marks nothing; a behaviour pin per finding on a small example kit
  (`examples/choreography`); a test that a call outside any mark is recorded `unowned`.
- Left out: StoryDeck's DOM adapter.

**Round 4 — the planners (fs `choreography`, sr wiring).**
- API: `planChoreography(intent, kit) → {movers, stands, callouts, routes, framings, emphasis, findings, …}` (the whole
  shape in section 9); strategies by name (`schedule`, `rest`, `callout`, `route: 'one-bend'`, `frame: 'home'`); `runChoreographyFlow` (the whole chart,
  with the bounded `decide` loop); `{zeta, hz}` in `readFeel` and `SPRING_ROLES`.
- sr: a recipe key `choreography` read by the film; its findings reach `storyreel check`; its framings handed to the
  existing `director` as focus keys.
- Tests: unit per planner; a property test that the plan's own output passes round 1's critics, or reports why
  (planners and critics cannot drift); the `mapflow` equality property (`planChoreography` = the chart's result).
- Left out: the isometric grid, which keeps its own router (`isometric/routes.js`); camera flights (existing).

**Round 5 — the drawn roles (sr).**
- API: a `callout` plate and pointer drawn from round 4's numbers; the `change` beat (out, struck, in); a hero role
  (accent, ground shadow from `shadowOf`, landing glow).
- Tests: golden pins for a new example; behaviour pins for R8's reading times.
- Left out: motion blur and a following camera (the trial used them; they are camera work, a later page).

## 6. Round 1 case table

Each row is one test. "frames" are drawn-record frames at 30 a second unless said. Boxes are `[x0, y0, x1, y1]` in
frame px at 1600 × 900; 1080p widths are those × 1.2.

| # | critic | input | expected verdict | expected message (words) |
|---|---|---|---|---|
| 1 | quiet-stage | hero moves 5 px a frame 10.0–11.0 s; nothing else changes | pass | — |
| 2 | quiet-stage | as 1; badge "b1" alpha 0 → 1 over 10.4–10.6 s | warn | `"b1" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero"` |
| 3 | quiet-stage | as 2; reaction `{of: 'hero', mark: 'b1', because: 'lights as it lands'}` | pass | — (the record keeps the reason) |
| 4 | quiet-stage | as 1; label "L" enters at 11.05 s | warn | `"L" enters 0.05 s after "hero" stops; it may enter at 11.15 s` |
| 5 | quiet-stage | as 1; an unowned mark's alpha changes at 10.5 s | warn | `something drawn outside any mark changes at [..] · fix: draw it inside owned(…)` |
| 6 | quiet-stage | group `(a b)`; a and b move together | pass | — |
| 7 | quiet-stage | hero moves 0.1 px a frame (drift) | pass, not a mover | — |
| 8 | quiet-stage | as 1; badge "b2" keeps its box and alpha, its colour changes (`sig` differs) at 10.5 s | warn | `"b2" changes while "hero" travels (10.0–11.0 s, settled 11.15 s) · fix: start it at 11.15 s or later, or declare it a reaction of "hero"` |
| 9 | quiet-stage | as 1; device "d1" moves 3 px a frame at 10.5 s, `sig` equal (a pure move) | warn | `"d1" moves while "hero" travels …` (as today: a move is a change) |
| 10 | labels-clear | label plate overlaps device by 38 % | warn | `label "L" lies over device "D" (38 % of the plate) · fix: …nearest clear side` |
| 11 | labels-clear | two label plates 4 px apart (margins 6 px each overlap) | warn | `label "L1" over label "L2"` |
| 12 | labels-clear | key word "K" with `rides: 'hero'` over the hero | pass | — |
| 13 | labels-clear | label at alpha 0.2 over a device | pass (not yet a label) | — |
| 14 | rest-beside | hero box covers 38 % of its stop | warn | `the stop shows 62 % … (needs 90 %) · fix: rest it N px to the …` |
| 15 | rest-beside | hero box covers 9 % of the stop, 0 % of the badge | pass | — |
| 16 | route-shape | port to port, one rounded bend, detour 1.10, stroke 3.6 px at 1080p | pass | — |
| 17 | route-shape | two bends | warn | `bends twice (at most once)` |
| 18 | route-shape | detour 1.41 | warn | `detour 1.41 (at most 1.25)` |
| 19 | route-shape | stroke 2.5 px wide in the world at zoom 0.7 (1.75 px in frame, 2.1 px at 1080p) | warn | `stroke 2.1 px at 1080p (needs 3) · fix: width 3.6 at this zoom` |
| 20 | route-shape | a stretch inside a device's mark | warn | `passes under device "D" for N px` |
| 21 | route-shape | crosses another route | warn | `crosses route "c→d"` |
| 22 | route-shape | no plug part at one end | warn | `has no plug at "b.in"` |
| 23 | owner-alpha | route alpha 0.07, its plug 0.80 | warn | `part "plug-a" of "route-2" drawn at 0.80 while its owner is at 0.07 · fix: draw the part inside its owner's mark` |
| 24 | owner-alpha | route 0.50, plug 0.51 | pass (within 0.02) | — |
| 25 | stray-after-hide | owner at 0 at 95.0 s; 2 of its marks at 0.8 | warn | `after "route-2" hides at 95.0 s, 2 of its marks remain` |
| 26 | home-frame | one stop 36 px past the safe area under home | warn | `stop "S7" sits 36 px past the safe area's right edge … · fix: home {z: 0.59, tx: 800, ty: 370}` |
| 27 | home-frame | overview; camera leaves home on a named moment | pass | — |
| 28 | hero-size | hero 142 px in frame (170 px at 1080p) | pass | — |
| 29 | hero-size | hero 126 px in frame (151 px at 1080p) | warn | `the hero is 151 px wide … (needs 170)` |
| 30 | keyword-hold | 1 word, whole on screen 0.62 s | warn | `held 0.62 s (needs 1.00: the reading law, at least 1 s)` |
| 31 | keyword-hold | 4 words, whole on screen 1.30 s | pass (needs 1.20) | — |
| 32 | rests | planned rest 0.9 s; unplanned still 1.07 s at 101.2 s | warn on the second only | `still 1.07 s at 101.2 s …` |
| 33 | rests | still 0.6 s at 2.0 s (inside the first 6 s) | warn | `still 0.6 s in the opening` |
| 34 | any | drawn record with no marks | not run (every critic) | `not run: the kit marks nothing (owned(…))` |
| 35 | readDrawn | a mark with role "bogus" | refused | `frame 12, mark 3: role is one of hero, piece, … — not "bogus"` |

## 7. Decisions (2026-12-02)

Taken as this page recommended, with two edits (1 and 2).

1. **The door is `choreography`** (`footprint-story/choreography`, `footprint-story/choreographyflow`). Not
   "blocking", which code reads as build-blocking or blocking I/O; not "staging" or "stage" (taken by footprintjs
   and StoryReel); not "direction" (a vector in a motion library); not StoryReel's `director`, which keeps its job.
2. **The drawn record (d) is accepted, gated by round 3's proof:** the recorded box equals the painted extent within
   1 px on the named calls, checked by the pixel witness. If it fails, round 3 stops and this page is revisited. The
   witness is otherwise an opt-in cross-check.
3. **One hold law:** StoryReel's reading law (0.3 s a word, at least 1 s) for key words too; the trial's rule is
   dropped. R7 and the case table use it.
4. **The rest limit lives in `CHOREOGRAPHY`**, marked as a trial setting, not in `motion/pace.js`, until measured.
5. **The planner takes a mechanical fix once and re-checks**, two passes at most; everything else is reported.
6. **`said-again`: 8 s and 3 words**, as a setting.
7. **Drawn checks warn** (a `fix` line); only an unreadable record is refused.

## 8. What this does NOT cover

- An ambient background-motion layer. Removed on purpose; the quiet-stage rule would flag one.
- Motion blur and a camera that follows a piece (camera work; a later page).
- The isometric grid's router, which stays as it is; round 4 adds the flat case only.
- StoryDeck's DOM adapter for the drawn record.
- Voice: re-voicing only what changed, and the spoken-to-shown token map.
- A vocabulary of path events for a moving piece (stall, bounce, blocked, loop): the trial built one; it is a
  separate intent family for `human` and needs its own page.
- A legend whose lit rows are a timeline of additions and removals.
- Any claim that the trial's numbers are right for other films. They are where to start.

## 9. Round 4: the intent and the plan

Addendum, 2026-12-02, settled before any code. New numbers join `CHOREOGRAPHY` with their basis ("ours": this package's choice, neither measured
nor the trial's). Times are film-clock seconds: a **phrase** is `[start, end]` (StoryReel's `clock.places`), a **moment** one number; world px are
the kit's units (frame = world × z + [tx, ty]).

**The intent**, written as a StoryReel entry is (a verb, a thing, a phrase), numbers left out. Required: `pieces [{id, starts: stop}]`, `beats`.
Optional: `routes [{id?, from, to}]` (`'a'` = stop a's `out` port, `in` at the far end, or `'a.west'`; id `'a→b'`) · `labels [{id, of, text}]` (a
plate and pointer, of a stop, piece or device) · round 1's `reactions`, `groups` (`'(a b)'`, named in one breath: one mover) · `accept [{critic, who?,
because}]` (a planner finding kept as a note) · `film` (`'overview'` | `'drill-down'`) · `ends` (else the last planned moment) · `strategies`
(`{route: 'one-bend', frame: 'home'}`, the only ones). Beats, one verb each, planned in time order whatever their written order: `{go: piece |
[pieces], to, at, seconds?}` · `{show: label | [labels], at, until?}`, `{hide, at}` · `{keyword: id, text, on: stop | piece, at, until?}` · `{change:
piece, stop, from, to, beats: [out, struck, in]}` · `{spot: thing, at, until}` (share 0.35) · `{close: thing, at, until, why?}` (`why` names it).
`at` is when it may happen, anywhere in its phrase; `until` when it lets go (a phrase's start), as in a StoryReel focus key. Unreadable input is
refused naming entry and field (`beats[3].to names "z": no stop is called that (stops: a, b, c, d)`); what cannot be placed is a finding.

**The kit's side**, plain data; the planner never touches a canvas. StoryReel (the second half) builds it from the kit's layout and measures each
text on its canvas: `{frame?, safe?, things: {id: {role: 'stop' | 'device' | 'badge' | 'legend', box, owner?, ports?: {name: [x, y]}}}, pieces: {id:
{role: 'hero' | 'piece', size}}, measured: {id: [w, h]}, routeWidth?}`, world px. A port faces out of the box side it lies on; an owner ring is refused.

**The plan**, frozen plain data, every entry with the `why` the record keeps: `movers [{id, beat, from, to, route, leaves, arrives, still, settles,
spring}]` · `stands [{piece, stop, box, side, moved?, from, until}]` · `callouts [{id, of, text, box, plate, pointer, side, step, enters, whole,
leaves, clear}]` · `routes [{id, from, to, points, width, bends, detour, clear}]` · `framings {home, [name]: {z, tx, ty}}`, `pushes [{framing, at,
until, back}]` · `emphasis [{kind: spring | keyword | change | spot | hero-size, …}]` · `plannedRests [{at, why}]` · `findings` (house shape, plus
`planner`) · `decisions {passes, taken, reported}` · `checkInput`. **The clash is settled by naming resting places `stands`**: `plannedRests` means
still moments everywhere, and is the very list in `checkInput` = `{plan: {movers, reactions, groups, plannedRests, routes, keywords, moments, film,
safe}, framings}`, so `checkChoreography({drawn, ...plan.checkInput})` needs no translation.

**The strategies**, exported as `planSchedule`, `planRests`, `planCallouts`, `planRoutes`, `planFrame` and the table `PLANNERS`. Ours: `travelLeast`
0.6 s, `travelSpeed` 800 world px/s, `travelMost` 2.5 s, `calloutGap` 20 px, `calloutStep` 24 px × 4, `portStub` 40 px, `bendStep` 40 px × 8,
`bendRadius` 40 px, `routeClear` 8 px, `portAngle` 60°, `homeMost` 1.5, `closeShare` 0.8, `closeMost` 2.5, springs at 3 Hz; trial: `standGap` 6 px.
- **`schedule`**: a go leaves at the latest of its phrase's start, the last mover's settle and the end of any change under way; it travels the rest of
  its phrase, held between `need` (the larger of `travelLeast` and the stops' centre distance ÷ `travelSpeed`, known before any route) and
  `travelMost`; `still` = arrival + its spring's `settleTime`, `settles` = still + `settle`; a group asked together is one mover. Any other change
  starts at the latest of its `at` and the settle of a flight it falls in, and lasts the text spring's settle (an exit half). A start pushed past its
  phrase, or a phrase shorter than `need`, warns; the later time is kept, so R1 holds by construction. Each still stretch it leaves: to 0.5 s
  nothing, to 1.0 s a planned rest, longer a note (the kit may move something there).
- **`rest`**: `standGap` beside the stop, centred on the port it leaves by next (else arrived by, else below; a piece passes through a stop port to
  port). Blocked by a stop, device, the legend, a badge under 90 % or the safe area: round 1's nearest side with room (`nearest.js`), or a warning.
- **`callout`**: a name tries below, above, right, left (a key word above first, no pointer) at `calloutGap`, then out by `calloutStep` four times.
  The plate (box + `plateMargin`) keeps off stops, devices, badges, the legend and plates always, a stand or a way while both show; the pointer
  joins the nearest points. None of the 20 clear: placed where it overlaps least, `clear: false`, a warning naming each side's blocker.
- **`route: 'one-bend'`**: the straight way; an elbow `portStub + k·bendStep` out of the from-port (k 0–8), then straight; the same before the
  to-port; the two square corners. A bend is rounded (`bendRadius`, cut to fit) in max(4, ⌈turn ÷ 11.25°⌉) stretches, so round 1 counts one. A way
  passes with end stretches within `portAngle` of their ports' facing, detour ≤ 1.25, `routeClear` from devices and other stops, no earlier route
  crossed; least detour wins, ties in that order. None: the least-bad kept, `clear: false`, a warning saying what failed.
- **`frame: 'home'`**: the zoom about the safe area's centre that holds every stop, stand, callout and key word, down to a hundredth, at most
  `homeMost`, checked as printed (`keepingView`); stops needing less than the hero floor (`heroWidth ÷ (at1080 × hero width)`) warn. A close frames
  what shows there (`frameZoom`, share `closeShare`, home's zoom to `closeMost`), in at `at`, home at `until`; an overview's close with no `why` warns.
- **Springs**: `SPRING_ROLES` hero `{zeta: 0.5, hz: 3}`, piece and device `{0.8, 3}`, text `{1, 3}`; `readFeel({zeta, hz})` = `{k: (2π·hz)², d:
  2·zeta·2π·hz}`, so `settleTime` serves both (hero 0.4875 s, text 0.3958 s).

**The decide loop.** `check` runs round 1's five spatial critics over the plan's still record (a frame per resting state, under home); the time laws
and the way rule are the planners' own. Pass 1's `place` knows no route, so plates keep off the straight port-to-port lines. A fix is taken once
for a plate over a way, stand or plate (its next place, all blockers known); a callout or stand outside the safe area or holding home under the hero
floor (its next place inward); a stand over a way (its next side). Then pass 2. Taken: `{finding, fix, pass, cleared}`; still there: `reported`
with both tries. Routes, stops, the voice clock and the hero's size have no mechanical fix: reported at once; the decision's label says which.

**Rulings on review (2026-12-02), taken before the build.** The nine choices above stand. Six additions:
- **A planned rest carries what it is**: `plannedRests [{at, why, most?}]`. A reading hold's `most` is that text's reading
  time (the planner sets it; a hand-written one may, up to `CHOREOGRAPHY.plannedRestMost`, 10 s, ours); the round-1 `rests`
  critic judges a planned rest by its own `most`, else the 1.0 s setting. **A duration read from samples is known only to
  within one sample interval**, so `rests`, `keyword-hold` and quiet-stage's settle report only an excess larger than the
  interval around the measured ends (one helper, `slack.js`). Both are "Changed for callers" in 0.44.0 (rows P31, P32).
- **Pieces enter and leave**: `pieces [{id, starts, hidden?}]`; `{show: piece, stop?, at}` puts it at its stand at that stop
  (left out: where it last stood), `{hide: piece, at}` takes it away, each a change scheduled like any other, its alpha on
  the text spring. A go asked of a piece not shown by then (in time order) is **refused**, naming both beats: the order of
  beats is the author's, known before anything is placed.
- **A go may ride a chain, either way**: a route is ridden in both directions unless it says `oneWay: true`. `{go, to}`
  takes the chain of fewest routes from where the piece stands; on a tie the shorter sum of stop-to-stop distances; then
  the chain whose routes come first in the intent. `need` sums the legs' centre distances; the ride is one minimum-jerk
  ease over the whole way by arc length, passing each stop port to port without resting, so the phrase is shared across
  the legs by their length. After routing, the mover's drawn speed (way length ÷ travel) is in its why, and past
  `travelTop` (1200 world px/s, ours) it warns. P26's refusal holds only when no chain joins the two stops.
- **`choreographyAt(plan, t)`** samples the plan, pure: `{t, view: {z, tx, ty}, camera: 'home' | name, pieces: [{id, role,
  box, alpha, travelling}], labels: [{id, of, role: 'label' | 'keyword', owner, text, box, plate, pointer, alpha, struck}],
  spots: [{on, share, w}], change: [{piece, stop, phase, strike}]}`. A piece rides its way by arc length on the minimum-jerk
  law over `[leaves, arrives]`, then runs past by `runPast` (6 world px, ours) and back on its role spring until `still`;
  a push flies in at `at` and back at `until` over the shot door's pace limits (zoom by equal ratios, the centre in a line,
  minimum-jerk progress), the shared part moved to the leaf `src/timing/cameraPace.js`. Every alpha eases on the text
  spring (an exit in half the time). The sampler is what a kit draws; the property test draws its record from it.
- **Labels and plates live in the world** and scale with the camera (a plate measured at home zoom is twice as large on
  screen in a 2× close); a thing fixed to the screen is a `legend`. `frame` warns when a label shown during a push would be
  under `textLeast` (16 px tall at 1080p, ours) or outside the safe area under the close (P33).
- **The room**: `place` keeps every stand and plate inside the safe area under the view that fits the stops (known before
  anything is placed), so home is that view by construction; P23 now reads "a label that fits only outside the room".

**Review round (2026-12-02, the one fix round).** One law: where a planner decides that something is clear, fits or lasts,
it asks the critic's own function (route shape, plate margin in frame px, the reading law). Planned rests name what they
read (`reads`) and the critic computes the limit — `most` is gone; `rests` and quiet-stage's settle take no slack (only
`keyword-hold` does); the opening's still stretch is 0.5 s (`openingStill`, the trial detector's threshold); the planners keep
`sampleMargin` (2/15 s) under every limit and read alphas at 60 a second, so the promise holds at 15, 30 and 60; a list in
a go is a group; what is not on screen cannot be named; anything not placed is `placed: false` and every stop at a bound a
warning; the intent counts closes (1,024) and changes (8,192). Rows: P31 and P32 replaced; P39 adds 60 a second; the
review's own rows are in `test/choreography-plan-review.test.js` (B1, B2, S1–S10).

Plan additions: `pieces [{id, role, size, spring, shown: [{enters, whole, leaves, gone}]}]`; a mover is `{id, pieces,
beat, from, to, routes, reverse, ways, length, speed, leaves, arrives, still, settles, spring, why}`.

**Worked film** (as built in 0.44.0 and pinned by the first test, `test/choreography-plan.test.js` · P1; E of the rulings added the small piece shown at the last stop and its ride back, and the names now leave before the close — a label left out of a close's frame is the frame's warning, D):

```js
const kit = {
  pieces: { hero: { role: 'hero', size: [140, 84] }, reply: { role: 'piece', size: [60, 40] } }, routeWidth: 6,
  measured: { 'name-a': [70, 30], 'name-b': [62, 30], 'name-c': [60, 30], 'name-d': [64, 30], 'tag-old': [96, 26], 'tag-new': [176, 26], berth: [150, 52] },
  things: {
    a: { role: 'stop', box: [120, 300, 240, 420], ports: { out: [240, 360] } }, b: { role: 'stop', box: [540, 300, 660, 420], ports: { in: [540, 360], out: [660, 360] } },
    'badge-b': { role: 'badge', owner: 'b', box: [628, 268, 668, 308] }, c: { role: 'stop', box: [960, 380, 1080, 500], ports: { in: [960, 440], out: [1080, 440] } },
    d: { role: 'stop', box: [1380, 380, 1500, 500], ports: { in: [1380, 440] } }, crate: { role: 'device', box: [780, 380, 860, 440] },
  },
};
const intent = {
  pieces: [{ id: 'hero', starts: 'a' }, { id: 'reply', starts: 'd', hidden: true }],
  routes: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }], ends: 19.4,
  reactions: [{ of: 'hero', mark: 'badge-b', because: 'it lights as the hero lands' }],
  labels: [{ id: 'name-a', of: 'a', text: 'Mill' }, { id: 'name-b', of: 'b', text: 'Ford' }, { id: 'name-c', of: 'c', text: 'Yard' }, { id: 'name-d', of: 'd', text: 'Quay' },
    { id: 'tag-old', of: 'hero', text: 'to: Quay' }, { id: 'tag-new', of: 'hero', text: 'to: Quay, berth 4' }],
  beats: [
    { show: ['name-a', 'name-b', 'name-c', 'name-d'], at: [6.0, 7.2], until: [10.0, 10.4] }, { go: 'hero', to: 'b', at: [6.5, 7.9] }, { go: 'hero', to: 'c', at: [8.4, 9.4] },
    { change: 'hero', stop: 'c', from: 'tag-old', to: 'tag-new', beats: [[10.0, 10.6], [11.4, 11.9], [12.2, 12.6]] },
    { close: 'c', at: [10.4, 10.8], until: [13.6, 14.0], why: 'the change at the yard' }, { keyword: 'berth', text: 'BERTH 4', on: 'c', at: [13.0, 13.6] },
    { go: 'hero', to: 'd', at: [14.2, 15.6] }, { hide: 'hero', at: [16.3, 16.6] }, { show: 'reply', stop: 'd', at: [16.6, 17.0] }, { go: 'reply', to: 'c', at: [17.2, 18.4] },
  ],
};
planChoreography(intent, kit) /* → as built (the first test pins it) */ === { movers: [{id: 'hero', pieces: ['hero'], beat: 1, from: 'a', to: 'b', routes: ['a→b'], reverse: [false], leaves: 6.5, arrives: 7.9, still: 8.3875, settles: 8.5375, travel: 1.4, need: 0.6, spring: 'hero', length: 423.1202, speed: 302.23, ways: [{piece: 'hero', points: [[316, 360], [540, 360], [660, 360], [736, 338]]}], why: 'on its phrase (6.50–7.90 s): 1.4 s (at least 0.60 s, at most 2.50); still 8.39 s (hero spring), settled 8.54 s; rides 423 px, 302 px a second (drawn)'},
    {id: 'hero', pieces: ['hero'], beat: 2, from: 'b', to: 'c', routes: ['b→c'], reverse: [false], leaves: 8.5375, arrives: 9.4, still: 9.8875, settles: 10.0375, travel: 0.8625, need: 0.6, spring: 'hero', length: 468.9577, speed: 543.72, ways: [{piece: 'hero', points: [[736, 338], [736, 360], [845.9688, 360], [852.6842, 360.5677], [859.209, 362.2549], [865.358, 365.0135], [870.9566, 368.7652], [960, 440], [1080, 440], [1156, 440]]}], why: '…'},
    {id: 'hero', pieces: ['hero'], beat: 6, from: 'c', to: 'd', routes: ['c→d'], reverse: [false], leaves: 14.2, arrives: 15.6, still: 16.0875, settles: 16.2375, travel: 1.4, need: 0.6, spring: 'hero', length: 148, speed: 105.71, ways: [{piece: 'hero', points: [[1156, 440], [1304, 440]]}], why: '…'},
    {id: 'reply', pieces: ['reply'], beat: 9, from: 'd', to: 'c', routes: ['c→d'], reverse: [true], leaves: 17.2, arrives: 18.4, still: 18.7833, settles: 18.9333, travel: 1.2, need: 0.6, spring: 'piece', length: 228, speed: 190, ways: [{piece: 'reply', points: [[1344, 440], [1116, 440]]}], why: '…'}],
  stands: [{piece: 'hero', stop: 'a', box: [246, 318, 386, 402], side: 'right', moved: null, clear: true, why: 'right of "a", the side its route leaves by', from: 0, until: 6.5, port: 'out', arrivedBy: null, leavesBy: 'out'},
    {piece: 'hero', stop: 'b', box: [666, 296, 806, 380], side: 'right', moved: {side: 'up', by: 22}, clear: true, why: 'right of "b", the side its route leaves by, 22 px up: device "crate" lies under that side's place', from: 7.9, until: 8.5375, port: 'out', arrivedBy: 'in', leavesBy: 'out'},
    {piece: 'hero', stop: 'c', box: [1086, 398, 1226, 482], side: 'right', moved: null, clear: true, why: 'right of "c", the side its route leaves by', from: 9.4, until: 14.2, port: 'out', arrivedBy: 'in', leavesBy: 'out'},
    {piece: 'hero', stop: 'd', box: [1234, 398, 1374, 482], side: 'left', moved: null, clear: true, why: 'left of "d", the side its route arrives by', from: 15.6, until: 16.5063, port: 'in', arrivedBy: 'in', leavesBy: null},
    {piece: 'reply', stop: 'd', box: [1314, 420, 1374, 460], side: 'left', moved: null, clear: true, why: 'left of "d", the side its route leaves by', from: 16.6, until: 17.2, port: 'in', arrivedBy: null, leavesBy: 'in'},
    {piece: 'reply', stop: 'c', box: [1086, 420, 1146, 460], side: 'right', moved: null, clear: true, why: 'right of "c", the side its route arrives by', from: 18.4, until: null, port: 'out', arrivedBy: 'out', leavesBy: null}],
  callouts: [{id: 'name-a', of: 'a', role: 'label', text: 'Mill', box: [145, 440, 215, 470], plate: [139, 434, 221, 476], pointer: [[180, 434], [180, 420]], side: 'below', step: 0, place: 0, enters: 6, whole: 6.4125, leaves: 10.0375, gone: 10.2438, struck: null, owner: null, anchor: null, clear: true, why: 'below "a": the first place clear'},
    {id: 'name-b', of: 'b', role: 'label', text: 'Ford', box: [569, 440, 631, 470], plate: [563, 434, 637, 476], pointer: [[600, 434], [600, 420]], side: 'below', step: 0, place: 0, enters: 6, whole: 6.4125, leaves: 10.0375, gone: 10.2438, struck: null, owner: null, anchor: null, clear: true, why: 'below "b": the first place clear'},
    {id: 'name-c', of: 'c', role: 'label', text: 'Yard', box: [990, 520, 1050, 550], plate: [984, 514, 1056, 556], pointer: [[1020, 514], [1020, 500]], side: 'below', step: 0, place: 0, enters: 6, whole: 6.4125, leaves: 10.0375, gone: 10.2438, struck: null, owner: null, anchor: null, clear: true, why: 'below "c": the first place clear'},
    {id: 'name-d', of: 'd', role: 'label', text: 'Quay', box: [1408, 520, 1472, 550], plate: [1402, 514, 1478, 556], pointer: [[1440, 514], [1440, 500]], side: 'below', step: 0, place: 0, enters: 6, whole: 6.4125, leaves: 10.0375, gone: 10.2438, struck: null, owner: null, anchor: null, clear: true, why: 'below "d": the first place clear'},
    {id: 'tag-old', of: 'hero', role: 'label', text: 'to: Quay', box: [1108, 502, 1204, 528], plate: [1102, 496, 1210, 534], pointer: [[1156, 496], [1156, 482]], side: 'below', step: 0, place: 0, enters: 10.0375, whole: 10.45, leaves: 11.8625, gone: 12.0688, struck: 11.45, owner: 'hero', anchor: [1086, 398, 1226, 482], clear: true, why: 'below "hero": the first place clear'},
    {id: 'tag-new', of: 'hero', role: 'label', text: 'to: Quay, berth 4', box: [1068, 526, 1244, 552], plate: [1062, 520, 1250, 558], pointer: [[1156, 520], [1156, 482]], side: 'below', step: 1, place: 4, enters: 12.2, whole: 12.6125, leaves: 13.8125, gone: 14.0187, struck: null, owner: 'hero', anchor: [1086, 398, 1226, 482], clear: true, why: 'below "hero" at 44 px: the first place clear (4 tried before it)'},
    {id: 'berth', of: 'c', role: 'keyword', text: 'BERTH 4', box: [945, 308, 1095, 360], plate: [939, 302, 1101, 366], pointer: null, side: 'above', step: 0, place: 0, enters: 13, whole: 13.4125, leaves: null, gone: null, struck: null, owner: null, anchor: null, clear: true, why: 'above "c": the first place clear'}],
  routes: [{id: 'a→b', from: 'a.out', to: 'b.in', points: [[240, 360], [540, 360]], width: 6, bends: 0, detour: 1, clear: true, family: 'straight', why: 'straight: detour 1.0 (at most 1.25)'},
    {id: 'b→c', from: 'b.out', to: 'c.in', points: [[660, 360], [845.9688, 360], [852.6842, 360.5677], [859.209, 362.2549], [865.358, 365.0135], [870.9566, 368.7652], [960, 440]], width: 6, bends: 1, detour: 1.0531, clear: true, family: 'an elbow 200 px out of "b.out"', why: 'one bend, an elbow 200 px out of "b.out", rounded (radius 40, 4 stretches): detour 1.05 (at most 1.25); nearer ways fail: passes device "crate"'},
    {id: 'c→d', from: 'c.out', to: 'd.in', points: [[1080, 440], [1380, 440]], width: 6, bends: 0, detour: 1, clear: true, family: 'straight', why: 'straight: detour 1.0 (at most 1.25)'}],
  framings: {home: {z: 1.1, tx: -91, ty: -70}, 'close-c':{z: 2.06, tx: -1454.67, ty: -515.8}}, pushes: [{framing: 'close-c', at: 10.4, inSeconds: 1.89, until: 13.6, backSeconds: 1.89, backEnd: 15.49, back: 'home', beat: 4, why: 'the named moment "the change at the yard": in over 1.89 s and back over 1.89 s at the shared camera pace'}],
  emphasis: [{kind: 'spring', role: 'hero', zeta: 0.5, hz: 3, settles: 0.4875, why: 'the hero's landing: R1 waits this long after each arrival, then the settle gap'},
    {kind: 'spring', role: 'piece', zeta: 0.8, hz: 3, settles: 0.3833, why: 'the piece's landing: R1 waits this long after each arrival, then the settle gap'},
    {kind: 'spring', role: 'text', zeta: 1, hz: 3, settles: 0.3958, why: 'every alpha the plan changes eases on it: whole once within one 8-bit level, an exit in half the time'},
    {kind: 'hero-size', piece: 'hero', width: 184.8, needs: 170, why: '140 px × home zoom 1.1 × 1.2 at 1080p'},
    {kind: 'keyword', id: 'berth', text: 'BERTH 4', enters: 13, whole: 13.4125, leaves: null, needs: 1, why: 'the reading law: 2 word(s), 1.00 s; it stays to the end'},
    {kind: 'change', piece: 'hero', stop: 'c', out: 10.0375, struck: 11.45, in: 12.2, done: 14.0187, reads: [{label: 'tag-old', whole: 10.45, until: 11.45, needs: 1}, {label: 'tag-new', whole: 12.6125, until: 13.8125, needs: 1.2}], why: 'the one named exception to one word a stop: "to: Quay" reads 1.0 s whole before it is struck at 11.45 s, "to: Quay, berth 4" 1.2 s before it is taken in'}],
  plannedRests: [{at: 19.0417, why: 'after reply travels to c, to the film's end (0.72 s)'}], decisions: {passes: 1, taken: [], reported: [], label: 'clean in one pass'},
  findings: [{planner: 'schedule', critic: null, who: 'opening', level: 'note', message: 'the plan changes nothing from 0.00 to 6.00 s, inside the opening (no still stretch in the first 6 s): judged only if the kit moves something there', fix: 'start a beat by 0.15 s'}],
  pieces: [{id: 'hero', role: 'hero', size: [140, 84], spring: {zeta: 0.5, hz: 3}, shown: [{enters: null, whole: 0, leaves: 16.3, gone: 16.5063}]}, {id: 'reply', role: 'piece', size: [60, 40], spring: {zeta: 0.8, hz: 3}, shown: [{enters: 16.6, whole: 17.0125, leaves: null, gone: null}]}], safe: [40, 40, 1560, 700],
  checkInput: { plan: {movers: [{id: 'hero'}, {id: 'reply'}], reactions: /* as given */, plannedRests: /* as above */, routes: /* {id, from, to, points, width} of each route above */, keywords: [{id: 'berth', text: 'BERTH 4'}], moments: [{at: 10.4, until: 15.49, why: 'the change at the yard'}], film: 'overview'}, framings: /* as above */ } }
```

**Case table (round 4)**, a test a row:

| # | input | the plan, or the finding |
|---|---|---|
| P1 | the worked film | the plan above: one note, one pass, no warning |
| P2 | a go on a 1.1 s phrase; on a 4 s one | leaves at its start and arrives at its end; travels 2.5 s (`travelMost`), the why says it lands early |
| P3 | a go on a 0.3 s phrase (needs 0.60 s) | warn `"hero" needs 0.60 s to reach "b"; its phrase lasts 0.30 s, so it lands 0.30 s after it ends · fix: name a longer phrase in at` |
| P4 | two pieces asked at once, ungrouped, the second's phrase ending first; then grouped `'(hero helper)'` | warn `"helper" cannot leave inside its phrase (5.20–6.00 s): "hero" travels until 6.64 s · fix: name them in one breath, '(hero helper)', or a later phrase`; grouped, one mover |
| P5 | a label or a spot asked during a flight, its phrase running past the settle | enters at the settle; the why names the mover |
| P6 | as P5, its phrase ending before the settle | warn `"name-b" cannot enter while its phrase is said: "hero" travels until 8.54 s` |
| P7 | a go asked while a label enters; a go asked inside a change | leaves when the change ends; warn when that passes its phrase |
| P8 | beats written out of time order | planned in time order; each why names its written index |
| P9 | a 4-word key word whose `until` comes 0.8 s after it is whole | leaves at whole + 1.2 s, the reading law |
| P10 | a change whose "struck" phrase ends before the old label has read | warn `the old label "to: Quay" reads 0.57 s whole (needs 1.00) · fix: move "struck" 0.43 s later` |
| P11 | 2 s between two beats | note: still 2.00 s; the rests critic warns unless the kit moves something |
| P12 | a 4-word label read whole while nothing moves (1.2 s) | a planned rest whose `most` is that hold (≥ 1.2 s) — the ruling on `most` replaced the note |
| P13 | a stand's side clear; a device under it; a badge there left 70 % visible | on the port side; the nearest side with room (the worked "b"); moved until the badge shows 90 % |
| P14 | no room beside a stop inside the safe area | warn naming the stop and the nearest blocker |
| P15 | a name below its stop, clear; a device under that place | below, pointer plate top to stop bottom; the next side in the order |
| P16 | every side blocked at all 20 places | warn `label "name-c" has no clear place within 116 px of "c": below device "d4", above label "name-b", right route "b→c", left the safe area's edge`; placed where it overlaps least |
| P17 | a stand on another piece's way (stands are placed before any way exists) | decide takes its next side; pass 2 clean; `taken` records it with the place pass 1 tried |
| P18 | a fix that does not clear on pass 2 | `reported` with both tries; the decision's label names it |
| P19 | ports facing each other, nothing between; a device on the straight way | straight, 0 bends, detour 1; an elbow that `routeShape` reads as one bend |
| P20 | no one-bend way clears a device | warn `route "b→c": no way with one bend clears device "crate" (straight, 9 elbows from "b.out", 9 into "c.in", both corners) · fix: move "crate" or a port`; least-bad kept |
| P21 | a way that must cross an earlier route | warn naming that route; least-bad kept |
| P22 | stops that fit only at zoom 0.52; the hero needs 1.02 | warn `every stop fits the safe area only at home zoom 0.52 or less; the hero needs 1.02 or more to stay 170 px wide at 1080p · fix: draw the hero 2× wider, or a drill-down` |
| P23 | a label that fits only outside the room | its next place inside; none, P16's warning |
| P24 | an overview's close with no `why`; a drill-down's | warn `the camera would leave "home" at 52.0 s on no named moment (an overview) · fix: name the moment (why), or stay`, no push; pushed and back |
| P25 | `readFeel({zeta: 0.5, hz: 3})`; `{zeta: 0}`, `{hz: NaN}` | `{k: 355.3, d: 18.85}`, `settleTime` 0.4875 s; refused |
| P26 | hostile: a piece starting at an unknown stop; a go no route joins; a beat with two verbs | refused, naming the entry and the field |
| P27 | hostile: a `NaN` size; a getter; 5,000 beats | refused (a getter never run); refused past 4,096 |
| P28 | hostile: owners in a ring; `__proto__` and `constructor` as ids | the ring refused; the ids read as data, no prototype touched |
| P29 | 1,000 stops 400 px apart, 999 routes | planned inside `mostPairs` a planner (counted); P22's warning; past a bound, a note and the rest not placed — not passed |
| P30 | the worked plan drawn by the test's reference drawer | `checkChoreography` gives no warning; the chart's plan equals the call's |
| P31 | `rests` on a planned rest `{at, why, reads: 'one two'}` still 1.13 s; the same with no text; a hand-written `most` | pass (the reading law allows 1.41 s); warn (1.0 s); refused — a limit comes from what is read, never from the caller |
| P32 | a key word read 0.98 s against 1.00 at 30 a second; a still read 1.07 s against 1.0 at 15; the opening's 0.3 s and 0.6 s stills | pass (a hold read short by under an interval); warn (a still read is never longer than the real one: no slack); pass, warn (`openingStill` 0.5 s) |
| P33 | a label shown during a close that leaves the safe area under it; one under 16 px tall at 1080p | warn `label "name-a" lies outside the safe area under "close-c" (10.4–15.4 s) · fix: hide it before the close, or frame wider`; warn `… is 13 px tall at 1080p under "home" (needs 16)` |
| P34 | a piece shown at a stop mid-film; one shown during another's flight; a go of a piece before its show | at its stand, entering on the text spring; waits for the settle (warns past its phrase); refused naming both beats |
| P35 | a go from a to d over a→b→c→d on a short phrase | one mover over three routes, passing b and c; warn `"hero" needs 1.58 s to reach "d" …`; the why gives the drawn speed; past `travelTop` a warning |
| P36 | the way back c→b over routes declared b→c; a route `oneWay: true` asked backwards | ridden reversed; refused when no chain joins |
| P37 | two chains of two routes each | the shorter summed distance; equal, the one whose routes come first |
| P38 | `choreographyAt` at a flight's middle, its run-past, a label's entrance, a push half way | the box on the way by arc length; past the stand by under 6 px; alpha between 0 and 1; a view between home and the close |
| P39 | the plan sampled at 15, 30 and 60 a second by `choreographyAt`, drawn as plain boxes (seeded films) | every round-1 critic passes, or a plan finding names the same thing |
**Left out:** StoryReel's wiring (recipe key, findings in `storyreel check`, framings to the `director`, measuring: round 4's second half); the isometric router; camera flights; drawn roles (round 5); two-bend routes; filling a long still stretch.
