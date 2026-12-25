import { angleTo, atWall, floorOf, mine, shot, zone, type Boss } from './kit';
import { bodyHit, go } from '../foe';
import { approach } from '../../core/math';

const GRAZE = { every: 10, share: 0.008, nerve: 0.05, time: 120 } as const;
const SEALS = { n: 7, first: 30, every: 11 } as const;

/** A holy beast that knows only one way: forward. Let the wall stop it, and never let it graze. */
export const ram: Boss = {
  moves: {
    charge: {
      wind: 34,
      suits: 'far',
      open: 20,
      run(w, e, _f, rage) {
        e.vx = approach(e.vx, e.facing * (rage ? 7.4 : 6.6), 0.6);
        bodyHit(w, e, 1.2);
        if (!atWall(w, e, e.facing)) return e.t > 160;
        w.emit('slam', e.x + (e.facing * e.w) / 2, e.y - 20, { n: 8, dir: e.facing });
        if (rage && e.aimY === 0) {
          e.aimY = 1;
          e.t = 1;
          e.vx = 0;
          e.facing = e.facing > 0 ? -1 : 1;
          e.struck.clear();
          return false;
        }
        // Its horns are in the wall.
        e.vx = -e.facing * 1.5;
        e.vy = -2;
        go(e, 'stun');
        e.stun = 80;
        return false;
      },
    },
    rear: {
      wind: 34,
      suits: 'near',
      run(w, e, _f, rage) {
        const i = (e.t - 1) / (rage ? 5 : 6);
        if (e.t === 1) w.emit('land', e.x + e.facing * 20, e.y, { n: 12 });
        if (Number.isInteger(i) && i < 8)
          for (const dir of [1, -1]) {
            const x = e.x + dir * (40 + i * 34);
            if (x > 8 && x < w.map.pxW - 8)
              zone(w, e, 'column', x, floorOf(w), 26, 74, 0.8, { delay: 20, life: 8 });
          }
        return e.t > 50;
      },
    },
    halo: {
      wind: 32,
      when: (w, e) => mine(w, e, 'halo').length === 0,
      run(w, e, f) {
        if (e.t === 2) {
          const [x, y] = [e.x + e.facing * 26, e.y - 52];
          // Never flat, or it would only go to and fro.
          const a = angleTo(x, y, f);
          const s = shot(w, e, 'halo', x, y, a, 3.3, 0.7, { r: 11, life: 300, pierce: true });
          s.again = 60;
          s.bounces = true;
          if (Math.abs(s.vy) < 1.3) s.vy = 1.3 * (Math.sign(s.vy) || 1);
          w.emit('shoot', x, y, { tag: 'arrow' });
        }
        return e.t > 40;
      },
    },
    seals: {
      wind: 40,
      run(w, e, _f, rage) {
        const { n, first, every } = SEALS;
        const pace = rage ? 8 : every;
        if (e.t === 1) {
          const wide = w.map.pxW / n;
          const left = w.rng.chance(0.5);
          for (let i = 0; i < n; i++)
            zone(w, e, 'column', wide * (i + 0.5), floorOf(w), wide - 4, 120, 0.9, {
              delay: first + (left ? i : n - 1 - i) * pace,
              life: 10,
            });
        }
        return e.t > first + n * pace;
      },
    },
    graze: {
      wind: 24,
      open: 44,
      suits: 'far',
      when: (_w, e) => e.hp < e.maxHp * 0.7,
      run(w, e) {
        if (e.t === 1) e.aimX = e.hp;
        // Hurt enough, it gives up.
        if (e.hp < e.aimX - e.maxHp * GRAZE.nerve) return true;
        if (e.t % GRAZE.every === 0) {
          const n = Math.min(e.maxHp - e.hp, e.maxHp * GRAZE.share);
          e.hp += n;
          e.aimX += n;
          w.emit('heal', e.x, e.y - e.h, { n, id: e.id });
        }
        return e.t > GRAZE.time;
      },
    },
  },
};
