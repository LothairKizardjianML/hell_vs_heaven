import type { Fighter, Hit } from './entities';
import type { World } from './world';
import { boxOf } from './body';
import { skillPower, type SkillId } from '../content/skills';
import { B } from '../core/buttons';
import { DEG } from '../core/math';

interface SkillCast {
  /** Runs once, on the cast frame. */
  fire(w: World, f: Fighter, level: number): void;
  /** Runs each frame after the cast. Returns true while it controls movement. */
  during?(w: World, f: Fighter, level: number): boolean;
  /** Runs when a lasting effect ends. */
  end?(w: World, f: Fighter, level: number): void;
}

function hit(
  f: Fighter,
  dmg: number,
  angle: number,
  base: number,
  growth: number,
  extra: Partial<Hit> = {},
): Hit {
  return {
    dmg,
    angle,
    base,
    growth,
    dir: f.facing,
    heavy: false,
    source: 'skill',
    element: f.faction === 'hell' ? 'fire' : 'holy',
    attacker: f,
    ...extra,
  };
}

/** Points a shot at the held direction, or straight ahead. */
function aim(f: Fighter): number {
  const y = (f.input & B.Up ? 1 : 0) - (f.input & B.Down && !f.grounded ? 1 : 0);
  const x = f.input & (B.Left | B.Right) ? 1 : 0;
  return y === 0 ? 0 : x ? y * 40 : y * 78;
}

/** Fires `n` shots in a fan around the aimed angle. */
function fan(f: Fighter, n: number, spread: number, each: (vx: number, vy: number) => void): void {
  const a = aim(f);
  for (let i = 0; i < n; i++) {
    const deg = a + (i - (n - 1) / 2) * spread;
    each(Math.cos(deg * DEG) * f.facing, -Math.sin(deg * DEG));
  }
}

const countFor = (level: number): number => (level >= 5 ? 3 : level >= 3 ? 2 : 1);

/** Where a skill from the sky should land: on foes first, else ahead. */
function skyTargets(w: World, f: Fighter, n: number): { x: number; y: number }[] {
  const foes = [...w.foes(f.team)]
    .map((e) => ({ e, d: Math.hypot(e.x - f.x, e.y - f.y) }))
    .filter((o) => o.d < 260)
    .sort((a, b) => a.d - b.d)
    .map((o) => o.e);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const foe = foes[i % Math.max(1, foes.length)];
    const spread = i < foes.length ? 0 : (i % 2 ? 1 : -1) * 34 * Math.ceil(i / 2);
    // Lead a moving foe a little.
    const x = foe ? foe.x + foe.vx * 14 + spread : f.x + f.facing * (70 + i * 36);
    const y = foe ? foe.y : f.y;
    out.push({ x, y: w.map.floorBelow(x, y - 4, 14) ?? y + 10 });
  }
  return out;
}

/** Leaves the ground burning where something fiery came down. */
function ablaze(
  w: World,
  at: { x: number; y: number; team: number; hit: Hit },
  width: number,
  life: number,
): void {
  const y = w.map.floorBelow(at.x, at.y - 8, 4);
  if (y === null) return;
  w.zone(
    'fire',
    at.team,
    at.x,
    y,
    width,
    16,
    {
      ...at.hit,
      dmg: 2.4,
      angle: 80,
      base: 0,
      growth: 0,
      source: 'zone',
      heavy: false,
      soft: true,
    },
    { life, every: 24 },
  );
}

/** What Blood Pact takes: a share of health in a run, percent in the arena. */
const PACT_PRICE = { run: 0.05, arena: 2 } as const;

