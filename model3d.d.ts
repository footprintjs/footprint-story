import type { ArmNumbers } from './face.js';
import type { ShotProblem, Vector } from './shot.js';

/** What a surface is patterned with. The renderer draws it; `size` is in the model's own units. */
export type PatternKind = 'wood' | 'brushed' | 'speckle';
/** A paint: a colour ('#fbb655') and how light takes to it. `metal`, `rough` and `show` are 0 … 1; `glow` is light of its own,
 *  and `lit` how much each dial adds to it; `glass` bends what is behind it. */
export type Paint3d = PaintLook & ({ readonly colour: string; readonly pattern?: { readonly kind: PatternKind; readonly colour?: string; readonly size?: number; readonly turn?: number }; readonly picture?: undefined }
  /** A picture in the colour's place, for a sheet: its name, or several and the dial that turns them (`by`, 'time' unless given) at `rate` a unit (1). Time goes round them; any other dial stops at the last. Where a picture is clear the colour shows, white unless given. */
  | { readonly colour?: string; readonly picture: string | { readonly of: readonly string[]; readonly by?: string; readonly rate?: number }; readonly pattern?: undefined });
interface PaintLook { readonly metal?: number; readonly rough?: number; readonly glow?: number; readonly show?: number; readonly glass?: boolean; readonly lit?: Readonly<Record<string, number>> }
export interface PaintRead { readonly colour: string; readonly metal: number; readonly rough: number; readonly glow: number; readonly show: number; readonly glass: boolean; readonly pattern: { readonly kind: PatternKind; readonly colour: string | null; readonly size: number; readonly turn: number } | null; readonly lit: Readonly<Record<string, number>> | null; readonly picture: { readonly of: readonly string[]; readonly by: string; readonly rate: number } | null }

/** As the dial `by` goes `from` (0) … `to` (1), the part goes from how it is written to this. Several add up. `show` is added. `hole` is how big the part's hole gets. */
export interface PartMove { readonly by: string; readonly from?: number; readonly to?: number; readonly at?: Vector; readonly turn?: Vector; readonly grow?: number | Vector; readonly show?: number; readonly hole?: number }
/** A ball of nothing in a part and all it holds, so what lies behind is seen through it: its middle in the part's own space, how far it goes (`r`, 0 for none yet), and its rim, a paint that is a colour and how wide, though never wider than `r`. */
export type Hole3d = { readonly at?: Vector; readonly r: number } & ({ readonly edge: string; readonly wide: number } | { readonly edge?: undefined; readonly wide?: undefined });
/** Where a part stands, how it is turned (degrees, about x, y and z), how big, how much of it shows; copies of it; how dials move it. */
interface PartCommon { readonly at?: Vector; readonly turn?: Vector; readonly grow?: number | Vector; readonly show?: number; readonly name?: string; readonly repeat?: { readonly count: number; readonly step?: Vector; readonly turn?: Vector }; readonly moves?: readonly PartMove[]; readonly hole?: Hole3d }
export type ShapeKind = 'box' | 'ball' | 'bar' | 'pipe' | 'ring' | 'turned' | 'text' | 'sheet' | 'parts';
type OnlyShape<K extends ShapeKind, T> = PartCommon & { readonly [P in K]: T } & { readonly [P in Exclude<ShapeKind, K>]?: undefined };
type Painted<K extends ShapeKind, T> = OnlyShape<K, T> & { readonly paint: string };
/** One shape, or a group of them. */
export type Part3d =
  | (Painted<'box', Vector> & { readonly round?: number })
  | Painted<'ball', number | Vector>
  | (Painted<'bar', readonly [Vector, Vector]> & { readonly thick: number })
  | (Painted<'pipe', readonly Vector[]> & { readonly thick: number | readonly [number, number] })
  | (Painted<'ring', number> & { readonly thick: number })
  | (Painted<'turned', readonly (readonly [number, number])[]> & { readonly sides?: number })
  | (Painted<'text', string> & { readonly size: number; readonly align?: 'left' | 'middle' | 'right'; readonly font?: 'plain' | 'mono' })
  | (Painted<'sheet', readonly [number, number]> & { readonly round?: number })
  | OnlyShape<'parts', readonly Part3d[]>;

