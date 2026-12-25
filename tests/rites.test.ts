import { describe, expect, it } from 'vitest';
import { RITES, RITES_MOST, RITE_IDS, riteText, suits, type RiteId } from '../src/content/rites';
import { FUSED, isFused, topRank, type FusionId } from '../src/content/skills';
import { STAGES } from '../src/content/stages';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch } from '../src/sim/arena';
import {
  applyChoice,
  costs,
  describeChoice,
  newBuild,
  rollChoices,
  xpNeeded,
  type Build,
  type Choice,
} from '../src/sim/build';
import type { Fighter } from '../src/sim/entities';

/** A champion of Hell whose three spells can learn nothing more. */
function grown(
  rites: readonly RiteId[] = [],
  ids = ['golgotha', 'gibbet', 'ossuary'] as const,
): Build {
  const b = newBuild('hell');
  b.skills = ids.map((id) => ({ id, rank: topRank(id), rites }));
  return b;
}

/** A duel in which the first fighter has them, standing on the ground. */
function duel(rites: readonly RiteId[], ids?: Parameters<typeof grown>[1]) {
  const m = new ArenaMatch(STAGES[0], [grown(rites, ids), newBuild('hell')], 1);
  for (let i = 0; i < 240; i++) m.step([0, 0]);
  const [a, d] = m.world.fighters;
  d.x = a.x + 200;
  return { m, a, d };
}

const cast = (m: ArenaMatch, key: number = B.Skill1): void => {
  m.step([key, 0]);
  m.step([0, 0]);
};
const wait = (m: ArenaMatch, n: number): void => {
  for (let i = 0; i < n; i++) m.step([0, 0]);
};

describe('cards once every spell is fused and at its last rank', () => {
  const cards = (b: Build, n = 60): Choice[][] =>
    Array.from({ length: n }, (_, i) => rollChoices(b, 'level', new Rng(i + 1), 20));

  it('offer rites and turns of the wheel, and never a plain spell', () => {
    const all = cards(grown()).flat();
    expect(new Set(all.map((c) => c.kind))).toEqual(new Set(['rite', 'turn']));
  });

  it('never ask for a rite that a spell has, or that does not suit it', () => {
    const b = grown(['hush']);
    for (const c of cards(b).flat()) {
      if (c.kind !== 'rite') continue;
      expect(c.rite).not.toBe('hush');
      expect(suits(c.rite, b.skills[c.slot]!.id)).toBe(true);
    }
  });

  it('exchange rites when a spell bears as many as it can, with gold for those who refuse', () => {
    const b = grown(['hush', 'kept', 'credit']);
    for (const row of cards(b)) {
      expect(row.some((c) => !costs(b, c))).toBe(true);
      const c = row.find((o) => o.kind === 'rite');
      if (c?.kind === 'rite') expect(c.over).toBe('hush');
    }
    applyChoice(b, { kind: 'rite', rite: 'elbow', slot: 0, over: 'hush' });
    expect(b.skills[0]!.rites).toEqual(['kept', 'credit', 'elbow']);
    expect(b.skills[0]!.rites).toHaveLength(RITES_MOST);
  });

  it('turn a spell into its neighbour, which keeps its rank and its rites', () => {
    const b = grown(['hush']);
    const c = cards(b)
      .flat()
      .find((o) => o.kind === 'turn');
    if (c?.kind !== 'turn') throw new Error('no turn');
    const ring = FUSED.hell;
    const step = Math.abs(ring.indexOf(c.id) - ring.indexOf(b.skills[c.slot]!.id as FusionId));
    expect([1, ring.length - 1]).toContain(step);
    applyChoice(b, c);
    expect(b.skills[c.slot]).toEqual({ id: c.id, rank: topRank(c.id), rites: ['hush'] });
  });

  it('say which spell they are for, and what they cost', () => {
    const b = grown(['hush', 'kept', 'credit']);
    const text = describeChoice({ kind: 'rite', rite: 'elbow', slot: 1, over: 'hush' }, b);
    expect(text.title).toBe('Elbow Room');
    expect(text.tag).toBe('Gibbet, in place of Hush');
  });

  it('come slower and slower', () => {
    expect(xpNeeded(20) - xpNeeded(19)).toBeGreaterThan(xpNeeded(10) - xpNeeded(9));
  });
});

