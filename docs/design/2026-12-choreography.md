# Choreography — a director for pieces that travel, as one chart

Status: design, 2026-12-02. Round 1 built in 0.42.0 (`footprint-story/choreography`, `footprint-story/choreographyflow`;
the readings it took are in `src/choreography/README.md`). Round 2 built in 0.43.0, in the same door (its readings, case
table and the two changes it made to this page — the door, and the glossary's `not` list — are in that README's "Round 2"). It follows `docs/design/2026-11-map-flow.md` (a feature as a footprintjs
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
| place | where a resting piece stands beside its stop; where each name's callout plate and pointer go; where a key word rides | `rests[]`, `callouts[]` with the side chosen and the sides refused | fs numbers; the kit hands sizes and boxes |
| route | each route's way, port to port, at most one rounded bend; the ride along the drawn way | `routes[]` `{points, bends, detour, why}` | fs numbers; sr draws the stroke |
| frame | the home framing's zoom and centre so every stop is inside the safe area; which beats may push in, and the pull back | `framings`, `pushes[]` | fs numbers (`frameZoom`); sr's `director` turns them into focus keys |
| emphasise | spring per role, spotlight share, key word holds, hero scale | `emphasis[]` | fs numbers; sr draws the veil, the plate, the change beat |
| check | runs every critic over the plan and, after a draw, over the drawn record | `findings[]` | fs critics; sr gathers the drawn record and words the messages |
| decide | a finding with a mechanical fix (move a label to its next side, delay a word to after the settle) is taken once and re-checked; anything else is reported | `taken[]`, `reported[]`, the decision's label | fs |

**The loop is bounded.** `decide` loops back to `place` at most twice (a `loopTo` with a stated limit). A fix that
does not clear its finding on the second pass is reported with both tries in the record. WHY: a planner that can move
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
- Springs by role: `{hero: {zeta: 0.5}, device: {zeta: 0.8}, text: {zeta: 1.0}}`, read by `motion/spring.js` as
  `{zeta, hz}` (new) beside `{k, d}`; settle time from `settleTime`, so R1 knows when a mover has come to rest.
- Spotlight: StoryReel's `spotlight` with `share: 0.35`. No new effect.
- `hero-size`: least drawn width 170 px at 1080p. `the hero is 152 px wide at 62.0 s (needs 170) · fix: camera zoom
  0.71 or more there`.
- `keyword-hold`: one hold law, StoryReel's reading law (`reading.mjs`: 0.3 s a word, at least 1 s, counted from
  when the whole word is shown until it starts to leave); a key word is a line to read. The trial's own rule (0.3 s a
  word + 0.5 s) is dropped (decision 3). `"LANDS" held 0.62 s (needs 1.00) · fix: hold it to 13.8 s`.

**R8. A stop that changes the piece** (a drawn role, sr; timing planner, fs).
- Intent: `{change: piece, at: stop, from: label, to: label, beats: [phrase, phrase, phrase]}`: out, struck, in.
- Rules: the piece rests through the whole beat (R1 holds); each label readable for its reading time; the exception
  to "one word a stop" is named in the record, not silently allowed.
- Message: `the old label reads 0.9 s whole (needs 1.4) · fix: move "struck" 0.5 s later`.

**R9. Motion measured** (critic `rests`).
- Inputs: the drawn record's change per sample; the planned rests the plan lists (`plannedRests: [{at, why}]`, named
  apart from round 4's `rests[]`, where a resting piece stands).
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
- API: `planChoreography(intent, kit) → {movers, rests, callouts, routes, framings, emphasis, findings}`; strategies by
  name (`schedule`, `rest`, `callout`, `route: 'one-bend'`, `frame: 'home'`); `runChoreographyFlow` (the whole chart,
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
