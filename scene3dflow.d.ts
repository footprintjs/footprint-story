import type { CombinedRecorder, FlowChart, RecordSinkOption, RuntimeSnapshot } from 'footprintjs';
import type { Scene3dIntent, Scene3dPlan } from './scene3d.js';

/**
 * The 3D scene planner as a footprintjs chart: read → move → shoot → check → decide, the decider looping back to shoot
 * while it takes a fix, then act → collect. Its input is {intent}; its result is the state's `plan`.
 */
export function scene3dFlow(): FlowChart;
/** The chart run: the plan, equal to planScene3d's, and the run's snapshot. The sink is the caller's to close. */
export function runScene3dFlow(intent: Scene3dIntent, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly plan: Scene3dPlan; readonly snapshot: RuntimeSnapshot }>;
