import type { HeavenSpell } from '../../content/skills';
import { B } from '../../core/buttons';
import { TAU, clamp, crosses, lineBox } from '../../core/math';
import { boxOf } from '../body';
import { addVeil, applyHit, bindTo, isClose } from '../combat';
import type { Entity, Fighter, Hit, Shot, Thing, Zone } from '../entities';
import { atMost, go, place, thingsOf, vanish, type ThingRule } from '../things';
import type { World } from '../world';
import { aim, around, fan, hit, midY, sear, skyTargets, toward, type Cast } from './common';
import { heading, turn } from './hell';

/* ---- Lances of Dawn ---- */

/** Sends a lance from somewhere at whoever is nearest. */
export function lanceAt(
  w: World,
  f: Fighter,
  x: number,
  y: number,
  blow: Hit,
  extra: Partial<Shot> = {},
  range = 260,
): boolean {
  const foe = w.nearestFoe(f.team, x, y, range);
  if (!foe) return false;
  const [vx, vy] = toward(x, y, { x: foe.x, y: midY(foe) }, 8.5);
  w.shoot('lance', f.team, x, y, vx, vy, blow, { r: 6, life: 36, pierce: true, ...extra });
  return true;
}

/* ---- Stained Glass ---- */

const PANE = { w: 8, h: 54, hp: 34, life: 480, ahead: 30, ray: 4.6 };

export function hangPane(
  w: World,
  f: Fighter,
  x: number,
  y: number,
  extra: Partial<Thing> = {},
): Thing {
  const t = place(
    w,
    f,
    'pane',
    { x, y, w: PANE.w, h: PANE.h },
    { hp: PANE.hp, life: PANE.life, ...extra },
  );
  return t;
}

const pane: ThingRule = {
  stops: true,
  splits: true,
  step(_w, t) {
    if (t.state !== 'walks') return;
    const f = t.owner;
    t.x += (f.x + f.facing * PANE.ahead - t.x) * 0.16;
    t.y += (f.y + 8 - t.y) * 0.16;
    t.facing = f.facing;
  },
  // A blow against it comes out on the other side as light.
  tapped(w, t, blow) {
    if (t.cd > 0) return;
    t.cd = 14;
    const dir = blow.dir || t.owner.facing;
    w.emit('reflect', t.x, midY(t), { id: t.id, tag: 'pane' });
    for (const a of [-0.24, 0, 0.24]) {
      const ray = hit(t.owner, PANE.ray, 34, 1.8, 0.012, { source: 'shot', dir });
      const flight = { r: 5, life: 26, split: true };
      w.shoot(
        'shard',
        t.team,
        t.x + dir * 8,
        t.owner.y - 16,
        Math.cos(a) * 8 * dir,
        Math.sin(a) * 8,
        ray,
        flight,
      );
    }
  },
  broken(w, t) {
    if (t.rank >= 2) shards(w, t, 8);
  },
  ended(w, t) {
    if (t.a > 0) shards(w, t, 8);
  },
};

/** Throws the pieces of a pane at foes, or all around if there are none. */
function shards(w: World, t: Thing, n: number): void {
  const foes = around(w, t.team, t.x, midY(t), 230);
  for (let i = 0; i < n; i++) {
    const y = t.y - (t.h * (i + 0.5)) / n;
    const foe = foes[i % Math.max(1, foes.length)];
    const to = foe
      ? { x: foe.x, y: midY(foe) }
      : { x: t.x + Math.cos((i / n) * TAU) * 40, y: y + Math.sin((i / n) * TAU) * 40 };
    const [vx, vy] = toward(t.x, y, to, 7.5 + (i % 3) * 0.6);
    const piece = hit(t.owner, 4.4, 40, 1.8, 0.012, { source: 'shot' });
    w.shoot('shard', t.team, t.x, y, vx, vy, piece, { r: 5, life: 34, split: true });
  }
}

