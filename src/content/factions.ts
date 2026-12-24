export type Faction = 'hell' | 'heaven';

export interface FactionSpec {
  id: Faction;
  name: string;
  champion: string;
  motto: string;
  trait: string;
  traitText: string;
  /** Main UI colour, and a pale version for text. */
  color: number;
  pale: number;
  dark: number;
  soul: string;
}

export const FACTIONS: Record<Faction, FactionSpec> = {
  hell: {
    id: 'hell',
    name: 'Hell',
    champion: 'The Damned',
    motto: 'Burn what you cannot keep.',
    trait: 'Bloodlust',
    traitText: 'Hits 8% harder, and kills heal. Up + Heavy in the air soars upward, once per jump.',
    color: 0xff4a2a,
    pale: 0xffb48a,
    dark: 0x4a0f18,
    soul: 'souls',
  },
  heaven: {
    id: 'heaven',
    name: 'Heaven',
    champion: 'The Ascended',
    motto: 'Fall once. Rise forever.',
    trait: 'Grace',
    traitText: 'One more air jump. Hold jump while falling to glide.',
    color: 0xffcf4a,
    pale: 0xfff2c2,
    dark: 0x24407a,
    soul: 'halos',
  },
};

export const otherFaction = (f: Faction): Faction => (f === 'hell' ? 'heaven' : 'hell');
