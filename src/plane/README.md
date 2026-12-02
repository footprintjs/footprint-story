# plane — the flat-plane leaf

Two small pieces of plane geometry that more than one door needs, kept once:

| file | what |
|---|---|
| `polygon.js` | convex polygons as lists of points, cut exactly (`keep`, `clipTo`, `areaOf`, `rectangle`, `middleOf`) |
| `slab.js` | `slabClip`: the part of a straight stretch strictly inside an axis-aligned box, as shares of the stretch |

**Why a leaf.** Since 0.42.0 two doors ask each question. The shot door's cut-off ("how much of the subject is in the
frame") and the choreography door's covered shares ("38 % of the plate lies over a device", "the stop shows 62 %") are
both areas cut from outlines; the isometric door's `crossesBox` ("does this way run through the words' box") and the
choreography door's route critic ("passes under device for 40 px") are both a stretch clipped to a box. Two copies of
either rule could drift, and a film's check would then disagree with a deck's. So `polygon.js` moved here from
`src/shot/` unchanged, and `slabClip` came out of `src/isometric/under.js · crossesBox` with its arithmetic and its
tolerances as they were (crossesBox's property test against StoryDeck 0.27.0's copy still holds).

**Rules.** The files import only each other and nothing else (no checks: callers read their numbers first). Exactly the
doors that use it reach it — shot, isometric, choreography and choreographyflow — and none hands it out
(`test/doors.test.js`).
