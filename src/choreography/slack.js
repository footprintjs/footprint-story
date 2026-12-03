/**
 * Sample slack: how well a duration read from a drawn record's samples is known.
 *
 *   slackAt(frames, k)        the larger of the gaps from sample k to its neighbours (0 for a lone sample)
 *   slackOf(frames, i, j)     the slack of a duration read between samples i and j: the larger of the two ends' slacks
 *   past(excess, slack)       whether an excess over (or short of) a limit is larger than the slack — a finding, or within it
 *
 * WHY, and where (0.44.0, corrected in review): a change drawn between two samples is seen at the later one. A key word's
 * hold read from samples can be SHORTER than the truth by up to an interval at each end, so `keyword-hold` reports a hold
 * short only past the slack. A still stretch is the other way round — read ≤ real < read + 2 intervals — so a slack there
 * would pass a real overrun of nearly three intervals: `rests` and quiet-stage's settle judge the read value as it is, and
 * the planners keep their own margin under each limit (CHOREOGRAPHY.sampleMargin).
 */
const EPS = 1e-9;

export function slackAt(frames, k) {
  const before = k > 0 ? frames[k].t - frames[k - 1].t : 0, after = k + 1 < frames.length ? frames[k + 1].t - frames[k].t : 0;
  return Math.max(before, after);
}

export const slackOf = (frames, i, j) => Math.max(slackAt(frames, i), slackAt(frames, j));

export const past = (excess, slack) => excess > slack + EPS;
