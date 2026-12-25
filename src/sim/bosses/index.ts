import { archangel } from './archangel';
import { cerberus } from './cerberus';
import { dragon } from './dragon';
import { gargoyle } from './gargoyle';
import { justicar } from './justicar';
import type { Boss } from './kit';
import { moloch } from './moloch';
import { ram } from './ram';
import { seraphine } from './seraphine';
import { vexa } from './vexa';
import { wheel } from './wheel';
import { groundAhead } from '../body';
import type { Enemy, Fighter } from '../entities';
import { face, go, warn } from '../foe';
import type { World } from '../world';
import { bossOf, type BossId } from '../../content/bosses';
import { approach } from '../../core/math';

/** How every boss fights. No move belongs to two of them. */
export const LORE: Record<BossId, Boss> = {
  moloch,
  vexa,
  cerberus,
  gargoyle,
  dragon,
  justicar,
  seraphine,
  wheel,
  ram,
  archangel,
};

/** Speed of everything in the second half of a fight, as a share of the frames it takes. */
const QUICK = 0.75;
/** No warning is shorter than this, however angry the boss. */
const LEAST_WARNING = 20;
/** Frames it stands open after a blow, and those before the next warning. */
const OPEN = 34;
const REST = 34;
const NEAR = 80;

/** The second half of a boss fight: everything comes faster, and some moves do more. */
export function enrage(w: World, e: Enemy): void {
  if (e.phase === 2) return;
  e.phase = 2;
  w.emit('explode', e.x, e.y - e.h / 2, { n: 60, tag: e.faction === 'hell' ? 'rage' : 'aegis' });
}

export function stepSigns(e: Enemy): void {
  for (const s of e.signs) s.t++;
  e.signs = e.signs.filter((s) => s.t < s.life);
}

const busy = (e: Enemy): boolean =>
  e.state === 'windup' || e.state === 'strike' || e.state === 'under' || e.state === 'guard';

/** Two bosses take turns, so there is never more than one attack to read. */
const waits = (w: World, e: Enemy): boolean =>
  w.enemies.some((o) => o !== e && o.kind === 'boss' && !o.dead && busy(o));

function walk(w: World, e: Enemy, f: Fighter, speed: number): void {
  face(e, f);
  const stop = e.grounded && !groundAhead(w.map, e, e.facing);
  e.vx = approach(e.vx, stop ? 0 : e.facing * speed, 0.2);
}

export const warning = (wind: number, rage: boolean): number =>
  Math.max(LEAST_WARNING, Math.round(wind * (rage ? QUICK : 1)));

function choose(w: World, e: Enemy, f: Fighter, moves: Boss['moves']): string {
  const near = Math.abs(f.x - e.x) < NEAR + e.w / 2 - 17;
  const can = Object.keys(moves).filter(
    (id) => id !== e.pattern && (moves[id].when?.(w, e, f) ?? true),
  );
  const good = can.filter(
    (id) => ((moves[id].suits ?? 'near') === 'near') === near || !moves[id].suits,
  );
  return w.rng.pick(good.length ? good : can);
}

export function bossBrain(w: World, e: Enemy, f: Fighter): void {
  if (e.hp < e.maxHp / 2) enrage(w, e);
  // Too heavy for the platforms, or a leap would end on one of them.
  e.drop = 2;
  const { moves, roam } = LORE[bossOf(e).id];
  const rage = e.phase === 2;
  const quick = rage ? QUICK : 1;

  if (e.state === 'roam') {
    (roam ?? walk)(w, e, f, bossOf(e).speed / quick);
    if (e.rest > 0 || f.state === 'dead' || waits(w, e)) return;
    e.pattern = choose(w, e, f, moves);
    e.aimX = f.x;
    e.aimY = 0;
    face(e, f);
    moves[e.pattern].aim?.(w, e, f);
    warn(w, e);
    return;
  }

  const m = moves[e.pattern];
  if (!m) return go(e, 'roam');

  if (e.state === 'windup') {
    if (!bossOf(e).flies) e.vx *= 0.8;
    else if (!m.warn) {
      e.vx *= 0.8;
      e.vy *= 0.8;
    }
    if (!m.fixed) face(e, f);
    m.warn?.(w, e, f);
    if (e.t >= warning(m.wind, rage)) {
      e.struck.clear();
      go(e, 'strike');
    }
    return;
  }

  if (e.state === 'recover') {
    e.vx *= 0.85;
    if (bossOf(e).flies) e.vy *= 0.85;
    if (e.t > (m.open ?? OPEN) * quick) {
      go(e, 'roam');
      e.rest = Math.round(REST * quick);
    }
    return;
  }

  if (m.run(w, e, f, rage) && !e.dead) go(e, 'recover');
}
