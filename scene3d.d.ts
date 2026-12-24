import type { Camera, CameraMove, Frame, ReadCamera, ReadScene, ShotLens, ShotPlace, ShotSize, Vector, ViewDegrees, ViewName } from './shot.js';
import type { Cloth3d, Model3d, PaintRead, ReadModel3d, Skin3d, Solid3d } from './model3d.js';
import type { ArmNumbers, Gaze, GestureName, HeadNumbers, MoodName, MouthKey, MouthNumbers, SaidWord } from './face.js';

/** Colours by the part's name, each six hex digits ('#1f6feb'); which parts a model has is the renderer's to say. */
export type PartColours = Readonly<Record<string, string>>;
export type ShotDo = 'cut' | 'fly';
export type ShotDrift = 'in' | 'out' | 'left' | 'right';
/** `leap` is one jump, from anywhere to anywhere; `walk` is for one of the cast whose model has legs: as many steps as they need. */
export type Travel = 'glide' | 'hop' | 'leap' | 'walk';
export type LightKind = 'panel' | 'bulb' | 'spot' | 'sun';
export type ActVerb = 'look' | 'mood' | 'gesture' | 'to' | 'turn' | 'tilt' | 'set' | 'show' | 'glow';
/** Where a model's dials are, by name. */
export type Dials = Readonly<Record<string, number>>;

/** One of the cast. `at` is the middle of its foot; `turn` 0 faces the viewer. `head` says where its head's middle is and
 *  its radius, as shares of the height: a model draws it there and the camera frames `<name>.face`. */
/** A side of a thing, as its own model was written: its front is where it faces, its right the viewer's when it faces the viewer. */
export type Side3d = 'top' | 'front' | 'back' | 'left' | 'right';
/** On a thing, or on a part of it. */
export interface PlaceOn { readonly on: string; /** One of its named parts. */ readonly part?: string; /** The top unless given. */ readonly side?: Side3d; /** From the middle: how far to its right, and to its front (on top) or up (on a side). */ readonly off?: readonly [number, number]; readonly beside?: undefined; readonly gap?: undefined }
/** Next to a thing, on what that stands on; where it comes to rest when it is on its way. */
export interface PlaceBeside { readonly beside: string; /** The right unless given. */ readonly side?: Exclude<Side3d, 'top'>; /** How far apart: a quarter of how wide the thing itself is that way unless given. */ readonly gap?: number; readonly on?: undefined; readonly part?: undefined; readonly off?: undefined }
/** A place: numbers, or words the planner works the numbers out from. What stands on a thing goes along with it. */
export type Place3d = Vector | PlaceOn | PlaceBeside;
export interface CastMember { readonly name: string; readonly model?: string; readonly at?: Place3d; /** Its model's own height unless given; 1.6 with no model. */ readonly height?: number; readonly turn?: number; /** Tipped about its model's `pivot`, its middle unless the model says, in degrees: -90 lies on its back. */ readonly tilt?: number; /** Its model's dials as it starts. */ readonly set?: Dials; readonly speaks?: boolean; readonly head?: { readonly at?: number; readonly r?: number }; /** How much it breathes and sways: 1 is usual, 0 stands dead still. */ readonly idle?: number; readonly colours?: PartColours }
/** A thing that stands there. `size` is [width, height, depth]: its model's own unless given, and a model given one is stretched to it; `round` makes it a ball to the camera. */
export interface Prop3d { readonly name: string; readonly model?: string; readonly at?: Place3d; readonly size?: Vector; readonly turn?: number; readonly tilt?: number; readonly set?: Dials; readonly round?: boolean; readonly glow?: number; readonly colours?: PartColours; readonly text?: string }
/** A camera view held from `at`. With no `from`, the first view in which the subject is clear; with no `do`, a flight where
 *  there is time for one. `<name>.face` names a face. */
