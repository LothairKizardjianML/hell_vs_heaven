import type { FusionId } from '../../content/skills';
import { B } from '../../core/buttons';
import { TAU, clamp, overlaps } from '../../core/math';
import { boxOf, groundAhead, moveBody } from '../body';
import { Contact, addVeil, applyHit, bindTo, heal } from '../combat';
import type { Entity, Fighter, Thing } from '../entities';
import { atMost, go, place, shatter, thingsOf, vanish, type ThingRule } from '../things';
import type { World } from '../world';
import {
  ablaze,
  aim,
  around,
  fan,
  floorAt,
  footing,
  hit,
  midY,
  sear,
  skyTargets,
  type Cast,
} from './common';
import {
  RUSH,
  charge,
  chase,
  heading,
  layJaws,
  loose,
  rushStep,
  setKeg,
  sickle,
  spill,
  stepBehind,
  stick,
  turn,
} from './hell';
import { bless, dash, dive, flit, hang, hangPane, lanceAt, soar, strikeLine, swap } from './heaven';

/* ---- Howler ---- */

const HOWLER = { life: 160, speed: 3.2, every: 20, bites: 4 };

const howler: ThingRule = {
  step(w, t) {
    const pup = t.a > 0;
    const foe = w.nearestFoe(t.team, t.x, midY(t), 320);
    chase(w, t, HOWLER.speed * (pup ? 1.15 : 1), foe);
    if (t.dead) return;
    if (t.t % 13 === 0 && t.grounded && !pup) ablaze(w, t.owner, t, 20, 60, 1.8);
    if (t.t % HOWLER.every === 0) t.struck.clear();
    const bite = hit(t.owner, pup ? 2.4 : 4.6, 46, 1.6, 0.012, {
      dir: t.facing,
      burns: true,
      soft: true,
      source: 'zone',
    });
    if (w.strike(boxOf(t), t.team, bite, t.struck) && ++t.n >= (pup ? 2 : HOWLER.bites)) howl(w, t);
  },
  ended: (w, t) => howl(w, t),
};

function howl(w: World, t: Thing): void {
  t.dead = true;
  const f = t.owner;
  const pup = t.a > 0;
  const blow = pup
    ? hit(f, 8, 58, 3, 0.02, { source: 'zone', burns: true })
    : hit(f, 15, 58, 4.2, 0.04, { source: 'zone', heavy: true, burns: true });
  w.blast(t.x, midY(t), pup ? 30 : 50, t.team, blow);
  if (pup || t.rank < 2) return;
  for (const dir of [-1, 1]) {
    const at = { x: t.x + dir * 8, y: t.y, w: 13, h: 12 };
    const small = place(w, f, 'howler', at, { life: 96, a: 1, facing: dir });
    small.vx = dir * 2.6;
    small.vy = -5;
  }
}

/* ---- Kennel ---- */

const KENNEL = { life: 1080, arm: 26, near: 120, hp: 80 };

const kennel: ThingRule = {
  step(w, t) {
    if (t.state === 'open') {
      if (t.st > 24) vanish(w, t);
      return;
    }
    if (t.t < KENNEL.arm || !around(w, t.team, t.x, midY(t), KENNEL.near).length) return;
    go(t, 'open');
    w.emit('snap', t.x, midY(t), { tag: 'kennel', id: t.id });
    for (let i = 0; i < 3; i++)
      loose(w, t.owner, t.x + (i - 1) * 8, t.y - 4, {
        life: 330,
        cd: i * 9,
        a: t.rank >= 2 ? 1 : 0,
        facing: i === 1 ? t.facing : i - 1,
      });
  },
};

/* ---- Black Road ---- */

const road: ThingRule = {
  step: (w, t) => stick(w, t, true, 4.4),
  ended(w, t) {
    if (t.rank < 2) return;
    const n = Math.max(1, Math.round(t.w / 32));
    for (let i = 0; i < n; i++) {
      const x = t.x - t.w / 2 + (t.w * (i + 0.5)) / n;
      const blow = hit(t.owner, 15, 80, 4.4, 0.04, { source: 'zone', burns: true });
      w.zone('pillar', t.team, x, t.y, 32, 66, blow, { delay: 2 + i * 3, life: 9 });
    }
  },
};

/* ---- Fumarole ---- */

const VENT = { life: 300, every: 60 };

const vent: ThingRule = {
  step(w, t) {
    const f = t.owner;
    if (t.t % 20 === 10)
      w.strike(
        { x: t.x - 20, y: t.y - 42, w: 40, h: 44 },
        t.team,
        sear(f, 2.4, { burns: true }),
        new Set(),
      );
    if (t.t % VENT.every !== 20) return;
    const blow = hit(f, 11, 86, 4.8, 0.034, { source: 'zone', burns: true });
    w.zone('pillar', t.team, t.x, t.y, 44, 100, blow, { delay: 8, life: 10 });
    go(t, 'breathes');
    if (t.rank < 2) return;
    for (const dir of [-1.6, 0.4, 1.7]) {
      const rock = hit(f, 6, 55, 2, 0.014, { source: 'shot', burns: true });
      const flight = { r: 5, blast: 18, life: 110, gravity: 0.2 };
      w.shoot('ember', t.team, t.x + dir * 4, t.y - 30, dir, -5, rock, flight);
    }
  },
};

