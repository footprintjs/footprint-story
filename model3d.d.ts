import type { ArmNumbers } from './face.js';
import type { ShotProblem, Vector } from './shot.js';

/** What a surface is patterned with. The renderer draws it; `size` is in the model's own units. */
export type PatternKind = 'wood' | 'brushed' | 'speckle';
/** A paint: a colour ('#fbb655') and how light takes to it. `metal`, `rough` and `show` are 0 … 1; `glow` is light of its own,
 *  and `lit` how much each dial adds to it; `glass` bends what is behind it; `soft` (0 … 1) lets light in, as skin and wax do;
 *  `fuzz` (0 … 1) catches it at the edge, as wool and velvet do; `fur` grows where a skin has this paint. */
export type Paint3d = PaintLook & ({ readonly colour: string; readonly pattern?: { readonly kind: PatternKind; readonly colour?: string; readonly size?: number; readonly turn?: number }; readonly picture?: undefined }
  /** A picture in the colour's place, for a sheet: its name, or several and the dial that turns them (`by`, 'time' unless given) at `rate` a unit (1). Time goes round them; any other dial stops at the last. Where a picture is clear the colour shows, white unless given. */
  | { readonly colour?: string; readonly picture: string | { readonly of: readonly string[]; readonly by?: string; readonly rate?: number }; readonly pattern?: undefined });
interface PaintLook { readonly metal?: number; readonly rough?: number; readonly glow?: number; readonly show?: number; readonly glass?: boolean; readonly lit?: Readonly<Record<string, number>>; readonly soft?: number; readonly fuzz?: number; readonly fur?: Fur3d }
/** Fur: how `long` it is and how `thick` a hair, in the model's units (thick is long × 0.05 when left out); how `full` (0.6), how much it lies down (`lie`, 0.5), how untidy (`wild`, 0.3) and how curly (`curl`, 0) it is, each 0 … 1. */
export interface Fur3d { readonly long: number; readonly full?: number; readonly thick?: number; readonly lie?: number; readonly wild?: number; readonly curl?: number }
export interface PaintRead { readonly colour: string; readonly metal: number; readonly rough: number; readonly glow: number; readonly show: number; readonly glass: boolean; readonly pattern: { readonly kind: PatternKind; readonly colour: string | null; readonly size: number; readonly turn: number } | null; readonly lit: Readonly<Record<string, number>> | null; readonly picture: { readonly of: readonly string[]; readonly by: string; readonly rate: number } | null; readonly soft: number; readonly fuzz: number; readonly fur: Required<Fur3d> | null }