/* ---- Sanctuary ---- */

export function bless(w: World, f: Fighter, wide: number, extra: Partial<Zone> = {}): Zone {
  const y = w.map.floorBelow(f.x, f.y - 2, 10) ?? f.y;
  return w.zone('sanctuary', f.team, f.x, y, wide, 44, sear(f, 6.4), {
    life: 300,
    every: 30,
    heal: 6.6,
    owner: f,
    ...extra,
  });
}

/* ---- Angelus ---- */

const BELL = { life: 15 * 60, arm: 16, near: 58, reach: 80, stun: 54, rest: 80 };

export const ring = (w: World, t: Thing): void => {
  if (t.cd > 0) return;
  t.cd = BELL.rest;
  t.n++;
  go(t, 'rings');
  w.emit('ring', t.x, midY(t), { n: BELL.reach, tag: 'angelus', id: t.id });
  const toll = hit(t.owner, 12, 60, 1.6, 0.008, {
    source: 'zone',
    binds: { kind: 'stun', t: BELL.stun },
  });
  for (const e of around(w, t.team, t.x, midY(t), BELL.reach))
    applyHit(w, e, { ...toll, dir: Math.sign(e.x - t.x) || 1 }, e.x, midY(e));
};

const bell: ThingRule = {
  step(w, t) {
    if (t.t < BELL.arm || t.cd > 0) return;
    if (t.n >= (t.rank >= 2 ? 3 : 1)) return vanish(w, t);
    if (around(w, t.team, t.x, midY(t), BELL.near).some((e) => e.invuln === 0)) ring(w, t);
  },
};

/** Bells that have been taught to do so ring with every blow their owner lands. */
export function answerBells(w: World, f: Fighter): void {
  for (const t of thingsOf(w, f, 'bell'))
    if (t.rank >= 3 && t.t >= BELL.arm && t.cd === 0 && t.n < 3) ring(w, t);
}

/** Where to hang something: ahead and a little up, or the way the arrows point. */
export function hang(w: World, f: Fighter, far: number, up = 14): { x: number; y: number } {
  const a = (aim(f) * Math.PI) / 180;
  const [dx, dy] = [Math.cos(a) * f.facing, -Math.sin(a)];
  const y0 = f.y - 14 - (a === 0 ? up : 0);
  let d = far;
  while (d > 0 && w.map.solidAt(f.x + dx * d, y0 + dy * d)) d -= 6;
  return { x: f.x + dx * d, y: y0 + dy * d };
}

/* ---- Open Palm ---- */

const PALM = { reach: 104, high: 56, hold: 62, all: 116 };

/** Drops those who were held up, hard. */
export function dash(w: World, f: Fighter, dmg: number, base: number, burst: number): void {
  for (const e of f.hauled) {
    if (e.type === 'enemy' ? e.dead : e.state === 'dead') continue;
    e.bind = null;
    applyHit(w, e, hit(f, dmg, -78, base, 0.012, { heavy: burst > 0 }), e.x, midY(e));
    if (burst <= 0) continue;
    const y = w.map.floorBelow(e.x, e.y - 8, 12);
    if (y === null) continue;
    w.after(8, () =>
      w.blast(e.x, y - 12, burst, f.team, hit(f, 9, 62, 3.4, 0.026, { source: 'zone' })),
    );
  }
  f.hauled = [];
}

/* ---- Ascension ---- */

/** Rises for as long as the cast lasts, and strikes what is above. Returns true while it does. */
export function soar(w: World, f: Fighter, dmg: number): number {
  const n = f.t - 4;
  if (n > 18) return -1;
  const dir = (f.input & B.Right ? 1 : 0) - (f.input & B.Left ? 1 : 0);
  f.vx += (dir * 2.6 - f.vx) * 0.2;
  f.vy += 0.32;
  const b = boxOf(f);
  const box = { x: b.x - 11, y: b.y - 12, w: b.w + 22, h: b.h + 14 };
  w.strike(box, f.team, hit(f, dmg, 84, 4.9, 0.047, { heavy: true }), f.struck);
  return n;
}

