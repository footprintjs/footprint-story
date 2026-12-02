/**
 * The models this package ships, and the one each family uses when an intent names none (the usual). A family with
 * no usual model yet refuses an intent that names none, saying how to hand one in. A body's family (`limb`) has its
 * usual model per `do` word instead (body/bodies.js · USUAL_BODY_MODELS): one family serves a reach and a point.
 */
import { minJerkModel } from './minJerk.js';
import { powerLawModel } from './powerLawPen.js';
import { sigmaLognormalModel } from './sigmaLetter.js';
import { ballisticModel } from './ballistic.js';
import { bounceModel } from './bounce.js';
import { verletModel } from './verlet.js';
import { springModel } from './spring.js';
import { sketchModel } from '../strokes/model.js';
import { rollModel } from './roll.js';
import { slideModel } from './slide.js';
import { tumbleModel } from './tumble.js';
import { ikReachModel, ikPointModel } from '../body/limb.js';
import { footstepsModel } from '../body/walk.js';

export const BUILT_IN_MODELS = Object.freeze([minJerkModel, powerLawModel, sigmaLognormalModel, ballisticModel, bounceModel, verletModel, springModel, sketchModel, rollModel, slideModel, tumbleModel, ikReachModel, ikPointModel, footstepsModel]);
export const USUAL_MODELS = Object.freeze({ reach: 'min-jerk', pen: 'power-law', letter: 'sigma-lognormal', throw: 'ballistic', fall: 'ballistic', hang: 'verlet', settle: 'spring', sketch: 'hand-sketch', roll: 'no-slip', slide: 'coulomb', tumble: 'free-spin' });
