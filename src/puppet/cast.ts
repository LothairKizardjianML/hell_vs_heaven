import type { Actor } from '../art/poses';
import { HOLD } from '../art/arms';
import { STANCES } from '../art/heroes';
import type { Faction } from '../content/factions';
import { MOVES, type Weapon, type WeaponClass } from '../content/weapons';
import { armPart } from './arms';
import { ASCENDED, MARTYR, ascended } from './ascended';
import { DAMNED, DROWNED, damned } from './damned';
import type { Doll } from './doll';

const dolls = new Map<string, Doll>();

/** Length and half width of those so big that the ground stops them. */
const REACH: Partial<Record<WeaponClass, readonly [number, number]>> = {
  hellfang: [27, 1.8],
  maul: [26.6, 5.4],
  blade: [27.6, 1.1],
  lance: [39.8, 1.8],
  censer: [28.8, 4],
};

const actorFor = (cls: WeaponClass): Actor => ({
  stance: STANCES[cls],
  blow: (move) => {
    const m = MOVES[cls][move];
    return m ? { body: m.body, strokes: m.windows.map((w) => w.trail) } : null;
  },
});

/** The painted champion of a side with a weapon in hand. */
export function heroDoll(faction: Faction, alt: boolean, weapon: Weapon): Doll {
  const { cls, rarity } = weapon;
  const id = [faction, alt, cls, rarity].join();
  let doll = dolls.get(id);
  if (!doll) {
    const body =
      faction === 'hell' ? damned(alt ? DROWNED : DAMNED) : ascended(alt ? MARTYR : ASCENDED);
    dolls.set(
      id,
      (doll = {
        ...body,
        ...HOLD[cls],
        reach: REACH[cls],
        id,
        actor: actorFor(cls),
        weapon: armPart(cls, rarity),
        string: cls === 'bow' ? (rarity > 0 ? 0xffe08a : 0xd8b888) : undefined,
      }),
    );
  }
  return doll;
}
