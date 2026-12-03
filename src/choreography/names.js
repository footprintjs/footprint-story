/**
 * Names said: where a script says one of the glossary's names (or not-names), word by word as spoken (R10 · one-name).
 *
 *   nameIndex(glossary, rules) → { said(words, count?), shared, crossed }
 *     said(words)  → [{at, length, entries: [{thing, kind: 'name' | 'not', name}]}]   words: lines.js · sayingsOf().words
 *     shared       [{name, things}]        a name two or more things go by
 *     crossed      [{name, thing, of}]     a name on `thing`'s not-list that is a name of `of`
 *
 * A name is matched as its words as spoken (said.js · saidWords, by the rules the lines were read with), each compared as
 * normSpeech compares — so "The Till," says the name "till", and "3D" in a name and in a line are said alike. WHY not
 * src/storyboard/words.js · saysName: that asks whether a TEXT shows a name, in its letters as written; a script check asks
 * whether a VOICE says it, in the words the voice says, and must know where (which word, so when). Where two names could
 * start at one word, the longest is taken ("front counter" before "counter"), and the words it covers are not read again
 * — the way a reader takes the longest name they know.
 *
 * WHY a trie of words: each word of the script starts at most one walk, as deep as the longest name (at most
 * MOST_NAME_WORDS words), so the search costs at most n × that, however many names the glossary holds.
 */
import { refuse } from './read.js';
import { saidWords } from './said.js';
import { cutTo } from './words.js';

/** The most words a name has, as spoken. Ours: a bound on the search; a name is a few words. */
export const MOST_NAME_WORDS = 32;

export function nameIndex(glossary, rules) {
  const root = { next: new Map(), ends: [] }, byKey = new Map();
  for (const [thing, { names, not }] of Object.entries(glossary)) {   // own entries: a thing named __proto__ is data
    const mine = new Map();
    for (const [kind, list] of [['name', names], ['not', not]]) for (const name of list) {
      const at = `glossary.${cutTo(thing, 40)}: the ${kind === 'name' ? 'name' : 'not-name'} ${JSON.stringify(cutTo(name, 40))}`, words = saidWords(name, { rules }, at);
      if (!words.length) refuse(`${at} has no word a voice says`);
      if (words.length > MOST_NAME_WORDS) refuse(`${at} is ${words.length} words as spoken — a name is at most ${MOST_NAME_WORDS}`);
      const key = words.map((w) => w.norm).join(' ');
      if (mine.has(key) && mine.get(key) !== kind) refuse(`glossary.${cutTo(thing, 40)}: ${JSON.stringify(cutTo(name, 40))} is one of its names and on its not-list — it is one or the other`);
      if (mine.has(key)) continue;   // said alike twice ("Counter", "counter"): one name
      mine.set(key, kind);
      let node = root;
      for (const w of words) { if (!node.next.has(w.norm)) node.next.set(w.norm, { next: new Map(), ends: [] }); node = node.next.get(w.norm); }
      const entry = Object.freeze({ thing, kind, name });
      node.ends.push(entry);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(entry);
    }
  }
  const shared = [], crossed = [];
  for (const entries of byKey.values()) {
    const owners = entries.filter((e) => e.kind === 'name');
    if (owners.length > 1) shared.push({ name: owners[0].name, things: owners.map((e) => e.thing) });
    for (const e of entries) if (e.kind === 'not' && owners.length) crossed.push({ name: e.name, thing: e.thing, of: owners.map((o) => o.thing) });
  }
  return {
    shared, crossed,
    said(words, count = undefined) {
      const tick = count ?? (() => {}), out = [];
      for (let i = 0; i < words.length;) {
        let node = root, best = null;
        for (let k = i; k < words.length; k += 1) {
          tick();
          node = node.next.get(words[k].norm);
          if (!node) break;
          if (node.ends.length) best = { at: i, length: k - i + 1, entries: node.ends };
        }
        if (best) { out.push(best); i += best.length; } else i += 1;
      }
      return out;
    },
  };
}

const INDEXES = new WeakMap();
/**
 * The name index of a read glossary under these rules, built once and remembered: the readers (input.js, script.js) build
 * it as they read, so a name that cannot be said, or sits on its own thing's names and not-list, is refused before any
 * critic runs — a check refuses what it was handed, it never stops halfway.
 */
export function namesOf(glossary, rules) {
  if (!INDEXES.has(glossary)) INDEXES.set(glossary, new Map());
  const byRules = INDEXES.get(glossary);
  if (!byRules.has(rules)) byRules.set(rules, nameIndex(glossary, rules));
  return byRules.get(rules);
}
