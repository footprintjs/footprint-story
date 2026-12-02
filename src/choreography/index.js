/**
 * A box index: which of a list of boxes overlap a box, found by sorting once, not by testing every pair — a drawn record
 * is a kit's input, and a frame of thousands of labels must not turn a check into hours.
 *
 *   const ix = boxIndex(items, (item) => item.box, count?)
 *   ix.meeting(box)   the items whose box overlaps `box` by some area (more than nothing on both axes)
 *
 * Items are sorted by their low edge on each axis (once, on first use). A query binary-searches each axis for the slice
 * of items that could reach `box` there — low edge within the longest item's length below `box`'s low edge, and under
 * its high edge — and walks the shorter slice, so a row of labels is searched across and a column down. `count` (a
 * test's counter) is called once per item a query compares: a query costs log n plus the shorter slice, and a frame's
 * pairs cost n log n plus the items near each — all of n² only when every box lies over every other, and then each of
 * those pairs is a finding.
 */
export function boxIndex(items, boxOf, count = undefined) {
  const sorted = [null, null], longest = [0, 0];
  const byAxis = (axis) => {
    if (!sorted[axis]) {
      sorted[axis] = items.map((item) => ({ item, box: boxOf(item) })).sort((a, b) => a.box[axis] - b.box[axis]);
      for (const { box } of sorted[axis]) longest[axis] = Math.max(longest[axis], box[axis + 2] - box[axis]);
    }
    return sorted[axis];
  };
  /** The first index of `list` whose low edge on `axis` is above `v` (with `strict`) or at least `v`. */
  const first = (list, axis, v, strict) => {
    let a = 0, b = list.length;
    while (a < b) { const mid = (a + b) >> 1; if (strict ? list[mid].box[axis] <= v : list[mid].box[axis] < v) a = mid + 1; else b = mid; }
    return a;
  };
  const slice = (box, axis) => { const list = byAxis(axis); return [list, first(list, axis, box[axis] - longest[axis], true), first(list, axis, box[axis + 2], false)]; };
  const meets = (it, box) => Math.min(it[2], box[2]) - Math.max(it[0], box[0]) > 0 && Math.min(it[3], box[3]) - Math.max(it[1], box[1]) > 0;
  return {
    meeting(box) {
      const x = slice(box, 0), y = slice(box, 1), [list, from, to] = x[2] - x[1] <= y[2] - y[1] ? x : y, out = [];
      for (let i = from; i < to; i += 1) { if (count) count(); if (meets(list[i].box, box)) out.push(list[i].item); }
      return out;
    },
  };
}
