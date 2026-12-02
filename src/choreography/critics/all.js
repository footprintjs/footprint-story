/** The choreography critics over the drawn record, in the order the check runs them and lists their findings (design §4: R1 to R9). */
import { quietStage } from './quietStage.js';
import { labelsClear } from './labelsClear.js';
import { restBeside } from './restBeside.js';
import { routeShape } from './routeShape.js';
import { ownerAlpha } from './ownerAlpha.js';
import { strayAfterHide } from './strayAfterHide.js';
import { homeFrame } from './homeFrame.js';
import { heroSize } from './heroSize.js';
import { keywordHold } from './keywordHold.js';
import { rests } from './rests.js';
import { saidAgainCritic } from './saidAgain.js';
import { oneNameCritic } from './oneName.js';

export const CHOREOGRAPHY_CRITICS = Object.freeze([quietStage, labelsClear, restBeside, routeShape, ownerAlpha, strayAfterHide, homeFrame, heroSize, keywordHold, rests]);
/** The script critics (R10, round 2): they read the lines and the glossary, not the drawing, and run after the drawn ones. */
export const SCRIPT_CRITICS = Object.freeze([saidAgainCritic, oneNameCritic]);
/** Every critic the check runs, in order. */
export const ALL_CRITICS = Object.freeze([...CHOREOGRAPHY_CRITICS, ...SCRIPT_CRITICS]);
