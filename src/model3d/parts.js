/**
 * Reading a model: what it is made of, as data. A model is a list of parts, each one shape with a place and a paint; a part
 * can hold parts of its own, and can move by a dial. Every problem at once, each named where it is written.
 *
 *   {box: [w, h, d], round?}          a block, its edges rounded by `round`
 *   {ball: r | [rx, ry, rz]}
 *   {bar: [[x, y, z], [x, y, z]], thick}          a rod with round ends
 *   {pipe: [[x, y, z], …], thick: n | [across, up]}     rods end to end, or a flat strip bent at each point
 *   {ring: r, thick}                  a hoop lying flat
 *   {turned: [[r, y], …], sides?}     an outline spun about y, as a lathe cuts it
 *   {text: 'CPU', size, align?, font?} letters, standing, facing +z; `size` as type is measured, font 'plain' or 'mono'
 *   {sheet: [w, h], round?}           a flat sheet, standing, facing +z: a screen, a poster, a label. Only it takes a picture
 *   {skin: […], melt?, fine?, comb?}  parts melted into one surface that bends (softParts.js says what is soft)
 *   {cloth: [w, h], held?, …}         a cloth that hangs from where it is held
 *   {parts: […]}                      a group
 *
 * and with any of them: `at`, `turn` [x, y, z] in degrees, `grow`, `paint`, `repeat: {count, step?, turn?}` (the same part
 * again and again, each copy a step and a turn further on), `moves` (see nodes.js), `loose`, `show` and `hole`: {at?, r, edge?, wide?},
 * a ball of nothing, so what lies behind the part is seen through it, its rim painted `edge`.
 */
import { pointOf } from '../shot/fields.js';
import { SKIN_SHAPES, clothFrom, furFrom, looseFrom, skinFrom, unfitForSkin } from './softParts.js';

/** The most a model may hold: bounds, so no data can make a picture that never ends. */
export const MODEL_LIMITS = Object.freeze({ parts: 40000, listed: 20000, deep: 12, paints: 256, dials: 64, points: 512, text: 200, copies: 2000, pictures: 2000 });
export const SHAPES = Object.freeze(['box', 'ball', 'bar', 'pipe', 'ring', 'turned', 'text', 'sheet', 'skin', 'cloth', 'parts']);
/** What a surface may be patterned with. */
export const PATTERNS = Object.freeze(['wood', 'brushed', 'speckle']);

/** The two kinds of type a renderer is asked for; which font each is, is the renderer's to say. */
export const FONTS = Object.freeze(['plain', 'mono']);
const PART = [...SHAPES, 'at', 'turn', 'grow', 'paint', 'round', 'thick', 'size', 'align', 'font', 'sides', 'repeat', 'moves', 'show', 'name', 'hole', 'loose', 'melt', 'fine', 'comb', 'held', 'limp', 'airy'];
const PAINT = ['colour', 'metal', 'rough', 'glow', 'show', 'glass', 'pattern', 'lit', 'picture', 'fur', 'soft', 'fuzz'], PATTERN = ['kind', 'colour', 'size', 'turn'], REPEAT = ['count', 'step', 'turn'], MOVE = ['by', 'from', 'to', 'at', 'turn', 'grow', 'show', 'hole'], HOLE = ['at', 'r', 'edge', 'wide'], PICTURE = ['of', 'by', 'rate'];
const HEX = /^#[0-9a-f]{6}$/i, NAME = /^[\w. -]{1,48}$/, ALIGN = ['left', 'middle', 'right'];
const share = { least: 0, most: 1 }, above = { least: 0, above: true };

const optional = (v, otherwise, read) => (v === undefined ? otherwise : read(v));
export const colourOf = (f, v, at) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : f.say(at, "must be a colour as six hex digits, such as '#1f6feb'"));
export const wordOf = (f, v, at) => (typeof v === 'string' && NAME.test(v) ? v : f.say(at, 'must be a short name: letters, digits, spaces, dots and dashes'));
const growOf = (f, v, at) => (typeof v === 'number' ? ((n) => n === null ? null : [n, n, n])(f.number(v, at, { least: 0, most: 1e6 })) : f.numbers(v, at, 3, { least: 0, most: 1e6 }, 'a number, or three [across, up, front to back]'));