describe('rites', () => {
  it('are explained in one sentence for either side', () => {
    for (const id of RITE_IDS)
      for (const side of ['hell', 'heaven'] as const) {
        expect(riteText(id, side)).toMatch(/^[A-Z].*\.$/);
        expect(RITES[id].name.length).toBeLessThan(14);
      }
  });

  it('suit fused spells only, and each of those can take at least three', () => {
    for (const side of ['hell', 'heaven'] as const)
      for (const id of FUSED[side]) {
        expect(isFused(id)).toBe(true);
        expect(RITE_IDS.filter((r) => suits(r, id)).length).toBeGreaterThan(RITES_MOST);
      }
    expect(suits('hush', 'firebolt')).toBe(false);
  });

  const meteors = (m: ArenaMatch): number =>
    m.world.zones.filter((z) => z.kind === 'meteor').length;

  it('Said Twice casts it once more a breath later', () => {
    const { m, a } = duel(['twice']);
    cast(m);
    let falls = 0;
    let before = 0;
    for (let i = 0; i < 120; i++) {
      m.step([0, 0]);
      const now = meteors(m);
      if (now > before) falls++;
      before = now;
    }
    expect(falls).toBe(2);
    expect(a.cd[0]).toBeGreaterThan(0);
  });

  it('Held Back keeps a second cast, which costs no time', () => {
    const { m, a } = duel(['kept']);
    a.cd[0] = 0;
    wait(m, 1);
    expect(a.spare[0]).toBe(true);
    a.cd[0] = 100;
    const left = a.cd[0];
    cast(m);
    expect(a.skill).toBe('golgotha');
    expect(a.spare[0]).toBe(false);
    expect(a.cd[0]).toBeLessThan(left);
  });

  it('On Credit casts before its time, for blood', () => {
    const { m, a } = duel(['credit']);
    cast(m);
    wait(m, 60);
    expect(a.state).toBe('free');
    expect(a.percent).toBe(0);
    cast(m);
    expect(a.skill).toBe('golgotha');
    expect(a.percent).toBeGreaterThan(8);
  });

  it('without it a spell has to wait', () => {
    const { m, a } = duel([]);
    cast(m);
    wait(m, 60);
    cast(m);
    expect(a.skill).toBe(null);
  });

  const shoved = (f: Fighter): boolean => f.state === 'stun';

  it('Elbow Room throws back whoever stands close', () => {
    const { m, a, d } = duel(['elbow']);
    d.x = a.x + 22;
    cast(m);
    expect(shoved(d)).toBe(true);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Updraft gives back jumps and the dash', () => {
    const { m, a } = duel(['updraft']);
    a.y -= 90;
    a.grounded = false;
    a.coyote = 0;
    a.jumpsLeft = 0;
    a.dashesLeft = 0;
    cast(m);
    expect(a.jumpsLeft).toBeGreaterThan(0);
    expect(a.dashesLeft).toBeGreaterThan(0);
  });

  it('Hush puts out the shots of foes, and spares your own', () => {
    const { m, a, d } = duel(['hush']);
    const blow = { dmg: 5, angle: 0, base: 1, growth: 0, dir: 1, heavy: false } as const;
    const shot = (f: Fighter) =>
      m.world.shoot(
        'ember',
        f.team,
        a.x + 60,
        a.y - 60,
        0,
        0,
        { ...blow, source: 'shot', element: 'fire', attacker: f },
        { r: 4, life: 200 },
      );
    shot(d);
    shot(a);
    cast(m);
    expect(m.world.shots.filter((s) => !s.dead).map((s) => s.team)).toEqual([a.team]);
  });

  const cinders = (f: Fighter): number => f.burn?.stacks ?? 0;

  it('Wet Blade fills a foe with cinders at the next blow', () => {
    const { m, a, d } = duel(['anoint']);
    cast(m);
    wait(m, 60);
    d.x = a.x + 24;
    d.invuln = 0;
    d.burn = null;
    d.y = a.y;
    a.facing = 1;
    m.step([B.Attack, 0]);
    for (let i = 0; i < 20 && !d.burn; i++) m.step([0, 0]);
    expect(cinders(d)).toBe(3);
    expect(a.wet).toBe(0);
  });

  it('Way Out turns a cast into a dash', () => {
    const { m, a } = duel(['wayout']);
    cast(m);
    wait(m, 12);
    expect(a.state).toBe('skill');
    m.step([B.Dash | B.Right, 0]);
    expect(a.state).toBe('dash');
  });

  it('Unmoved stands through light blows, but not through heavy ones', () => {
    for (const heavy of [false, true]) {
      const { m, a, d } = duel(['unmoved']);
      cast(m);
      expect(a.state).toBe('skill');
      m.world.strike(
        { x: a.x - 20, y: a.y - 30, w: 40, h: 40 },
        d.team,
        {
          dmg: 8,
          angle: 45,
          base: 3,
          growth: 0.02,
          dir: 1,
          heavy,
          source: 'melee',
          element: 'none',
          attacker: d,
        },
        new Set(),
      );
      expect(a.percent).toBeGreaterThan(0);
      expect(shoved(a)).toBe(heavy);
    }
  });
});
