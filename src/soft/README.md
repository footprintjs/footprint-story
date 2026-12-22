# soft/ — what moves by what came before

**Why:** a pose is a rule of t and nothing else: ask for any moment, and it is there. A cloth and a swinging tail are not; where
they are depends on where they were. These files move them on a step at a time, and let any moment be read all the same. They
know nothing of models or scenes (`test/doors.test.js` holds them to it): `src/scene3d/softly.js` tells them who wears what.

| file | its one job |
|---|---|
| `cloth.js` | a sheet of points that hangs, blows and lies on things: extended position-based dynamics in small steps (Macklin and others 2016, 2019), with Coulomb's friction |
| `swing.js` | the far end of a loose part as a weight on a spring, worked out so that a stiff one never shakes itself apart |
| `replay.js` | a run of steps read at any moment: some states are kept, and a moment is worked out from the last one before it |

**The same moment is the same** however it is come to, and on every machine that has the same arithmetic: no clock, no chance.

**Limits:** a cloth does not meet itself or another cloth, and what is thinner than it moves in a six-hundredth of a second can pass through it.
