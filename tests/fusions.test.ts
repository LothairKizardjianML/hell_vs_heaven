import { describe, expect, it } from 'vitest';
import {
  FUSED,
  RIPE,
  SKILLS,
  WHEEL,
  fusionOf,
  isFused,
  matesOf,
  topRank,
  type SpellId,
} from '../src/content/skills';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { cardHeight } from '../src/render/ui';
import { ROW, forgeRows, openBag, stepBag, type BagView } from '../src/sim/bag';
import {
  applyChoice,
  describeChoice,
  melds,
  newBuild,
  rollChoices,
  unionsOf,
  unite,
  type Build,
  type ChoicePool,
} from '../src/sim/build';
import { UNION_PRICE } from '../src/sim/items';
import { RunSession, takeCard } from '../src/sim/run';

const SIDES = ['hell', 'heaven'] as const;

function knows(...skills: Build['skills']): Build {
  const b = newBuild(skills.find((s) => s)?.id === 'lance' ? 'heaven' : 'hell');
  b.skills = [0, 1, 2].map((i) => skills[i] ?? null);
  return b;
}

describe('the wheel', () => {
  it('gives each side more than twelve spells, and each spell two mates', () => {
    for (const side of SIDES) {
      expect(WHEEL[side].length).toBeGreaterThanOrEqual(12);
      expect(FUSED[side].length).toBeGreaterThanOrEqual(8);
      for (const id of WHEEL[side]) {
        const mates = matesOf(id);
        expect(new Set(mates.map((m) => m.with)).size, id).toBe(2);
        for (const m of mates) expect(fusionOf(m.with, id)).toBe(m.makes);
        expect(topRank(id)).toBe(RIPE);
      }
      for (const id of FUSED[side]) expect(matesOf(id)).toEqual([]);
    }
  });
});

describe('fusing two spells', () => {
  it('takes both at their last rank, and gives a slot back', () => {
    const b = knows({ id: 'firebolt', rank: RIPE }, null, { id: 'hound', rank: RIPE - 1 });
    expect(unionsOf(b)).toEqual([]);
    b.skills[2]!.rank = RIPE;
    const [u] = unionsOf(b);
    expect(u.makes).toBe('howler');
    unite(b, u);
    expect(b.skills).toEqual([{ id: 'howler', rank: 1 }, null, null]);
  });

  it('is offered as soon as it can be done, and says from what', () => {
    for (let seed = 0; seed < 40; seed++) {
      const b = knows({ id: 'firebolt', rank: RIPE }, { id: 'hound', rank: RIPE });
      for (const pool of ['level', 'altar'] as const) {
        const card = rollChoices(b, pool, new Rng(seed), 3).find((c) => c.kind === 'union');
        expect(card).toBeDefined();
        const text = describeChoice(card!, b);
        expect(text.title).toBe('Howler');
        expect(text.tag).toBe('Molten Skull + Hellhound');
      }
    }
  });

  it('happens at once when a mate is learned over a ripe spell and the others are fused', () => {
    const b = knows(
      { id: 'howler', rank: 2 },
      { id: 'fumarole', rank: 1 },
      { id: 'jaws', rank: RIPE },
    );
    expect(melds(b, 'chain', 2)).toBe('gibbet');
    expect(melds(b, 'chain', 0)).toBeNull();
    expect(melds(b, 'keg', 2)).toBeNull();
    // The mate always comes up then, or the third fusion would hang on luck.
    for (let seed = 0; seed < 30; seed++) {
      const ids = rollChoices(b, 'spell', new Rng(seed), 9).map((c) => c.kind === 'learn' && c.id);
      expect(ids.some((id) => id && melds(b, id, 2))).toBe(true);
    }
    applyChoice(b, { kind: 'learn', id: 'chain', slot: 2 });
    expect(b.skills[2]).toEqual({ id: 'gibbet', rank: 1 });
    // With a plain spell left there is room for a pair, so it has to be learned in full.
    const early = knows({ id: 'keg', rank: 1 }, { id: 'howler', rank: 1 }, { id: 'jaws', rank: 3 });
    expect(melds(early, 'chain', 2)).toBeNull();
  });

  it('shows on every card what a spell goes with', () => {
    const b = knows({ id: 'firebolt', rank: RIPE });
    const card = describeChoice({ kind: 'learn', id: 'hound', slot: 1 }, b);
    expect(card.mates?.map((m) => [m.with, m.makes, m.known])).toEqual([
      ['firebolt', 'howler', true],
      ['jaws', 'kennel', false],
    ]);
    expect(card.bond?.text).toContain('Molten Skull');
  });
});

