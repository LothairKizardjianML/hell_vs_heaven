import type { Faction } from '../content/factions';
import {
  FUSED,
  RIPE,
  SKILLS,
  isFused,
  matesOf,
  skillsOf,
  topRank,
  type FusionId,
  type SkillId,
  type SpellId,
  fusionOf,
} from '../content/skills';
import {
  RITES,
  RITES_MOST,
  RITE_IDS,
  riteText,
  seasoned,
  suits,
  type RiteId,
} from '../content/rites';
import { RELICS, RELIC_IDS, type RelicId } from '../content/upgrades';
import {
  RARITY_POWER,
  WEAPON_SPECS,
  affixText,
  isWeaponClass,
  rollRarity,
  rollWeapon,
  starter,
  weaponName,
  type Affix,
  type Weapon,
} from '../content/weapons';
import type { Rng } from '../core/rng';
import {
  describeItem,
  forgeHints,
  gainItem,
  itemsOf,
  meltable,
  ownedRelics,
  powersOf,
  type Item,
} from './items';

/** Spells that can be ready at the same time. */
export const SPELL_SLOTS = 3;

export interface SkillSlot {
  id: SkillId;
  /** From 1 up to `topRank`. */
  rank: number;
  /** How its casting was changed, oldest first. Only for fused spells at their last rank. */
  rites?: readonly RiteId[];
}

export const skillName = (s: SkillSlot): string => SKILLS[s.id].name;

/** Everything a character gains in phase 1 and carries into phase 2. */
export interface Build {
  faction: Faction;
  level: number;
  xp: number;
  coins: number;
  weapon: Weapon;
  /** One for each spell button. */
  skills: (SkillSlot | null)[];
  /** Worn relics, at most RELIC_SLOTS. */
  relics: RelicId[];
  /** Carried things, at most BAG_SLOTS. They do nothing until they are worn. */
  bag: Item[];
  /** One thing too many. It is sold unless room is made for it. */
  spill: Item | null;
  /** Bosses slain in the latest phase 1. They count for the duel that follows, and for no other. */
  trophies: number;
  /** Bosses met over the whole match, which decides who comes next. */
  met: number;
  /** The order in which the lords of a side come, drawn when the first one is met. */
  lords: number[];
}

export const newBuild = (faction: Faction): Build => ({
  faction,
  level: 1,
  xp: 0,
  coins: 0,
  weapon: starter(faction),
  skills: Array<SkillSlot | null>(SPELL_SLOTS).fill(null),
  relics: [],
  bag: [],
  spill: null,
  trophies: 0,
  met: 0,
  lords: [],
});

/** What a character is worth in numbers. All of it comes from what they wear. */
export interface Stats {
  maxHp: number;
  dmg: number;
  /** On top of that, for whatever is not a blow of the weapon. */
  spells: number;
  taken: number;
  speed: number;
  crit: number;
  leech: number;
  /** Multiplies cooldowns. */
  cooldown: number;
  airJumps: number;
  airDashes: number;
  dashCooldown: number;
  dashDamage: number;
  burn: number;
  kb: number;
  weight: number;
  greed: number;
  /** Extra damage of blows struck at a run. */
  rush: number;
  /** Everything that acts like a relic. */
  relics: readonly RelicId[];
}

/** Hell's damage trait, and what is left of it in the arena. */
const HELL_DAMAGE = 1.04;
const HELL_ARENA_DAMAGE = 1.03;
/** Heaven's marks and veils come from spells, so in the arena Hell's spells hit harder. */
const HELL_ARENA_SPELLS = 1.3;

