# body/ — where the ideas come from

| what | used in | source | what was taken |
|---|---|---|---|
| Two-bone IK | `twoBone.js` | the law of cosines; the planar two-link arm's closed-form solution as in J. J. Craig, *Introduction to Robotics: Mechanics and Control*, Pearson | the triangle of the two links and the reach; two mirror answers, one chosen by a side |
| A triangle's angles without lost digits | `twoBone.js` (`angleOpposite`, `angleOutside`) | W. Kahan, "Miscalculating Area and Angles of a Needle-like Triangle", University of California, Berkeley, 2014 (lecture notes) | the angle 2·atan(√(((a − b) + c)·μ / ((a + (b + c))·((a − c) + b)))) on sorted sides, brackets as written; the outside angle as its reciprocal form |
| Segment lengths and mass shares | `rig.js` (`humanRig`) | D. A. Winter, *Biomechanics and Motor Control of Human Movement*, 4th ed., Wiley, 2009 (tabulating W. T. Dempster 1955; lengths after R. Drillis, R. Contini 1966) | lengths as shares of height; the mass share of each segment |
| Stride from leg length | `steps.js` (`gaitOf`) | R. McN. Alexander, "Estimates of speeds of dinosaurs", *Nature* 261, 1976 | λ = 2.3 · L · Fr^0.3: the stride from the hip height and the Froude number |
| The Froude number, the walk–run change | `steps.js` (`gaitOf`, the refusal past 0.5) | R. McN. Alexander, "The gaits of bipedal and quadrupedal animals", *International Journal of Robotics Research* 3 (2), 1984 | Fr = v² / (g L) as the measure of a gait's speed; animals change from walking to running near Fr 0.5 |
| Stance, swing, double support | `steps.js` (`STANCE_SHARE`, `DOUBLE_SHARE`) | J. Perry, J. M. Burnfield, *Gait Analysis: Normal and Pathological Function*, 2nd ed., SLACK, 2010 | a cycle 60% stance and 40% swing, both feet down for about 10% of the cycle at each end of a stance |

**Ours:** the joint windows and widths of `humanRig`; the trunk split in two equal halves for the spine chain; the head
and neck's mass on the head; a part's mass at its middle (the same centre as half at each end, the ragdoll's split);
the degenerate rules' 0.5e-9 (half the 1e-9 guarantee); a free joint read nearest its angle in the pose handed in. In `steps.js` (0.41.0): the pace words' Froude numbers
(stroll 0.1, walk 0.2, brisk 0.35 — 0.2 gives about 1.35 m/s at a 0.93 m leg, near measured preferred speeds), the lead
foot (the rig's first), the cadence kept when the steps are evened, the bounds (512 footsteps, a path of 1024 points and
1e5 px), a walk under 1e-3 px refused.
