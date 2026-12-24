import type { Faction } from '../content/factions';
import { MAX_SKILL_LEVEL, SKILLS, skillsOf, type SkillId } from '../content/skills';
import {
  PASSIVES,
  PASSIVE_IDS,
  passiveText,
  RELICS,
  RELIC_IDS,
  type PassiveId,
  type RelicId,
  MASTERIES,
  MASTERY_IDS,
  type MasteryId,
  OATHS,
  oathOf,
  type OathId,
} from '../content/upgrades';
import {
  RARITY_NAMES,
  WEAPON_SPECS,
  rollWeapon,
  weaponName,
  affixText,
  starter,
  type Weapon,
} from '../content/weapons';
import type { Rng } from '../core/rng';

export interface SkillSlot {
  id: SkillId;
  level: number;
}

/** Everything a character gains in phase 1 and carries into phase 2. */
export interface Build {
  faction: Faction;
  level: number;
  xp: number;
  coins: number;
  weapon: Weapon;
  skills: [SkillSlot | null, SkillSlot | null];
  passives: Partial<Record<PassiveId, number>>;
  relics: RelicId[];
  mastery: Record<MasteryId, number>;
}

export const newBuild = (faction: Faction): Build => ({
  faction,
  level: 1,
  xp: 0,
  coins: 0,
  weapon: starter(faction),
  skills: [null, null],
  passives: {},
  relics: [],
  mastery: { power: 0, body: 0, focus: 0 },
});

export interface Stats {
  maxHp: number;
  dmg: number;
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
  oaths: readonly OathId[];
}

/** The oaths a build has earned. */
export const oathsOf = (b: Build): OathId[] =>
  OATHS.filter((o) => o.needs.every(([id, n]) => (b.passives[id] ?? 0) >= n)).map((o) => o.id);

/** Hell's damage trait, and what is left of it in the arena. */
const HELL_DAMAGE = 1.08;
const HELL_ARENA_DAMAGE = 1.1;
/** Gives the Glass Idol back some of what the arena takes, so the risk stays worth it. */
const GLASS_ARENA_DAMAGE = 1.06;

export function computeStats(b: Build): Stats {
  const p = (id: PassiveId): number => b.passives[id] ?? 0;
  const has = (id: RelicId): boolean => b.relics.includes(id);
  const hell = b.faction === 'hell';
  const affix = b.weapon.affix;
  return {
    maxHp: 100 + 20 * p('vigor') + 8 * b.mastery.body + 3 * (b.level - 1),
    dmg:
      (1 + 0.12 * p('might') + 0.03 * b.mastery.power + 0.015 * (b.level - 1)) *
      (hell ? HELL_DAMAGE : 1) *
      (1 + b.weapon.rarity * 0.16) *
      (has('titan') ? 1.15 : 1) *
      (has('glass') ? 1.3 : 1),
    taken: Math.pow(0.93, p('guard')) * (has('glass') ? 1.15 : 1),
    speed:
      2.45 * (1 + 0.07 * p('swift') + (affix === 'swift' ? 0.1 : 0)) * (has('titan') ? 0.94 : 1),
    crit: 0.05 + 0.07 * p('precision') + (affix === 'keen' ? 0.12 : 0),
    leech: 0.03 * p('leech') + (affix === 'leeching' ? 0.05 : 0),
    cooldown: Math.pow(0.92, p('haste')) * Math.pow(0.98, b.mastery.focus),
    airJumps: 1 + p('wings') + (hell ? 0 : 1),
    airDashes: 1 + (has('feather') ? 1 : 0),
    dashCooldown: 38 * Math.pow(0.82, p('dashing')),
    dashDamage: p('dashing') * 6,
    burn: p('brand') + (affix === 'burning' ? 1 : 0),
    kb: 1 + 0.08 * p('force'),
    weight:
      (hell ? 1 : 1.02) + 0.035 * p('vigor') + 0.005 * b.mastery.body + (has('titan') ? 0.03 : 0),
    greed: 1 + 0.3 * p('fortune'),
    oaths: oathsOf(b),
  };
}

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
      (b.faction === 'hell'
        ? soften(s.dmg / HELL_DAMAGE, 0.4) * HELL_ARENA_DAMAGE
        : soften(s.dmg, 0.4)) * (b.relics.includes('glass') ? GLASS_ARENA_DAMAGE : 1),
    taken: soften(s.taken, 0.6),
    kb: soften(s.kb, 0.36),
    crit: s.crit * 0.7,
    // Healing takes off a third as much percent as it gives health, so it counts for more.
    leech: s.leech * 2,
    burn: s.burn > 0 ? soften(s.burn, 0.4) : 0,
    dashDamage: s.dashDamage * 0.6,
  };
}

