import type { Faction } from './factions';
import type { Rng } from '../core/rng';

export type WeaponClass = 'blade' | 'spear' | 'hammer' | 'claws';
export const WEAPON_CLASSES: readonly WeaponClass[] = ['blade', 'spear', 'hammer', 'claws'];

export type Affix = 'none' | 'burning' | 'leeching' | 'swift' | 'keen';

export interface Weapon {
  cls: WeaponClass;
  /** 0 common, 1 rare, 2 epic, 3 legendary. */
  rarity: number;
  affix: Affix;
}

export const RARITY_NAMES = ['Common', 'Rare', 'Epic', 'Legendary'] as const;
export const RARITY_COLORS = [0xc9c2d6, 0x5fb4ff, 0xc77bff, 0xffb52e] as const;

/** One stretch of active frames. The box is relative to the feet, facing right. */
export interface HitWindow {
  from: number;
  to: number;
  x: number;
  y: number;
  w: number;
  h: number;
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
  stab: boolean;
  names: Record<Faction, string>;
  blurb: string;
}

export const WEAPON_SPECS: Record<WeaponClass, ClassSpec> = {
  blade: {
    label: 'Blade',
    reach: 30,
    pace: 1,
    dmg: 1,
    kb: 1,
    thick: 24,
    stab: false,
    names: { hell: 'Hellfang', heaven: 'Dawnblade' },
    blurb: 'Balanced reach and speed',
  },
  spear: {
    label: 'Spear',
    reach: 42,
    pace: 1.1,
    dmg: 0.92,
    kb: 0.98,
    thick: 15,
    stab: true,
    names: { hell: 'Trident of Dis', heaven: 'Seraph Lance' },
    blurb: 'Longest reach, narrow hits',
  },
  hammer: {
    label: 'Hammer',
    reach: 35,
    pace: 1.29,
    dmg: 1.55,
    kb: 1.2,
    thick: 30,
    stab: false,
    names: { hell: 'Skullmaul', heaven: 'Gavel of Dawn' },
    blurb: 'Slow, crushing launches',
  },
  claws: {
    label: 'Claws',
    reach: 23,
    pace: 0.76,
    dmg: 0.79,
    kb: 0.95,
    thick: 24,
    stab: false,
    names: { hell: 'Ripper Claws', heaven: 'Twin Rays' },
    blurb: 'Short reach, relentless speed',
  },
};

export const AFFIX_TEXT: Record<Affix, { name: string; text: string }> = {
  none: { name: '', text: '' },
  burning: { name: 'Searing', text: 'Hits burn' },
  leeching: { name: 'Thirsting', text: '+5% lifesteal' },
  swift: { name: 'Swift', text: '+10% move speed' },
  keen: { name: 'Keen', text: '+12% crit chance' },
};

function buildMoves(c: ClassSpec): Record<MoveId, Move> {
  const f = (n: number): number => Math.max(2, Math.round(n * c.pace));
  const move = (
    id: MoveId,
    startup: number,
    active: number,
    recovery: number,
    box: { x: number; y: number; w: number; h: number },
    hit: { dmg: number; angle: number; base: number; growth: number },
    trail: Trail,
    extra: Partial<Move> = {},
  ): Move => {
    const s = f(startup);
    const a = Math.max(3, f(active));
    return {
      id,
      startup: s,
      active: a,
      total: s + a + f(recovery),
      heavy: false,
      trail,
      windows: [
        {
          from: s,
          to: s + a,
          ...box,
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
  const front = { x: r / 2 + 3, y: -13, w: r + 6, h: c.thick };
  const wide = { x: r / 2 + 1, y: -15, w: r + 10, h: c.thick + 10 };
  const above = { x: 3, y: -26 - r / 2, w: c.stab ? 26 : 36, h: r + 8 };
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
      front,
      { dmg: 8, angle: 25, base: 1.9, growth: 0.008 },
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
      front,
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
      wide,
      { dmg: 13, angle: 38, base: 3.6, growth: 0.055 },
      arc(120, -50, 1.1),
      {
        lunge: { at: f(5), vx: 2.8 },
      },
    ),
    up: move('up', 5, 4, 14, above, { dmg: 10, angle: 86, base: 4.8, growth: 0.045 }, arc(10, 150)),
    low: move(
      'low',
      5,
      4,
      12,
      { x: r / 2 + 2, y: -5, w: r + 10, h: 14 },
      { dmg: 9, angle: 72, base: 3.6, growth: 0.022 },
      arc(-70, 0),
    ),
    air: move(
      'air',
      5,
      5,
      12,
      wide,
      { dmg: 9, angle: 36, base: 2.7, growth: 0.055 },
      arc(110, -70),
    ),
    airUp: move(
      'airUp',
      5,
      4,
      13,
      above,
      { dmg: 9, angle: 84, base: 3.4, growth: 0.055 },
      arc(10, 160),
    ),
    spike: move(
      'spike',
      7,
      5,
      15,
      { x: 2, y: r / 2 - 6, w: 26, h: r + 10 },
      { dmg: 11, angle: -80, base: 2.8, growth: 0.055 },
      arc(-20, -150),
    ),
    heavy: move(
      'heavy',
      13,
      4,
      21,
      wide,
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
      { ...above, w: above.w + 8 },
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
      { x: 0, y: -6, w: 28, h: 26 },
      { dmg: 15, angle: -70, base: 3, growth: 0.06 },
      arc(-90, -90),
      { heavy: true, untilLand: true, lunge: { at: f(10), vx: 0, vy: 9 } },
    ),
  };
}

export const MOVES = Object.fromEntries(
  WEAPON_CLASSES.map((k) => [k, buildMoves(WEAPON_SPECS[k])]),
) as Record<WeaponClass, Record<MoveId, Move>>;

export function weaponName(w: Weapon, faction: Faction): string {
  const base = WEAPON_SPECS[w.cls].names[faction];
  return w.affix === 'none' ? base : `${AFFIX_TEXT[w.affix].name} ${base}`;
}

export function rollWeapon(rng: Rng, depth: number, avoid?: WeaponClass): Weapon {
  const roll = rng.next() + depth * 0.035;
  const rarity = roll > 1.12 ? 3 : roll > 0.82 ? 2 : roll > 0.4 ? 1 : 0;
  const cls = rng.pick(WEAPON_CLASSES.filter((c) => c !== avoid));
  const affix = rarity === 0 ? 'none' : rng.pick(['burning', 'leeching', 'swift', 'keen'] as const);
  return { cls, rarity, affix };
}