export interface Shot3d { readonly at: number; readonly on: string | readonly string[]; readonly from?: ViewName | ViewDegrees; readonly size?: ShotSize | number; readonly place?: ShotPlace | readonly [number, number]; readonly lens?: ShotLens; readonly focus?: string; readonly blur?: number; readonly do?: ShotDo; readonly seconds?: number; readonly drift?: ShotDrift; readonly follow?: boolean }
interface ActCommon { readonly who: string; readonly at: number; readonly seconds?: number }
type OnlyVerb<V extends ActVerb, T> = ActCommon & { readonly [K in V]: T } & { readonly [K in Exclude<ActVerb, V>]?: undefined };
/** What someone or something does, one verb each: the cast looks (at a name, a point, 'camera' or 'ahead'), has a mood (one of its model's own when that has moods, and then `much` of it) and
 *  gestures; anything goes `to` a place, turns, tilts, and sets its model's dials; a prop shows, hides and glows. */
export type Act3d =
  | OnlyVerb<'look', string | Vector> | (OnlyVerb<'mood', MoodName | (string & {})> & { /** How much of it is shown, 0 … 1: for a model with moods of its own. */ readonly much?: number }) | (OnlyVerb<'gesture', GestureName> & { readonly hand?: 'left' | 'right' })
  | (OnlyVerb<'to', Place3d> & { readonly by?: Travel; /** How high a leap goes. */ readonly high?: number }) | OnlyVerb<'turn', number> | OnlyVerb<'tilt', number> | OnlyVerb<'set', Dials> | OnlyVerb<'show', boolean> | OnlyVerb<'glow', number>;
/** One light. `power` is in watts where the scene's unit is a metre, and grows with the square of the unit; `size` is how wide it is, so how soft; `cone` is a spot's, in degrees. */
export interface Light3d { readonly kind?: LightKind; readonly at: Vector; readonly to?: Vector; readonly size?: number; readonly power: number; readonly colour?: string; readonly cone?: number; /** Left out, it throws shadows. `false`, for a renderer that can do that: none, so it shines through walls. For a small lamp in a room others light. */ readonly shadow?: boolean }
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
  readonly look?: { readonly light?: string; readonly colours?: PartColours; readonly lights?: readonly Light3d[]; readonly sky?: string; readonly bright?: number; /** The air, for what hangs loose: the way it goes, in units a second, and how much it comes and goes (`gusts`, 0 … 1, 0.5). Still when left out. */ readonly wind?: Vector | { readonly way?: Vector; readonly gusts?: number } };
  readonly shots: readonly Shot3d[];
  readonly acts?: readonly Act3d[];
}

/** One held view and how it is reached. `reason` says why it is a flight or a cut. */
export interface CameraSegment { readonly at: number; readonly landed: number; readonly until: number; readonly do: ShotDo; readonly on: readonly string[]; /** What its lens is on: sharp at the plane between them when they are several; empty when all of the picture is sharp. */ readonly focus: readonly string[]; /** The moment it is framed for: when it lands, or when what it is on comes to rest. */ readonly framed: number; readonly from: string | Required<ViewDegrees>; readonly camera: ReadCamera; readonly move: CameraMove | null; readonly drift: ShotDrift | null; /** What it follows, a face too. */ readonly follow: string | null; /** What the camera was following before: a flight lets go of it as it leaves. */ readonly leaves: string | null; readonly reason: string }
/** Something the planner saw through the camera or in the acting: what, when, and the fix. `note` is worth knowing and not a fault. */
export interface Scene3dFinding { readonly critic: string; readonly level: 'error' | 'warn' | 'note'; readonly on: string; readonly at: number; readonly message: string; readonly fix: string; readonly shot?: number }
interface Change<T> { readonly at: number; readonly seconds: number; readonly from: T; readonly to: T }
/** The legs a body walks on, in the scene's units: how high its hip and its ankle are, how long a leg is, how far a foot stands from under its hip, and the dial that folds them away. */
export interface Legs3d { readonly hip: number; readonly ankle: number; readonly long: number; readonly apart: number; readonly folds: string | null }
/** A walk's steps: how many, the seconds of one, those spent opening a foot before it sets off, the foot that goes first, how far the body turned to face the way it goes (degrees, 0 for not at all), how far it comes down as a foot lands (a share of its height), and how far the arms swing (degrees). */
export interface WalkSteps { readonly steps: number; readonly step: number; readonly wait: number; readonly lead: 'left' | 'right'; readonly turned: number; readonly dip: number; readonly swing: number }
/** Where a foot is. `at` and `turn` are the ground a body would stand on for the foot to be there, so a model's own stance is kept; `roll` is up on its toes above 0 and on its heel below. Degrees. */
export interface FootPose { readonly at: Vector; readonly turn: number; readonly roll: number }
/** A change to one foot: a step (its heel is up at `at`, it leaves the ground at `lift` and is down at `land`), a ride (it goes with the body from here on), or a stand (it stays where it is, whatever the body does). */
export type FootChange =
  | { readonly at: number; readonly lift: number; readonly land: number; readonly flat: number; readonly from: FootPose; readonly to: { readonly at: Vector; readonly turn: number }; readonly high: number; readonly off: number; readonly heel: number }
  | { readonly at: number; readonly rides: true; readonly away: Vector; readonly twist: number; readonly roll: number }
  | { readonly at: number; readonly stands: true; readonly from: FootPose };
