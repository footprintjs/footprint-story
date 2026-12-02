# choreography — who moves, where, when, and what stays still meanwhile

`footprint-story/choreography`. Round 1 of [docs/design/2026-12-choreography.md](../../docs/design/2026-12-choreography.md):
the critics, over plain data. A tool records what its kit draws — frame by frame, each mark's box, alpha, owner, role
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
| `plan.js` | the plan, the framings and the glossary, read |
| `input.js` | the check's input read once, remembered, so ten critics read nothing twice |
| `boxes.js` | boxes in the world and on the frame; covered shares cut exactly by `src/plane/polygon.js` |
| `ways.js` | a route's way: length, bends, folds, crossings, how far it runs inside a box (`src/plane/slab.js`) |
| `marks.js` | marks across frames: by name, up their owners, compared between two samples |
| `flights.js` | when each mover travels, from its first moving frame to its settle |
| `nearest.js` | the nearest clear side, the fix a label or a resting piece is offered |
| `words.js` | numbers as messages say them, one rule each |
| `finding.js` | a critic's finding checked |
| `critics/` | one critic a file (`critic.js` their shape, `all.js` their order) |
| `steps.js` | the check as named steps: `checkChoreography`, and the list `footprint-story/choreographyflow` runs as a chart |

## The critics

| critic | rule (design §4) | judges | not run when |
|---|---|---|---|
| `quiet-stage` | R1: from a mover's first moving frame until it settles (0.15 s after), nothing else changes — box, alpha or sig — but its own marks and parts, the camera, and declared reactions | every flight; every change inside one | one frame |
| `labels-clear` | R2: a label's plate (its box + 6 px) keeps clear of devices, the hero, stops, the legend and other plates; inside the safe area; under 0.3 alpha it is not yet a label | every label against what it lies over, at its worst frame | no label or key word |
| `rest-beside` | R3: a resting piece leaves its stop and the stop's badges each 90 % visible | every resting piece against each stop it covers | no piece rests while a stop is drawn |
| `route-shape` | R4: at most one bend, no fold, detour ≤ 1.25, stroke ≥ 3 px at 1080p, under no device, crossing no route, a plug at each end | each route of `plan.routes` | no routes in the plan |
| `owner-alpha` | R5: a part's alpha ≤ its owner's + 0.02 | every owned mark drawn beside its owner | no such mark |
| `stray-after-hide` | R5: when an owner hides, its marks go, nothing unowned stays in its last box, nothing in that box changes as it fades | every hide | no owner is drawn |
| `home-frame` | R6: every stop inside the safe area under `framings.home`; an overview leaves home only on a named moment; a drill-down starts home and comes back | each stop; each stretch away from home | no `framings.home` |
| `hero-size` | R7: the hero at least 170 px wide at 1080p | each hero, at its narrowest | no hero |
| `keyword-hold` | R7: a key word held by the reading law, 0.3 s a word and at least 1 s, from whole to leaving | each showing | no key word |
| `rests` | R9: a planned rest ≤ 1.0 s, an unplanned stillness ≤ 0.5 s, none in the opening 6 s | each still stretch | one frame |

A record with **no marks** gives `not run: the kit marks nothing (owned(…))` from every critic, never a pass (case 34).
A critic that had something to judge and found it clear says so in `measures` (a quiet stage with no flight, labels
that lie over nothing), so "passed" and "never looked" are never the same answer.

**The critic shape** is StoryReel's and footprint-story/human's (`src/human/critics/contact.js`): `{name, limit, idle,
measure(input), finding(value, who, basis)}`. One difference, on purpose: `measure` gives a **list**, one entry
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
  or leaving.
- **A named mark has a role** (null only for an unowned one); **ownership is a tree** — a ring of owners is refused.
  Mark `kind` is a closed list (`path`, `text`, `image`, `opaque`), as roles are; `note` is optional words.
- **labels-clear** keeps plates clear of devices, the hero, stops and the legend (the rule names the first three; the
  inputs name stops and the legend too, so all are kept clear) and of other plates, and keeps plates inside the safe
  area. A key word is exempt from the mark it rides only when the plan says so (`keywords: [{id, rides}]`), never from
  a device. A label's text and pointer are not seen in a box, so pointers are not checked.
- **rest-beside**: a piece rests at every frame outside its flights; "its stop" is every stop it covers; a stop's
  badges are the `badge` marks it owns. The fix's room means no other device, stop, badge, piece, label or legend under
  the moved piece, inside the safe area. Both nearest-side fixes try up, right, down, left, a whole pixel at a time.
- **route-shape** reads each way from the plan (`routes: [{id, from, to, points, width}]`, world px): the drawn record
  holds boxes, not ways. A bend is a turn whose cosine is at most 0.99 (the reading of isometric/hairpins.js). A
  **fold** is measured per axis — how far the way runs back along x or y — because hairpins counts in tiles of the
  isometric grid. "Under" is a device drawn after the route in the frame. A plug is a `part` owned by the route whose
  box reaches the end, give or take 1 px. A route in the plan that is drawn in no frame is a finding of its own.
- **home-frame**: a frame is at home when its view puts each corner of the frame within 0.2 px of where home puts it.
  The fix zooms about the safe area's centre and rounds down. With no `plan.film` the film is an **overview** (the
  stricter grammar); named moments are spans, `moments: [{at, until, why}]`.
- **hero-size** judges every frame the hero is seen, an entrance that grows it from nothing included.
- **keyword-hold**: "whole" is the showing's fullest — alpha within one level of its highest, box within 0.2 px of its
  widest and tallest. Words are counted from `plan.keywords[].text`; a key word the plan does not spell is held to the
  least, 1 s, and named by its mark. A showing cut by an end of the record is kept, marked `cut`, and **not** judged:
  its length is unknown and a finding would be a guess.
- **rests**: the screen changes when any mark enters, leaves, or changes alpha, sig or its frame box faster than 0.2 px
  a frame — a camera move is motion here. In the opening a stillness counts once it outlasts the settle gap (0.15 s),
  planned or not; a planned rest is a still stretch that holds its `at`. A stretch that runs to the record's end is
  judged as far as it is seen.
- **The glossary** is read and kept; round 2's `one-name` critic judges it.

## Bounds

At most 216,000 frames, 4,096 marks a frame and 4,000,000 in all (`CHOREOGRAPHY.mostFrames`, `mostMarks`,
`mostAllMarks`). Owner chains are walked in time linear in a frame's marks (`owners.js`, counted in
`test/choreography-owners.test.js`). Comparing two kinds of mark — labels against what they lie over, pieces against
stops, routes against devices — is pairwise within a frame.

## Doors

This door reaches its own folder, the seed rule (`src/seed/seeded.js`, the record's digest), the plane leaf
(`src/plane/`) and the turns reader (`src/motion/turns.js`) — nothing else (`test/doors.test.js`). It runs anywhere.
