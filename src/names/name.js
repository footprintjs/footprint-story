/**
 * The one name rule for this package's own names: lower case, a letter first, at most 32 letters, digits and hyphens
 * (`min-jerk`, `upper-arm-n`). `__proto__`, `constructor` and the like fail it.
 *
 * WHY a shared leaf, imported by two doors: the human door names its strategies by it (src/human/names.js ·
 * BUILT_IN_NAME) and the body door its bodies, parts and chains (src/body/read.js · NAME). Two copies could drift apart,
 * and a body move (src/human, round 1C) would then accept a part name the rig refuses, or the reverse. This file imports
 * nothing, so a page that poses a body never loads the human models (test/doors.test.js allows exactly this leaf).
 */
export const NAME = /^[a-z][a-z0-9-]{0,31}$/;
