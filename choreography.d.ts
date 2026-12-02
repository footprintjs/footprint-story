// footprint-story/choreography — the choreography critics over a film's drawn record, as plain data (round 1).

/** A number of the choreography table: its value, its unit, where it comes from ('trial setting' for the trial's), and what it bounds. */
export interface ChoreographyNumber<T = number> { readonly value: T; readonly unit: string; readonly basis: string; readonly about: string }
/** Every number the critics judge by, each with its basis (docs/design/2026-12-choreography.md, "About the numbers"). */
export declare const CHOREOGRAPHY: {
  readonly moving: ChoreographyNumber; readonly settle: ChoreographyNumber; readonly plateMargin: ChoreographyNumber; readonly labelAlpha: ChoreographyNumber;
  readonly leastGap: ChoreographyNumber; readonly restShows: ChoreographyNumber; readonly bends: ChoreographyNumber; readonly detour: ChoreographyNumber;
  readonly stroke: ChoreographyNumber; readonly partAlpha: ChoreographyNumber; readonly heroWidth: ChoreographyNumber; readonly readingPerWord: ChoreographyNumber;
  readonly readingLeast: ChoreographyNumber; readonly opening: ChoreographyNumber; readonly plannedRest: ChoreographyNumber; readonly unplannedRest: ChoreographyNumber;
  readonly frame: ChoreographyNumber<readonly [number, number]>; readonly safe: ChoreographyNumber<DrawnBox>; readonly at1080: ChoreographyNumber;
  readonly seen: ChoreographyNumber; readonly bendTurn: ChoreographyNumber; readonly cornerTurn: ChoreographyNumber; readonly bendGap: ChoreographyNumber; readonly wiggleTurn: ChoreographyNumber; readonly weaveMost: ChoreographyNumber; readonly foldMost: ChoreographyNumber; readonly mostPairs: ChoreographyNumber; readonly plugReach: ChoreographyNumber; readonly mostFindings: ChoreographyNumber; readonly filmRate: ChoreographyNumber;
  readonly mostFrames: ChoreographyNumber; readonly mostMarks: ChoreographyNumber; readonly mostAllMarks: ChoreographyNumber;
};

export type DrawnRole = 'hero' | 'piece' | 'stop' | 'badge' | 'device' | 'route' | 'part' | 'label' | 'keyword' | 'legend' | 'ground';
export type DrawnKind = 'path' | 'text' | 'image' | 'opaque';
/** The roles a mark may have: a closed list. */
export declare const DRAWN_ROLES: readonly DrawnRole[];
/** The kinds of drawing a mark records; `opaque` is a layer whose content the record cannot see. */
export declare const DRAWN_KINDS: readonly DrawnKind[];

/** [x0, y0, x1, y1] in frame px at 1600 × 900 (x0 ≤ x1, y0 ≤ y1). */
export type DrawnBox = readonly [number, number, number, number];
/** The camera a frame was drawn under: frame = world × z + [tx, ty]. */
export interface DrawnView { readonly z: number; readonly tx: number; readonly ty: number }
/** One drawn mark: `id` null for a call drawn outside any mark (unowned; then owner and role are null too). */
export interface DrawnMark {
  readonly id: string | null; readonly owner: string | null; readonly role: DrawnRole | null; readonly box: DrawnBox;
  readonly alpha: number; readonly kind: DrawnKind; readonly sig: string; readonly note?: string;
}
/** One frame of the drawn record: its time, its camera, its marks in the order drawn. */
export interface DrawnFrame { readonly t: number; readonly view: DrawnView; readonly marks: readonly DrawnMark[] }

/** The drawn record, read: the frames checked and frozen — or a refusal naming the frame and the field. */
export function readDrawn(frames: readonly DrawnFrame[]): readonly DrawnFrame[];

/** What the check is told beside the drawing (every key optional). */
export interface ChoreographyPlan {
  /** Marks judged as movers whatever their role (heroes and pieces always are). */
  readonly movers?: readonly { readonly id: string; readonly why?: string }[];
  /** A mark that may change while `of` travels; the record keeps `because`. */
  readonly reactions?: readonly { readonly of: string; readonly mark: string; readonly because: string }[];
  /** Pieces named in one breath, written as an order is: '(a b) (c d)'. */
  readonly groups?: string;
  /** Still stretches the plan means: one holding `at` is planned. */
  readonly plannedRests?: readonly { readonly at: number; readonly why: string }[];
  /** Each route's way in world px, its ports' names and its stroke's world width. */
  readonly routes?: readonly { readonly id: string; readonly from: string; readonly to: string; readonly points: readonly (readonly [number, number])[]; readonly width: number }[];
  /** A key word's words (for the reading law) and the mark it rides with (exempt from that mark in labels-clear). */
  readonly keywords?: readonly { readonly id: string; readonly text?: string; readonly rides?: string }[];
  /** The named moments the camera may leave home in, from `at` to `until`. */
  readonly moments?: readonly { readonly at: number; readonly until: number; readonly why: string }[];
  /** The camera's grammar; left out, an overview. */
  readonly film?: 'overview' | 'drill-down';
  /** The safe area, narrowed inside StoryReel's [40, 40, 1560, 700]. */
  readonly safe?: DrawnBox;
}
export interface ChoreographyInput {
  readonly drawn: readonly DrawnFrame[];
  readonly plan?: ChoreographyPlan | null;
  /** Named camera views; the home-frame critic reads `home`. */
  readonly framings?: { readonly [name: string]: DrawnView } | null;
  /** {thing: [names]}: read and kept; round 2's one-name critic judges it. */
  readonly glossary?: { readonly [thing: string]: readonly string[] } | null;
}

