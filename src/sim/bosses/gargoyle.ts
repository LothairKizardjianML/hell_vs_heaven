import { ahead, atWall, floorOf, flyTo, inside, ledgesOf, roofOf, shot, type Boss } from './kit';
import { bodyHit, face, quake } from '../foe';
import { TILE } from '../tilemap';
import { clamp } from '../../core/math';

/** On its perch it is stone from this frame until the next one. */
export const STONE = { from: 60, to: 150, plate: 0.09 } as const;

/** Stone that flies. Crack it on its perch, or strike it while its claws are stuck in the floor. */
export const gargoyle: Boss = {
  roam(w, e, f, speed) {
    // Thrown off its perch, it is flesh again.
    if (e.pattern === 'perch' && !e.traits.includes('plated')) e.plate = 0;
    face(e, f);
    const side = e.x < f.x ? -1 : 1;
    const y = floorOf(w) - 62 + Math.sin(w.frame * 0.05) * 14;
    flyTo(e, inside(w, e, f.x + side * 84), y, speed * 1.3);
  },
  moves: {
    perch: {
      wind: 20,
      open: 20,
      when: (w) => ledgesOf(w).length > 0,
      aim(w, e) {
        const far = (l: { x: number }): number => Math.abs(l.x - e.x);
        const spot = ledgesOf(w).sort((a, b) => far(a) - far(b))[0];
        e.aimX = spot.x;
        e.aimY = spot.y;
      },
      warn(_w, e) {
        flyTo(e, e.aimX, e.aimY - 20, 6);
      },
      run(w, e, _f, rage) {
        if (e.t < STONE.from) {
          flyTo(e, e.aimX, e.aimY, 6);
          const there = Math.hypot(e.x - e.aimX, e.y - e.aimY) < 5;
          if (!there && e.t < STONE.from - 1) return false;
          e.t = STONE.from;
          e.plate = e.maxHp * STONE.plate;
          w.emit('land', e.x, e.y, { n: 8 });
        }
        e.vx = e.vy = 0;
        if (e.t < STONE.to) return false;
        // Nobody cracked it, so it comes out by itself.
        e.plate = 0;
        const n = rage ? 16 : 12;
        for (let i = 0; i < n; i++)
          shot(w, e, 'rock', e.x, e.y - 20, (i / n) * Math.PI * 2, 3.4, 0.7, {
            life: 90,
            ghost: true,
            gravity: 0.05,
          });
        w.emit('shatter', e.x, e.y - 20, { id: e.id, tag: e.faction });
        return true;
      },
    },
    plunge: {
      wind: 34,
      open: 60,
      warn(w, e, f) {
        // It follows the player up to the last frames, then holds still.
        if (e.t < 22) e.aimX = inside(w, e, f.x);
        flyTo(e, e.aimX, roofOf(w) + e.h + 34, 7);
      },
      run(w, e) {
        e.vx = 0;
        e.vy = 9.5;
        bodyHit(w, e, 1.2);
        if (!e.grounded && e.t < 60) return false;
        e.vy = 0;
        quake(w, e, 0.55, 2.8);
        return true;
      },
    },
    rubble: {
      wind: 30,
      warn(w, e) {
        flyTo(e, e.x, roofOf(w) + e.h + 8, 6);
      },
      run(w, e, f, rage) {
        const mid = w.map.pxW / 2;
        const x = mid + Math.sin(e.t * 0.05) * (mid - 80);
        flyTo(e, x, roofOf(w) + e.h + 8, 5.5);
        if (e.t % (rage ? 7 : 9) === 1 && e.t < 74) {
          const at = clamp(ahead(w, f, 22) + w.rng.range(-70, 70), TILE, w.map.pxW - TILE);
          shot(w, e, 'rock', at, roofOf(w) + 8, Math.PI / 2, 0.4, 0.65, {
            r: 7,
            life: 160,
            gravity: 0.11,
          });
        }
        return e.t > 80;
      },
    },
    swoop: {
      wind: 30,
      fixed: true,
      warn(w, e) {
        flyTo(e, inside(w, e, e.x - e.facing * 40), floorOf(w) - 6, 5);
      },
      run(w, e, _f, rage) {
        e.vx = e.facing * 6.6;
        e.vy = clamp((floorOf(w) - 5 - e.y) * 0.2, -4, 4);
        bodyHit(w, e, 1);
        if (!atWall(w, e, e.facing) && e.t < 110) return false;
        if (!rage || e.aimY === 1) return true;
        e.aimY = 1;
        e.t = 1;
        e.struck.clear();
        e.facing = e.facing > 0 ? -1 : 1;
        return false;
      },
    },
    gale: {
      wind: 30,
      suits: 'near',
      run(w, e, f, rage) {
        e.vx *= 0.8;
        e.vy *= 0.8;
        const near = (f.x - e.x) * e.facing > 0;
        if (near && f.state !== 'dead' && f.invuln <= 0) f.vx += e.facing * 0.42;
        if (e.t % (rage ? 6 : 9) === 1) {
          const y = clamp(f.y - 13 + w.rng.range(-26, 26), 0, floorOf(w) - 6);
          shot(w, e, 'rock', e.x, e.y - 20, Math.atan2(y - e.y + 20, 130 * e.facing), 4.6, 0.5, {
            life: 130,
          });
        }
        return e.t > 50;
      },
    },
  },
};
