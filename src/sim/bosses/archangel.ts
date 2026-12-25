import { angleTo, blow, floorOf, inside, roofOf, shot, sign, zone, type Boss } from './kit';
import type { Enemy } from '../entities';
import { bodyHit, go, quake } from '../foe';

const THRUSTS = [72, 72, 112] as const;
const FALL = { rise: 14, follow: 40, fall: 58, speed: 13 } as const;
/** The spear stands in the floor, bursts, and is called back. */
const SPEAR = { burst: 24, life: 40 } as const;
/** Close to him the wings pass over. */
export const WINGS = { from: 44, to: 200, h: 150 } as const;
const WRATH = { from: 114, step: 38, every: 15 } as const;

export const hand = (e: Enemy): [number, number] => [e.x + e.facing * 16, e.y - 36];

/** A helm with nobody in it. His reach is long, so the safest place is right in front of him. */
export const archangel: Boss = {
  moves: {
    thrusts: {
      wind: 26,
      suits: 'near',
      run(w, e, _f, rage) {
        const every = rage ? 14 : 18;
        const i = Math.floor((e.t - 1) / every);
        const t = (e.t - 1) % every;
        if (i > 2) return true;
        if (t === 0) e.struck.clear();
        e.vx = t < 6 ? e.facing * (i === 2 ? 4.6 : 3) : e.vx * 0.7;
        const far = THRUSTS[i];
        if (t < 6)
          blow(
            w,
            e,
            { x: e.facing > 0 ? e.x : e.x - far, y: e.y - 38, w: far, h: 20 },
            i === 2 ? 1.2 : 0.7,
            i === 2 ? 35 : 70,
          );
        return false;
      },
    },
    descent: {
      wind: 30,
      suits: 'far',
      run(w, e, f) {
        if (e.state === 'strike' && e.aimY === 0) {
          e.vy = -13;
          e.vx = 0;
          if (e.t < FALL.rise) return false;
          go(e, 'under');
          sign(e, { kind: 'mark', x: f.x, y: floorOf(w), life: FALL.fall });
          return false;
        }
        const mark = e.signs.find((s) => s.kind === 'mark');
        if (e.state === 'under') {
          e.vx = e.vy = 0;
          if (e.t < FALL.follow) e.aimX = inside(w, e, f.x);
          if (mark) mark.x = e.aimX;
          if (e.t < FALL.fall) return false;
          go(e, 'strike');
          e.aimY = 1;
          e.struck.clear();
          e.x = e.aimX;
          e.y = roofOf(w) + e.h + 2;
          e.vy = FALL.speed;
          e.grounded = false;
          return false;
        }
        e.vx = 0;
        e.vy = FALL.speed;
        e.drop = 2;
        bodyHit(w, e, 1.3);
        if (!e.grounded && e.t < 60) return false;
        quake(w, e, 0.6, 3.4);
        return true;
      },
    },
    javelin: {
      wind: 30,
      suits: 'far',
      run(w, e, f, rage) {
        const [x, y] = hand(e);
        if (e.t === 2) {
          const s = shot(w, e, 'spear', x, y, angleTo(x, y, f), 8, 1, { r: 6, life: 120 });
          s.end = (o) => {
            // Lost if someone turned it round.
            if (o.team !== e.team) return;
            sign(e, { kind: 'spear', x: o.x, y: o.y, a: Math.atan2(o.vy, o.vx), life: SPEAR.life });
          };
          w.emit('shoot', x, y, { tag: 'arrow' });
        }
        const stuck = e.signs.find((s) => s.kind === 'spear');
        if (stuck?.t === SPEAR.burst) {
          const n = rage ? 14 : 10;
          for (let i = 0; i < n; i++)
            shot(w, e, 'feather', stuck.x, stuck.y - 6, ((i + 0.5) / n) * Math.PI * 2, 2.8, 0.5, {
              life: 110,
              ghost: true,
            });
          w.emit('shoot', stuck.x, stuck.y, { tag: 'arrow' });
        }
        if (stuck?.t === SPEAR.life - 1) {
          const back = Math.atan2(y - stuck.y, x - stuck.x);
          const time = Math.ceil(Math.hypot(y - stuck.y, x - stuck.x) / 9);
          shot(w, e, 'spear', stuck.x, stuck.y, back, 9, 0.6, { r: 6, life: time, ghost: true });
          return true;
        }
        return e.t > 170;
      },
    },
    wings: {
      wind: 36,
      suits: 'far',
      fixed: true,
      run(w, e) {
        const { from, to, h } = WINGS;
        if (e.t < 9)
          for (const dir of [1, -1])
            blow(
              w,
              e,
              { x: dir > 0 ? e.x + from : e.x - to, y: e.y - h, w: to - from, h },
              1.1,
              40,
            );
        return e.t > 20;
      },
    },
    wrath: {
      wind: 40,
      when: (_w, e) => e.phase === 2,
      run(w, e, f) {
        const { from, step, every } = WRATH;
        if (e.t === 1) e.aimX = f.x;
        const i = (e.t - 1) / every;
        if (Number.isInteger(i) && i < 4) {
          // Pairs that fence the player in, then one in the middle.
          const out = from - i * step;
          for (const x of out > 0 ? [e.aimX - out, e.aimX + out] : [e.aimX])
            if (x > 4 && x < w.map.pxW - 4)
              zone(w, e, 'column', x, floorOf(w), 30, 190, 0.9, { delay: 24, life: 8 });
        }
        return e.t > every * 3 + 30;
      },
    },
  },
};