/* ---- Hungry Wall ---- */

const FLESH = { w: 18, h: 48, hp: 60, life: 420, every: 36, reach: 52, dmg: 7.5, feed: 3 };

const fleshwall: ThingRule = {
  stops: true,
  solid: true,
  step(w, t) {
    const foe = w.nearestFoe(t.team, t.x, midY(t), 240);
    if (foe) t.facing = Math.sign(foe.x - t.x) || t.facing;
    if (t.rank >= 2 && foe && Math.abs(foe.x - t.x) > 22) {
      const to = t.x + t.facing * 0.8;
      const y = floorAt(w, to + (t.facing * t.w) / 2, t.y, 2);
      if (y !== null && Math.abs(y - t.y) < 4) t.x = to;
    }
    if (t.t % FLESH.every !== 0) return;
    const [prey] = around(w, t.team, t.x, midY(t), FLESH.reach);
    if (!prey) return;
    go(t, 'bites');
    const bite = hit(t.owner, FLESH.dmg, 30, 1.8, 0.012, { source: 'zone', dir: t.facing });
    if (applyHit(w, prey, bite, prey.x, midY(prey)) === Contact.Hit) heal(w, t.owner, FLESH.feed);
  },
};

/* ---- Golgotha ---- */

const BOULDER = { size: 34, speed: 3.1, life: 170, every: 24 };

const boulder: ThingRule = {
  step(w, t) {
    t.vx = t.facing * BOULDER.speed;
    t.vy = Math.min(t.vy + 0.42, 7);
    const edge = t.grounded && !groundAhead(w.map, t, t.facing);
    if (edge && t.rank >= 2) t.facing *= -1;
    moveBody(w.map, t);
    if (t.y > w.map.pxH + 40) t.dead = true;
    if (t.wall !== 0) {
      if (t.rank < 2) return shatter(w, t);
      t.facing = -t.wall;
      w.emit('slam', t.x, midY(t), { n: 5, dir: t.facing });
    }
    if (t.t % BOULDER.every === 0) t.struck.clear();
    const crush = hit(t.owner, 10, 40, 3.4, 0.026, { source: 'zone', burns: true, dir: t.facing });
    w.strike(boxOf(t), t.team, crush, t.struck);
  },
  broken(w, t) {
    const blow = hit(t.owner, 12, 60, 3.6, 0.03, { source: 'zone', burns: true });
    w.blast(t.x, midY(t), 40, t.team, blow);
  },
  ended: (w, t) => boulder.broken!(w, t),
};

/* ---- Rose Window ---- */

const ROSE = { life: 200, from: 18, every: 21, size: 36, hp: 62 };

const rose: ThingRule = {
  stops: true,
  step(w, t) {
    if (t.t < ROSE.from || (t.t - ROSE.from) % ROSE.every !== 0) return;
    const last = t.t + ROSE.every >= t.life;
    const great = last && t.rank >= 2;
    const blow = great
      ? hit(t.owner, 17, 36, 4, 0.038, { source: 'shot', heavy: true, dooms: true })
      : hit(t.owner, 4.4, 32, 1.8, 0.016, { source: 'shot' });
    if (lanceAt(w, t.owner, t.x, midY(t), blow, great ? { r: 11 } : { r: 6 }, 280))
      w.emit('shoot', t.x, midY(t), { tag: 'holy' });
  },
};

/* ---- Evensong ---- */

const VESPER = { every: 60, reach: 76, heal: 4.5 };

const vesper: ThingRule = {
  step(w, t) {
    if (t.rank >= 2) {
      t.x += (t.owner.x - t.x) * 0.2;
      t.y += (t.owner.y - 40 - t.y) * 0.2;
    }
    if (t.t % VESPER.every !== 24) return;
    w.emit('ring', t.x, midY(t), { n: VESPER.reach, tag: 'evensong', id: t.id });
    const toll = hit(t.owner, 7, 38, 4.4, 0.026, { source: 'zone' });
    for (const e of around(w, t.team, t.x, t.y + 20, VESPER.reach))
      applyHit(w, e, { ...toll, dir: Math.sign(e.x - t.x) || 1 }, e.x, midY(e));
    const f = t.owner;
    if (Math.abs(f.x - t.x) < 60 && Math.abs(f.y - t.y) < 70) heal(w, f, VESPER.heal);
  },
};

/* ---- Held Note ---- */

const NOTE = { life: 15 * 60, arm: 14, near: 88, reach: 136, hold: 84 };

