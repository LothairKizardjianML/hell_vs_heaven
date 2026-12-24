import type { Fighter, Hit } from './entities';
import type { World } from './world';
import { overlaps, type Box } from '../core/math';
import { STAGE_FLOOR } from '../content/stages';
import { TILE } from './tilemap';

/** A soul that belongs to nobody yet. Whoever lands the last blow claims it. */
export interface Soul {
  id: number;
  x: number;
  y: number;
  /** Frames since it appeared. */
  t: number;
  hp: number;
  flash: number;
  /** Which way it drifts first. */
  dir: number;
}

export const SOUL = {
  hp: 45,
  r: 12,
  /** Frames of drifting down before it can be hit, so both sides see it coming. */
  arrive: 90,
  /** Frames before it slips away. */
  stay: 18 * 60,
  /** Frames of quick skills for claiming it, and how many times faster they return. */
  surge: 8 * 60,
  haste: 3,
  /** Damage it washes off. */
  heal: 15,
} as const;

export const soulReady = (s: Soul): boolean => s.t >= SOUL.arrive;

export const soulBox = (s: Soul): Box => ({
  x: s.x - SOUL.r,
  y: s.y - SOUL.r,
  w: SOUL.r * 2,
  h: SOUL.r * 2,
});

/** Damage and side effects of older hits do not count, only real blows. */
const counts = (hit: Hit): boolean => hit.source !== 'burn' && hit.source !== 'proc';

export function spawnSoul(w: World): Soul {
  const dir = w.rng.chance(0.5) ? 1 : -1;
  const soul: Soul = { id: w.id(), x: 0, y: 0, t: 0, hp: SOUL.hp, flash: 0, dir };
  w.soul = soul;
  place(w, soul);
  w.emit('soul', soul.x, soul.y);
  return soul;
}

/** Comes down in the middle, then sways from side to side over the stage. */
function place(w: World, s: Soul): void {
  const k = Math.min(1, s.t / SOUL.arrive);
  const t = Math.max(0, s.t - SOUL.arrive);
  const y = STAGE_FLOOR * TILE - 72;
  s.x = w.map.pxW / 2 + s.dir * Math.sin(t * 0.009) * 150;
  s.y = y - 110 * (1 - k) * (1 - k) + Math.sin(t * 0.035) * 20;
}

export function stepSoul(w: World): void {
  const s = w.soul;
  if (!s) return;
  s.t++;
  if (s.flash > 0) s.flash--;
  place(w, s);
  if (s.t < SOUL.stay) return;
  w.soul = null;
  w.emit('soulgone', s.x, s.y);
}

/** Lets a blow land on the soul. Returns true if it touched. */
export function strikeSoul(w: World, box: Box, hit: Hit): boolean {
  const s = w.soul;
  const a = hit.attacker;
  if (!s || !soulReady(s) || a?.type !== 'fighter' || !counts(hit)) return false;
  if (!overlaps(box, soulBox(s))) return false;
  s.hp -= hit.dmg * a.stats.dmg;
  s.flash = 6;
  if (hit.source === 'melee') a.hitstop = Math.max(a.hitstop, hit.heavy ? 6 : 3);
  if (s.hp > 0) w.emit('soulhit', s.x, s.y, { tag: a.faction, heavy: hit.heavy });
  else claim(w, s, a);
  return true;
}

function claim(w: World, s: Soul, f: Fighter): void {
  w.soul = null;
  w.emit('claim', s.x, s.y, { id: f.id, tag: f.faction });
  if (f.state === 'dead') return;
  f.cd = [0, 0];
  f.surge = SOUL.surge;
  f.percent = Math.max(0, f.percent - SOUL.heal);
}
