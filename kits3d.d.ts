import type { Body3d, Mood3d, Model3d, Moods3d, Paint3d, Part3d } from './model3d.js';

/** A person's hair: `none` leaves the head as it is, for a hat or hair of your own. */
export type PersonHair = 'short' | 'bob' | 'bun' | 'curls' | 'none';
/** What a person can feel: names for a scene's `mood` acts. */
export type PersonMood = 'calm' | 'happy' | 'hopeful' | 'proud' | 'curious' | 'surprised' | 'thinking' | 'worried' | 'afraid' | 'sad' | 'hurt' | 'crying' | 'relieved' | 'laughing' | 'angry' | 'determined' | 'tired' | 'bored';
/** Each six hex digits, such as '#5f86a6'. The lips' colour is worked out from the skin when nobody says. */
export interface PersonColours { readonly skin?: string; readonly hair?: string; readonly eyes?: string; readonly lips?: string; readonly top?: string; readonly bottom?: string; readonly shoes?: string }
/** A person as a model: plain data of its own, to use as it is or to change. */
export interface PersonModel extends Model3d {
  unit: number; paints: Record<string, Paint3d>; dials: Record<string, number>; body: Body3d; parts: Part3d[];
  moods: Moods3d & { of: Record<PersonMood, Mood3d> & Record<string, Mood3d> };
}

/** A person who can act, about 1.6 m tall: a face, hands, clothes, and moods that go through the whole body. Throws a TypeError on hair or a colour there is not. */
export function person(options?: { readonly hair?: PersonHair; readonly colours?: PersonColours }): PersonModel;
/** The hair a person can have. */
export const PERSON_HAIR: readonly PersonHair[];
/** The names of what a person can feel. */
export const PERSON_MOODS: readonly PersonMood[];
