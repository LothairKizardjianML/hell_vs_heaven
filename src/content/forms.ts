import type { SkillId } from './skills';

/** The two ways a skill can evolve once it has reached its highest level. */
export type Form = 1 | 2;

export interface FormSpec {
  name: string;
  text: string;
}

export const FORMS: Record<SkillId, readonly [FormSpec, FormSpec]> = {
  firebolt: [
    { name: 'Splitting Skulls', text: 'Each skull breaks into two smaller ones that leap on.' },
    {
      name: 'Colossal Skull',
      text: 'One huge skull instead of three. It throws foes far and sets a wide stretch ablaze.',
    },
  ],
  rush: [
    { name: 'Endless Hunt', text: 'Striking a foe makes the rush return more than twice as fast.' },
    { name: 'Hellgate Rush', text: 'Pillars of flame burst from the ground in your wake.' },
  ],
  meteor: [
    { name: 'Starfall', text: 'Seven small meteors rain all around the nearest foe.' },
    {
      name: 'Doomstar',
      text: 'A single vast meteor. Slow to fall, but little gets away from it.',
    },
  ],
  chain: [
    { name: 'Three Hooks', text: 'Throws three chains at once, in a fan.' },
    {
      name: 'Damnation',
      text: 'The hook sets a foe fully ablaze, ready to erupt on your next heavy hit.',
    },
  ],
  eruption: [
    { name: 'Fault Line', text: 'The pillars run twice as far, on both sides.' },
    { name: 'Volcano', text: 'One vast pillar bursts around you and hurls embers over the field.' },
  ],
  bloodpact: [
    {
      name: 'Crimson Fervour',
      text: 'While the pact lasts, your other skill returns twice as fast.',
    },
    {
      name: 'Last Feast',
      text: 'Lifesteal rises from 8% to 18%, and the pact ends in a blast of blood.',
    },
  ],
  lance: [
    { name: 'Phalanx', text: 'Seven lighter lances rise instead of four.' },
    {
      name: 'Spear of Dawn',
      text: 'The lances become a single great spear. Whoever it strikes is judged at once.',
    },
  ],
  ascend: [
    { name: 'Pillar of Dawn', text: 'A beam of light burns for two seconds where you took off.' },
    { name: 'Seraph Wings', text: 'Bursts into nearly twice the feathers, and veils you.' },
  ],
  judgment: [
    { name: 'Twin Verdict', text: 'Two beams close in on a foe from both sides.' },
    { name: 'Day of Wrath', text: 'No beam. After a moment, one vast column of light comes down.' },
  ],
  halo: [
    {
      name: 'Ring of Saints',
      text: 'Three halos circle you for three seconds, cutting all around.',
    },
    { name: 'Eclipse Halo', text: 'One vast, slow halo that cuts a foe again and again.' },
  ],
  aegis: [
    { name: 'Mirror of Wrath', text: 'Every blow it stops is answered with a lance of light.' },
    { name: 'Bastion', text: 'Mends you while it holds, and its burst is far bigger.' },
  ],
  sanctuary: [
    {
      name: "Pilgrim's Light",
      text: 'The holy ground is smaller and heals less, but goes wherever you go.',
    },
    {
      name: 'Consecration',
      text: 'Sears foes more than twice as hard, and heals half as much.',
    },
  ],
};
