/**
 * The scene planner's steps, in order: read → move → shoot → check → decide (fix ⟲ shoot | done → act → collect).
 *
 * WHY a list and not a function: `planScene3d` runs it here, at once, and footprint-story/scene3dflow runs the very same
 * steps as a chart whose record says why the camera cut or who looked where. Two ways to run one plan, so they cannot
 * drift. A step is given the keys it `reads` and gives back the keys it `writes`; it holds nothing else.
 */
import { deepFreeze, orRefuse, readAll } from '../shot/fields.js';
import { scene3dFrom } from './read.js';
import { planMoves } from './moves.js';
import { cameraAt, planShooting } from './shoot.js';
import { checkShooting, fixesFor } from './check.js';
import { planActing } from './act.js';
import { eyeOf } from './pose.js';

/** The fixes wanted that were not taken yet. WHY this ends: a shot can take each kind of fix once, so every pass adds one or is the last. */
const newOnes = (wanted, taken) => wanted.filter((x) => !taken.some((y) => y.shot === x.shot && y.do === x.do));
const step = (name, about, reads, writes, run) => Object.freeze({ name, about, reads: Object.freeze(reads), writes: Object.freeze(writes), run });

export const SCENE3D_STEPS = Object.freeze([
  step('read', 'Read the scene: who, what, the words, the acts and the shots; every problem at once', ['intent'], ['scene'],
    ({ intent }) => ({ scene: orRefuse(readAll((f) => scene3dFrom(intent, f)), '3D scene') })),
  step('move', 'Where each thing is over time: travels, turns, what appears and what lights up', ['scene'], ['moves'],
    ({ scene }) => ({ moves: planMoves(scene) })),
  step('shoot', 'Put the shots end to end: frame each subject, fly or cut to it, take the fixes the check asked for', ['scene', 'moves', 'fixes', 'pass'], ['camera', 'pass'],
    ({ scene, moves, fixes, pass }) => ({ camera: planShooting({ ...scene, moves }, fixes ?? []), pass: (pass ?? 0) + 1 })),
  step('check', 'Look through the camera with no renderer: is the subject seen, does each flight land in time, is the eye above the floor', ['scene', 'moves', 'camera'], ['cameraFindings'],
    ({ scene, moves, camera }) => ({ cameraFindings: checkShooting({ ...scene, moves }, camera) })),
  step('decide', 'Shoot again with what can be put right, or go on', ['cameraFindings', 'fixes'], ['decision', 'why', 'fixes'],
    ({ cameraFindings, fixes }) => {
      const taken = fixes ?? [], wanted = newOnes(fixesFor(cameraFindings), taken), left = cameraFindings.filter((x) => x.level !== 'note').length;
      return wanted.length ? { decision: 'fix', why: `shoot again: ${wanted.map((x) => x.why).join('; ')}`, fixes: [...taken, ...wanted] }
        : { decision: 'done', why: left ? `go on: ${left} finding${left === 1 ? '' : 's'} left for the author, none the camera can put right` : 'go on: nothing to put right', fixes: taken };
    }),
  step('act', 'Give each of the cast a mouth, looks, blinks, nods, moods and gestures', ['scene', 'moves', 'camera'], ['faces', 'actingFindings'],
    ({ scene, moves, camera }) => { const { faces, findings } = planActing({ ...scene, moves }, (t) => eyeOf(cameraAt(camera, moves, Math.max(0, t)))); return { faces, actingFindings: findings }; }),
  step('collect', 'The plan: small tracks any renderer turns into frames', ['scene', 'moves', 'camera', 'faces', 'cameraFindings', 'actingFindings', 'fixes'], ['plan'],
    ({ scene, moves, camera, faces, cameraFindings, actingFindings, fixes }) => ({ plan: { version: 1, seconds: scene.seconds, fps: scene.fps, frame: scene.frame, look: scene.look, models: scene.models, cast: scene.cast, props: scene.props, moves, camera, faces,
      findings: [...cameraFindings, ...actingFindings], fixes: fixes.map((x) => x.why) } })),
]);

/** A 3D scene planned from its intent: frozen plain data. Throws, listing every problem at once. */
export function planScene3d(intent) {
  const state = { intent }, run = (s) => Object.assign(state, s.run(Object.fromEntries(s.reads.map((k) => [k, state[k]]))));
  const [read, move, shoot, check, decide, act, collect] = SCENE3D_STEPS;
  run(read); run(move);
  do { run(shoot); run(check); run(decide); } while (state.decision === 'fix');
  run(act); run(collect);
  return deepFreeze(structuredClone(state.plan));
}
