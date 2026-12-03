import type { CombinedRecorder, RecordSinkOption, RuntimeSnapshot } from 'footprintjs';
import type { ChoreographyCheck, ChoreographyInput, ChoreographyIntent, ChoreographyKit, ChoreographyPlanned } from './choreography.js';
import type { FlowChart } from 'footprintjs';

/**
 * The choreography check run as a footprintjs chart (read → one stage per critic → collect), with
 * `writeProvenance: 'reads-prefix'`: `sink` a record sink (footprintjs/sinks · fileSink; the caller closes it),
 * `recorders` combined recorders to attach (footprintjs/trace · controlDepRecorder). Gives the result — equal to
 * checkChoreography's — and the run's snapshot, whose `drawn` is the record's summary and digest, never its frames.
 * Rejects with checkChoreography's words for an input it refuses.
 */
export function runChoreographyCheck(input: ChoreographyInput, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly result: ChoreographyCheck; readonly snapshot: RuntimeSnapshot }>;

/**
 * The planners as a footprintjs chart (0.44.0): read → schedule → place → route → frame → emphasise → check → decide, the
 * decider looping back to place once when it takes a fix, then collect. Its input is {planIntent, planKit}.
 */
export function choreographyFlow(): FlowChart;
/** The chart run: the plan, equal to planChoreography's, and the run's snapshot. Rejects with planChoreography's words. */
export function runChoreographyFlow(intent: ChoreographyIntent, kit: ChoreographyKit, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly plan: ChoreographyPlanned; readonly snapshot: RuntimeSnapshot }>;
