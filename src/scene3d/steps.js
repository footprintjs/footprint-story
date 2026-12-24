/**
 * The scene planner's steps, in order: read → move → shoot → decide (fix ⟲ shoot | done → check) → act → collect.
 *
 * WHY a list and not a function: `planScene3d` runs it here, at once, and footprint-story/scene3dflow runs the very same
 * steps as a chart whose record says why the camera cut or who looked where. Two ways to run one plan, so they cannot
 * drift. A step is given the keys it `reads` and gives back the keys it `writes`; it holds nothing else.
 */
import { deepFreeze, orRefuse, readAll } from '../shot/fields.js';
import { scene3dFrom } from './read.js';
import { planMoves } from './moves.js';
import { cameraAt, planShooting } from './shoot.js';
import { mendFor } from './mend.js';
import { checkShooting } from './check.js';
import { planActing } from './act.js';
import { checkWalks } from './checkWalks.js';
import { eyeOf } from './pose.js';

/** The scene with each thing where it begins: a place in words has become numbers. */
const begun = (scene, moves) => { const at = ({ spot, ...thing }) => (spot ? { ...thing, at: moves[thing.name].start.at, turn: moves[thing.name].start.turn, tilt: moves[thing.name].start.tilt } : thing); return { ...scene, cast: scene.cast.map(at), props: scene.props.map(at) }; };

const step = (name, about, reads, writes, run) => Object.freeze({ name, about, reads: Object.freeze(reads), writes: Object.freeze(writes), run });

export const SCENE3D_STEPS = Object.freeze([
  step('read', 'Read the scene: who, what, the words, the acts and the shots; every problem at once', ['intent'], ['scene'],
    ({ intent }) => ({ scene: orRefuse(readAll((f) => scene3dFrom(intent, f)), '3D scene') })),
  step('move', 'Where each thing is over time: what stands on what, travels, turns, each footstep of a walk, what appears and what lights up', ['intent', 'scene'], ['scene', 'moves', 'placed', 'walkFindings'],
    ({ intent, scene }) => {
      const { moves, placed } = orRefuse(readAll((f) => planMoves(scene, intent.models, f.say)), '3D scene');
      return { scene: begun(scene, moves), moves, placed, walkFindings: checkWalks(scene, moves) };
    }),
  step('shoot', 'Put the shots end to end: frame each subject, fly or cut to it, and stop at one that cannot be as it was asked', ['scene', 'moves', 'camera', 'fixes', 'pass'], ['camera', 'pass'],
    ({ scene, moves, camera, fixes, pass }) => ({ camera: planShooting({ ...scene, moves }, fixes ?? [], camera ?? []), pass: (pass ?? 0) + 1 })),
  step('decide', 'Put the shot it stopped at right and go on from there, or go on when every shot has its time and its place', ['scene', 'camera', 'fixes'], ['decision', 'why', 'fixes'],
    ({ scene, camera, fixes }) => {
      const taken = fixes ?? [], mend = mendFor(scene, camera, taken);
      return mend ? { decision: 'fix', why: `shoot again: ${mend.why}`, fixes: [...taken, mend] } : { decision: 'done', why: `go on: ${taken.length ? 'every shot has its time and its place' : 'nothing to put right'}`, fixes: taken };
    }),
  step('check', 'Look through the camera with no renderer: is each subject there and seen, does each flight go at a pace an eye follows, is the eye above the floor', ['scene', 'moves', 'camera'], ['cameraFindings'],
    ({ scene, moves, camera }) => ({ cameraFindings: checkShooting({ ...scene, moves }, camera) })),
  step('act', 'Give each of the cast a mouth, looks, blinks, nods, moods and gestures', ['scene', 'moves', 'camera'], ['faces', 'actingFindings'],
    ({ scene, moves, camera }) => { const { faces, findings } = planActing({ ...scene, moves }, (t) => eyeOf(cameraAt(camera, { ...scene, moves }, Math.max(0, t)))); return { faces, actingFindings: findings }; }),
  step('collect', 'The plan: small tracks any renderer turns into frames', ['scene', 'moves', 'placed', 'camera', 'faces', 'cameraFindings', 'walkFindings', 'actingFindings', 'fixes'], ['plan'],
    ({ scene, moves, placed, camera, faces, cameraFindings, walkFindings, actingFindings, fixes }) => ({ plan: { version: 1, seconds: scene.seconds, fps: scene.fps, frame: scene.frame, look: scene.look, models: scene.models, cast: scene.cast, props: scene.props, moves, placed, camera, faces,
      findings: [...cameraFindings, ...walkFindings, ...actingFindings], fixes: fixes.map((x) => x.why) } })),
]);

/** A 3D scene planned from its intent: frozen plain data. Throws, listing every problem at once. */
export function planScene3d(intent) {
  const state = { intent }, run = (s) => Object.assign(state, s.run(Object.fromEntries(s.reads.map((k) => [k, state[k]]))));
  const [read, move, shoot, decide, check, act, collect] = SCENE3D_STEPS;
  run(read); run(move);
  do { run(shoot); run(decide); } while (state.decision === 'fix');
  run(check); run(act); run(collect);
  return deepFreeze(structuredClone(state.plan));
}
