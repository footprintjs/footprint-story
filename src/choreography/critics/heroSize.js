/**
 * R7 · `hero-size`: the hero is drawn at least 170 px wide at 1080p (CHOREOGRAPHY.heroWidth) in every frame it is seen.
 *
 *   measure → one entry per hero mark: {who: the hero, value: its least drawn width at 1080p, basis: {width, zoom, at}}
 *             (width: in frame px at 1600 × 900; zoom: the camera's at that frame)
 *   finding → "the hero is 151 px wide at 62.0 s (needs 170)" · fix "camera zoom 0.71 or more there"
 *
 * A width at 1080p is the frame's width × 1.2 (1920 ÷ 1600). The zoom that reaches it scales the camera's zoom there by
 * need ÷ width, rounded up. When the record draws more than one hero, each is named ("the hero \"h2\"").
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn, seen } from './critic.js';
import { moment, px, up, quoted } from '../words.js';

export const heroSize = defineCritic({
  name: 'hero-size',
  limit: CHOREOGRAPHY.heroWidth.value,
  idle: 'no hero is drawn',
  measure({ drawn: frames }) {
    const least = new Map(), scale = CHOREOGRAPHY.at1080.value;
    for (const f of frames) for (const m of f.marks) {
      if (m.role !== 'hero' || !seen(m)) continue;
      const width = m.box[2] - m.box[0];
      if (!least.has(m.id) || width < least.get(m.id).basis.width) least.set(m.id, { who: m.id, value: width * scale, basis: { width, zoom: f.view.z, at: f.t, heroes: 0 } });
    }
    return [...least.values()].map((e) => ({ ...e, basis: { ...e.basis, heroes: least.size } }));
  },
  finding(value, who, basis) {
    const need = CHOREOGRAPHY.heroWidth.value;
    if (!(value < need - 1e-9)) return null;
    const hero = basis.heroes > 1 ? `the hero ${quoted(who)}` : 'the hero';
    const fix = basis.width > 0 ? `camera zoom ${up(basis.zoom * need / value)} or more there` : 'draw it with a width: it is drawn 0 px wide there';
    return warn(`${hero} is ${px(value)} px wide at ${moment(basis.at)} s (needs ${need})`, fix);
  },
});