const note: ThingRule = {
  step(w, t) {
    if (t.state === 'rings') {
      if (t.st > NOTE.hold) vanish(w, t);
      return;
    }
    if (t.t < NOTE.arm || !around(w, t.team, t.x, midY(t), NOTE.near).length) return;
    go(t, 'rings');
    t.life = t.t + NOTE.hold + 9;
    const f = t.owner;
    w.emit('ring', t.x, midY(t), { n: NOTE.reach, tag: 'heldnote', id: t.id });
    const lift = hit(f, 25, 88, 0, 0, { source: 'zone', binds: { kind: 'light', t: NOTE.hold } });
    const held: Entity[] = [];
    for (const e of around(w, t.team, t.x, midY(t), NOTE.reach))
      if (applyHit(w, e, lift, e.x, midY(e)) && e.bind) held.push(e);
    if (t.rank < 2) return;
    w.after(NOTE.hold - 2, () => {
      f.hauled = held.filter((e) => e.bind);
      dash(w, f, 20, 5, 0);
    });
  },
};

/* ---- Zodiac ---- */

const ZODIAC = { r: 64, from: 18, every: 15, rays: 7 };

/** Where the five stars of a zodiac are. */
export const zodiacStars = (t: Thing): { x: number; y: number }[] =>
  Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU - TAU / 4 + t.a;
    return { x: t.x + Math.cos(a) * ZODIAC.r, y: midY(t) + Math.sin(a) * ZODIAC.r };
  });

/** The ray that is lit right now, as the numbers of its two stars, or null before the first. */
export function zodiacRay(t: Thing): [number, number] | null {
  const k = Math.floor((t.t - ZODIAC.from) / ZODIAC.every);
  if (k < 0) return null;
  const from = (k * 2) % 5;
  return [from, (from + 2) % 5];
}

const zodiac: ThingRule = {
  step(w, t) {
    if (t.rank >= 2) {
      const foe = w.nearestFoe(t.team, t.x, midY(t), 200);
      if (foe) {
        t.x += clamp(foe.x - t.x, -1.7, 1.7);
        t.y += clamp(midY(foe) - midY(t), -1.3, 1.3);
      }
    }
    if (t.t < ZODIAC.from || (t.t - ZODIAC.from) % ZODIAC.every !== 0) return;
    const [i, k] = zodiacRay(t)!;
    const stars = zodiacStars(t);
    const cut = hit(t.owner, 4.6, 70, 1.2, 0.008, { source: 'zone' });
    strikeLine(w, t.team, [stars[i], stars[k]], cut, new Set(), 7);
    w.emit('shoot', stars[k].x, stars[k].y, { tag: 'holy' });
  },
  ended(w, t) {
    const blow = hit(t.owner, 13, 62, 4.2, 0.04, { source: 'zone', heavy: true });
    w.blast(t.x, midY(t), ZODIAC.r, t.team, blow);
  },
};

/* ---- Orrery ---- */

const ORRERY = { life: 540, r: 40, wide: 78, spin: 0.085, every: 24, join: 240 };

/** Where the halo of an orrery is. */
export function orbiting(t: Thing): { x: number; y: number } {
  const r = t.rank >= 2 ? ORRERY.r + (ORRERY.wide - ORRERY.r) * (t.t / t.life) : ORRERY.r;
  return { x: t.x + Math.cos(t.a) * r, y: midY(t) + Math.sin(t.a) * r };
}

/** The two that are joined by a line, if they are near enough. */
export function joined(w: World, f: Fighter): [Thing, Thing] | null {
  const [a, b] = thingsOf(w, f, 'orrery');
  return a && b && Math.hypot(a.x - b.x, a.y - b.y) < ORRERY.join ? [a, b] : null;
}

const orrery: ThingRule = {
  step(w, t) {
    t.a += ORRERY.spin * t.facing;
    if (t.t % ORRERY.every === 0) t.struck.clear();
    const at = orbiting(t);
    const box = { x: at.x - 11, y: at.y - 11, w: 22, h: 22 };
    const cut = hit(t.owner, 8.6, 50, 2, 0.014, {
      source: 'zone',
      dir: Math.sign(at.x - t.x) || 1,
    });
    w.strike(box, t.team, cut, t.struck);
    const line = joined(w, t.owner);
    if (line?.[0] === t && w.frame % 26 === 0)
      strikeLine(w, t.team, line, { ...cut, dmg: 7 }, new Set(), 3);
  },
};

/* ---- Mirror Moon ---- */

const MOON = { life: 320, r: 36, spin: 0.1, every: 36 };

const moon: ThingRule = {
  step(w, t) {
    const f = t.owner;
    t.a += MOON.spin;
    t.x = f.x + Math.cos(t.a) * MOON.r;
    t.y = midY(f) + Math.sin(t.a) * MOON.r * 0.62 + t.h / 2;
    if (t.t % MOON.every === 0) t.struck.clear();
    const b = boxOf(t);
    const cut = hit(f, 3.6, 46, 1, 0.008, { source: 'zone', dir: Math.sign(t.x - f.x) || 1 });
    w.strike(b, t.team, cut, t.struck);
    for (const s of w.shots) {
      if (s.dead || s.team === t.team) continue;
      if (!overlaps({ x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }, b)) continue;
      w.turn(s, f);
      t.flash = 5;
    }
  },
};

