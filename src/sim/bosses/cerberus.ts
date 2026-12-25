import { blow, floorOf, shot, STOREY, wayOut, type Boss } from './kit';
import type { Enemy } from '../entities';
import { quake, swipe, warn } from '../foe';
import type { World } from '../world';
import { clamp, type Box } from '../../core/math';

const BITES = [46, 66, 88] as const;
/** Height of a jet of fire, and how fast it grows. */
const JET = { h: 32, speed: 16, again: 22 } as const;

/** The two jets of a breath: one for each storey but the one whose head keeps its jaws shut. */
export function jets(w: World, e: Enemy): Box[] {
  const floor = floorOf(w);
  const mouth = e.x + e.facing * 30;
  const wall = e.facing > 0 ? w.map.pxW - mouth : mouth;
  const long = Math.max(0, Math.min(wall, e.t * JET.speed));
  return [0, 1, 2]
    .filter((i) => i !== e.aimY)
    .map((i) => ({
      x: e.facing > 0 ? mouth : mouth - long,
      y: floor - i * STOREY - JET.h - 1,
      w: long,
      h: JET.h,
    }));
}

/** Three heads that never do the same thing at the same time. Watch the one that keeps still. */
export const cerberus: Boss = {
  moves: {
    bites: {
      wind: 28,
      suits: 'near',
      run(w, e, _f, rage) {
        const every = rage ? 11 : 14;
        const i = Math.floor((e.t - 1) / every);
        const t = (e.t - 1) % every;
        if (i > 2) return e.t > every * 3 + 4;
        if (t === 0) e.struck.clear();
        e.vx = t < 4 ? e.facing * 2.2 : e.vx * 0.7;
        if (t < 5) swipe(w, e, BITES[i], 40, i === 2 ? 1 : 0.6, i === 2 ? 45 : 75);
        return false;
      },
    },
    pounce: {
      wind: 24,
      suits: 'far',
      run(w, e, f, rage) {
        if (e.t === 1) {
          e.vy = -6.2;
          e.vx = clamp((f.x - e.x) / 32, -7.5, 7.5);
          e.grounded = false;
        }
        if (e.t < 6 || !e.grounded) return false;
        e.vx *= 0.6;
        swipe(w, e, 62, 40, 1.1, 50);
        if (e.t < 12) return false;
        if (!rage || e.aimY === 1) return true;
        warn(w, e);
        e.aimY = 1;
        return false;
      },
    },
    breath: {
      wind: 46,
      suits: 'far',
      aim(w, e, f) {
        e.aimY = wayOut(w, f);
      },
      run(w, e) {
        if (e.t % JET.again === 1) e.struck.clear();
        for (const box of jets(w, e)) blow(w, e, box, 0.55, 30);
        return e.t > 58;
      },
    },
    howl: {
      wind: 38,
      run(w, e, _f, rage) {
        if (e.t === 2 || (rage && e.t === 34))
          for (const dir of [1, -1]) {
            const x = dir > 0 ? 10 : w.map.pxW - 10;
            shot(w, e, 'wolf', x, floorOf(w) - 10, dir > 0 ? 0 : Math.PI, 3.5, 0.75, {
              r: 9,
              life: 190,
              ghost: true,
              pierce: true,
            });
          }
        return e.t > (rage ? 48 : 30);
      },
    },
    stamp: {
      wind: 30,
      suits: 'near',
      fixed: true,
      run(w, e, _f, rage) {
        const every = rage ? 16 : 20;
        const i = (e.t - 4) / every;
        if (Number.isInteger(i) && i >= 0 && i < 3) {
          e.struck.clear();
          swipe(w, e, 52, 34, 0.8, 70);
          quake(w, e, 0.65, 3.6, [[-1], [1], [1, -1]][i]);
        }
        return e.t > every * 3;
      },
    },
  },
};
