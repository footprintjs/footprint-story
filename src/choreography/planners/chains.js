/**
 * Chains of routes: how a go reaches its stop (design §9, rulings on review).
 *
 *   routeGraph(routes, centres, tick?) → a graph of the stops: each route an edge both ways, unless it says `oneWay`
 *   chainBetween(graph, from, to)      → [{route, reverse}, …] (the routes in order, each ridden forward or back), [] when
 *                                        from is to, or null when no chain joins them
 *   graph.kept()                       how many tree entries the graph holds now (a test's measure of its memory)
 *
 * The chain taken: the fewest routes; on a tie, the shorter sum of stop-to-stop centre distances; then the chain whose
 * routes come first in the intent, compared route by route. WHY this order: a trip that changes route least reads as one
 * trip; distance next, because a go's least time is read from it; the intent's order last, so the same intent always
 * takes the same chain (rule 6).
 *
 * WHY layers and one parent a stop (0.44.0, fixed in review: a tree that kept every stop's whole path ran out of memory at
 * 800 stops in a chain): the fewest routes is a breadth-first layer, so each stop is settled in its layer from the stops of
 * the layer before. Each keeps one parent edge, its distance and a rank: its place among its layer by the order of its
 * chain (parent's rank, then the edge's place in the intent) — which IS the chains' order route by route, because two
 * chains of one length compare first on all but their last route (the parents' chains) and then on the last. So a tree is
 * three numbers a stop, built in time linear in the routes (plus one sort a layer), a path walked back on demand, and at
 * most MOST_TREES trees are kept (the least recently used goes first).
 */
const MOST_TREES = 16;

/** routes: [{id, from: {stop}, to: {stop}, oneWay}] in intent order; centres: Map(stop → [x, y]); tick: a test's step counter. */
export function routeGraph(routes, centres, tick = undefined) {
  const out = new Map();
  const add = (a, b, edge) => (out.get(a) ?? out.set(a, []).get(a)).push({ to: b, ...edge });
  routes.forEach((r, index) => {
    const [ca, cb] = [centres.get(r.from.stop), centres.get(r.to.stop)], dist = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    add(r.from.stop, r.to.stop, { route: r.id, reverse: false, index, dist });
    if (!r.oneWay) add(r.to.stop, r.from.stop, { route: r.id, reverse: true, index, dist });
  });
  const trees = new Map();
  return { out, trees, tick, kept: () => [...trees.values()].reduce((n, t) => n + t.size, 0) };
}

/** The tree from `source`: Map(stop → {parent, edge, dist, rank}) (see the module's header). */
function treeOf(graph, source) {
  const cached = graph.trees.get(source);
  if (cached) { graph.trees.delete(source); graph.trees.set(source, cached); return cached; }   // most recently used last
  const tree = new Map([[source, { parent: null, edge: null, dist: 0, rank: 0 }]]);
  let layer = [source];
  while (layer.length) {
    const next = new Map();
    for (const at of layer) {
      const here = tree.get(at);
      for (const e of graph.out.get(at) ?? []) {
        if (graph.tick) graph.tick();
        if (tree.has(e.to)) continue;   // settled in an earlier layer: a chain of fewer routes
        const cand = { parent: at, edge: e, dist: here.dist + e.dist, key: [here.rank, e.index] }, was = next.get(e.to);
        const better = !was || cand.dist < was.dist - 1e-9 || (Math.abs(cand.dist - was.dist) <= 1e-9 && (cand.key[0] < was.key[0] || (cand.key[0] === was.key[0] && cand.key[1] < was.key[1])));
        if (better) next.set(e.to, cand);
      }
    }
    // this layer's ranks: the order of its chains, route by route (the parents' order, then the last route's place)
    const ordered = [...next.entries()].sort(([, a], [, b]) => a.key[0] - b.key[0] || a.key[1] - b.key[1]);
    ordered.forEach(([stop, c], rank) => tree.set(stop, { parent: c.parent, edge: c.edge, dist: c.dist, rank }));
    layer = ordered.map(([stop]) => stop);
  }
  graph.trees.set(source, tree);
  if (graph.trees.size > MOST_TREES) graph.trees.delete(graph.trees.keys().next().value);
  return tree;
}

export function chainBetween(graph, from, to) {
  if (from === to) return [];
  const tree = treeOf(graph, from);
  if (!tree.has(to)) return null;
  const path = [];
  for (let at = to; at !== from; at = tree.get(at).parent) { const { edge } = tree.get(at); path.push({ route: edge.route, reverse: edge.reverse }); }
  return path.reverse();
}
