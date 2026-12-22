/** A mouth: `open` 0 shut … 1 wide open; `wide` the corners, −1 in … 1 stretched; `round` the lips pushed out, 0 … 1. */
export interface MouthNumbers { readonly open: number; readonly wide: number; readonly round: number }
export type MouthName = 'closed' | 'teeth' | 'mid' | 'open' | 'rounded' | 'pucker' | 'lip' | 'tongue' | 'rest';
/** The nine shapes; `letter` is the same shape in Rhubarb Lip Sync's letters. */
export const MOUTHS: Readonly<Record<MouthName, MouthNumbers & { readonly letter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X' }>>;
/** A word's shapes from its letters, [shape, weight]; null for a word in letters it does not read. */
export function shapesOf(word: string): [MouthName, number][] | null;

export interface SaidWord { readonly word: string; readonly start: number; readonly end: number }
export interface MouthKey { readonly at: number; readonly mouth: MouthName }
/** Seconds. */
export const MOUTH_TIMING: { readonly lead: number; readonly least: number; readonly closed: number; readonly settle: number; readonly syllable: number };
/** The mouth's keys for what was said, from a voice's word timings. */
export function planMouth(words: readonly SaidWord[]): readonly MouthKey[];
/** The same keys from a lip-sync tool's cues, [{value: 'A'…'H' | 'X', start, end}]. */
export function mouthFromCues(cues: readonly { readonly value: string; readonly start: number; readonly end: number }[]): readonly MouthKey[];
/** The mouth at t seconds. */
export function mouthShapeAt(keys: readonly MouthKey[], t: number): MouthNumbers;

/** Seconds, but `uneven`, a share. */
export const BLINKS: { readonly every: number; readonly uneven: number; readonly apart: number; readonly reach: number; readonly close: number; readonly shut: number; readonly open: number };
/** When the eyes blink: in the gaps between words where one is near, and on each big look. `every: Infinity` never blinks. */
export function planBlinks(settings: { readonly seconds: number; readonly words?: readonly { readonly start: number; readonly end: number }[]; readonly looks?: readonly number[]; readonly seed?: string; readonly every?: number }): readonly number[];
/** How shut the eyes are at t: 0 open … 1 shut. */
export function lidsAt(blinks: readonly number[], t: number): number;

export interface MoodNumbers { readonly smile: number; readonly brow: number; readonly frown: number; readonly lids: number }
export type MoodName = 'calm' | 'happy' | 'proud' | 'curious' | 'surprised' | 'thinking' | 'worried' | 'sad' | 'determined';
export const MOODS: Readonly<Record<MoodName, MoodNumbers>>;
export const MOOD_SECONDS: number;
/** The mood at t from keys in time order; calm before the first. */
export function moodNumbersAt(keys: readonly { readonly at: number; readonly mood: MoodName }[], t: number): MoodNumbers;

/** Degrees from straight ahead: yaw to the face's own left is positive, and pitch up. */
export interface Gaze { readonly yaw: number; readonly pitch: number }
export const GAZE: { readonly eyes: number; readonly headAfter: number; readonly head: number; readonly headPerDegree: number; readonly alone: number; readonly share: number; readonly headYaw: number; readonly headPitch: number; readonly eyeYaw: number; readonly eyePitch: number; readonly big: number };
/** The head and the eyes in it at t; `to` may be a function of time, for a thing that moves. */
export function gazeAt(looks: readonly { readonly at: number; readonly to: Gaze | ((t: number) => Gaze) }[], t: number): { head: Gaze; eyes: Gaze };
export const DARTS: { readonly seconds: number; readonly yaw: number; readonly pitch: number };
/** The eyes' own small jump at t, the same for the same seed. */
export function dartAt(seed: string, t: number): Gaze;

/** An arm in degrees: `raise` 0 hangs, 90 ahead, 180 up; `out` away from the body; `bend` the elbow; `twist` what it bends towards, 0 forward and 90 out and up. `open` is the hand, 0 … 1. */
export interface ArmNumbers { readonly raise: number; readonly out: number; readonly bend: number; readonly twist: number; readonly open: number }
export interface HeadNumbers { readonly pitch: number; readonly yaw: number; readonly roll: number }
export type GestureName = 'wave' | 'offer' | 'point' | 'cheer' | 'shrug' | 'think' | 'nod' | 'shake';
export interface GestureGiven { readonly whole: number; readonly aim?: number }
export const GESTURES: Readonly<Record<GestureName, { readonly seconds: number; left?(s: number, given: GestureGiven): Partial<ArmNumbers>; right?(s: number, given: GestureGiven): Partial<ArmNumbers>; head?(s: number, given: GestureGiven): HeadNumbers }>>;
/** The arms, and what the head adds to where it looks, at t. `rest` is how the arms hang when nothing asks more of them, `swing`
 *  what a walk adds to that, arm by arm, in degrees: a gesture takes its arm from the swing for as long as it lasts. */
export function gestureAt(gestures: readonly { readonly at: number; readonly name: GestureName; readonly seconds: number; readonly hand?: 'left' | 'right'; readonly aim?: number }[], t: number, rest?: Partial<ArmNumbers> | null, swing?: { readonly left?: Partial<ArmNumbers>; readonly right?: Partial<ArmNumbers> } | null): { left: ArmNumbers; right: ArmNumbers; head: HeadNumbers };

export const NODS: { readonly least: number; readonly most: number; readonly apart: number; readonly long: number; readonly letters: number; readonly pause: number; readonly down: number; readonly up: number };
/** The nods of what is said: on the first word after a pause, and on long ones. */
export function planNods(words: readonly SaidWord[], seed?: string): readonly { readonly at: number; readonly deg: number }[];
/** How far down the head is at t, in degrees. */
export function nodAt(nods: readonly { readonly at: number; readonly deg: number }[], t: number): number;
