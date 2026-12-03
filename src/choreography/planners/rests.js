/**
 * `rest` (design §4 R3, §9): where a resting piece stands, beside its stop and never on it.
 *
 *   timelines(intent, schedule)           each piece's stays: [{piece, stop, from, until, arrivedBy, leavesBy}] (until null:
 *                                         to the end) — from its showing or its landing to its next go or its hide
 *   standsOf({intent, kit, schedule, room, avoid})   → {stands, findings}
 *
 * A stand is `standGap` clear of its stop, centred on the port the piece leaves by next (else the port it arrived by,
 * else below the stop's middle), so its next ride starts on its route. Blocked — by a stop, a device, the legend, another
 * piece standing there at the same time, its stop's badge left under 90 % visible, or the room's edge (the safe area under
 * the view that fits the stops) — it takes round 1's nearest side with room (../nearest.js · nearestSide: the least whole
 * move up, right, down or left, found from the edges). None: the preferred place, `clear: false`, and a warning naming
 * what is in the way. `avoid` (pass 2 of the decide loop): boxes of the ways a stand was found over, kept clear too.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { boxIndex } from '../index.js';
import { nearestSide } from '../nearest.js';
import { boxArea } from '../boxes.js';
import { finding } from './findings.js';
import { meets } from './geometry.js';
import { quoted } from '../words.js';

const SAY = Object.freeze({ up: 'up', right: 'to the right', down: 'down', left: 'to the left' });
/** The side a port faces, as a stand's side: up, right, down, left. */
const SIDE = Object.freeze({ up: 'up', right: 'right', down: 'down', left: 'left' });

/** The port a leg leaves `stop` by, or arrives at it by. */
const portAt = (route, reverse, end) => (end === 'leave' ? (reverse ? route.to : route.from) : (reverse ? route.from : route.to));

export function timelines(intent, schedule) {
  const routes = new Map(intent.routes.map((r) => [r.id, r])), stays = [];
  for (const p of intent.pieces) {
    const events = [];
    for (const s of schedule.showings) if (s.kind === 'piece' && s.id === p.id) { events.push({ t: s.enters ?? -1, kind: 'show', stop: s.stop }); if (s.gone !== null) events.push({ t: s.leaves, kind: 'hide', gone: s.gone }); }
    for (const m of schedule.movers) if (m.pieces.includes(p.id)) events.push({ t: m.leaves, kind: 'go', mover: m });
    events.sort((a, b) => a.t - b.t || (a.kind === 'show' ? -1 : 1));
    let stay = null;
    const close = (until) => { if (stay) { stay.until = until; stays.push(stay); stay = null; } };
    for (const e of events) {
      if (e.kind === 'show') { close(Math.max(0, e.t)); stay = { piece: p.id, stop: e.stop, from: Math.max(0, e.t), until: null, arrivedBy: null, leavesBy: null }; }
      else if (e.kind === 'hide') close(e.gone);
      else {
        const m = e.mover, first = routes.get(m.routes[0]), last = routes.get(m.routes.at(-1));
        if (stay) { stay.leavesBy = portAt(first, m.reverse[0], 'leave'); close(m.leaves); }
        stay = { piece: p.id, stop: m.to, from: m.arrives, until: null, arrivedBy: portAt(last, m.reverse.at(-1), 'arrive'), leavesBy: null, mover: m };
      }
    }
    close(null);
  }
  return stays;
}

/** Whether two boxes share some area (index.js's rule). */
const overlapsBox = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
const overlaps = (a, b) => a.from < (b.until ?? Infinity) - 1e-9 && b.from < (a.until ?? Infinity) - 1e-9;

