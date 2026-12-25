import type { HellSpell } from '../../content/skills';
import { B } from '../../core/buttons';
import { DEG, clamp, overlaps } from '../../core/math';
import { boxOf, groundAhead, moveBody } from '../body';
import { Contact } from '../combat';
import type { Entity, Fighter, Hit, Shot, Thing } from '../entities';
import { atMost, go, place, shatter, thingsOf, type ThingRule } from '../things';
import type { World } from '../world';
import {
  ablaze,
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

/* ---- Molten Skull ---- */

/** Throws a skull that may still bounce `left` times. */
function skull(
  w: World,
  f: Fighter,
  at: Shot | null,
  vx: number,
  vy: number,
  left: number,
  rank: number,
): void {
  const x = at ? at.x - at.vx : f.x + f.facing * 5;
  const y = at ? at.y - at.vy : f.y - 18;
  const k = at ? 0.6 : 1;
  const blow = hit(f, 14 * k, 48, 3, 0.028 * k, { source: 'shot', burns: true });
  w.shoot('bolt', f.team, x, y, vx, vy, blow, {
    r: at ? 6 : 7,
    blast: at ? 22 : 26,
    life: 90,
    gravity: at ? 0.2 : 0.15,
    end(s) {
      if (left > 0) return skull(w, f, s, clamp(s.vx * 0.72, -4, 4), -3.6, left - 1, rank);
      ablaze(w, f, s, 48, 110);
      if (rank < 3) return;
      for (const dir of [-1, 1]) {
        const bit = hit(f, 4.5, 45, 2.2, 0.016, { source: 'shot', burns: true, dir });
        const flight = { r: 5, blast: 18, life: 70, gravity: 0.22 };
        w.shoot('ember', f.team, s.x - s.vx, s.y - s.vy - 4, dir * 2.3, -3.6, bit, flight);
      }
    },
  });
}

/* ---- Hounds ---- */

const HOUND = { life: 360, speed: 3, leap: 58, bite: 6, rest: 42, hp: 24 };

export function loose(
  w: World,
  f: Fighter,
  x: number,
  y: number,
  extra: Partial<Thing> = {},
): Thing {
  const t = place(
    w,
    f,
    'hound',
    { x, y, w: 18, h: 14 },
    { life: HOUND.life, hp: HOUND.hp, ...extra },
  );
  t.vy = -2;
  return t;
}

/** Runs along the ground after the nearest foe, and jumps whatever is in the way. */
export function chase(w: World, t: Thing, speed: number, foe: Entity | null): void {
  if (foe && Math.abs(foe.x - t.x) > 6) t.facing = foe.x > t.x ? 1 : -1;
  if (t.grounded) {
    t.vx += (t.facing * speed - t.vx) * 0.2;
    const above = foe !== null && foe.y < t.y - 34 && Math.abs(foe.x - t.x) < 70;
    const gap = !groundAhead(w.map, t, t.facing) && (!foe || foe.y < t.y + 20);
    if (t.wall !== 0 || above || gap) {
      t.vy = -7.4;
      t.vx = t.facing * speed;
      t.grounded = false;
    } else if (foe && foe.y > t.y + 30 && Math.abs(foe.x - t.x) < 60) t.drop = 8;
  }
  if (!foe && t.wall !== 0) t.facing = -t.wall;
  t.vy = Math.min(t.vy + 0.42, 7);
  moveBody(w.map, t);
  if (t.y > w.map.pxH + 40) t.dead = true;
}

const hound: ThingRule = {
  step(w, t) {
    const foe = w.nearestFoe(t.team, t.x, midY(t), 300);
    chase(w, t, HOUND.speed, foe);
    if (t.dead || !foe || t.cd > 0) return;
    const near = Math.abs(foe.x - t.x) < HOUND.leap && Math.abs(midY(foe) - midY(t)) < 40;
    if (near && t.grounded && t.state !== 'leap') {
      go(t, 'leap');
      t.struck.clear();
      t.vx = t.facing * 5;
      t.vy = -3.4;
      t.grounded = false;
    }
    if (t.state !== 'leap') return;
    const blow = hit(t.owner, HOUND.bite, 38, 2, 0.008, {
      dir: t.facing,
      burns: true,
      source: 'zone',
      ...(t.a > 0 && t.n === 0 && { binds: { kind: 'jaws', t: 46 } }),
    });
    const b = boxOf(t);
    if (w.strike({ x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 }, t.team, blow, t.struck)) t.n++;
    if (t.struck.size > 0 || (t.grounded && t.st > 4)) {
      go(t, 'run');
      t.cd = HOUND.rest;
      t.vx *= -0.4;
    }
  },
  broken: (w, t) => houndEnds(w, t),
  ended: (w, t) => houndEnds(w, t),
};

function houndEnds(w: World, t: Thing): void {
  if (t.rank < 2) return;
  w.blast(
    t.x,
    midY(t),
    34,
    t.team,
    hit(t.owner, 11, 60, 3.2, 0.028, { source: 'zone', burns: true }),
  );
}

/* ---- Man-Trap ---- */

const JAWS = { life: 20 * 60, arm: 16, hold: 62, dmg: 9, rest: 210 };

/** Lays open jaws where something came down. */
export function layJaws(w: World, f: Fighter, x: number, y: number, rank: number): void {
  const floor = w.map.floorBelow(x, y - 8, 10);
  if (floor === null) return;
  place(w, f, 'jaws', { x, y: floor, w: 24, h: 10 }, { rank, life: JAWS.life });
  atMost(w, f, 'jaws', rank >= 2 ? 3 : 2);
}

const jaws: ThingRule = {
  step(w, t) {
    if (t.state === 'shut') {
      if (t.st < JAWS.rest) return;
      go(t, '');
      w.emit('snap', t.x, t.y, { tag: 'open', id: t.id });
    }
    if (t.t < JAWS.arm) return;
    const foe = around(w, t.team, t.x, t.y - 6, 60).find(
      (e) => e.y > t.y - 12 && overlaps(boxOf(t), boxOf(e)),
    );
    if (!foe || foe.invuln > 0) return;
    const blow = hit(t.owner, JAWS.dmg, 80, 0, 0, {
      source: 'zone',
      burns: t.rank >= 2,
      binds: { kind: 'jaws', t: JAWS.hold },
    });
    if (!w.strike(boxOf(t), t.team, blow, new Set())) return;
    if (t.rank >= 3) go(t, 'shut');
    else t.dead = true;
  },
};

/* ---- Soul Chain ---- */

/** Drags its thrower to where a hook has caught. */
export function grapple(w: World, f: Fighter, s: Shot): void {
  if (s.struck.size > 0 || f.state === 'dead') return;
  const [x, y] = [s.x + s.vx, s.y + s.vy];
  if (!w.map.solidAt(x, y)) return;
  f.tow = { x: s.x, y: s.y + f.h / 2, t: 40 };
  f.jumpsLeft = Math.max(f.jumpsLeft, 1);
  w.emit('again', s.x, s.y, { tag: 'chain', id: f.id });
}

/* ---- Brimstone Rush ---- */

export const RUSH = { speed: 8.4, len: 13 };

/** Sets off in the held direction. */
export function charge(w: World, f: Fighter): void {
  f.dashX = f.facing;
  f.dashY = 0;
  const up = (f.input & B.Up) !== 0;
  const down = (f.input & B.Down) !== 0 && !f.grounded;
  const side = (f.input & (B.Left | B.Right)) !== 0;
  if (up || down) {
    f.dashY = (up ? -1 : 1) * (side ? 0.75 : 1);
    f.dashX = side ? f.facing * 0.75 : 0;
  }
  f.invuln = Math.max(f.invuln, 14);
  w.emit('shoot', f.x, f.y - 12, { tag: 'fire' });
}

/** One frame of a charge. Returns the best contact made, or null once it is over. */
export function rushStep(
  w: World,
  f: Fighter,
  cast: number,
  len: number,
  blow: Hit,
): Contact | null {
  const n = f.t - cast;
  if (n >= len) {
    if (n === len) {
      f.vx *= 0.35;
      f.vy *= 0.35;
    }
    return null;
  }
  const k = f.slow > 0 ? 0.6 : 1;
  f.vx = f.dashX * RUSH.speed * k;
  f.vy = f.dashY * RUSH.speed * k;
  const b = boxOf(f);
  return w.strike({ x: b.x - 8, y: b.y - 2, w: b.w + 16, h: b.h + 4 }, f.team, blow, f.struck);
}

/* ---- Pitch ---- */

const PITCH = { life: 420, w: 84, burn: 170, tick: 2.8 };

/** Whether a foe stands in it. */
const wades = (t: Thing, e: Entity): boolean =>
  e.y > t.y - 12 && e.y < t.y + 6 && Math.abs(e.x - t.x) < (t.w + e.w) / 2;

/** Slows down whoever wades in, and burns them once it is alight. Used by every kind of pitch. */
export function stick(w: World, t: Thing, lit: boolean, tick: number): void {
  for (const e of w.foes(t.team)) if (wades(t, e)) e.slow = Math.max(e.slow, 14);
  if (!lit || t.st % 22 !== 1) return;
  w.strike(
    { x: t.x - t.w / 2, y: t.y - 14, w: t.w, h: 16 },
    t.team,
    sear(t.owner, tick, { burns: true }),
    new Set(),
  );
}

function kindle(w: World, t: Thing): void {
  if (t.state === 'lit') return;
  go(t, 'lit');
  t.life = t.t + PITCH.burn;
  w.emit('explode', t.x, t.y - 6, { n: t.w / 3, tag: 'fire' });
  if (t.rank >= 2)
    w.strike(
      { x: t.x - t.w / 2, y: t.y - 40, w: t.w, h: 44 },
      t.team,
      hit(t.owner, 14, 84, 4.6, 0.034, { source: 'zone', burns: true }),
      new Set(),
    );
}

const pitch: ThingRule = {
  step(w, t) {
    const box = { x: t.x - t.w / 2, y: t.y - 16, w: t.w, h: 18 };
    if (t.state !== 'lit' && w.burnsIn(t.team, box)) kindle(w, t);
    stick(w, t, t.state === 'lit', PITCH.tick);
  },
  tapped(w, t, blow) {
    if (blow.heavy || blow.element === 'fire') kindle(w, t);
  },
};

/** Spreads out over the floor around a point, as far as there is floor. */
export function spill(
  w: World,
  f: Fighter,
  kind: 'pitch' | 'road',
  x: number,
  y: number,
  wide: number,
  extra: Partial<Thing> = {},
): Thing | null {
  const floor = w.map.floorBelow(x, y - 10, 12);
  if (floor === null) return null;
  const reach = (dir: number): number => {
    let d = 0;
    while (d < wide / 2) {
      const at = x + dir * (d + 6);
      if (w.map.solidAt(at, floor - 6) || w.map.floorBelow(at, floor - 6, 1) === null) break;
      d += 6;
    }
    return d;
  };
  const [l, r] = [reach(-1), reach(1)];
  return place(w, f, kind, { x: x + (r - l) / 2, y: floor, w: Math.max(16, l + r), h: 10 }, extra);
}

/* ---- Furnace Breath ---- */

export const BREATH = { every: 7, reach: 84, wide: 22 };

/** Turns the aim of a held spell a little toward the held direction. */
export function turn(f: Fighter, speed: number, most: number): void {
  const y = (f.input & B.Up ? 1 : 0) - (f.input & B.Down ? 1 : 0);
  if (y !== 0) f.bearing = clamp(f.bearing + y * speed, -most, most);
}

/** Where a held spell points, as a unit vector. */
export const heading = (f: Fighter): [number, number] => [
  Math.cos(f.bearing * DEG) * f.facing,
  -Math.sin(f.bearing * DEG),
];

/* ---- Bone Wall ---- */

const WALL = { w: 14, h: 46, hp: 42, life: 480 };

export function raise(
  w: World,
  f: Fighter,
  dir: number,
  ahead: number,
  rank: number,
): Thing | null {
  const x = f.x + dir * ahead;
  const y = floorAt(w, x, f.y, 6);
  if (y === null) return null;
  const up = hit(f, 8, 82, 3.6, 0.02, { source: 'zone', dir });
  w.strike({ x: x - 12, y: y - WALL.h, w: 24, h: WALL.h }, f.team, up, new Set());
  return place(
    w,
    f,
    'bones',
    { x, y, w: WALL.w, h: WALL.h },
    { hp: WALL.hp, life: WALL.life, rank, facing: dir },
  );
}

/** Sends the bones of a wall flying. */
export function scatter(w: World, t: Thing, dir: number, dmg = 5): void {
  for (let i = 0; i < 6; i++) {
    const a = (-24 + i * 14) * DEG;
    const speed = 7.4 - (i % 2);
    const blow = hit(t.owner, dmg, 34, 2.2, 0.016, { source: 'shot', dir });
    w.shoot(
      'bone',
      t.team,
      t.x + dir * 8,
      t.y - 8 - i * 6,
      Math.cos(a) * speed * dir,
      -Math.sin(a) * speed,
      blow,
      {
        r: 5,
        life: 46,
        gravity: 0.12,
      },
    );
  }
}

const bones: ThingRule = {
  stops: true,
  solid: true,
  tapped(w, t, blow) {
    t.facing = blow.dir || t.facing;
    t.state = 'struck';
    shatter(w, t);
  },
  broken(w, t) {
    if (t.state === 'struck') scatter(w, t, t.facing);
    else if (t.rank >= 3) burstBones(w, t);
  },
  ended(w, t) {
    if (t.rank >= 3) burstBones(w, t);
  },
};

function burstBones(w: World, t: Thing): void {
  for (const dir of [-1, 1]) scatter(w, t, dir, 3.6);
}

/* ---- Blood Pact ---- */

/** What the cut takes: a share of health in a run, percent in the arena. */
const PRICE = { run: 0.05, arena: 2 };
export const PACT = { time: 300, most: 480, gain: 34, heal: 1.6 };

export function sickle(
  w: World,
  f: Fighter,
  angle: number,
  dmg: number,
  extra: Partial<Shot> = {},
  blow: Partial<Hit> = {},
): void {
  const a = angle * DEG;
  w.shoot(
    'sickle',
    f.team,
    f.x + Math.cos(a) * 12 * f.facing,
    f.y - 15 - Math.sin(a) * 12,
    Math.cos(a) * 7 * f.facing,
    -Math.sin(a) * 7,
    hit(f, dmg, 34, 1.8, 0.014, { source: 'shot', ...blow }),
    { r: 9, life: 22, pierce: true, ...extra },
  );
}

/** Every swing under the pact throws blood the way it goes. */
export function bleed(w: World, f: Fighter, heavy: boolean): void {
  if (f.pact <= 0) return;
  const up = f.move === 'up' || f.move === 'airUp' || f.move === 'heavyUp';
  const down = f.move === 'spike' || f.move === 'slam';
  const extra = f.pactRank >= 2 ? { drinks: PACT.heal } : {};
  sickle(w, f, up ? 80 : down ? -60 : 0, heavy ? 9 : 5, {}, extra);
}

/* ---- Spite ---- */

/** How long the chest is bared, counted from the cast. */
export const BARE = 30;
/** What comes back for a blow: so much, and a share of what it would have dealt. */
const REPAID = { dmg: 15, share: 1.1, most: 30 };

/** Steps through the dark to right behind someone. */
export function stepBehind(w: World, f: Fighter, by: Entity): void {
  w.emit('vanish', f.x, midY(f), { id: f.id, tag: f.faction });
  const side = by.facing || Math.sign(by.x - f.x) || 1;
  for (const d of [20, 10, -20]) {
    const x = by.x - side * (by.w / 2 + d);
    if (w.map.solidAt(x, by.y - 6) || w.map.solidAt(x, by.y - 22)) continue;
    // Never out over a pit that the foe does not stand over as well.
    if (w.mode === 'arena' && by.grounded && w.map.floorBelow(x, by.y - 6, 14) === null) continue;
    f.x = x;
    f.y = by.y;
    break;
  }
  f.facing = Math.sign(by.x - f.x) || f.facing;
  f.vx = 0;
  f.vy = 0;
  f.grounded = by.grounded;
  f.invuln = Math.max(f.invuln, 16);
}

/* ---- Powder Keg ---- */

const KEG = { life: 480, r: 46, dmg: 25 };

export function setKeg(
  w: World,
  f: Fighter,
  x: number,
  y: number,
  extra: Partial<Thing> = {},
): Thing {
  return place(w, f, 'keg', { x, y, w: 14, h: 17 }, { hp: 1, life: KEG.life, ...extra });
}

/** `a` is the size of its blast, `n` its damage; 0 for the usual ones. */
export function blowUp(w: World, t: Thing): void {
  if (t.dead) return;
  t.dead = true;
  const f = t.owner;
  const dmg = t.n || KEG.dmg;
  w.emit('break', t.x, midY(t), { tag: 'keg', id: t.id });
  w.blast(
    t.x,
    midY(t),
    t.a || KEG.r,
    t.team,
    hit(f, dmg, 58, 4.4, 0.05, { source: 'zone', heavy: true, burns: true }),
  );
  if (t.rank < 3) return;
  for (let i = 0; i < 5; i++) {
    const spark = hit(f, 3, 60, 1.4, 0.006, { source: 'shot', burns: true });
    w.shoot('ember', t.team, t.x, midY(t), (i - 2) * 1.3, -4 - (i % 2), spark, {
      r: 4,
      life: 90,
      gravity: 0.22,
      end: (s) => ablaze(w, f, s, 26, 80),
    });
  }
}

const keg: ThingRule = {
  step(w, t) {
    const flying = t.state === 'flying';
    t.vy = Math.min(t.vy + 0.34, 7);
    const fast = Math.abs(t.vx) + Math.abs(t.vy) > 3;
    if (t.grounded && !flying) t.vx *= 0.8;
    moveBody(w.map, t);
    if (t.y > w.map.pxH + 40) {
      t.dead = true;
      return;
    }
    if (flying && (t.st > 3 || t.wall !== 0)) {
      const hits = around(w, t.team, t.x, midY(t), 60).some((e) => overlaps(boxOf(t), boxOf(e)));
      if (hits || t.grounded || t.wall !== 0) return blowUp(w, t);
    }
    if (t.state === 'rolling') {
      const foe = w.nearestFoe(t.team, t.x, midY(t), 160);
      if (foe && fast === false && t.grounded) t.vx = Math.sign(foe.x - t.x) * 2.2;
    }
    // Its own fire sets it off, after a blink in which to see it coming.
    if (t.state !== 'lit' && t.t > 6 && w.burnsIn(t.team, boxOf(t))) {
      go(t, 'lit');
      t.cd = 9;
    }
    if (t.state === 'lit' && t.cd === 0) blowUp(w, t);
  },
  tapped(w, t, blow) {
    const a = blow.angle * DEG;
    const k = blow.heavy ? 8 : 6;
    go(t, 'flying');
    t.vx = Math.cos(a) * k * blow.dir;
    t.vy = -Math.max(1.6, Math.sin(a) * k * 0.8);
    t.grounded = false;
    w.emit('slam', t.x, midY(t), { n: 4, dir: blow.dir });
  },
  // Whoever strikes someone else's keg makes it theirs.
  struck(w, t, by, blow) {
    t.hp = 1;
    if (by?.type !== 'fighter' || !(blow.source === 'melee' || blow.arm)) return blowUp(w, t);
    t.owner = by;
    t.team = by.team;
    keg.tapped!(w, t, blow);
  },
  ended(w, t) {
    t.dead = false;
    blowUp(w, t);
  },
};

/* ---- The casts ---- */

export const hellCasts: Record<HellSpell, Cast> = {
  firebolt: {
    fire(w, f, rank) {
      // Lobbed just low enough that it never sails over a foe standing in its way.
      fan(f, 1, 0, (vx, vy) =>
        skull(w, f, null, vx * 4.9, vy * 4.9 - 1.2, rank >= 2 ? 2 : 0, rank),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'fire' });
    },
  },

  hound: {
    fire(w, f, rank) {
      for (let i = 0; i < (rank >= 3 ? 2 : 1); i++)
        loose(w, f, f.x + f.facing * (12 - i * 24), f.y - 2, { rank, cd: 6 + i * 16 });
      atMost(w, f, 'hound', rank >= 3 ? 4 : 2);
      w.emit('shoot', f.x, f.y - 12, { tag: 'fire' });
    },
  },

  jaws: {
    fire(w, f, rank) {
      const throwIt = hit(f, 0, 0, 0, 0, { source: 'shot', soft: true });
      w.shoot('trap', f.team, f.x + f.facing * 8, f.y - 16, f.facing * 3, -2.4, throwIt, {
        r: 5,
        life: 80,
        gravity: 0.3,
        ghost: false,
        struck: new Set([...w.foes(f.team)].map((e) => e.id)),
        end: (s) => layJaws(w, f, s.x, s.y, rank),
      });
    },
  },

  chain: {
    fire(w, f, rank) {
      fan(f, 1, 0, (vx, vy) =>
        w.shoot(
          'chain',
          f.team,
          f.x + f.facing * 12,
          f.y - 15,
          vx * 10.5,
          vy * 10.5,
          hit(f, 17, 24, 3, 0, { source: 'shot', pull: true, burns: true }),
          { r: 7, life: 22, pierce: rank >= 3, ...(rank >= 2 && { end: (s) => grapple(w, f, s) }) },
        ),
      );
      w.emit('shoot', f.x, f.y - 15, { tag: 'chain' });
    },
  },

  rush: {
    fire: (w, f) => charge(w, f),
    during(w, f, rank) {
      const blow = hit(f, 15, 48, 3.2, 0.028, { heavy: true, burns: true });
      const contact = rushStep(w, f, 5, RUSH.len, blow);
      if (contact === null) return false;
      if (contact === Contact.Hit && rank >= 3 && f.again[f.casting] === 0) f.again[f.casting] = 70;
      if (rank >= 2 && (f.t - 5) % 3 === 0) ablaze(w, f, f, 20, 90, 2);
      return true;
    },
    // Only once a foe was struck, which is what sets `again`.
    againFrom: 9,
    again(w, f, rank) {
      f.struck.clear();
      f.skill = 'rush';
      f.skillRank = Math.min(rank, 2);
      f.state = 'skill';
      f.t = 4;
      f.fastFall = false;
      w.emit('cast', f.x, midY(f), { id: f.id, tag: 'rush', dir: f.facing });
      return true;
    },
  },

  pitch: {
    fire(w, f, rank) {
      const pot = hit(f, 5, 40, 1.5, 0, { source: 'shot', slows: 50 });
      w.shoot('pot', f.team, f.x + f.facing * 8, f.y - 18, f.facing * 3.4, -2.6, pot, {
        r: 6,
        life: 90,
        gravity: 0.24,
        end(s) {
          const wide = PITCH.w * (rank >= 3 ? 2 : 1);
          if (spill(w, f, 'pitch', s.x - s.vx, s.y - s.vy, wide, { rank, life: PITCH.life }))
            atMost(w, f, 'pitch', 2);
        },
      });
    },
    againFrom: 1,
    again(w, f) {
      const all = thingsOf(w, f, 'pitch').filter((t) => t.state !== 'lit');
      all.forEach((t) => kindle(w, t));
      if (all.length) w.emit('again', f.x, midY(f), { id: f.id, tag: 'pitch' });
      return all.length > 0;
    },
  },

  breath: {
    channel(w, f, rank, n) {
      turn(f, 2.6, 62);
      if (n % BREATH.every !== 1) return;
      const [dx, dy] = heading(f);
      const [x, y] = [f.x + f.facing * 6, f.y - 17];
      // Three puffs, wider the farther they are, make a cone.
      const struck = new Set<number>();
      for (const [d, r] of [
        [18, 10],
        [42, 15],
        [68, 20],
      ]) {
        const at = { x: x + dx * d, y: y + dy * d };
        if (w.map.solidAt(at.x, at.y)) break;
        const box = { x: at.x - r, y: at.y - r, w: r * 2, h: r * 2 };
        w.strike(box, f.team, hit(f, 3.4, 30, 0.8, 0, { soft: n % 21 !== 1, burns: true }), struck);
        if (rank >= 2 && n % 21 === 1 && d > 30) ablaze(w, f, at, 34, 90, 1.8);
      }
      if (n % 14 === 1) w.emit('shoot', x, y, { tag: 'fire' });
    },
    release(w, f, rank, n) {
      if (rank < 3 || n < 100) return;
      const [dx, dy] = heading(f);
      const blow = hit(f, 20, 40, 4.6, 0.04, { source: 'zone', heavy: true, burns: true });
      w.blast(f.x + dx * 46, f.y - 17 + dy * 46, 40, f.team, blow);
    },
  },

  eruption: {
    fire(w, f, rank) {
      const n = 4;
      const steps = rank >= 2 ? [0, 1, 2, 3, 3, 2, 1, 0] : [0, 1, 2, 3];
      for (const dir of rank >= 3 ? [f.facing, -f.facing] : [f.facing])
        steps.forEach((i, k) => {
          const x = f.x + dir * (26 + i * 30);
          const y = w.map.floorBelow(x, f.y - 20, 12);
          if (y === null) return;
          const back = k >= n;
          const blow = hit(f, back ? 11 : 17, 78, back ? 3.6 : 4.5, back ? 0.03 : 0.046, {
            dir: back ? -dir : dir,
            burns: true,
            source: 'zone',
          });
          w.zone('pillar', f.team, x, y, 30, 62, blow, {
            delay: 3 + k * 5 + (back ? 6 : 0),
            life: 10,
          });
        });
    },
  },

  bones: {
    fire(w, f, rank) {
      raise(w, f, f.facing, 34, rank);
      if (rank >= 2) raise(w, f, -f.facing, 34, rank);
      atMost(w, f, 'bones', rank >= 2 ? 4 : 2);
      w.emit('explode', f.x + f.facing * 34, f.y - 10, { n: 20, tag: 'quake' });
    },
  },

  bloodpact: {
    fire(w, f, rank) {
      // The price: it never kills, but it hurts.
      if (w.mode === 'run') f.hp = Math.max(1, f.hp - f.stats.maxHp * PRICE.run);
      else f.percent += PRICE.arena;
      f.pact = PACT.time;
      f.pactRank = rank;
      if (rank >= 3) w.blast(f.x, f.y - 13, 44, f.team, hit(f, 14, 42, 4.2, 0.03));
      w.emit('explode', f.x, f.y - 12, { n: 24, tag: 'rage' });
    },
  },

  spite: {
    fire: (w, f) => w.emit('explode', f.x, f.y - 12, { n: 14, tag: 'rage' }),
    during(w, f, rank) {
      if (f.t !== 2 + BARE || rank < 3) return false;
      w.blast(f.x, f.y - 13, 46, f.team, hit(f, 15, 50, 4, 0.03, { burns: true }));
      return false;
    },
    bared(w, f, rank, by, blow) {
      const shot = blow.source === 'shot' || !by;
      f.invuln = Math.max(f.invuln, 20);
      if (shot && rank < 2) {
        w.emit('block', f.x, midY(f), { id: f.id });
        return true;
      }
      const dmg = Math.min(
        REPAID.most,
        REPAID.dmg + blow.dmg * REPAID.share * (w.mode === 'run' ? 0.7 : 1),
      );
      if (!by) return true;
      stepBehind(w, f, by);
      const back = hit(f, dmg, 42, 4.4, 0.045, { heavy: true, burns: true, dooms: true });
      f.struck.clear();
      w.strike({ x: f.x - 26, y: f.y - 34, w: 52, h: 38 }, f.team, back, f.struck);
      w.emit('explode', f.x, f.y - 13, { n: 34, tag: 'rage' });
      f.skill = null;
      f.state = 'free';
      f.t = 0;
      return true;
    },
  },

  keg: {
    fire(w, f, rank) {
      const at = footing(w, f, 18, 3) ?? { x: f.x + f.facing * 14, y: f.y - 4 };
      const t = setKeg(w, f, at.x, Math.min(at.y, f.y + 12), { rank });
      if (!f.grounded) t.vy = 1;
      atMost(w, f, 'keg', rank >= 2 ? 2 : 1);
    },
  },

  meteor: {
    fire(w, f, rank) {
      const targets = skyTargets(w, f, rank >= 2 ? 3 : 1);
      targets.forEach((p, i) => {
        const big = i === 0;
        const blow = hit(f, big ? 25 : 12, 72, big ? 4.4 : 3, big ? 0.05 : 0.026, {
          heavy: big,
          burns: true,
          source: 'zone',
        });
        w.zone('meteor', f.team, p.x, p.y, big ? 48 : 32, big ? 46 : 34, blow, {
          delay: 23 + i * 13,
          life: 6,
          end(z) {
            ablaze(w, f, z, big ? 60 : 34, big ? 110 : 60);
            if (!big || rank < 3) return;
            for (const dir of [-1, 1]) {
              const shard = hit(f, 8, 66, 2.8, 0.018, { source: 'shot', burns: true, dir });
              w.shoot('shock', f.team, z.x + dir * 16, z.y - 7, dir * 4.4, 0, shard, {
                r: 8,
                life: 28,
                pierce: true,
              });
            }
          },
        });
      });
    },
  },
};

export const hellThings = { hound, jaws, pitch, bones, keg } satisfies Partial<
  Record<Thing['kind'], ThingRule>
>;