export function computeStats(b: Build): Stats {
  const relics = powersOf(b);
  const has = (id: RelicId): boolean => relics.includes(id);
  const hell = b.faction === 'hell';
  const affix = (a: Affix): boolean => b.weapon.affixes.includes(a);
  const sum = (...parts: (number | false)[]): number =>
    parts.reduce<number>((n, p) => n + (p || 0), 0);
  return {
    maxHp: 100 + sum(has('heart') && 45, has('keep') && 25, affix('hale') && 25),
    dmg:
      (hell ? HELL_DAMAGE : 1) *
      (1 + RARITY_POWER[b.weapon.rarity]) *
      (has('titan') ? 1.15 : 1) *
      (has('glass') ? 1.3 : 1),
    spells: 1,
    taken:
      (has('plate') ? 0.88 : 1) *
      (has('keep') ? 0.93 : 1) *
      (has('colossus') ? 1.07 : has('glass') ? 1.15 : 1) *
      (affix('warding') ? 0.94 : 1),
    speed:
      2.45 *
      (1 +
        sum(
          has('spurs') && 0.08,
          has('palehorse') && 0.04,
          has('moth') && 0.08,
          affix('swift') && 0.1,
        )) *
      (has('titan') ? 0.94 : 1),
    crit:
      0.05 +
      sum(has('die') && 0.15, has('gambler') && 0.07, has('choir') && 0.08, affix('keen') && 0.12),
    leech: sum(affix('leeching') && 0.05, has('crown') && 0.03),
    cooldown:
      (has('quill') ? 0.85 : 1) *
      (has('raven') ? 0.92 : 1) *
      (has('lasthour') ? 0.9 : 1) *
      (affix('learned') ? 0.92 : 1),
    airJumps: 1 + (hell ? 0 : 1) + sum(has('wing') && 1, affix('winged') && 1),
    airDashes: 1 + (has('feather') ? 1 : 0),
    dashCooldown: 38 * (has('smoke') ? 0.72 : 1),
    dashDamage: has('smoke') ? 9 : 0,
    burn: affix('burning') ? 1 : 0,
    kb: 1 + sum(affix('heavy') && 0.1, has('cataclysm') && 0.08),
    weight: (hell ? 1 : 1.02) + sum(has('heart') && 0.06, has('titan') && 0.03),
    greed: has('purse') ? 1.4 : 1,
    rush: sum(has('spurs') && 0.25, affix('charging') && 0.15),
    relics,
  };
}

/** What each trophy does for a champion: harder to launch, and less hurt by every blow. */
export const TROPHY = { weight: 0.1, taken: 0.92 } as const;

export const trophyLabel = (n: number): string => `${n} ${n > 1 ? 'trophies' : 'trophy'}`;

/**
 * Stats for the arena. Bonuses are softened so that a better run is an edge and
 * not a certain win.
 */
export function arenaStats(b: Build): Stats {
  const s = computeStats(b);
  const soften = (v: number, k: number): number => 1 + (v - 1) * k;
  return {
    ...s,
    // Hell's trait is left out of the softening, so it is worth the same for every build.
    dmg:
      b.faction === 'hell'
        ? soften(s.dmg / HELL_DAMAGE, 0.4) * HELL_ARENA_DAMAGE
        : soften(s.dmg, 0.4),
    spells: b.faction === 'hell' ? HELL_ARENA_SPELLS : 1,
    taken: soften(s.taken, 0.6) * Math.pow(TROPHY.taken, b.trophies),
    kb: soften(s.kb, 0.36),
    crit: s.crit * 0.7,
    // Healing takes off a third as much percent as it gives health, so it counts for more.
    leech: s.leech * 2,
    dashDamage: s.dashDamage * 0.6,
    weight: s.weight * (1 + TROPHY.weight * b.trophies),
  };
}

/** Levels come slower and slower once there is mostly the casting of spells left to change. */
export const xpNeeded = (level: number): number =>
  36 + level * 20 + 3 * Math.max(0, level - 14) ** 2;

/* ---- Spells ---- */

/** Two spells at hand that are ripe to become one. */
export interface Union {
  /** Their slots. What they become takes the first. */
  slots: readonly [number, number];
  makes: FusionId;
}

/** Every fusion that could be had right now. */
export function unionsOf(b: Build): Union[] {
  const out: Union[] = [];
  b.skills.forEach((x, i) =>
    b.skills.forEach((y, k) => {
      if (!x || !y || k <= i || x.rank < RIPE || y.rank < RIPE) return;
      const mate = matesOf(x.id).find((m) => m.with === y.id);
      if (mate) out.push({ slots: [i, k], makes: mate.makes });
    }),
  );
  return out;
}

