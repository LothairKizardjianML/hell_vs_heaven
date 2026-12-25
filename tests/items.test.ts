import { describe, expect, it } from 'vitest';
import { FORGED_ARMS } from '../src/content/forge';
import { FORGED_RELICS, RELICS, RELIC_IDS, type RelicId } from '../src/content/upgrades';
import {
  ARSENAL,
  RARITY_NAMES,
  ULTIMATE,
  WEAPON_CLASSES,
  rollRarity,
  rollWeapon,
  type Affix,
} from '../src/content/weapons';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { openBag, stepBag } from '../src/sim/bag';
import {
  computeStats,
  describeChoice,
  newBuild,
  rollChoices,
  type Build,
  type Choice,
} from '../src/sim/build';
import {
  BAG_SLOTS,
  MAX_TRAITS,
  MELT_PRICE,
  forgePrice,
  RELIC_SLOTS,
  equip,
  fuse,
  fusionsOf,
  gainItem,
  itemsOf,
  sell,
  tidy,
  unequip,
  worthOf,
  type Item,
} from '../src/sim/items';
import { RivalRun, RunSession, priceOf } from '../src/sim/run';

const relic = (id: RelicId): Item => ({ kind: 'relic', id });
const withRelics = (...ids: RelicId[]): Build => {
  const b = newBuild('hell');
  ids.forEach((id) => gainItem(b, relic(id)));
  return b;
};

describe('rarity', () => {
  it('never drops an ultimate, and drops better things deeper down', () => {
    const mean = (depth: number): number => {
      const rng = new Rng(5);
      let sum = 0;
      for (let i = 0; i < 4000; i++) {
        const r = rollRarity(rng, depth);
        expect(r).toBeLessThan(ULTIMATE);
        sum += r;
      }
      return sum / 4000;
    };
    expect(mean(12)).toBeGreaterThan(mean(1) + 0.2);
    expect(RELIC_IDS.every((id) => RELICS[id].rarity < ULTIMATE)).toBe(true);
  });

  it('gives a weapon one more trait for each step', () => {
    const rng = new Rng(2);
    for (let i = 0; i < 200; i++) {
      const w = rollWeapon(rng, 8, 'heaven');
      expect(new Set(w.affixes).size).toBe(w.rarity);
    }
  });
});