/* ---- Second Self ---- */

const SECOND = { life: 540, delay: 6, far: 44 };

const second: ThingRule = {
  step(w, t) {
    const f = t.owner;
    const foe = w.nearestFoe(t.team, f.x, midY(f), 260);
    const side = foe ? Math.sign(foe.x - f.x) || f.facing : f.facing;
    const x = foe
      ? foe.x + side * clamp(Math.abs(foe.x - f.x), 26, SECOND.far)
      : f.x - f.facing * 22;
    const y = foe ? foe.y : f.y;
    t.x += (x - t.x) * 0.13;
    t.y += (y - t.y) * 0.16;
    t.facing = foe ? Math.sign(foe.x - t.x) || t.facing : f.facing;
    if (t.cd !== 1) return;
    const heavy = t.n > 0;
    const cut = hit(f, heavy ? 15 : 8, heavy ? 44 : 32, heavy ? 3.2 : 1.8, heavy ? 0.036 : 0.012, {
      dir: t.facing,
      source: 'zone',
      heavy,
    });
    w.strike(
      { x: t.facing > 0 ? t.x : t.x - 42, y: t.y - 32, w: 42, h: 36 },
      t.team,
      cut,
      new Set(),
    );
  },
  swing(_w, t, heavy) {
    if (t.cd > 0) return;
    t.n = heavy ? 1 : 0;
    t.cd = SECOND.delay + (heavy ? 9 : 1);
    go(t, heavy ? 'crushes' : 'strikes');
  },
};

/* ---- Small Choir ---- */

const CHOIR = { life: 480, rest: 38, dmg: 10.5 };

const choir: ThingRule = {
  step(_w, t) {
    const a = t.t * 0.05 + (t.a / 3) * TAU;
    flit(t, Math.cos(a) * 27, -20 + Math.sin(a) * 11);
  },
  swing(w, t) {
    const ready = thingsOf(w, t.owner, 'choir').find((c) => c.cd === 0);
    if (ready !== t) return;
    // The others wait for the next blow.
    for (const c of thingsOf(w, t.owner, 'choir')) c.cd = Math.max(c.cd, 8);
    t.cd = CHOIR.rest;
    go(t, 'shoots');
    sing(w, t, hit(t.owner, CHOIR.dmg, 32, 2, 0.015, { source: 'shot' }), 6);
  },
  ended(w, t) {
    if (t.rank >= 2)
      sing(w, t, hit(t.owner, 13, 44, 3.4, 0.03, { source: 'shot', heavy: true }), 10);
  },
};

function sing(w: World, t: Thing, blow: ReturnType<typeof hit>, r: number): void {
  const f = t.owner;
  if (!lanceAt(w, f, t.x, midY(t), blow, { r }, 260))
    w.shoot('lance', f.team, t.x, midY(t), f.facing * 8.5, 0, blow, { r, life: 34, pierce: true });
  w.emit('shoot', t.x, midY(t), { tag: 'holy' });
}

export const fusedThings = {
  howler,
  kennel,
  road,
  vent,
  fleshwall,
  boulder,
  rose,
  vesper,
  note,
  zodiac,
  orrery,
  moon,
  second,
  choir,
} satisfies Partial<Record<Thing['kind'], ThingRule>>;

/* ---- Shared by several casts ---- */

/** Takes hold of foes who are met on the way. Bosses are too heavy. */
function seize(w: World, f: Fighter): void {
  const b = boxOf(f);
  const box = { x: b.x - 9, y: b.y - 4, w: b.w + 18, h: b.h + 8 };
  for (const e of [...w.foes(f.team)]) {
    if (f.struck.has(e.id) || !overlaps(box, boxOf(e))) continue;
    f.struck.add(e.id);
    const grab = hit(f, 8, 30, 0, 0, { burns: true, binds: { kind: 'jaws', t: 26, blows: 3 } });
    if (applyHit(w, e, grab, e.x, midY(e)) !== Contact.Hit) continue;
    if (e.bind) f.hauled.push(e);
  }
}

/** Brings along whoever is being hauled. */
function carry(w: World, f: Fighter, dx: number, dy: number): void {
  f.hauled = f.hauled.filter((e) => e.bind);
  f.hauled.forEach((e, i) => {
    const x = f.x + dx * (12 + i * 5);
    if (!w.map.solidAt(x, e.y - 6)) e.x = x;
    if (!w.map.solidAt(e.x, f.y + dy - 4)) e.y = Math.min(f.y + dy, e.y + 9);
  });
}

/** Where High Noon falls: a spot on the floor below its beam. */
export function noonSpot(w: World, f: Fighter): { x: number; y: number } {
  const y = w.map.floorBelow(f.from.x, f.y - 30, 16) ?? w.map.floorBelow(f.x, f.y - 8, 16) ?? f.y;
  return { x: f.from.x, y };
}

