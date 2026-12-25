import type { RelicId } from './upgrades';
import type { WeaponClass } from './weapons';

interface ForgedArm {
  name: string;
  relic: RelicId;
  /** What it does that no other weapon can. The rules are in `sim/arms.ts`. */
  text: string;
}

/**
 * What each weapon becomes when a certain relic is worked into it. The relic goes on working
 * from inside the weapon, without taking up a slot, and the weapon awakens to a new power.
 */
export const FORGED_ARMS: Record<WeaponClass, ForgedArm> = {
  hellfang: {
    name: 'Hellmouth',
    relic: 'ember',
    text: 'Heavy swings leave the ground ahead on fire',
  },
  scythe: {
    name: 'Reaper of Lineages',
    relic: 'fang',
    text: 'Heavy swings throw a ghostly scythe that comes back',
  },
  maul: {
    name: 'Worldbreaker',
    relic: 'boots',
    text: 'Its fire runs both ways along the ground, and farther',
  },
  claws: {
    name: 'Thousand Thorns',
    relic: 'thorns',
    text: 'Every sixth hit in a row bursts into thorns',
  },
  blade: {
    name: 'First Light',
    relic: 'echo',
    text: 'When a blow breaks your veil, it bursts and throws foes back',
  },
  lance: {
    name: 'Stormspire',
    relic: 'bell',
    text: 'Heavy hits with the tip call down lightning',
  },
  censer: {
    name: 'Hour of Vespers',
    relic: 'hourglass',
    text: 'Its smoke lasts longer and drifts after foes',
  },
  bow: {
    name: 'Last Hymn',
    relic: 'horn',
    text: 'Heavy shots loose three arrows at once',
  },
};
