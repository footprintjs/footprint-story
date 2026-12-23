import type { CombinedRecorder, FlowChart, RecordSinkOption, RuntimeSnapshot } from 'footprintjs';
import type { BuiltScene3d, CheckScene3dAsked, Scene3dIntent, Scene3dPlan, Scene3dReport } from './scene3d.js';

/**
 * The 3D scene planner as a footprintjs chart: read → move → shoot → check → decide, the decider looping back to shoot
 * while it takes a fix, then act → collect. Its input is {intent}; its result is the state's `plan`.
 */
export function scene3dFlow(): FlowChart;
/** The chart run: the plan, equal to planScene3d's, and the run's snapshot. The sink is the caller's to close. */
export function runScene3dFlow(intent: Scene3dIntent, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly plan: Scene3dPlan; readonly snapshot: RuntimeSnapshot }>;

/**
 * The check on where things are as a footprintjs chart: choose → look → again, which loops back to look while there are moments left,
 * then say. `given` is a built scene, or a function that gives it once the run is there. Its input is {asked}; its result the state's `report`.
 */
export function checkScene3dFlow(given: BuiltScene3d | (() => BuiltScene3d)): FlowChart;
/** The check run as a chart: the report, equal to checkScene3d's, and the run's snapshot. The sink is the caller's to close. */
export function runCheckScene3dFlow(built: BuiltScene3d, asked?: CheckScene3dAsked | null, options?: { readonly sink?: RecordSinkOption; readonly recorders?: readonly CombinedRecorder[] } | null): Promise<{ readonly report: Scene3dReport; readonly snapshot: RuntimeSnapshot }>;
