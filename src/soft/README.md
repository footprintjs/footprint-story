# soft/ — what moves by what came before

**Why:** a pose is a rule of t and nothing else: ask for any moment, and it is there. A cloth and a swinging tail are not; where
they are depends on where they were. These files move them on a step at a time, and let any moment be read all the same. They
know nothing of models or scenes (`test/doors.test.js` holds them to it): `src/scene3d/softly.js` tells them who wears what.

| file | its one job |
|---|---|
| `cloth.js` | a sheet of points that hangs, blows and lies on things: extended position-based dynamics in small steps (Macklin and others 2016, 2019), with Coulomb's friction, each point tied to the held one nearest it so that a long cloth does not hang like rubber (Kim and others 2012). `eased` lets its threads take new lengths without that throwing it |
| `meets.js` | how a cloth is kept out of what it meets: its points, and then the faces between them, for a table's edge comes up between two points and a rail goes through where there is none. The deepest place of each face is looked for on the shape's own distance (Macklin and others 2020), all that touch settle together what they want of their corners, and each point is moved once. Where two things have pressed on it with no room for it between them, as a vase on a laid table, it is its points only from then on: no place is right for a face there, and it would be flung from the one to the other |
| `swing.js` | the far end of a loose part as a weight on a spring, worked out so that a stiff one never shakes itself apart |
| `replay.js` | a run of steps read at any moment: some states are kept, and a moment is worked out from the last one before it |

**The same moment is the same** however it is come to, and on every machine that has the same arithmetic: no clock, no chance.

**Its cost:** a second of a creature with a scarf and a tail takes about 0.15 s of one processor, and a cloth of 1,700 points among two
thousand shapes about 0.7 s. One that has come to rest (`src/scene3d/softly.js` says when) costs nothing. Before a film begins, a second and a half of settling.

**Limits:** a cloth does not meet itself or another cloth, and one shorter than it falls in a few steps goes with its thing as a board
does. All of one that lies on the end of a post hangs from the few points round it, and a thin post or a needle's point can slip through
between them: one under 1.2 cm for a cloth 1 m long of 20 cells a side, and up to 3 cm with 40 cells.
