import type { CameraMove, Frame, ReadCamera, ReadScene, ShotLens, ShotSize, Vector, ViewName } from './shot.js';
import type { ArmNumbers, Gaze, GestureName, HeadNumbers, MoodName, MouthKey, MouthNumbers, SaidWord } from './face.js';

/** Colours by the part's name, each six hex digits ('#1f6feb'); which parts a model has is the renderer's to say. */
export type PartColours = Readonly<Record<string, string>>;
export type ShotDo = 'cut' | 'fly';
export type ShotDrift = 'in' | 'out' | 'left' | 'right';
export type Travel = 'glide' | 'hop';
export type ActVerb = 'look' | 'mood' | 'gesture' | 'to' | 'turn' | 'show' | 'glow';

/** One of the cast. `at` is the middle of its foot; `turn` 0 faces the viewer. `head` says where its head's middle is and
 *  its radius, as shares of the height: a model draws it there and the camera frames `<name>.face`. */
export interface CastMember { readonly name: string; readonly model?: string; readonly at?: Vector; readonly height?: number; readonly turn?: number; readonly speaks?: boolean; readonly head?: { readonly at?: number; readonly r?: number }; /** How much it breathes and sways: 1 is usual, 0 stands dead still. */ readonly idle?: number; readonly colours?: PartColours }
/** A thing that stands there. `size` is [width, height, depth]; `round` makes it a ball to the camera. */
export interface Prop3d { readonly name: string; readonly model?: string; readonly at?: Vector; readonly size: Vector; readonly turn?: number; readonly round?: boolean; readonly glow?: number; readonly colours?: PartColours; readonly text?: string }
/** A camera view held from `at`. With no `from`, the first view in which the subject is clear; with no `do`, a flight where
 *  there is time for one. `<name>.face` names a face. */
export interface Shot3d { readonly at: number; readonly on: string | readonly string[]; readonly from?: ViewName; readonly size?: ShotSize; readonly lens?: ShotLens; readonly focus?: string; readonly do?: ShotDo; readonly seconds?: number; readonly drift?: ShotDrift; readonly follow?: boolean }
interface ActCommon { readonly who: string; readonly at: number; readonly seconds?: number }
type OnlyVerb<V extends ActVerb, T> = ActCommon & { readonly [K in V]: T } & { readonly [K in Exclude<ActVerb, V>]?: undefined };
/** What someone or something does, one verb each: the cast looks (at a name, a point, 'camera' or 'ahead'), has a mood and
 *  gestures; anything goes `to` a place or turns; a prop shows, hides and glows. */
export type Act3d =
  | OnlyVerb<'look', string | Vector> | OnlyVerb<'mood', MoodName> | (OnlyVerb<'gesture', GestureName> & { readonly hand?: 'left' | 'right' })
  | (OnlyVerb<'to', Vector> & { readonly by?: Travel }) | OnlyVerb<'turn', number> | OnlyVerb<'show', boolean> | OnlyVerb<'glow', number>;
export interface Scene3dIntent {
  readonly seconds: number;
  readonly fps?: number;
  /** The picture in pixels, [1600, 900] unless given: what is in frame depends on its shape. */
  readonly frame?: Frame;
  /** What is said, as a voice's timings give it. A word with no speaker belongs to whoever `speaks`. */
  readonly words?: readonly (SaidWord & { readonly speaker?: string })[];
  readonly cast?: readonly CastMember[];
  readonly props?: readonly Prop3d[];
  readonly look?: { readonly light?: string; readonly colours?: PartColours };
  readonly shots: readonly Shot3d[];
  readonly acts?: readonly Act3d[];
}

