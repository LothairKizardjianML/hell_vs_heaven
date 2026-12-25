import { describe, expect, it } from 'vitest';
import { bossOf } from '../src/content/bosses';
import { CHUNKS, CHUNK_H, CHUNK_W, GROUND_ROW } from '../src/content/rooms';
import { newBuild } from '../src/sim/build';
import { Contact, applyHit } from '../src/sim/combat';
import { newEnemy } from '../src/sim/enemies';
import { newFighter } from '../src/sim/fighter';
import { buildRoom, RivalRun, RunSession } from '../src/sim/run';
import { T, TILE, TileMap } from '../src/sim/tilemap';
import { World } from '../src/sim/world';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';

/** Tiles a jump and one air jump can climb. The real figure is about 7.8. */
const CLIMB = 7;

/** Flood of standing spots, using jumps shorter than the real ones to be safe. */
function reachable(map: TileMap, sx: number, sy: number): Set<number> {
  const clear = (x: number, y: number): boolean => !map.solid(x, y) && !map.solid(x, y - 1);
  const stands = (x: number, y: number): boolean => {
    const t = map.get(x, y + 1);
    return clear(x, y) && (t === T.Solid || t === T.Platform || map.get(x, y) === T.Hazard);
  };
  const key = (x: number, y: number): number => y * map.w + x;
  const seen = new Set<number>();
  // State: tile plus how many more tiles can be climbed before landing.
  const best = new Map<number, number>();
  const queue: [number, number, number][] = [[sx, sy, CLIMB]];
  while (queue.length) {
    const [x, y, climb0] = queue.pop()!;
    const climb = stands(x, y) ? CLIMB : climb0;
    if ((best.get(key(x, y)) ?? -1) >= climb) continue;
    best.set(key(x, y), climb);
    if (stands(x, y)) seen.add(key(x, y));
    for (const [dx, dy, cost] of [
      [1, 0, 0.5],
      [-1, 0, 0.5],
      [0, -1, 1],
      [0, 1, 0],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      const left = climb - cost;
      if (left < 0 || ny < 1 || ny >= map.h || !clear(nx, ny)) continue;
      queue.push([nx, ny, left]);
    }
  }
  return seen;
}

describe('rooms', () => {
  it('has well-formed chunks that meet at ground level', () => {
    for (const c of CHUNKS) {
      expect(c.length).toBe(CHUNK_H);
      for (const row of c) expect(row.length).toBe(CHUNK_W);
      for (const x of [0, CHUNK_W - 1]) {
        expect(c[GROUND_ROW][x]).toBe('#');
        expect(c[GROUND_ROW - 1][x]).not.toBe('#');
      }
      expect(c.join('')).toContain('g');
    }
  });

  it('can always be crossed, and every foe can be reached', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = buildRoom(new Rng(seed), 4);
      const spots = reachable(r.map, 3, r.floor / TILE - 1);
      const has = (x: number, y: number): boolean =>
        spots.has((y / TILE - 1) * r.map.w + Math.floor(x / TILE));
      expect(has(r.exitX + 40, r.floor), `exit, seed ${seed}`).toBe(true);
      for (const g of r.ground)
        expect(has(g.x, g.y), `foe at ${g.x},${g.y}, seed ${seed}`).toBe(true);
    }
  });
});

/**
 * Opens with a card, then plays with every foe removed. It skips the walk to each chest and
 * door, since other tests check that they can be reached.
 */
