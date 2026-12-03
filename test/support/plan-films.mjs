// Random small films for the planners' properties: a row of stops joined by routes, a hero (and sometimes a second
// piece), labels on the stops, a key word, sometimes a change, a spot or a close — every number drawn from a seeded
// fast-check generator, so a failing film is reported with its seed and shrinks to a small one.
import fc from 'fast-check';

export const filmArb = fc.record({
  n: fc.integer({ min: 2, max: 5 }), gap: fc.integer({ min: 300, max: 420 }), jitter: fc.array(fc.integer({ min: -60, max: 60 }), { minLength: 5, maxLength: 5 }),
  hero: fc.integer({ min: 120, max: 160 }), device: fc.boolean(), keyword: fc.boolean(), change: fc.boolean(), spot: fc.boolean(), close: fc.boolean(), back: fc.boolean(),
  phrase: fc.double({ min: 0.4, max: 2.5, noNaN: true }), pause: fc.double({ min: 0.2, max: 1.5, noNaN: true }),
}).map(({ n, gap, jitter, hero, device, keyword, change, spot, close, back, phrase, pause }) => {
  const things = {}, ids = Array.from({ length: n }, (_, i) => `s${i}`);
  ids.forEach((id, i) => { const x = 120 + i * gap, y = 340 + jitter[i]; things[id] = { role: 'stop', box: [x, y, x + 110, y + 110], ports: { in: [x, y + 55], out: [x + 110, y + 55] } }; });
  if (device) things.box1 = { role: 'device', box: [120 + gap * 0.5 + 40, 250, 120 + gap * 0.5 + 100, 290] };
  const measured = Object.fromEntries(ids.map((id) => [`name-${id}`, [70, 28]]));
  measured.kw = [140, 48]; measured.old = [90, 24]; measured.new = [150, 24];
  const kit = { things, pieces: { hero: { role: 'hero', size: [hero, hero * 0.6] } }, measured };
  const beats = [{ show: ids.map((id) => `name-${id}`), at: [0, 0.6] }];
  let t = 0.5;
  for (let i = 1; i < n; i += 1) { beats.push({ go: 'hero', to: ids[i], at: [t, t + phrase] }); t += phrase + pause + 0.9; }
  const last = ids[n - 1];
  if (change) { beats.push({ change: 'hero', stop: last, from: 'old', to: 'new', beats: [[t, t + 0.4], [t + 1.4, t + 1.8], [t + 2.0, t + 2.4]] }); t += 4; }
  if (keyword) { beats.push({ keyword: 'kw', text: 'ARRIVES', on: last, at: [t, t + 0.4] }); t += 1.6; }
  if (spot) { beats.push({ spot: last, at: [t, t + 0.3], until: [t + 1.3, t + 1.6] }); t += 2; }
  if (close) { beats.push({ close: last, at: [t, t + 0.3], until: [t + 3, t + 3.2], why: 'the last stop' }); }
  if (back && n > 2) { t += close ? 5.5 : 0.5; beats.push({ go: 'hero', to: ids[0], at: [t, t + 2] }); t += 3; }
  const intent = { pieces: [{ id: 'hero', starts: ids[0] }], routes: ids.slice(1).map((id, i) => ({ from: ids[i], to: id })),
    labels: [...ids.map((id) => ({ id: `name-${id}`, of: id, text: id.toUpperCase() })), { id: 'old', of: 'hero', text: 'to: there' }, { id: 'new', of: 'hero', text: 'to: there, now' }], beats, ends: t + 1 };
  return { intent, kit, ends: t + 1 };
});
