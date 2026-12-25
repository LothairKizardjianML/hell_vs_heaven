import type { Box } from '../core/math';
import { STAB_HALF, stabBounds, sweepBounds } from '../sim/swing';
import type { Faction } from './factions';
import type { Rng } from '../core/rng';
import { FORGED_ARMS } from './forge';
import { MOVESETS, type BodyId, type MoveId, type Sketch } from './movesets';

export type { MoveId } from './movesets';

/** The first four belong to Hell, the others to Heaven. No side can wield the other's. */
export type WeaponClass =
  'hellfang' | 'scythe' | 'maul' | 'claws' | 'blade' | 'lance' | 'censer' | 'bow';
export const ARSENAL: Record<Faction, readonly WeaponClass[]> = {
  hell: ['hellfang', 'scythe', 'maul', 'claws'],
  heaven: ['blade', 'lance', 'censer', 'bow'],
};
export const WEAPON_CLASSES: readonly WeaponClass[] = [...ARSENAL.hell, ...ARSENAL.heaven];

export const isWeaponClass = (id: string): id is WeaponClass =>
  (WEAPON_CLASSES as readonly string[]).includes(id);

/** What everyone starts with. */
export const starter = (f: Faction): Weapon => ({ cls: ARSENAL[f][0], rarity: 0, affixes: [] });

export type Affix =
  | 'burning'
  | 'leeching'
  | 'swift'
  | 'keen'
  | 'heavy'
  | 'warding'
  | 'hale'
  | 'charging'
  | 'learned'
  | 'winged';

export interface Weapon {
  cls: WeaponClass;
  /** Index into RARITY_NAMES. */
  rarity: number;
  /** One for each step of rarity above common. The first gives the weapon its epithet. */
  affixes: readonly Affix[];
}

export const RARITY_NAMES = ['Common', 'Rare', 'Epic', 'Legendary', 'Ultimate'] as const;
export const RARITY_COLORS = [0xc9c2d6, 0x5fb4ff, 0xc77bff, 0xffb52e, 0xff4e3a] as const;
/** The last rarity never drops. Such things have to be forged from others. */
export const ULTIMATE = 4;
/** Extra damage of a weapon by rarity. */
export const RARITY_POWER = [0, 0.15, 0.3, 0.45, 0.52] as const;

/** Draws a rarity below ultimate, and no lower than `least`. Better ones grow likelier with depth. */
export function rollRarity(rng: Rng, depth: number, least = 0): number {
  const luck = Math.min(2.4, 1 + depth * 0.06);
  const weights = [40, 34 * luck, 16 * luck ** 2, 4.5 * luck ** 3].map((n, i) =>
    i < least ? 0 : n,
  );
  let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
  return Math.max(
    least,
    weights.findIndex((w) => (roll -= w) < 0),
  );
}

/** What one stroke of a move deals, where, and when. */
export interface HitWindow {
  from: number;
  to: number;
  dmg: number;
  /** Launch angle in degrees: 0 forward, 90 up, -90 down. */
  angle: number;
  /** Launch speed at 0%, and how much each percent adds. */
  base: number;
  growth: number;
  /** Throws foes away from the striker, whichever side they are on. */
  out: boolean;
  trail: Trail;
  /** Bounds of the hit area, relative to the feet, facing right. */
  box: Box;
}

/** Swing trail: an arc around the shoulder from one angle to another, or a stab along one. */
export interface Trail {
  kind: 'arc' | 'stab';
  from: number;
  to: number;
  r: number;
}

export interface Move {
  id: MoveId;
  startup: number;
  /** From the first frame that hurts to the last, with the pauses in between. */
  active: number;
  total: number;
  /** One for each stroke, in order. */
  windows: HitWindow[];
  heavy: boolean;
  /** Frame at which holding the button starts a charge. */
  chargeAt?: number;
  /** Speed given on one frame. */
  lunge?: { at: number; vx: number; vy?: number };
  /** Leaps after whoever it hits, this fast. */
  hop?: number;
  /** Stays active until landing, then makes a shockwave. */
  untilLand?: boolean;
  /** What a hit can be cancelled into. */
  links: readonly MoveId[];
  arrows: readonly number[];
  body: BodyId;
}

interface ClassSpec {
  label: string;
  reach: number;
  dmg: number;
  kb: number;
  name: string;
  /** What it does that no other weapon does. */
  power: string;
}

export const WEAPON_SPECS: Record<WeaponClass, ClassSpec> = {
  hellfang: {
    label: 'Greatsword',
    reach: 31,
    dmg: 0.99,
    kb: 1,
    name: 'Hellfang',
    power: 'Third combo hits and heavy hits set foes on fire',
  },
  scythe: {
    label: 'Scythe',
    reach: 40,
    dmg: 0.88,
    kb: 1,
    name: 'Harvester',
    power: 'Cuts deeper the more a foe is hurt, up to +30%',
  },
  maul: {
    label: 'Maul',
    reach: 34,
    dmg: 1.03,
    kb: 1.05,
    name: 'Skullmaul',
    power: 'Third combo hits and heavy hits send fire along the ground',
  },
  claws: {
    label: 'Claws',
    reach: 25,
    dmg: 1.17,
    kb: 1,
    name: 'Ripper Claws',
    power: 'Each hit in a row deals 4% more, up to +24%',
  },
  blade: {
    label: 'Sword',
    reach: 30,
    dmg: 0.97,
    kb: 1,
    name: 'Dawnblade',
    power: 'Third combo hits and heavy hits that land veil you',
  },
  lance: {
    label: 'Lance',
    reach: 42,
    dmg: 0.98,
    kb: 1.12,
    name: 'Seraph Lance',
    power: 'Hits with the tip deal 25% more and mark',
  },
  censer: {
    label: 'Censer',
    reach: 34,
    dmg: 0.71,
    kb: 0.9,
    name: 'Vigil Censer',
    power: 'Swings all around. Heavy swings leave searing smoke that marks',
  },
  bow: {
    label: 'Bow',
    reach: 13,
    dmg: 0.94,
    kb: 0.84,
    name: 'Choir Bow',
    power: 'Looses arrows that mark. Heavy arrows go through foes',
  },
};