export interface MoveTrack { readonly start: { readonly at: Vector; readonly turn: number; readonly tilt: number; readonly shown: number; readonly glow: number; readonly dials: Dials }; readonly places: readonly (Change<Vector> & { readonly hops: number; readonly high: number; readonly leap: boolean; readonly walk?: WalkSteps; /** How far round what it stood on had gone, when this takes it off that: what is left of the travel before is turned by as much. */ readonly turned?: number })[]; readonly turns: readonly Change<number>[]; readonly tilts: readonly Change<number>[]; readonly dials: Readonly<Record<string, readonly Change<number>[]>>; readonly shows: readonly Change<number>[]; readonly glows: readonly Change<number>[]; /** Each foot's changes, for one of the cast with legs. */ readonly feet: { readonly left: readonly FootChange[]; readonly right: readonly FootChange[] } | null; /** What it stands on, from when until when (null: to the end). The rest of a track is told as though that stood still. */ readonly rides?: readonly { readonly on: string; readonly node: number; readonly at: number; readonly from: number; readonly until: number | null }[] }
export interface FacePlan { readonly mouth: readonly MouthKey[]; readonly looks: readonly { readonly at: number; readonly to: string | Vector }[]; readonly blinks: readonly number[]; readonly nods: readonly { readonly at: number; readonly deg: number }[]; readonly moods: readonly { readonly at: number; readonly mood: MoodName }[]; readonly gestures: readonly { readonly at: number; readonly name: GestureName; readonly seconds: number; readonly hand: 'left' | 'right'; readonly aim: number }[] }
/** Where the middle of a head is and its radius, as shares of the height; and when its model says what the face goes with, the way there: the parts down to that one, `at` in it, and a share of the height for each of the model's units. */
export interface HeadPlace3d { readonly at: number; readonly r: number; readonly on?: { readonly way: readonly unknown[]; readonly at: Vector; readonly unit: number } | null }
/** A planned scene: small tracks, frozen plain data. `poseAt` turns them into any moment. */
export interface Scene3dPlan {
  readonly version: 1;
  readonly seconds: number; readonly fps: number; readonly frame: Frame;
  readonly look: { readonly light: string; readonly colours: PartColours; readonly lights: readonly Required<Light3d>[] | null; readonly sky: string | null; readonly bright: number; readonly wind: { readonly way: Vector; readonly gusts: number } };
  /** What the planner knows of each model: its box, where that box's middle is, what it tips about, its dials, how its arms hang, and its legs. */
  readonly models: Readonly<Record<string, { readonly size: Vector; readonly middle: Vector; readonly pivot: Vector; readonly dials: Dials; readonly rest: Partial<ArmNumbers> | null; readonly legs: Legs3d | null; /** The moods it shows on its own dials. */ readonly moods: ReadModel3d['moods']; readonly face: HeadPlace3d | null }>>;
  readonly cast: readonly (Required<Omit<CastMember, 'head' | 'set' | 'at'>> & { readonly at: Vector; readonly dials: Dials; readonly rest: Partial<ArmNumbers> | null; /** The usual ones for its height with no model; null for a model with none. */ readonly legs: Legs3d | null; readonly pivot: Vector } & { readonly head: HeadPlace3d })[];
  readonly props: readonly (Required<Omit<Prop3d, 'text' | 'set' | 'at'>> & { readonly at: Vector; readonly dials: Dials; readonly middle: Vector; readonly pivot: Vector; readonly text: string | null })[];
  readonly moves: Readonly<Record<string, MoveTrack>>;
  /** What each place in words came to, by when: `place` in the scene, and what it stands on there, null for the ground. `told` is where in the scene those words are. */
  readonly placed: readonly { readonly who: string; readonly at: number; readonly on: string | null; readonly part: string | null; readonly side: Side3d | null; readonly place: Vector; readonly told: string }[];
  readonly camera: readonly CameraSegment[];
  readonly faces: Readonly<Record<string, FacePlan>>;
  readonly findings: readonly Scene3dFinding[];
  /** What the planner changed in the shots, and why. */
  readonly fixes: readonly string[];
}
/** One of the cast at a moment. Angles are degrees; `lean` is toward +x and toward +z; `squash` and `breath` are shares. */
export interface CastPose { /** The same as its own tracks have it, when what it stands on has taken it along. */ readonly own?: CastPose; readonly at: Vector; /** Where it stands: `at` with nothing of a hop or a leap. */ readonly ground: Vector; /** 0 on the ground … 1 off it. */ readonly air: number; readonly tilt: number; readonly dials: Dials; readonly turn: number; readonly lean: readonly [number, number]; readonly sway: number; readonly squash: number; readonly breath: number; readonly head: HeadNumbers; readonly eyes: Gaze; /** 0 shut, 1 usual, a little more when surprised. */ readonly lids: number; readonly brow: number; readonly frown: number; readonly smile: number; readonly mouth: MouthNumbers; readonly arms: { readonly left: ArmNumbers; readonly right: ArmNumbers }; /** Where each foot is; null for a body with no legs. */ readonly feet: { readonly left: FootPose; readonly right: FootPose } | null }
export interface PropPose { /** The same as its own tracks have it, when what it stands on has taken it along. */ readonly own?: PropPose; readonly at: Vector; readonly turn: number; readonly tilt: number; readonly dials: Dials; readonly lean: readonly [number, number]; /** 0 not there, 1 whole. */ readonly scale: number; readonly glow: number }
export interface Scene3dPose { readonly t: number; readonly camera: ReadCamera; readonly eye: Vector; readonly cast: Readonly<Record<string, CastPose>>; readonly props: Readonly<Record<string, PropPose>> }