export const NOON = { w: 48, high: 230, speed: 2.7, far: 250, every: 8 };

const bareFor = 34;

export const fusedCasts: Record<FusionId, Cast> = {
  howler: {
    fire(w, f, rank) {
      const at = { x: f.x + f.facing * 14, y: f.y - 2, w: 22, h: 20 };
      const t = place(w, f, 'howler', at, { rank, life: HOWLER.life });
      t.vx = f.facing * 4;
      t.vy = -3;
      w.emit('shoot', f.x, f.y - 14, { tag: 'fire' });
    },
  },

  kennel: {
    fire(w, f, rank) {
      const at = footing(w, f, 24, 8);
      if (!at) return;
      place(w, f, 'kennel', { ...at, w: 28, h: 25 }, { rank, hp: KENNEL.hp, life: KENNEL.life });
      atMost(w, f, 'kennel', 2);
    },
  },

  gibbet: {
    fire(w, f, rank) {
      fan(f, 1, 0, (vx, vy) =>
        w.shoot(
          'chain',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * 10.5,
          vy * 10.5,
          hit(f, 22, 24, 3, 0, { source: 'shot', pull: true, burns: true, dooms: true }),
          {
            r: 8,
            life: 23,
            end(s) {
              const caught = [...w.foes(f.team)].filter((e) => s.struck.has(e.id));
              // Hung up once they have been dragged in.
              for (const e of caught)
                w.after(13, () => bindTo(w, e, { kind: 'gibbet', t: 84, blows: 3 }));
              if (!caught.length && rank >= 2) layJaws(w, f, s.x - s.vx, s.y - s.vy, 2);
            },
          },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'chain' });
    },
  },

  haul: {
    fire(w, f) {
      f.hauled = [];
      charge(w, f);
    },
    during(w, f) {
      const n = f.t - 5;
      if (n > 15) return false;
      if (n === 15) {
        f.vx *= 0.3;
        f.vy *= 0.3;
        const caught = f.hauled;
        f.hauled = [];
        for (const e of caught) {
          e.bind = null;
          applyHit(w, e, hit(f, 14, -68, 5.4, 0.03, { heavy: true }), e.x, midY(e));
        }
        const blow = hit(f, 13, 58, 4, 0.036, { source: 'zone', burns: true });
        w.blast(f.x + f.facing * 18, f.y - 12, 42, f.team, blow);
        return false;
      }
      f.vx = f.dashX * RUSH.speed;
      f.vy = f.dashY * RUSH.speed;
      seize(w, f);
      carry(w, f, f.dashX || f.facing, f.dashY * 10);
      return true;
    },
    againFrom: 2,
    again(w, f) {
      f.struck.clear();
      f.skill = 'haul';
      f.state = 'skill';
      f.t = 4;
      f.fastFall = false;
      w.emit('cast', f.x, midY(f), { id: f.id, tag: 'haul', dir: f.facing });
      return true;
    },
  },

  blackroad: {
    fire(w, f) {
      f.from = { x: f.x, y: f.y };
      charge(w, f);
    },
    during(w, f, rank) {
      const blow = hit(f, 19, 48, 3.4, 0.032, { heavy: true, burns: true });
      const contact = rushStep(w, f, 5, RUSH.len + 2, blow);
      if (contact !== null) return true;
      if (f.t !== 5 + RUSH.len + 2) return false;
      const wide = Math.max(70, Math.abs(f.x - f.from.x) + 36);
      const y = Math.max(f.from.y, f.y);
      if (spill(w, f, 'road', (f.x + f.from.x) / 2, y, wide, { rank, life: 300 }))
        atMost(w, f, 'road', 2);
      return false;
    },
  },

  wildfire: {
    channel(w, f, rank, n) {
      turn(f, 2.6, 62);
      if (n % 6 !== 1) return;
      const [dx, dy] = heading(f);
      const blob = hit(f, 7.6, 40, 0.9, 0, {
        source: 'shot',
        soft: n % 12 !== 1,
        burns: true,
        ...(rank >= 2 && { dooms: true, slows: 70 }),
      });
      const wild = 1 + ((n * 7) % 5) * 0.05;
      w.shoot(
        'pitch',
        f.team,
        f.x + f.facing * 9,
        f.y - 17,
        dx * 5.6 * wild,
        dy * 5.6 * wild - 0.7,
        blob,
        {
          r: 6,
          life: 70,
          gravity: 0.15,
          end: (s) => ablaze(w, f, s, 38, 170, 3.6),
        },
      );
      if (n % 18 === 1) w.emit('shoot', f.x, f.y - 16, { tag: 'fire' });
    },
  },

  fumarole: {
    fire(w, f, rank) {
      const [p] = skyTargets(w, f, 1);
      place(w, f, 'vent', { x: p.x, y: p.y, w: 40, h: 12 }, { rank, life: VENT.life });
      atMost(w, f, 'vent', 1);
      w.emit('explode', p.x, p.y - 6, { n: 26, tag: 'quake' });
    },
  },

  ossuary: {
    fire(w, f, rank) {
      const n = 5;
      const [x0, y0, facing] = [f.x, f.y, f.facing];
      for (const dir of rank >= 2 ? [facing, -facing] : [facing])
        for (let i = 0; i < n; i++) {
          const x = x0 + dir * (24 + i * 25);
          const y = w.map.floorBelow(x, y0 - 20, 8);
          if (y === null) break;
          const blow = hit(f, 22, 80, 4.4, 0.044, { source: 'zone', dir });
          w.zone('rib', f.team, x, y, 26, 60, blow, { delay: 2 + i * 4, life: 11 });
          if (i < n - 1) continue;
          w.after(2 + i * 4 + 8, () => {
            place(
              w,
              f,
              'bones',
              { x, y, w: 14, h: 50 },
              { hp: 60, life: 420, rank: 3, facing: dir },
            );
            atMost(w, f, 'bones', 3);
          });
        }
    },
  },

  fleshwall: {
    fire(w, f, rank) {
      const at = footing(w, f, 36, 6);
      if (!at) return;
      w.strike(
        { x: at.x - 14, y: at.y - FLESH.h, w: 28, h: FLESH.h },
        f.team,
        hit(f, 10, 80, 3.8, 0.024, { source: 'zone' }),
        new Set(),
      );
      const size = { w: FLESH.w, h: FLESH.h };
      place(w, f, 'fleshwall', { ...at, ...size }, { rank, hp: FLESH.hp, life: FLESH.life });
      atMost(w, f, 'fleshwall', 1);
    },
  },

  blooddebt: {
    fire(w, f, rank) {
      f.debt = 120;
      f.debtRank = rank;
      f.owed = 0;
      f.paid = false;
      w.emit('explode', f.x, f.y - 12, { n: 24, tag: 'rage' });
    },
  },

  deadman: {
    fire: (w, f) => w.emit('explode', f.x, f.y - 12, { n: 14, tag: 'rage' }),
    during(w, f, rank) {
      if (f.t !== 2 + bareFor || rank < 2) return false;
      setKeg(w, f, f.x, f.y, { state: 'lit', cd: 18, a: 60, n: 26 });
      f.vx = -f.facing * 6.5;
      f.vy = -4;
      f.grounded = false;
      f.invuln = Math.max(f.invuln, 14);
      f.skill = null;
      f.state = 'free';
      f.t = 0;
      return true;
    },
    bared(w, f, _rank, by) {
      // The swing that found it must not bat it away as well.
      setKeg(w, f, f.x, f.y, { state: 'lit', cd: 9, a: 66, n: 40, hp: 0 });
      if (by) stepBehind(w, f, by);
      f.vx = f.facing * -5;
      f.invuln = Math.max(f.invuln, 22);
      f.skill = null;
      f.state = 'free';
      f.t = 0;
      return true;
    },
  },

  powderstar: {
    fire(w, f, rank) {
      const [p] = skyTargets(w, f, 1);
      const blow = hit(f, 27, 74, 4.2, 0.042, { heavy: true, source: 'zone' });
      w.zone('meteor', f.team, p.x, p.y, 54, 50, blow, {
        delay: 27,
        life: 6,
        end(z) {
          [-2.6, 2.6, -1.1, 1.1].forEach((vx, i) => {
            const t = setKeg(w, f, z.x + vx * 5, z.y - 10, {
              life: 30 + i * 13,
              state: rank >= 2 ? 'rolling' : '',
              a: 46,
              n: 20,
            });
            t.vx = vx;
            t.vy = -4.4;
          });
        },
      });
    },
  },

  golgotha: {
    fire(w, f, rank) {
      const [p] = skyTargets(w, f, 1);
      const facing = f.facing;
      const blow = hit(f, 36, 72, 5, 0.05, { heavy: true, burns: true, source: 'zone' });
      w.zone('meteor', f.team, p.x, p.y, 88, 84, blow, {
        delay: 36,
        life: 6,
        end(z) {
          const size = { w: BOULDER.size, h: BOULDER.size };
          place(
            w,
            f,
            'boulder',
            { x: z.x, y: z.y - 2, ...size },
            { rank, life: BOULDER.life, facing },
          );
          ablaze(w, f, z, 80, 90);
        },
      });
    },
  },

  rosewindow: {
    fire(w, f, rank) {
      let up = 54;
      while (up > 0 && w.map.solidAt(f.x, f.y - up - 20)) up -= 6;
      const at = { x: f.x, y: f.y - up + ROSE.size / 2, w: ROSE.size, h: ROSE.size };
      place(w, f, 'rose', at, { rank, hp: ROSE.hp, life: ROSE.life });
      atMost(w, f, 'rose', 1);
    },
  },

  chapel: {
    fire(w, f, rank) {
      const z = bless(w, f, 118, { life: 330 });
      for (const dir of [-1, 1])
        hangPane(w, f, z.x + dir * 56, z.y - 2, {
          rank,
          hp: 46,
          life: 330,
          a: rank >= 2 ? 1 : 0,
          facing: dir,
        });
      atMost(w, f, 'pane', 2);
    },
  },

  evensong: {
    fire(w, f, rank) {
      const z = bless(w, f, 116, { life: 320, escort: rank >= 2 });
      place(w, f, 'vesper', { x: z.x, y: z.y - 40, w: 18, h: 20 }, { rank, life: 320 });
      atMost(w, f, 'vesper', 1);
    },
  },

  heldnote: {
    fire(w, f, rank) {
      const at = hang(w, f, 54, 12);
      place(w, f, 'note', { x: at.x, y: at.y + 9, w: 18, h: 20 }, { rank, life: NOTE.life });
      atMost(w, f, 'note', 1);
    },
  },

  rapture: {
    fire(w, f) {
      f.invuln = Math.max(f.invuln, 12);
      f.vy = -9.8;
      f.hauled = [];
      const lift = hit(f, 13, 88, 0, 0, { binds: { kind: 'light', t: 66, blows: 2 } });
      for (const e of around(w, f.team, f.x, midY(f), 80))
        if (applyHit(w, e, lift, e.x, midY(e)) && e.bind) f.hauled.push(e);
      const held = f.hauled;
      w.after(62, () => {
        if (f.hauled === held) dash(w, f, 8, 3, 0);
      });
      w.emit('shoot', f.x, f.y - 12, { tag: 'holy' });
    },
    during(w, f) {
      const n = soar(w, f, 12);
      if (n < 0) return false;
      // They rise at the same pace, on either side.
      f.hauled = f.hauled.filter((e) => e.bind);
      f.hauled.forEach((e, i) => {
        const x = f.x + (i % 2 ? -1 : 1) * (18 + 7 * Math.floor(i / 2));
        const to = e.x + clamp(x - e.x, -5, 5);
        if (!w.map.solidAt(to, midY(e))) e.x = to;
        if (!w.map.solidAt(e.x, e.y - e.h - 8)) e.y += clamp(f.y - e.y, -10, 10) * 0.9;
      });
      return true;
    },
    againFrom: 1,
    again(w, f, rank) {
      const some = f.hauled.some((e) => e.bind);
      if (some) dash(w, f, 20, 6, rank >= 2 ? 46 : 0);
      return dive(w, f, rank) || some;
    },
  },

  wrathday: {
    fire(w, f) {
      const y = w.map.floorBelow(f.x, f.y - 8, 10) ?? f.y + 10;
      const light = hit(f, 11, 84, 3.8, 0.028, { source: 'zone' });
      w.zone('column', f.team, f.x, y, 44, 190, light, { delay: 5, life: 10 });
      f.invuln = Math.max(f.invuln, 9);
      f.vy = -9.8;
      w.emit('shoot', f.x, f.y - 12, { tag: 'holy' });
    },
    during(w, f) {
      const n = soar(w, f, 17);
      if (n === 18)
        skyTargets(w, f, 3).forEach((p, i) => {
          const blow = hit(f, 12, 80, 3.6, 0.034, { source: 'zone', heavy: i === 0 });
          w.zone('column', f.team, p.x, p.y, 34, 180, blow, { delay: 15 + i * 7, life: 8 });
        });
      return n >= 0;
    },
    againFrom: 1,
    again: (w, f, rank) => dive(w, f, rank),
  },

  noon: {
    fire(w, f) {
      const foe = w.nearestFoe(f.team, f.x, midY(f), NOON.far, f.facing);
      f.from = { x: foe?.x ?? f.x + f.facing * 70, y: f.y };
    },
    channel(w, f, _rank, n) {
      const dir = (f.input & B.Right ? 1 : 0) - (f.input & B.Left ? 1 : 0);
      f.from.x = clamp(f.from.x + dir * NOON.speed, f.x - NOON.far, f.x + NOON.far);
      if (n < 8 || n % NOON.every !== 1) return;
      const at = noonSpot(w, f);
      const jolt = n % 24 === 1;
      const light = hit(f, 9, 70, jolt ? 1.6 : 0, 0.006, { soft: !jolt, source: 'zone' });
      const box = { x: at.x - NOON.w / 2, y: at.y - NOON.high, w: NOON.w, h: NOON.high };
      w.strike(box, f.team, light, new Set());
      if (n % 16 === 1) w.emit('shoot', at.x, at.y - 10, { tag: 'holy' });
    },
    release(w, f, rank, n) {
      if (rank < 2 || n < 20) return;
      const at = noonSpot(w, f);
      const k = Math.min(1, n / 120);
      const blow = hit(f, 10 + 18 * k, 80, 3.8 + k, 0.046, { source: 'zone', heavy: true });
      w.zone('column', f.team, at.x, at.y, 60 + 26 * k, NOON.high, blow, { delay: 3, life: 9 });
    },
  },

  zodiac: {
    fire(w, f, rank) {
      const foe = w.nearestFoe(f.team, f.x, midY(f), 260, f.facing);
      const at = foe ? { x: foe.x, y: midY(foe) } : { x: f.x + f.facing * 84, y: f.y - 20 };
      place(
        w,
        f,
        'zodiac',
        { x: at.x, y: at.y + 6, w: 12, h: 12 },
        { rank, life: ZODIAC.from + ZODIAC.every * ZODIAC.rays + 8 },
      );
    },
  },

  orrery: {
    fire(w, f, rank) {
      const at = hang(w, f, 58, 8);
      place(w, f, 'orrery', { x: at.x, y: at.y + 6, w: 12, h: 12 }, { rank, life: ORRERY.life });
      atMost(w, f, 'orrery', 2);
    },
  },

  mirrormoon: {
    fire(w, f, rank) {
      for (const t of thingsOf(w, f, 'moon')) vanish(w, t);
      for (let i = 0; i < (rank >= 2 ? 2 : 1); i++)
        place(
          w,
          f,
          'moon',
          { x: f.x + 30, y: f.y, w: 22, h: 26 },
          { rank, life: MOON.life, a: i * Math.PI },
        );
    },
    againFrom: 1,
    again(w, f) {
      const all = thingsOf(w, f, 'moon');
      if (!all.length) return false;
      all.forEach((t, i) => {
        t.dead = true;
        const a = ((aim(f) + i * 14 * (aim(f) ? 1 : -1)) * Math.PI) / 180;
        const cut = hit(f, 12, 50, 3.3, 0.03, { source: 'shot', heavy: true });
        w.shoot(
          'halo',
          f.team,
          t.x,
          midY(t),
          Math.cos(a) * 7.6 * f.facing,
          -Math.sin(a) * 7.6,
          cut,
          {
            r: 14,
            life: 104,
            pierce: true,
            returns: true,
            ghost: true,
          },
        );
      });
      w.emit('again', f.x, midY(f), { id: f.id, tag: 'mirrormoon' });
      return true;
    },
  },

  emptyrobe: {
    fire: (w, f) => w.emit('explode', f.x, f.y - 12, { n: 16, tag: 'aegis' }),
    bared(w, f, rank, by) {
      const at = { x: f.x, y: midY(f) };
      if (by) stepBehind(w, f, by);
      else f.invuln = Math.max(f.invuln, 24);
      addVeil(w, f);
      const light = hit(f, rank >= 2 ? 34 : 26, 60, 0, 0, {
        dooms: rank >= 2,
        soft: true,
        binds: { kind: 'stun', t: 76, blows: 1 },
      });
      if (by) applyHit(w, by, light, by.x, midY(by));
      const burst = rank >= 2 ? hit(f, 10, 60, 0, 0, { source: 'zone', soft: true }) : null;
      if (burst) w.blast(at.x, at.y, 44, f.team, burst);
      else w.emit('explode', at.x, at.y, { n: 24, tag: 'holy' });
      f.skill = null;
      f.state = 'free';
      f.t = 0;
      return true;
    },
  },

  secondself: {
    fire(w, f, rank) {
      const at = { x: f.x + f.facing * 20, y: f.y, w: f.w, h: f.h };
      place(w, f, 'second', at, { rank, life: SECOND.life });
      atMost(w, f, 'second', 1);
    },
    againFrom: 2,
    again(w, f) {
      const [t] = thingsOf(w, f, 'second');
      if (!t || w.map.solidAt(t.x, t.y - 8) || w.map.solidAt(t.x, t.y - 22)) return false;
      if (w.mode === 'arena' && w.map.floorBelow(t.x, t.y - 8, 16) === null) return false;
      swap(w, f, t);
      return true;
    },
  },

  smallchoir: {
    fire(w, f, rank) {
      for (const t of thingsOf(w, f, 'choir')) vanish(w, t);
      for (let i = 0; i < 3; i++)
        place(
          w,
          f,
          'choir',
          { x: f.x, y: f.y - 14, w: 11, h: 11 },
          { rank, life: CHOIR.life + i * 10, a: i },
        );
    },
  },
};

/** What is owed comes due: half of it to the debtor, all of it to foes. */
export function settle(w: World, f: Fighter): void {
  const { owed } = f;
  f.owed = 0;
  if (f.state === 'dead') return;
  if (!(f.paid && f.debtRank >= 2)) {
    if (w.mode === 'run') f.hp = Math.max(1, f.hp - owed / 2);
    else f.percent = Math.min(999, f.percent + owed / 2);
  }
  // In the arena what is owed is counted in percent, which is less than the blows were worth.
  const worth = w.mode === 'arena' ? owed / 0.6 : owed;
  const each = 3 + Math.min(7, worth * 0.22);
  for (let i = 0; i < 8; i++) sickle(w, f, (i / 8) * 360, each, { life: 26, r: 10 });
  w.emit('explode', f.x, f.y - 12, { n: 40, tag: 'rage' });
}
