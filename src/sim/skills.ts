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

export const SKILL_CASTS: Record<SkillId, SkillCast> = {
  firebolt: {
    fire(w, f, level) {
      fan(f, countFor(level), 16, (vx, vy) =>
        w.shoot(
          'bolt',
          f.team,
          f.x + f.facing * 14,
          f.y - 15,
          vx * 5.4,
          vy * 5.4,
          hit(f, 12 * skillPower(level) * (level >= 5 ? 1.15 : 1), 40, 3, 0.026, {
            source: 'shot',
            burns: true,
          }),
          {
            r: 6,
            blast: 24,
            life: 80,
          },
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
        hit(f, 12 * skillPower(level), 48, 3.1, 0.025, { heavy: true }),
        f.struck,
      );
      if (level >= 3 && n % 3 === 0)
        w.zone('fire', f.team, f.x, f.y, 18, 16, hit(f, 3, 80, 0, 0, { soft: true }), {
          life: 90,
          every: 24,
        });
      return true;
    },
  },

  meteor: {
    fire(w, f, level) {
      const n = level >= 5 ? 4 : level >= 3 ? 2 : 1;
      skyTargets(w, f, n).forEach((p, i) =>
        w.zone(
          'meteor',
          f.team,
          p.x,
          p.y,
          46,
          44,
          hit(f, 21 * skillPower(level) * (level >= 5 ? 1.1 : 1), 72, 4.3, 0.048, {
            heavy: true,
            burns: true,
          }),
          {
            delay: 23 + i * 9,
            life: 6,
          },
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
      f.rage = (level >= 4 ? 7 : level >= 2 ? 6 : 5) * 60;
      f.rageLevel = level;
      w.blast(f.x, f.y - 13, 42, f.team, hit(f, 10, 42, 4.2, 0.026));
      w.emit('explode', f.x, f.y - 12, { n: 24, tag: 'rage' });
    },
  },

  lance: {
    fire(w, f, level) {
      fan(f, countFor(level), 9, (vx, vy) =>
        w.shoot(
          'lance',
          f.team,
          f.x + f.facing * 14,
          f.y - 15,
          vx * 8.5,
          vy * 8.5,
          hit(f, 13 * skillPower(level) * (level >= 5 ? 0.85 : 1), 32, 3, 0.028, {
            source: 'shot',
          }),
          {
            r: 6,
            life: 42,
            pierce: true,
          },
        ),
      );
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
        hit(f, 18 * skillPower(level), 84, 4.7, 0.045, { heavy: true }),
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
      const n = countFor(level);
      skyTargets(w, f, n).forEach((p, i) =>
        w.zone(
          'column',
          f.team,
          p.x,
          p.y,
          32,
          170,
          hit(f, 22 * skillPower(level), 80, 4.3, 0.05, { heavy: true }),
          {
            delay: 22 + i * 9,
            life: 9,
          },
        ),
      );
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
          hit(f, 13 * skillPower(level) * (level >= 5 ? 0.85 : 1), 55, 3, 0.03, { source: 'shot' }),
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