/** A 3D scene planned from its intent. Throws, listing every problem at once. */
export function planScene3d(intent: Scene3dIntent): Scene3dPlan;
/** Everything a renderer needs to draw the scene at t seconds. The camera's angles are radians, as the shot door's are. */
export function poseAt(plan: Scene3dPlan, t: number): Scene3dPose;
/** Every solid of one paint on one part of a thing that moves: a renderer makes one mesh of it. `hole` when its part has one: the paint of the rim, or null.
 *  A skin and a cloth are each an object of their own, the only solid in it. */
export interface SceneObject { readonly name: string; readonly thing: string; readonly node: number; readonly paint: string; readonly solids: readonly Solid3d[] | readonly [Skin3d] | readonly [Cloth3d]; readonly hole?: { readonly edge: string | null } }
/** A scene's shapes, built once. `things` is the drawing's own; a renderer reads `objects`, `paints`, `look` and `frame`. `pictures` names every picture it may show. */
export interface BuiltScene3d { readonly version: 1; readonly seconds: number; readonly fps: number; readonly frame: Frame; readonly look: Scene3dPlan['look']; readonly plan: Scene3dPlan; readonly things: readonly unknown[]; readonly paints: Readonly<Record<string, PaintRead>>; readonly objects: readonly SceneObject[]; readonly pictures: readonly string[] }
/** Twelve numbers that place an object: where its x, y and z go, three each, then where its zero is. For a skin, twelve for each of
 *  its bones: how far that has gone since the skin was made (`bentBy`). For a cloth, where each of its points is, [x, y, z …], in the scene. */