function patternOf(f, raw, at) {
  const own = f.object(raw, at, PATTERN);
  if (!own) return null;
  return { kind: PATTERNS.includes(own.kind) ? own.kind : f.say(`${at}.kind`, `must be one of ${PATTERNS.join(', ')}`), colour: optional(own.colour, null, (v) => colourOf(f, v, `${at}.colour`)), size: optional(own.size, 1, (v) => f.number(v, `${at}.size`, above)), turn: optional(own.turn, 0, (v) => f.number(v, `${at}.turn`)) };
}

function litOf(f, raw, at, dials) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return f.say(at, 'must be how much each dial lights it, such as {talk: 2}');
  const out = {};
  for (const [dial, k] of Object.entries(raw)) { if (!dials(dial)) f.say(`${at}.${dial.slice(0, 40)}`, 'is not a dial of this model'); else out[dial] = f.number(k, `${at}.${dial}`, { least: -1000, most: 1000 }); }
  return out;
}

/** Which picture a paint shows: one by its name, or the one a dial has come to. A name is all a model says of a picture: the file it is, is for whoever draws. */
function pictureOf(f, raw, at, dials) {
  const own = typeof raw === 'string' ? { of: [raw] } : raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? f.object(raw, at, PICTURE) : {};
  if (!own) return null;
  if (!Array.isArray(own.of) || !own.of.length || own.of.length > MODEL_LIMITS.pictures) return f.say(at, `must be a picture's name, or {of: 1 to ${MODEL_LIMITS.pictures} names, by, rate}`);
  const by = optional(own.by, 'time', (v) => wordOf(f, v, `${at}.by`));
  if (by && !dials(by)) f.say(`${at}.by`, `"${by}" is not a dial of this model: use one, or 'time'`);
  return { of: Array.from(own.of, (v, i) => wordOf(f, v, typeof raw === 'string' ? at : `${at}.of[${i}]`)), by, rate: optional(own.rate, 1, (v) => f.number(v, `${at}.rate`, { least: 0, above: true, most: 1000 })) };
}