/** Turns two spells into one. The slot of the second is free again. */
export function unite(b: Build, u: Union): void {
  b.skills[u.slots[0]] = { id: u.makes, rank: 1 };
  b.skills[u.slots[1]] = null;
}

/** One card in a pick-one-of-three screen, or a thing on a shelf. */
export type Choice =
  /** A new spell. Its slot is -1 if all are taken, until it is told whose place to take. */
  | { kind: 'learn'; id: SpellId; slot: number }
  | { kind: 'rank'; id: SkillId; slot: number; rank: number }
  | { kind: 'union'; union: Union }
  /** A rite for a spell, in place of an older one if it bears as many as it can. */
  | { kind: 'rite'; rite: RiteId; slot: number; over?: RiteId }
  /** A fused spell turns into its neighbour on the wheel, and keeps its rank and its rites. */
  | { kind: 'turn'; id: FusionId; slot: number }
  | { kind: 'relic'; id: RelicId }
  | { kind: 'weapon'; weapon: Weapon }
  | { kind: 'coins'; n: number }
  | { kind: 'heal' };

/**
 * Where cards come from: spells to learn, ranks and fusions of those that are known, or both.
 * Weapons and relics are for the shelves of a shop and for nothing else.
 */
export type ChoicePool = 'spell' | 'altar' | 'level' | 'relic' | 'weapon';

/** Coins on a card when there is nothing left to learn. */
const PURSE = 60;
/** Chance that a set of new spells leads with one that fuses with a spell already known. */
const MATE_CALL = 0.7;

const known = (b: Build): SkillSlot[] => b.skills.filter((s): s is SkillSlot => s !== null);

/**
 * What a new spell becomes at once if it is learned over the one in a slot. Two fused spells leave
 * no room for a pair, so a mate at its full rank takes the new one in right away.
 */
export function melds(b: Build, id: SpellId, slot: number): FusionId | null {
  const old = b.skills[slot];
  if (!old || old.rank < RIPE) return null;
  if (b.skills.some((s, i) => i !== slot && (!s || !isFused(s.id)))) return null;
  return fusionOf(old.id, id);
}

/** Spells that are not known, neither by themselves nor inside a fused one. */
function learnable(b: Build, rng: Rng): Choice[] {
  // Nobody goes back to a plain spell once all of theirs are fused.
  if (b.skills.every((s) => s && isFused(s.id))) return [];
  const have = new Set<SkillId>(known(b).flatMap((s) => [s.id, ...(SKILLS[s.id].of ?? [])]));
  const ids = rng.shuffle(skillsOf(b.faction).filter((s) => !have.has(s.id))).map((s) => s.id);
  const mate = ids.findIndex((id) =>
    matesOf(id).some((m) => known(b).some((s) => s.id === m.with)),
  );
  const last = ids.findIndex((id) => b.skills.some((_, i) => melds(b, id as SpellId, i)));
  if (last >= 0) ids.unshift(...ids.splice(last, 1));
  else if (mate > 0 && rng.chance(MATE_CALL)) ids.unshift(...ids.splice(mate, 1));
  const slot = b.skills.indexOf(null);
  return ids.map((id) => ({ kind: 'learn', id: id as SpellId, slot }));
}

const rankable = (b: Build, rng: Rng): Choice[] =>
  rng.shuffle(
    b.skills.flatMap((s, slot): Choice[] =>
      s && s.rank < topRank(s.id) ? [{ kind: 'rank', id: s.id, slot, rank: s.rank + 1 }] : [],
    ),
  );

/** Rites that spells could take, a different one on every card, and new ones before exchanges. */
function riteCards(b: Build, rng: Rng): Choice[] {
  const all = b.skills.flatMap((s, slot): (Choice & { kind: 'rite' })[] => {
    if (!s || !seasoned(s)) return [];
    const has = s.rites ?? [];
    const over = has.length >= RITES_MOST ? has[0] : undefined;
    return RITE_IDS.filter((rite) => suits(rite, s.id) && !has.includes(rite)).map((rite) => ({
      kind: 'rite',
      rite,
      slot,
      ...(over && { over }),
    }));
  });
  const seen = new Set<RiteId>();
  return rng
    .shuffle(all)
    .sort((x, y) => Number(x.over !== undefined) - Number(y.over !== undefined))
    .filter((c) => !seen.has(c.rite) && seen.add(c.rite));
}