export function feathers(w: World, f: Fighter, n: number, dmg: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const plume = hit(f, dmg, 45, 1.8, 0.012, { source: 'shot' });
    const flight = { r: 4, life: 24, ghost: true };
    w.shoot('feather', f.team, f.x, f.y - 14, Math.cos(a) * 4.5, Math.sin(a) * 4.5, plume, flight);
  }
}

/* ---- Judgment ---- */

/** Beams that were told to come down before their time. */
const hurried = new WeakSet<Zone>();

export function condemn(w: World, f: Fighter, x: number, y: number, power: number): void {
  w.zone('ray', f.team, x, y, 28, 170, sear(f, 3.6 * power), {
    delay: 20,
    life: 80,
    every: 12,
    follow: 1.4,
    owner: f,
    end(z) {
      const early = hurried.has(z);
      const blow = hit(f, 15 * power * (early ? 1.35 : 1), 80, 4.4, 0.05, {
        heavy: true,
        source: 'zone',
      });
      w.zone('column', z.team, z.x, z.y, 40, 170, blow, { delay: early ? 3 : 8, life: 7 });
    },
  });
}

/* ---- Morning Ray ---- */

const RAY = { every: 8, len: 230, more: 170, bounces: 2 };

/** The corners of a ray: where it starts, where it is thrown back, and where it ends. */
export function rayPath(w: World, f: Fighter, rank: number): { x: number; y: number }[] {
  let [dx, dy] = heading(f);
  let [x, y] = [f.x + f.facing * 8, f.y - 17];
  const out = [{ x, y }];
  let left = RAY.len;
  let bounces = rank >= 2 ? RAY.bounces : 0;
  const step = 4;
  while (left > 0) {
    const [nx, ny] = [x + dx * step, y + dy * step];
    if (!w.map.solidAt(nx, ny)) {
      [x, y] = [nx, ny];
      left -= step;
      continue;
    }
    if (bounces-- <= 0) break;
    out.push({ x, y });
    left = Math.max(left, RAY.more);
    // It is thrown back by whichever side it cannot pass.
    const across = w.map.solidAt(nx, y);
    const along = w.map.solidAt(x, ny);
    if (across || !along) dx = -dx;
    if (along || !across) dy = -dy;
  }
  out.push({ x, y });
  return out;
}

/** Strikes along each stretch of a line. */
export function strikeLine(
  w: World,
  team: number,
  points: readonly { x: number; y: number }[],
  blow: Hit,
  struck: Set<number>,
  pad = 5,
): void {
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]];
    const b = lineBox(p.x, p.y, q.x, q.y);
    const box = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
    w.strike(box, team, { ...blow, dir: Math.sign(q.x - p.x) || blow.dir }, struck, (at) =>
      crosses(at, p.x, p.y, q.x, q.y, pad),
    );
  }
}

/* ---- Constellation ---- */

const STAR = { life: 12 * 60, far: 66, join: 200, every: 26, dmg: 7 };

/** The lines between someone's stars, in the order in which they were pinned. */
export function figure(w: World, f: Fighter): [Thing, Thing][] {
  const all = thingsOf(w, f, 'star');
  const out: [Thing, Thing][] = [];
  const near = (a: Thing, b: Thing): boolean => Math.hypot(a.x - b.x, a.y - b.y) < STAR.join;
  for (let i = 1; i < all.length; i++) if (near(all[i - 1], all[i])) out.push([all[i - 1], all[i]]);
  const [first, last] = [all[0], all[all.length - 1]];
  if (all.length > 2 && last.rank >= 2 && near(first, last)) out.push([last, first]);
  return out;
}