export function standsOf({ intent, kit, schedule, room, avoid = [] }) {
  const things = new Map(kit.things.map((t) => [t.id, t])), sizes = new Map(intent.pieces.map((p) => [p.id, p.size]));
  const gap = CHOREOGRAPHY.standGap.value, keepShare = 1 - CHOREOGRAPHY.restShows.value, findings = [], stands = [];
  // what never moves is indexed once (../index.js); per stay only the stands that overlap it in time are added — so a kit
  // of thousands of things costs n log n once, not per stay
  const badgesAll = kit.things.filter((t) => t.role === 'badge');
  const fixedIndex = boxIndex(kit.things.filter((t) => t.role !== 'badge').map((t) => ({ id: t.id, box: t.box, what: `${t.role} ${quoted(t.id)}` })), (x) => x.box);
  const badgeIndex = boxIndex(badgesAll.map((t) => ({ id: t.id, owner: t.owner, box: t.box, what: `badge ${quoted(t.id)}` })), (x) => x.box);
  for (const stay of timelines(intent, schedule).sort((a, b) => a.from - b.from)) {
    const stop = things.get(stay.stop), [w, h] = sizes.get(stay.piece), b = stop.box;
    const port = stay.leavesBy ?? stay.arrivedBy, at = port ? stop.ports.find((x) => x.name === port.port) : null;
    const side = at ? SIDE[at.faces] : 'down', p = at ? at.at : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const box = side === 'right' ? [b[2] + gap, p[1] - h / 2, b[2] + gap + w, p[1] + h / 2] : side === 'left' ? [b[0] - gap - w, p[1] - h / 2, b[0] - gap, p[1] + h / 2]
      : side === 'down' ? [p[0] - w / 2, b[3] + gap, p[0] + w / 2, b[3] + gap + h] : [p[0] - w / 2, b[1] - gap - h, p[0] + w / 2, b[1] - gap];
    const own = badgesAll.filter((t) => t.owner === stop.id);
    const keep = own.map((t) => ({ box: t.box, most: keepShare * boxArea(t.box) }));
    const moving = [{ box: [b[0] - gap + 1e-6, b[1] - gap + 1e-6, b[2] + gap - 1e-6, b[3] + gap - 1e-6], what: `stop ${quoted(stop.id)}` },
      ...stands.filter((s) => s.piece !== stay.piece && overlaps(s, stay)).map((s) => ({ box: s.box, what: `${quoted(s.piece)} standing there` })),
      ...avoid.filter((a) => a.piece === stay.piece && a.stop === stay.stop).flatMap((a) => a.boxes.map((x) => ({ box: x, what: a.what })))];
    const index = { meeting: (q) => [...fixedIndex.meeting(q).filter((x) => x.id !== stop.id), ...badgeIndex.meeting(q).filter((x) => x.owner !== stop.id), ...moving.filter((x) => meets(x.box, q) || overlapsBox(x.box, q))] };
    const keepOk = keep.every((k) => { const o = Math.max(0, Math.min(box[2], k.box[2]) - Math.max(box[0], k.box[0])) * Math.max(0, Math.min(box[3], k.box[3]) - Math.max(box[1], k.box[1])); return o <= k.most + 1e-9; });
    const inRoom = box[0] >= room[0] - 1e-9 && box[1] >= room[1] - 1e-9 && box[2] <= room[2] + 1e-9 && box[3] <= room[3] + 1e-9;
    const hit = index.meeting(box).find((x) => meets(x.box, box));
    const sideWord = at ? `${side === 'down' ? 'below' : side === 'up' ? 'above' : `${side} of`} ${quoted(stop.id)}, the side its route ${stay.leavesBy ? 'leaves' : 'arrives'} by` : `below ${quoted(stop.id)}: no route meets it`;
    let entry;
    if (!hit && keepOk && inRoom) entry = { box, side, moved: null, clear: true, why: sideWord };
    else {
      const blocker = hit ? hit.what : !keepOk ? `its badge ${quoted(own[0].id)}` : 'the safe area\'s edge';
      const near = nearestSide(box, { keep, index: { meeting: (q) => index.meeting(q).map((x) => x.box) } }, room);
      if (near) {
        const moved = near.side === 'up' ? [box[0], box[1] - near.by, box[2], box[3] - near.by] : near.side === 'down' ? [box[0], box[1] + near.by, box[2], box[3] + near.by] : near.side === 'left' ? [box[0] - near.by, box[1], box[2] - near.by, box[3]] : [box[0] + near.by, box[1], box[2] + near.by, box[3]];
        entry = { box: moved, side, moved: { side: near.side, by: near.by }, clear: true, why: `${sideWord}, ${near.by} px ${SAY[near.side]}: ${blocker} lies under that side's place` };
      } else {
        entry = { box, side, moved: null, clear: false, why: `${sideWord}: ${blocker} is in the way, and no side has room` };
        findings.push(finding('rest', stay.piece, 'warn', `no room beside stop ${quoted(stop.id)} for ${quoted(stay.piece)} inside the safe area: ${blocker} is in the way`, `move ${blocker.replace(/ standing there$/, '')} or the stop, or make ${quoted(stay.piece)} smaller`));
      }
    }
    stands.push({ piece: stay.piece, stop: stay.stop, ...entry, box: entry.box.map((v) => Number(v.toFixed(4))), from: stay.from, until: stay.until, port: port ? port.port : null, arrivedBy: stay.arrivedBy?.port ?? null, leavesBy: stay.leavesBy?.port ?? null });
  }
  return { stands, findings };
}
