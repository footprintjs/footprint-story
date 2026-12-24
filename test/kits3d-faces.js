// A person's face as it is drawn: how far in front of its skin the brows, the lips and the tears are. For the tests.
import { bentBy, buildScene3d, drawScene3d, planScene3d } from '../scene3d.js';
import { placeOf } from '../src/model3d/nodes.js';

/** Straight ahead and still, the dials where `set` has them. */
export function drawnFace(model, set) {
  const models = { p: model }, plan = planScene3d({ seconds: 1, models, cast: [{ name: 'ana', model: 'p', idle: 0, set }], acts: [{ who: 'ana', at: 0, look: 'ahead' }], shots: [{ at: 0, on: 'ana' }] });
  const built = buildScene3d(plan, models), drawn = drawScene3d(built, 0.9);
  return built.objects.filter((o) => o.solids[0].kind === 'skin' && drawn.at[o.name]).map((o) => ({ paints: o.solids[0].paints.map((p) => p.split('/').at(-1)), points: bentBy(o.solids[0], drawn.at[o.name]), faces: o.solids[0].faces }));
}
export const skinOf = (skins, paint) => skins.find((s) => s.paints.includes(paint));

const STEP = 0.01, corner = (points, i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
/** `front(x, y)`: the z where one coming from the front meets that skin; null beside it. */
export function frontOfDrawn({ points, faces }) {
  const squares = new Map();
  for (let f = 0; f < faces.length; f += 4) for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]].map((t) => t.map((k) => corner(points, faces[f + k])))) {
    const [i0, i1, j0, j1] = [0, 1].flatMap((k) => [Math.min(a[k], b[k], c[k]), Math.max(a[k], b[k], c[k])].map((v) => Math.floor(v / STEP)));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = `${i} ${j}`; if (!squares.has(key)) squares.set(key, []); squares.get(key).push([a, b, c]); }
  }
  return (x, y) => (squares.get(`${Math.floor(x / STEP)} ${Math.floor(y / STEP)}`) ?? []).reduce((most, [a, b, c]) => {
    const all = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(all) < 1e-14) return most;
    const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / all, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / all;
    if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) return most;
    const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]); return most === null || z > most ? z : most;
  }, null);
}
/** How far what lies on the face stands out of it, across its length: {least, most}, in metres. Seen from the front, column by column, its most forward point there. */
export function standsOut(skin, front, columns = 14) {
  const { points } = skin; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < points.length; i += 3) { lo = Math.min(lo, points[i]); hi = Math.max(hi, points[i]); }
  const best = Array(columns).fill(null);
  for (let i = 0; i < points.length; i += 3) { const z = front(points[i], points[i + 1]), k = Math.min(columns - 1, Math.floor((points[i] - lo) / (hi - lo) * columns)); if (z !== null) best[k] = Math.max(best[k] ?? -Infinity, points[i + 2] - z); }
  const all = best.filter((v) => v !== null); return { least: Math.min(...all), most: Math.max(...all) };
}

const middle = (m, own) => [0, 1, 2].map((r) => m[r] * own[9] + m[3 + r] * own[10] + m[6 + r] * own[11] + m[9 + r]), long = (v) => Math.hypot(...v);
/**
 * What is wet on the cheeks of a drawn frame and can be seen: [{drop, side, down, high, shown, at}], `down` how far under the eye it is as the head sees it, in metres, and `high` its own height.
 */
export function tearsIn(built, drawn) {
  const own = (o) => o.paint.split('/').at(-1), eyes = built.objects.filter((o) => own(o) === 'white').map((o) => ({ at: middle(drawn.at[o.name], o.solids[0].m), up: drawn.at[o.name].slice(3, 6) }));
  return built.objects.filter((o) => own(o) === 'streak' || (own(o) === 'wet' && Math.abs(o.solids[0].m[4] - 0.55) < 1e-9)).flatMap((o) => {
    const m = drawn.at[o.name], shown = m ? drawn.shown[o.name] ?? 1 : 0, high = m ? 2 * o.solids[0].m[4] * long(m.slice(3, 6)) : 0;
    if (!shown || high < 0.001) return [];
    const at = middle(m, o.solids[0].m), eye = eyes.reduce((a, b) => (long(a.at.map((v, i) => v - at[i])) < long(b.at.map((v, i) => v - at[i])) ? a : b));
    return [{ drop: own(o) === 'wet', side: eyes.indexOf(eye), down: eye.at.reduce((sum, v, i) => sum + (v - at[i]) * eye.up[i], 0) / long(eye.up), high, shown, at }];
  });
}

/** A model's own parts with its dials and the body's signals set, nothing else moving: `spot(paint, set, k)` is the k-th such shape there, {at, turned, big}: its middle in centimetres, its own three ways, and how big each is. */
export function spotsOf(model) {
  const place = (i, set) => { const m = placeOf(model.nodes, i, { ...model.dials, lids: 1, ...set }), ways = [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)], big = ways.map(long); return { at: m.slice(9), turned: ways.map((w, i2) => w.map((v) => v / (big[i2] || 1))), big }; };
  const shapes = (paint) => model.solids.filter((s) => (s.paint ?? s.paints?.[0]) === paint);
  return { place, spot: (paint, set = {}, k = 0) => place(shapes(paint)[k].node, set), named: (name, set = {}) => place(model.nodes.findIndex((n) => n.name === name), set),
    /** The balls that are one skin, such as a lip: how many it has comes from the nodes under it. */
    row: (paint, set = {}, k = 0) => { const top = shapes(paint)[k].node; return model.nodes.flatMap((n, i) => (n.parent === top ? [place(i, set)] : [])); } };
}
