// Small kits and intents for the planners' case rows: a row of stops `s0 … s(n-1)` 420 px apart, each 120 px square with
// an `in` port on its left and an `out` port on its right, a hero 140 × 84, and whatever a row adds.
export function rowKit({ n = 2, gap = 420, y = 300, hero = [140, 84], extra = {}, measured = {}, pieces = {} } = {}) {
  const things = {};
  for (let i = 0; i < n; i += 1) { const x = 120 + i * gap; things[`s${i}`] = { role: 'stop', box: [x, y, x + 120, y + 120], ports: { in: [x, y + 60], out: [x + 120, y + 60] } }; }
  return { things: { ...things, ...extra }, pieces: { hero: { role: 'hero', size: hero }, ...pieces }, measured };
}
export const chain = (n) => Array.from({ length: n - 1 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` }));
export function rowIntent({ n = 2, beats = [], labels = [], pieces = [{ id: 'hero', starts: 's0' }], routes = chain(n), ...rest } = {}) {
  return { pieces, routes, labels, beats, ...rest };
}