describe('the bag', () => {
  const tap = (v: BagView, b: Build, button: number) => {
    v.t = 99;
    return stepBag(v, b, button);
  };

  it('fuses two spells for gold', () => {
    const b = knows({ id: 'firebolt', rank: RIPE }, { id: 'hound', rank: RIPE });
    const v = openBag();
    v.row = ROW.forge;
    expect(forgeRows(b)).toHaveLength(1);
    expect(tap(v, b, B.Attack)).toBe('deny');
    b.coins = UNION_PRICE + 5;
    expect(tap(v, b, B.Attack)).toEqual({ union: 'howler' });
    expect(b.coins).toBe(5);
    expect(b.skills[0]?.id).toBe('howler');
  });

  it('lets two spells change places, and their buttons with them', () => {
    const b = knows({ id: 'firebolt', rank: 1 }, { id: 'keg', rank: 2 });
    const v = openBag();
    v.row = ROW.spells;
    tap(v, b, B.Attack);
    expect(v.moving).toBe(0);
    tap(v, b, B.Right);
    tap(v, b, B.Right);
    expect(tap(v, b, B.Attack)).toBe('done');
    expect(b.skills.map((s) => s?.id)).toEqual([undefined, 'keg', 'firebolt']);
  });
});

describe('cards', () => {
  it('never hand out a weapon or a relic, nor any plain bonus', () => {
    const rng = new Rng(4);
    for (const side of SIDES)
      for (const pool of ['spell', 'altar', 'level'] as ChoicePool[]) {
        const b = newBuild(side);
        for (let i = 0; i < 120; i++) {
          const cards = rollChoices(b, pool, rng, 1 + i / 8);
          expect(cards).toHaveLength(3);
          for (const c of cards)
            expect(['learn', 'rank', 'union', 'rite', 'turn', 'coins']).toContain(c.kind);
          takeCard(b, cards, rng);
        }
      }
  });

  it('fit the split screen, for every spell, rank and fusion', () => {
    for (const side of SIDES) {
      const b = newBuild(side);
      const [x, y] = [WHEEL[side][0], WHEEL[side][1]] as [SpellId, SpellId];
      b.skills = [{ id: x, rank: 3 }, { id: y, rank: 3 }, null];
      const texts = [...WHEEL[side], ...FUSED[side]].flatMap((id) => {
        const ranks = SKILLS[id].ranks.map((_, i) =>
          describeChoice({ kind: 'rank', id, slot: 0, rank: i + 2 }, b),
        );
        if (isFused(id)) {
          const union = { slots: [0, 1] as const, makes: id };
          b.skills = SKILLS[id].of!.map((o) => ({ id: o, rank: 3 }));
          return [...ranks, describeChoice({ kind: 'union', union }, b)];
        }
        return [...ranks, describeChoice({ kind: 'learn', id: id as SpellId, slot: -1 }, b)];
      });
      for (const d of texts) expect(cardHeight(d, 86) - 20, d.title).toBeLessThanOrEqual(240);
    }
  });

  it('ask whose place a fourth spell takes', () => {
    const b = knows({ id: 'keg', rank: 2 }, { id: 'spite', rank: 1 }, { id: 'jaws', rank: 1 });
    const s = new RunSession('hell', 5, 0, b);
    s.pick = {
      pool: 'spell',
      cards: [{ kind: 'learn', id: 'meteor', slot: -1 }],
      sel: 0,
      swap: null,
      t: 60,
    };
    const tap = (button: number): void => {
      s.update(0);
      s.update(button);
    };
    tap(B.Attack);
    expect(s.pick?.swap).not.toBeNull();
    // Goes back to the cards, and then chooses the first slot.
    tap(B.Dash);
    expect(s.pick?.swap).toBeNull();
    tap(B.Attack);
    while (s.pick!.swap !== 0) tap(B.Right);
    tap(B.Attack);
    expect(s.pick).toBeNull();
    // What was learned is not lost.
    expect(b.skills[0]).toEqual({ id: 'meteor', rank: 2 });
  });
});