/** Whether a point is within the figure drawn by some corners. */
export function inside(points: readonly { x: number; y: number }[], x: number, y: number): boolean {
  let within = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

const star: ThingRule = {
  step(w, t) {
    // The first star keeps time for all of them.
    const all = thingsOf(w, t.owner, 'star');
    if (all[0] !== t || w.frame % STAR.every !== 0) return;
    const struck = new Set<number>();
    const cut = hit(t.owner, STAR.dmg, 60, 1.8, 0.012, { source: 'zone' });
    for (const [a, b] of figure(w, t.owner)) strikeLine(w, t.team, [a, b], cut, struck, 3);
  },
};

/* ---- Halo Throw ---- */

const HALO = { speed: 7, r: 11, life: 96, dmg: 15.5, caught: 0.42, hang: 64 };

/* ---- Aegis ---- */

export const MIRROR = { time: 72, stun: 36 };

/** What happens to whoever strikes the mirror, and what it is worth to its owner. */
export function mirrored(w: World, f: Fighter, by: Entity | null, blow: Hit): void {
  f.caught++;
  w.emit('block', f.x, midY(f), { id: f.id });
  if (f.aegisRank >= 2) addVeil(w, f, 0.6);
  if (!by || !isClose(blow)) return;
  bindTo(w, by, { kind: 'stun', t: MIRROR.stun, blows: 1 });
}

/** Runs as the mirror comes down. */
export function lower(w: World, f: Fighter): void {
  if (f.aegisRank < 3) return;
  const n = Math.min(4, f.caught);
  const light = hit(f, 11 + 5 * n, 45, 4 + 0.3 * n, 0.03 + 0.004 * n, { source: 'zone' });
  w.blast(f.x, f.y - 13, 46 + 7 * n, f.team, light);
}

/* ---- Likeness ---- */

const LIKENESS = { life: 300, back: 7.4, frames: 10 };

const likeness: ThingRule = {
  stops: true,
  broken(w, t) {
    const blow = hit(t.owner, 30, 52, 4.2, 0.04, { source: 'zone', dooms: t.rank >= 3 });
    w.blast(t.x, midY(t), 58, t.team, blow);
  },
};

/** Changes places with something. */
export function swap(w: World, f: Fighter, t: Thing): void {
  w.emit('vanish', f.x, midY(f), { id: f.id, tag: f.faction });
  const [x, y] = [f.x, f.y];
  f.x = t.x;
  f.y = t.y;
  t.x = x;
  t.y = y;
  [t.facing, f.facing] = [f.facing, t.facing];
  f.vx = f.vy = 0;
  f.fastFall = false;
  f.invuln = Math.max(f.invuln, 14);
  f.jumpsLeft = Math.max(f.jumpsLeft, 1);
  w.emit('again', f.x, midY(f), { id: f.id, tag: 'swap' });
}

/* ---- Cherub ---- */

const CHERUB = { life: 420, rest: 48, own: 150, dmg: 2.6 };

/** Hovers at a spot beside its owner. */
export function flit(t: Thing, dx: number, dy: number): void {
  const f = t.owner;
  const sway = Math.sin(t.t * 0.07 + t.id) * 4;
  t.x += (f.x + dx - t.x) * 0.14;
  t.y += (f.y + dy + sway - t.y) * 0.14;
  t.facing = f.facing;
}

function arrowFrom(w: World, t: Thing, dmg: number): void {
  const foe = w.nearestFoe(t.team, t.x, midY(t), 240);
  const f = t.owner;
  const to = foe ? { x: foe.x, y: midY(foe) } : { x: t.x + f.facing * 50, y: midY(t) };
  const [vx, vy] = toward(t.x, midY(t), to, 8);
  t.cd = CHERUB.rest;
  t.facing = Math.sign(vx) || t.facing;
  go(t, 'shoots');
  const dart = hit(f, dmg, 34, 0.8, 0.006, { source: 'shot' });
  w.shoot('arrow', t.team, t.x, midY(t), vx, vy, dart, { r: 4, life: 34 });
  w.emit('shoot', t.x, midY(t), { tag: 'arrow' });
}

const cherub: ThingRule = {
  step(w, t) {
    flit(t, -t.owner.facing * 17, -24);
    if (t.rank >= 3 && t.t % CHERUB.own === 0 && w.nearestFoe(t.team, t.x, midY(t), 220))
      arrowFrom(w, t, CHERUB.dmg);
  },
  swing(w, t) {
    if (t.cd === 0) arrowFrom(w, t, CHERUB.dmg);
  },
};

/** Whether a cherub throws itself in the way of a blow. */
export function shielded(w: World, f: Fighter): boolean {
  const t = thingsOf(w, f, 'cherub').find((c) => c.rank >= 2 && c.n === 0);
  if (!t) return false;
  t.n = 1;
  t.flash = 10;
  t.x = f.x;
  t.y = f.y - 4;
  f.invuln = Math.max(f.invuln, 12);
  w.emit('block', f.x, midY(f), { id: f.id });
  return true;
}

/* ---- The casts ---- */

export const heavenCasts: Record<HeavenSpell, Cast> = {
  lance: {
    fire(w, f, rank) {
      for (let i = 0; i < 3; i++) {
        const a = ((90 + (i - 1) * 38) * Math.PI) / 180;
        const [x, y] = [f.x - Math.cos(a) * 24 * f.facing, f.y - 16 - Math.sin(a) * 22];
        const blow = hit(f, 6, 32, 2, 0.018, { source: 'shot' });
        w.shoot('lance', f.team, x, y, f.facing * 8.5, 0, blow, {
          r: 6,
          life: 34,
          pierce: true,
          wait: 14 + i * 9,
          patient: rank >= 2,
          ...(rank >= 3 && {
            end: (s: Shot) => {
              if (f.state !== 'dead')
                lanceAt(w, f, s.x, s.y, hit(f, 6, 32, 2.2, 0.016, { source: 'shot' }));
            },
          }),
        });
      }
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
    },
  },

  pane: {
    fire(w, f, rank) {
      const x = f.x + f.facing * PANE.ahead;
      hangPane(w, f, x, f.y + 8, { rank, state: rank >= 3 ? 'walks' : '' });
      atMost(w, f, 'pane', 1);
    },
  },

  sanctuary: {
    fire(w, f, rank) {
      w.blast(f.x, f.y - 13, 44, f.team, hit(f, 11, 40, 4.4, 0.026));
      bless(w, f, rank >= 3 ? 92 : 108, { still: rank >= 2, escort: rank >= 3 });
    },
  },

  angelus: {
    fire(w, f, rank) {
      const at = hang(w, f, 52, 10);
      place(w, f, 'bell', { x: at.x, y: at.y + 8, w: 14, h: 16 }, { rank, life: BELL.life });
      atMost(w, f, 'bell', 2);
    },
  },

  palm: {
    fire(w, f, rank) {
      const reach = (e: Entity): boolean =>
        rank >= 2
          ? Math.hypot(e.x - f.x, e.y - f.y) < PALM.all
          : (e.x - f.x) * f.facing > -8 &&
            Math.abs(e.x - f.x) < PALM.reach &&
            Math.abs(e.y - f.y) < PALM.high;
      const near = around(w, f.team, f.x, midY(f), 150).filter(reach);
      const lift = hit(f, 7, 88, 0, 0, { binds: { kind: 'light', t: PALM.hold } });
      f.hauled = [];
      for (const e of rank >= 2 ? near : near.slice(0, 1))
        if (applyHit(w, e, lift, e.x, midY(e)) && e.bind) f.hauled.push(e);
      const at = f.hauled[0] ?? { x: f.x + f.facing * 50, y: f.y };
      w.emit('place', at.x, at.y, { tag: 'palm', id: f.id, n: f.hauled.length });
      const held = f.hauled;
      w.after(PALM.hold - 2, () => {
        if (f.hauled === held) dash(w, f, 8, 3.2, 0);
      });
    },
    againFrom: 3,
    again(w, f) {
      if (!f.hauled.some((e) => e.bind?.kind === 'light')) return false;
      w.emit('again', f.x, midY(f), { id: f.id, tag: 'palm' });
      dash(w, f, 14, 5, 40);
      return true;
    },
  },

  ascend: {
    fire(w, f) {
      f.invuln = Math.max(f.invuln, 9);
      f.vy = -9.8;
      w.emit('shoot', f.x, f.y - 12, { tag: 'holy' });
    },
    during(w, f, rank) {
      const n = soar(w, f, 20);
      if (n === 18 && rank >= 2) feathers(w, f, 8, 6.5);
      return n >= 0;
    },
    againFrom: 1,
    again: (w, f, rank) => dive(w, f, rank),
  },

  judgment: {
    fire(w, f, rank) {
      const [p] = skyTargets(w, f, 1);
      if (rank < 2) condemn(w, f, p.x, p.y, 1);
      else for (const x of [p.x - 62, p.x + 62]) condemn(w, f, x, p.y, 0.68);
    },
    againFrom: 3,
    again(w, f) {
      const rays = w.zones.filter((z) => z.kind === 'ray' && z.owner === f && z.age > z.delay);
      for (const z of rays) {
        z.life = z.age - z.delay;
        hurried.add(z);
      }
      if (rays.length) w.emit('again', f.x, midY(f), { id: f.id, tag: 'judgment' });
      return rays.length > 0;
    },
  },

  sunray: {
    channel(w, f, rank, n) {
      turn(f, 2.2, 80);
      if (n % RAY.every !== 1) return;
      const jolt = n % 24 === 1;
      const light = hit(f, 5.4, 40, jolt ? 1.6 : 0, 0.006, { soft: !jolt, source: 'zone' });
      strikeLine(w, f.team, rayPath(w, f, rank), light, new Set());
      if (n % 16 === 1) w.emit('shoot', f.x, f.y - 16, { tag: 'holy' });
    },
    release(w, f, rank, n) {
      if (rank < 3 || n < 20) return;
      const path = rayPath(w, f, rank);
      const end = path[path.length - 1];
      const k = Math.min(1, n / 100);
      const blow = hit(f, 8 + 14 * k, 55, 3.4 + k, 0.036, { source: 'zone', heavy: true });
      w.blast(end.x, end.y, 28 + 20 * k, f.team, blow);
    },
  },

  stars: {
    fire(w, f, rank) {
      const at = hang(w, f, STAR.far, 6);
      const most = rank >= 2 ? 5 : 3;
      place(w, f, 'star', { x: at.x, y: at.y + 5, w: 10, h: 10 }, { rank, life: STAR.life });
      const all = thingsOf(w, f, 'star');
      if (rank >= 3 && all.length >= most) return judgeInside(w, f, all);
      atMost(w, f, 'star', most);
    },
  },

  halo: {
    fire(w, f, rank) {
      const slot = f.casting;
      fan(f, 1, 0, (vx, vy) =>
        w.shoot(
          'halo',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * HALO.speed,
          vy * HALO.speed,
          hit(f, HALO.dmg, 55, 3, 0.03, { source: 'shot' }),
          {
            r: HALO.r,
            life: HALO.life,
            pierce: true,
            returns: true,
            ghost: true,
            end(s) {
              if (rank < 2 || Math.hypot(s.x - f.x, s.y - midY(f)) > 26) return;
              f.cd[slot] *= HALO.caught;
              w.emit('again', f.x, midY(f), { id: f.id, tag: 'halo' });
            },
          },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'holy' });
    },
    againFrom: 3,
    again(w, f) {
      const s = w.shots.find((o) => o.kind === 'halo' && o.returns && o.hit.attacker === f);
      if (!s) return false;
      s.vx = s.vy = 0;
      s.returns = false;
      s.again = 15;
      s.life += HALO.hang;
      w.emit('again', s.x, s.y, { id: f.id, tag: 'halo' });
      w.after(HALO.hang, () => {
        s.returns = true;
        s.again = 0;
        s.age = Math.floor(s.life / 2) - 1;
      });
      return true;
    },
  },

  aegis: {
    fire(w, f, rank) {
      f.aegis = MIRROR.time;
      f.aegisRank = rank;
      f.caught = 0;
      w.emit('explode', f.x, f.y - 12, { n: 20, tag: 'aegis' });
    },
  },

  likeness: {
    fire(w, f, rank) {
      const box = { x: f.x, y: f.y, w: f.w, h: f.h };
      place(w, f, 'likeness', box, { rank, hp: 1, life: LIKENESS.life });
      atMost(w, f, 'likeness', 1);
      f.invuln = Math.max(f.invuln, LIKENESS.frames + 2);
    },
    during(w, f) {
      const n = f.t - 3;
      if (n >= LIKENESS.frames) {
        // Lands on its feet rather than sliding on.
        if (n === LIKENESS.frames) f.vx *= 0.2;
        return false;
      }
      const edge = f.grounded && w.map.floorBelow(f.x - f.facing * 26, f.y - 6, 2) === null;
      f.vx = edge && w.mode === 'arena' ? 0 : -f.facing * LIKENESS.back;
      f.vy = Math.min(f.vy, 0);
      return true;
    },
    againFrom: 2,
    again(w, f) {
      const [t] = thingsOf(w, f, 'likeness');
      if (!t) return false;
      swap(w, f, t);
      return true;
    },
  },

  cherub: {
    fire(w, f, rank) {
      const at = { x: f.x - f.facing * 17, y: f.y - 20, w: 12, h: 12 };
      place(w, f, 'cherub', at, { rank, life: CHERUB.life });
      atMost(w, f, 'cherub', 1);
    },
  },
};

/** The last star is pinned: whoever the figure encloses is judged, and the stars go out. */
function judgeInside(w: World, f: Fighter, all: Thing[]): void {
  for (const e of [...w.foes(f.team)]) {
    if (!inside(all, e.x, midY(e))) continue;
    const y = w.map.floorBelow(e.x, e.y - 8, 14) ?? e.y;
    const blow = hit(f, 24, 80, 4.6, 0.045, { heavy: true, dooms: true, source: 'zone' });
    w.zone('column', f.team, e.x, y, 40, 190, blow, { delay: 10, life: 8 });
  }
  w.emit('ring', f.x, midY(f), { tag: 'stars', n: 60, id: f.id });
  for (const t of all) vanish(w, t);
}

/* ---- Diving ---- */

/** How many tiles down a dive looks for ground, its drift, and the pause after it lands. */
export const DIVE = { depth: 16, drift: 2.4, lag: { run: 9, arena: 24 } } as const;

/** Turns a fall into a dive, if there is ground to dive to. */
export function dive(w: World, f: Fighter, rank: number): boolean {
  if (f.grounded || w.map.floorBelow(f.x, f.y, DIVE.depth) === null) return false;
  f.dive = rank;
  f.diveOf = f.build.skills[f.casting]?.id ?? 'ascend';
  f.fastFall = true;
  f.struck.clear();
  const dir = (f.input & B.Right ? 1 : 0) - (f.input & B.Left ? 1 : 0);
  f.vx = clamp(dir, -1, 1) * DIVE.drift;
  w.emit('dive', f.x, f.y - f.h / 2, { id: f.id, tag: f.faction });
  return true;
}

export const heavenThings = { pane, bell, star, likeness, cherub } satisfies Partial<
  Record<Thing['kind'], ThingRule>
>;