/** As the dial `by` goes `from` (0) … `to` (1), the part goes from how it is written to this. Several add up. `show` is added. `hole` is how big the part's hole gets. */
export interface PartMove { readonly by: string; readonly from?: number; readonly to?: number; readonly at?: Vector; readonly turn?: Vector; readonly grow?: number | Vector; readonly show?: number; readonly hole?: number }
/** A ball of nothing in a part and all it holds, so what lies behind is seen through it: its middle in the part's own space, how far it goes (`r`, 0 for none yet), and its rim, a paint that is a colour and how wide, though never wider than `r`. */
export type Hole3d = { readonly at?: Vector; readonly r: number } & ({ readonly edge: string; readonly wide: number } | { readonly edge?: undefined; readonly wide?: undefined });
/** Where a part stands, how it is turned (degrees, about x, y and z), how big, how much of it shows; copies of it; how dials move it. */
interface PartCommon { readonly at?: Vector; readonly turn?: Vector; readonly grow?: number | Vector; readonly show?: number; readonly name?: string; readonly repeat?: { readonly count: number; readonly step?: Vector; readonly turn?: Vector }; readonly moves?: readonly PartMove[]; readonly hole?: Hole3d; readonly loose?: boolean | Loose3d }
/** A shape that is all round its own `at` has nothing to swing by: put it in a group that is loose. */
interface Centred { readonly loose?: false }
/** A part that hangs loose follows its joint late and swings past: `swings` times a second (1.8), how soon it is `calm` (0 … 1, 0.3), and how far its weight pulls it down when it is held level (`sags`, a share of its length, 0.05). */
export interface Loose3d { readonly swings?: number; readonly calm?: number; readonly sags?: number }
export type ShapeKind = 'box' | 'ball' | 'bar' | 'pipe' | 'ring' | 'turned' | 'text' | 'sheet' | 'skin' | 'cloth' | 'parts';
type OnlyShape<K extends ShapeKind, T> = PartCommon & { readonly [P in K]: T } & { readonly [P in Exclude<ShapeKind, K>]?: undefined };
type Painted<K extends ShapeKind, T> = OnlyShape<K, T> & { readonly paint: string };
/** One shape, or a group of them. */
export type Part3d =
  | (Painted<'box', Vector> & Centred & { readonly round?: number })
  | (Painted<'ball', number | Vector> & Centred)
  | (Painted<'bar', readonly [Vector, Vector]> & { readonly thick: number })
  | (Painted<'pipe', readonly Vector[]> & { readonly thick: number | readonly [number, number] })
  | (Painted<'ring', number> & Centred & { readonly thick: number })
  | (Painted<'turned', readonly (readonly [number, number])[]> & { readonly sides?: number })
  | (Painted<'text', string> & Centred & { readonly size: number; readonly align?: 'left' | 'middle' | 'right'; readonly font?: 'plain' | 'mono' })
  | (Painted<'sheet', readonly [number, number]> & Centred & { readonly round?: number })
  | (OnlyShape<'skin', readonly SkinPart3d[]> & { /** How far its shapes melt into one another, in the model's units: a share of its longest side when left out. */ readonly melt?: number; /** How finely it is cut: cells along its longest side, 24 … 240 (110). */ readonly fine?: number; /** The way its fur is combed. */ readonly comb?: Vector })
  | (Painted<'cloth', readonly [number, number]> & Centred & { /** What of it stays where the part is ('top'). */ readonly held?: HeldBy; /** 0 stiff … 1 limp (0.5). */ readonly limp?: number; /** How much the air takes it, 0 … 1 (0.4). */ readonly airy?: number; readonly thick?: number; /** Cells along its longest side, 4 … 40 (20). */ readonly fine?: number })
  | OnlyShape<'parts', readonly Part3d[]>;
export type HeldBy = 'top' | 'corners' | 'left' | 'right' | 'none';
/** What is of the whole skin, and so of none of its parts. */
interface InSkin { readonly show?: undefined; readonly hole?: undefined; readonly moves?: readonly (PartMove & { readonly show?: undefined; readonly hole?: undefined })[] }
/** What a skin is melted from: balls, bars, pipes, boxes and turned outlines, and groups of them. `melt` is how far this one runs into the rest. */
export type SkinPart3d =
  | ((Extract<Part3d, { readonly ball: unknown }> | Extract<Part3d, { readonly bar: unknown }> | Extract<Part3d, { readonly pipe: unknown }> | Extract<Part3d, { readonly box: unknown }> | Extract<Part3d, { readonly turned: unknown }>) & InSkin & { readonly melt?: number })
  | (OnlyShape<'parts', readonly SkinPart3d[]> & InSkin & { readonly melt?: undefined });

