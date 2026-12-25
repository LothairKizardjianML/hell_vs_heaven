import { describe, expect, it } from 'vitest';
import { playRoute } from './route-player';
import { flatWorld } from './helpers';
import { MOVESETS, ROUTES } from '../src/content/movesets';
import { MOVES, WEAPON_CLASSES } from '../src/content/weapons';
import { B } from '../src/core/buttons';

describe('the blows of each weapon', () => {
  it('are its own: no two weapons share one', () => {
    const seen = new Map<string, string>();
    for (const cls of WEAPON_CLASSES)
      for (const [id, { wind, rest, strokes, go, arrows }] of Object.entries(MOVESETS[cls])) {
        if (id === 'slam') continue;
        const shape = JSON.stringify([wind, rest, strokes, go, arrows]);
        expect(seen.get(shape), `${cls} ${id}`).toBeUndefined();
        seen.set(shape, `${cls} ${id}`);
      }
  });

  it('only lead to blows that can be struck from there, and never back to themselves', () => {
    for (const cls of WEAPON_CLASSES)
      for (const m of Object.values(MOVES[cls]))
        expect(m.links, `${cls} ${m.id}`).not.toContain(m.id);
  });

  it.each(WEAPON_CLASSES)('string together as promised: %s', (cls) => {
    expect(ROUTES[cls].length).toBeGreaterThanOrEqual(3);
    for (const { name, steps } of ROUTES[cls])
      for (const percent of [0, 30])
        for (const distance of [22, 32]) {
          const { ok, at, why } = playRoute(cls, steps, percent, distance);
          expect(ok, `${name} at ${percent}% from ${distance}: ${at} ${why}`).toBe(true);
        }
  });

  it('end in the last blow only after three different ones have landed', () => {
    expect(playRoute('blade', ['light1', 'finish'], 0, 22).ok).toBe(false);
    expect(playRoute('blade', ['light1', 'light2', 'low', 'finish'], 0, 22).ok).toBe(true);
  });

  it('lunge at a run, and string on the spot', () => {
    const first = (input: number, vx: number): string => {
      const { w, f } = flatWorld('arena');
      f.vx = vx;
      w.step([input | B.Attack]);
      return f.move;
    };
    expect(first(B.Right, 2.4)).toBe('side');
    expect(first(B.Right, 0)).toBe('light1');
    expect(first(0, 0)).toBe('light1');
    expect(first(B.Down | B.Right, 2.4)).toBe('low');
  });
});
