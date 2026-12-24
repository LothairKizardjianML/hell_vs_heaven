import type { Box } from '../core/math';
import { sweepBounds } from '../sim/swing';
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
  names: Record<Faction, string>;
  blurb: string;
}

export const WEAPON_SPECS: Record<WeaponClass, ClassSpec> = {
  blade: {
    label: 'Blade',
    reach: 30,
    pace: 1,
    dmg: 0.97,
    kb: 1,
    thick: 24,
    open: 1.05,
    finish: 0.85,
    stab: false,
    names: { hell: 'Hellfang', heaven: 'Dawnblade' },
    blurb: 'Balanced reach and speed',
  },
  spear: {
    label: 'Spear',
    reach: 42,
    pace: 1.02,
    dmg: 1.02,
    kb: 1.05,
    thick: 20,
    open: 0.95,
    finish: 1.25,
    stab: true,
    names: { hell: 'Trident of Dis', heaven: 'Seraph Lance' },
    blurb: 'Longest reach, narrow hits',
  },
  hammer: {
    label: 'Hammer',
    reach: 35,
    pace: 1.14,
    dmg: 1.04,
    kb: 1.04,
    thick: 30,
    open: 0.7,
    finish: 1.45,
    stab: false,
    names: { hell: 'Skullmaul', heaven: 'Gavel of Dawn' },
    blurb: 'Slow, crushing launches',
  },
  claws: {
    label: 'Claws',
    reach: 25,
    pace: 0.89,
    dmg: 0.98,
    kb: 1,
    thick: 24,
    open: 1.5,
    finish: 0.72,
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
    /** Centre and size of the hit area. Sweeps ignore it and hit where their arc is drawn. */
    area: Box,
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