export type Placing = readonly number[];
/** A ball of nothing in an object, in the scene's space: its rim is `wide` beyond `r`, and as bright as `glow`. */
export interface HoleNow { readonly at: Vector; readonly r: number; readonly wide: number; readonly glow: number }
/** One frame: where each object is (one not in `at` is not there), and for those not as painted, their glow and how much of them shows; the hole in each that has one now; and the name of the picture each picture paint shows. */
export interface DrawnScene3d { readonly t: number; readonly camera: ReadCamera; readonly eye: Vector; readonly at: Readonly<Record<string, Placing>>; readonly lit: Readonly<Record<string, number>>; readonly shown: Readonly<Record<string, number>>; readonly holes: Readonly<Record<string, HoleNow>>; readonly pictured: Readonly<Record<string, string>> }
/** The scene's shapes for a renderer, from the plan and the models it was planned with. A thing with no model is a plain block of its size. */
export function buildScene3d(plan: Scene3dPlan, models?: Readonly<Record<string, Model3d>>): BuiltScene3d;
/** What moved, at t: knees, blinks, drawers and all, so a renderer only places what it is told to. `camera` looks at it in place of the scene's own, which who looks at the camera still looks at. */
export function drawScene3d(built: BuiltScene3d, t: number, camera?: Camera): DrawnScene3d;
/** Where a skin's points are, [x, y, z …] in the scene, from what a frame says of its object (`at[name]`). */
export function bentBy(skin: Pick<Skin3d, 'points' | 'carried'>, gone: readonly number[]): Float64Array;
/** The scene at t as the shot door reads one (balls and cards), for `boxOf`, `project` and `checkShot`: everything, or what `named` needs. */
export function sceneAt(plan: Pick<Scene3dPlan, 'cast' | 'props'>, moves: Scene3dPlan['moves'] | null, t: number, named: readonly string[] | null): ReadScene;

export const SCENE3D_LIMITS: { readonly seconds: number; readonly cast: number; readonly props: number; readonly shots: number; readonly acts: number; readonly words: number; readonly text: number; readonly models: number; readonly lights: number; /** Turns of a dial that all the mood acts come to. */ readonly turns: number };
export const ACT_VERBS: readonly ActVerb[];
export const SHOT_DOS: readonly ShotDo[];
export const DRIFTS: readonly ShotDrift[];
export const TRAVELS: readonly Travel[];
export const LIGHTS_3D: readonly LightKind[];
export const MOVES_3D: Readonly<Record<'pace' | 'least' | 'turnPace' | 'show' | 'glow' | 'hopLength' | 'hopHeight' | 'lean' | 'mostLean' | 'squash' | 'settle' | 'rock' | 'gather', number>>;
export const SHOOTING: { readonly drift: number; readonly slide: number; readonly floor: number; readonly views: readonly ViewName[] };
export const IDLE: { readonly breath: number; readonly sway: number; readonly swayDeg: number };

/** What checkScene3d is asked: the moments to look at, or the most looks it may choose for itself (60 when left out); and how many metres a unit of the scene is, for lengths in words. */
export interface CheckScene3dAsked { readonly times?: readonly number[]; readonly most?: number; readonly metres?: number | null }
/** One thing wrong with where things are. `at` is the look where it was worst and `from` … `until` those it was seen in; `by` how far, in the scene's units; `seen` whether the camera sees it. `more` has the words of others like it: of twelve, and then how many more. */
export interface Place3dFinding { readonly critic: 'hidden' | 'floats' | 'sinks' | 'goes-into' | 'flickers' | 'comes-loose'; readonly level: 'warn' | 'note'; readonly thing: string; /** The other thing it is about; null for the floor. */ readonly on: string | null; readonly at: number; readonly from: number; readonly until: number; readonly by: number; readonly seen: boolean; readonly message: string; readonly fix: string; /** A camera close to it at `at`, for `drawScene3d`: on the scene's own camera's side when it shows from there and nothing stands before it, else the side with the least before it. */ readonly view: Camera; readonly more?: readonly string[] }
/** The findings, the worst first; the moments looked at; and the longest stretch of the scene, in seconds, between two of them. */
export interface Scene3dReport { readonly findings: readonly Place3dFinding[]; readonly looked: readonly number[]; readonly every: number }
/** What is wrong with where things are, before anything is drawn: what floats, what sinks into what it stands on, what goes into what, which fronts lie in one plane, which parts touch nothing. */
export function checkScene3d(built: BuiltScene3d, asked?: CheckScene3dAsked | null): Scene3dReport;
