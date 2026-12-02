import type { CombinedRecorder, RecordSinkOption, RuntimeSnapshot } from 'footprintjs';
import type { ChoreographyCheck, ChoreographyInput } from './choreography.js';

/**
 * The choreography check run as a footprintjs chart (read → one stage per critic → collect), with
 * `writeProvenance: 'reads-prefix'`: `sink` a record sink (footprintjs/sinks · fileSink; the caller closes it),
 * `recorders` combined recorders to attach (footprintjs/trace · controlDepRecorder). Gives the result — equal to
 * checkChoreography's — and the run's snapshot, whose `drawn` is the record's summary and digest, never its frames.
 * Rejects with checkChoreography's words for an input it refuses.
 */
export function runChoreographyCheck(input: ChoreographyInput, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly result: ChoreographyCheck; readonly snapshot: RuntimeSnapshot }>;
