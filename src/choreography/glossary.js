/**
 * The glossary: each thing a film talks about, the names it goes by, and the names it must not be called (R10 ·
 * one-name). The only knowledge the one-name check has: it never guesses that two words mean one thing.
 *
 *   readGlossary({ counter: ['counter'], drawer: { names: ['drawer', 'till'], not: ['register'] } })
 *     → { counter: { names: ['counter'], not: [] }, drawer: { names: ['drawer', 'till'], not: ['register'] } }, frozen;
 *       none given, null — or a refusal naming the entry
 *
 * A thing is written either way: `[names]` (round 1's shape, still read), or `{names, not?}`. `not` lists words someone
 * might call the thing that are not its names. WHY a `not` list (0.43.0, a change to the design's `{thing: [names]}`): from
 * names alone a check can find a thing's names and a name two things share, but it can never tell that "till" was meant
 * for the counter — that takes knowing the word, and this library knows no words. The design's own example ("the counter
 * is called \"the till\"") is only honest when the glossary says "till" is not the counter's name; `not` says so.
 *
 * Read by own stored fields, keys taken as data (`Object.keys` then own fields of a fresh record): a thing named
 * `__proto__` or `constructor` is a thing like any other and reaches no prototype.
 */
import { refuse, shown, isRecord, onlyKeys, stored, readList, readName, readWords, deepFreeze } from './read.js';

/** The most things a glossary holds, and the most names (or not-names) a thing has. Ours: bounds. */
export const MOST_THINGS = 1024, MOST_NAMES = 64;
const THING_KEYS = Object.freeze(['names', 'not']);

const names = (v, what) => readList(v, what, MOST_NAMES).map((n, i) => readWords(n, `${what}[${i}]`));

function readThing(v, at) {
  if (Array.isArray(v)) return { names: names(v, at), not: [] };
  if (!isRecord(v)) refuse(`${at} is the thing's names, [name, …] or {names: [name, …], not: [name, …]} — not ${shown(v)}`);
  onlyKeys(v, THING_KEYS, at);
  const given = stored(v, 'names', `${at}.names`), not = stored(v, 'not', `${at}.not`);
  if (given === undefined) refuse(`${at} needs names — {names: [name, …], not?: [name, …]}`);
  return { names: names(given, `${at}.names`), not: not === undefined ? [] : names(not, `${at}.not`) };
}

/** The glossary, read (see the module's header). */
export function readGlossary(glossary) {
  if (glossary === undefined || glossary === null) return null;
  if (!isRecord(glossary)) refuse(`the glossary is {thing: [name, …]} (or {thing: {names: [name, …], not: [name, …]}}): each thing's names — not ${shown(glossary)}`);
  const things = Object.keys(glossary);
  if (things.length > MOST_THINGS) refuse(`the glossary holds at most ${MOST_THINGS} things — not ${things.length}`);
  return deepFreeze(Object.fromEntries(things.map((thing) => {
    readName(thing, 'a glossary thing');   // first: a refusal names the thing, and a name is at most 128 letters
    const at = `glossary.${thing}`, read = readThing(stored(glossary, thing, at), at);
    if (!read.names.length) refuse(`${at} names the thing at least once`);
    return [thing, read];
  })));
}
