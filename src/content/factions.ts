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
    color: 0xe0562c,
    pale: 0xf4c4a0,
    dark: 0x3a1412,
    soul: 'souls',
  },
  heaven: {
    id: 'heaven',
    name: 'Heaven',
    champion: 'The Ascended',
    motto: 'Fall once. Rise forever.',
    trait: 'Grace',
    traitText: 'One more air jump. Hold jump while falling to glide.',
    color: 0xe4bc5c,
    pale: 0xf8ecc8,
    dark: 0x3c3220,
    soul: 'halos',
  },
};

export const otherFaction = (f: Faction): Faction => (f === 'hell' ? 'heaven' : 'hell');
