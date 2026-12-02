// Random drawn records for the choreography properties (fast-check): a handful of marks of every role, some owned,
// each with its own little life — a flight, a fade, a change of content, an entrance — over frames sampled at one of
// three rates, under a camera that may push in. Plain data only.
import fc from 'fast-check';

const ROLES = ['hero', 'piece', 'stop', 'badge', 'device', 'route', 'part', 'label', 'keyword', 'legend', 'ground'];
const box = fc.tuple(fc.integer({ min: 40, max: 1400 }), fc.integer({ min: 40, max: 700 }), fc.integer({ min: 4, max: 200 }), fc.integer({ min: 4, max: 160 })).map(([x, y, w, h]) => [x, y, x + w, y + h]);
const life = fc.record({
  id: fc.constantFrom('hero', 'p1', 's1', 's2', 'b1', 'd1', 'L1', 'L2', 'K', 'r1', 'plug-a', 'g'),
  role: fc.constantFrom(...ROLES),
  box,
  alpha: fc.constantFrom(1, 0.8, 0.5, 0.07),
  owner: fc.option(fc.constantFrom('hero', 's1', 'r1'), { nil: null }),
  // a flight: [start, end] as shares of the record, and how far
  flight: fc.option(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: -300, max: 300 })), { nil: null }),
  fade: fc.option(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.constantFrom(0, 0.3, 1)), { nil: null }),
  sigAt: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: null }),
  shown: fc.tuple(fc.double({ min: 0, max: 0.4, noNaN: true }), fc.double({ min: 0.6, max: 1, noNaN: true })),
});

/** A drawn record: 2 to 40 frames; `still` keeps every frame the same (no change at all). */
export const recordArb = ({ still = false } = {}) => fc.record({
  lives: fc.uniqueArray(life, { minLength: 1, maxLength: 8, selector: (l) => l.id }),
  frames: fc.integer({ min: 2, max: 40 }),
  rate: fc.constantFrom(20, 30, 50),
  from: fc.integer({ min: 0, max: 120 }),
  push: still ? fc.constant(null) : fc.option(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.constantFrom(1.2, 0.8)), { nil: null }),
}).map(({ lives, frames, rate, from, push }) => {
  // owners as chains that end: an owner that would close a ring is dropped (a recording canvas nests owned(…) calls)
  const owner = new Map();
  for (const l of lives) {
    let at = l.owner;
    while (at !== null && at !== undefined && at !== l.id) at = owner.get(at);
    owner.set(l.id, at === l.id ? null : l.owner);
  }
  return Array.from({ length: frames }, (_, k) => {
    const u = frames > 1 ? k / (frames - 1) : 0, t = from + k / rate;
    const z = push && u > push[0] ? push[1] : 1, view = { z, tx: 800 - 800 * z, ty: 450 - 450 * z };
    const marks = lives.filter((l) => still || (u >= l.shown[0] && u <= l.shown[1])).map((l) => {
      let dx = 0, alpha = l.alpha, sig = `${l.id}-1`;
      if (!still && l.flight) { const [a, b, by] = l.flight, lo = Math.min(a, b), hi = Math.max(a, b); dx = u <= lo ? 0 : u >= hi ? by : by * (u - lo) / (hi - lo || 1); }
      if (!still && l.fade && u > l.fade[0]) alpha = l.fade[1];
      if (!still && l.sigAt !== null && u > l.sigAt) sig = `${l.id}-2`;
      const [x0, y0, x1, y1] = l.box, on = (x, y) => [x * z + view.tx, y * z + view.ty];
      const [fx0, fy0] = on(x0 + dx, y0), [fx1, fy1] = on(x1 + dx, y1);
      return { id: l.id, owner: owner.get(l.id), role: l.role, box: [fx0, fy0, fx1, fy1], alpha, kind: 'path', sig };
    });
    return { t, view, marks };
  });
});

/** A plan that names some of the record's marks: reactions, a group, planned rests, a route, key words, moments. */
export const planArb = fc.record({
  reactions: fc.array(fc.record({ of: fc.constantFrom('hero', 'p1'), mark: fc.constantFrom('b1', 'd1', 'L1'), because: fc.constant('it answers the landing') }), { maxLength: 2 }),
  groups: fc.constantFrom('(hero p1)', 'hero p1', '(s1 s2)'),
  plannedRests: fc.array(fc.record({ at: fc.integer({ min: 0, max: 125 }), why: fc.constant('a beat to read') }), { maxLength: 2 }),
  routes: fc.array(fc.record({ id: fc.constantFrom('r1', 'r2'), from: fc.constant('a.out'), to: fc.constant('b.in'),
    points: fc.array(fc.tuple(fc.integer({ min: 0, max: 1500 }), fc.integer({ min: 0, max: 800 })), { minLength: 2, maxLength: 5 }), width: fc.constantFrom(1, 2.5, 3, 4) }), { maxLength: 2 })
    .map((rs) => rs.filter((r, i) => rs.findIndex((x) => x.id === r.id) === i && Math.hypot(r.points.at(-1)[0] - r.points[0][0], r.points.at(-1)[1] - r.points[0][1]) > 0)),
  keywords: fc.constant([{ id: 'K', text: 'IT LANDS', rides: 'hero' }]),
  moments: fc.array(fc.record({ at: fc.integer({ min: 0, max: 60 }), until: fc.integer({ min: 60, max: 130 }), why: fc.constant('the close-up') }), { maxLength: 1 }),
  film: fc.constantFrom('overview', 'drill-down'),
}, { requiredKeys: [] });