describe('bag', () => {
  it('wears three relics, carries four things, and has to part with the next', () => {
    const b = withRelics(...RELIC_IDS.slice(0, RELIC_SLOTS + BAG_SLOTS));
    expect(b.relics).toHaveLength(RELIC_SLOTS);
    expect(b.bag).toHaveLength(BAG_SLOTS);
    expect(b.spill).toBeNull();
    gainItem(b, relic(RELIC_IDS[8]));
    expect(b.spill).toEqual(relic(RELIC_IDS[8]));
    // Selling something else makes room for it.
    sell(b, b.bag[0]);
    expect(b.spill).toBeNull();
    expect(b.bag).toHaveLength(BAG_SLOTS);
    expect(b.coins).toBeGreaterThan(0);
  });

  it('only lets worn relics work', () => {
    const b = withRelics('boots', 'feather', 'thorns', 'glass');
    expect(computeStats(b).relics).not.toContain('glass');
    expect(equip(b, b.bag[0])).toBe(false);
    expect(equip(b, b.bag[0], 1)).toBe(true);
    expect(b.bag).toEqual([relic('feather')]);
    expect(computeStats(b).relics).toContain('glass');
    expect(unequip(b, 0)).toBe(true);
    expect(b.relics).toEqual(['glass', 'thorns']);
  });

  it('pays for a relic that is owned already instead of keeping two', () => {
    const b = withRelics('boots', 'boots');
    expect(b.relics).toEqual(['boots']);
    expect(b.coins).toBe(worthOf(relic('boots')));
  });

  it('keeps the old weapon when a new one is taken', () => {
    const b = newBuild('hell');
    gainItem(b, { kind: 'weapon', weapon: { cls: 'scythe', rarity: 2, affixes: ['keen'] } });
    expect(b.weapon.cls).toBe('scythe');
    expect(equip(b, b.bag[0])).toBe(true);
    expect(b.weapon.cls).toBe('hellfang');
    expect(b.bag).toHaveLength(1);
  });

  it('puts a lesser weapon away instead of the one in hand', () => {
    const b = newBuild('hell');
    const good = { cls: 'maul', rarity: 2, affixes: ['keen', 'swift'] } as const;
    b.weapon = good;
    gainItem(b, { kind: 'weapon', weapon: { cls: 'scythe', rarity: 1, affixes: ['heavy'] } });
    expect(b.weapon).toBe(good);
    expect(b.relics).toHaveLength(0);
    expect(b.bag).toHaveLength(1);
    // One just as rare is what the player asked for.
    gainItem(b, {
      kind: 'weapon',
      weapon: { cls: 'claws', rarity: 2, affixes: ['keen', 'heavy'] },
    });
    expect(b.weapon.cls).toBe('claws');
  });

  it('loses nothing and makes nothing up, whatever is pressed', () => {
    const rng = new Rng(11);
    const keys = [B.Up, B.Down, B.Left, B.Right, B.Attack, B.Attack, B.Heavy];
    for (let run = 0; run < 40; run++) {
      const b = newBuild('hell');
      for (let i = 0; i < 9; i++)
        gainItem(
          b,
          rng.chance(0.4)
            ? { kind: 'weapon', weapon: rollWeapon(rng, 5, 'hell') }
            : relic(
                rng.pick(
                  RELIC_IDS.filter(
                    (id) => !itemsOf(b).some((o) => o.kind === 'relic' && o.id === id),
                  ),
                ),
              ),
        );
      const v = openBag();
      for (let i = 0; i < 200; i++) {
        const before = itemsOf(b).length;
        const out = stepBag(v, b, rng.pick(keys));
        const after = itemsOf(b).length;
        expect(before - after).toBeGreaterThanOrEqual(0);
        expect(before - after).toBeLessThanOrEqual(out ? 1 : 0);
        expect(b.relics.length).toBeLessThanOrEqual(RELIC_SLOTS);
        expect(b.bag.length).toBeLessThanOrEqual(BAG_SLOTS);
        expect(new Set(b.relics).size).toBe(b.relics.length);
      }
    }
  });
});

describe('fusion', () => {
  it('gives every weapon and every relic something to become', () => {
    for (const cls of WEAPON_CLASSES) expect(RELIC_IDS).toContain(FORGED_ARMS[cls].relic);
    const parts = FORGED_RELICS.flatMap((r) => r.of!);
    expect([...parts].sort()).toEqual([...RELIC_IDS].sort());
    for (const side of ['hell', 'heaven'] as const)
      expect(new Set(ARSENAL[side].map((c) => FORGED_ARMS[c].relic)).size).toBe(4);
  });

  it('works a relic into a weapon, where it goes on working', () => {
    const b = withRelics('ember');
    const [f] = fusionsOf(b);
    fuse(b, f);
    expect(b.weapon).toMatchObject({ cls: 'hellfang', rarity: ULTIMATE });
    expect(b.relics).toEqual([]);
    expect(computeStats(b).relics).toContain('ember');
    expect(fusionsOf(b)).toEqual([]);
  });

  it('never overfills the bag, even with a weapon there was no room for', () => {
    const b = withRelics('boots', 'horn', 'titan', 'mirror', 'bell', 'echo', 'glass');
    const maul: Item = { kind: 'weapon', weapon: { cls: 'maul', rarity: 0, affixes: [] } };
    b.spill = maul;
    fuse(
      b,
      fusionsOf(b).find((f) => f.makes.kind === 'weapon' && f.a === maul)!,
    );
    expect(b.weapon).toMatchObject({ cls: 'maul', rarity: ULTIMATE });
    expect(b.bag).toHaveLength(BAG_SLOTS);
    expect(b.spill).toMatchObject({ kind: 'weapon', weapon: { cls: 'hellfang' } });
  });

  it('joins two relics into one that does the work of both', () => {
    const b = withRelics('titan', 'horn', 'boots', 'glass');
    fuse(
      b,
      fusionsOf(b).find((f) => f.makes.kind === 'relic')!,
    );
    expect(b.relics).toEqual(['horn', 'boots', 'colossus']);
    expect(b.bag).toEqual([]);
    const { relics } = computeStats(b);
    expect(relics).toEqual(expect.arrayContaining(['titan', 'glass', 'colossus']));
  });

  it('forges a weapon from the bag without losing the one in hand', () => {
    const b = withRelics('boots');
    b.bag.push({ kind: 'weapon', weapon: { cls: 'maul', rarity: 1, affixes: ['swift'] } });
    fuse(b, fusionsOf(b)[0]);
    expect(b.weapon).toMatchObject({ cls: 'maul', rarity: ULTIMATE, affixes: ['swift'] });
    expect(b.bag).toMatchObject([{ kind: 'weapon', weapon: { cls: 'hellfang' } }]);
  });

  it('is announced on the cards that make it possible', () => {
    const b = withRelics('titan');
    expect(describeChoice(relic('glass') as never, b).bond).toMatchObject({ done: true });
    expect(describeChoice(relic('bell') as never, b).bond).toMatchObject({ done: false });
  });

  it('never offers a relic that is already part of something', () => {
    const b = withRelics('titan', 'glass');
    fuse(b, fusionsOf(b)[0]);
    const rng = new Rng(1);
    for (let i = 0; i < 100; i++)
      for (const c of rollChoices(b, 'relic', rng, 5))
        if (c.kind === 'relic') expect(['titan', 'glass', 'colossus']).not.toContain(c.id);
  });
});

