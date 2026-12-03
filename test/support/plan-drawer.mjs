// A tiny reference drawer for the planners' tests: a plan drawn as plain boxes, the way a kit would draw it from
// choreographyAt, sampled at `fps` — written here, apart from the library's own still record, so the property that a
// clean plan passes every round-1 critic tests the planners against the critics, not against themselves.
import { choreographyAt } from '../../choreography.js';

const toFrame = ([x0, y0, x1, y1], { z, tx, ty }) => [x0 * z + tx, y0 * z + ty, x1 * z + tx, y1 * z + ty];
/** A digest of a mark's content: 1–128 visible letters (FNV-1a, written out here). */
function digest(text) { let h = 0x811c9dc5; for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return `d${h.toString(16)}`; }

export function drawPlan(plan, kit, { fps = 30, from = 0, to } = {}) {
  const end = to ?? Math.max(1, ...plan.movers.map((m) => m.still + 1), ...plan.callouts.map((c) => (c.gone ?? c.whole) + 1));
  const frames = [];
  for (let k = Math.ceil(from * fps); k / fps <= end + 1e-9; k += 1) {
    const t = Number((k / fps).toFixed(6)), s = choreographyAt(plan, t), v = s.view, marks = [];
    for (const r of plan.routes) {
      const pts = r.points.map(([x, y]) => [x * v.z + v.tx, y * v.z + v.ty]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      marks.push({ id: r.id, owner: null, role: 'route', box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], alpha: 1, kind: 'path', sig: digest(r.id) });
      // a plug is drawn in the world (it scales with the camera, as the route does)
      for (const [i, p] of [r.points[0], r.points.at(-1)].entries()) marks.push({ id: `${r.id} plug ${i}`, owner: r.id, role: 'part', box: toFrame([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3], v), alpha: 1, kind: 'path', sig: 'plug' });
    }
    for (const [id, th] of Object.entries(kit.things)) marks.push({ id, owner: th.owner ?? null, role: th.role, box: toFrame(th.box, v), alpha: 1, kind: 'path', sig: digest(id) });
    for (const p of s.pieces) marks.push({ id: p.id, owner: null, role: p.role, box: toFrame(p.box, v), alpha: p.alpha, kind: 'path', sig: digest(p.id) });
    for (const l of s.labels) marks.push({ id: l.id, owner: l.owner, role: l.role, box: toFrame(l.box, v), alpha: l.alpha, kind: 'text', sig: digest(`${l.text}|${Math.round(l.struck * 100)}`) });
    for (const sp of s.spots) marks.push({ id: `veil ${sp.on}`, owner: null, role: 'ground', box: [0, 0, 1600, 900], alpha: sp.w * (1 - sp.share), kind: 'path', sig: 'veil' });
    frames.push({ t, view: { z: v.z, tx: v.tx, ty: v.ty }, marks });
  }
  return frames;
}
