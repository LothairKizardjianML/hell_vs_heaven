import { describe, expect, it } from 'vitest';
import type { Faction } from '../src/content/factions';
import { FUSED, SKILLS, WHEEL, topRank, type SkillId } from '../src/content/skills';
import { STAGES } from '../src/content/stages';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import { newBuild } from '../src/sim/build';
import { CpuBrain } from '../src/sim/cpu';
import { newEnemy } from '../src/sim/enemies';
import type { Fighter, Thing } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import type { World } from '../src/sim/world';
import { flatWorld } from './helpers';

const ALL = (['hell', 'heaven'] as const).flatMap((f) => [...WHEEL[f], ...FUSED[f]]);
const other = (f: Faction): Faction => (f === 'hell' ? 'heaven' : 'hell');

/** Two fighters on flat ground. The first knows one spell, and faces the second. */
function duel(id: SkillId, rank = 1, gap = 60) {
  const side = SKILLS[id].faction;
  const { w, f: a } = flatWorld('arena', side);
  a.build.skills[0] = { id, rank };
  const d = newFighter(w, 1, newBuild(other(side)), a.x + gap, 160);
  d.grounded = true;
  d.facing = -1;
  w.fighters.push(d);
  for (const f of [a, d]) f.stats = { ...f.stats, crit: 0 };
  const seen: string[] = [];
  const go = (frames: number, mine = 0, theirs = 0): void => {
    for (let i = 0; i < frames; i++) {
      w.step([mine, theirs]);
      for (const e of w.drain()) seen.push(e.type);
    }
  };
  const cast = (frames = 2): void => go(frames, B.Skill1);
  const has = (kind: Thing['kind']): Thing[] => w.things.filter((t) => t.kind === kind);
  return { w, a, d, go, cast, has, seen };
}

/** An arrow of the second fighter that flies at the first. */
function arrow(w: World, d: Fighter, a: Fighter): void {
  w.shoot('arrow', d.team, d.x - 14, 148, Math.sign(a.x - d.x) * 6, 0, {
    dmg: 8,
    angle: 30,
    base: 2,
    growth: 0,
    dir: Math.sign(a.x - d.x),
    heavy: false,
    source: 'shot',
    element: 'none',
    attacker: d,
  });
}

