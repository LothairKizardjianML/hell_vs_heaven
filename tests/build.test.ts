import { describe, expect, it } from 'vitest';
import {
  applyChoice,
  arenaStats,
  computeStats,
  describeChoice,
  newBuild,
  rollChoices,
} from '../src/sim/build';
import { topRank } from '../src/content/skills';
import type { RelicId } from '../src/content/upgrades';
import { rollWeapon } from '../src/content/weapons';
import { Rng } from '../src/core/rng';
import { cardHeight } from '../src/render/ui';

describe('builds', () => {
  it('always offers three cards with text, for hundreds of picks', () => {
    const rng = new Rng(4);
    const pools = ['level', 'spell', 'relic', 'weapon', 'altar'] as const;
    for (const faction of ['hell', 'heaven'] as const) {
      const b = newBuild(faction);
      for (let i = 0; i < 200; i++) {
        const cards = rollChoices(b, pools[i % pools.length], rng, 1 + i / 10);
        // Shelves of a shop may run out of relics, and only show two weapons.
        expect(cards.length).toBe(pools[i % 5] === 'weapon' ? 2 : 3);
        for (const c of cards) {
          const t = describeChoice(c, b);
          expect(t.title.length * t.text.length).toBeGreaterThan(0);
        }
        applyChoice(b, rng.pick(cards));
        for (const s of b.skills) if (s) expect(s.rank).toBeLessThanOrEqual(topRank(s.id));
      }
      const ids = b.skills.flatMap((s) => (s ? [s.id] : []));
      expect(new Set(ids).size).toBe(ids.length);
      expect(new Set(b.relics).size).toBe(b.relics.length);
    }
  });

  it('offers new spells, rites and gold once everything is learned', () => {
    const b = newBuild('hell');
    b.skills = [
      { id: 'howler', rank: 2 },
      { id: 'gibbet', rank: 2 },
      { id: 'keg', rank: 3 },
    ];
    for (let seed = 0; seed < 20; seed++) {
      const kinds = rollChoices(b, 'level', new Rng(seed), 5).map((c) => c.kind);
      expect(kinds).toHaveLength(3);
      for (const k of kinds) expect(['learn', 'coins', 'rite', 'turn']).toContain(k);
    }
  });

  it('keeps the damage trait of Hell worth the same for strong builds', () => {
    const edge = (relics: RelicId[], rarity: number): number => {
      const [a, b] = (['hell', 'heaven'] as const).map((f) => {
        const build = newBuild(f);
        build.relics = relics;
        build.weapon.rarity = rarity;
        return arenaStats(build).dmg;
      });
      return a / b;
    };
    expect(edge([], 0)).toBeGreaterThan(1.02);
    expect(edge(['titan', 'glass'], 3)).toBeCloseTo(edge([], 0), 5);
  });

  it('softens bonuses in the arena', () => {
    const b = newBuild('hell');
    b.relics = ['titan', 'glass'];
    b.weapon = { cls: 'maul', rarity: 3, affixes: [] };
    expect(arenaStats(b).dmg).toBeLessThan(computeStats(b).dmg);
    expect(arenaStats(b).dmg).toBeGreaterThan(1.2);
  });

  it('keeps the Glass Idol a gamble that pays off in the arena', () => {
    for (const faction of ['hell', 'heaven'] as const) {
      const plain = newBuild(faction);
      const glass = { ...newBuild(faction), relics: ['glass' as const] };
      const deals = arenaStats(glass).dmg / arenaStats(plain).dmg;
      const takes = arenaStats(glass).taken / arenaStats(plain).taken;
      expect(takes).toBeGreaterThan(1.05);
      expect(deals).toBeGreaterThan(takes * 1.02);
    }
  });
});

describe('cards', () => {
  it('fit the split screen, however much they have to say', () => {
    const rng = new Rng(5);
    for (const side of ['hell', 'heaven'] as const)
      for (let i = 0; i < 1500; i++) {
        const d = describeChoice(
          { kind: 'weapon', weapon: rollWeapon(rng, 12, side) },
          newBuild(side),
        );
        // The small picture saves 20, and the slots begin 53 above the bottom of 360.
        expect(cardHeight(d, 86) - 20, d.text).toBeLessThanOrEqual(240);
      }
  });
});
