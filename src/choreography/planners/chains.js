/**
 * Chains of routes: how a go reaches its stop (design §9, rulings on review).
 *
 *   routeGraph(routes, centres)   → a graph of the stops: each route an edge both ways, unless it says `oneWay`
 *   chainBetween(graph, from, to) → [{route, reverse}, …] (the routes in order, each ridden forward or back), [] when
 *                                   from is to, or null when no chain joins them
 *
 * The chain taken: the fewest routes; on a tie, the shorter sum of stop-to-stop centre distances; then the chain whose
 * routes come first in the intent (compared route by route). WHY this order: a trip that changes route least reads as one
 * trip; distance next, because a go's least time is read from it; the intent's order last, so the same intent always
 * takes the same chain (rule 6). Found by Dijkstra over (routes, distance, order), each source's tree remembered, so a
 * film of thousands of goes searches each stop once.
 */

/** A binary heap of [key, value] pairs, the least key first (`less` compares keys). */
function heap(less) {
  const a = [];
  const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (!less(a[i][0], a[p][0])) break; [a[i], a[p]] = [a[p], a[i]]; i = p; } };
  const down = (i) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < a.length && less(a[l][0], a[m][0])) m = l;
      if (r < a.length && less(a[r][0], a[m][0])) m = r;
      if (m === i) return;
      [a[i], a[m]] = [a[m], a[i]]; i = m;
    }
  };
  return { push(k, v) { a.push([k, v]); up(a.length - 1); }, pop() { const top = a[0], last = a.pop(); if (a.length) { a[0] = last; down(0); } return top; }, get size() { return a.length; } };
}

/** Whether cost a comes before cost b: fewer routes, then less distance, then the earlier routes, route by route. */
function before(a, b) {
  if (a.legs !== b.legs) return a.legs < b.legs;
  if (Math.abs(a.dist - b.dist) > 1e-9) return a.dist < b.dist;
  for (let i = 0; i < Math.min(a.seq.length, b.seq.length); i += 1) if (a.seq[i] !== b.seq[i]) return a.seq[i] < b.seq[i];
  return a.seq.length < b.seq.length;
}

/** routes: [{id, from: {stop}, to: {stop}, oneWay}] in intent order; centres: Map(stop → [x, y]). */
export function routeGraph(routes, centres) {
  const out = new Map();
  const add = (a, b, edge) => (out.get(a) ?? out.set(a, []).get(a)).push({ to: b, ...edge });
  routes.forEach((r, index) => {
    const [ca, cb] = [centres.get(r.from.stop), centres.get(r.to.stop)], dist = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    add(r.from.stop, r.to.stop, { route: r.id, reverse: false, index, dist });
    if (!r.oneWay) add(r.to.stop, r.from.stop, { route: r.id, reverse: true, index, dist });
  });
  return { out, trees: new Map() };
}

/** Each stop's best chain from `source` (see the module's header), remembered on the graph. */
function treeOf(graph, source) {
  if (graph.trees.has(source)) return graph.trees.get(source);
  const best = new Map([[source, { legs: 0, dist: 0, seq: [], path: [] }]]), q = heap(before), done = new Set();
  q.push(best.get(source), source);
  while (q.size) {
    const [cost, at] = q.pop();
    if (done.has(at) || cost !== best.get(at)) continue;
    done.add(at);
    for (const e of graph.out.get(at) ?? []) {
      const next = { legs: cost.legs + 1, dist: cost.dist + e.dist, seq: [...cost.seq, e.index], path: [...cost.path, { route: e.route, reverse: e.reverse }] };
      const was = best.get(e.to);
      if (!done.has(e.to) && (!was || before(next, was))) { best.set(e.to, next); q.push(next, e.to); }
    }
  }
  graph.trees.set(source, best);
  return best;
}

export function chainBetween(graph, from, to) {
  if (from === to) return [];
  const got = treeOf(graph, from).get(to);
  return got ? got.path : null;
}