describe('every spell', () => {
  it('has a text for each rank', () => {
    for (const id of ALL) {
      const s = SKILLS[id];
      expect(s.ranks.length, id).toBe(s.of ? 1 : 2);
      expect(new Set([s.text, ...s.ranks]).size).toBe(topRank(id));
    }
  });

  it('does something to a foe, or to whoever strikes its caster, at every rank', () => {
    for (const id of ALL)
      for (let rank = 1; rank <= topRank(id); rank++) {
        let hurt = 0;
        // Some need the foe near, some farther off, some a second press, and some a blow to answer.
        for (const [gap, pace] of [
          [24, 140],
          [70, 140],
          [24, 45],
        ]) {
          const { a, d, go, w } = duel(id, rank, gap);
          for (let i = 0; i < 420 && !hurt; i++) {
            const press = SKILLS[id].hold || i % pace < 2 ? B.Skill1 : 0;
            const swing = i % 50 > 14 && i % 50 < 17 ? B.Attack : 0;
            // What it does by itself must not be mistaken for the sword.
            const strikes = w.things.length || a.pact || a.debt ? swing : 0;
            go(1, press | strikes, swing);
            const x = d.percent + (d.bind ? 1 : 0);
            if (x > 0) hurt = x;
          }
        }
        expect(hurt, `${id} ${rank}`).toBeGreaterThan(0);
      }
  });

  it('works in a hunt against a crowd, and plays out the same twice', () => {
    const play = (id: SkillId): string => {
      const { w, f } = flatWorld('run', SKILLS[id].faction);
      f.build.skills[0] = { id, rank: topRank(id) };
      f.stats = { ...f.stats, maxHp: 9999 };
      f.hp = 9999;
      for (const [i, kind] of (['grunt', 'flyer', 'brute', 'caster'] as const).entries()) {
        const e = newEnemy(w, kind, other(f.faction), 150 + i * 60, 150, 3);
        w.enemies.push(e);
      }
      for (let i = 0; i < 500; i++) {
        const press = SKILLS[id].hold ? i % 160 < 120 : i % 60 < 2 || i % 60 === 30;
        w.step([(press ? B.Skill1 : 0) | (i % 25 < 2 ? B.Attack : 0)]);
        w.drain();
      }
      const all = [f.x, f.y, f.hp, w.things.length, ...w.enemies.flatMap((e) => [e.x, e.y, e.hp])];
      for (const n of all) expect(Number.isFinite(n), id).toBe(true);
      return all.join();
    };
    for (const id of ALL) expect(play(id), id).toBe(play(id));
  });

  it('is cast by the computer when it knows it', () => {
    const idle: string[] = [];
    for (const id of ALL) {
      let casts = 0;
      for (let seed = 1; seed <= 4 && !casts; seed++) {
        const mine = newBuild(SKILLS[id].faction);
        mine.skills[0] = { id, rank: topRank(id) };
        const m = new ArenaMatch(STAGES[0], [mine, newBuild(other(mine.faction))], seed);
        const cpu = [1, 2].map((n) => new CpuBrain('hard', new Rng(seed * 7 + n)));
        for (let i = 0; i < 1800 && !casts; i++) {
          m.step(m.world.fighters.map((f, k) => cpu[k].think(m.world, f)));
          casts += m.world.drain().filter((e) => e.type === 'cast' && e.tag === id).length;
        }
      }
      if (!casts) idle.push(id);
    }
    expect(idle).toEqual([]);
  });

  it('comes from the button of its slot', () => {
    for (const [slot, button] of [B.Skill1, B.Skill2, B.Skill3].entries()) {
      const { w, f } = flatWorld('arena');
      f.build.skills = [null, null, null];
      f.build.skills[slot] = { id: 'firebolt', rank: 1 };
      for (const b of [B.Skill1, B.Skill2, B.Skill3]) {
        for (let i = 0; i < 20; i++) w.step([i < 2 ? b : 0]);
        expect(w.shots.length > 0 || w.zones.length > 0).toBe(b >= button);
        if (b === button) break;
      }
    }
  });
});

