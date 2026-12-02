/**
 * The models: this package's and a tool's own, one interface (docs/design/2026-11-human-motion.md · "A model"):
 *
 *   { family, name, options: [names], check(options)?, plan(intent, context) → plan, sample(plan, t) → {x, y, …}, checks: [critic names] }
 *
 * `family` is the kind of move it serves, or a list of them (0.27.0: a ballistic flight is a throw and a fall alike —
 * one strategy, one name, never two copies under two names); `name` is lower case, a tool's own under its prefix (`reel:chalk-pen`);
 * `options` the names an intent may write under `model: {name, …}`, and `check` refuses a value it cannot take, once,
 * when the move is planned; `plan` gives plain data with `seconds`; `sample` is pure; `checks` names the critics that
 * measure what it made. WHY strategies by name, never a function handed in per call: the record names the one used.
 */
import { refuse, shown, stored, isRecord } from '../read.js';
import { BUILT_IN_NAME, OWN_NAME, MOST_OWN } from '../names.js';
import { BUILT_IN_MODELS, USUAL_MODELS } from './builtIn.js';
import { criticsWith, holdsStill } from '../critics/registry.js';
import { CHOOSE_RULES, firstRule } from './rules.js';

/** The families of move there are, and the word an intent's `do` says for each. */
export const HUMAN_FAMILIES = Object.freeze(['reach', 'pen', 'letter', 'settle', 'fall', 'throw', 'hang', 'sketch', 'roll', 'slide', 'tumble', 'limb', 'walk']);
export const HUMAN_DOS = Object.freeze({ reach: 'reach', draw: 'pen', write: 'letter', settle: 'settle', fall: 'fall', throw: 'throw', hang: 'hang', sketch: 'sketch', roll: 'roll', slide: 'slide', tumble: 'tumble' });
/** The names of this package's models, by family; and the one each family uses when an intent names none. */
/** The families a model serves: its `family`, one or a list. */
export const familiesOf = (m) => (Array.isArray(m.family) ? m.family : [m.family]);
export const HUMAN_MODELS = Object.freeze(Object.fromEntries(HUMAN_FAMILIES.map((f) => [f, Object.freeze(BUILT_IN_MODELS.filter((m) => familiesOf(m).includes(f)).map((m) => m.name))])));
export { USUAL_MODELS };
const cache = new WeakMap(), NONE = Object.freeze([]);

/** A list of names, at most `most`, each matching `pattern`; frozen. */
function names(v, what, pattern, most = 16) {
  if (!Array.isArray(v) || v.length > most || !v.every((x, i) => Object.hasOwn(v, i) && typeof x === 'string' && pattern.test(x))) refuse(`${what} is a list of at most ${most} names — not ${shown(v)}`);
  return Object.freeze([...v]);
}

const CRITIC_NAME = /^[a-z][a-z0-9:-]{0,48}$/;
/** A check's critic: the name itself, or a body model's {critic, point}. */
export const criticOf = (c) => (typeof c === 'string' ? c : c.critic);

/**
 * A model's checks: at most 16, each a critic's name, or {critic, point} — a body model's (docs/design/2026-11-bodies.md
 * §6): the critic reads the track of the point its plan names (`plan.points[point]`, a part whose end it follows), not
 * the centre of mass. A list of names only comes back as it was given (frozen), so no thing's move changes.
 */
function readChecks(v, what) {
  if (!Array.isArray(v) || v.length > 16) refuse(`${what} is a list of at most 16 names — not ${shown(v)}`);
  const items = Array.from({ length: v.length }, (_, i) => (Object.hasOwn(v, i) ? stored(v, i, `${what}[${i}]`) : undefined));
  if (items.every((x) => typeof x === 'string' && CRITIC_NAME.test(x))) return Object.freeze(items);
  return Object.freeze(items.map((x, i) => {
    if (typeof x === 'string' && CRITIC_NAME.test(x)) return x;
    const critic = isRecord(x) ? stored(x, 'critic', `${what}[${i}]'s critic`) : undefined, point = isRecord(x) ? stored(x, 'point', `${what}[${i}]'s point`) : undefined;
    if (!(isRecord(x) && Object.keys(x).every((k) => k === 'critic' || k === 'point') && typeof critic === 'string' && CRITIC_NAME.test(critic) && typeof point === 'string' && BUILT_IN_NAME.test(point))) refuse(`${what}[${i}] is a critic's name, or {critic, point} (a body model's: {critic: 'arc', point: 'hand'}) — not ${shown(x)}`);
    return Object.freeze({ critic, point });
  }));
}