/** What fused spells at their last rank could turn into: their neighbours on the wheel. */
function turnCards(b: Build, rng: Rng): Choice[] {
  const ring = FUSED[b.faction];
  return rng.shuffle(
    b.skills.flatMap((s, slot): Choice[] => {
      if (!s || !seasoned(s)) return [];
      const at = ring.indexOf(s.id as FusionId);
      return [at - 1, at + 1]
        .map((i) => ring[(i + ring.length) % ring.length])
        .filter((id) => !b.skills.some((o) => o?.id === id))
        .filter((id) => (s.rites ?? []).every((r) => suits(r, id)))
        .map((id) => ({ kind: 'turn', id, slot }));
    }),
  );
}

const unionCards = (b: Build, rng: Rng): Choice[] =>
  rng.shuffle(unionsOf(b)).map((union) => ({ kind: 'union', union }));

/** Up to three relics that are not owned, each of a rarity drawn first. */
export function rollRelics(
  b: Build,
  rng: Rng,
  depth: number,
  n = 3,
  least = 0,
  /** Others that would be no use, such as one that lies on the ground already. */
  avoid: readonly RelicId[] = [],
): RelicId[] {
  const owned = ownedRelics(b);
  let left = rng.shuffle(RELIC_IDS.filter((id) => !owned.has(id) && !avoid.includes(id)));
  const out: RelicId[] = [];
  while (out.length < n && left.length) {
    const want = rollRarity(rng, depth, least);
    const off = (id: RelicId): number => Math.abs(RELICS[id].rarity - want);
    const id = left.reduce((x, y) => (off(y) < off(x) ? y : x));
    left = left.filter((o) => o !== id);
    out.push(id);
  }
  return out;
}

/** Three different cards from a pool. There is always something on them. */
export function rollChoices(b: Build, pool: ChoicePool, rng: Rng, depth: number): Choice[] {
  if (pool === 'relic') return rollRelics(b, rng, depth).map((id) => ({ kind: 'relic', id }));
  if (pool === 'weapon') {
    const first = rollWeapon(rng, depth, b.faction);
    const others = [first, rollWeapon(rng, depth, b.faction, first.cls)];
    return others.map((weapon) => ({ kind: 'weapon', weapon }));
  }
  const fresh = learnable(b, rng);
  const ranks = [...rankable(b, rng), ...riteCards(b, rng)];
  const unions = unionCards(b, rng);
  const turns = turnCards(b, rng);
  // Once nothing is left to learn, the wheel can still turn.
  const spent = fresh.length === 0;
  if (spent) fresh.push(...turns);
  let out: Choice[];
  if (pool === 'spell') out = [...fresh.slice(0, spent ? 1 : 3), ...ranks, ...fresh.slice(1)];
  else if (pool === 'altar') out = [...unions.slice(0, 2), ...ranks, ...fresh.slice(0, 1)];
  else {
    // A fusion that is ripe always comes up, and the rest is a bit of both.
    const rest = [...ranks.slice(0, 1), ...fresh.slice(0, 1)];
    const more = rng.shuffle([...ranks.slice(1), ...fresh.slice(1, 3)]);
    out = [...unions.slice(0, 1), ...rest, ...more];
  }
  out = out.slice(0, 3);
  // Nobody has to give up a spell for another: gold is there for those who like what they have.
  if (out.length === 3 && out.every((c) => costs(b, c))) out.pop();
  while (out.length < 3) out.push({ kind: 'coins', n: PURSE * (1 + out.length / 2) });
  return pool === 'level' ? rng.shuffle(out) : out;
}

/** Whether a card still has to be told whose place to take. */
export const needsSlot = (b: Build, c: Choice): boolean =>
  c.kind === 'learn' && c.slot < 0 && b.skills.every((s) => s !== null);

