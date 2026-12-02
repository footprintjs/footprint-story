/** The choreography critics, in the order the check runs them and lists their findings (design §4: R1 to R9). */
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

export const CHOREOGRAPHY_CRITICS = Object.freeze([quietStage, labelsClear, restBeside, routeShape, ownerAlpha, strayAfterHide, homeFrame, heroSize, keywordHold, rests]);
