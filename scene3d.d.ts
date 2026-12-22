import type { CameraMove, Frame, ReadCamera, ReadScene, ShotLens, ShotPlace, ShotSize, Vector, ViewDegrees, ViewName } from './shot.js';
import type { Model3d, PaintRead, Solid3d } from './model3d.js';
import type { ArmNumbers, Gaze, GestureName, HeadNumbers, MoodName, MouthKey, MouthNumbers, SaidWord } from './face.js';

/** Colours by the part's name, each six hex digits ('#1f6feb'); which parts a model has is the renderer's to say. */
export type PartColours = Readonly<Record<string, string>>;
export type ShotDo = 'cut' | 'fly';
export type ShotDrift = 'in' | 'out' | 'left' | 'right';
/** `leap` is one jump, from anywhere to anywhere. */
export type Travel = 'glide' | 'hop' | 'leap';
export type LightKind = 'panel' | 'bulb' | 'spot' | 'sun';
export type ActVerb = 'look' | 'mood' | 'gesture' | 'to' | 'turn' | 'tilt' | 'set' | 'show' | 'glow';
/** Where a model's dials are, by name. */
export type Dials = Readonly<Record<string, number>>;

/** One of the cast. `at` is the middle of its foot; `turn` 0 faces the viewer. `head` says where its head's middle is and
 *  its radius, as shares of the height: a model draws it there and the camera frames `<name>.face`. */
export interface CastMember { readonly name: string; readonly model?: string; readonly at?: Vector; /** Its model's own height unless given; 1.6 with no model. */ readonly height?: number; readonly turn?: number; /** Tipped about its middle, in degrees: -90 lies on its back. */ readonly tilt?: number; /** Its model's dials as it starts. */ readonly set?: Dials; readonly speaks?: boolean; readonly head?: { readonly at?: number; readonly r?: number }; /** How much it breathes and sways: 1 is usual, 0 stands dead still. */ readonly idle?: number; readonly colours?: PartColours }
/** A thing that stands there. `size` is [width, height, depth]: its model's own unless given, and a model given one is stretched to it; `round` makes it a ball to the camera. */
export interface Prop3d { readonly name: string; readonly model?: string; readonly at?: Vector; readonly size?: Vector; readonly turn?: number; readonly tilt?: number; readonly set?: Dials; readonly round?: boolean; readonly glow?: number; readonly colours?: PartColours; readonly text?: string }
/** A camera view held from `at`. With no `from`, the first view in which the subject is clear; with no `do`, a flight where
 *  there is time for one. `<name>.face` names a face. */
export interface Shot3d { readonly at: number; readonly on: string | readonly string[]; readonly from?: ViewName | ViewDegrees; readonly size?: ShotSize | number; readonly place?: ShotPlace | readonly [number, number]; readonly lens?: ShotLens; readonly focus?: string; readonly blur?: number; readonly do?: ShotDo; readonly seconds?: number; readonly drift?: ShotDrift; readonly follow?: boolean }
interface ActCommon { readonly who: string; readonly at: number; readonly seconds?: number }
type OnlyVerb<V extends ActVerb, T> = ActCommon & { readonly [K in V]: T } & { readonly [K in Exclude<ActVerb, V>]?: undefined };
/** What someone or something does, one verb each: the cast looks (at a name, a point, 'camera' or 'ahead'), has a mood and
 *  gestures; anything goes `to` a place, turns, tilts, and sets its model's dials; a prop shows, hides and glows. */
export type Act3d =
  | OnlyVerb<'look', string | Vector> | OnlyVerb<'mood', MoodName> | (OnlyVerb<'gesture', GestureName> & { readonly hand?: 'left' | 'right' })
  | (OnlyVerb<'to', Vector> & { readonly by?: Travel; /** How high a leap goes. */ readonly high?: number }) | OnlyVerb<'turn', number> | OnlyVerb<'tilt', number> | OnlyVerb<'set', Dials> | OnlyVerb<'show', boolean> | OnlyVerb<'glow', number>;