describe('melting', () => {
  const armed = (...affixes: Affix[]): Build => {
    const b = newBuild('hell');
    b.weapon = { cls: 'maul', rarity: ULTIMATE, affixes };
    return b;
  };
  const spare = (...affixes: Affix[]): Item => ({
    kind: 'weapon',
    weapon: { cls: 'scythe', rarity: affixes.length, affixes },
  });
  const traits = (b: Build): (Affix | undefined)[] => fusionsOf(b).map((f) => f.trait);

  it('passes on a trait that the ultimate weapon lacks, for a price', () => {
    const b = armed('keen');
    b.bag.push(spare('keen', 'heavy', 'swift'));
    expect(traits(b)).toEqual(['heavy', 'swift']);
    b.coins = MELT_PRICE + 7;
    fuse(b, fusionsOf(b)[1]);
    expect(b.weapon).toEqual({ cls: 'maul', rarity: ULTIMATE, affixes: ['keen', 'swift'] });
    expect(b.bag).toHaveLength(0);
    expect(b.coins).toBe(7);
  });

  it('stops at the most traits, and never starts with a weapon that is not ultimate', () => {
    const full = armed('keen', 'heavy', 'swift', 'warding');
    full.bag.push(spare('burning'));
    expect(MAX_TRAITS).toBe(4);
    expect(fusionsOf(full)).toEqual([]);
    const plain = newBuild('hell');
    plain.bag.push(spare('burning'));
    expect(traits(plain).filter(Boolean)).toEqual([]);
  });

  it('gives up the weapon that is worth least', () => {
    const b = armed();
    const [rich, poor] = [spare('swift', 'heavy', 'keen'), spare('heavy')];
    b.bag.push(rich, poor);
    expect(fusionsOf(b).find((f) => f.trait === 'heavy')?.b).toBe(poor);
    expect(new Set(traits(b)).size).toBe(3);
  });

  it('is told on the card of a weapon', () => {
    const b = armed('keen');
    const card = spare('heavy');
    expect(describeChoice(card as Choice, b).bond?.text).toContain('Melts into your Worldbreaker');
  });
});

describe('the price of forging', () => {
  it('is paid by the computer as well', () => {
    const b = withRelics('titan', 'glass');
    tidy(b);
    expect(b.relics).toEqual(['titan', 'glass']);
    b.coins = forgePrice(b) + 3;
    tidy(b);
    expect(b.relics).toEqual(['colossus']);
    expect(b.coins).toBe(3);
  });

  it('rises with every ultimate thing already owned', () => {
    const b = withRelics('titan', 'glass', 'ember');
    const first = forgePrice(b);
    fuse(b, fusionsOf(b)[0]);
    const second = forgePrice(b);
    expect(second).toBeGreaterThan(first);
    fuse(b, fusionsOf(b)[0]);
    expect(forgePrice(b)).toBeGreaterThan(second);
  });
});

