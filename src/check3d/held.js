/**
 * What holds each thing up. Things that touch hold each other, and a floor holds whatever reaches down to it; a group of them that
 * nothing holds is in the air. WHY groups: a mug on a book that floats is where it should be, and the book is not.
 */
import { boxRound, isAiry, middleSize } from './shapes.js';
import { boxesApart, fallOf, gapOf } from './meet.js';

/** How near is touching, as a share of how big a thing is; and how low a fall is a slip and not a thing meant to be in the air, as a share of its height; and how near something
 *  has to be to have been meant to hold it, as a share of how big it is. Ours. */
export const TOUCHES = 0.01, SLIP = 0.3, BESIDE = 0.15;

/** The things that do not touch the floor nor anything that is held: [{things: [names], fall, name, on, gap, by}], the thing of each with the least to fall
 *  and on what (null: the floor), and the nearest of what it does not touch, on any side. `touching` are the pairs known to go into each other. */
export function inTheAir(things, touching) {
  const names = [...things.keys()], round = new Map(names.map((n) => [n, boxRound(things.get(n))])), size = new Map(names.map((n) => [n, middleSize(round.get(n))]));
  const by = new Map(names.map((n) => [n, n])), root = (n) => { while (by.get(n) !== n) n = by.get(n); return n; }, near = new Map();
  const least = (a, b, most) => {
    let gap = most;
    for (const s of things.get(a)) { if (boxesApart(s.box, round.get(b)) >= gap) continue; for (const o of things.get(b)) if (boxesApart(s.box, o.box) < gap) { gap = Math.min(gap, gapOf(s, o)); if (gap === 0) return 0; } }
    return gap;
  };
  names.forEach((a, i) => { for (const b of names.slice(i + 1)) {
    if (root(a) === root(b)) continue;
    const close = TOUCHES * Math.min(size.get(a), size.get(b));
    if (touching.has(pairOf(a, b)) || least(a, b, close * 1.001) <= close) by.set(root(a), root(b));
  } });
  const held = new Set(names.filter((n) => round.get(n)[0][1] <= TOUCHES * size.get(n)).map(root)), groups = new Map();
  for (const n of names) if (!held.has(root(n)) && !isAiry(things.get(n))) groups.set(root(n), [...(groups.get(root(n)) ?? []), n]);
  return [...groups.values()].map((group) => {
    let best = { fall: Infinity, name: group[0], on: null }, next = { gap: Infinity, by: null, name: group[0] };
    for (const name of group) {
      const own = round.get(name);
      if (own[0][1] < best.fall) best = { fall: own[0][1], name, on: null };
      for (const other of names) {
        if (group.includes(other)) continue;
        for (const s of things.get(name)) for (const o of things.get(other)) {
          // a floor that is drawn is said by its name, though it is where the floor would be
          const fall = fallOf(s, o, best.fall * 1.001);
          if (fall < best.fall || (best.on === null && fall < best.fall * 1.001)) best = { fall: Math.min(fall, best.fall), name, on: other };
        }
        const reach = Math.min(next.gap, size.get(name) * BESIDE), gap = boxesApart(own, round.get(other)) < reach ? least(name, other, reach) : reach;
        if (gap < reach) next = { gap, by: other, name };
      }
    }
    const [lo, hi] = round.get(best.name);
    return { things: group, ...best, high: hi[1] - lo[1], foot: lo[1], next: next.by === null ? null : next };
  });
}
export const pairOf = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
