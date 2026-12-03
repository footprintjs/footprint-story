// footprint-story/choreography — the choreography critics over a film's drawn record, as plain data (round 1), the
// script checks over its lines, before any voice is recorded (round 2), and the planners that decide it (round 4, 0.44.0).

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
  /** R10 (round 2): 8 s and 3 words, decision 6's settings; the estimate's 3 words a second; the script's bounds. */
  readonly saidAgainWindow: ChoreographyNumber; readonly saidAgainLeast: ChoreographyNumber; readonly speakingRate: ChoreographyNumber;
  readonly mostLines: ChoreographyNumber; readonly mostLetters: ChoreographyNumber; readonly mostWords: ChoreographyNumber;
  /** Round 4 (0.44.0): a planned rest's ceiling, and every planner number (design §9). */
  readonly openingStill: ChoreographyNumber; readonly sampleMargin: ChoreographyNumber; readonly homeInset: ChoreographyNumber; readonly springSettleMost: ChoreographyNumber; readonly standGap: ChoreographyNumber; readonly travelLeast: ChoreographyNumber; readonly travelSpeed: ChoreographyNumber;
  readonly travelMost: ChoreographyNumber; readonly travelTop: ChoreographyNumber; readonly runPast: ChoreographyNumber; readonly calloutGap: ChoreographyNumber;
  readonly calloutStep: ChoreographyNumber; readonly calloutSteps: ChoreographyNumber; readonly portStub: ChoreographyNumber; readonly bendStep: ChoreographyNumber;
  readonly bendSteps: ChoreographyNumber; readonly bendRadius: ChoreographyNumber; readonly bendArc: ChoreographyNumber; readonly routeClear: ChoreographyNumber;
  readonly portAngle: ChoreographyNumber; readonly homeMost: ChoreographyNumber; readonly closeShare: ChoreographyNumber; readonly closeMost: ChoreographyNumber;
  readonly textLeast: ChoreographyNumber; readonly worldMost: ChoreographyNumber; readonly portReach: ChoreographyNumber; readonly mostStates: ChoreographyNumber;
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
  readonly plannedRests?: readonly { readonly at: number; readonly why: string; /** 0.44.0: the text read meanwhile — its limit is what the reading law gives it (never a number handed in); else 1.0 s. */ readonly reads?: string }[];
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
/** A voice's timed word: as it said it, in seconds from the line's start (a clip's `words`, as footprint-story/voice · clipFor gives them). */
export interface ScriptWord { readonly text: string; readonly start: number; readonly end: number }
/**
 * One line of a film's script, in the order said: the narration step's `{id, text}` ('' says nothing) with what a script
 * check needs to time it. Its words are compared as the voice says them (numbers in words, case and punctuation aside).
 */
export interface ScriptLine {
  /** Its name, once in a script; findings name the line by it, else as `lines[i]`. */
  readonly id?: string;
  /** The line as written, at most 10,000 letters. */
  readonly text: string;
  /** Its start on the film, seconds; left out, it starts where the line before it ends (0 for the first). */
  readonly at?: number;
  /** The voice's timed words; left out, each word as spoken is given 1/3 s (CHOREOGRAPHY.speakingRate) and messages say "about". */
  readonly words?: readonly ScriptWord[];
  /** The line's slots, [[shown, spoken], …], as footprint-story · spokenMap takes them. */
  readonly slots?: readonly (readonly [string, string])[];
}
/** A thing's names: `[name, …]`, or `{names, not}` — `not` the words it must not be called (one-name reports them said). */
export type GlossaryEntry = readonly string[] | { readonly names: readonly string[]; readonly not?: readonly string[] };
/** Each thing the film talks about and its names: the only knowledge the one-name check has (it guesses no synonym). */
export interface Glossary { readonly [thing: string]: GlossaryEntry }
/** The rules a voice says lines by: footprint-story · autoRules(…). */
export interface ScriptRules { readonly name: string; apply(pieces: readonly object[]): readonly object[] }

