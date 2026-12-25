import { floorOf, shot, zone, type Boss } from './kit';
import { bodyHit, newEnemy, quake, swipe } from '../foe';
import { TILE } from '../tilemap';
import { clamp } from '../../core/math';

/** Two steps from him, where the rows of fire stop. */
const SAFE = 52;
const ROW = { every: 7, step: 30 } as const;

/** Weight and iron. Keep off the ground when he strikes it, and stand by him when the gate shuts. */
export const moloch: Boss = {
  moves: {
    slam: {
      wind: 40,
      suits: 'near',
      run(w, e, _f, rage) {
        if (e.t < 8) swipe(w, e, 70, 60, 1.2, 50);
        if (e.t === 3) quake(w, e, 0.7, rage ? 4.2 : 3.2);
        if (rage && e.t === 20) quake(w, e, 0.7, 2.6);
        return e.t > 26;
      },
    },
    leap: {
      wind: 26,
      run(w, e, f) {
        if (e.t === 1) {
          e.vy = -9.5;
          e.vx = clamp((f.x - e.x) / 46, -5, 5);
          e.grounded = false;
        }
        if (e.t > 6) bodyHit(w, e, 1);
        if (e.t <= 6 || !e.grounded) return false;
        e.vx = 0;
        quake(w, e, 0.7, 3.6);
        return true;
      },
    },
    ring: {
      wind: 36,
      run(w, e, _f, rage) {
        if (e.t === 2 || (rage && e.t === 26)) {
          const n = rage ? 14 : 10;
          const off = e.t === 2 ? 0 : 0.5;
          for (let i = 0; i < n; i++)
            shot(w, e, 'orb', e.x, e.y - 34, ((i + off) / n) * Math.PI * 2, 2.6, 0.7, {
              r: 5,
              life: 150,
              ghost: true,
            });
          w.emit('shoot', e.x, e.y - 34, { tag: 'fire' });
        }
        return e.t > 40;
      },
    },
    call: {
      wind: 40,
      when: (w) => w.enemies.length < 3,
      run(w, e) {
        if (e.t === 2)
          for (const dir of [1, -1]) {
            const x = clamp(e.x + dir * 70, 2 * TILE, w.map.pxW - 2 * TILE);
            const kind = dir > 0 ? 'grunt' : 'flyer';
            w.enemies.push(newEnemy(w, kind, e.faction, x, e.y - 30, 1 + e.maxHp / 400));
            w.emit('spawn', x, e.y - 20, { tag: e.faction });
          }
        return e.t > 24;
      },
    },
    gate: {
      wind: 44,
      fixed: true,
      run(w, e) {
        const i = (e.t - 1) / ROW.every;
        if (!Number.isInteger(i)) return false;
        const y = floorOf(w);
        const left = 16 + i * ROW.step;
        const right = w.map.pxW - left;
        const open = { delay: 24, life: 9 };
        if (left < e.x - SAFE) zone(w, e, 'pillar', left, y, 30, 96, 0.8, open);
        if (right > e.x + SAFE) zone(w, e, 'pillar', right, y, 30, 96, 0.8, open);
        return left >= e.x - SAFE && right <= e.x + SAFE;
      },
    },
  },
};
