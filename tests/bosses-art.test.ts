import { describe, expect, it } from 'vitest';
import { clipNames, isBeast, uncut } from '../src/art/bosses';
import { BOSSES } from '../src/content/bosses';
import { GESTURES } from '../src/render/lords';
import { LORE } from '../src/sim/bosses';

const ALL = [...BOSSES.hell, ...BOSSES.heaven].map((b) => b.id);

describe('the drawings of the lords', () => {
  it.each(ALL)('show every move of %s', (id) => {
    for (const move of Object.keys(LORE[id].moves)) {
      if (!isBeast(id)) {
        expect(GESTURES[id], move).toHaveProperty(move);
        continue;
      }
      // Its fire has a drawing for each head that may keep silent.
      const clips = move === 'breath' ? ['breath0', 'breath1', 'breath2'] : [move];
      for (const c of clips)
        for (const part of ['warn', 'hit', 'rise']) expect(clipNames(id)).toContain(`${c}.${part}`);
    }
  });

  it.each(ALL.filter(isBeast))('never cut %s off at the edge of its picture', (id) => {
    for (const clip of clipNames(id))
      for (const { d, w, h, i } of uncut(id, clip)) {
        const at = (x: number, y: number): boolean => d[y * w + x] !== 0;
        let edge = 0;
        for (let x = 0; x < w; x++) edge += Number(at(x, 0)) + Number(at(x, h - 1));
        for (let y = 0; y < h; y++) edge += Number(at(0, y)) + Number(at(w - 1, y));
        expect(edge, `${clip} ${i}`).toBe(0);
        expect(d.some(Boolean)).toBe(true);
      }
  });
});
