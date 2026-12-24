import { addMark, addVeil } from './combat';
import type { Entity, Fighter, Hit } from './entities';
import type { World } from './world';
import { WEAPON_SPECS, type Move, type MoveId, type WeaponClass } from '../content/weapons';
import { DEG } from '../core/math';

/** What one kind of weapon does beyond its swing. */
interface Arm {
  /** Runs on the first active frame of a move. */
  swing?(w: World, f: Fighter, m: Move): void;
  /** Multiplies the damage of a weapon hit. */
  power?(w: World, f: Fighter, t: Entity): number;
  /** Runs when a weapon hit lands. */
  land?(w: World, f: Fighter, t: Entity, hit: Hit): void;
  /** Whether a weapon hit sets a foe on fire. */
  burns?(f: Fighter, hit: Hit): boolean;
}

/** Hits in a row that Ripper Claws count, and how long they wait for the next. */
const FRENZY = { most: 6, each: 0.04, time: 100 } as const;

const isBig = (f: Fighter, m: { heavy: boolean }): boolean => m.heavy || f.move === 'light3';

/** How hurt someone is, from 0 to 1. */
const wounds = (w: World, t: Entity): number =>
  t.type === 'enemy'
    ? 1 - t.hp / t.maxHp
    : w.mode === 'arena'
      ? Math.min(1, t.percent / 120)
      : 1 - t.hp / t.stats.maxHp;

/** Which way each move sends an arrow, in degrees. Those left out loose none. */
const ARROWS: Partial<Record<MoveId, number>> = {
  light1: 0,
  light2: 0,
  light3: 4,
  up: 82,
  low: -4,
  air: 0,
  airUp: 82,
  spike: -58,
  heavy: 0,
  heavyUp: 86,
};

const isTip = (f: Fighter, t: Entity): boolean =>
  Math.hypot(t.x - f.x, t.y - t.h / 2 - (f.y - 15)) - t.w / 2 > WEAPON_SPECS.lance.reach * 0.52;

export const ARMS: Record<WeaponClass, Arm> = {
  hellfang: {
    burns: isBig,
  },

  scythe: {
    power: (w, _f, t) => 1 + 0.3 * Math.max(0, wounds(w, t)),
  },

  maul: {
    swing(w, f, m) {
      if (!f.grounded || !(f.move === 'light3' || f.move === 'heavy')) return;
      w.shoot(
        'shock',
        f.team,
        f.x + f.facing * 26,
        f.y - 7,
        f.facing * 4.6,
        0,
        {
          dmg: m.heavy ? 8 : 5,
          angle: 70,
          base: 2.6,
          growth: 0.012,
          dir: f.facing,
          heavy: false,
          source: 'shot',
          element: 'fire',
          attacker: f,
          burns: true,
        },
        { r: 8, life: m.heavy ? 26 : 16, pierce: true },
      );
    },
  },

  claws: {
    power: (_w, f) => 1 + FRENZY.each * f.frenzy,
    land(_w, f) {
      f.frenzy = Math.min(FRENZY.most, f.frenzy + 1);
      f.frenzyT = FRENZY.time;
    },
  },

  blade: {
    land(w, f, _t, hit) {
      if (isBig(f, hit)) addVeil(w, f, hit.heavy ? 0.75 : 0.5);
    },
  },

  lance: {
    power: (_w, f, t) => (isTip(f, t) ? 1.25 : 1),
    land(w, f, t) {
      if (isTip(f, t)) addMark(w, f, t);
    },
  },

  censer: {
    swing(w, f, m) {
      if (!m.heavy || m.untilLand) return;
      w.zone(
        'incense',
        f.team,
        f.x + f.facing * 14,
        f.y + 4,
        74,
        46,
        {
          dmg: 2.6,
          angle: 80,
          base: 0,
          growth: 0,
          dir: f.facing,
          heavy: false,
          source: 'zone',
          element: 'holy',
          attacker: f,
          soft: true,
        },
        { life: 110, every: 30 },
      );
    },
  },

  bow: {
    swing(w, f, m) {
      const deg = ARROWS[f.move];
      if (deg === undefined) return;
      const [win] = m.windows;
      const speed = m.heavy ? 10.5 : 8.5;
      const power = 1 + 0.45 * (f.charge / FULL_CHARGE);
      w.shoot(
        'arrow',
        f.team,
        f.x + f.facing * 10,
        f.y - 16,
        Math.cos(deg * DEG) * speed * f.facing,
        -Math.sin(deg * DEG) * speed,
        {
          dmg: win.dmg * power,
          angle: f.move === 'spike' ? 30 : win.angle,
          base: win.base,
          growth: win.growth,
          dir: f.facing,
          heavy: m.heavy,
          source: 'shot',
          element: 'holy',
          attacker: f,
          arm: true,
        },
        { r: m.heavy ? 6 : 5, life: m.heavy ? 26 : 17, pierce: m.heavy },
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'arrow' });
    },
  },
};

/** Frames of a full charge, as in the fighter's own rules. */
const FULL_CHARGE = 40;