export const AFFIXES: Record<Affix, { name: string; text: string }> = {
  burning: { name: 'Searing', text: 'hits burn' },
  leeching: { name: 'Thirsting', text: '+5% lifesteal' },
  swift: { name: 'Swift', text: '+10% move speed' },
  keen: { name: 'Keen', text: '+12% crit chance' },
  heavy: { name: 'Brutal', text: '+10% launch power' },
  warding: { name: 'Warding', text: '-6% damage taken' },
  hale: { name: 'Hale', text: '+25 health' },
  charging: { name: 'Charging', text: '+15% for blows struck at a run' },
  learned: { name: 'Learned', text: '-8% spell cooldowns' },
  winged: { name: 'Winged', text: '+1 air jump' },
};
const AFFIX_IDS = Object.keys(AFFIXES) as Affix[];

/** Fire for Hell and light for Heaven, by the same affix. */
export const affixText = (w: Weapon, a: Affix): string =>
  a !== 'burning' || !ARSENAL.heaven.includes(w.cls)
    ? AFFIXES[a].text
    : marksAnyway(w.cls)
      ? 'harsher verdicts'
      : 'hits mark';

/** Whether every hit of a weapon marks by itself. */
export const marksAnyway = (cls: WeaponClass): boolean => cls === 'bow';

const HEAVY: readonly MoveId[] = ['heavy', 'heavyUp', 'heavyLow', 'slam', 'finish'];
const CHARGED: readonly MoveId[] = ['heavy', 'heavyUp', 'heavyLow'];

function buildMove(c: ClassSpec, id: MoveId, s: Sketch): Move {
  const falls = id === 'slam';
  let at = s.wind;
  const windows = s.strokes.map(({ shape: [kind, from, to, k], hit, on, gap = 0, out = false }) => {
    const [dmg, angle, base, growth] = hit;
    const trail: Trail = { kind, from, to, r: (c.reach + 6) * k };
    const w: HitWindow = {
      from: at,
      to: at + on,
      dmg: dmg * c.dmg,
      angle,
      base: base * c.kb,
      growth: growth * c.kb,
      out,
      trail,
      box: falls
        ? { x: -12, y: -19, w: 28, h: c.reach / 2 + 14 }
        : kind === 'arc'
          ? sweepBounds(from, to, trail.r)
          : stabBounds(from, trail.r, STAB_HALF),
    };
    at += on + gap;
    return w;
  });
  const active = windows[windows.length - 1].to - s.wind;
  return {
    id,
    startup: s.wind,
    active,
    total: s.wind + active + s.rest,
    windows,
    heavy: HEAVY.includes(id),
    chargeAt: CHARGED.includes(id) ? Math.round(s.wind * 0.7) : undefined,
    lunge: s.go && { at: s.go[0], vx: s.go[1], vy: s.go[2] },
    hop: s.hop,
    untilLand: falls || undefined,
    links: s.links ?? [],
    arrows: s.arrows ?? [],
    body: s.body,
  };
}

export const MOVES = Object.fromEntries(
  WEAPON_CLASSES.map((k) => [
    k,
    Object.fromEntries(
      Object.entries(MOVESETS[k]).map(([id, s]) => [
        id,
        buildMove(WEAPON_SPECS[k], id as MoveId, s),
      ]),
    ),
  ]),
) as Record<WeaponClass, Record<MoveId, Move>>;

/** The stroke under way, or the last one that was, `t` frames into a move. */
export function strokeOf({ windows }: Move, t: number): HitWindow {
  let i = windows.length - 1;
  while (i > 0 && t < windows[i].from) i--;
  return windows[i];
}

export function weaponName(w: Weapon): string {
  if (w.rarity === ULTIMATE) return FORGED_ARMS[w.cls].name;
  const base = WEAPON_SPECS[w.cls].name;
  return w.affixes.length ? `${AFFIXES[w.affixes[0]].name} ${base}` : base;
}

/** What a weapon does, in the words of its cards. */
export function weaponText(w: Weapon): string {
  const extra = [
    ...(w.rarity ? [`+${Math.round(RARITY_POWER[w.rarity] * 100)}% damage`] : []),
    ...w.affixes.map((a) => affixText(w, a)),
  ];
  const forged = w.rarity === ULTIMATE ? ` ${FORGED_ARMS[w.cls].text}.` : '';
  return `${WEAPON_SPECS[w.cls].power}.${forged}${extra.length ? ` ${extra.join(', ')}.` : ''}`;
}

export function rollWeapon(
  rng: Rng,
  depth: number,
  side: Faction,
  avoid?: WeaponClass,
  least = 0,
): Weapon {
  const rarity = rollRarity(rng, depth, least);
  const cls = rng.pick(ARSENAL[side].filter((c) => c !== avoid));
  return { cls, rarity, affixes: rng.shuffle(AFFIX_IDS).slice(0, rarity) };
}
