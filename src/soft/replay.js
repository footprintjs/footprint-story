/**
 * What can only be worked out step by step, read at any moment: a cloth, a tail that swings.
 *
 * `begin()` gives the state at step 0 and `step(state, k)` moves it from step k - 1 to k. The state as it was is kept once every
 * `every` steps, so a moment asked for out of turn is worked out from the last one kept and not from the start, and the same
 * moment is the same however it was come to. A long film would keep too many: past `most`, every other one is let go.
 */
export function replayed({ begin, step, copy, every: first = 60, most = 120, near = 64 }) {
  const kept = [], recent = new Map();
  let last = null, every = first;
  const keep = (state) => {
    kept.push(state);
    if (kept.length > most) { for (let i = 1; i * 2 < kept.length; i++) kept[i] = kept[i * 2]; kept.length = Math.ceil(kept.length / 2); every *= 2; }
  };
  const stateAt = (k) => {
    if (recent.has(k)) return recent.get(k);
    if (!kept.length) { const first = begin(); kept.push(copy(first)); last = { k: 0, state: first }; }
    const back = Math.min(kept.length - 1, Math.floor(k / every));
    if (last.k > k || last.k < back * every) last = { k: back * every, state: copy(kept[back]) };
    while (last.k < k) { last.k += 1; step(last.state, last.k); if (last.k === kept.length * every) keep(copy(last.state)); }
    const own = copy(last.state);
    recent.set(k, own);
    if (recent.size > near) recent.delete(recent.keys().next().value);
    return own;
  };
  /** The two states a moment is between, and how far it is from the first: `at` is counted in steps. */
  return (at) => { const k = Math.max(0, Math.floor(at + 1e-9)), u = Math.max(0, at - k); return u < 1e-6 ? [stateAt(k), null, 0] : [stateAt(k), stateAt(k + 1), u]; };
}