/** Whether a card takes something away that was learned before. */
export const costs = (b: Build, c: Choice): boolean =>
  needsSlot(b, c) || c.kind === 'turn' || (c.kind === 'rite' && c.over !== undefined);

/** The rank at which a new spell takes the place of another. What was learned is not lost. */
export const heirRank = (old: SkillSlot | null): number =>
  !old ? 1 : isFused(old.id) ? RIPE : old.rank;

/** How much a computer player would miss a spell. */
export const worthOfSpell = (s: SkillSlot): number => (isFused(s.id) ? 4 : 0) + s.rank;

/** The spell that would be missed least. One that could still fuse with another counts for more. */
export function weakestSlot(b: Build): number {
  const value = (s: SkillSlot | null): number =>
    s
      ? worthOfSpell(s) +
        (matesOf(s.id).some((m) => known(b).some((o) => o.id === m.with)) ? 1.5 : 0)
      : -1;
  return b.skills.reduce((w, s, i) => (value(s) < value(b.skills[w]) ? i : w), 0);
}

/** Whose place a new spell had best take: that of a mate it would fuse with, or the weakest. */
export function placeFor(b: Build, id: SpellId): number {
  const mate = b.skills.findIndex((_, i) => melds(b, id, i) !== null);
  return mate >= 0 ? mate : weakestSlot(b);
}

/** Applies a card to the build. Healing is the caller's job, since builds have no health. */
export function applyChoice(b: Build, c: Choice): void {
  switch (c.kind) {
    case 'learn': {
      const free = b.skills.indexOf(null);
      const slot = c.slot >= 0 ? c.slot : free >= 0 ? free : placeFor(b, c.id);
      const makes = melds(b, c.id, slot);
      b.skills[slot] = makes
        ? { id: makes, rank: 1 }
        : { id: c.id, rank: heirRank(b.skills[slot]) };
      break;
    }
    case 'rank':
      b.skills[c.slot] = { id: c.id, rank: c.rank };
      break;
    case 'union':
      unite(b, c.union);
      break;
    case 'rite': {
      const s = b.skills[c.slot];
      if (s)
        b.skills[c.slot] = {
          ...s,
          rites: [...(s.rites ?? []).filter((r) => r !== c.over), c.rite],
        };
      break;
    }
    case 'turn': {
      const s = b.skills[c.slot];
      if (s) b.skills[c.slot] = { ...s, id: c.id };
      break;
    }
    case 'relic':
    case 'weapon':
      gainItem(b, c);
      break;
    case 'coins':
      b.coins += c.n;
      break;
    case 'heal':
      break;
  }
}

/** What a spell fuses with, and whether that is known already. */
export interface Mate {
  with: SkillId;
  makes: SkillId;
  /** Whether the other spell is at hand, and whether nothing else is missing. */
  known: boolean;
  ripe: boolean;
}

export function matesIn(b: Build, id: SkillId, rank: number): Mate[] {
  return matesOf(id).map((m) => {
    const other = known(b).find((s) => s.id === m.with);
    return { ...m, known: other !== undefined, ripe: rank >= RIPE && (other?.rank ?? 0) >= RIPE };
  });
}

export interface ChoiceText {
  title: string;
  tag: string;
  text: string;
  /** Index into RARITY_COLORS, for things that have a rarity. */
  rarity: number | null;
  /** The fusion a card leads to, and whether it is the last thing missing. */
  bond?: { text: string; done: boolean };
  /** What a spell can be fused with. */
  mates?: Mate[];
  /** Set for a fusion of two spells. */
  evolves?: boolean;
}

