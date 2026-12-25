import { addMark, addVeil } from './combat';
import type { Entity, Fighter, Hit } from './entities';
import type { World } from './world';
import {
  ULTIMATE,
  WEAPON_SPECS,
  type Move,
  type MoveId,
  type WeaponClass,
} from '../content/weapons';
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
  /** Runs when a blow breaks the owner's veil. */
  unveiled?(w: World, f: Fighter): void;
}

/** Whether a fighter wields a forged weapon, whose own power is awake. */
export const awake = (f: Fighter): boolean =>
  f.build.weapon.rarity === ULTIMATE && f.build.weapon.cls === f.moveCls;

/** What the awakened powers deal. None of them counts as a blow of the weapon itself. */
const AWAKE = {
  fissure: 3.2,
  reaper: 4,
  thorns: 7,
  dawn: 6,
  storm: 9,
  /** How much hotter the fire of the Worldbreaker is. */
  quake: 1.6,
} as const;

/** A hit by something the weapon sent out. */
const sent = (
  f: Fighter,
  source: Hit['source'],
  dmg: number,
  angle: number,
  base: number,
  growth: number,
  extra: Partial<Hit> = {},
): Hit => ({
  dmg,
  angle,
  base,
  growth,
  dir: f.facing,
  heavy: false,
  source,
  element: f.faction === 'hell' ? 'fire' : 'holy',
  attacker: f,
  ...extra,
});

/** Share of its veil that the Dawnblade gives in a duel, where a whole one won it too much. */
const DUEL_VEIL = 0.55;

/** Hits in a row that Ripper Claws count, and how long they wait for the next. */
const FRENZY = { most: 6, each: 0.04, time: 100 } as const;

const isBig = (f: Fighter, m: { heavy: boolean }): boolean => m.heavy || f.move === 'light3';

/** Blows of the maul that shake the ground. */
const QUAKES: readonly MoveId[] = ['light3', 'heavy', 'heavyLow', 'finish'];

/** How hurt someone is, from 0 to 1. */
const wounds = (w: World, t: Entity): number =>
  t.type === 'enemy'
    ? 1 - t.hp / t.maxHp
    : w.mode === 'arena'
      ? Math.min(1, t.percent / 120)
      : 1 - t.hp / t.stats.maxHp;

/** From this far on, the lance hits with its tip. */
export const TIP = WEAPON_SPECS.lance.reach * 0.52;

const isTip = (f: Fighter, t: Entity): boolean =>
  Math.hypot(t.x - f.x, t.y - t.h / 2 - (f.y - 15)) - t.w / 2 > TIP;