/** Where a body's limbs start (its left side; the right is the same the other way) and how long their pieces are. */
export interface Body3d {
  readonly arms?: { readonly at: Vector; readonly long: readonly [number, number]; readonly rest?: Partial<Omit<ArmNumbers, 'open'>>; /** The part they start from, and go with: 'chest', or 'shoulder' for a 'shoulder left' and a 'shoulder right'. */ readonly on?: string };
  readonly legs?: { readonly at: Vector; readonly long: readonly [number, number]; /** Where the left ankle stands. */ readonly foot: Vector; readonly toes?: number };
  /** The dial that folds the limbs away at 0 and has them out at 1. */
  readonly folds?: string;
  /** Where the head turns: the part named 'head' looks about by itself. It is drawn from here when it has no `at` of its own, and is where its `at` says when it has one. */
  readonly neck?: Vector;
  /** Where the middle of the head is, how high and how big, in the model's units: what the camera frames as `<name>.face`. `on` is the part it goes with. */
  readonly face?: { readonly at: number; readonly r: number; readonly on?: string };
}
/** How a model shows a mood: the dials it turns and where to, how slowly (`pace`, 1), and what goes on once it has come, each `after` so many seconds. */
export interface Mood3d { readonly set: Readonly<Record<string, number>>; readonly pace?: number; readonly beats?: readonly { readonly after: number; readonly seconds: number; readonly set: Readonly<Record<string, number>> }[] }
/** A model's moods on its own dials: `of` by name, and the `order` a change goes through its dials in, eyes first and the back last. A mood takes back what the one before it turned and it does not name, and leaves what a scene's own `set` turned; `calm`, there without being written, names no dial. */
export interface Moods3d { readonly order?: readonly { readonly dials: readonly string[]; readonly after?: number; readonly seconds?: number }[]; readonly of: Readonly<Record<string, Mood3d>> }
/** A model as written. */
export interface Model3d {
  readonly parts: readonly Part3d[];
  readonly paints: Readonly<Record<string, Paint3d | string>>;
  /** Numbers by name and where each rests: what opens, folds, lights or slides. A scene's `set` acts turn them. */
  readonly dials?: Readonly<Record<string, number>>;
  /** How many of the scene's units one of the model's is: 0.01 stands centimetres in metres. */
  readonly unit?: number;
  readonly body?: Body3d;
  /** What it tips and leans about, in its own units: over its zero, half way up, unless given. */
  readonly pivot?: Vector;
  /** How much of a look the whole body turns with, 0 … 1: a body that is its own head has some. */
  readonly looks?: number;
  /** What a scene's `mood` acts turn: with none, its face's own four numbers are turned. */
  readonly moods?: Moods3d;
}

/** Each point's few largest shares, as many a point: which one of a list (`of`) and how much of it (`share`, adding up to 1). */
export interface Shares3d { readonly of: readonly number[]; readonly share: readonly number[] }
/** One surface that bends. `points` ([x, y, z …], in the model's units) and `faces` (four points each, seen from outside) are as it was made;
 *  `carried` says which bones carry each point, four a point, and `bentBy` (`footprint-story/scene3d`) where the points are in a frame.
 *  `painted` says which of `paints` each point shows, three a point; `fur` how long it is at each point and which way it lies ([x, y, z …], along the surface). */
export interface Skin3d { readonly kind: 'skin'; readonly points: readonly number[]; readonly faces: readonly number[]; readonly carried: Shares3d; readonly paints: readonly string[]; readonly painted: Shares3d; readonly fur: { readonly long: readonly number[]; readonly lay: readonly number[] } | null }
/** A cloth as it is cut: how many points across and down, its rows from the top. A frame says where each of them is. */
export interface Cloth3d { readonly kind: 'cloth'; readonly size: readonly [number, number]; readonly across: number; readonly down: number; readonly thick: number }

/** A shape as a renderer meets it. `m` places it on its node: where x, y and z go, three numbers each, then where its zero is. */
export type Solid3d =
  | { readonly kind: 'block'; readonly m: readonly number[]; readonly size: Vector; readonly round: number }
  | { readonly kind: 'turned'; readonly m: readonly number[]; readonly outline: readonly (readonly [number, number])[]; readonly sides: number }
  | { readonly kind: 'letters'; readonly m: readonly number[]; readonly text: string; readonly size: number; readonly align: 'left' | 'middle' | 'right'; readonly font: 'plain' | 'mono' }
  /** Flat, facing +z, its middle at zero. A picture fills it, its top at +y. */
  | { readonly kind: 'sheet'; readonly m: readonly number[]; readonly size: readonly [number, number]; readonly round: number };