/** What an item could be forged into, best of all with something already owned. */
function forgeText(i: Item, b: Build): ChoiceText['bond'] {
  const have = itemsOf(b);
  const hints = forgeHints(i, b.faction).map((h) => ({
    ...h,
    done: have.some((o) => (o.kind === 'relic' ? o.id : o.weapon.cls) === h.needs),
  }));
  const best = hints.find((h) => h.done) ?? hints[0];
  const melts = i.kind === 'weapon' && !best?.done ? meltable(b, i.weapon) : [];
  if (melts.length)
    return {
      text: `Melts into your ${weaponName(b.weapon)}: ${melts.map((a) => affixText(b.weapon, a)).join(' or ')}`,
      done: false,
    };
  if (!best) return undefined;
  const { needs, makes, done } = best;
  const name = isWeaponClass(needs) ? WEAPON_SPECS[needs].name : RELICS[needs].name;
  return { text: done ? `Fuses with your ${name}: ${makes}` : `With ${name}: ${makes}`, done };
}

/** What a spell needs before it can be fused with one that is at hand. */
function mateText(mates: readonly Mate[]): ChoiceText['bond'] {
  const m = mates.find((o) => o.ripe) ?? mates.find((o) => o.known);
  if (!m) return undefined;
  const { name } = SKILLS[m.with];
  return m.ripe
    ? { text: `Then fuses with ${name}: ${SKILLS[m.makes].name}`, done: true }
    : { text: `Fuses with your ${name}`, done: false };
}

/** Whether a card can be fused with something already owned, or is a fusion. */
export const fuses = (c: Choice, b: Build): boolean =>
  c.kind === 'union' ||
  ((c.kind === 'relic' || c.kind === 'weapon') && forgeText(c, b)?.done === true) ||
  ((c.kind === 'learn' || c.kind === 'rank') && describeChoice(c, b).bond?.done === true);

export function describeChoice(c: Choice, b: Build): ChoiceText {
  switch (c.kind) {
    case 'learn': {
      const s = SKILLS[c.id];
      const old = c.slot >= 0 ? b.skills[c.slot] : null;
      const mates = matesIn(b, c.id, heirRank(old));
      return {
        title: s.name,
        tag: old ? `Replaces ${skillName(old)}` : c.slot < 0 ? 'Replaces a spell' : 'New spell',
        text: s.text,
        rarity: null,
        mates,
        bond: mateText(mates),
      };
    }
    case 'rank': {
      const s = SKILLS[c.id];
      const mates = matesIn(b, c.id, c.rank);
      return {
        title: s.name,
        tag: `Rank ${c.rank} of ${topRank(c.id)}`,
        text: `${s.ranks[c.rank - 2]}.`,
        rarity: null,
        ...(mates.length && { mates, bond: mateText(mates) }),
      };
    }
    case 'union': {
      const { makes, slots } = c.union;
      const s = SKILLS[makes];
      const parts = slots.map((i) => b.skills[i]).filter((o) => o !== null);
      return {
        title: s.name,
        tag: parts.length === 2 ? parts.map(skillName).join(' + ') : 'Fused spell',
        text: s.text,
        rarity: null,
        evolves: true,
      };
    }
    case 'rite': {
      const s = b.skills[c.slot];
      const on = s ? skillName(s) : 'a spell';
      return {
        title: RITES[c.rite].name,
        tag: c.over ? `${on}, in place of ${RITES[c.over].name}` : `A rite for ${on}`,
        text: riteText(c.rite, b.faction),
        rarity: null,
        evolves: true,
      };
    }
    case 'turn': {
      const s = b.skills[c.slot];
      return {
        title: SKILLS[c.id].name,
        tag: s ? `${skillName(s)} turns into it` : 'The wheel turns',
        text: SKILLS[c.id].text,
        rarity: null,
        bond: {
          text: s?.rites?.length ? 'Keeps its rank and its rites' : 'Keeps its rank',
          done: false,
        },
      };
    }
    case 'relic':
    case 'weapon':
      return { ...describeItem(c), bond: forgeText(c, b) };
    case 'coins':
      return {
        title: 'Offering',
        tag: `${c.n} coins`,
        text: 'Leave your spells as they are, and buy yourself something.',
        rarity: null,
      };
    case 'heal':
      return { title: 'Restoration', tag: 'Heal', text: 'Restore all health.', rarity: null };
  }
}

/** All that can come of a side's spells, for the pages that show them. */
export const allUnions = (f: Faction): readonly FusionId[] => FUSED[f];
