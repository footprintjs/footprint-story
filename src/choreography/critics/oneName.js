/**
 * R10 · `one-name`: one name per thing across the script — a thing is called by the names its glossary lists, never by
 * one on its not-list (design §4; the glossary's `not` is a 0.43.0 change to the design, glossary.js says why).
 *
 *   measure → one entry per thing to fix, the glossary being the only knowledge (nothing is guessed: a word the glossary
 *             does not list is a word like any other):
 *     {kind: 'called'}   warn  a not-name of a thing said in a line: who the line, basis {thing, name, said, at, names}
 *     {kind: 'shared'}   warn  a name two or more things go by: who the name, basis {things} (said, it could mean either)
 *     {kind: 'crossed'}  note  a not-name of one thing that is a name of another: said, it is taken as the other's
 *                              name, so calling the first by it cannot be found
 *     {kind: 'unnamed'}  note  a thing no line names
 *     {kind: 'unspaced'} note  a line written without spaces: a name inside its runs is not found
 *     {kind: 'no-lines'} note  a glossary and no lines: the narration is not judged (the glossary itself is)
 *     {kind: 'screen'}   note  in checkChoreography: names on screen are not judged, the drawn record carries no words yet
 *     and one clear entry {who: null, basis: {kind: 'judged', …}}
 *   finding → "\"counter\" is called \"till\" at 12.0 s; its names are \"counter\"" · fix "say \"counter\", or add \"till\"
 *             to its names (and take it off its not-list)"
 *
 * Names are found by names.js (the words as spoken, the longest name first). A shared name said counts as naming every
 * thing that goes by it: it IS each one's name, so none of them is "never named".
 */
import { defineScriptCritic, capped, warn, note } from './critic.js';
import { sayingsOf } from '../lines.js';
import { namesOf } from '../names.js';
import { DEFAULT_RULES } from '../said.js';
import { moment, phrase, quoted, someOf } from '../words.js';
import { unspacedEntry, unspacedNote } from './saidAgain.js';

/** A name or a thing as a message quotes it: cut at 40 letters (a glossary's words may be long). */
const q = (id) => someOf([id]);

const WORDS = {
  shared: (who, b) => warn(`${q(who)} is a name of ${someOf(b.things)}: said, it could mean ${b.things.length === 2 ? 'either' : 'any of them'}`, 'give each thing a name of its own'),
  crossed: (who, b) => note(`${q(b.name)} is on ${q(who)}'s not-list and a name of ${someOf(b.of)}: said, it is taken as ${b.of.length === 1 ? `${q(b.of[0])}'s` : 'their'} name, so ${q(who)} called ${q(b.name)} cannot be found`,
    `if ${q(b.name)} means only ${someOf(b.of)}, take it off ${q(who)}'s not-list; else give ${b.of.length === 1 ? q(b.of[0]) : 'them'} another name`),
  unnamed: (who, b) => note(`${q(who)} is never named in the lines (its names are ${someOf(b.names)})`, 'name it where it first comes in, or take it out of the glossary'),
  'no-lines': () => note('names in the narration are not judged: no lines were given (lines)', 'hand the script\'s lines to the check'),
  screen: () => note('names on screen are not judged: the drawn record carries no words yet (a later round) — not passed', 'check the names shown on screen by eye until the drawn record carries its words'),
  called: (who, b) => warn(`${q(b.thing)} is called ${quoted(b.said)} at ${b.estimated ? 'about ' : ''}${moment(b.at)} s; its names are ${someOf(b.names)}`,
    `say ${q(b.names[0])}, or add ${q(b.name)} to its names (and take it off its not-list)`),
};

export const oneNameCritic = defineScriptCritic({
  name: 'one-name',
  limit: 0,
  idle: 'there is no glossary (glossary: {thing: [name, …]})',
  idleFor: ({ glossary }) => (glossary ? 'the glossary names no thing (glossary: {thing: [name, …]})' : 'there is no glossary (glossary: {thing: [name, …]})'),
  measure({ glossary, lines, drawn }, { count }) {
    if (!glossary || !Object.keys(glossary).length) return null;   // an empty glossary names nothing to judge: not run, never a pass
    const s = lines ? sayingsOf(lines) : null, ix = namesOf(glossary, s ? s.rules : DEFAULT_RULES), list = capped();
    for (const { name, things } of ix.shared) list.add('warn', () => ({ who: name, value: things.length, basis: { kind: 'shared', things } }));
    for (const { name, thing, of } of ix.crossed) list.add('note', () => ({ who: thing, value: of.length, basis: { kind: 'crossed', name, of } }));
    let said = 0;
    if (!s) list.add('note', () => ({ who: null, value: 0, basis: { kind: 'no-lines' } }));
    else {
      const named = new Set();
      for (const hit of ix.said(s.words, count)) {
        said += 1;
        const owners = hit.entries.filter((e) => e.kind === 'name');
        for (const e of owners) named.add(e.thing);
        if (owners.length) continue;   // also a name of another thing: taken as that one's (a crossed note says so)
        const first = s.words[hit.at], line = s.lines[first.line];
        for (const e of hit.entries) {
          list.add('warn', () => ({ who: line.who, value: first.start, basis: { kind: 'called', thing: e.thing, name: e.name, said: phrase(s.words, hit.at, hit.at + hit.length), at: first.start, estimated: !line.voiced, names: glossary[e.thing].names } }));
        }
      }
      for (const [thing, { names }] of Object.entries(glossary)) if (!named.has(thing)) list.add('note', () => ({ who: thing, value: 0, basis: { kind: 'unnamed', names } }));
      for (const line of s.lines) if (line.unspaced.length) list.add('note', () => unspacedEntry(line, 'a name'));
    }
    if (drawn !== undefined) list.add('note', () => ({ who: null, value: 0, basis: { kind: 'screen' } }));
    return [...list.entries(), { who: null, value: said, basis: { kind: 'judged', things: Object.keys(glossary).length, lines: s ? s.lines.length : 0, said } }];
  },
  finding(value, who, basis) {
    if (basis.kind === 'unspaced') return unspacedNote(who, basis);
    return WORDS[basis.kind]?.(who, basis) ?? null;
  },
});
