import { describe, expect, it } from 'vitest';
import { MOVES, WEAPON_CLASSES } from '../src/content/weapons';
import { DEG } from '../src/core/math';
import { PIVOT, swingTouches } from '../src/sim/swing';

const dot = (x: number, y: number) => ({ x: x - 0.5, y: y - 0.5, w: 1, h: 1 });

describe('swings', () => {
  it('hit everywhere the arc is drawn, on both sides, and nowhere past it', () => {
    for (const cls of WEAPON_CLASSES)
      for (const [id, m] of Object.values(MOVES[cls]).flatMap((o) =>
        o.windows.map((w) => [o.id, w] as const),
      )) {
        const { from, to, r } = m.trail;
        if (id === 'slam') continue;
        for (const facing of [1, -1])
          for (let i = 0; i <= 10; i++) {
            const a = (from + ((to - from) * i) / 10) * DEG;
            const at = (d: number) =>
              dot(300 + facing * (PIVOT.x + Math.cos(a) * d), 200 + PIVOT.y - Math.sin(a) * d);
            const name = `${cls} ${id} ${facing} ${i}`;
            expect(swingTouches(m, 300, 200, facing, at(r - 2)), name).toBe(true);
            expect(swingTouches(m, 300, 200, facing, at(r + 3)), name).toBe(false);
          }
      }
  });

  it('reach the tip of a drawn stab', () => {
    for (const id of ['light1', 'light3', 'heavy'] as const) {
      const [m] = MOVES.lance[id].windows;
      expect(swingTouches(m, 0, 0, 1, dot(m.trail.r - 2, PIVOT.y)), id).toBe(true);
      expect(swingTouches(m, 0, 0, 1, dot(m.trail.r + 3, PIVOT.y)), id).toBe(false);
    }
  });

  it('leave alone what stands behind a forward combo hit', () => {
    const body = { x: -40, y: -26, w: 12, h: 26 };
    for (const cls of WEAPON_CLASSES)
      expect(swingTouches(MOVES[cls].light1.windows[0], 0, 0, 1, body), cls).toBe(false);
  });
});
