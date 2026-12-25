import type { Entity, Fighter, Hit, Zone } from '../entities';
import type { World } from '../world';
import { B } from '../../core/buttons';
import { DEG } from '../../core/math';

/** What a spell does. `rank` is that of the spell when it was cast. */
export interface Cast {
  /** Runs once, on the cast frame. */
  fire?(w: World, f: Fighter, rank: number): void;
  /** Runs each frame after the cast. Returns true while it controls movement. */
  during?(w: World, f: Fighter, rank: number): boolean;
  /** Runs each frame that the button is held, for spells with a `hold`. `n` counts from 1. */
  channel?(w: World, f: Fighter, rank: number, n: number): void;
  /** Runs when the button is let go, or when the breath runs out. */
  release?(w: World, f: Fighter, rank: number, n: number): void;
  /** Runs on a second press. Returns false if there was nothing to do. */
  again?(w: World, f: Fighter, rank: number): boolean;
  /** Whether the second press is there from the first rank on. */
  againFrom?: number;
  /** Runs when someone strikes whoever stands there with this spell. Returns true if it took the blow. */
  bared?(w: World, f: Fighter, rank: number, by: Entity | null, hit: Hit): boolean;
}

export const elementOf = (f: Fighter): 'fire' | 'holy' => (f.faction === 'hell' ? 'fire' : 'holy');

/** A blow dealt by a spell. */
export const hit = (
  f: Fighter,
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
  source: 'skill',
  element: elementOf(f),
  attacker: f,
  ...extra,
});

/** Damage without a stagger, for what strikes over and over. */
export const sear = (f: Fighter, dmg: number, extra: Partial<Hit> = {}): Hit =>
  hit(f, dmg, 80, 0, 0, { soft: true, source: 'zone', ...extra });

/** Points a shot at the held direction, or straight ahead. Degrees, up is positive. */
export function aim(f: Fighter): number {
  const y = (f.input & B.Up ? 1 : 0) - (f.input & B.Down && !f.grounded ? 1 : 0);
  const x = f.input & (B.Left | B.Right) ? 1 : 0;
  return y === 0 ? 0 : x ? y * 40 : y * 78;
}

/** Fires `n` shots in a fan around the aimed angle. */
export function fan(
  f: Fighter,
  n: number,
  spread: number,
  each: (vx: number, vy: number) => void,
): void {
  const a = aim(f);
  for (let i = 0; i < n; i++) {
    const deg = a + (i - (n - 1) / 2) * spread;
    each(Math.cos(deg * DEG) * f.facing, -Math.sin(deg * DEG));
  }
}

/** Where a spell from the sky should land: on foes first, else ahead. */
export function skyTargets(w: World, f: Fighter, n: number): { x: number; y: number }[] {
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

/**
 * Leaves the ground burning where something fiery came down. Fire on fire does not burn twice as
 * hot: it only lasts longer.
 */
export function ablaze(
  w: World,
  f: Fighter,
  at: { x: number; y: number },
  width: number,
  life: number,
  dmg = 2.4,
): Zone | null {
  const y = w.map.floorBelow(at.x, at.y - 8, 4);
  if (y === null) return null;
  const old = w.zones.find(
    (z) =>
      z.kind === 'fire' &&
      z.team === f.team &&
      Math.abs(z.y - y) < 8 &&
      Math.abs(z.x - at.x) < (z.w + width) / 3,
  );
  if (old) {
    const [l, r] = [
      Math.min(old.x - old.w / 2, at.x - width / 2),
      Math.max(old.x + old.w / 2, at.x + width / 2),
    ];
    old.x = (l + r) / 2;
    old.w = r - l;
    old.life = Math.max(old.life, old.age + life);
    old.hit.dmg = Math.max(old.hit.dmg, dmg);
    return old;
  }
  return w.zone('fire', f.team, at.x, y, width, 16, sear(f, dmg, { burns: true }), {
    life,
    every: 24,
  });
}

/** The floor right under a point, if there is one to set something down on. */
export const floorAt = (w: World, x: number, y: number, deep = 12): number | null =>
  w.map.solidAt(x, y - 10) ? null : w.map.floorBelow(x, y - 10, deep);

/** Spot ahead of a fighter with a floor, stepping back toward them past walls and edges. */
export function footing(
  w: World,
  f: Fighter,
  ahead: number,
  deep = 6,
): { x: number; y: number } | null {
  for (let d = ahead; d > -12; d -= 8) {
    const x = f.x + f.facing * d;
    const y = floorAt(w, x, f.y, deep);
    if (y !== null) return { x, y };
  }
  return null;
}

/** Foes within reach of a point, nearest first. */
export const around = (w: World, team: number, x: number, y: number, r: number): Entity[] =>
  [...w.foes(team)]
    .map((e) => ({ e, d: Math.hypot(e.x - x, e.y - e.h / 2 - y) }))
    .filter((o) => o.d < r)
    .sort((a, b) => a.d - b.d)
    .map((o) => o.e);

export const midY = (t: { y: number; h: number }): number => t.y - t.h / 2;

/** Speeds that send something from one point to another. */
export function toward(
  x: number,
  y: number,
  to: { x: number; y: number },
  speed: number,
): [number, number] {
  const [dx, dy] = [to.x - x, to.y - y];
  const d = Math.hypot(dx, dy) || 1;
  return [(dx / d) * speed, (dy / d) * speed];
}