/** One light. `power` is in watts where the scene's unit is a metre, and grows with the square of the unit; `size` is how wide it is, so how soft; `cone` is a spot's, in degrees. */
export interface Light3d { readonly kind?: LightKind; readonly at: Vector; readonly to?: Vector; readonly size?: number; readonly power: number; readonly colour?: string; readonly cone?: number }
export interface Scene3dIntent {
  readonly seconds: number;
  readonly fps?: number;
  /** The picture in pixels, [1600, 900] unless given: what is in frame depends on its shape. */
  readonly frame?: Frame;
  /** What is said, as a voice's timings give it. A word with no speaker belongs to whoever `speaks`. */
  readonly words?: readonly (SaidWord & { readonly speaker?: string })[];
  readonly cast?: readonly CastMember[];
  readonly props?: readonly Prop3d[];
  /** What things look like, by the name a thing calls its `model`: see `footprint-story/model3d`. */
  readonly models?: Readonly<Record<string, Model3d>>;
  /** `light` is the renderer's own word for a set of lights; `lights` says each, `sky` the colour round everything, `bright` stops up or down. */
  readonly look?: { readonly light?: string; readonly colours?: PartColours; readonly lights?: readonly Light3d[]; readonly sky?: string; readonly bright?: number };
  readonly shots: readonly Shot3d[];
  readonly acts?: readonly Act3d[];
}

/** One held view and how it is reached. `reason` says why it is a flight or a cut. */
export interface CameraSegment { readonly at: number; readonly landed: number; readonly until: number; readonly do: ShotDo; readonly on: readonly string[]; readonly from: string | Required<ViewDegrees>; readonly camera: ReadCamera; readonly move: CameraMove | null; readonly drift: ShotDrift | null; readonly follow: string | null; /** What the camera was following before: a flight lets go of it as it leaves. */ readonly leaves: string | null; readonly reason: string }
/** Something the planner saw through the camera or in the acting: what, when, and the fix. `note` is worth knowing and not a fault. */
export interface Scene3dFinding { readonly critic: string; readonly level: 'error' | 'warn' | 'note'; readonly on: string; readonly at: number; readonly message: string; readonly fix: string; readonly shot?: number }
interface Change<T> { readonly at: number; readonly seconds: number; readonly from: T; readonly to: T }
export interface MoveTrack { readonly start: { readonly at: Vector; readonly turn: number; readonly tilt: number; readonly shown: number; readonly glow: number; readonly dials: Dials }; readonly places: readonly (Change<Vector> & { readonly hops: number; readonly high: number; readonly leap: boolean })[]; readonly turns: readonly Change<number>[]; readonly tilts: readonly Change<number>[]; readonly dials: Readonly<Record<string, readonly Change<number>[]>>; readonly shows: readonly Change<number>[]; readonly glows: readonly Change<number>[] }
export interface FacePlan { readonly mouth: readonly MouthKey[]; readonly looks: readonly { readonly at: number; readonly to: string | Vector }[]; readonly blinks: readonly number[]; readonly nods: readonly { readonly at: number; readonly deg: number }[]; readonly moods: readonly { readonly at: number; readonly mood: MoodName }[]; readonly gestures: readonly { readonly at: number; readonly name: GestureName; readonly seconds: number; readonly hand: 'left' | 'right'; readonly aim: number }[] }
/** A planned scene: small tracks, frozen plain data. `poseAt` turns them into any moment. */
export interface Scene3dPlan {
  readonly version: 1;
  readonly seconds: number; readonly fps: number; readonly frame: Frame;
  readonly look: { readonly light: string; readonly colours: PartColours; readonly lights: readonly Required<Light3d>[] | null; readonly sky: string | null; readonly bright: number };
  /** What the planner knows of each model: its box, where that box's middle is, what it tips about, its dials, and how its arms hang. */
  readonly models: Readonly<Record<string, { readonly size: Vector; readonly middle: Vector; readonly pivot: Vector; readonly dials: Dials; readonly rest: Partial<ArmNumbers> | null }>>;
  readonly cast: readonly (Required<Omit<CastMember, 'head' | 'set'>> & { readonly dials: Dials; readonly rest: Partial<ArmNumbers> | null; readonly pivot: Vector } & { readonly head: { readonly at: number; readonly r: number } })[];
  readonly props: readonly (Required<Omit<Prop3d, 'text' | 'set'>> & { readonly dials: Dials; readonly middle: Vector; readonly pivot: Vector; readonly text: string | null })[];
  readonly moves: Readonly<Record<string, MoveTrack>>;
  readonly camera: readonly CameraSegment[];
  readonly faces: Readonly<Record<string, FacePlan>>;
  readonly findings: readonly Scene3dFinding[];
  /** What the planner changed in the shots, and why. */
  readonly fixes: readonly string[];
}
/** One of the cast at a moment. Angles are degrees; `lean` is toward +x and toward +z; `squash` and `breath` are shares. */
export interface CastPose { readonly at: Vector; /** Where it stands: `at` with nothing of a hop or a leap. */ readonly ground: Vector; /** 0 on the ground … 1 off it. */ readonly air: number; readonly tilt: number; readonly dials: Dials; readonly turn: number; readonly lean: readonly [number, number]; readonly sway: number; readonly squash: number; readonly breath: number; readonly head: HeadNumbers; readonly eyes: Gaze; /** 0 shut, 1 usual, a little more when surprised. */ readonly lids: number; readonly brow: number; readonly frown: number; readonly smile: number; readonly mouth: MouthNumbers; readonly arms: { readonly left: ArmNumbers; readonly right: ArmNumbers } }
export interface PropPose { readonly at: Vector; readonly turn: number; readonly tilt: number; readonly dials: Dials; readonly lean: readonly [number, number]; /** 0 not there, 1 whole. */ readonly scale: number; readonly glow: number }
export interface Scene3dPose { readonly t: number; readonly camera: ReadCamera; readonly eye: Vector; readonly cast: Readonly<Record<string, CastPose>>; readonly props: Readonly<Record<string, PropPose>> }