/** Where a body's limbs start (its left side; the right is the same the other way) and how long their pieces are. */
export interface Body3d {
  readonly arms?: { readonly at: Vector; readonly long: readonly [number, number]; readonly rest?: Partial<Omit<ArmNumbers, 'open'>> };
  readonly legs?: { readonly at: Vector; readonly long: readonly [number, number]; /** Where the left ankle stands. */ readonly foot: Vector; readonly toes?: number };
  /** The dial that folds the limbs away at 0 and has them out at 1. */
  readonly folds?: string;
}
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
}

/** A shape as a renderer meets it. `m` places it on its node: where x, y and z go, three numbers each, then where its zero is. */
export type Solid3d =
  | { readonly kind: 'block'; readonly m: readonly number[]; readonly size: Vector; readonly round: number }
  | { readonly kind: 'turned'; readonly m: readonly number[]; readonly outline: readonly (readonly [number, number])[]; readonly sides: number }
  | { readonly kind: 'letters'; readonly m: readonly number[]; readonly text: string; readonly size: number; readonly align: 'left' | 'middle' | 'right'; readonly font: 'plain' | 'mono' }
  /** Flat, facing +z, its middle at zero. A picture fills it, its top at +y. */
  | { readonly kind: 'sheet'; readonly m: readonly number[]; readonly size: readonly [number, number]; readonly round: number };
/** A body as read. Its legs have the sole a foot rolls on, from the left foot as it is drawn: how far it goes under the ankle, before it and behind it, in the model's units. */
export interface ReadBody3d { readonly arms: NonNullable<Body3d['arms']> | null; readonly legs: (NonNullable<Body3d['legs']> & { readonly sole: { readonly down: number; readonly toe: number; readonly heel: number } }) | null; readonly folds: string | null }
export interface ReadModel3d {
  /** The box it fills, and where that box's middle is from the model's zero, in the scene's units. */
  readonly size: Vector; readonly middle: Vector;
  readonly unit: number; readonly dials: Readonly<Record<string, number>>; readonly paints: Readonly<Record<string, PaintRead>>;
  readonly nodes: readonly { readonly name: string | null; readonly parent: number }[];
  readonly solids: readonly (Solid3d & { readonly node: number; readonly paint: string })[];
  readonly body: ReadBody3d | null; readonly pivot: Vector; readonly looks: number;
}

/** Every problem in a model; [] when it can be read. Never throws on what it is given. */
export function modelProblems(spec: unknown): readonly ShotProblem[];
/** A model read and built: frozen plain data. Throws, listing every problem at once. */
export function readModel(spec: Model3d): ReadModel3d;

export const MODEL_LIMITS: { readonly parts: number; readonly listed: number; readonly deep: number; readonly paints: number; readonly dials: number; readonly points: number; readonly text: number; readonly copies: number; readonly pictures: number };
export const SHAPES: readonly ShapeKind[];
export const PATTERNS: readonly PatternKind[];
export const FONTS: readonly ('plain' | 'mono')[];
/** The dials every body has, turned by its acting: 'time', 'talk', 'lids', 'smile', 'look x', 'look y', 'hand left', 'hand right', 'shown', 'glow'. */
export const SIGNALS: readonly string[];

/** A dark screen with two eyes that blink, smile and look about, as a part. Paints by name; `by` is a dial that switches it on. */
export function faceScreen(settings: { readonly at?: Vector; readonly size: readonly [number, number]; readonly eye: readonly [number, number]; readonly gap?: number; readonly cut?: 'round' | 'square' | 'shield'; readonly deep?: number; readonly rim?: string; readonly screen?: string; readonly paint?: string; readonly glint?: string | null; readonly by?: string | null }): Part3d;
/** A robot's arms and legs, both sides: `parts` go in the model's list and `body` is its `body`. Paints by name. */
export function robotLimbs(settings: {
  readonly arms?: { readonly at: Vector; readonly long: readonly [number, number]; readonly thick: readonly [number, number]; readonly hand?: number; readonly rest?: Partial<Omit<ArmNumbers, 'open'>> } | null;
  readonly legs?: { readonly at: Vector; readonly long: readonly [number, number]; readonly thick: readonly [number, number]; readonly foot: Vector; readonly size: Vector; readonly toes?: number } | null;
  readonly paints: { readonly shell: string; readonly trim: string; readonly joint: string; readonly inset: string };
}): { readonly parts: readonly Part3d[]; readonly body: Body3d };
