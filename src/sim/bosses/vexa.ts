import { ahead, angleTo, floorOf, mine, shot, zone, type Boss } from './kit';
import type { Enemy, Fighter } from '../entities';
import { swipe, warn } from '../foe';
import { TILE } from '../tilemap';
import type { World } from '../world';
import { clamp } from '../../core/math';

/** Frame of the warning on which a blink moves her. */
const BLINK_AT = 14;

/** Vanishes and turns up behind the player, still raising her blade. */
function blinkBehind(w: World, e: Enemy, f: Fighter): void {
  w.emit('spawn', e.x, e.y - e.h / 2, { tag: e.faction });
  const edge = 2 * TILE + e.w / 2;
  let x = f.x - f.facing * 52;
  if (x < edge || x > w.map.pxW - edge) x = f.x + f.facing * 52;
  e.x = clamp(x, edge, w.map.pxW - edge);
  w.emit('spawn', e.x, e.y - e.h / 2, { tag: e.faction });
}

/** Strikes the whole floor except for one gap within reach of the player. */
function rain(w: World, e: Enemy, f: Fighter): void {
  const step = 34;
  const side = w.rng.chance(0.5) ? 1 : -1;
  const far = f.x + side * w.rng.range(40, 100);
  const inside = far > 60 && far < w.map.pxW - 60;
  const gap = inside ? far : f.x - side * 70;
  const y = floorOf(w);
  for (let x = step; x < w.map.pxW; x += step)
    if (Math.abs(x - gap) >= step * 1.25)
      zone(w, e, 'pillar', x, y, 30, 96, 0.75, { delay: 52, life: 10 });
}

const LIGHTS = { n: 6, r: 44, first: 22, every: 12, speed: 3.7 } as const;

/** Never where she was. Everything she sends has a gap or a pause in it. */
export const vexa: Boss = {
  moves: {
    blink: {
      wind: 40,
      suits: 'far',
      warn(w, e, f) {
        if (e.t === BLINK_AT) blinkBehind(w, e, f);
      },
      run(w, e, _f, rage) {
        if (e.t === 1) e.vx = e.facing * 3;
        if (e.t < 8) swipe(w, e, 62, 54, 1.1, 50);
        // Angry, she does it again at once. The warning is short, but what comes is known.
        if (e.t > 16 && rage && e.aimY === 0) {
          warn(w, e);
          e.aimY = 1;
          e.t = BLINK_AT - 5;
          return false;
        }
        return e.t > 22;
      },
    },
    rain: {
      wind: 34,
      run(w, e, f, rage) {
        if (e.t === 1 || (rage && e.t === 46)) rain(w, e, f);
        return e.t > (rage ? 104 : 62);
      },
    },
    threads: {
      wind: 36,
      run(w, e, f, rage) {
        if (e.t % (rage ? 7 : 10) === 1 && e.t < 62)
          zone(w, e, 'pillar', ahead(w, f, 14) + w.rng.range(-8, 8), floorOf(w), 14, 210, 0.6, {
            delay: 32,
            life: 14,
          });
        return e.t > 70;
      },
    },
    mourners: {
      wind: 34,
      run(w, e, f, rage) {
        const { n, r, first, every, speed } = LIGHTS;
        const [cx, cy] = [e.x, e.y - e.h / 2 - 4];
        if (e.t === 1)
          for (let i = 0; i < n; i++)
            shot(w, e, 'orb', cx, cy, 0, 0, 0.6, { r: 5, life: 240, ghost: true });
        const waiting = mine(w, e, 'orb').filter((s) => s.vx === 0 && s.vy === 0);
        waiting.forEach((s, i) => {
          const a = e.t * 0.09 + (i / n) * Math.PI * 2;
          const out = r * Math.min(1, e.t / 14);
          s.x = cx + Math.cos(a) * out;
          s.y = cy + Math.sin(a) * out * 0.7;
        });
        if (e.t >= first && (e.t - first) % (rage ? 8 : every) === 0 && waiting.length) {
          const s = waiting[0];
          const a = angleTo(s.x, s.y, f);
          s.vx = Math.cos(a) * speed;
          s.vy = Math.sin(a) * speed;
          w.emit('shoot', s.x, s.y, { tag: 'fire' });
        }
        return e.t > first && waiting.length === 0;
      },
    },
  },
};
