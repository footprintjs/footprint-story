// Properties of a body's moves (round 1C of docs/design/2026-11-bodies.md): a sample is the same alone or in a track at
// any rate (purity, §3); the pose is a continuous function of time — no part's place or angle steps more than STEP_MOST
// px / ANGLE_MOST rad between samples 1 ms apart, and every larger-looking step shrinks to nothing when the interval is
// halved (a jump would not) — over targets straight down and up, behind, at the reach's edges, both facings, both hands,
// wrapped or not; a target in reach is met; and every fix a finding offers clears that finding when applied.
// FC_RUNS=5000 npm test runs a deep sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { planIntents, sampleMove, sampleTrack } from '../human.js';
import { humanRig } from '../body.js';

const RUNS = Number(process.env.FC_RUNS) || 300;
const ana = humanRig({ name: 'ana', height: 350 }), bo = humanRig({ name: 'bo', height: 280, facing: -1 });
const bodies = [ana, bo];
/** The stated bound: no part's end moves more than this between samples 1 ms apart (px), nor turns more (rad). */
const STEP_MOST = 25, ANGLE_MOST = 1;
const crane = { name: 'crane', parts: [{ name: 'base', parent: null, length: 0, mass: 1 }, { name: 'upper', parent: 'base', length: 60, mass: 1, rest: Math.PI / 2 }, { name: 'lower', parent: 'upper', length: 50, mass: 1 }],
  chains: [{ name: 'arm-n', parts: ['upper', 'lower'], solver: 'two-bone', bend: 'back' }] };

// targets round the shoulder (ana's at [400, 313.7], bo's at [400, 370.96]): straight down and up, behind, at and past the edges of reach
const around = fc.tuple(fc.oneof(fc.constantFrom(0, Math.PI / 2, -Math.PI / 2, Math.PI), fc.double({ min: -Math.PI, max: Math.PI, noNaN: true })),
  fc.oneof(fc.constantFrom(0.95, 1, 1.05, 1.3), fc.double({ min: 0.2, max: 1.6, noNaN: true })));
const wrapArb = fc.option(fc.array(fc.oneof(
  fc.record({ wrapper: fc.constant('anticipate'), share: fc.double({ min: 0.05, max: 0.5, noNaN: true }) }),
  fc.record({ wrapper: fc.constant('follow-through'), by: fc.integer({ min: 0, max: 30 }) }),
  fc.record({ wrapper: fc.constant('overshoot'), by: fc.integer({ min: 0, max: 30 }) }),
  fc.record({ wrapper: fc.constant('hold'), at: fc.constant(0), seconds: fc.double({ min: 0.05, max: 0.3, noNaN: true }) })), { maxLength: 2 }), { nil: undefined });
const bodyIntent = fc.tuple(fc.constantFrom(ana, bo), fc.constantFrom('reach', 'point'), around, fc.constantFrom('near', 'far'), wrapArb).map(([rig, doWord, [a, share], hand, wrap]) => {
  const sx = 400, sy = 600 - (rig === ana ? 0.818 * 350 : 0.818 * 280), R = (0.186 + 0.146) * (rig === ana ? 350 : 280), p = [Math.round(sx + Math.cos(a) * share * R), Math.round(sy + Math.sin(a) * share * R)];
  return { do: doWord, body: rig.name, from: [400, 600], hand, ...(doWord === 'reach' ? { to: p } : { toward: p }), ...(wrap ? { wrap } : {}) };
});

test('a sample is the same sampled alone or in a track, at any rate', () => {
  fc.assert(fc.property(bodyIntent, fc.integer({ min: 1, max: 1000 }), (intent, rate) => {
    const m = planIntents([intent], { bodies }).moves[0];
    fc.pre(m.plan.seconds * rate < 4000);
    const track = sampleTrack(m, { rate, bodies });
    const order = [track.samples.length - 1, ...track.samples.keys()].filter((k, i, all) => all.indexOf(k) === i).sort((a, b) => (a % 3) - (b % 3));
    for (const k of order) assert.deepStrictEqual(track.samples[k], { ...sampleMove(m, track.samples[k].t, { bodies }), t: track.samples[k].t });
  }), { numRuns: Math.ceil(RUNS / 3) });
});

/** The largest step between two samples: of any part's end (px) and of any world angle (rad). */
const step = (a, b) => [Math.max(...a.points.map((p, i) => Math.hypot(p[0] - b.points[i][0], p[1] - b.points[i][1]))), Math.max(...a.angles.map((x, i) => Math.abs(x - b.angles[i])))];