/** One thing a critic judged: who, the number, and what else it read on the way. */
export interface ChoreographyMeasure { readonly who: string | null; readonly value: number; readonly basis: { readonly [key: string]: unknown } }
export interface ChoreographyFinding { readonly critic: ChoreographyCriticName; readonly who: string | null; readonly level: 'warn' | 'note'; readonly message: string; readonly fix: string }
export interface ChoreographyCheck {
  readonly findings: readonly ChoreographyFinding[];
  /** The critics that judged nothing, and why: "not run: the kit marks nothing (owned(…))" for a record with no marks. At
   *  most CHOREOGRAPHY.mostFindings findings a critic are listed, warnings before notes; one closing finding (who null)
   *  says how many more of each level. A critic that reached CHOREOGRAPHY.mostPairs adds a note saying how far it got. */
  readonly notRun: readonly { readonly critic: ChoreographyCriticName; readonly message: string }[];
  readonly measures: { readonly [critic in ChoreographyCriticName]: readonly ChoreographyMeasure[] | null };
}
/** Every critic over the drawn record, in order: their findings in words with the fix, and the critics that did not run. */
export function checkChoreography(input: ChoreographyInput): ChoreographyCheck;

export type ChoreographyCriticName = 'quiet-stage' | 'labels-clear' | 'rest-beside' | 'route-shape' | 'owner-alpha' | 'stray-after-hide' | 'home-frame' | 'hero-size' | 'keyword-hold' | 'rests';
/**
 * A critic: `measure` gives one entry per thing judged (null: nothing to judge, so `not run` with `idleFor(input)`, its
 * `idle` words unless its reasons differ by input); `finding` words one entry — a warning, or a note for something it
 * could not judge — or null within the limit. An entry {who: null, basis: {unlisted: n}} says n more findings were found
 * past CHOREOGRAPHY.mostFindings. `options.count` is a test's counter, called once per box comparison.
 */
export interface ChoreographyCritic<N extends ChoreographyCriticName = ChoreographyCriticName> {
  readonly name: N; readonly limit: number; readonly idle: string;
  idleFor(input: ChoreographyInput): string;
  measure(input: ChoreographyInput, options?: { readonly count?: () => void }): readonly ChoreographyMeasure[] | null;
  finding(value: number, who: string | null, basis: ChoreographyMeasure['basis']): { readonly level: 'warn' | 'note'; readonly message: string; readonly fix: string } | null;
}
/** R1: one mover at a time — nothing else changes (box, alpha or sig) from a mover's first moving frame until it settles. */
export declare const quietStage: ChoreographyCritic<'quiet-stage'>;
/** R2: a label's plate keeps clear of devices, the hero, stops, the legend and other labels' plates, inside the safe area. */
export declare const labelsClear: ChoreographyCritic<'labels-clear'>;
/** R3: a resting piece leaves its stop and badge each at least 90 % visible. */
export declare const restBeside: ChoreographyCritic<'rest-beside'>;
/** R4: a route runs port to port with at most one bend (counted by turning), no weave, no fold, a bounded detour, a wide enough stroke, under no device, crossing no route, plugged at both ends. */
export declare const routeShape: ChoreographyCritic<'route-shape'>;
/** R5: a part's alpha is at most its owner's plus 0.02. */
export declare const ownerAlpha: ChoreographyCritic<'owner-alpha'>;
/** R5: when an owner hides, its marks go with it and nothing else in its box changes as it goes. */
export declare const strayAfterHide: ChoreographyCritic<'stray-after-hide'>;
/** R6: one home framing holds every stop inside the safe area; the camera keeps an overview's or a drill-down's grammar. */
export declare const homeFrame: ChoreographyCritic<'home-frame'>;
/** R7: the hero is drawn at least 170 px wide at 1080p. */
export declare const heroSize: ChoreographyCritic<'hero-size'>;
/** R7: a key word is held by the reading law — 0.3 s a word, at least 1 s. */
export declare const keywordHold: ChoreographyCritic<'keyword-hold'>;
/** R9: a planned rest lasts at most 1.0 s, any other stillness at most 0.5 s, and the opening 6 s hold none. */
export declare const rests: ChoreographyCritic<'rests'>;
