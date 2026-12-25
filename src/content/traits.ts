import type { EnemyKind } from '../sim/entities';

export type Trait =
  'volatile' | 'plated' | 'frenzied' | 'legion' | 'thirsting' | 'herald' | 'stalking' | 'trailing';

export interface TraitSpec {
  name: string;
  /** What the player has to know, in a few words. */
  text: string;
  color: number;
  /** Kinds it would do nothing for. */
  not?: readonly EnemyKind[];
}

/** What sets an elite apart. Each one asks for a different answer. */
export const TRAITS: Record<Trait, TraitSpec> = {
  volatile: { name: 'Volatile', text: 'bursts when slain', color: 0xff7a2c },
  plated: { name: 'Plated', text: 'heavy hits break its armour', color: 0xa8c4e0 },
  frenzied: { name: 'Frenzied', text: 'tireless when wounded', color: 0xff4050 },
  legion: {
    name: 'Legion',
    text: 'splits in two when slain',
    color: 0x9ad070,
    not: ['digger', 'mourner', 'boss'],
  },
  thirsting: { name: 'Thirsting', text: 'heals when it hurts you', color: 0xff8ac0 },
  herald: { name: 'Herald', text: 'shelters its allies', color: 0xffd860, not: ['digger', 'boss'] },
  stalking: { name: 'Stalking', text: 'turns up behind you', color: 0xc8a8ff, not: ['digger'] },
  trailing: {
    name: 'Blazing',
    text: 'leaves fire in its steps',
    color: 0xffa040,
    not: ['flyer', 'digger'],
  },
};
