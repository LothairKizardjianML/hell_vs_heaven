import { describe, expect, it } from 'vitest';
import {
  applyChoice,
  arenaStats,
  computeStats,
  describeChoice,
  newBuild,
  rollChoices,
} from '../src/sim/build';
import { MAX_SKILL_LEVEL } from '../src/content/skills';
import { Rng } from '../src/core/rng';

describe('builds', () => {
  it('always offers three cards with text, for hundreds of picks', () => {
    const rng = new Rng(4);
    const pools = ['level', 'skill', 'relic', 'weapon', 'passive'] as const;
    for (const faction of ['hell', 'heaven'] as const) {
      const b = newBuild(faction);
      for (let i = 0; i < 200; i++) {
        const cards = rollChoices(b, pools[i % pools.length], rng, 1 + i / 10);
        expect(cards).toHaveLength(3);
        for (const c of cards) {
          const t = describeChoice(c, b);
          expect(t.title.length * t.text.length).toBeGreaterThan(0);
        }
        applyChoice(b, rng.pick(cards));
        for (const s of b.skills) if (s) expect(s.level).toBeLessThanOrEqual(MAX_SKILL_LEVEL);
      }
      expect(b.skills[0]!.id).not.toBe(b.skills[1]!.id);
      expect(new Set(b.relics).size).toBe(b.relics.length);
    }
  });

  it('softens bonuses in the arena', () => {
    const b = newBuild('hell');
    b.passives.might = 5;
    b.weapon = { cls: 'hammer', rarity: 3, affix: 'none' };
    expect(arenaStats(b).dmg).toBeLessThan(computeStats(b).dmg);
    expect(arenaStats(b).dmg).toBeGreaterThan(1.2);
  });
});
