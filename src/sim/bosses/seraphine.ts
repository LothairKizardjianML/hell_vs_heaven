import {
  angleTo,
  beam,
  floorOf,
  flyTo,
  PULL,
  roofOf,
  shot,
  sign,
  STOREY,
  wayOut,
  type Boss,
} from './kit';
import { TILE } from '../tilemap';

/** Lines of the stave, one for each storey and one above, and the gap between two columns. */
export const STAVE = { lines: 4, low: 13, every: 16, columns: 6 } as const;
/** An echo aims for some frames, holds that line, then sings. Counted back from its end. */
export const ECHO = { hold: 34, sing: 12, first: 44, every: 28 } as const;

/** Her songs fill the room, and every one of them leaves one place silent. */
export const seraphine: Boss = {
  moves: {
    spiral: {
      wind: 32,
      run(w, e, _f, rage) {
        if (e.t % 6 === 1 && e.t < 74) {
          const arms = rage ? 4 : 3;
          for (let i = 0; i < arms; i++) {
            const a = (i / arms) * Math.PI * 2 + e.t * 0.045 * e.facing;
            shot(w, e, 'feather', e.x, e.y - 34, a, 2.3, 0.5, { ghost: true });
          }
          if (e.t % 18 === 1) w.emit('shoot', e.x, e.y - 34, { tag: 'arrow' });
        }
        return e.t > 84;
      },
    },
    hymn: {
      wind: 38,
      aim(w, e, f) {
        e.aimY = wayOut(w, f);
      },
      run(w, e, _f, rage) {
        const { lines, low, every, columns } = STAVE;
        if (e.t % every === 1 && e.t < every * columns) {
          // The stave is read from the side she stands on.
          const dir = e.x < w.map.pxW / 2 ? 1 : -1;
          for (let i = 0; i < lines; i++)
            if (i !== e.aimY)
              shot(
                w,
                e,
                'note',
                dir > 0 ? 4 : w.map.pxW - 4,
                floorOf(w) - low - i * STOREY,
                dir > 0 ? 0 : Math.PI,
                rage ? 3.6 : 2.9,
                0.55,
                { r: 5, life: 230, ghost: true },
              );
          w.emit('shoot', e.x, e.y - 34, { tag: 'arrow' });
        }
        return e.t > every * columns;
      },
    },
    chorus: {
      wind: 36,
      run(w, e, f, rage) {
        const { hold, sing, first, every } = ECHO;
        const pace = rage ? 20 : every;
        if (e.t === 1) {
          const y = floorOf(w);
          const wide = w.map.pxW;
          const spots = [
            [wide * 0.12, y - 40],
            [wide * 0.88, y - 40],
            [wide * 0.5, Math.max(roofOf(w) + 24, y - 150)],
          ];
          w.rng
            .shuffle(spots)
            .forEach(([x, at], i) => sign(e, { kind: 'echo', x, y: at, life: first + i * pace }));
        }
        for (const s of e.signs) {
          if (s.kind !== 'echo') continue;
          const left = s.life - s.t;
          if (left >= hold - 14) s.a = angleTo(s.x, s.y, f);
          if (left === sing) {
            e.struck.clear();
            w.emit('shoot', s.x, s.y, { tag: 'arrow' });
          }
          if (left <= sing) beam(w, e, s.x, s.y, s.a, 0.8);
        }
        return e.t > first + pace * 2;
      },
    },
    lament: {
      wind: 36,
      run(w, e, _f, rage) {
        if (e.t < 90) {
          flyTo(e, e.x, floorOf(w) - 108, 3, PULL);
          if (e.t % (rage ? 5 : 7) === 1 && e.t > 10)
            shot(
              w,
              e,
              'feather',
              w.rng.range(TILE * 2, w.map.pxW - TILE * 2),
              roofOf(w) + 6,
              Math.PI / 2 + w.rng.range(-0.3, 0.3),
              1.9,
              0.6,
              { life: 260, blast: 18 },
            );
          return false;
        }
        return e.grounded || e.t > 170;
      },
    },
  },
};