describe("Hell's spells", () => {
  it('Man-Trap holds whoever steps in, until they struggle free', () => {
    const { d, cast, go, has } = duel('jaws', 1, 60);
    cast();
    go(60);
    expect(d.bind?.kind).toBe('jaws');
    const { x } = d;
    go(10, 0, B.Right);
    expect(d.x).toBeCloseTo(x, 0);
    expect(has('jaws').length).toBeLessThan(2);
    // Mashing gets out sooner than waiting.
    const free = (mash: boolean): number => {
      const t = duel('jaws', 1, 60);
      t.cast();
      let n = 0;
      while (!t.d.bind && n++ < 90) t.go(1);
      for (n = 0; t.d.bind && n < 300; n++) t.go(1, 0, mash && n % 4 < 2 ? B.Attack : 0);
      return n;
    };
    expect(free(true)).toBeLessThan(free(false));
  });

  it('Pitch slows foes, and any fire lights it', () => {
    const { a, w, d, cast, go, has } = duel('pitch', 1, 60);
    cast();
    go(50);
    expect(d.slow).toBeGreaterThan(0);
    expect(has('pitch')[0].state).not.toBe('lit');
    a.build.skills[1] = { id: 'firebolt', rank: 1 };
    const before = d.percent;
    go(2, B.Skill2);
    go(60);
    expect(w.things.some((t) => t.kind === 'pitch' && t.state !== 'lit')).toBe(false);
    expect(d.percent).toBeGreaterThan(before);
  });

  it('Bone Wall stops shots and foes, and flies apart under a blow of its owner', () => {
    const { w, a, d, cast, go, has } = duel('bones', 1, 90);
    cast();
    go(30);
    expect(has('bones').length).toBe(1);
    arrow(w, d, a);
    go(30);
    expect(a.percent).toBe(0);
    d.x = has('bones')[0].x + 30;
    go(40, 0, B.Left);
    expect(d.x).toBeGreaterThan(has('bones')[0].x);
    d.x = a.x + 90;
    go(12, B.Attack);
    go(40);
    expect(has('bones').length).toBe(0);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Powder Keg flies when it is struck, and goes off where it lands', () => {
    const { a, d, cast, go, has } = duel('keg', 1, 150);
    cast();
    go(30);
    const keg = has('keg')[0];
    const { x } = keg;
    a.x = x - 18;
    go(3, B.Attack);
    go(14);
    expect(keg.x).toBeGreaterThan(x + 15);
    d.x = keg.x + 40;
    go(60);
    expect(has('keg')).toHaveLength(0);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Spite repays a blow from behind, and costs nothing if nobody strikes', () => {
    const { a, d, cast, go } = duel('spite', 1, 24);
    cast();
    go(3, 0, B.Attack);
    go(20);
    expect(d.percent).toBeGreaterThan(10);
    expect(a.percent).toBe(0);
    expect(Math.sign(a.x - d.x)).toBe(1);
  });

  it('Blood Pact is paid for in blood, and throws a sickle with every swing', () => {
    const { a, w, cast, go } = duel('bloodpact', 1, 300);
    cast();
    go(30);
    expect(a.percent).toBeGreaterThan(0);
    expect(a.pact).toBeGreaterThan(0);
    go(12, B.Attack);
    expect(w.shots.some((s) => s.kind === 'sickle')).toBe(true);
  });

  it('Soul Chain drags a foe in', () => {
    const { a, d, cast, go } = duel('chain', 1, 110);
    cast();
    go(40);
    expect(Math.abs(d.x - a.x)).toBeLessThan(60);
  });

  it('Furnace Breath goes on while its button is held, and gives back what is left', () => {
    const wait = (held: number): number => {
      const { a, go } = duel('breath', 1, 200);
      go(held, B.Skill1);
      go(200 - held);
      return a.cd[0];
    };
    expect(wait(12)).toBeLessThan(wait(100));
  });
});

