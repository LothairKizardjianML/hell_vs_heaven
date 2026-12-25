import type { Faction } from './factions';
import { isFused, topRank, type SkillId } from './skills';

/**
 * Rites: what is left to learn once a fused spell is at its last rank. Each one changes how that
 * spell is cast, never how strong it is.
 */
export type RiteId =
  'twice' | 'kept' | 'unmoved' | 'wayout' | 'anoint' | 'updraft' | 'elbow' | 'credit' | 'hush';

export interface RiteSpec {
  name: string;
  text: string | Record<Faction, string>;
}

export const RITES: Record<RiteId, RiteSpec> = {
  twice: {
    name: 'Said Twice',
    text: 'Every other time, it is cast once more a breath later, the way you first learned it.',
  },
  kept: {
    name: 'Held Back',
    text: 'Leave it alone once it is ready, and a second cast is kept for later.',
  },
  unmoved: {
    name: 'Unmoved',
    text: 'Light blows and shots still hurt while you cast it, but they do not move you.',
  },
  wayout: {
    name: 'Way Out',
    text: 'Dash out of it as soon as it is cast, even in the air with no dash left.',
  },
  anoint: {
    name: 'Wet Blade',
    text: {
      hell: 'After it, the next blow of your weapon fills a foe with cinders.',
      heaven: 'After it, the next blow of your weapon completes the marks on a foe.',
    },
  },
  updraft: {
    name: 'Updraft',
    text: 'It gives you back your dash and your jumps in the air.',
  },
  elbow: {
    name: 'Elbow Room',
    text: 'Whoever stands close is thrown back as you begin it.',
  },
  credit: {
    name: 'On Credit',
    text: 'Cast it before it is ready, and pay for the rest in blood.',
  },
  hush: {
    name: 'Hush',
    text: 'Shots of foes around you go out as you begin it.',
  },
};

export const RITE_IDS = Object.keys(RITES) as RiteId[];

/** How many rites one spell can bear. */
export const RITES_MOST = 3;

/** Spells that can be cast a second time without a caster, and without undoing the first. */
const TWICE: readonly SkillId[] = [
  'howler',
  'gibbet',
  'ossuary',
  'golgotha',
  'rosewindow',
  'zodiac',
  'orrery',
];
/** Spells that wait for a blow with a bare chest: they have nothing to dash out of, or to stand. */
const BARED: readonly SkillId[] = ['deadman', 'emptyrobe'];

export function suits(rite: RiteId, id: SkillId): boolean {
  if (!isFused(id)) return false;
  if (rite === 'twice') return TWICE.includes(id);
  return !(rite === 'unmoved' || rite === 'wayout') || !BARED.includes(id);
}

/** Whether a spell has learned all it can, and takes rites from here on. */
export const seasoned = (s: { id: SkillId; rank: number }): boolean =>
  isFused(s.id) && s.rank >= topRank(s.id);

export function riteText(rite: RiteId, side: Faction): string {
  const { text } = RITES[rite];
  return typeof text === 'string' ? text : text[side];
}

export const riteNames = (rites: readonly RiteId[]): string =>
  rites.map((r) => RITES[r].name).join(', ');
