import {
  ahead,
  beam,
  blow,
  floorOf,
  flyTo,
  inside,
  PULL,
  shot,
  sign,
  zone,
  type Boss,
} from './kit';
import type { Enemy } from '../entities';
import { bodyHit, go, quake } from '../foe';
import type { World } from '../world';
import { approach } from '../../core/math';

/** Where the fire comes out, ahead of the body and above the floor. */
export const JAWS = { out: 62, up: 60 } as const;
/** The fire turns from the floor before him up to the ceiling, in degrees. */
const SWEEP = { from: 42, to: -62, time: 64 } as const;
const LUMP = { rise: 5.2, fall: 0.16, time: 75 } as const;
const DIG = { follow: 56, up: 84 } as const;

export const jaws = (e: Enemy): [number, number] => [e.x + e.facing * JAWS.out, e.y - JAWS.up];
/** Angle of the fire of a sweep, in radians. */
export const sweepAngle = (e: Enemy): number => {
  const a = (e.aimX * Math.PI) / 180;
  return e.facing > 0 ? a : Math.PI - a;
};

const pool = (w: World, e: Enemy, x: number, width: number, life: number, delay: number): void => {
  zone(w, e, 'fire', x, floorOf(w), width, 20, 0.35, { delay, life, every: 34 });
};

/** Too large to dodge from afar. Under his chin and behind his tail is where he cannot see you. */
export const dragon: Boss = {
  moves: {
    sweep: {
      wind: 44,
      suits: 'far',
      aim(_w, e) {
        e.aimX = SWEEP.from;
      },
      run(w, e, _f, rage) {
        const time = SWEEP.time * (rage ? 0.8 : 1);
        e.aimX = SWEEP.from + (SWEEP.to - SWEEP.from) * Math.min(1, e.t / time);
        const [x, y] = jaws(e);
        beam(w, e, x, y, sweepAngle(e), 1, { half: 8 });
        return e.t > time;
      },
    },
    tail: {
      wind: 30,
      suits: 'near',
      fixed: true,
      run(w, e) {
        // First behind him, then round to the front.
        const dir = e.t < 13 ? -e.facing : e.facing;
        if (e.t === 13) e.struck.clear();
        const far = 128;
        if (e.t < 9 || (e.t >= 13 && e.t < 21))
          blow(w, e, { x: dir > 0 ? e.x : e.x - far, y: e.y - 22, w: far, h: 22 }, 1, 60);
        return e.t > 30;
      },
    },
    flight: {
      wind: 40,
      fixed: true,
      aim(w, e) {
        const mid = w.map.pxW / 2;
        e.aimX = inside(w, e, e.x < mid ? w.map.pxW : 0);
      },
      run(w, e, _f, rage) {
        const floor = floorOf(w);
        e.facing = e.aimX > e.x ? 1 : -1;
        const left = Math.abs(e.aimX - e.x);
        if (e.aimY === 0) {
          flyTo(e, e.t < 24 ? e.x : e.aimX, floor - 112, e.t < 24 ? 4.5 : 5.4, PULL);
          if (e.t > 24 && e.t % 8 === 0 && left > 40) pool(w, e, e.x, 40, rage ? 100 : 60, 26);
          if ((left > 14 || e.t < 24) && e.t < 190) return false;
          e.aimY = 1;
          e.vy = 3;
          e.grounded = false;
        }
        e.vx = approach(e.vx, 0, 0.6);
        bodyHit(w, e, 1.2);
        if (!e.grounded && e.t < 260) return false;
        quake(w, e, 0.7, 3.2);
        return true;
      },
    },
    lunge: {
      wind: 26,
      suits: 'near',
      run(w, e) {
        const far = 52 + 100 * Math.min(1, e.t / 4);
        if (e.t < 10)
          blow(w, e, { x: e.facing > 0 ? e.x : e.x - far, y: e.y - 44, w: far, h: 32 }, 1.2, 35);
        return e.t > 22;
      },
    },
    magma: {
      wind: 34,
      suits: 'far',
      run(w, e, f, rage) {
        const n = rage ? 4 : 3;
        const i = (e.t - 2) / 10;
        if (Number.isInteger(i) && i >= 0 && i < n) {
          const [x, y] = jaws(e);
          const to = ahead(w, f, 30) + (i - 1) * 46;
          const s = shot(w, e, 'magma', x, y, 0, 0, 0.8, { r: 7, life: 200, gravity: LUMP.fall });
          s.vx = (to - x) / LUMP.time;
          s.vy = -LUMP.rise;
          s.end = (o) => pool(w, e, o.x, 46, 130, 8);
          w.emit('shoot', x, y, { tag: 'fire' });
        }
        return e.t > n * 10 + 10;
      },
    },
    bury: {
      wind: 34,
      when: (_w, e) => e.phase === 2,
      run(w, e, f) {
        if (e.state === 'strike' && e.aimY === 0) {
          w.emit('land', e.x, e.y, { n: 16 });
          go(e, 'under');
          return false;
        }
        if (e.state === 'under') {
          e.vx = e.vy = 0;
          if (e.t < DIG.follow) e.x = approach(e.x, inside(w, e, f.x), 3.4);
          else if (e.t === DIG.follow)
            sign(e, { kind: 'mark', x: e.x, y: floorOf(w), life: DIG.up - DIG.follow });
          if (e.t < DIG.up) return false;
          go(e, 'strike');
          e.aimY = 1;
          e.struck.clear();
          e.y = floorOf(w);
          e.vy = -6.4;
          e.grounded = false;
          w.emit('explode', e.x, e.y, { n: 40, tag: 'rage' });
          for (let i = 0; i < 6; i++)
            shot(w, e, 'rock', e.x, e.y - 30, -Math.PI / 2 + (i - 2.5) * 0.32, 5, 0.6, {
              life: 150,
              gravity: 0.13,
            });
          return false;
        }
        bodyHit(w, e, 1.3);
        return e.t > 8 && e.grounded;
      },
    },
  },
};
