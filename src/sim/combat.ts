import type { Enemy, Entity, Fighter, Hit } from './entities';
import type { World } from './world';
import { B } from '../core/buttons';
import { DEG, clamp } from '../core/math';

/** Scale from weapon damage to arena percent. */
export const ARENA_DAMAGE = 0.6;
const CRIT = 1.6;
/** Overall strength of the damage-to-launch link. Raise it for shorter matches. */
const GROWTH = 1.2;

export function heal(w: World, f: Fighter, amount: number): void {
  if (f.state === 'dead' || amount <= 0) return;
  if (w.mode === 'run') {
    if (f.hp >= f.stats.maxHp) return;
    f.hp = Math.min(f.stats.maxHp, f.hp + amount);
  } else {
    if (f.percent <= 0) return;
    f.percent = Math.max(0, f.percent - amount * 0.35);
  }
  if (amount >= 1) w.emit('heal', f.x, f.y - f.h, { n: amount, id: f.id });
}

/** 0 when fresh, 1 when badly hurt. */
export const hurtness = (w: World, f: Fighter): number =>
  w.mode === 'run' ? 1 - f.hp / f.stats.maxHp : clamp(f.percent / 150, 0, 1);

/** Launch speed in the arena: grows with the damage already taken. */
export const launchSpeed = (
  hit: Pick<Hit, 'base' | 'growth'>,
  percent: number,
  kb: number,
  weight: number,
): number => ((hit.base + hit.growth * GROWTH * percent) * kb) / weight;

/** Frames of helplessness for a launch speed. */
export const stunFrames = (launch: number): number => Math.floor(7 + launch * 2.7);

/** Deals a hit. Returns false when the target could not be touched at all. */
export function applyHit(w: World, t: Entity, hit: Hit, x: number, y: number): boolean {
  if (t.invuln > 0 && hit.source !== 'burn') return false;
  if (t.type === 'enemy' ? t.dead || t.state === 'spawn' : t.state === 'dead') return false;

  const a = hit.attacker;
  const attacker = a?.type === 'fighter' ? a : null;
  const direct = hit.source !== 'burn' && hit.source !== 'proc';
  let dmg = hit.dmg;
  let crit = false;
  let kb = 1;
  if (attacker) {
    dmg *= attacker.stats.dmg;
    kb = attacker.stats.kb;
    if (attacker.rage > 0) dmg *= 1.25 + 0.1 * Math.floor((attacker.rageLevel - 1) / 2);
    if (attacker.build.relics.includes('horn')) dmg *= 1 + 0.4 * hurtness(w, attacker);
    if (direct && w.rng.chance(attacker.stats.crit)) {
      crit = true;
      dmg *= CRIT;
      kb *= 1.08;
    }
  }

  if (t.type === 'fighter') {
    if (t.aegis > 0 && hit.source !== 'burn') {
      w.emit('block', x, y, { id: t.id });
      if (a && hit.source === 'melee') a.hitstop = 8;
      return true;
    }
    dmg *= t.stats.taken;
    if (w.mode === 'arena') {
      dmg *= ARENA_DAMAGE;
      t.percent = Math.min(999, t.percent + dmg);
    } else t.hp -= dmg;
    if (attacker) t.lastHitBy = attacker.id;
  } else t.hp -= dmg;

  if (attacker) attacker.tally.dealt += dmg;
  t.flash = 5;

  if (!hit.soft) {
    if (t.type === 'fighter') launchFighter(w, t, hit, kb);
    else staggerEnemy(t, hit, kb, dmg);
    const stop = Math.round(clamp((hit.heavy ? 6 : 3) + dmg * 0.18 + (crit ? 3 : 0), 2, 12));
    t.hitstop = Math.max(t.hitstop, stop);
    if (a && hit.source === 'melee') a.hitstop = stop;
  }

  w.emit('hit', x, y, {
    n: dmg,
    crit,
    heavy: hit.heavy,
    dir: hit.dir,
    tag: hit.source === 'burn' ? 'burn' : hit.element,
    id: t.id,
  });

  if (attacker) onHitEffects(w, attacker, t, hit, dmg, direct);
  if (t.type === 'fighter' && a && hit.source === 'melee' && t.build.relics.includes('thorns'))
    applyHit(
      w,
      a,
      { ...hit, dmg: dmg * 0.3, attacker: null, source: 'proc', soft: true },
      a.x,
      a.y - a.h / 2,
    );

  if (t.type === 'enemy' && t.hp <= 0) killEnemy(w, t, attacker);
  return true;
}

const isSideEffect = (hit: Hit): boolean =>
  hit.source === 'proc' || hit.source === 'shot' || hit.source === 'zone';