/** A 3D scene planned from its intent. Throws, listing every problem at once. */
export function planScene3d(intent: Scene3dIntent): Scene3dPlan;
/** Everything a renderer needs to draw the scene at t seconds. The camera's angles are radians, as the shot door's are. */
export function poseAt(plan: Scene3dPlan, t: number): Scene3dPose;
/** Every solid of one paint on one part of a thing that moves: a renderer makes one mesh of it. */
export interface SceneObject { readonly name: string; readonly thing: string; readonly node: number; readonly paint: string; readonly solids: readonly Solid3d[] }
/** A scene's shapes, built once. `things` is the drawing's own; a renderer reads `objects`, `paints`, `look` and `frame`. */
export interface BuiltScene3d { readonly version: 1; readonly seconds: number; readonly fps: number; readonly frame: Frame; readonly look: Scene3dPlan['look']; readonly plan: Scene3dPlan; readonly things: readonly unknown[]; readonly paints: Readonly<Record<string, PaintRead>>; readonly objects: readonly SceneObject[] }
/** Twelve numbers that place an object: where its x, y and z go, three each, then where its zero is. */
export type Placing = readonly number[];
/** One frame: where each object is (one not in `at` is not there), and for those not as painted, their glow and how much of them shows. */
export interface DrawnScene3d { readonly t: number; readonly camera: ReadCamera; readonly eye: Vector; readonly at: Readonly<Record<string, Placing>>; readonly lit: Readonly<Record<string, number>>; readonly shown: Readonly<Record<string, number>> }
/** The scene's shapes for a renderer, from the plan and the models it was planned with. A thing with no model is a plain block of its size. */
export function buildScene3d(plan: Scene3dPlan, models?: Readonly<Record<string, Model3d>>): BuiltScene3d;
/** What moved, at t: knees, blinks, drawers and all, so a renderer only places what it is told to. */
export function drawScene3d(built: BuiltScene3d, t: number): DrawnScene3d;
/** The scene at t as the shot door reads one (balls and cards), for `boxOf`, `project` and `checkShot`: everything, or what `named` needs. */
export function sceneAt(plan: Pick<Scene3dPlan, 'cast' | 'props'>, moves: Scene3dPlan['moves'] | null, t: number, named: readonly string[] | null): ReadScene;

export const SCENE3D_LIMITS: { readonly seconds: number; readonly cast: number; readonly props: number; readonly shots: number; readonly acts: number; readonly words: number; readonly text: number; readonly models: number; readonly lights: number };
export const ACT_VERBS: readonly ActVerb[];
export const SHOT_DOS: readonly ShotDo[];
export const DRIFTS: readonly ShotDrift[];
export const TRAVELS: readonly Travel[];
export const LIGHTS_3D: readonly LightKind[];
export const MOVES_3D: Readonly<Record<'pace' | 'least' | 'turnPace' | 'show' | 'glow' | 'hopLength' | 'hopHeight' | 'lean' | 'mostLean' | 'squash' | 'settle' | 'rock', number>>;
export const SHOOTING: { readonly drift: number; readonly slide: number; readonly floor: number; readonly views: readonly ViewName[] };
export const IDLE: { readonly breath: number; readonly sway: number; readonly swayDeg: number };
