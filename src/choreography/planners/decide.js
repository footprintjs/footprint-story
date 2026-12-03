/**
 * `decide` (design §2, §9): a finding with a mechanical fix is taken once; everything else is reported.
 *
 *   decideFixes({pass, callouts, stands, checkFindings, …}) → {pass, fixes, decisions, decision: 'fix' | 'done'}
 *
 * Mechanical fixes, each taken once: a plate over a way, a stand or another plate (the check's `way` law, or labels-clear)
 * → the label's next place, every blocker now known (pass 2 places with the drawn ways); a stand over a way (`way`, or
 * rest-beside) → its next side, the way kept clear. Pass 1 with such findings asks for pass 2 (`decision: 'fix'`); pass 2
 * always ends. The record: `taken` [{who, finding, fix, pass: 1, cleared}] — cleared filled in by pass 2 — and `reported`
 * [{planner, critic, who, message, tries?}]: the warnings with no mechanical fix (routes, stops, the voice clock, the
 * hero's size, a label with no clear place at all), and a fix pass 2 did not clear, with both tries.
 */
const placeOf = (c) => (c ? { side: c.side, step: c.step, plate: c.plate } : null);

export function decideFixes(s) {
  const warns = [...s.schedule.findings, ...(s.stillFindings ?? []), ...s.placeFindings, ...s.routeFindings, ...s.frameFindings, ...s.checkFindings].filter((f) => f.level === 'warn');
  const fixable = s.checkFindings.filter((f) => f.fixable && f.level === 'warn');
  const unfixable = warns.filter((f) => !f.fixable).map((f) => ({ planner: f.planner, critic: f.critic, who: f.who, message: f.message }));
  if (s.pass === 1) {
    if (!fixable.length) return { pass: 1, fixes: { after: [], avoid: [] }, decision: 'done', decisions: { passes: 1, taken: [], reported: unfixable, label: unfixable.length ? `${unfixable.length} finding${unfixable.length === 1 ? '' : 's'} reported: no mechanical fix` : 'clean in one pass' } };
    const after = [], avoid = [], taken = [];
    for (const f of fixable) {
      const callout = s.callouts.find((c) => c.id === f.who && (f.at === null || (c.enters <= f.at + 1e-9 && (c.gone === null || f.at < c.gone))));
      if (callout && !after.some(([k]) => k === `${callout.id}@${callout.enters}`)) { after.push([`${callout.id}@${callout.enters}`, callout.place]); taken.push({ who: f.who, finding: f.message, fix: 'its next place', pass: 1, cleared: null, tried: placeOf(callout) }); continue; }
      if (f.stand) { const was = s.stands.find((x) => x.piece === f.stand.piece && x.stop === f.stand.stop); avoid.push(f.stand); taken.push({ who: f.who, finding: f.message, fix: 'its next side', pass: 1, cleared: null, tried: was ? { box: was.box } : null }); continue; }
      const stand = s.stands.find((x) => x.piece === f.who && x.from <= f.at + 1e-9 && (x.until === null || f.at < x.until));
      if (stand) { avoid.push({ piece: stand.piece, stop: stand.stop, boxes: [stand.box], what: 'its place in pass 1' }); taken.push({ who: f.who, finding: f.message, fix: 'its next side', pass: 1, cleared: null, tried: { box: stand.box } }); }
    }
    return { pass: 2, fixes: { after, avoid }, decision: 'fix', decisions: { passes: 2, taken, reported: unfixable, label: `${taken.length} fix${taken.length === 1 ? '' : 'es'} taken: placed again` } };
  }
  // pass 2: what each fix did, and what is still there
  const still = new Set(fixable.map((f) => f.who));
  const taken = s.decisions.taken.map((t) => ({ ...t, cleared: !still.has(t.who) }));
  const tries = taken.filter((t) => !t.cleared).map((t) => ({ planner: 'check', critic: null, who: t.who, message: `${t.finding} — still there after its fix (${t.fix})`, tries: [{ pass: 1, place: t.tried }, { pass: 2, place: placeOf(s.callouts.find((c) => c.id === t.who)) ?? { box: s.stands.find((x) => x.piece === t.who)?.box ?? null } }] }));
  const newer = fixable.filter((f) => !taken.some((t) => t.who === f.who)).map((f) => ({ planner: f.planner, critic: f.critic, who: f.who, message: f.message }));
  const reported = [...unfixable, ...tries, ...newer], cleared = taken.filter((t) => t.cleared).length;
  return { pass: 2, fixes: s.fixes ?? { after: [], avoid: [] }, decision: 'done', decisions: { passes: 2, taken, reported, label: `${cleared} of ${taken.length} fix${taken.length === 1 ? '' : 'es'} cleared on pass 2${reported.length ? `; ${reported.length} reported` : ''}` } };
}