function playRooms(s: RunSession, frames: number): void {
  for (let i = 0; i < frames; i++) {
    const { fighter: f, world, pick } = s;
    for (const e of world.enemies) e.hp = Math.min(e.hp, 1);
    if (world.enemies.length > 0 && i % 20 === 0) {
      // Drops each foe on a burning tick so that rewards are paid as usual.
      world.enemies.forEach((e) => (e.burn = { stacks: 1, ticks: 2, dmg: 99, t: 19, from: f }));
    }
    const beat = i % 8 < 3;
    if (pick) s.update(beat ? B.Attack : 0);
    else if (s.cleared) {
      const goal = s.chest && !s.chest.open ? s.chest : s.portals[0];
      if (Math.abs(goal.x - f.x) > 60)
        Object.assign(f, { x: goal.x - 40, y: goal.y, vx: 0, vy: 0 });
      const near = Math.abs(goal.x - f.x) < 8;
      const dir = near ? 0 : goal.x > f.x ? B.Right : B.Left;
      const blocked = f.wall !== 0 || !f.grounded;
      s.update(dir | (near && beat ? B.Up : 0) | (blocked && i % 24 < 14 ? B.Jump : 0));
    } else s.update(0);
  }
}

describe('bosses', () => {
  /** Goes on to the n-th room of a hunt, by whatever doors. */
  const reach = (s: RunSession, n: number): RunSession => {
    while (s.visited < n) {
      s['clear']();
      s['enter'](s.portals[0].type);
    }
    return s;
  };

  it('are other ones in the next room, and in the order of the match', () => {
    const s = reach(new RunSession('hell', 5), 5);
    const names = [s.news?.title];
    for (const room of [10, 15]) names.push(reach(s, room).news?.title);
    expect(new Set(names).size).toBe(3);
    expect(s.build.lords).toHaveLength(5);
  });

  it('have a trait from the second round on, never the same one twice in a hunt', () => {
    const first = reach(new RunSession('hell', 5), 5);
    expect(first.world.enemies).toHaveLength(1);
    expect(first.world.enemies[0].traits).toEqual([]);
    // Hell hunts in Heaven's land, so Heaven's lords come first.
    expect(first.world.enemies[0].faction).toBe('heaven');
    expect(first.news?.title).toBe(bossOf(first.world.enemies[0]).name);
    for (let seed = 1; seed <= 20; seed++) {
      const s = reach(new RunSession('hell', seed, 0, newBuild('hell')), 5);
      const [a] = s.world.enemies[0].traits;
      const [b] = reach(s, 10).world.enemies[0].traits;
      expect(a).toBeTruthy();
      expect(b).toBeTruthy();
      expect(b).not.toBe(a);
      expect(['legion', 'herald']).not.toContain(a);
    }
  });

  it('come as a pair in the third boss room, and leave one trophy between them', () => {
    const s = reach(new RunSession('heaven', 3, 0, newBuild('heaven')), 15);
    const [a, b] = s.world.enemies;
    expect(s.world.enemies.map((e) => e.kind)).toEqual(['boss', 'boss']);
    expect(new Set([a.faction, b.faction]).size).toBe(2);
    expect(s.news?.title).toBe(`${bossOf(a).name} and ${bossOf(b).name}`);
    const { trophies } = s.build;
    s.world.emit('bosskill', a.x, a.y, {});
    a.dead = true;
    s['readEvents']();
    expect(b.phase).toBe(2);
    expect(s.build.trophies).toBe(trophies);
    s.world.drain();
    b.dead = true;
    s.world.emit('bosskill', b.x, b.y, {});
    s['readEvents']();
    expect(s.build.trophies).toBe(trophies + 1);
  });

  it('have more health in later hunts', () => {
    const health = (carry: ReturnType<typeof newBuild> | null): number =>
      reach(new RunSession('hell', 5, 0, carry), 5).world.enemies[0].maxHp;
    expect(health(newBuild('hell'))).toBeGreaterThan(health(null) * 1.4);
  });

  it('strike one at a time when there are two', () => {
    const s = reach(new RunSession('hell', 3, 0, newBuild('hell')), 15);
    const [a, b] = s.world.enemies;
    let turns = 0;
    for (let i = 0; i < 3000; i++) {
      s.fighter.hp = s.fighter.stats.maxHp;
      s.update(0);
      s.world.drain();
      const busy = [a, b].filter((e) => e.state === 'windup' || e.state === 'strike');
      expect(busy.length).toBeLessThan(2);
      turns += busy.length;
    }
    expect(turns).toBeGreaterThan(500);
  });

  it('leave a gap in the rain that the player can reach in time', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const map = new TileMap(40, 12, true);
      for (let x = 0; x < 40; x++) for (let y = 10; y < 12; y++) map.set(x, y, T.Solid);
      const w = new World('run', map, new Rng(seed));
      const f = newFighter(w, 0, newBuild('hell'), 60 + seed * 17, 160);
      const e = newEnemy(w, 'boss', 'hell', 320, 160, 10, false, 1);
      e.state = 'strike';
      e.pattern = 'rain';
      w.fighters.push(f);
      w.enemies.push(e);
      w.step([0]);
      expect(w.zones.length).toBeGreaterThan(8);
      const safe = (x: number): boolean =>
        w.zones.every((z) => Math.abs(z.x - x) > z.w / 2 + f.w / 2);
      const reach = f.stats.speed * w.zones[0].delay * 0.85;
      let found = false;
      for (let x = Math.max(24, f.x - reach); x <= Math.min(616, f.x + reach); x += 2)
        found ||= safe(x);
      expect(found, `seed ${seed}`).toBe(true);
    }
  });
});

