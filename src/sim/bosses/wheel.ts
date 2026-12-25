import { angleTo, atWall, beam, blow, floorOf, flyTo, inside, shot, sign, type Boss } from './kit';
import type { Enemy } from '../entities';
import { bodyHit } from '../foe';

const GAZE = { turn: 0.0145, again: 40 } as const;
const EYE = { life: 34, hold: 12, every: 13, far: 92 } as const;
const PLUMES = { n: 18, gap: 5, every: 15 } as const;

export const core = (e: Enemy): [number, number] => [e.x, e.y - e.h / 2];
export const looks = (e: Enemy): number => (e.phase === 2 ? 3 : 2);

/** It sees everything. Go round with its eyes, and do not look back when all of them open. */
export const wheel: Boss = {
  roam(w, e, f, speed) {
    const y = floorOf(w) - 34 + Math.sin(w.frame * 0.03) * 16;
    e.facing = f.x > e.x ? 1 : -1;
    flyTo(e, inside(w, e, f.x - e.facing * 70), y, speed);
  },
  moves: {
    gaze: {
      wind: 44,
      aim(w, e, f) {
        // The looks start on both sides of the player.
        e.aimY = w.rng.chance(0.5) ? 1 : -1;
        e.aimX = angleTo(w.map.pxW / 2, floorOf(w) - 110, f) + Math.PI / looks(e);
      },
      warn(w, e) {
        flyTo(e, w.map.pxW / 2, floorOf(w) - 80, 7);
      },
      run(w, e, _f, rage) {
        flyTo(e, w.map.pxW / 2, floorOf(w) - 80, 4);
        e.aimX += e.aimY * GAZE.turn * (rage ? 1.15 : 1);
        if (e.t % GAZE.again === 1) e.struck.clear();
        const n = looks(e);
        const [x, y] = core(e);
        for (let i = 0; i < n; i++) beam(w, e, x, y, e.aimX + (i / n) * Math.PI * 2, 0.55);
        return e.t > 150;
      },
    },
    roll: {
      wind: 32,
      suits: 'far',
      fixed: true,
      warn(w, e) {
        e.vx *= 0.8;
        flyTo(e, e.x, floorOf(w), 7);
      },
      run(w, e, _f, rage) {
        e.vx = e.facing * (rage ? 6.2 : 5.2);
        e.vy = 2;
        bodyHit(w, e, 1);
        if (!atWall(w, e, e.facing) && e.t < 130) return false;
        if (e.aimY === 1) return true;
        e.aimY = 1;
        e.t = 1;
        e.facing = e.facing > 0 ? -1 : 1;
        e.struck.clear();
        w.emit('land', e.x, e.y, { n: 9 });
        return false;
      },
    },
    watch: {
      wind: 34,
      run(w, e, f, rage) {
        const n = rage ? 7 : 5;
        const i = (e.t - 1) / EYE.every;
        if (Number.isInteger(i) && i < n) {
          const a = -Math.PI * (0.08 + 0.84 * w.rng.next());
          const x = f.x + Math.cos(a) * EYE.far;
          const y = f.y - 13 + Math.sin(a) * EYE.far;
          sign(e, { kind: 'eye', x: inside(w, { w: 16 }, x), y, life: EYE.life });
        }
        for (const s of e.signs) {
          if (s.kind !== 'eye') continue;
          const left = s.life - s.t;
          if (left >= EYE.hold) s.a = angleTo(s.x, s.y, f);
          if (left === 1) {
            shot(w, e, 'orb', s.x, s.y, s.a, 5.6, 0.6, { life: 90, ghost: true });
            w.emit('shoot', s.x, s.y, { tag: 'arrow' });
          }
        }
        return e.t > n * EYE.every + EYE.life;
      },
    },
    plumes: {
      wind: 30,
      run(w, e, f, rage) {
        const { n, gap, every } = PLUMES;
        const i = (e.t - 1) / every;
        if (Number.isInteger(i) && i < (rage ? 5 : 4)) {
          const [x, y] = core(e);
          if (i === 0) {
            e.aimX = Math.round((angleTo(x, y, f) / (Math.PI * 2)) * n) + n;
            e.aimY = w.rng.chance(0.5) ? 1 : -1;
          }
          const open = e.aimX + i * 2 * e.aimY - Math.floor(gap / 2);
          for (let j = 0; j < n; j++)
            if ((((j - open) % n) + n) % n >= gap)
              shot(w, e, 'feather', x, y, (j / n) * Math.PI * 2, 2.5, 0.55, {
                life: 190,
                ghost: true,
              });
          w.emit('shoot', x, y, { tag: 'arrow' });
        }
        return e.t > every * (rage ? 5 : 4);
      },
    },
    behold: {
      wind: 60,
      open: 50,
      run(w, e, f) {
        if (e.t === 1) {
          const all = { x: 0, y: 0, w: w.map.pxW, h: w.map.pxH };
          // Only those who look at it are burnt.
          blow(w, e, all, 1.1, 40, () => f.facing === (Math.sign(e.x - f.x) || 1));
          w.emit('explode', e.x, e.y - e.h / 2, { n: 60, tag: 'aegis' });
        }
        return e.t > 20;
      },
    },
  },
};
