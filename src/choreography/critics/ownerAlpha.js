/**
 * R5 · `owner-alpha`: a part follows its owner. A mark drawn with an owner is at most its owner's alpha plus
 * CHOREOGRAPHY.partAlpha (0.02) in every frame both are drawn — so a cable's plugs fade with the cable.
 *
 *   measure → one entry per owned mark whose owner is drawn with it: {who: the mark, value: the most its alpha is over
 *             its owner's, basis: {owner, role, alpha, ownerAlpha, at}} (at the frame it is most over)
 *   finding → "part \"plug-a\" of \"route-2\" drawn at 0.80 while its owner is at 0.07" · fix "draw the part inside its
 *             owner's mark so it fades as one group"
 *
 * WHY only where the owner is drawn: an owner drawn in no frame is a name for a group, with no alpha to follow; an
 * owner gone from a frame has hidden, and what it leaves behind is `stray-after-hide`'s to say.
 */
import { CHOREOGRAPHY } from '../numbers.js';
import { defineCritic, warn } from './critic.js';
import { indexOf } from '../marks.js';
import { quoted } from '../words.js';

export const ownerAlpha = defineCritic({
  name: 'owner-alpha',
  limit: CHOREOGRAPHY.partAlpha.value,
  idle: 'no owned mark is drawn beside its owner',
  measure({ drawn: frames }) {
    const worst = new Map();
    for (const f of frames) {
      const { byId } = indexOf(f);
      for (const m of f.marks) {
        const owner = m.owner === null ? undefined : byId.get(m.owner);
        if (!owner) continue;
        const over = m.alpha - owner.alpha;
        if (!worst.has(m.id) || over > worst.get(m.id).value) worst.set(m.id, { who: m.id, value: over, basis: { owner: owner.id, role: m.role, alpha: m.alpha, ownerAlpha: owner.alpha, at: f.t } });
      }
    }
    return [...worst.values()];
  },
  finding(value, who, basis) {
    if (!(value > CHOREOGRAPHY.partAlpha.value + 1e-9)) return null;
    return warn(`${basis.role} ${quoted(who)} of ${quoted(basis.owner)} drawn at ${basis.alpha.toFixed(2)} while its owner is at ${basis.ownerAlpha.toFixed(2)}`, 'draw the part inside its owner\'s mark so it fades as one group');
  },
});