describe('room twists', () => {
  type Inner = { enter(type: string, twist: string): void };
  const room = (twist: string, seed = 4): RunSession => {
    const s = new RunSession('hell', seed);
    s.update(0);
    s.pick = null;
    s.build.coins = 0;
    (s as unknown as Inner).enter('spell', twist);
    s.fighter.stats.maxHp = s.fighter.hp = 1e6;
    return s;
  };
  const wipe = (s: RunSession): void => {
    for (const e of s.world.enemies)
      e.burn = { stacks: 1, ticks: 2, dmg: 1e6, t: 19, from: s.fighter };
    s.update(0);
  };

  it('send a second wave in an ambush before the room opens', () => {
    const s = room('ambush');
    // Foes cannot be hurt while they appear.
    const wait = (): void => {
      for (let i = 0; i < 90; i++) {
        // Whoever levels up meanwhile gets to choose later.
        s.pick = null;
        s.update(0);
      }
      s.pick = null;
    };
    wait();
    wipe(s);
    s.update(0);
    expect(s.cleared).toBe(false);
    expect(s.outcome).toBe('Here they come!');
    expect(s.world.enemies.length).toBeGreaterThan(1);
    wait();
    wipe(s);
    s.update(0);
    expect(s.cleared).toBe(true);
  });

  it('let a gold thief get away in the end, so the room can always be cleared', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = room('thief', seed);
      const thief = s.world.enemies.find((e) => e.thief > 0)!;
      s.world.enemies = [thief];
      s.fighter.x = thief.x - 60;
      s.fighter.y = thief.y;
      for (let i = 0; i < 60 * 17 && !s.cleared; i++) s.update(0);
      expect(s.cleared, `seed ${seed}`).toBe(true);
      expect(s.outcome).toBe('It got away');
    }
  });

  it('bring in an invader, who must fall before the room opens', () => {
    const s = room('invader');
    expect(s.invader).toBeNull();
    for (let i = 0; i < 90; i++) s.update(0);
    wipe(s);
    s.update(0);
    // Beating everyone early only makes it come sooner.
    const knight = s.invader!;
    expect(knight.faction).toBe('heaven');
    expect(s.cleared).toBe(false);
    for (let i = 0; i < 40; i++) s.update(0);
    wipe(s);
    s.update(0);
    expect(s.cleared).toBe(true);
    expect(s.outcome).toBe('Invader defeated');
  });

  it("let heavy hits and blows from behind through an invader's guard, but not light ones", () => {
    const s = room('invader');
    for (let i = 0; i < 230; i++) s.update(0);
    const { world: w, fighter: f } = s;
    const e = s.invader!;
    const guard = (): void => {
      Object.assign(e, { state: 'guard', t: 0, hitstop: 0, facing: 1, hp: 1000 });
    };
    const blow = (side: 1 | -1, heavy: boolean): Contact => {
      guard();
      f.x = e.x + side * 20;
      return applyHit(
        w,
        e,
        {
          dmg: 10,
          angle: 30,
          base: 2,
          growth: 0,
          dir: side > 0 ? -1 : 1,
          heavy,
          source: 'melee',
          element: 'fire',
          attacker: f,
        },
        e.x,
        e.y,
      );
    };
    expect(blow(1, false)).toBe(Contact.Block);
    expect(e.hp).toBe(1000);
    expect(blow(-1, false)).toBe(Contact.Hit);
    expect(blow(1, true)).toBe(Contact.Hit);
    expect(e.hp).toBeLessThan(1000);
    expect(e.state).toBe('stun');
    expect(e.stun).toBe(60);
  });

  it('pay well for a caught thief and for cursed foes', () => {
    const coins = (twist: string): number => {
      const s = room(twist);
      for (let i = 0; i < 90; i++) s.update(0);
      s.world.pickups = [];
      wipe(s);
      return s.world.pickups.filter((p) => p.kind === 'coin').length / s.kills;
    };
    expect(coins('cursed')).toBeGreaterThanOrEqual(2);
    expect(coins('thief')).toBeGreaterThan(coins('ambush'));
  });
});

