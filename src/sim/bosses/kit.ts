import type { Enemy, Fighter, Hit, Shot, ShotKind, Sign, Zone, ZoneKind } from '../entities';
import { hitOf } from '../foe';
import { TILE } from '../tilemap';
import type { World } from '../world';
import { approach, clamp } from '../../core/math';

/** One move of a boss. Everything in it runs once a frame, with `e.t` counting from 1. */
export interface Move {
  /** Frames of warning in the first half of the fight. */
  wind: number;
  /** Frames it stands open afterwards. */
  open?: number;
  /** Picked only when this holds. */
  when?(w: World, e: Enemy, f: Fighter): boolean;
  /** Left out when the player is close, or when they are not. */
  suits?: 'near' | 'far';
  /** Does not turn to the player while it warns. */
  fixed?: boolean;
  /** Runs when the warning starts, to choose what it aims at. */
  aim?(w: World, e: Enemy, f: Fighter): void;
  /** The body during the warning. */
  warn?(w: World, e: Enemy, f: Fighter): void;
  /** The blow itself. Says when it is over. */
  run(w: World, e: Enemy, f: Fighter, rage: boolean): boolean;
}

export interface Boss {
  moves: Record<string, Move>;
  /** How it gets about between two moves. Those who walk need none. */
  roam?(w: World, e: Enemy, f: Fighter, speed: number): void;
}

/** Y of the ground, under every platform. */
export function floorOf(w: World): number {
  const { map } = w;
  const x = map.pxW / 2;
  let y = map.pxH - TILE;
  while (y > 0 && !map.solidAt(x, y + 1)) y -= TILE;
  while (y > 0 && map.solidAt(x, y + 1)) y -= TILE;
  return y + TILE;
}

/** Y below which there is air. */
export function roofOf(w: World): number {
  const x = w.map.pxW / 2;
  let y = 0;
  while (y < w.map.pxH && w.map.solidAt(x, y + 1)) y += TILE;
  return y;
}

/** The nearest x at which a body fits between the walls. */
export const inside = (w: World, e: { w: number }, x: number): number =>
  clamp(x, e.w / 2 + 2, w.map.pxW - e.w / 2 - 2);

export const atWall = (w: World, e: Enemy, dir: number): boolean =>
  e.wall === dir || (dir > 0 ? e.x + e.w / 2 >= w.map.pxW - 3 : e.x - e.w / 2 <= 3);

/** Flies toward a point, faster the farther it is. Counters the pull that walkers feel. */
export function flyTo(e: Enemy, x: number, y: number, speed: number, pull = 0): void {
  e.vx = approach(e.vx, clamp((x - e.x) * 0.09, -speed, speed), 0.35);
  e.vy = approach(e.vy, clamp((y - e.y) * 0.09, -speed, speed), 0.35 + pull) - pull;
  e.drop = 2;
}

/** The pull on everything that does not fly, as `stepEnemy` adds it after the brain. */
export const PULL = 0.4;

export const shot = (
  w: World,
  e: Enemy,
  kind: ShotKind,
  x: number,
  y: number,
  angle: number,
  speed: number,
  k: number,
  extra: Partial<Shot> = {},
): Shot =>
  w.shoot(
    kind,
    e.team,
    x,
    y,
    Math.cos(angle) * speed,
    Math.sin(angle) * speed,
    hitOf(e, k, 40, { source: 'shot' }),
    { r: 4, life: 170, ...extra },
  );

export const zone = (
  w: World,
  e: Enemy,
  kind: ZoneKind,
  x: number,
  y: number,
  width: number,
  height: number,
  k: number,
  extra: Partial<Zone> = {},
  hit: Partial<Hit> = {},
): Zone =>
  w.zone(kind, e.team, x, y, width, height, hitOf(e, k, 80, { source: 'zone', ...hit }), {
    delay: 30,
    life: 8,
    ...extra,
  });

export const sign = (e: Enemy, s: Pick<Sign, 'kind' | 'x' | 'y' | 'life'> & Partial<Sign>): Sign => {
  const made = { a: 0, t: 0, ...s };
  e.signs.push(made);
  return made;
};

/** Everything it has in the air of one kind. */
export const mine = (w: World, e: Enemy, kind: ShotKind): Shot[] =>
  w.shots.filter((s) => s.kind === kind && s.hit.attacker === e && !s.dead);

export const angleTo = (x: number, y: number, f: Fighter): number =>
  Math.atan2(f.y - f.h / 2 - y, f.x - x);

/** Where a player who keeps going will be. */
export const ahead = (w: World, f: Fighter, frames: number): number =>
  clamp(f.x + f.vx * frames, TILE, w.map.pxW - TILE);
