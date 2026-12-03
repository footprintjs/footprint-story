/**
 * R7 · `keyword-hold`: a key word is a line to read, so it is held by StoryReel's reading law (decision 3): 0.3 s a word,
 * at least 1 s, counted from when the whole word is shown until it starts to leave.
 *
 *   measure → one entry per showing of each key word: {who: the mark, value: seconds held whole, basis: {text, words,
 *             need, from, to, cut}} (cut: null, or the end of the record the showing runs off: 'start', 'end', 'both')
 *   finding → "\"LANDS\" held 0.62 s (needs 1.00: the reading law, at least 1 s)" · fix "hold it to 13.80 s"
 *
 * A showing is a run of frames the mark is seen in. "Whole" is how the mark looks at its fullest in that showing: its
 * alpha within one 8-bit level of the showing's highest, and its box — in the world, the frame box over the camera's zoom
 * (0.44.0), so a camera move is no growing — within 0.2 px of its widest and tallest — so a
 * word that fades or grows in is counted from when it has arrived, and one that fades out from when it starts to go.
 * Its words are the plan's (`keywords: [{id, text}]`, counted between spaces); a key word the plan does not spell is
 * held to the least, 1 s, and named by its mark. A hold read from samples is short only when it is short by more than the
 * sample interval at its ends (slack.js, 0.44.0). A showing cut by an end of the record (`cut`: 'start', 'end' or 'both')
 * that has not yet held long enough cannot be judged — how long it was held is not known — so it is a `note` naming the
 * word and the end that cut it, never a silent pass (one that already held long enough read, and passes); when no showing
 * can be judged, the critic is `not run` and says why.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, note, seen } from './critic.js';
import { indexOf } from '../marks.js';
import { span, need as needText, after, quoted } from '../words.js';
import { slackOf, past } from '../slack.js';
import { readingNeed } from '../reading.js';

export const keywordHold = defineCritic({
  name: 'keyword-hold',
  limit: CHOREOGRAPHY.readingLeast.value,
  idle: 'no key word is drawn',
  measure({ drawn: frames, plan }) {
    const ids = new Set(), texts = new Map((plan.keywords ?? []).filter((k) => k.text !== undefined).map((k) => [k.id, k.text]));
    for (const f of frames) for (const m of f.marks) if (m.role === 'keyword') ids.add(m.id);
    if (!ids.size) return null;
    const out = [], level = CHOREOGRAPHY.seen.value, still = CHOREOGRAPHY.moving.value;
    for (const id of ids) {
      // each showing's size is read in the world (the frame box ÷ the camera's zoom), so a camera move is not read as the
      // word growing or leaving (0.44.0: a word shown while the camera pushes was read as never whole)
      const at = frames.map((f) => { const m = indexOf(f).byId.get(id); return m && seen(m) ? { alpha: m.alpha, w: (m.box[2] - m.box[0]) / f.view.z, h: (m.box[3] - m.box[1]) / f.view.z } : null; });
      for (let k = 0; k < frames.length;) {
        if (!at[k]) { k += 1; continue; }
        let end = k;
        while (end + 1 < frames.length && at[end + 1]) end += 1;
        const run = at.slice(k, end + 1), top = Math.max(...run.map((m) => m.alpha));
        const wide = Math.max(...run.map((m) => m.w)), tall = Math.max(...run.map((m) => m.h));
        const whole = run.map((m, i) => (m.alpha >= top - level && m.w >= wide - still && m.h >= tall - still ? k + i : -1)).filter((i) => i >= 0);
        const text = texts.get(id) ?? null, words = text === null ? null : text.trim().split(/\s+/).length;
        const need = text === null ? CHOREOGRAPHY.readingLeast.value : readingNeed(text);   // reading.js: the one reading law
        const from = frames[whole[0]].t, to = frames[whole.at(-1)].t;
        const cut = k === 0 && end === frames.length - 1 ? 'both' : k === 0 ? 'start' : end === frames.length - 1 ? 'end' : null;
        out.push({ who: id, value: to - from, basis: { text, words, need, from, to, cut, slack: slackOf(frames, whole[0], whole.at(-1)) } });
        k = end + 1;
      }
    }
    // a showing cut by the record's ends cannot be judged: when every one is, the critic did not run (idleFor says why)
    // (one cut that already holds long enough is judged: it read, whatever the record leaves out)
    return out.some((e) => e.basis.cut === null || e.value >= e.basis.need - 1e-9) ? out : null;
  },
  idleFor({ drawn: frames }) {
    return frames.some((f) => f.marks.some((m) => m.role === 'keyword' && seen(m))) ? 'every showing of a key word is cut by the record\'s ends before it has held long enough, so how long each is held is not known' : 'no key word is drawn';
  },
  finding(value, who, basis) {
    if (basis.cut !== null && value < basis.need - 1e-9) {
      const where = { start: 'is already shown when the record starts', end: 'is still shown when the record ends', both: 'is shown from the record\'s start to its end' }[basis.cut];
      return note(`${quoted(basis.text ?? who)} ${where}, so how long it is held is not known (seen whole ${span(value)} s; it needs ${needText(basis.need)})`, `check a record that ${basis.cut === 'end' ? 'runs until it leaves' : basis.cut === 'start' ? 'starts before it enters' : 'starts before it enters and runs until it leaves'}`);
    }
    if (!past(basis.need - value, basis.slack ?? 0)) return null;   // within one sample interval of its need: not known to be short (slack.js)
    const law = basis.words !== null && basis.words * CHOREOGRAPHY.readingPerWord.value > CHOREOGRAPHY.readingLeast.value ? `the reading law, ${CHOREOGRAPHY.readingPerWord.value} s a word` : 'the reading law, at least 1 s';
    return warn(`${quoted(basis.text ?? who)} held ${span(value)} s (needs ${needText(basis.need)}: ${law})`, `hold it to ${after(basis.from + basis.need)} s`);
  },
});