/** A place on one of a model's nodes, in that node's own space. */
export interface OnNode3d { readonly node: number; readonly at: Vector }
/** A body as read. Its legs have the sole a foot rolls on, from the left foot as it is drawn: how far it goes under the ankle, before it and behind it, in the model's units. */
export interface ReadBody3d { /** `on` is where each arm starts on the part it goes with. */ readonly arms: (Omit<NonNullable<Body3d['arms']>, 'on'> & { readonly on: { readonly left: OnNode3d; readonly right: OnNode3d } | null }) | null; readonly face: { readonly at: number; readonly r: number; readonly on: OnNode3d | null; /** The middle of the head and the point as far before it as it is big, in the own space of the part it goes with, or of the head on the neck; null when it goes with neither. */ readonly ahead: { readonly node: number; readonly at: Vector; readonly to: Vector } | null } | null; readonly legs: (NonNullable<Body3d['legs']> & { readonly sole: { readonly down: number; readonly toe: number; readonly heel: number } }) | null; readonly folds: string | null; readonly neck: Vector | null }
export interface ReadModel3d {
  /** The box it fills, and where that box's middle is from the model's zero, in the scene's units. */
  readonly size: Vector; readonly middle: Vector;
  readonly unit: number; readonly dials: Readonly<Record<string, number>>; readonly paints: Readonly<Record<string, PaintRead>>;
  readonly nodes: readonly { readonly name: string | null; readonly parent: number }[];
  readonly solids: readonly ((Solid3d | { readonly kind: 'skin' | 'cloth' }) & { readonly node: number; readonly paint: string })[];
  readonly body: ReadBody3d | null; readonly pivot: Vector; readonly looks: number;
  readonly moods: { readonly order: readonly { readonly dials: readonly string[]; readonly after: number; readonly seconds: number }[]; readonly of: Readonly<Record<string, Required<Mood3d>>> } | null;
}

/** Every problem in a model; [] when it can be read. Never throws on what it is given. */
export function modelProblems(spec: unknown): readonly ShotProblem[];
/** A model read and built: frozen plain data. Throws, listing every problem at once. */
export function readModel(spec: Model3d): ReadModel3d;

export const MODEL_LIMITS: { readonly parts: number; readonly listed: number; readonly deep: number; readonly paints: number; readonly dials: number; readonly points: number; readonly text: number; readonly copies: number; readonly pictures: number };
/** The most of what is slow to make or to move, every repeat counted: skins, shapes in them all, points in the outlines they turn, points in all cloths, loose parts. */
export const SOFT_LIMITS: { readonly skins: number; readonly melted: number; readonly outlines: number; readonly points: number; readonly loose: number };
export const SHAPES: readonly ShapeKind[];
export const PATTERNS: readonly PatternKind[];
export const FONTS: readonly ('plain' | 'mono')[];
/** The dials every body has, turned by its acting: 'time', 'talk', 'lids', 'smile', 'look x', 'look y', 'hand left', 'hand right', 'shown', 'glow'. */
export const SIGNALS: readonly string[];

/** A dark screen with two eyes that blink, smile and look about, as a part. Paints by name; `by` is a dial that switches it on. */
export function faceScreen(settings: { readonly at?: Vector; readonly size: readonly [number, number]; readonly eye: readonly [number, number]; readonly gap?: number; readonly cut?: 'round' | 'square' | 'shield'; readonly deep?: number; readonly rim?: string; readonly screen?: string; readonly paint?: string; readonly glint?: string | null; readonly by?: string | null }): Part3d;
/** How a body's limbs are drawn, its left side: where they start, how long and how thick their two pieces are, how big a hand and a foot. */
export interface LimbSettings {
  readonly arms?: { readonly at: Vector; readonly long: readonly [number, number]; readonly thick: readonly [number, number]; readonly hand?: number; readonly rest?: Partial<Omit<ArmNumbers, 'open'>>; readonly on?: string } | null;
  readonly legs?: { readonly at: Vector; readonly long: readonly [number, number]; readonly thick: readonly [number, number]; readonly foot: Vector; readonly size: Vector; readonly toes?: number } | null;
}
/** A robot's arms and legs, both sides: `parts` go in the model's list and `body` is its `body`. Paints by name. */
export function robotLimbs(settings: LimbSettings & { readonly paints: { readonly shell: string; readonly trim: string; readonly joint: string; readonly inset: string } }): { readonly parts: readonly Part3d[]; readonly body: Body3d };
/** An animal's or a person's arms and legs, both sides: `parts` go in the list of a `skin` and `body` is the model's `body`. The hand and the foot have the limb's paint when left out. */
export function softLimbs(settings: LimbSettings & { readonly paints: { readonly limb: string; readonly hand?: string; readonly foot?: string } }): { readonly parts: readonly SkinPart3d[]; readonly body: Body3d };
