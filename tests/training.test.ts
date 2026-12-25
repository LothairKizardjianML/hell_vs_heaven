import { describe, expect, it } from 'vitest';
import { B } from '../src/core/buttons';
import { ROW } from '../src/sim/bag';
import { ROUTES } from '../src/content/movesets';
import type { MoveId } from '../src/content/weapons';
import { keysOf } from '../src/sim/routes';
import { LESSONS, Training, fillButtons } from '../src/sim/training';

/** Plays a lesson with simple inputs and reports how many frames it took. */
function solve(t: Training, limit = 60 * 40): number {
  const at = t.index;
  const title = t.lesson!.title;
  for (let i = 0; i < limit; i++) {
    const [me, dummy] = t.match.world.fighters;
    const dx = dummy.x - me.x;
    const side = dx > 0 ? B.Right : B.Left;
    const tap = i % 8 < 2;
    const near = Math.abs(dx) < 26 && me.grounded;
    const walk = near ? 0 : side;
    const face = Math.sign(dx) === me.facing ? 0 : side;
    const route = Object.values(ROUTES)
      .flat()
      .find((r) => r.name === title);
    let input = 0;
    if (route) {
      const gap = Math.abs(dx);
      if (me.state === 'attack' && me.connected) {
        input = keysOf(route.steps[t.stringed] as MoveId, Math.sign(dx));
        if (!tap) input &= ~(B.Attack | B.Heavy);
      } else if (me.state !== 'free') input = 0;
      // Drops off the platform that the lesson before may have ended on.
      else if (me.grounded && me.y < dummy.y - 20) input = i % 30 < 15 ? B.Down : 0;
      else if (gap > 26 || !me.grounded) input = side;
      else if (gap < 8) input = side ^ (B.Left | B.Right);
      else if (Math.sign(dx) !== me.facing) input = side;
      else if (dummy.state === 'free' && me.combo === 0) input = tap ? B.Attack : 0;
    } else if (title === 'Jump twice') input = i % 20 < 10 ? B.Jump : 0;
    else if (['Knock it out', 'Heavy attack', 'Combo'].includes(title) && me.y < dummy.y - 30)
      // Drops off the platform that the lesson before may have ended on.
      input = me.grounded && i % 30 < 15 ? B.Down : 0;
    else if (title === 'Combo' || title === 'Break a shield')
      input = walk | (near ? face | (tap ? B.Attack : 0) : 0);
    else if (title === 'Aim upward') {
      const under = Math.abs(dx) < 10;
      input = under ? B.Up | (dummy.y < me.y - 14 && tap ? B.Attack : 0) : side;
    } else if (title === 'Heavy attack') input = walk | (near && i % 100 < 80 ? face | B.Heavy : 0);
    else if (title === 'Knock it out') input = walk | (near && i % 60 < 40 ? face | B.Heavy : 0);
    else if (title === 'Dash') input = i % 60 < 3 ? B.Dash | side : 0;
    else if (title === 'Block') input = t.warning || dummy.state === 'attack' ? B.Block : 0;
    else if (title === 'Perfect block')
      input = dummy.state === 'attack' && dummy.moveT >= 2 ? B.Block : 0;
    else if (title === 'Claim a soul') {
      const s = t.match.world.soul;
      const sx = (s?.x ?? me.x) - me.x;
      const close = Math.abs(sx) < 16;
      const go = sx > 0 ? B.Right : B.Left;
      input = close ? (me.grounded && i % 30 < 12 ? B.Jump : B.Up | (tap ? B.Attack : 0)) : go;
    } else if (title === 'Cast a spell') input = tap ? B.Skill1 : 0;
    else if (title === 'Cast what you made')
      input = Math.abs(dx) < 70 ? face | (tap ? B.Skill1 : 0) : side;
    else if (title === 'Three marks')
      input = Math.abs(dx) < 90 ? face | (tap ? B.Skill1 : 0) : side;
    else if (title === 'Eruption') {
      if (dummy.burn) input = walk | (near && i % 30 < 4 ? face | B.Heavy : 0);
      else input = Math.abs(dx) > 100 ? side : face | (tap ? B.Skill1 : 0);
    } else if (title.startsWith('Fuse two'))
      input = !tap ? 0 : !t.bag ? B.Bag : t.bag.row < ROW.forge ? B.Down : B.Attack;
    else if (title === 'Rising uppercut')
      input = me.grounded ? (tap ? B.Jump : 0) : B.Up | (tap ? B.Heavy : 0);
    else if (title === 'Glide') input = me.vy > 0.5 || i % 14 < 8 ? B.Jump : 0;
    t.step(input);
    t.match.world.drain();
    if (t.index !== at) return i;
  }
  return Infinity;
}

describe('training', () => {
  for (const faction of ['hell', 'heaven'] as const)
    it(`can be finished by doing what each lesson of ${faction} asks`, () => {
      const t = new Training(faction, 3);
      const titles = t.lessons.map((l) => l.title);
      expect(titles.includes('Rising uppercut')).toBe(faction === 'hell');
      expect(titles.includes('Glide')).toBe(faction === 'heaven');
      while (t.lesson) {
        const { title } = t.lesson;
        expect(solve(t), title).toBeLessThan(Infinity);
      }
      expect(t.done).toBe(true);
    });

  it('counts nothing while the player stands still', () => {
    for (const faction of ['hell', 'heaven'] as const) {
      const t = new Training(faction, 5);
      for (let k = 0; k < t.lessons.length; k++) {
        t.index = k;
        for (let i = 0; i < 400; i++) {
          t.step(0);
          t.match.world.drain();
        }
        expect(t.index, t.lessons[k].title).toBe(k);
        expect(t.count, t.lessons[k].title).toBe(0);
      }
    }
  });

  it('never ends, and lets a lesson be skipped', () => {
    const t = new Training('hell', 1);
    t.step(B.Skill2);
    expect(t.index).toBe(1);
    t.index = 99;
    for (let i = 0; i < 60 * 60 * 5; i++) {
      t.step(0);
      t.match.world.drain();
    }
    expect(t.match.winner).toBeNull();
  });

  it('gives the relic back if it was sold, so the fusion can always be made', () => {
    const t = new Training('heaven', 2);
    t.index = t.lessons.findIndex((l) => l.gift);
    const { build } = t.match.world.fighters[0];
    const tap = (b: number): void => {
      for (let i = 0; i < 8; i++) t.step(0);
      t.step(b);
    };
    tap(B.Bag);
    expect(build.bag).toHaveLength(1);
    tap(B.Heavy);
    expect(build.bag).toHaveLength(0);
    tap(B.Bag);
    t.step(0);
    expect(t.bag).toBeNull();
    expect(build.bag).toHaveLength(1);
  });

  it('names only real buttons', () => {
    for (const l of LESSONS) expect(fillButtons(l.text, (b) => `<${b}>`)).not.toMatch(/[{}]/);
    expect(fillButtons('Hold {Up}', () => 'W')).toBe('Hold W');
  });
});
