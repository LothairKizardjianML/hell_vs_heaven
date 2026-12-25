import { describe, expect, it } from 'vitest';
import {
  applyChoice,
  arenaStats,
  computeStats,
  describeChoice,
  newBuild,
  rollChoices,
} from '../src/sim/build';
import { PASSIVES, PASSIVE_IDS } from '../src/content/upgrades';
import { MAX_SKILL_LEVEL } from '../src/content/skills';
import { rollWeapon } from '../src/content/weapons';
import { Rng } from '../src/core/rng';
import { cardHeight } from '../src/render/ui';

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

  it('offers endless masteries once everything else is owned', () => {
    const rng = new Rng(8);
    const b = newBuild('hell');
    for (const id of PASSIVE_IDS) b.passives[id] = PASSIVES[id].max;
    const cards = rollChoices(b, 'passive', rng, 5);
    expect(new Set(cards.map((c) => c.kind === 'mastery' && c.id)).size).toBe(3);
    const before = computeStats(b);
    cards.forEach((c) => applyChoice(b, c));
    const after = computeStats(b);
    expect(after.dmg).toBeGreaterThan(before.dmg);
    expect(after.maxHp).toBeGreaterThan(before.maxHp);
    expect(after.cooldown).toBeLessThan(before.cooldown);
  });

  it('keeps the damage trait of Hell worth the same for strong builds', () => {
    const edge = (might: number, rarity: number): number => {
      const [a, b] = (['hell', 'heaven'] as const).map((f) => {
        const build = newBuild(f);
        build.passives.might = might;
        build.weapon.rarity = rarity;
        return arenaStats(build).dmg;
      });
      return a / b;
    };
    expect(edge(0, 0)).toBeGreaterThan(1.04);
    expect(edge(5, 3)).toBeCloseTo(edge(0, 0), 5);
  });

  it('softens bonuses in the arena', () => {
    const b = newBuild('hell');
    b.passives.might = 5;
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