/** A model checked against the interface; `own` says whether its name must carry a prefix. */
export function readModel(m, what, own = true) {
  if (!isRecord(m)) refuse(`${what} is a model {family, name, options, plan, sample, checks} — not ${shown(m)}`);
  const get = (k) => stored(m, k, `${what}'s ${k}`);
  const family = get('family'), name = get('name'), plan = get('plan'), sample = get('sample'), check = get('check') ?? null;
  const listed = Array.isArray(family) ? names(family, `${what}'s family`, /^[a-z]+$/, HUMAN_FAMILIES.length) : [family];
  if (!listed.length || !listed.every((f) => HUMAN_FAMILIES.includes(f)) || new Set(listed).size !== listed.length) refuse(`${what}'s family is one of ${HUMAN_FAMILIES.join(', ')}, or a list of them (each once) — not ${shown(family)}`);
  if (typeof name !== 'string' || !(own ? OWN_NAME : BUILT_IN_NAME).test(name)) refuse(own ? `${what}'s name is the tool's prefix and a name, lower case ("reel:chalk-pen"): a name with no prefix is this package's — not ${shown(name)}` : `${what}'s name is lower case — not ${shown(name)}`);
  if (typeof plan !== 'function' || typeof sample !== 'function') refuse(`${what} (${name}) gives plan(intent, context) and sample(plan, t) — not ${shown(typeof plan === 'function' ? sample : plan)}`);
  if (check !== null && typeof check !== 'function') refuse(`${what} (${name})'s check is a function (options) that refuses what it cannot take, or none — not ${shown(check)}`);
  const options = names(get('options') ?? [], `${what} (${name})'s options`, BUILT_IN_NAME), checks = readChecks(get('checks') ?? [], `${what} (${name})'s checks`);
  return Object.freeze({ family: Array.isArray(family) ? listed : family, name, options, check, plan, sample, checks });
}

/** Every model there is with a tool's own (a list, or none), and the critics they may name: {all, byName, critics}. */
export function modelsWith(list = undefined, criticList = undefined) {
  if (list === undefined || list === null) list = NONE;
  if (!Array.isArray(list) || list.length > MOST_OWN) refuse(`models are a list of at most ${MOST_OWN} — not ${Array.isArray(list) ? list.length : shown(list)}`);
  const critics = criticsWith(criticList);
  const kept = cache.get(list);
  if (kept && kept.critics === critics && holdsStill(list, kept.items)) return kept.out;
  const all = BUILT_IN_MODELS.map((m) => readModel(m, `the model "${m.name}"`, false));
  list.forEach((m, i) => {
    const read = readModel(Object.hasOwn(list, i) ? stored(list, i, `models[${i}]`) : undefined, `models[${i}]`);
    if (all.some((x) => x.name === read.name)) refuse(`models[${i}]: "${read.name}" is given twice`);
    all.push(read);
  });
  // a check names a critic there is: a misspelt one would never measure anything
  for (const m of all) for (const c of m.checks) if (!critics.byName.has(criticOf(c))) refuse(`the model "${m.name}" names the check ${shown(criticOf(c))}, which is no critic — the critics are ${[...critics.byName.keys()].map((k) => `"${k}"`).join(', ')}`);
  const out = Object.freeze({ all: Object.freeze(all), byName: new Map(all.map((m) => [m.name, m])), critics });
  // read again when the list changes, or comes with other critics
  cache.set(list, { items: [...list], critics, out });
  return out;
}

/** The family an intent's `do` word means (HUMAN_DOS), or a refusal naming the words there are. */
export function familyOf(doWord, who) {
  if (typeof doWord !== 'string' || !Object.hasOwn(HUMAN_DOS, doWord)) refuse(`${who}'s do is ${Object.keys(HUMAN_DOS).map((d) => `'${d}'`).join(', ')} — not ${shown(doWord)}`);
  return HUMAN_DOS[doWord];
}

/**
 * The model an intent names, or its family's usual one, by the first rule of CHOOSE_RULES (rules.js) that holds:
 * {model, how (planMove's words), by ('named' | 'usual'), rule (the rule's label)}. Refused, naming the intent (`who`)
 * and the ones there are, when there is none or the named one serves another family — in words that hold whether
 * planMove or planIntents asked (a tool's own is handed in as `models` to either). `usualModel`: the usual for this
 * intent — its family's (USUAL_MODELS), or a body's per `do` word (body/bodies.js · USUAL_BODY_MODELS).
 */
export function chooseModel(models, family, named, doWord, who, usualModel = USUAL_MODELS[family] ?? null) {
  const chosen = firstRule(CHOOSE_RULES, { do: doWord, family, named: named !== undefined, usual: usualModel });
  if (!chosen) refuse(`${who}: no model for do: '${doWord}' yet — name one of a tool's own with model: 'prefix:name' and hand it in as models`);
  if (chosen.then === 'named') {
    const m = models.byName.get(named);
    if (!m) refuse(`${who}: there is no model ${shown(named)} — the models are ${[...models.byName.keys()].map((k) => `"${k}"`).join(', ')} (a tool's own is handed in as models)`);
    if (!familiesOf(m).includes(family)) refuse(`${who}: the model "${named}" is for a ${familiesOf(m).join(' or a ')}, and this intent is do: '${doWord}' (a ${family}) — name a ${family} model: ${models.all.filter((x) => familiesOf(x).includes(family)).map((x) => `"${x.name}"`).join(', ') || 'none yet'}`);
    return { model: m, how: 'named by the intent', by: 'named', rule: chosen.label };
  }
  return { model: models.byName.get(usualModel), how: `the usual for do: '${doWord}'`, by: 'usual', rule: chosen.label };
}