export const ARMS: Record<WeaponClass, Arm> = {
  hellfang: {
    burns: isBig,
    swing(w, f, m) {
      if (!awake(f) || !m.heavy || !f.grounded) return;
      const x = f.x + f.facing * 46;
      const y = w.map.floorBelow(x, f.y - 8, 2);
      if (y === null) return;
      const hit = sent(f, 'zone', AWAKE.fissure, 80, 0, 0, { soft: true, burns: true });
      w.zone('fire', f.team, x, y, 70, 18, hit, { life: 110, every: 24 });
    },
  },

  scythe: {
    power: (w, _f, t) => 1 + 0.3 * Math.max(0, wounds(w, t)),
    swing(w, f, m) {
      if (!awake(f) || !m.heavy || m.untilLand) return;
      const up = f.move === 'heavyUp';
      w.shoot(
        'reaper',
        f.team,
        f.x + f.facing * 12,
        f.y - 16,
        up ? f.facing * 1.6 : f.facing * 6,
        up ? -5.6 : 0,
        // It wounds without a stagger, or its owner could follow up every time for free.
        sent(f, 'shot', AWAKE.reaper, 60, 0, 0, { soft: true }),
        { r: 11, life: 80, pierce: true, returns: true, ghost: true },
      );
    },
  },

  maul: {
    swing(w, f, m) {
      if (!f.grounded || !QUAKES.includes(f.move)) return;
      const both = awake(f) || f.move === 'heavyLow';
      const far = awake(f) ? 1.5 : 1;
      const hot = awake(f) ? AWAKE.quake : 1;
      for (const dir of both ? [f.facing, -f.facing] : [f.facing])
        w.shoot(
          'shock',
          f.team,
          f.x + dir * 26,
          f.y - 7,
          dir * 4.6,
          0,
          sent(f, 'shot', (m.heavy ? 8 : 5) * hot, 70, 2.6, 0.012, { dir, burns: true }),
          { r: 8, life: Math.round((m.heavy ? 26 : 16) * far), pierce: true },
        );
    },
  },

  claws: {
    power: (_w, f) => 1 + FRENZY.each * f.frenzy,
    land(w, f, t) {
      f.frenzy = Math.min(FRENZY.most, f.frenzy + 1);
      f.frenzyT = FRENZY.time;
      if (!awake(f) || f.frenzy < FRENZY.most) return;
      f.frenzy = 0;
      w.blast(t.x, t.y - t.h / 2, 32, f.team, sent(f, 'proc', AWAKE.thorns, 60, 2.8, 0.022));
    },
  },

  blade: {
    land(w, f, _t, hit) {
      const k = w.mode === 'arena' ? DUEL_VEIL : 1;
      if (isBig(f, hit)) addVeil(w, f, (hit.heavy ? 0.75 : 0.5) * k);
    },
    unveiled(w, f) {
      if (!awake(f)) return;
      w.blast(f.x, f.y - f.h / 2, 44, f.team, sent(f, 'proc', AWAKE.dawn, 50, 4.2, 0.02));
    },
  },

  lance: {
    power: (_w, f, t) => (isTip(f, t) ? 1.25 : 1),
    land(w, f, t, hit) {
      if (!isTip(f, t)) return;
      addMark(w, f, t);
      if (awake(f) && hit.heavy)
        w.zone('bolt', f.team, t.x, t.y, 26, 150, sent(f, 'proc', AWAKE.storm, 65, 2.2, 0.02), {
          delay: 8,
          life: 7,
        });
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
        sent(f, 'zone', 2.6, 80, 0, 0, { soft: true }),
        awake(f) ? { life: 170, every: 30, follow: 0.8 } : { life: 110, every: 30 },
      );
    },
  },

  bow: {
    swing(w, f, m) {
      if (!m.arrows.length) return;
      const [win] = m.windows;
      const speed = m.heavy ? 10.5 : 8.5;
      const power = 1 + 0.45 * (f.charge / FULL_CHARGE);
      // The first arrow is the shot itself, and hits nobody whom the bow has struck. The others only
      // fly along, but for one that is loosed the other way.
      const more = awake(f) && m.heavy ? [m.arrows[0] + 9, m.arrows[0] - 9] : [];
      [...m.arrows, ...more].forEach((deg, i) => {
        const a = deg * DEG;
        const whole = i === 0 || deg > 90;
        const share = whole ? 1 : 0.2;
        const dir = deg > 90 ? -f.facing : f.facing;
        const hit = sent(
          f,
          'shot',
          win.dmg * power * share,
          win.angle,
          win.base * (whole ? 1 : 0.45),
          win.growth * share,
          { heavy: m.heavy && whole, arm: true, dir },
        );
        const x = f.x + dir * 10;
        const [vx, vy] = [Math.cos(a) * speed * f.facing, -Math.sin(a) * speed];
        w.shoot('arrow', f.team, x, f.y - 16, vx, vy, hit, {
          r: m.heavy ? 6 : 5,
          life: m.heavy ? 26 : 17,
          pierce: m.heavy,
          ...(whole && { struck: f.struck }),
        });
      });
      w.emit('shoot', f.x, f.y - 15, { tag: 'arrow' });
    },
  },
};

/** Frames of a full charge, as in the fighter's own rules. */
const FULL_CHARGE = 40;