describe("Heaven's spells", () => {
  it('Stained Glass breaks the shots of foes and splits those of its owner', () => {
    const { w, a, d, cast, go, has } = duel('pane', 1, 100);
    cast();
    go(20);
    arrow(w, d, a);
    go(30);
    expect(a.percent).toBe(0);
    d.x = 600;
    arrow(w, a, d);
    w.shots[0].x = has('pane')[0].x - 20;
    go(8);
    expect(w.shots).toHaveLength(3);
  });

  it('Angelus stuns whoever comes near', () => {
    const { d, cast, go, seen } = duel('angelus', 1, 200);
    cast();
    go(60);
    expect(seen).not.toContain('ring');
    d.x = 250;
    go(40);
    expect(seen).toContain('ring');
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Open Palm holds a foe aloft', () => {
    const { d, cast, go } = duel('palm', 1, 34);
    cast();
    go(24);
    expect(d.bind?.kind).toBe('light');
    expect(d.y).toBeLessThan(150);
  });

  it('Constellation cuts whoever stands between two stars', () => {
    const { a, d, cast, go, has } = duel('stars', 1, 300);
    cast();
    go(170);
    a.x += 110;
    cast();
    go(20);
    const [p, q] = has('star');
    expect(q).toBeDefined();
    d.x = (p.x + q.x) / 2;
    go(40);
    expect(d.percent).toBeGreaterThan(0);
  });

  it('Aegis sends a shot back and stuns whoever strikes it', () => {
    const shot = duel('aegis', 1, 110);
    shot.cast();
    arrow(shot.w, shot.d, shot.a);
    shot.go(60);
    expect(shot.a.percent).toBe(0);
    expect(shot.d.percent).toBeGreaterThan(0);
    const near = duel('aegis', 1, 24);
    near.cast();
    near.go(12);
    near.go(12, 0, B.Attack);
    expect(near.a.percent).toBe(0);
    expect(near.d.bind?.kind).toBe('stun');
  });

  it('Likeness stays behind, bursts when it is struck, and never throws its caster off a ledge', () => {
    const { a, d, cast, go, has } = duel('likeness', 1, 26);
    const { x } = a;
    cast();
    go(16);
    expect(has('likeness')[0].x).toBeCloseTo(x, 0);
    expect(a.x).toBeLessThan(x - 40);
    go(14, 0, B.Attack);
    expect(has('likeness')).toHaveLength(0);
    expect(d.percent).toBeGreaterThan(0);
    for (const gap of [20, 50, 80]) {
      const mine = newBuild('heaven');
      mine.skills[0] = { id: 'likeness', rank: 1 };
      const m = new ArenaMatch(STAGES[0], [mine, newBuild('hell')], 1);
      m.t = COUNTDOWN;
      const [f] = m.world.fighters;
      let edge = f.x;
      while (m.world.map.floorBelow(edge, f.y - 4, 2) !== null) edge -= 2;
      f.x = edge + gap;
      f.facing = 1;
      for (let i = 0; i < 90; i++) m.step([i < 2 ? B.Skill1 : 0, 0]);
      expect(f.grounded, `${gap} from the edge`).toBe(true);
    }
  });

  it('Halo Throw comes back sooner to whoever catches it', () => {
    const wait = (rank: number): number => {
      const { a, cast, go } = duel('halo', rank, 300);
      cast();
      go(110);
      return a.cd[0];
    };
    expect(wait(2)).toBeLessThan(wait(1));
  });

  it('Cherub shoots when its owner strikes', () => {
    const { w, cast, go } = duel('cherub', 1, 120);
    cast();
    go(40);
    expect(w.shots).toHaveLength(0);
    go(14, B.Attack);
    expect(w.shots.length).toBeGreaterThan(0);
  });
});

describe('fused spells', () => {
  it('Gibbet hangs a foe up for three blows', () => {
    const { a, d, cast, go } = duel('gibbet', 1, 80);
    cast();
    let n = 0;
    while (d.bind?.kind !== 'gibbet' && n++ < 80) go(1);
    expect(d.bind?.kind).toBe('gibbet');
    expect(d.bind?.blows).toBe(3);
    a.x = d.x - 20;
    go(8, B.Attack);
    expect(d.bind?.blows ?? 0).toBeLessThan(3);
  });

  it('Blood Debt spares its owner at first, then asks for half', () => {
    const { a, d, cast, go } = duel('blooddebt', 1, 24);
    cast();
    go(20);
    go(3, 0, B.Attack);
    go(20);
    expect(a.debt).toBeGreaterThan(0);
    expect(a.percent).toBe(0);
    d.x += 200;
    go(150);
    expect(a.debt).toBe(0);
    expect(a.percent).toBeGreaterThan(0);
  });

  it('Mirror Moon turns shots, and can be thrown', () => {
    const { w, a, d, cast, go, has } = duel('mirrormoon', 1, 120);
    cast();
    go(30);
    expect(has('moon')).toHaveLength(1);
    for (let i = 0; i < 4; i++) {
      arrow(w, d, a);
      go(9);
    }
    const spared = a.percent;
    a.percent = 0;
    a.build.skills[0] = null;
    w.things = [];
    for (let i = 0; i < 4; i++) {
      a.invuln = 0;
      arrow(w, d, a);
      go(9);
    }
    go(30);
    expect(spared).toBeLessThan(a.percent);
  });

  it('Second Self strikes when its owner does', () => {
    const { a, d, cast, go, has } = duel('secondself', 1, 150);
    cast();
    go(60);
    expect(has('second')).toHaveLength(1);
    expect(d.percent).toBe(0);
    go(14, B.Attack);
    go(10);
    expect(Math.abs(d.x - a.x)).toBeGreaterThan(80);
    expect(d.percent).toBeGreaterThan(0);
  });
});