/** The paints by name. A paint is a colour and how light takes to it: `glow` is light of its own, `show` below 1 is see-through, `glass` bends what is behind it, `soft` lets light in as skin and wax do, `fuzz` catches it at the edge as cloth and velvet do, `fur` grows on a skin. A `picture` takes the colour's place, and white shows where it is clear unless a colour is given. */
export function paintsFrom(f, raw, at, dials) {
  if (raw === undefined) return {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return f.say(at, "must be paints by name, such as {gold: {colour: '#fbb655', metal: 0.8}}") ?? {};
  const entries = Object.entries(raw), out = {};
  if (entries.length > MODEL_LIMITS.paints) f.say(at, `has ${entries.length}, and ${MODEL_LIMITS.paints} is the most`);
  for (const [key, value] of entries.slice(0, MODEL_LIMITS.paints)) {
    const here = `${at}.${key.slice(0, 48)}`, name = wordOf(f, key, here), own = f.object(typeof value === 'string' ? { colour: value } : value, here, PAINT);
    if (!name || !own) continue;
    if (own.picture !== undefined && own.pattern !== undefined) f.say(`${here}.pattern`, 'is given with a picture: a surface has one or the other');
    out[name] = { colour: own.picture !== undefined && own.colour === undefined ? '#ffffff' : colourOf(f, own.colour, `${here}.colour`), metal: optional(own.metal, 0, (v) => f.number(v, `${here}.metal`, share)), rough: optional(own.rough, 0.45, (v) => f.number(v, `${here}.rough`, share)),
      glow: optional(own.glow, 0, (v) => f.number(v, `${here}.glow`, { least: 0, most: 1000 })), show: optional(own.show, 1, (v) => f.number(v, `${here}.show`, share)), glass: optional(own.glass, false, (v) => (typeof v === 'boolean' ? v : f.say(`${here}.glass`, 'must be true or false'))),
      pattern: optional(own.pattern, null, (v) => patternOf(f, v, `${here}.pattern`)), lit: optional(own.lit, null, (v) => litOf(f, v, `${here}.lit`, dials)), picture: optional(own.picture, null, (v) => pictureOf(f, v, `${here}.picture`, dials)),
      soft: optional(own.soft, 0, (v) => f.number(v, `${here}.soft`, share)), fuzz: optional(own.fuzz, 0, (v) => f.number(v, `${here}.fuzz`, share)), fur: optional(own.fur, null, (v) => furFrom(f, v, `${here}.fur`)) };
  }
  return out;
}

const pointsOf = (f, v, at, wide, words) => {
  if (!Array.isArray(v) || v.length < 2 || v.length > MODEL_LIMITS.points) return f.say(at, `must be a list of 2 to ${MODEL_LIMITS.points} ${words}`);
  const out = v.map((p, i) => f.numbers(p, `${at}[${i}]`, wide, {}, words));
  return out.includes(null) ? null : out;
};

/** An outline that ends where it began has a hole down its middle, and any other is closed there (skin/round.js). WHY it is made to end there exactly: worked out by an author with sines, it ends a rounding beside it, and a hoop was a plate. */
const endedOn = (line) => { const first = line?.[0], last = line?.at(-1), near = line && Math.max(...line.flat().map(Math.abs)) * 1e-9; return line && first.every((v, k) => Math.abs(v - last[k]) <= near) ? [...line.slice(0, -1), [...first]] : line; };

/** The shape's own numbers, read. */
function shapeOf(f, kind, own, at) {
  const v = own[kind], here = `${at}.${kind}`;
  if (kind === 'cloth') return clothFrom(f, own, at);
  if (kind === 'box') { const size = f.numbers(v, here, 3, above, 'three sizes [width, height, depth], above 0'); return size && { size, round: optional(own.round, 0, (r) => f.number(r, `${at}.round`, { least: 0 })) }; }
  if (kind === 'ball') { const r = typeof v === 'number' ? [v, v, v] : v, size = f.numbers(r, here, 3, above, 'a radius, or three'); return size && { size }; }
  if (kind === 'sheet') { const size = f.numbers(v, here, 2, above, 'two sizes [width, height], above 0'); return size && { size, round: optional(own.round, 0, (r) => f.number(r, `${at}.round`, { least: 0 })) }; }
  if (kind === 'ring') return { r: f.number(v, here, above), thick: f.number(own.thick, `${at}.thick`, above) };
  if (kind === 'turned') return { outline: endedOn(pointsOf(f, v, here, 2, 'points [radius, y]')), sides: optional(own.sides, 48, (n) => f.number(n, `${at}.sides`, { least: 3, most: 128 })) };
  if (kind === 'text') return { text: typeof v === 'string' && v.length <= MODEL_LIMITS.text ? v : f.say(here, `must be text, at most ${MODEL_LIMITS.text} characters`), size: f.number(own.size, `${at}.size`, above), align: optional(own.align, 'middle', (a) => (ALIGN.includes(a) ? a : f.say(`${at}.align`, `must be ${ALIGN.join(', ')}`))), font: optional(own.font, 'plain', (n) => (FONTS.includes(n) ? n : f.say(`${at}.font`, `must be ${FONTS.join(' or ')}`))) };
  const flat = Array.isArray(own.thick), thick = flat ? f.numbers(own.thick, `${at}.thick`, 2, above, 'a number, or two [across, up]') : f.number(own.thick, `${at}.thick`, above);
  if (flat && kind === 'bar') return f.say(`${at}.thick`, 'must be one number: a flat strip is a pipe');
  const points = pointsOf(f, v, here, 3, 'points [x, y, z]');
  return kind === 'bar' && points && points.length !== 2 ? f.say(here, 'must run between two points: more is a pipe') : { points, thick };
}

/** A ball of nothing in a part, `r` across from its middle outwards; `edge` is the paint of its rim, `wide` of it. */
function holeOf(f, raw, at, paints) {
  const own = f.object(raw, at, HOLE);
  if (!own) return null;
  const edge = own.edge === undefined ? null : typeof own.edge === 'string' && Object.hasOwn(paints, own.edge) ? own.edge : f.say(`${at}.edge`, `"${String(own.edge).slice(0, 48)}" is not one of the model's paints`);
  if (edge && paints[edge].picture) f.say(`${at}.edge`, `"${edge}" is a picture, and a rim is a colour: name a paint with no picture`);
  if ((own.edge === undefined) !== (own.wide === undefined)) f.say(at, 'has a rim when it has both an edge (a paint) and how wide it is');
  return { at: optional(own.at, [0, 0, 0], (v) => pointOf(f, v, `${at}.at`)), r: f.number(own.r, `${at}.r`, { least: 0 }), edge, wide: optional(own.wide, 0, (v) => f.number(v, `${at}.wide`, above)) };
}

/** A move by a dial: as it goes `from` … `to`, the part goes from how it is written to this. */
function moveOf(f, raw, at, dials, holed, melted) {
  const own = f.object(raw, at, MOVE);
  if (!own) return null;
  const by = wordOf(f, own.by, `${at}.by`), from = optional(own.from, 0, (v) => f.number(v, `${at}.from`)), to = optional(own.to, 1, (v) => f.number(v, `${at}.to`));
  if (by && !dials(by)) f.say(`${at}.by`, `"${by}" is not a dial of this model: give it one in \`dials\`, or use one a body has (${SIGNALS.join(', ')})`);
  if (own.hole !== undefined && !holed) f.say(`${at}.hole`, 'moves a hole the part does not have: give it one, {r: 0} for none yet');
  if (own.show !== undefined && melted) f.say(`${at}.show`, 'is of the whole skin: write it there');
  if (from === to) f.say(`${at}.to`, 'is the same as its from: a dial has to go somewhere');
  return { by, from, to, at: optional(own.at, null, (v) => pointOf(f, v, `${at}.at`)), turn: optional(own.turn, null, (v) => f.numbers(v, `${at}.turn`, 3, {}, 'three turns [x, y, z] in degrees')), grow: optional(own.grow, null, (v) => growOf(f, v, `${at}.grow`)), show: optional(own.show, null, (v) => f.number(v, `${at}.show`, { least: -1, most: 1 })), hole: optional(own.hole, null, (v) => f.number(v, `${at}.hole`, { least: 0 })) };
}

/** Dials every body has, set by its acting: seconds, how far the mouth is open, the lids, the smile, where the eyes look and how open each hand is. */
export const SIGNALS = Object.freeze(['time', 'talk', 'lids', 'smile', 'look x', 'look y', 'hand left', 'hand right', 'shown', 'glow']);

/** A list of parts read into `f`: plain data, every default filled in. */
export function partsFrom(f, raw, at, { paints, dials, holed = false, melted = false }, deep = 0, count = { n: 0 }) {
  if (!Array.isArray(raw)) return f.say(at, 'must be a list of parts') ?? [];
  if (deep > MODEL_LIMITS.deep) return f.say(at, `is more than ${MODEL_LIMITS.deep} groups deep`) ?? [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const here = `${at}[${i}]`;
    if (++count.n > MODEL_LIMITS.listed) { f.say(here, `is part ${count.n}, and ${MODEL_LIMITS.listed} written is the most: use repeat`); return out; }
    const own = f.object(raw[i], here, PART);
    if (!own) continue;
    const kinds = SHAPES.filter((k) => own[k] !== undefined);
    if (kinds.length !== 1) { f.say(here, `must be exactly one of ${SHAPES.join(', ')}${kinds.length ? `, not ${kinds.join(' and ')}` : ''}`); continue; }
    const [kind] = kinds, group = kind === 'parts' || kind === 'skin';
    if (melted && !SKIN_SHAPES.includes(kind)) { f.say(here, `is ${kind === 'skin' ? 'a skin in a skin' : `a ${kind}`}, and a skin is melted from ${SKIN_SHAPES.slice(0, -1).join(', ')} and groups of them: put it beside the skin`); continue; }
    for (const key of ['show', 'hole']) if (melted && own[key] !== undefined) f.say(`${here}.${key}`, 'is of the whole skin: write it there');
    if (own.melt !== undefined && !melted && kind !== 'skin') f.say(`${here}.melt`, 'is how far a part of a skin melts into the rest, and this is not in one');
    if (own.melt !== undefined && melted && group) f.say(`${here}.melt`, 'is of one shape, and this is a group: write it on the shapes in it');
    const part = { kind, at: optional(own.at, [0, 0, 0], (v) => pointOf(f, v, `${here}.at`)), turn: optional(own.turn, [0, 0, 0], (v) => f.numbers(v, `${here}.turn`, 3, {}, 'three turns [x, y, z] in degrees')), grow: optional(own.grow, [1, 1, 1], (v) => growOf(f, v, `${here}.grow`)),
      show: optional(own.show, 1, (v) => f.number(v, `${here}.show`, share)), name: optional(own.name, null, (v) => wordOf(f, v, `${here}.name`)), moves: optional(own.moves, [], (v) => (Array.isArray(v) && v.length <= 32 ? v.map((m, j) => moveOf(f, m, `${here}.moves[${j}]`, dials, own.hole !== undefined, melted)).filter(Boolean) : f.say(`${here}.moves`, 'must be a list of at most 32 moves') ?? [])), hole: optional(own.hole, null, (v) => (holed ? f.say(`${here}.hole`, 'is in a group that has a hole already: one part has one hole') : holeOf(f, v, `${here}.hole`, paints))), loose: optional(own.loose, null, (v) => (v === false ? null : looseFrom(f, v, `${here}.loose`, kind))), repeat: null };
    if (own.repeat !== undefined) {
      const r = f.object(own.repeat, `${here}.repeat`, REPEAT);
      if (r) part.repeat = { count: f.number(r.count, `${here}.repeat.count`, { least: 1, most: MODEL_LIMITS.copies }), step: optional(r.step, [0, 0, 0], (v) => pointOf(f, v, `${here}.repeat.step`)), turn: optional(r.turn, [0, 0, 0], (v) => f.numbers(v, `${here}.repeat.turn`, 3, {}, 'three turns [x, y, z] in degrees')) };
      if (r && !Number.isInteger(r.count)) f.say(`${here}.repeat.count`, 'must be a whole number');
    }
    if (group) part.parts = partsFrom(f, own[kind], `${here}.${kind}`, { paints, dials, holed: holed || own.hole !== undefined, melted: melted || kind === 'skin' }, deep + 1, count);
    if (kind === 'skin') Object.assign(part, skinFrom(f, own, here));
    else if (melted && !group && own.melt !== undefined) part.melt = f.number(own.melt, `${here}.melt`, { least: 0 });
    if (!group) {
      part.paint = typeof own.paint === 'string' && Object.hasOwn(paints, own.paint) ? own.paint : f.say(`${here}.paint`, own.paint === undefined ? 'is missing: name one of the model\'s paints' : `"${String(own.paint).slice(0, 48)}" is not one of the model's paints`);
      if (part.paint && kind !== 'sheet' && paints[part.paint].picture) f.say(`${here}.paint`, `"${part.paint}" is a picture, and a picture goes on a sheet: {sheet: [width, height], paint: '${part.paint}'}`);
      if (part.paint && !melted && paints[part.paint].fur) f.say(`${here}.paint`, `"${part.paint}" has fur, and fur grows on a skin: {skin: [ … ]}`);
      if (part.paint && melted && unfitForSkin(paints[part.paint])) f.say(`${here}.paint`, `"${part.paint}" is ${unfitForSkin(paints[part.paint])}, and a skin's paints are colours that run into one another: put what has it beside the skin`);
      Object.assign(part, shapeOf(f, kind, own, here) ?? {});
      if (melted && part.outline?.some(([r]) => r < 0)) f.say(`${here}.turned`, 'goes across its own middle: in a skin a radius is 0 or more');
    }
    out.push(part);
  }
  return out;
}
