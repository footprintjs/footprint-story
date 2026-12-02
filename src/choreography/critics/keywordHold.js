/**
 * R7 · `keyword-hold`: a key word is a line to read, so it is held by StoryReel's reading law (decision 3): 0.3 s a word,
 * at least 1 s, counted from when the whole word is shown until it starts to leave.
 *
 *   measure → one entry per showing of each key word: {who: the mark, value: seconds held whole, basis: {text, words,
 *             need, from, to, cut}} (cut: the showing runs off an end of the record, so how long it holds is not known)
 *   finding → "\"LANDS\" held 0.62 s (needs 1.00: the reading law, at least 1 s)" · fix "hold it to 13.80 s"
 *
 * A showing is a run of frames the mark is seen in. "Whole" is how the mark looks at its fullest in that showing: its
 * alpha within one 8-bit level of the showing's highest, and its box within 0.2 px of its widest and tallest — so a
 * word that fades or grows in is counted from when it has arrived, and one that fades out from when it starts to go.
 * Its words are the plan's (`keywords: [{id, text}]`, counted between spaces); a key word the plan does not spell is
 * held to the least, 1 s, and named by its mark. A showing cut by an end of the record is kept in the record, marked
 * `cut`, and not judged: how long it was held is not known, and a finding would be a guess.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, seen } from './critic.js';
import { indexOf } from '../marks.js';
import { span, need as needText, after, quoted } from '../words.js';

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
      const at = frames.map((f) => { const m = indexOf(f).byId.get(id); return m && seen(m) ? m : null; });
      for (let k = 0; k < frames.length;) {
        if (!at[k]) { k += 1; continue; }
        let end = k;
        while (end + 1 < frames.length && at[end + 1]) end += 1;
        const run = at.slice(k, end + 1), top = Math.max(...run.map((m) => m.alpha));
        const wide = Math.max(...run.map((m) => m.box[2] - m.box[0])), tall = Math.max(...run.map((m) => m.box[3] - m.box[1]));
        const whole = run.map((m, i) => (m.alpha >= top - level && m.box[2] - m.box[0] >= wide - still && m.box[3] - m.box[1] >= tall - still ? k + i : -1)).filter((i) => i >= 0);
        const text = texts.get(id) ?? null, words = text === null ? null : text.trim().split(/\s+/).length;
        const need = Math.max(CHOREOGRAPHY.readingLeast.value, words === null ? 0 : words * CHOREOGRAPHY.readingPerWord.value);
        const from = frames[whole[0]].t, to = frames[whole.at(-1)].t;
        out.push({ who: id, value: to - from, basis: { text, words, need, from, to, cut: k === 0 || end === frames.length - 1 } });
        k = end + 1;
      }
    }
    return out;
  },
  finding(value, who, basis) {
    if (basis.cut || !(value < basis.need - 1e-9)) return null;
    const law = basis.words !== null && basis.words * CHOREOGRAPHY.readingPerWord.value > CHOREOGRAPHY.readingLeast.value ? `the reading law, ${CHOREOGRAPHY.readingPerWord.value} s a word` : 'the reading law, at least 1 s';
    return warn(`${quoted(basis.text ?? who)} held ${span(value)} s (needs ${needText(basis.need)}: ${law})`, `hold it to ${after(basis.from + basis.need)} s`);
  },
});
