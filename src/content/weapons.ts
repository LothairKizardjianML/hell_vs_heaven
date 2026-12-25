import type { Box } from '../core/math';
import { sweepBounds } from '../sim/swing';
import type { Faction } from './factions';
import type { Rng } from '../core/rng';
import { FORGED_ARMS } from './forge';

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

/** What one stretch of active frames deals. */
export interface HitWindow {
  from: number;
  to: number;
  dmg: number;
  /** Launch angle in degrees: 0 forward, 90 up, -90 down. */
  angle: number;
  /** Launch speed at 0%, and how much each percent adds. */
  base: number;
  growth: number;
}

export type MoveId =
  | 'light1'
  | 'light2'
  | 'light3'
  | 'up'
  | 'low'
  | 'air'
  | 'airUp'
  | 'spike'
  | 'heavy'
  | 'heavyUp'
  | 'slam';

/** Swing trail: an arc around the shoulder from one angle to another, or a stab line. */
export interface Trail {
  kind: 'arc' | 'stab';
  from: number;
  to: number;
  r: number;
}

export interface Move {
  id: MoveId;
  startup: number;
  active: number;
  total: number;
  windows: HitWindow[];
  /** Bounds of the hit area, relative to the feet, facing right. */
  box: Box;
  heavy: boolean;
  /** Frame at which holding the button starts a charge. */
  chargeAt?: number;
  /** Speed given on one frame. */
  lunge?: { at: number; vx: number; vy?: number };
  /** Stays active until landing, then makes a shockwave. */
  untilLand?: boolean;
  trail: Trail;
}

interface ClassSpec {
  label: string;
  reach: number;
  /** Multiplies every frame count. Lower is faster. */
  pace: number;
  dmg: number;
  kb: number;
  thick: number;
  /**
   * Extra damage of the first and the last blow of a string. A high opener suits players who land
   * one hit at a time, a high finisher those who land all three.
   */
  open: number;
  finish: number;
  stab: boolean;
  /** Angles of sweeps that differ from the usual ones. */
  sweeps?: Partial<Record<MoveId, readonly [number, number]>>;
  name: string;
  /** What it does that no other weapon does. */
  power: string;
}