export const SKILL_CASTS: Record<SkillId, SkillCast> = {
  firebolt: {
    fire(w, f, level) {
      // Lobbed just low enough that it never sails over a foe standing in its way, and leaves
      // the ground ablaze where it breaks.
      fan(f, countFor(level), 14, (vx, vy) =>
        w.shoot(
          'bolt',
          f.team,
          f.x + f.facing * 5,
          f.y - 18,
          vx * 4.9,
          vy * 4.9 - 1.2,
          hit(f, 11.5 * skillPower(level) * (level >= 5 ? 1.1 : 1), 48, 3, 0.026, {
            source: 'shot',
            burns: true,
          }),
          { r: 7, blast: 26, life: 90, gravity: 0.15, end: (s) => ablaze(w, s, 44, 100) },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'fire' });
    },
  },

  rush: {
    fire(w, f, level) {
      f.dashX = f.facing;
      f.dashY = 0;
      const up = (f.input & B.Up) !== 0;
      const down = (f.input & B.Down) !== 0 && !f.grounded;
      const side = (f.input & (B.Left | B.Right)) !== 0;
      if (up || down) {
        f.dashY = (up ? -1 : 1) * (side ? 0.75 : 1);
        f.dashX = side ? f.facing * 0.75 : 0;
      }
      f.invuln = Math.max(f.invuln, level >= 5 ? 18 : 14);
      w.emit('shoot', f.x, f.y - 12, { tag: 'fire' });
    },
    during(w, f, level) {
      const len = level >= 5 ? 16 : 12;
      const n = f.t - 5;
      if (n >= len) {
        if (n === len) {
          f.vx *= 0.35;
          f.vy *= 0.35;
          if (level >= 5) w.blast(f.x, f.y - 13, 34, f.team, hit(f, 10, 60, 3, 0.03));
        }
        return false;
      }
      f.vx = f.dashX * 8.4;
      f.vy = f.dashY * 8.4;
      const b = boxOf(f);
      w.strike(
        { x: b.x - 8, y: b.y - 2, w: b.w + 16, h: b.h + 4 },
        f.team,
        hit(f, 11 * skillPower(level), 48, 3, 0.024, { heavy: true }),
        f.struck,
      );
      if (level >= 3 && n % 3 === 0)
        w.zone('fire', f.team, f.x, f.y, 18, 16, hit(f, 3, 80, 0, 0, { soft: true, burns: true }), {
          life: 90,
          every: 24,
        });
      return true;
    },
  },

  meteor: {
    fire(w, f, level) {
      const n = level >= 5 ? 3 : level >= 3 ? 2 : 1;
      skyTargets(w, f, n).forEach((p, i) =>
        w.zone(
          'meteor',
          f.team,
          p.x,
          p.y,
          46,
          44,
          hit(f, 20 * skillPower(level), 72, 4.3, 0.048, {
            heavy: true,
            burns: true,
          }),
          { delay: 23 + i * 9, life: 6, end: (z) => ablaze(w, z, 56, level >= 3 ? 120 : 80) },
        ),
      );
    },
  },

  chain: {
    fire(w, f, level) {
      const speed = level >= 5 ? 12 : 9;
      const reach = level >= 5 ? 24 : level >= 4 ? 30 : 21;
      fan(f, 1, 0, (vx, vy) =>
        w.shoot(
          'chain',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * speed,
          vy * speed,
          hit(f, 17 * skillPower(level) * (level >= 5 ? 1.5 : 1), 24, 3, 0, {
            source: 'shot',
            pull: true,
            burns: level >= 3,
          }),
          {
            r: 7,
            life: reach,
            pierce: level >= 5,
          },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'chain' });
    },
  },

  eruption: {
    fire(w, f, level) {
      const n = level >= 3 ? 4 : 3;
      for (const dir of level >= 5 ? [f.facing, -f.facing] : [f.facing])
        for (let i = 0; i < n; i++) {
          const x = f.x + dir * (26 + i * 30);
          const y = w.map.floorBelow(x, f.y - 20, 12);
          if (y === null) continue;
          w.zone(
            'pillar',
            f.team,
            x,
            y,
            30,
            62,
            hit(f, 20 * skillPower(level), 78, 4.6, 0.05, { dir, burns: true }),
            {
              delay: 3 + i * 5,
              life: 10,
            },
          );
        }
    },
  },

  bloodpact: {
    fire(w, f, level) {
      // The price: it never kills, but it hurts.
      if (w.mode === 'run') f.hp = Math.max(1, f.hp - f.stats.maxHp * PACT_PRICE.run);
      else f.percent += PACT_PRICE.arena;
      f.rage = (level >= 4 ? 7 : level >= 2 ? 6 : 5) * 60;
      f.rageLevel = level;
      w.blast(f.x, f.y - 13, 42, f.team, hit(f, 10, 42, 4.2, 0.026));
      w.emit('explode', f.x, f.y - 12, { n: 24, tag: 'rage' });
    },
  },

  lance: {
    fire(w, f, level) {
      // They rise around the caster, then fly at the nearest foe one after another.
      const n = countFor(level) + 1;
      for (let i = 0; i < n; i++) {
        const a = (90 + (i - (n - 1) / 2) * 38) * DEG;
        w.shoot(
          'lance',
          f.team,
          f.x - Math.cos(a) * 24 * f.facing,
          f.y - 16 - Math.sin(a) * 22,
          f.facing * 8.5,
          0,
          hit(f, 8 * skillPower(level), 32, 2.6, 0.022, { source: 'shot' }),
          { r: 6, life: 40, pierce: true, wait: 14 + i * 9 },
        );
      }
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
    },
  },

  ascend: {
    fire(w, f, level) {
      f.invuln = Math.max(f.invuln, 9);
      f.vy = level >= 5 ? -10.5 : -9.4;
      w.emit('shoot', f.x, f.y - 12, { tag: 'holy' });
    },
    during(w, f, level) {
      const n = f.t - 4;
      if (n > 18) return false;
      const dir = (f.input & B.Right ? 1 : 0) - (f.input & B.Left ? 1 : 0);
      f.vx += (dir * 2.6 - f.vx) * 0.2;
      f.vy += 0.32;
      const b = boxOf(f);
      w.strike(
        { x: b.x - 11, y: b.y - 12, w: b.w + 22, h: b.h + 14 },
        f.team,
        hit(f, 20 * skillPower(level), 84, 4.9, 0.047, { heavy: true }),
        f.struck,
      );
      if (n === 18 && level >= 3) {
        const count = level >= 5 ? 10 : 6;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          w.shoot(
            'feather',
            f.team,
            f.x,
            f.y - 14,
            Math.cos(a) * 4.5,
            Math.sin(a) * 4.5,
            hit(f, level >= 5 ? 9 : 6, 45, 1.8, 0.012, { source: 'shot' }),
            {
              r: 4,
              life: 24,
              ghost: true,
            },
          );
        }
      }
      return true;
    },
  },

  judgment: {
    fire(w, f, level) {
      // One beam that walks after its foe and ends in a burst.
      const [p] = skyTargets(w, f, 1);
      const power = skillPower(level);
      w.zone('ray', f.team, p.x, p.y, 28, 170, hit(f, 3.4 * power, 80, 0, 0, { soft: true }), {
        delay: 20,
        life: level >= 5 ? 108 : 72,
        every: 12,
        follow: level >= 3 ? 1.55 : 1.15,
        end: (z) =>
          w.zone(
            'column',
            z.team,
            z.x,
            z.y,
            38,
            170,
            hit(f, 13 * power, 80, 4.2, 0.05, { heavy: true }),
            {
              delay: 8,
              life: 7,
            },
          ),
      });
    },
  },

  halo: {
    fire(w, f, level) {
      const size = level >= 3 ? 12 : 9;
      const speed = level >= 4 ? 8.2 : 6.6;
      fan(f, level >= 5 ? 2 : 1, 34, (vx, vy) =>
        w.shoot(
          'halo',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * speed,
          vy * speed,
          hit(f, 14.5 * skillPower(level) * (level >= 5 ? 0.85 : 1), 55, 3, 0.03, {
            source: 'shot',
          }),
          {
            r: size,
            life: 96,
            pierce: true,
            returns: true,
            ghost: true,
          },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
    },
  },

  aegis: {
    fire(w, f, level) {
      f.aegis = level >= 5 ? 168 : level >= 3 ? 156 : 120;
      w.emit('explode', f.x, f.y - 12, { n: 20, tag: 'aegis' });
    },
    end(w, f, level) {
      const k = 1 + (level >= 2 ? 0.4 : 0) + (level >= 4 ? 0.4 : 0);
      w.blast(f.x, f.y - 13, level >= 5 ? 62 : 46, f.team, hit(f, 12 * k, 45, 4, 0.026));
    },
  },

  sanctuary: {
    fire(w, f, level) {
      const k = level >= 5 ? 1.6 : 1;
      const y = w.map.floorBelow(f.x, f.y - 2, 10) ?? f.y;
      w.blast(f.x, f.y - 13, 44, f.team, hit(f, 9 * k, 40, 4.4, 0.026));
      w.zone(
        'sanctuary',
        f.team,
        f.x,
        y,
        level >= 3 ? 128 : 92,
        44,
        hit(f, 5 * k, 80, 0, 0, { soft: true }),
        {
          life: (level >= 4 ? 5 : 4) * 60,
          every: 30,
          heal: 6 * (level >= 2 ? 1.3 : 1) * k,
          owner: f,
        },
      );
    },
  },
};
