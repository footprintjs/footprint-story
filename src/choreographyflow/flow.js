// flow — the choreography check as a footprintjs chart, and a run of it.
//
//   const { result, snapshot } = await runChoreographyCheck({ drawn, plan, framings }, { sink, recorders: [controlDepRecorder()] })
//                                → read → quiet-stage → labels-clear → rest-beside → route-shape → owner-alpha
//                                  → stray-after-hide → home-frame → hero-size → keyword-hold → rests
//                                  → said-again → one-name → collect
//
// WHY a chart of the same functions: a run's record is its debug log, and the design asks that it replace a film's
// hand-written director's notes (docs/design/2026-12-choreography.md §2). Each stage runs one step of
// footprint-story/choreography's CHECK_STEPS — the very function checkChoreography runs — handed the keys it names (each
// read through the scope, so the record keeps what the stage read when it wrote) and writing back the keys it names. The
// result a run gives equals checkChoreography's for the same input (a property test).
//
// The drawn record is read before the run (a refusal rejects in checkChoreography's words) and handed to the stages
// beside the state, bound into the chart as humanflow binds a tool's models: a film's frames are megabytes, and the
// record keeps what must be explained. The `read` stage writes the record's summary and digest (`drawn`), and the plan,
// the framings, the glossary and the script's lines whole; each critic's stage writes its measures, findings and the reason it did not run.
import { flowChart, FlowChartExecutor } from 'footprintjs';
import { CHECK_STEPS } from '../choreography/steps.js';
import { readCheck } from '../choreography/input.js';
import { deepFreeze } from '../choreography/read.js';

/** The chart's logger: a refusal is rethrown to the caller, so footprintjs does not print it a second time. */
const QUIET = Object.freeze({ info() {}, log() {}, debug() {}, error() {}, warn: (...args) => console.warn(...args) });
const RUN_KEYS = Object.freeze(['sink', 'recorders']);
const RESULT_KEYS = Object.freeze(['findings', 'notRun', 'measures']);

/** The keys a step reads, each through the scope (`$getValue`: a tracked read, so the record keeps it). */
const take = (s, keys) => Object.fromEntries(keys.map((k) => [k, s.$getValue(k)]));
const put = (s, state, keys) => { for (const k of keys) s.$setValue(k, state[k]); };
const stageOf = (step, held) => (s) => { put(s, step.run(take(s, step.reads), held), step.writes); };

/** The chart over one read input: a stage per step, in order. */
function chartOf(held) {
  const [first, ...rest] = CHECK_STEPS;
  let chart = flowChart(first.name, stageOf(first, held), first.name, first.about);
  for (const step of rest) chart = chart.addFunction(step.name, stageOf(step, held), step.name, step.about);
  return chart.setLogger(QUIET).build();
}

/**
 * The check run as a chart: `input` as checkChoreography takes it ({drawn, plan?, framings?, glossary?}); `options.sink`
 * a record sink (footprintjs/sinks · fileSink — the caller closes it), `options.recorders` combined recorders to attach
 * (footprintjs/trace · controlDepRecorder). Run with `writeProvenance: 'reads-prefix'`. Gives {result, snapshot}: the
 * result (frozen plain data, equal to checkChoreography's) and the run's snapshot.
 */
export async function runChoreographyCheck(input, options = undefined) {
  if (options !== undefined && options !== null && (typeof options !== 'object' || Array.isArray(options))) throw new TypeError(`runChoreographyCheck's options are {${RUN_KEYS.join(', ')}}, or none — not ${Array.isArray(options) ? 'a list' : typeof options}`);
  for (const k of Object.keys(options ?? {})) if (!RUN_KEYS.includes(k)) throw new TypeError(`runChoreographyCheck's options are ${RUN_KEYS.join(', ')} — not ${JSON.stringify(k)}`);
  const own = (k) => { const d = options ? Object.getOwnPropertyDescriptor(options, k) : undefined; if (d && !('value' in d)) throw new TypeError(`runChoreographyCheck's ${k} is read as a stored value, and this one is a getter (code, never run) — give the value itself`); return d?.value; };
  const sink = own('sink'), recorders = own('recorders') ?? [];
  if (!Array.isArray(recorders)) throw new TypeError('runChoreographyCheck\'s recorders are a list of combined recorders (controlDepRecorder(), …)');
  // read here first, by own stored fields, as checkChoreography reads it: a refusal has its words, and no stage sees
  // anything unread
  const held = readCheck(input);
  const executor = new FlowChartExecutor(chartOf(held), { writeProvenance: 'reads-prefix', ...(sink ? { sink } : {}) });
  for (const r of recorders) executor.attachCombinedRecorder(r);
  await executor.run();
  const snapshot = executor.getSnapshot();
  return { result: deepFreeze(structuredClone(Object.fromEntries(RESULT_KEYS.map((k) => [k, snapshot.sharedState[k]])))), snapshot };
}