export const xpNeeded = (level: number): number => 34 + level * 17;

/** One card in a pick-one-of-three screen. */
export type Choice =
  | { kind: 'skill'; id: SkillId; slot: 0 | 1; level: number; replaces?: SkillId }
  | { kind: 'passive'; id: PassiveId; rank: number }
  | { kind: 'relic'; id: RelicId }
  | { kind: 'weapon'; weapon: Weapon }
  | { kind: 'heal' }
  | { kind: 'mastery'; id: MasteryId; rank: number };

export type ChoicePool = 'skill' | 'level' | 'relic' | 'weapon' | 'passive';

export function skillChoices(b: Build, rng: Rng): Choice[] {
  const [s0, s1] = b.skills;
  const owned = [s0, s1].filter((s): s is SkillSlot => s !== null);
  const fresh = rng.shuffle(skillsOf(b.faction).filter((s) => !owned.some((o) => o.id === s.id)));
  const free = b.skills.indexOf(null);
  const out: Choice[] = [];
  owned.forEach((s) => {
    if (s.level < MAX_SKILL_LEVEL)
      out.push({ kind: 'skill', id: s.id, slot: b.skills.indexOf(s) as 0 | 1, level: s.level + 1 });
  });
  if (free >= 0)
    for (const s of fresh) out.push({ kind: 'skill', id: s.id, slot: free as 0 | 1, level: 1 });
  else {
    // Both slots taken: offer one swap, which keeps the level already earned.
    const slot = rng.int(0, 1) as 0 | 1;
    const old = b.skills[slot]!;
    out.push({ kind: 'skill', id: fresh[0].id, slot, level: old.level, replaces: old.id });
  }
  return out;
}

/** Chance that a set of cards leads with one that brings an oath closer. */
const OATH_CALL = 0.6;

export function passiveChoices(b: Build, rng: Rng): Choice[] {
  const own = (id: PassiveId): number => b.passives[id] ?? 0;
  const ids = rng.shuffle(PASSIVE_IDS.filter((id) => own(id) < PASSIVES[id].max));
  // An oath once begun tends to call for the rest of it.
  const next = ids.findIndex((id) => {
    const { needs } = oathOf(id);
    return needs.some(([p]) => own(p) > 0) && needs.some(([p, n]) => p === id && own(p) < n);
  });
  if (next > 0 && rng.chance(OATH_CALL)) ids.unshift(...ids.splice(next, 1));
  return ids.map((id) => ({ kind: 'passive', id, rank: (b.passives[id] ?? 0) + 1 }));
}

/** Three different cards from a pool, topped up with masteries if it runs dry. */
export function rollChoices(b: Build, pool: ChoicePool, rng: Rng, depth: number): Choice[] {
  let out: Choice[] = [];
  if (pool === 'skill') out = skillChoices(b, rng).slice(0, 3);
  else if (pool === 'passive') out = passiveChoices(b, rng).slice(0, 3);
  else if (pool === 'relic')
    out = rng
      .shuffle(RELIC_IDS.filter((id) => !b.relics.includes(id)))
      .slice(0, 3)
      .map((id) => ({ kind: 'relic', id }));
  else if (pool === 'weapon') {
    const first = rollWeapon(rng, depth, b.faction);
    out = [first, rollWeapon(rng, depth, b.faction, first.cls)].map((weapon) => ({
      kind: 'weapon',
      weapon,
    }));
    out.push(...passiveChoices(b, rng).slice(0, 1));
  } else {
    out = passiveChoices(b, rng).slice(0, 2);
    const skill = rng.pick(skillChoices(b, rng));
    out.push(skill);
    out = rng.shuffle(out);
  }
  if (out.length < 3)
    for (const id of rng.shuffle(MASTERY_IDS).slice(0, 3 - out.length))
      out.push({ kind: 'mastery', id, rank: b.mastery[id] + 1 });
  return out;
}

