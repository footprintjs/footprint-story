/**
 * What was seen, in plain words, each fault once: how far, when, and what to do. The same shape as the planner's own findings, with
 * `thing` for what it is of.
 */
const WORDS = [[1, 'm', 1], [0.01, 'cm', 100], [0, 'mm', 1000]];
/** A length in words: as metres, centimetres or millimetres when a unit of the scene is known in metres, else as the number it is. */
export function lengthOf(v, metres = null) {
  if (metres === null) return String(+v.toPrecision(2));
  const [, unit, k] = WORDS.find(([least]) => v * metres >= least * 0.995), n = v * metres * k;
  return `${n >= 10 ? Math.round(n) : +n.toFixed(1) || '0.1'} ${unit}`;
}
const secs = (t) => `${+t.toFixed(1)} s`, named = (n) => `"${n}"`;
const listed = (names) => (names.length < 2 ? named(names[0]) : `${names.slice(0, -1).map(named).join(', ')} and ${named(names.at(-1))}`);
/** When it is so, of the moments looked at: always, once, from one to another, or now and then between the two. `times` is how many looks saw it. */
function whenOf({ from, to, times }, looked) {
  if (times === looked.length) return '';
  if (secs(from) === secs(to)) return ` at ${secs(from)}`;
  return `${times < looked.filter((t) => t >= from && t <= to).length ? ' now and then' : ''} from ${secs(from)} to ${secs(to)}`;
}
const own = (part, isNamed) => (isNamed ? named(part) : `${named(part)} part`);
/** A part of a thing: by its name when it has one, else the thing. */
const partOf = (thing, part, isNamed) => (isNamed ? `the ${named(part)} of ${named(thing)}` : named(thing));
/** Two parts, of one thing or of two, and what is between them: `a goes into b`. */
const both = (x, says) => (x.thing === x.other ? `${named(x.thing)}: its ${own(x.part, x.named)} ${says} its ${own(x.otherPart, x.otherNamed)}` : `${partOf(x.thing, x.part, x.named)} ${says} ${partOf(x.other, x.otherPart, x.otherNamed)}`);
const place = (y) => String(+y.toFixed(4));
/** Whether every look at a shot saw it so. WHY asked: who walks behind a pillar comes out again, and who is behind a wall for the whole of a shot is not seen. */
const isAllOf = ({ from, until }, { times, looked }) => times >= looked.filter((t) => t >= from && (until === null || t < until)).length;

const SAY = {
  hidden: (x, say, looks) => {
    const them = x.names.length > 1 ? 'them' : 'it';
    return { level: isAllOf(x, looks) ? 'warn' : 'note', message: `shot ${x.shot + 1} (${x.names.join(' and ')}): the camera sees ${x.share < 1 ? 'next to nothing' : 'nothing'} of ${them}: ${named(x.by)} is in the way`, fix: `choose another from, lift the view with high, or move ${named(x.by)}`, by: 0 };
  },
  floats: (x, say) => {
    const on = x.on === null ? 'the floor' : named(x.on), far = say(x.fall), others = x.things.filter((n) => n !== x.name), many = others.length ? ` (and with it ${listed(others)})` : '';
    if (x.near) return { level: 'warn', message: `${named(x.name)}${many} floats ${far} above ${on}`, fix: `lower it ${far}: its foot at ${place(x.foot - x.fall)} high`, by: x.fall };
    if (x.next) return { level: 'warn', message: `${named(x.next.name)} is held by nothing: it is ${say(x.next.gap)} from ${named(x.next.by)}`, fix: `move it ${say(x.next.gap)} nearer, or nothing if it is meant to hang there`, by: x.next.gap };
    return { level: 'note', message: `${named(x.name)}${many} is in the air, ${far} above ${on}, and nothing holds it`, fix: 'nothing, if it is meant to be; otherwise put it on something', by: x.fall };
  },
  sinks: (x, say) => ({ level: 'warn', message: `${named(x.thing)} sinks ${say(x.by)} into ${named(x.on)}`, fix: `lift it ${say(x.by)}: its foot at ${place(x.foot + x.by)} high${x.beside ? `, or make ${named(x.on)} as much lower` : ''}; or nothing, if it is meant to be in it`, by: x.by }),
  'goes-into': (x, say) => ({ level: 'warn', message: both(x, `goes ${say(x.by)} into`), fix: x.raise ? `raise ${named(x.raise)} ${say(x.by)}, or make ${named(x.thing)} as much lower; or nothing, if it is meant to be in it` : x.way ? `move ${named(x.thing)} ${say(x.by)} back, by [${x.way.map((v) => place(v * x.by)).join(', ')}]; or nothing, if it is meant to be in it` : 'move one of them clear of the other, or nothing if it is meant to be in it', by: x.by }),
  flickers: (x, say) => ({ level: 'warn', message: `${x.thing === x.other && x.part === x.otherPart ? `${named(x.thing)}: the ${named(x.paint)} and the ${named(x.otherPaint)} of its ${named(x.part)}` : both(x, 'and')} lie in the same plane, and will show as stripes`, fix: `bring one of them ${say(x.step)} forward`, by: 0 }),
  'comes-loose': (x, say) => ({ level: 'note', message: `${named(x.thing)}: its ${own(x.part, x.named)} touches nothing: it is ${say(x.gap)} from its ${own(x.otherPart, x.otherNamed)}`, fix: `move it ${say(x.gap)} nearer, or nothing if it is meant to be apart`, by: x.gap }),
};
const LEVELS = ['error', 'warn', 'note'], MOST_MORE = 12;
/** The first of what is as bad: a shot that shows nothing is worse than anything it shows. */
const FIRST = new Set(['hidden']);
/** How a thing is made is so at every moment, whenever the camera first sees it. */
const ALWAYS = new Set(['comes-loose']);

/** The findings, the worst first: [{critic, level, thing, on, at, from, until, by, seen, message, fix, view, more?}]. `looked` are the moments, `metres` how many of them a
 *  unit of the scene is, when it is known. What the camera never sees is a note. Faults of one kind between the same two things are told as one, by the worst of them: `more` has the others' words, and at its end how many it leaves out. */
export function sayAll(found, looked, metres = null) {
  const say = (v) => lengthOf(v, metres), kinds = new Map();
  const all = found.map(({ critic, from, to, times, worst, at, seen, view }) => {
    const { level, message, fix, by } = SAY[critic](worst, say, { times, looked }), thing = critic === 'floats' && !worst.near && worst.next ? worst.next.name : worst.thing ?? worst.name ?? worst.names[0];
    return { critic, level: seen ? level : 'note', thing, on: critic === 'hidden' ? worst.by : worst.on ?? worst.other ?? worst.next?.by ?? null, at, from, until: to, by: +by.toPrecision(4), seen, message: `${message}${ALWAYS.has(critic) ? '' : whenOf({ from, to, times }, looked)}${seen ? '' : ', where the camera does not see it'}`, fix, view };
  }).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.seen - a.seen || FIRST.has(b.critic) - FIRST.has(a.critic) || b.by - a.by || (a.message < b.message ? -1 : 1));
  for (const x of all) { const key = [x.critic, x.level, x.seen, x.thing, x.on].join('\u0000'); if (!kinds.has(key)) kinds.set(key, []); kinds.get(key).push(x); }
  return [...kinds.values()].map(([first, ...rest]) => (rest.length ? { ...first, message: `${first.message}, and ${rest.length} more like it`, more: [...rest.slice(0, MOST_MORE).map((x) => x.message), ...(rest.length > MOST_MORE ? [`and ${rest.length - MOST_MORE} more`] : [])] } : first));
}
