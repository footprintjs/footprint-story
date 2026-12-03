/**
 * Sample slack: how well a duration read from a drawn record's samples is known.
 *
 *   slackAt(frames, k)        the larger of the gaps from sample k to its neighbours (0 for a lone sample)
 *   slackOf(frames, i, j)     the slack of a duration read between samples i and j: the larger of the two ends' slacks
 *   past(excess, slack)       whether an excess over (or short of) a limit is larger than the slack — a finding, or within it
 *
 * WHY (design §9, rulings on review): a change drawn between two samples is seen at the later one, so a still stretch,
 * a key word's hold or a change's distance from a mover's settle, each read from samples, is known only to within one
 * sample interval at each end. A record sampled at 15 a second reads a planned 1.00 s rest as anything from 0.93 s to
 * 1.07 s. A critic that compared the read value with its limit directly would warn on a plan that keeps the rule
 * exactly, or pass one that breaks it, by the chance of where the samples fell. So `rests`, `keyword-hold` and
 * quiet-stage's settle report only an excess larger than the slack: one rule, here, read by all three.
 */
const EPS = 1e-9;

export function slackAt(frames, k) {
  const before = k > 0 ? frames[k].t - frames[k - 1].t : 0, after = k + 1 < frames.length ? frames[k + 1].t - frames[k].t : 0;
  return Math.max(before, after);
}

export const slackOf = (frames, i, j) => Math.max(slackAt(frames, i), slackAt(frames, j));

export const past = (excess, slack) => excess > slack + EPS;
