import type { RelicId } from './upgrades';
import type { WeaponClass } from './weapons';

/**
 * What each weapon becomes when a certain relic is worked into it. The relic goes on working
 * from inside the weapon, without taking up a slot.
 */
export const FORGED_ARMS: Record<WeaponClass, { name: string; relic: RelicId }> = {
  hellfang: { name: 'Hellmouth', relic: 'ember' },
  scythe: { name: 'Reaper of Lineages', relic: 'fang' },
  maul: { name: 'Worldbreaker', relic: 'boots' },
  claws: { name: 'Thousand Thorns', relic: 'thorns' },
  blade: { name: 'First Light', relic: 'echo' },
  lance: { name: 'Stormspire', relic: 'bell' },
  censer: { name: 'Hour of Vespers', relic: 'hourglass' },
  bow: { name: 'Last Hymn', relic: 'horn' },
};
