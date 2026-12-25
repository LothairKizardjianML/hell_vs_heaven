import { angleTo, floorOf, mine, roofOf, shot, zone, type Boss } from './kit';
import { face, go, swipe } from '../foe';

const SWORDS = { n: 9, up: 156, first: 20, every: 7, near: 40 } as const;

/** A swordsman who gives every blow its turn. Never strike his blade while he waits behind it. */
export const justicar: Boss = {
  moves: {
    slash: {
      wind: 26,
      suits: 'far',
      run(w, e, f) {
        e.vx = e.facing * 6.2;
        swipe(w, e, 60, 50, 1, 45);
        if (e.wall === 0 && e.t <= 24) return false;
        if (e.aimY === 1) return true;
        // Cuts through twice, turning after the first pass.
        e.aimY = 1;
        e.struck.clear();
        face(e, f);
        e.t = 0;
        return false;
      },
    },
    pillars: {
      wind: 34,
      run(w, e, f, rage) {
        if (e.t % 12 === 1 && e.t < (rage ? 74 : 50)) {
          const x = f.x + f.vx * 16;
          zone(w, e, 'column', x, w.map.floorBelow(x, f.y - 4, 20) ?? e.y, 28, 170, 0.6);
        }
        return e.t > 80;
      },
    },
    fan: {
      wind: 30,
      suits: 'far',
      run(w, e, f, rage) {
        if (e.t % 14 === 1 && e.t < (rage ? 44 : 30)) {
          const a = angleTo(e.x, e.y - 34, f);
          for (let i = -2; i <= 2; i++)
            shot(w, e, 'feather', e.x, e.y - 34, a + i * 0.24, 3.6, 0.6, { life: 110 });
          w.emit('shoot', e.x, e.y - 34, { tag: 'arrow' });
        }
        return e.t > 50;
      },
    },
    riposte: {
      wind: 24,
      suits: 'near',
      run(_w, e) {
        if (e.state === 'strike') go(e, 'guard');
        e.vx *= 0.7;
        return e.t > 60;
      },
    },
    /** What follows when someone struck the blade he waited behind. */
    answer: {
      wind: 20,
      when: () => false,
      run(w, e) {
        if (e.t < 7) e.vx = e.facing * 6;
        if (e.t < 9) swipe(w, e, 78, 50, 1.3, 40);
        return e.t > 22;
      },
    },
    blades: {
      wind: 38,
      run(w, e, f, rage) {
        const { n, up, first, every, near } = SWORDS;
        const y = Math.max(roofOf(w) + 14, floorOf(w) - up);
        if (e.t === 1) {
          // They fall from the side away from the player, so that the row comes nearer.
          const dir = f.x > w.map.pxW / 2 ? 1 : -1;
          for (let i = 0; i < n; i++) {
            const x = w.map.pxW * ((dir > 0 ? i : n - 1 - i) + 0.5) * (1 / n);
            shot(w, e, 'sword', x, y, 0, 0, 0.8, { r: 7, life: 260, ghost: true });
          }
        }
        const pace = rage ? 5 : every;
        if (e.t >= first && (e.t - first) % pace === 0) {
          const s = mine(w, e, 'sword').find((o) => o.vy === 0);
          if (!s) return e.t > first + pace * n;
          if (Math.abs(f.x - s.x) < near) s.x = f.x;
          s.ghost = false;
          s.vy = 1.5;
          s.gravity = 0.42;
        }
        return false;
      },
    },
  },
};
