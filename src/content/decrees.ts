import type { SkillId } from './skills';
import type { RelicId } from './upgrades';

export type Decree =
  'haste' | 'blood' | 'glass' | 'souls' | 'wings' | 'ruin' | 'vengeance' | 'stars' | 'scars';

export interface DecreeSpec {
  name: string;
  text: string;
  /** Borrowed from something that does much the same. */
  icon: SkillId | RelicId;
}

/** Rules for one duel. They bind both fighters, and are known before the hunt that leads to it. */
export const DECREES: Record<Decree, DecreeSpec> = {
  haste: { name: 'Haste', text: 'Spells come back twice as fast.', icon: 'hourglass' },
  blood: { name: 'Blood', text: 'Every blow heals whoever lands it.', icon: 'fang' },
  glass: { name: 'Glass', text: 'Every blow launches much farther.', icon: 'glass' },
  souls: { name: 'Souls', text: 'Lost souls drift in three times as often.', icon: 'halo' },
  wings: { name: 'Wings', text: 'One more jump and one more dash in the air.', icon: 'wing' },
  ruin: { name: 'Ruin', text: 'Shields wear out twice as fast.', icon: 'plate' },
  vengeance: {
    name: 'Vengeance',
    text: 'Whoever has fewer lives left hits harder.',
    icon: 'horn',
  },
  stars: { name: 'Stars', text: 'Fire and light keep falling from the sky.', icon: 'meteor' },
  scars: { name: 'Scars', text: 'Every life starts at 50% damage.', icon: 'thorns' },
};

export const DECREE_IDS = Object.keys(DECREES) as Decree[];