/** One held view and how it is reached. `reason` says why it is a flight or a cut. */
export interface CameraSegment { readonly at: number; readonly landed: number; readonly until: number; readonly do: ShotDo; readonly on: readonly string[]; readonly from: string; readonly camera: ReadCamera; readonly move: CameraMove | null; readonly drift: ShotDrift | null; readonly follow: string | null; readonly reason: string }
/** Something the planner saw through the camera or in the acting: what, when, and the fix. `note` is worth knowing and not a fault. */
export interface Scene3dFinding { readonly critic: string; readonly level: 'error' | 'warn' | 'note'; readonly on: string; readonly at: number; readonly message: string; readonly fix: string; readonly shot?: number }
interface Change<T> { readonly at: number; readonly seconds: number; readonly from: T; readonly to: T }
export interface MoveTrack { readonly start: { readonly at: Vector; readonly turn: number; readonly shown: number; readonly glow: number }; readonly places: readonly (Change<Vector> & { readonly hops: number; readonly high: number })[]; readonly turns: readonly Change<number>[]; readonly shows: readonly Change<number>[]; readonly glows: readonly Change<number>[] }
export interface FacePlan { readonly mouth: readonly MouthKey[]; readonly looks: readonly { readonly at: number; readonly to: string | Vector }[]; readonly blinks: readonly number[]; readonly nods: readonly { readonly at: number; readonly deg: number }[]; readonly moods: readonly { readonly at: number; readonly mood: MoodName }[]; readonly gestures: readonly { readonly at: number; readonly name: GestureName; readonly seconds: number; readonly hand: 'left' | 'right'; readonly aim: number }[] }
/** A planned scene: small tracks, frozen plain data. `poseAt` turns them into any moment. */
export interface Scene3dPlan {
  readonly version: 1;
  readonly seconds: number; readonly fps: number; readonly frame: Frame;
  readonly look: { readonly light: string; readonly colours: PartColours };
  readonly cast: readonly (Required<Omit<CastMember, 'head'>> & { readonly head: { readonly at: number; readonly r: number } })[];
  readonly props: readonly (Required<Omit<Prop3d, 'text'>> & { readonly text: string | null })[];
  readonly moves: Readonly<Record<string, MoveTrack>>;
  readonly camera: readonly CameraSegment[];
  readonly faces: Readonly<Record<string, FacePlan>>;
  readonly findings: readonly Scene3dFinding[];
  /** What the planner changed in the shots, and why. */
  readonly fixes: readonly string[];
}
/** One of the cast at a moment. Angles are degrees; `lean` is toward +x and toward +z; `squash` and `breath` are shares. */
export interface CastPose { readonly at: Vector; readonly turn: number; readonly lean: readonly [number, number]; readonly sway: number; readonly squash: number; readonly breath: number; readonly head: HeadNumbers; readonly eyes: Gaze; /** 0 shut, 1 usual, a little more when surprised. */ readonly lids: number; readonly brow: number; readonly frown: number; readonly smile: number; readonly mouth: MouthNumbers; readonly arms: { readonly left: ArmNumbers; readonly right: ArmNumbers } }
export interface PropPose { readonly at: Vector; readonly turn: number; readonly lean: readonly [number, number]; /** 0 not there, 1 whole. */ readonly scale: number; readonly glow: number }
export interface Scene3dPose { readonly t: number; readonly camera: ReadCamera; readonly eye: Vector; readonly cast: Readonly<Record<string, CastPose>>; readonly props: Readonly<Record<string, PropPose>> }

/** A 3D scene planned from its intent. Throws, listing every problem at once. */
export function planScene3d(intent: Scene3dIntent): Scene3dPlan;
/** Everything a renderer needs to draw the scene at t seconds. The camera's angles are radians, as the shot door's are. */
export function poseAt(plan: Scene3dPlan, t: number): Scene3dPose;
/** The scene at t as the shot door reads one (balls and cards), for `boxOf`, `project` and `checkShot`: everything, or what `named` needs. */
export function sceneAt(plan: Pick<Scene3dPlan, 'cast' | 'props'>, moves: Scene3dPlan['moves'] | null, t: number, named: readonly string[] | null): ReadScene;

export const SCENE3D_LIMITS: { readonly seconds: number; readonly cast: number; readonly props: number; readonly shots: number; readonly acts: number; readonly words: number; readonly text: number };
export const ACT_VERBS: readonly ActVerb[];
export const SHOT_DOS: readonly ShotDo[];
export const DRIFTS: readonly ShotDrift[];
export const TRAVELS: readonly Travel[];
export const MOVES_3D: Readonly<Record<'pace' | 'least' | 'turnPace' | 'show' | 'glow' | 'hopLength' | 'hopHeight' | 'lean' | 'mostLean' | 'squash', number>>;
export const SHOOTING: { readonly drift: number; readonly slide: number; readonly floor: number; readonly views: readonly ViewName[] };
export const IDLE: { readonly breath: number; readonly sway: number; readonly swayDeg: number };
