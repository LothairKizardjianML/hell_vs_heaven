import { describe, expect, it } from 'vitest';
import { BOSSES } from '../src/content/bosses';
import { GREAT_BEASTS, SMALL_BEASTS, isBeast } from '../src/puppet/beasts';
import { poseAt } from '../src/puppet/beasts/clips';
import { layOut, type Creature } from '../src/puppet/beasts/stage';
import { GESTURES } from '../src/render/lords';
import { LORE } from '../src/sim/bosses';

const ALL = [...BOSSES.hell, ...BOSSES.heaven].map((b) => b.id);
const CREATURES: Creature[] = [
  ...Object.values(GREAT_BEASTS),
  ...new Set(Object.values(SMALL_BEASTS).flatMap((b) => Object.values(b))),
];

describe('the movements of the lords', () => {
  it.each(ALL)('show every move of %s', (id) => {
    for (const move of Object.keys(LORE[id].moves)) {
      if (!isBeast(id)) {
        expect(GESTURES[id], move).toHaveProperty(move);
        continue;
      }
      // Its fire has a movement for each head that may keep silent.
      const names = move === 'breath' ? ['breath0', 'breath1', 'breath2'] : [move];
      const clips = Object.keys(GREAT_BEASTS[id].clips);
      for (const c of names)
        for (const part of ['warn', 'hit', 'rise']) expect(clips).toContain(`${c}.${part}`);
    }
  });
});

describe('painted creatures', () => {
  it.each(CREATURES.map((c) => [c.id, c] as const))(
    'keep all of %s within its reach, in every moment',
    (_, c) => {
      for (const [name, clip] of Object.entries(c.clips))
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          const { ops } = layOut(c, poseAt(c.rest, clip, t), t, 3 + i * 0.37);
          expect(ops.length).toBeGreaterThan(3);
          for (const { m, key, web } of ops) {
            const where = `${name} ${t.toFixed(2)} ${key}`;
            expect(m.every(Number.isFinite), where).toBe(true);
            if (key) expect(c.pieces, where).toHaveProperty([key]);
            const box = key ? c.pieces[key].box : [0, 0, 0, 0];
            const corners = web
              ? web.edge
              : ([
                  [box[0], box[1]],
                  [box[2], box[1]],
                  [box[0], box[3]],
                  [box[2], box[3]],
                ] as const);
            for (const [x, y] of corners) {
              const [px, py] = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
              expect(Math.abs(px), where).toBeLessThanOrEqual(c.reach);
              expect(Math.abs(py + c.middle), where).toBeLessThanOrEqual(c.reach);
            }
          }
        }
    },
  );
});