/** Applies a card to the build. Healing is the caller's job, since builds have no health. */
export function applyChoice(b: Build, c: Choice): void {
  switch (c.kind) {
    case 'skill':
      b.skills[c.slot] = { id: c.id, level: c.level };
      break;
    case 'passive':
      b.passives[c.id] = c.rank;
      break;
    case 'relic':
      if (!b.relics.includes(c.id)) b.relics.push(c.id);
      break;
    case 'weapon':
      b.weapon = c.weapon;
      break;
    case 'mastery':
      b.mastery[c.id] = c.rank;
      break;
    case 'heal':
      break;
  }
}

export interface ChoiceText {
  title: string;
  tag: string;
  text: string;
  /** Index into RARITY_COLORS. */
  rarity: number;
  /** The oath a card leads to, and whether it is the last thing missing. */
  oath?: { text: string; sworn: boolean };
}

/** What a passive card brings toward its oath, or nothing if that is sworn already. */
function oathText(id: PassiveId, rank: number, b: Build): ChoiceText['oath'] {
  const oath = oathOf(id);
  const own = (p: PassiveId): number => b.passives[p] ?? 0;
  if (oath.needs.every(([p, n]) => own(p) >= n)) return undefined;
  const after = (p: PassiveId): number => (p === id ? rank : own(p));
  if (oath.needs.every(([p, n]) => after(p) >= n))
    return { text: `Oath of ${oath.name}: ${oath.text}`, sworn: true };
  const missing = oath.needs
    .filter(([p, n]) => after(p) < n)
    .map(([p, n]) => `${n - after(p)} ${PASSIVES[p].name[b.faction]}`);
  return { text: `Oath of ${oath.name}: then ${missing.join(' and ')}`, sworn: false };
}

/** Whether a card would complete an oath. */
export const swears = (c: Choice, b: Build): boolean =>
  c.kind === 'passive' && oathText(c.id, c.rank, b)?.sworn === true;

export function describeChoice(c: Choice, b: Build): ChoiceText {
  switch (c.kind) {
    case 'skill': {
      const s = SKILLS[c.id];
      if (c.replaces)
        return {
          title: s.name,
          tag: `Replaces ${SKILLS[c.replaces].name}`,
          text: `${s.text} Keeps level ${c.level}.`,
          rarity: 2,
        };
      return c.level === 1
        ? { title: s.name, tag: 'New skill', text: s.text, rarity: 2 }
        : {
            title: s.name,
            tag: `Skill level ${c.level}`,
            text: s.upgrades[c.level - 2],
            rarity: 2,
          };
    }
    case 'passive': {
      const s = PASSIVES[c.id];
      return {
        title: s.name[b.faction],
        tag: `Rank ${c.rank} of ${s.max}`,
        text: passiveText(c.id, b.faction),
        rarity: 1,
        oath: oathText(c.id, c.rank, b),
      };
    }
    case 'relic': {
      const s = RELICS[c.id];
      return { title: s.name, tag: 'Relic', text: s.text, rarity: s.rarity };
    }
    case 'weapon': {
      const w = c.weapon;
      const spec = WEAPON_SPECS[w.cls];
      const affix = affixText(w);
      return {
        title: weaponName(w),
        tag: `${RARITY_NAMES[w.rarity]} ${spec.label}`,
        text: `${spec.power}.${w.rarity ? ` +${w.rarity * 16}% damage` : ''}${affix ? `, ${affix.toLowerCase()}` : ''}${w.rarity ? '.' : ''}`,
        rarity: w.rarity,
      };
    }
    case 'heal':
      return { title: 'Restoration', tag: 'Heal', text: 'Restore all health.', rarity: 0 };
    case 'mastery': {
      const m = MASTERIES[c.id];
      return { title: m.name, tag: `Rank ${c.rank}`, text: m.text, rarity: 3 };
    }
  }
}