function launchFighter(w: World, t: Fighter, hit: Hit, kb: number): void {
  const percent = w.mode === 'arena' ? t.percent : 0;
  let speed = launchSpeed(hit, percent, kb, t.stats.weight);
  let angle = hit.angle;
  let dir = hit.dir;
  if (hit.pull && hit.attacker) {
    dir = Math.sign(hit.attacker.x - t.x) || 1;
    speed = clamp(Math.abs(hit.attacker.x - t.x) / 15, 3, 9);
    angle = 24;
  }
  // Explosions and stray shots add damage, but never cut a stronger launch short.
  if (!hit.pull && isSideEffect(hit) && t.state === 'stun' && Math.hypot(t.vx, t.vy) > speed)
    return;
  // The victim can bend the launch a little by holding a direction.
  const ix = (t.input & B.Right ? 1 : 0) - (t.input & B.Left ? 1 : 0);
  const iy = (t.input & B.Up ? 1 : 0) - (t.input & B.Down ? 1 : 0);
  if (!hit.pull) angle += clamp(iy * 9 - ix * dir * 9, -12, 12);

  t.vx = Math.cos(angle * DEG) * speed * dir;
  t.vy = -Math.sin(angle * DEG) * speed;
  // A spike on a grounded target bounces it.
  if (t.vy > 0 && t.grounded) t.vy *= -0.75;
  t.facing = -dir || t.facing;
  t.stunHits = t.state === 'stun' ? t.stunHits + 1 : 0;
  // Long combos give less and less stun, so nothing goes on forever.
  t.stun = Math.max(5, Math.floor(stunFrames(speed) * Math.pow(0.9, t.stunHits)));
  if (w.mode === 'run') {
    t.stun = Math.min(t.stun, 16);
    t.invuln = 48;
  }
  t.state = 'stun';
  t.t = 0;
  t.skill = null;
  t.fastFall = false;
  t.grounded = false;
}

function staggerEnemy(t: Enemy, hit: Hit, kb: number, dmg: number): void {
  t.poise += dmg * (hit.heavy ? 1.6 : 1);
  const limit =
    t.kind === 'boss' ? t.maxHp * 0.22 : t.kind === 'brute' || t.elite ? t.maxHp * 0.35 : 0;
  if (t.poise < limit) return;
  t.poise = 0;
  const speed = (hit.base * kb) / t.mass;
  let dir = hit.dir;
  if (hit.pull && hit.attacker) {
    dir = Math.sign(hit.attacker.x - t.x) || 1;
    t.vx = (dir * clamp(Math.abs(hit.attacker.x - t.x) / 13, 3, 10)) / t.mass;
    t.vy = -2.5;
  } else {
    t.vx = Math.cos(hit.angle * DEG) * speed * dir;
    t.vy = -Math.sin(hit.angle * DEG) * speed;
    if (t.vy > 0 && t.grounded) t.vy *= -0.75;
  }
  t.state = 'stun';
  t.t = 0;
  t.stun = t.kind === 'boss' ? 34 : Math.floor(12 + speed * 3);
}

function onHitEffects(
  w: World,
  a: Fighter,
  t: Entity,
  hit: Hit,
  dmg: number,
  direct: boolean,
): void {
  if (!direct) return;
  a.tally.hits++;
  a.hitCount++;
  const { relics } = a.build;
  const leech = a.stats.leech + (a.rage > 0 ? 0.08 : 0);
  if (leech > 0) heal(w, a, dmg * leech);
  if (a.stats.burn > 0 || hit.burns)
    t.burn = {
      ticks: 5,
      // Every hit relights it, so in the arena it has to stay a small extra.
      dmg: 1.3 * Math.max(1, a.stats.burn) * (w.mode === 'arena' ? 0.45 : 1),
      t: 0,
      from: a,
    };

  const element = a.faction === 'hell' ? 'fire' : 'holy';
  const proc = (d: number, base: number): Hit => ({
    dmg: d,
    angle: 65,
    base,
    growth: 0.02,
    dir: hit.dir,
    heavy: false,
    source: 'proc',
    element,
    attacker: a,
  });
  if (hit.heavy && hit.source === 'melee') {
    if (relics.includes('ember')) w.blast(t.x, t.y - t.h / 2, 30, a.team, proc(9, 2.6));
    if (relics.includes('hourglass')) a.cd = [Math.max(0, a.cd[0] - 72), Math.max(0, a.cd[1] - 72)];
  }
  if (relics.includes('fang') && a.hitCount % 8 === 0) heal(w, a, 9);
  if (relics.includes('bell') && a.hitCount % 6 === 0)
    w.zone('bolt', a.team, t.x, t.y, 26, 150, proc(11, 2.2), { delay: 8, life: 7 });
}

function killEnemy(w: World, e: Enemy, by: Fighter | null): void {
  e.dead = true;
  w.emit(e.kind === 'boss' ? 'bosskill' : 'kill', e.x, e.y - e.h / 2, {
    tag: e.faction,
    n: e.w,
    id: e.id,
  });
  if (by) {
    by.tally.kills++;
    if (by.faction === 'hell') heal(w, by, 3);
  }
  const xp =
    { grunt: 8, hopper: 7, flyer: 8, caster: 10, charger: 11, brute: 18, boss: 90 }[e.kind] *
    (e.elite ? 2 : 1);
  const orbs = clamp(Math.round(xp / 4), 2, 14);
  for (let i = 0; i < orbs; i++) w.drop('xp', e.x, e.y - e.h / 2, xp / orbs);
  const coins = e.kind === 'boss' ? 10 : e.elite ? 5 : w.rng.int(1, 2);
  for (let i = 0; i < coins; i++) w.drop('coin', e.x, e.y - e.h / 2, 5);
  if (w.rng.chance(e.kind === 'boss' ? 1 : 0.09)) w.drop('heart', e.x, e.y - e.h / 2, 18);
}

/** Runs a burn on any entity. */
export function stepBurn(w: World, t: Entity): void {
  const b = t.burn;
  if (!b) return;
  if (++b.t % 20 !== 0) return;
  if (--b.ticks <= 0) t.burn = null;
  applyHit(
    w,
    t,
    {
      dmg: b.dmg,
      angle: 0,
      base: 0,
      growth: 0,
      dir: 0,
      heavy: false,
      source: 'burn',
      element: b.from?.faction === 'heaven' ? 'holy' : 'fire',
      attacker: b.from,
      soft: true,
    },
    t.x,
    t.y - t.h / 2,
  );
}