describe('RunSession', () => {
  it('goes through rooms, chests and doors, and grows a build', () => {
    const s = new RunSession('heaven', 11);
    playRooms(s, 60 * 90);
    expect(s.room).toBeGreaterThan(4);
    expect(s.build.level).toBeGreaterThan(2);
    expect(s.build.skills[0]).not.toBeNull();
    expect(Number.isFinite(s.fighter.x + s.fighter.hp)).toBe(true);
  });

  it('gives both players the same first rooms from one seed', () => {
    const a = new RunSession('hell', 5, 0);
    const b = new RunSession('heaven', 5, 1);
    expect([...a.world.map.data]).toEqual([...b.world.map.data]);
  });

  it('brings a fallen player back, and leaves half the purse where they fell', () => {
    const s = new RunSession('hell', 3);
    s.pick = null;
    s.build.coins = 101;
    for (let i = 0; i < 40; i++) s.update(i === 30 ? B.Attack : 0);
    const have = s.build.coins;
    s.world.enemies.length = 0;
    s.fighter.hp = 0;
    s.update(0);
    expect(s.fighter.state).toBe('dead');
    const grave = s.grave!;
    expect(grave.coins).toBe(Math.ceil(have / 2));
    expect(s.build.coins).toBe(have - grave.coins);
    // Far from the start of the room, or coming back would pick it up at once.
    grave.x = 400;
    for (let i = 0; i < 130; i++) s.update(0);
    expect(s.fighter.state).not.toBe('dead');
    expect(s.fighter.hp).toBeGreaterThan(50);
    expect(s.build.coins).toBe(have - grave.coins);
    grave.x = s.fighter.x;
    s.update(0);
    expect(s.grave).toBeNull();
    expect(s.build.coins).toBe(have);
  });

  it('loses an older purse for good when the player falls again', () => {
    const s = new RunSession('hell', 3);
    s.pick = null;
    s.build.coins = 100;
    for (let i = 0; i < 40; i++) s.update(i === 30 ? B.Attack : 0);
    s.world.enemies.length = 0;
    const fall = (): void => {
      s.fighter.hp = 0;
      s.update(0);
      s.grave!.x = 400;
    };
    fall();
    for (let i = 0; i < 130; i++) s.update(0);
    const first = s.grave;
    const have = s.build.coins;
    fall();
    expect(s.grave).not.toBe(first);
    expect(s.grave!.coins).toBe(Math.ceil(have / 2));
    expect(s.build.coins + s.grave!.coins).toBe(have);
  });
});

describe('RivalRun', () => {
  it('ends with a stronger build on a higher difficulty', () => {
    const count = (d: 'easy' | 'hard'): number => {
      const r = new RivalRun('hell', 9, d);
      for (let i = 0; i <= 100; i++) r.update(i / 100);
      return r.build.level + r.build.relics.length;
    };
    expect(count('hard')).toBeGreaterThan(count('easy'));
  });
});
