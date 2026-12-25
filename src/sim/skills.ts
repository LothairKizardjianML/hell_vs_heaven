import type { Fighter, Hit, Shot } from './entities';
import type { World } from './world';
import { boxOf } from './body';
import { Contact, addVeil } from './combat';
import type { Form } from '../content/forms';
import { skillPower, type SkillId } from '../content/skills';
import { B } from '../core/buttons';
import { DEG } from '../core/math';

interface SkillCast {
  /** Runs once, on the cast frame. */
  fire(w: World, f: Fighter, level: number, form: Form | 0): void;
  /** Runs each frame after the cast. Returns true while it controls movement. */
  during?(w: World, f: Fighter, level: number, form: Form | 0): boolean;
  /** Runs when a lasting effect ends. */
  end?(w: World, f: Fighter, level: number, form: Form | 0): void;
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

/** Frames from the start of Ascension in which it can turn into a dive. */
const PERCH = 80;

/** A dive from Ascension takes along whoever it meets on its way down. */
export function diveStrike(w: World, f: Fighter, level: number): void {
  const b = boxOf(f);
  const box = { x: b.x - 12, y: b.y - 6, w: b.w + 24, h: b.h + 22 };
  w.strike(box, f.team, hit(f, 7 * skillPower(level), 270, 7, 0.012), f.struck);
}

/** Where a dive from Ascension comes down. */
export function diveBurst(w: World, f: Fighter, level: number): void {
  w.blast(f.x, f.y - 14, 52, f.team, hit(f, 16 * skillPower(level), 58, 4, 0.022));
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

/** Splitting Skulls: two smaller ones leap on from where a skull broke. */
function splinter(w: World, s: Shot): void {
  for (const dir of [-1, 1]) {
    const bit = { ...s.hit, dmg: s.hit.dmg * 0.32, base: 2.2, growth: 0.016, dir };
    const flight = { r: 5, blast: 18, life: 70, gravity: 0.22 };
    w.shoot('ember', s.team, s.x - s.vx, s.y - s.vy - 4, dir * 2.3, -3.6, bit, flight);
  }
}

/** Endless Hunt: share of the cooldown that is left after striking a foe. */
const HUNT = 0.28;

/** Phalanx: how hard each of the seven lances hits, next to one of the usual four. */
const PHALANX = { run: 0.75, arena: 0.56 } as const;

/** What Blood Pact takes: a share of health in a run, percent in the arena. */
const PACT_PRICE = { run: 0.05, arena: 2 } as const;

export const SKILL_CASTS: Record<SkillId, SkillCast> = {
  firebolt: {
    fire(w, f, level, form) {
      const vast = form === 2;
      const land = (s: Shot): void => {
        ablaze(w, s, vast ? 100 : 44, vast ? 170 : 100);
        if (form === 1) splinter(w, s);
      };
      // Lobbed just low enough that it never sails over a foe standing in its way, and leaves
      // the ground ablaze where it breaks.
      fan(f, vast ? 1 : countFor(level), 14, (vx, vy) =>
        w.shoot(
          'bolt',
          f.team,
          f.x + f.facing * 5,
          f.y - 18,
          vx * 4.9,
          vy * 4.9 - 1.2,
          vast
            ? hit(f, 43, 45, 4.8, 0.046, { source: 'shot', burns: true, heavy: true })
            : hit(f, 11.5 * skillPower(level) * (level >= 5 ? 1.1 : 1), 48, 3, 0.026, {
                source: 'shot',
                burns: true,
              }),
          { r: vast ? 13 : 7, blast: vast ? 46 : 26, life: 90, gravity: 0.15, end: land },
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
    during(w, f, level, form) {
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
      const contact = w.strike(
        { x: b.x - 8, y: b.y - 2, w: b.w + 16, h: b.h + 4 },
        f.team,
        hit(f, 11 * skillPower(level), 48, 3, 0.024, { heavy: true }),
        f.struck,
      );
      if (form === 1 && contact === Contact.Hit) {
        const slot = f.build.skills[0]?.id === 'rush' ? 0 : 1;
        f.cd[slot] = Math.min(f.cd[slot], f.cdMax[slot] * HUNT);
      }
      if (form === 2 && n % 4 === 1) {
        const y = w.map.floorBelow(f.x, f.y - 20, 8);
        const fire = hit(f, 13, 76, 3.6, 0.034, { burns: true });
        if (y !== null) w.zone('pillar', f.team, f.x, y, 28, 62, fire, { delay: 7, life: 9 });
      }
      if (level >= 3 && n % 3 === 0)
        w.zone('fire', f.team, f.x, f.y, 18, 16, hit(f, 3, 80, 0, 0, { soft: true, burns: true }), {
          life: 90,
          every: 24,
        });
      return true;
    },
  },

  meteor: {
    fire(w, f, level, form) {
      if (form) {
        const [p] = skyTargets(w, f, 1);
        const small = form === 1;
        for (let i = 0; i < (small ? 7 : 1); i++) {
          const x = p.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22;
          const y = small ? w.map.floorBelow(x, p.y - 40, 10) : p.y;
          if (y === null) continue;
          const blow = small
            ? hit(f, 24, 72, 2.9, 0.034, { burns: true })
            : hit(f, 56, 72, 5.6, 0.056, { heavy: true, burns: true });
          const [size, tall] = small ? [32, 40] : [112, 92];
          w.zone('meteor', f.team, x, y, size, tall, blow, {
            delay: small ? 20 + i * 5 : 38,
            life: 6,
            end: (z) => ablaze(w, z, small ? 34 : 116, small ? 70 : 190),
          });
        }
        return;
      }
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
    fire(w, f, level, form) {
      const speed = level >= 5 ? 12 : 9;
      const reach = level >= 5 ? 24 : level >= 4 ? 30 : 21;
      fan(f, form === 1 ? 3 : 1, 20, (vx, vy) =>
        w.shoot(
          'chain',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * speed,
          vy * speed,
          hit(
            f,
            17 * skillPower(level) * (level >= 5 ? 1.5 : 1) * (form === 2 ? 1.3 : 1),
            24,
            3,
            0,
            {
              source: 'shot',
              pull: true,
              burns: level >= 3,
              dooms: form === 2,
            },
          ),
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
    fire(w, f, level, form) {
      if (form === 2) {
        const y = w.map.floorBelow(f.x, f.y - 20, 12);
        if (y === null) return;
        const vast = hit(f, 38, 78, 5.8, 0.056, { heavy: true, burns: true });
        w.zone('pillar', f.team, f.x, y, 96, 112, vast, { delay: 5, life: 12 });
        for (let i = 0; i < 8; i++) {
          const side = i - 3.5;
          const ember = hit(f, 9, 60, 2.2, 0.018, { source: 'shot', burns: true });
          const flight = { r: 5, blast: 18, life: 110, gravity: 0.2 };
          w.shoot('ember', f.team, f.x + side * 5, y - 60, side * 0.95, -4.6, ember, flight);
        }
        return;
      }
      const n = form === 1 ? 8 : level >= 3 ? 4 : 3;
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
            hit(f, 20 * skillPower(level) * (form === 1 ? 1.2 : 1), 78, 4.6, 0.05, {
              dir,
              burns: true,
            }),
            {
              delay: 3 + i * 5,
              life: 10,
            },
          );
        }
    },
  },

  bloodpact: {
    fire(w, f, level, form) {
      // The price: it never kills, but it hurts.
      if (w.mode === 'run') f.hp = Math.max(1, f.hp - f.stats.maxHp * PACT_PRICE.run);
      else f.percent += PACT_PRICE.arena;
      f.rage = (level >= 4 ? 7 : level >= 2 ? 6 : 5) * 60;
      f.rageLevel = level;
      f.rageForm = form;
      w.blast(f.x, f.y - 13, 42, f.team, hit(f, 10, 42, 4.2, 0.026));
      w.emit('explode', f.x, f.y - 12, { n: 24, tag: 'rage' });
    },
    end(w, f, _level, form) {
      if (form !== 2 || f.state === 'dead') return;
      w.blast(f.x, f.y - 13, 66, f.team, hit(f, 26, 48, 4.8, 0.044, { burns: true }));
      w.emit('explode', f.x, f.y - 12, { n: 40, tag: 'rage' });
    },
  },

  lance: {
    fire(w, f, level, form) {
      if (form === 2) {
        const spear = hit(f, 38, 36, 4.5, 0.045, { source: 'shot', heavy: true, dooms: true });
        const flight = { r: 12, life: 46, pierce: true, wait: 22 };
        w.shoot('lance', f.team, f.x, f.y - 42, f.facing * 10, 0, spear, flight);
        w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
        return;
      }
      // They rise around the caster, then fly at the nearest foe one after another.
      const n = form === 1 ? 7 : countFor(level) + 1;
      for (let i = 0; i < n; i++) {
        const a = (90 + (i - (n - 1) / 2) * (form === 1 ? 26 : 38)) * DEG;
        w.shoot(
          'lance',
          f.team,
          f.x - Math.cos(a) * 24 * f.facing,
          f.y - 16 - Math.sin(a) * 22,
          f.facing * 8.5,
          0,
          hit(f, 8 * skillPower(level) * (form === 1 ? PHALANX[w.mode] : 1), 32, 2.6, 0.022, {
            source: 'shot',
            // Seven blows in a row would hold a foe still while the caster walks up to it.
            soft: form === 1 && i % 2 === 0,
          }),
          { r: 6, life: 40, pierce: true, wait: 14 + i * (form === 1 ? 6 : 9) },
        );
      }
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
    },
  },

  ascend: {
    fire(w, f, level, form) {
      if (form === 1) {
        const y = w.map.floorBelow(f.x, f.y - 8, 8) ?? f.y + 12;
        const light = hit(f, 3.4, 80, 0, 0, { soft: true });
        w.zone('ray', f.team, f.x, y, 40, 150, light, { delay: 6, life: 120, every: 14 });
      }
      f.invuln = Math.max(f.invuln, 9);
      f.vy = level >= 5 ? -10.5 : -9.4;
      f.perch = PERCH;
      w.emit('shoot', f.x, f.y - 12, { tag: 'holy' });
    },
    during(w, f, level, form) {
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
        const count = form === 2 ? 18 : level >= 5 ? 10 : 6;
        if (form === 2) addVeil(w, f);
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
    fire(w, f, level, form) {
      const [p] = skyTargets(w, f, 1);
      if (form === 2) {
        const wrath = hit(f, 46, 80, 5.6, 0.052, { heavy: true, dooms: true });
        w.zone('column', f.team, p.x, p.y, 96, 190, wrath, { delay: 25, life: 10 });
        return;
      }
      // One beam that walks after its foe and ends in a burst.
      const power = skillPower(level) * (form === 1 ? 0.6 : 1);
      for (const x of form === 1 ? [p.x - 62, p.x + 62] : [p.x])
        w.zone('ray', f.team, x, p.y, 28, 170, hit(f, 3.4 * power, 80, 0, 0, { soft: true }), {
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
    fire(w, f, level, form) {
      if (form === 1)
        for (let i = 0; i < 3; i++) {
          const orbit = { angle: (i / 3) * Math.PI * 2, r: 40 };
          const flight = { r: 10, life: 180, pierce: true, ghost: true, orbit, again: 45 };
          const cut = hit(f, 8.5, 50, 0, 0, { source: 'shot', soft: true });
          w.shoot('halo', f.team, f.x, f.y - 13, 0, 0, cut, flight);
        }
      else if (form === 2)
        fan(f, 1, 0, (vx, vy) => {
          const saw = hit(f, 17.5, 55, 2.5, 0.026, { source: 'shot' });
          w.shoot('halo', f.team, f.x + f.facing * 12, f.y - 20, vx * 6, vy * 6, saw, {
            r: 21,
            life: 116,
            pierce: true,
            returns: true,
            ghost: true,
            again: 12,
          });
        });
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
      if (form) return;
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
    fire(w, f, level, form) {
      f.aegisLevel = level;
      f.aegisForm = form;
      f.aegis = level >= 5 ? 168 : level >= 3 ? 156 : 120;
      w.emit('explode', f.x, f.y - 12, { n: 20, tag: 'aegis' });
    },
    end(w, f, level, form) {
      const k = 1 + (level >= 2 ? 0.4 : 0) + (level >= 4 ? 0.4 : 0);
      if (form === 2) w.blast(f.x, f.y - 13, 84, f.team, hit(f, 24, 45, 5, 0.038));
      else w.blast(f.x, f.y - 13, level >= 5 ? 62 : 46, f.team, hit(f, 12 * k, 45, 4, 0.026));
    },
  },

  sanctuary: {
    fire(w, f, level, form) {
      const k = level >= 5 ? 1.6 : 1;
      const y = w.map.floorBelow(f.x, f.y - 2, 10) ?? f.y;
      w.blast(f.x, f.y - 13, 44, f.team, hit(f, 9 * k, 40, 4.4, 0.026));
      w.zone(
        'sanctuary',
        f.team,
        f.x,
        y,
        form === 1 ? 84 : level >= 3 ? 128 : 92,
        44,
        hit(f, 7 * k * (form === 2 ? 2.3 : 1), 80, 0, 0, { soft: true }),
        {
          life: (level >= 4 ? 5 : 4) * 60,
          every: form === 1 ? 50 : 30,
          heal: 6 * (level >= 2 ? 1.3 : 1) * k * (form === 2 ? 0.5 : form === 1 ? 0.5 : 1),
          owner: f,
          escort: form === 1,
        },
      );
    },
  },
};