/** Halve an interval whose step looks large, following the larger half: a continuous pose's step shrinks to nothing. */
function shrinks(m, set, t0, t1) {
  let a = t0, b = t1;
  for (let n = 0; n < 44 && b - a > 1e-12; n += 1) {
    const mid = (a + b) / 2, sa = sampleMove(m, a, set), sm = sampleMove(m, mid, set), sb = sampleMove(m, b, set), l = step(sa, sm), r = step(sm, sb);
    if (l[0] + l[1] >= r[0] + r[1]) b = mid; else a = mid;
  }
  const [px, rad] = step(sampleMove(m, a, set), sampleMove(m, b, set));
  return px < 1e-3 && rad < 1e-4;
}

test('the pose is continuous in time: every step 1 ms apart is under the stated bound, and halving any visible step shrinks it to nothing', () => {
  fc.assert(fc.property(bodyIntent, (intent) => {
    const m = planIntents([intent], { bodies }).moves[0], set = { bodies }, s = sampleTrack(m, { rate: 1000, bodies }).samples;
    for (let k = 1; k < s.length; k += 1) {
      const [px, rad] = step(s[k - 1], s[k]);
      assert.ok(px <= STEP_MOST && rad <= ANGLE_MOST, `${px} px, ${rad} rad at ${s[k].t}`);
      if (px > 3 || rad > 0.1) assert.ok(shrinks(m, set, s[k - 1].t, s[k].t), `a jump near ${s[k].t}: ${JSON.stringify(intent)}`);
    }
  }), { numRuns: Math.ceil(RUNS / 10) });
  // a rig with free joints, reaching anywhere round its root: never a jump past ±π (a path through the root itself,
  // within 20 px of it, swings the limb round in an instant: a real motion, not a number's wrap, so it is left out)
  fc.assert(fc.property(fc.tuple(fc.integer({ min: -110, max: 110 }), fc.integer({ min: 280, max: 500 })), (to) => {
    const [ax, ay] = [0, 500 - 390], [bx, by] = [to[0], to[1] - 390], len = Math.hypot(bx - ax, by - ay);
    fc.pre(len > 1 && Math.abs(ax * by - ay * bx) / len > 20 && Math.hypot(bx, by) > 20);
    const m = planIntents([{ do: 'reach', body: 'crane', from: [0, 500], to }], { bodies: [crane] }).moves[0], s = sampleTrack(m, { rate: 240, bodies: [crane] }).samples;
    for (let k = 1; k < s.length; k += 1) s[k].angles.forEach((a, i) => assert.ok(Math.abs(a - s[k - 1].angles[i]) < Math.PI, `part ${i} at ${s[k].t}`));
  }), { numRuns: Math.ceil(RUNS / 3) });
});

test('a target in reach in front of the shoulder is met at the end: the miss under 1e-9 of the arm', () => {
  fc.assert(fc.property(fc.double({ min: -1, max: 1.4, noNaN: true }), fc.double({ min: 0.55, max: 0.9, noNaN: true }), fc.constantFrom('near', 'far'), (angle, share, hand) => {
    const R = (0.186 + 0.146) * 350, sx = 400, sy = 600 - 0.818 * 350, to = [sx + Math.cos(angle) * share * R, sy + Math.sin(angle) * share * R];
    const r = planIntents([{ do: 'reach', body: 'ana', from: [400, 600], to, hand }], { bodies });
    assert.ok(r['duration-0'].miss <= 1e-9 * R, `${r['duration-0'].miss}`);
  }), { numRuns: Math.ceil(RUNS / 3) });
});

/** Each fix a finding offers, as a change to the entry: a walk before it (0.41.0), from, to, toward, hand, or wrappers left out. */
function fixesIn(text) {
  return text.split('; or ').flatMap((part) => {
    const walk = part.match(/\{do: 'walk', body: '([a-z-]+)', to: \[(-?\d+), (-?\d+)\]\} before it$/);
    if (walk) return [{ walk: { do: 'walk', body: walk[1], to: [Number(walk[2]), Number(walk[3])] } }];
    const xy = (k) => { const m = part.match(new RegExp(`${k}: \\[(-?\\d+), (-?\\d+)\\]`)); return m ? [Number(m[1]), Number(m[2])] : null; };
    if (xy('from')) return [{ from: xy('from') }];
    if (xy('toward')) return [{ toward: xy('toward') }];
    if (xy('to')) return [{ to: xy('to') }];
    const hand = part.match(/^hand: '(near|far)'$/);
    if (hand) return [{ hand: hand[1] }];
    const out = part.match(/^leave out the (.+)$/);
    if (out) return [{ leaveOut: out[1].split(' and the ') }];
    return [];
  });
}