export const WEAPON_SPECS: Record<WeaponClass, ClassSpec> = {
  hellfang: {
    label: 'Greatsword',
    reach: 31,
    pace: 1.02,
    dmg: 1.02,
    kb: 1,
    thick: 24,
    open: 1.05,
    finish: 0.9,
    stab: false,
    name: 'Hellfang',
    power: 'Third combo hits and heavy hits set foes on fire',
  },
  scythe: {
    label: 'Scythe',
    reach: 40,
    pace: 1.14,
    dmg: 0.91,
    kb: 1,
    thick: 26,
    open: 0.9,
    finish: 1.2,
    stab: false,
    sweeps: { light1: [130, -45], light3: [140, -75], heavy: [155, -80], low: [-85, 5] },
    name: 'Harvester',
    power: 'Cuts deeper the more a foe is hurt, up to +30%',
  },
  maul: {
    label: 'Maul',
    reach: 34,
    pace: 1.14,
    dmg: 1.05,
    kb: 1.05,
    thick: 30,
    open: 0.75,
    finish: 1.4,
    stab: false,
    name: 'Skullmaul',
    power: 'Third combo hits and heavy hits send fire along the ground',
  },
  claws: {
    label: 'Claws',
    reach: 25,
    pace: 0.89,
    dmg: 1.03,
    kb: 1,
    thick: 24,
    open: 1.4,
    finish: 0.75,
    stab: false,
    name: 'Ripper Claws',
    power: 'Each hit in a row deals 4% more, up to +24%',
  },
  blade: {
    label: 'Sword',
    reach: 30,
    pace: 0.98,
    dmg: 1.03,
    kb: 1,
    thick: 24,
    open: 1.05,
    finish: 0.85,
    stab: false,
    name: 'Dawnblade',
    power: 'Third combo hits and heavy hits that land veil you',
  },
  lance: {
    label: 'Lance',
    reach: 42,
    pace: 1.03,
    dmg: 1,
    kb: 1.12,
    thick: 20,
    open: 0.95,
    finish: 1.2,
    stab: true,
    name: 'Seraph Lance',
    power: 'Hits with the tip deal 25% more and mark',
  },
  censer: {
    label: 'Censer',
    reach: 34,
    pace: 1.12,
    dmg: 0.79,
    kb: 0.9,
    thick: 26,
    open: 0.9,
    finish: 1.15,
    stab: false,
    sweeps: { light3: [180, -180], air: [180, -180], heavy: [200, -160], low: [-110, 20] },
    name: 'Vigil Censer',
    power: 'Swings all around. Heavy swings leave searing smoke that marks',
  },
  bow: {
    label: 'Bow',
    reach: 13,
    pace: 1.1,
    dmg: 0.69,
    kb: 0.84,
    thick: 20,
    open: 1,
    finish: 0.8,
    stab: true,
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

function buildMoves(c: ClassSpec): Record<MoveId, Move> {
  const f = (n: number): number => Math.max(2, Math.round(n * c.pace));
  const move = (
    id: MoveId,
    startup: number,
    active: number,
    recovery: number,
    /** Centre and size of the hit area. Sweeps ignore it and hit where their arc is drawn. */
    area: Box,
    hit: { dmg: number; angle: number; base: number; growth: number },
    usual: Trail,
    extra: Partial<Move> = {},
  ): Move => {
    const [from, to] = c.sweeps?.[id] ?? [usual.from, usual.to];
    const trail = { ...usual, from, to };
    const s = f(startup);
    const a = Math.max(3, f(active));
    return {
      id,
      startup: s,
      active: a,
      total: s + a + f(recovery),
      heavy: false,
      trail,
      box:
        trail.kind === 'arc' && !extra.untilLand
          ? sweepBounds(trail.from, trail.to, trail.r)
          : { ...area, x: area.x - area.w / 2, y: area.y - area.h / 2 },
      windows: [
        {
          from: s,
          to: s + a,
          dmg: hit.dmg * c.dmg,
          angle: hit.angle,
          base: hit.base * c.kb,
          growth: hit.growth * c.kb,
        },
      ],
      ...extra,
    };
  };

  const r = c.reach;
  // Boxes for stabs, out to the tip of the drawn spear.
  const line = (k: number, h: number): Box => ({ x: ((r + 6) * k) / 2, y: -15, w: (r + 6) * k, h });
  const up = (k: number, w: number): Box => ({
    x: 2,
    y: -15 - ((r + 6) * k) / 2,
    w,
    h: (r + 6) * k,
  });
  const arc = (from: number, to: number, k = 1): Trail => ({
    kind: c.stab ? 'stab' : 'arc',
    from,
    to,
    r: (r + 6) * k,
  });

  return {
    light1: move(
      'light1',
      4,
      3,
      9,
      line(1, c.thick),
      { dmg: 8 * c.open, angle: 25, base: 1.9, growth: 0.008 },
      arc(80, -40),
      {
        lunge: { at: f(3), vx: 1.8 },
      },
    ),
    light2: move(
      'light2',
      4,
      3,
      10,
      line(1, c.thick),
      { dmg: 8, angle: 25, base: 1.9, growth: 0.008 },
      arc(-55, 65),
      {
        lunge: { at: f(3), vx: 1.8 },
      },
    ),
    light3: move(
      'light3',
      6,
      4,
      16,
      line(1.1, c.thick + 6),
      { dmg: 13 * c.finish, angle: 38, base: 3.6, growth: 0.055 },
      arc(120, -50, 1.1),
      {
        lunge: { at: f(5), vx: 2.8 },
      },
    ),
    up: move(
      'up',
      5,
      4,
      14,
      up(1, 22),
      { dmg: 10, angle: 86, base: 4.8, growth: 0.045 },
      arc(10, 150),
    ),
    low: move(
      'low',
      5,
      4,
      12,
      { x: r / 2 + 3, y: -6, w: r + 6, h: 14 },
      { dmg: 9, angle: 72, base: 3.6, growth: 0.022 },
      arc(-70, 0),
    ),
    air: move(
      'air',
      5,
      5,
      12,
      line(1, c.thick + 6),
      { dmg: 9, angle: 36, base: 2.7, growth: 0.055 },
      arc(110, -70),
    ),
    airUp: move(
      'airUp',
      5,
      4,
      13,
      up(1, 22),
      { dmg: 9, angle: 84, base: 3.4, growth: 0.055 },
      arc(10, 160),
    ),
    spike: move(
      'spike',
      7,
      5,
      15,
      { x: 2, y: r / 2 - 12, w: 22, h: r + 6 },
      { dmg: 11, angle: -80, base: 2.8, growth: 0.055 },
      arc(-20, -150),
    ),
    heavy: move(
      'heavy',
      13,
      4,
      21,
      line(1.25, c.thick + 6),
      { dmg: 19, angle: 38, base: 4.2, growth: 0.1 },
      arc(150, -50, 1.25),
      {
        heavy: true,
        chargeAt: f(9),
        lunge: { at: f(12), vx: 3.6 },
      },
    ),
    heavyUp: move(
      'heavyUp',
      11,
      5,
      21,
      up(1.2, 28),
      { dmg: 17, angle: 88, base: 4.4, growth: 0.1 },
      arc(-20, 190, 1.2),
      {
        heavy: true,
        chargeAt: f(8),
      },
    ),
    slam: move(
      'slam',
      10,
      60,
      16,
      { x: 2, y: r / 4 - 12, w: 28, h: r / 2 + 14 },
      { dmg: 15, angle: -70, base: 3, growth: 0.06 },
      arc(-90, -90),
      { heavy: true, untilLand: true, lunge: { at: f(10), vx: 0, vy: 9 } },
    ),
  };
}

export const MOVES = Object.fromEntries(
  WEAPON_CLASSES.map((k) => [k, buildMoves(WEAPON_SPECS[k])]),
) as Record<WeaponClass, Record<MoveId, Move>>;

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