export interface ChoreographyInput {
  readonly drawn: readonly DrawnFrame[];
  readonly plan?: ChoreographyPlan | null;
  /** Named camera views; the home-frame critic reads `home`. */
  readonly framings?: { readonly [name: string]: DrawnView } | null;
  /** Each thing's names: judged by the one-name critic over `lines` (names on screen wait for a drawn record with words: a note says so). */
  readonly glossary?: Glossary | null;
  /** The script's lines, judged by said-again (8 s, 3 words) and one-name, by the library's default rules. */
  readonly lines?: readonly ScriptLine[] | null;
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

export type ChoreographyCriticName = 'quiet-stage' | 'labels-clear' | 'rest-beside' | 'route-shape' | 'owner-alpha' | 'stray-after-hide' | 'home-frame' | 'hero-size' | 'keyword-hold' | 'rests' | 'said-again' | 'one-name';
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
/** R9: a planned rest lasts at most its own `most` (else 1.0 s), any other stillness at most 0.5 s, and the opening 6 s hold none; read from samples, only an excess past one sample interval is a finding. */
export declare const rests: ChoreographyCritic<'rests'>;

/** One script check's result, in checkChoreography's shape for its one critic. */
export interface ScriptCheck<N extends 'said-again' | 'one-name'> {
  readonly findings: readonly ChoreographyFinding[];
  /** Empty, or the critic and the true reason it judged nothing ("not run: no line says anything: every line is silent"). */
  readonly notRun: readonly { readonly critic: N; readonly message: string }[];
  readonly measures: { readonly [critic in N]: readonly ChoreographyMeasure[] | null };
}
/**
 * R10 · said-again: the same run of `least` or more words (3 unless given, 2 to 32) spoken again within `window` seconds
 * (8 unless given, at most 600) of its last saying's end — compared as the voice says them, across sentence and line
 * ends, a longer repeat reported once: `"in the same place" again at 34.0 s (said at 31.2 s)` · fix `reword one`.
 * Times are the voice's (`words`), else estimated at 3 words a second and said "about". Refuses bad input naming the line and the field.
 */
export function saidAgain(lines: readonly ScriptLine[], options?: { readonly window?: number; readonly least?: number; readonly rules?: ScriptRules } | null): ScriptCheck<'said-again'>;
/**
 * R10 · one-name: from the glossary alone — a thing called by a name on its not-list (`"counter" is called "till" at
 * 12.0 s; its names are "counter"`), a name two things share, a not-name that is another thing's name (a note), a thing
 * never named (a note). `lines` null: the glossary alone is judged and a note says the narration was not.
 */
export function oneName(lines: readonly ScriptLine[] | null, glossary: Glossary, options?: { readonly rules?: ScriptRules } | null): ScriptCheck<'one-name'>;

// ——— round 4 (0.44.0): the planners (docs/design/2026-12-choreography.md §9) ———

/** A world point [x, y] and a world box [x0, y0, x1, y1], in the kit's own units (frame = world × z + [tx, ty]). */
export type WorldPoint = readonly [number, number];
export type WorldBox = readonly [number, number, number, number];
/** A time on the film clock: a moment (seconds) or a phrase [start, end] (what StoryReel's clock.places gives). */
export type PlanTime = number | readonly [number, number];
export type SpringRole = 'hero' | 'piece' | 'device' | 'text';
/** The springs a planner gives each role: a damping ratio and a frequency, read by footprint-story/motion's readFeel. */
export declare const SPRING_ROLES: { readonly [role in SpringRole]: { readonly zeta: number; readonly hz: number } };

/** The kit's side: what it draws still, its pieces and its measured texts, in world px — the planner never touches a canvas. */
export interface ChoreographyKit {
  readonly frame?: readonly [1600, 900];
  /** Narrowed inside StoryReel's safe area [40, 40, 1560, 700] (frame px). */
  readonly safe?: DrawnBox;
  readonly things: { readonly [id: string]: { readonly role: 'stop' | 'device' | 'badge' | 'legend'; readonly box: WorldBox; readonly owner?: string; readonly ports?: { readonly [name: string]: WorldPoint } } };
  readonly pieces: { readonly [id: string]: { readonly role: 'hero' | 'piece'; readonly size: readonly [number, number] } };
  /** Each label's and key word's text box, measured by the tool that draws it, in world px. */
  readonly measured?: { readonly [id: string]: readonly [number, number] };
  /** The routes' stroke, world px (6 when left out). */
  readonly routeWidth?: number;
}
export type ChoreographyBeat =
  | { readonly go: string | readonly string[]; readonly to: string; readonly at: PlanTime; readonly seconds?: number }
  | { readonly show: string | readonly string[]; readonly at: PlanTime; readonly until?: PlanTime; readonly stop?: string }
  | { readonly hide: string | readonly string[]; readonly at: PlanTime }
  | { readonly keyword: string; readonly text: string; readonly on: string; readonly at: PlanTime; readonly until?: PlanTime }
  | { readonly change: string; readonly stop: string; readonly from: string; readonly to: string; readonly beats: readonly [PlanTime, PlanTime, PlanTime] }
  | { readonly spot: string; readonly at: PlanTime; readonly until: PlanTime }
  | { readonly close: string; readonly at: PlanTime; readonly until: PlanTime; readonly why?: string };
/** What an author writes: a verb, a thing, a phrase — no coordinate and no start time. */
export interface ChoreographyIntent {
  readonly pieces: readonly { readonly id: string; readonly starts: string; readonly hidden?: boolean }[];
  readonly beats: readonly ChoreographyBeat[];
  readonly routes?: readonly { readonly id?: string; readonly from: string; readonly to: string; readonly oneWay?: boolean }[];
  readonly labels?: readonly { readonly id: string; readonly of: string; readonly text: string }[];
  readonly reactions?: readonly { readonly of: string; readonly mark: string; readonly because: string }[];
  readonly groups?: string;
  readonly accept?: readonly { readonly critic: string; readonly who?: string; readonly because: string }[];
  readonly film?: 'overview' | 'drill-down';
  readonly ends?: number;
  readonly strategies?: { readonly route?: 'one-bend'; readonly frame?: 'home' };
}
export interface PlanFinding { readonly planner: string; readonly critic: string | null; readonly who: string | null; readonly level: 'warn' | 'note'; readonly message: string; readonly fix: string }
export interface PlanShowing { readonly enters: number | null; readonly whole: number; readonly leaves: number | null; readonly gone: number | null }
export interface PlanMover {
  readonly id: string; readonly pieces: readonly string[]; readonly beat: number; readonly from: string; readonly to: string; readonly routes: readonly string[]; readonly reverse: readonly boolean[];
  readonly leaves: number; readonly arrives: number; readonly still: number; readonly settles: number; readonly travel: number; readonly need: number; readonly spring: SpringRole;
  readonly ways: readonly { readonly piece: string; readonly points: readonly WorldPoint[]; readonly length: number; readonly runPast: WorldPoint }[]; readonly length: number; readonly speed: number; readonly why: string;
}
export interface PlanStand { readonly piece: string; readonly stop: string; readonly box: WorldBox; readonly side: 'up' | 'right' | 'down' | 'left'; readonly moved: { readonly side: 'up' | 'right' | 'down' | 'left'; readonly by: number } | null; readonly from: number; readonly until: number | null; readonly port: string | null; readonly arrivedBy: string | null; readonly leavesBy: string | null; readonly clear: boolean; readonly why: string }
export interface PlanCallout {
  readonly id: string; readonly of: string; readonly role: 'label' | 'keyword'; readonly text: string; readonly box: WorldBox | null; readonly plate: WorldBox | null; readonly pointer: readonly [WorldPoint, WorldPoint] | null;
  readonly side: 'below' | 'above' | 'right' | 'left' | null; readonly step: number | null; readonly place: number | null; readonly enters: number; readonly whole: number; readonly leaves: number | null; readonly gone: number | null;
  readonly struck: number | null; readonly owner: string | null; readonly anchor: WorldBox | null;
  /** false: asked for and not placed (the planner stopped at its work bound; a warning says so): box, plate and side are null. */
  readonly placed: boolean; readonly clear: boolean; readonly why: string;
}
export interface PlanRoute { readonly id: string; readonly from: string; readonly to: string; readonly points: readonly WorldPoint[]; readonly width: number; readonly bends: 0 | 1; readonly detour: number; readonly clear: boolean; readonly family: string; readonly why: string }
export interface PlanPush { readonly framing: string; readonly at: number; readonly inSeconds: number; readonly until: number; readonly backSeconds: number; readonly backEnd: number; readonly back: 'home'; readonly beat: number; readonly why: string }
export interface ChoreographyPlanned {
  readonly pieces: readonly { readonly id: string; readonly role: 'hero' | 'piece'; readonly size: readonly [number, number]; readonly spring: { readonly zeta: number; readonly hz: number }; readonly shown: readonly PlanShowing[] }[];
  readonly movers: readonly PlanMover[];
  readonly stands: readonly PlanStand[];
  readonly callouts: readonly PlanCallout[];
  readonly routes: readonly PlanRoute[];
  readonly framings: { readonly home: DrawnView; readonly [name: string]: DrawnView };
  readonly pushes: readonly PlanPush[];
  readonly emphasis: readonly { readonly kind: 'spring' | 'hero-size' | 'keyword' | 'change' | 'spot'; readonly why: string; readonly [key: string]: unknown }[];
  readonly plannedRests: readonly { readonly at: number; readonly why: string; readonly reads?: string }[];
  readonly findings: readonly PlanFinding[];
  readonly decisions: { readonly passes: 1 | 2; readonly taken: readonly { readonly who: string; readonly finding: string; readonly fix: string; readonly pass: 1; readonly cleared: boolean | null; readonly tried: { readonly side?: string; readonly step?: number; readonly plate?: WorldBox; readonly box?: WorldBox } | null }[]; readonly reported: readonly { readonly planner: string; readonly critic: string | null; readonly who: string | null; readonly message: string; readonly tries?: readonly unknown[] }[]; readonly label: string };
  /** Exactly what checkChoreography reads beside a drawn record: checkChoreography({drawn, ...plan.checkInput}). */
  readonly checkInput: { readonly plan: ChoreographyPlan; readonly framings: { readonly [name: string]: DrawnView } };
  /** The safe area the plan framed in (frame px). */
  readonly safe: DrawnBox;
}
/** The planners: the intent in, the plan out — passing round 1's critics by construction, or saying why not. Refuses an unreadable intent or kit naming the entry and the field. */
export function planChoreography(intent: ChoreographyIntent, kit: ChoreographyKit): ChoreographyPlanned;
/** One showing the schedule planned: a label, a key word, a piece or a spot, entering, whole, leaving and gone. */
export interface PlanShowingEntry { readonly kind: 'label' | 'keyword' | 'piece' | 'spot'; readonly id: string; readonly beat: number | null; readonly enters: number | null; readonly whole: number; readonly leaves: number | null; readonly gone: number | null; readonly stop?: string | null; readonly text?: string | null; readonly on?: string; readonly struck?: number; readonly change?: boolean; readonly why: string }
export interface PlanChange { readonly piece: string; readonly stop: string; readonly beat: number; readonly out: number; readonly struck: number; readonly in: number; readonly done: number; readonly from: string; readonly to: string }
export interface PlanScheduled {
  readonly movers: readonly Omit<PlanMover, 'ways' | 'length' | 'speed'>[];
  readonly showings: readonly PlanShowingEntry[];
  readonly changes: readonly PlanChange[];
  readonly closes: readonly { readonly thing: string; readonly at: number; readonly until: number; readonly why: string | null; readonly beat: number }[];
  /** What a record sees change, [from, to] with what changed: the still stretches are read from it with the camera's moves (planFrame). */
  readonly activity: readonly { readonly from: number; readonly to: number; readonly what: string }[];
  readonly findings: readonly PlanFinding[];
}
export function planSchedule(intent: ChoreographyIntent, kit: ChoreographyKit): PlanScheduled;
export function planRests(intent: ChoreographyIntent, kit: ChoreographyKit): { readonly stands: readonly PlanStand[]; readonly findings: readonly PlanFinding[] };
export function planCallouts(intent: ChoreographyIntent, kit: ChoreographyKit): { readonly callouts: readonly PlanCallout[]; readonly findings: readonly PlanFinding[] };
export function planRoutes(intent: ChoreographyIntent, kit: ChoreographyKit): { readonly routes: readonly PlanRoute[]; readonly findings: readonly PlanFinding[] };
export function planFrame(intent: ChoreographyIntent, kit: ChoreographyKit): { readonly framings: ChoreographyPlanned['framings']; readonly pushes: readonly PlanPush[]; readonly moments: readonly { readonly at: number; readonly until: number; readonly why: string }[]; readonly plannedRests: ChoreographyPlanned['plannedRests']; readonly findings: readonly PlanFinding[] };
/** Each planner by name: the names an intent's `strategies` chooses among. */
export declare const PLANNERS: { readonly schedule: typeof planSchedule; readonly rest: typeof planRests; readonly callout: typeof planCallouts; readonly route: { readonly 'one-bend': typeof planRoutes }; readonly frame: { readonly home: typeof planFrame } };
/** The plan at a moment: everything a kit draws at t (world px), and nothing it must work out itself. */
export interface ChoreographyMoment {
  readonly t: number; readonly camera: string; readonly view: DrawnView;
  readonly pieces: readonly { readonly id: string; readonly role: 'hero' | 'piece'; readonly box: WorldBox; readonly alpha: number; readonly travelling: boolean }[];
  readonly labels: readonly { readonly id: string; readonly of: string; readonly role: 'label' | 'keyword'; readonly owner: string | null; readonly text: string; readonly box: WorldBox; readonly plate: WorldBox; readonly pointer: readonly [WorldPoint, WorldPoint] | null; readonly alpha: number; readonly struck: number }[];
  readonly spots: readonly { readonly on: string; readonly share: number; readonly w: number; /** the veil as drawn: w × (1 − share) */ readonly alpha: number }[];
  readonly change: readonly { readonly piece: string; readonly stop: string; readonly phase: 'before' | 'out' | 'struck' | 'in' | 'done'; readonly strike: number }[];
}
export function choreographyAt(plan: ChoreographyPlanned, t: number): ChoreographyMoment;