/** Every fix one intent's findings offer, applied: each clears its finding, or the finding says none works. Gives how many were tried. */
function fixesClear(intent) {
  let tried = 0;
  const r = planIntents([intent], { bodies });
  for (const f of r.findings.filter((x) => x.level === 'warn' && ['reach-range', 'joint-limit', 'balance'].includes(x.critic))) {
    const fixes = fixesIn(f.fix);
    if (!fixes.length) { assert.match(f.fix, /^no reach from here works: /); continue; }
    for (const fix of fixes) {
      const { leaveOut, walk, ...change } = fix, applied = { ...intent, ...change };
      if (leaveOut) applied.wrap = (intent.wrap ?? []).filter((w) => !leaveOut.includes(w.wrapper));
      // a walk first: the body walks from where it stood, and the entry moves on from where the walk ends
      const { from, ...after } = applied, list = walk ? [{ ...walk, from }, after] : [applied], at = list.length - 1;
      const again = planIntents(list, { bodies });
      assert.ok(!again.findings.some((x) => x.intent === at && x.critic === f.critic && x.level === 'warn'), `${f.critic}: "${f.fix}" applied as ${JSON.stringify(fix)} to ${JSON.stringify(intent)} still finds ${JSON.stringify(again.findings.filter((x) => x.critic === f.critic))}`);
      tried += 1;
    }
  }
  return tried;
}

test('every fix a finding offers clears that finding when applied — or the finding says plainly that none works', () => {
  fc.assert(fc.property(bodyIntent, (intent) => { fixesClear(intent); }), { numRuns: Math.ceil(RUNS / 10) });
});

// Pinned (seed): that the generator reaches findings with a fix to try is a fact about the generator, so it is asked of
// one fixed sample — the same intents every run (the first that offers a fix is tried). The property above stays unseeded.
test('fixes are tried: the generator reaches a finding that offers one (a pinned sample)', () => {
  let tried = 0;
  for (const intent of fc.sample(bodyIntent, { numRuns: 30, seed: 20261202 })) if ((tried += fixesClear(intent)) > 0) break;
  assert.ok(tried > 0, 'some fixes were tried');
});

/** A sample seen in the mirror about x = 400 (the root's vertical): every place's x is 800 − x, every world angle π − θ. */
function mirrored(a, b) {
  let worst = 0;
  a.points.forEach((p, i) => { worst = Math.max(worst, Math.abs(800 - p[0] - b.points[i][0]), Math.abs(p[1] - b.points[i][1])); });
  a.angles.forEach((x, i) => { worst = Math.max(worst, Math.abs(Math.PI - x - b.angles[i])); });
  return Math.max(worst, Math.abs(800 - a.x - b.x), Math.abs(a.y - b.y));
}
const left = humanRig({ name: 'lea', height: 350, facing: -1 });

test('a body facing −1 is the exact mirror of one facing +1 reaching for the mirrored place: every sample, to 1e-9', () => {
  fc.assert(fc.property(bodyIntent.filter((i) => i.body === 'ana'), (intent) => {
    const flip = (p) => [800 - p[0], p[1]], other = { ...intent, body: 'lea', ...(intent.to ? { to: flip(intent.to) } : { toward: flip(intent.toward) }) };
    const a = planIntents([intent], { bodies }).moves[0], b = planIntents([other], { bodies: [left] }).moves[0];
    const sa = sampleTrack(a, { rate: 240, bodies }).samples, sb = sampleTrack(b, { rate: 240, bodies: [left] }).samples;
    assert.equal(sa.length, sb.length);
    sa.forEach((s, k) => assert.ok(mirrored(s, sb[k]) <= 1e-9, `${mirrored(s, sb[k])} at ${s.t}: ${JSON.stringify(intent)}`));
  }), { numRuns: Math.ceil(RUNS / 6) });
});

test('straight up and straight down, past reach, at both facings, wrapped or not: within the stated bound and mirror images (the reviewer\'s case: to [400, 128], facing −1)', () => {
  for (const to of [[400, 128], [400, 520], [400, 197]]) {
    for (const wrap of [undefined, [{ wrapper: 'overshoot', by: 20 }], [{ wrapper: 'anticipate', share: 0.3 }]]) {
      const tracks = [[ana, 'ana'], [left, 'lea']].map(([rig, name]) => sampleTrack(planIntents([{ do: 'reach', body: name, from: [400, 600], to, ...(wrap ? { wrap } : {}) }], { bodies: [rig] }).moves[0], { rate: 1000, bodies: [rig] }).samples);
      for (const s of tracks) for (let k = 1; k < s.length; k += 1) { const [px, rad] = step(s[k - 1], s[k]); assert.ok(px <= STEP_MOST && rad <= ANGLE_MOST, `${to} ${px} px at ${s[k].t}`); }
      tracks[0].forEach((s, k) => assert.ok(mirrored(s, tracks[1][k]) <= 1e-9, `${to} at ${s.t}`));
    }
  }
});
