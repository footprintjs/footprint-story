# soft/ — what moves by what came before

**Why:** a pose is a rule of t and nothing else: ask for any moment, and it is there. A cloth and a swinging tail are not; where
they are depends on where they were. These files move them on a step at a time, and let any moment be read all the same. They
know nothing of models or scenes (`test/doors.test.js` holds them to it): `src/scene3d/softly.js` tells them who wears what.

| file | its one job |
|---|---|
| `cloth.js` | a sheet of points that hangs, blows and lies on things: extended position-based dynamics in small steps (Macklin and others 2016, 2019), with Coulomb's friction, each point tied to the held one nearest it so that a long cloth does not hang like rubber (Kim and others 2012). `eased` lets its threads take new lengths without that throwing it |
| `swing.js` | the far end of a loose part as a weight on a spring, worked out so that a stiff one never shakes itself apart |
| `replay.js` | a run of steps read at any moment: some states are kept, and a moment is worked out from the last one before it |

**The same moment is the same** however it is come to, and on every machine that has the same arithmetic: no clock, no chance.

**Its cost:** a second of a creature with a scarf and a tail takes about 0.1 s of one processor, and a cloth of 1,700 points among two
thousand shapes about 0.4 s. Before a film begins, a second and a half of settling.

**Limits:** a cloth does not meet itself or another cloth, one shorter than it falls in a few steps goes with its thing as a board does, and what is thinner than it moves in a six-hundredth of a second can pass through it. Only its points are kept out of shapes, so a hard edge may show between them, and a bar thinner than they are apart may slip through: the guide in `src/model3d/README.md` says what to write instead.