describe('shop', () => {
  const visit = (seed: number): RunSession => {
    const s = new RunSession('hell', seed);
    s.pick = null;
    s['queue'].length = 0;
    s['enter']('shop');
    s.build.coins = 1000;
    for (let i = 0; i < 30; i++) s.update(0);
    return s;
  };
  const use = (s: RunSession, x: number): void => {
    s.fighter.x = x;
    s.fighter.vx = 0;
    s.update(0);
    s.update(B.Up);
  };
  const names = (s: RunSession): string[] =>
    s.shop.map((i) => describeChoice(i.choice, s.build).title);

  it('asks more for rarer things', () => {
    const weapon = (rarity: number): number =>
      priceOf({ kind: 'weapon', weapon: { cls: 'maul', rarity, affixes: [] } });
    for (let r = 1; r < ULTIMATE; r++) expect(weapon(r)).toBeGreaterThan(weapon(r - 1));
    expect(priceOf(relic('glass') as never)).toBeGreaterThan(priceOf(relic('boots') as never));
    // Nothing can be sold for what it cost.
    for (const id of RELIC_IDS)
      expect(worthOf(relic(id))).toBeLessThan(priceOf(relic(id) as never));
  });

  it('brings other goods for a price that rises', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = visit(seed);
      const old = names(s);
      const { price, x } = s.refill!;
      use(s, x);
      expect(s.build.coins).toBe(1000 - price);
      expect(s.refill!.price).toBeGreaterThan(price);
      names(s).forEach((n, i) => i > 0 && expect(n).not.toBe(old[i]));
    }
  });

  it('fills shelves that were sold out, and none without the coins', () => {
    const s = visit(3);
    use(s, s.shop[1].x);
    expect(s.shop[1].sold).toBe(true);
    s.build.coins = s.refill!.price - 1;
    use(s, s.refill!.x);
    expect(s.shop[1].sold).toBe(true);
    s.build.coins = s.refill!.price;
    use(s, s.refill!.x);
    expect(s.shop[1].sold).toBe(false);
    expect(s.build.coins).toBe(0);
  });
});

describe('players', () => {
  it('open the bag with a button, forge, and close it', () => {
    const s = new RunSession('hell', 3);
    s.update(0);
    s.pick = null;
    gainItem(s.build, relic('ember'));
    const tap = (b: number): void => {
      for (let i = 0; i < 8; i++) s.update(0);
      s.update(b);
    };
    tap(B.Bag);
    expect(s.bag).not.toBeNull();
    tap(B.Down);
    // It has to be paid for.
    s.build.coins = forgePrice(s.build) - 1;
    tap(B.Attack);
    expect(s.build.weapon.rarity).toBe(0);
    s.build.coins = forgePrice(s.build) + 5;
    tap(B.Attack);
    expect(s.build.coins).toBe(5);
    expect(s.build.weapon.rarity).toBe(ULTIMATE);
    expect(s.news?.title).toContain(FORGED_ARMS.hellfang.name);
    expect(s.bag).toBeNull();
    expect(s.fighter.stats.relics).toContain('ember');
  });

  it('driven by the computer stay within their limits and sometimes forge', () => {
    let forged = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = new RivalRun(seed % 2 ? 'hell' : 'heaven', seed, 'hard');
      r.update(1);
      const { build: b } = r;
      expect(b.spill).toBeNull();
      expect(b.relics.length).toBeLessThanOrEqual(RELIC_SLOTS);
      expect(b.bag.length).toBeLessThanOrEqual(BAG_SLOTS);
      expect(ARSENAL[b.faction]).toContain(b.weapon.cls);
      if (b.weapon.rarity === ULTIMATE || b.relics.some((id) => RELICS[id].of)) forged++;
      const before = itemsOf(b).length;
      tidy(b);
      expect(itemsOf(b).length).toBe(before);
    }
    expect(forged).toBeGreaterThan(5);
    expect(RARITY_NAMES).toHaveLength(ULTIMATE + 1);
  });
});
