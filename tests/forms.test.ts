import { describe, expect, it } from 'vitest';
import { FORMS, type Form } from '../src/content/forms';
import { SKILLS, type SkillId } from '../src/content/skills';
import { STAGES } from '../src/content/stages';
import { otherFaction } from '../src/content/factions';
import { B } from '../src/core/buttons';
import { Rng } from '../src/core/rng';
import { ArenaMatch, COUNTDOWN } from '../src/sim/arena';
import {
  applyChoice,
  describeChoice,
  newBuild,
  rollChoices,
  skillChoices,
  type Build,
  type SkillSlot,
} from '../src/sim/build';
import { MARKS } from '../src/sim/combat';

const IDS = Object.keys(FORMS) as SkillId[];
const BOTH = [1, 2] as const;

/** A duel where the first fighter holds a skill and the other stands `gap` away. */
function duel(slots: [SkillSlot, SkillSlot | null], gap: number) {
  const { faction } = SKILLS[slots[0].id];
  const mine: Build = { ...newBuild(faction), skills: slots };
  const m = new ArenaMatch(STAGES[0], [mine, newBuild(otherFaction(faction))], 5);
  m.t = COUNTDOWN;
  for (let i = 0; i < 40; i++) m.step([0, 0]);
  const [a, d] = m.world.fighters;
  a.facing = 1;
  d.x = a.x + gap;
  const run = (n: number, mine = 0, theirs = 0): void => {
    for (let i = 0; i < n; i++) m.step([mine, theirs]);
  };
  return { m, w: m.world, a, d, run };
}
const evolved = (id: SkillId, form?: Form): SkillSlot => ({ id, level: 5, ...(form && { form }) });

describe('evolved skills', () => {
  it.each(IDS.flatMap((id) => BOTH.map((form) => [id, form] as const)))(
    '%s hurts a foe close by in its form %i',
    (id, form) => {
      const { d, run } = duel([evolved(id, form), null], 22);
      let most = 0;
      run(1, B.Skill1);
      for (let i = 0; i < 260; i++) {
        run(1);
        most = Math.max(most, d.percent);
      }
      expect(most).toBeGreaterThan(3);
    },
  );

  it('never hold a foe still for a whole volley of lances', () => {
    const { w, run } = duel([evolved('lance', 1), null], 60);
    run(1, B.Skill1);
    // The cast takes a moment before they rise.
    for (let i = 0; i < 30 && !w.shots.length; i++) run(1);
    const lances = w.shots.filter((s) => s.kind === 'lance');
    expect(lances).toHaveLength(7);
    expect(lances.filter((s) => s.hit.soft)).toHaveLength(4);
  });

  it('are offered for a skill at its highest level, both ways at once', () => {
    const b = newBuild('hell');
    b.skills = [{ id: 'meteor', level: 4 }, null];
    expect(skillChoices(b, new Rng(1)).some((c) => c.kind === 'skill' && c.form)).toBe(false);
    b.skills = [{ id: 'meteor', level: 5 }, evolved('rush', 1)];
    const cards = rollChoices(b, 'skill', new Rng(1), 6);
    const forms = cards.filter((c) => c.kind === 'skill' && c.form);
    expect(forms.map((c) => c.kind === 'skill' && [c.id, c.form])).toEqual([
      ['meteor', 1],
      ['meteor', 2],
    ]);
    expect(describeChoice(forms[0], b)).toMatchObject({ title: 'Starfall', evolves: true });
    applyChoice(b, forms[0]);
    expect(b.skills[0]).toEqual({ id: 'meteor', level: 5, form: 1 });
  });

  it('are lost with a skill that gets replaced, which its card says', () => {
    const b = newBuild('heaven');
    b.skills = [evolved('halo', 1), evolved('lance', 2)];
    const swap = skillChoices(b, new Rng(3)).find((c) => c.kind === 'skill' && c.replaces)!;
    expect(describeChoice(swap, b).text).toContain('loses its evolution');
    applyChoice(b, swap);
    expect(b.skills.filter((s) => s?.form)).toHaveLength(1);
  });

  it('Endless Hunt returns sooner after striking a foe', () => {
    const wait = (gap: number): number => {
      const { a, run } = duel([evolved('rush', 1), null], gap);
      run(1, B.Skill1);
      run(30);
      return a.cd[0];
    };
    expect(wait(40)).toBeLessThan(wait(-60) * 0.5);
  });

  it('Crimson Fervour hurries the other skill, not the pact itself', () => {
    const { a, run } = duel([evolved('bloodpact', 1), evolved('meteor')], 200);
    run(1, B.Skill1);
    run(20);
    a.cd = [400, 400];
    run(60);
    expect(a.cd).toEqual([340, 280]);
  });

  it('Mirror of Wrath answers a blow with light', () => {
    const { w, d, run } = duel([evolved('aegis', 1), null], 24);
    run(1, B.Skill1);
    run(10);
    d.facing = -1;
    run(1, 0, B.Attack);
    let lances = 0;
    for (let i = 0; i < 20; i++) {
      run(1);
      lances = Math.max(lances, w.shots.filter((s) => s.kind === 'lance').length);
    }
    expect(lances).toBeGreaterThan(0);
  });

  it("Pilgrim's Light goes wherever its owner goes", () => {
    const { w, a, run } = duel([evolved('sanctuary', 1), null], 200);
    run(1, B.Skill1);
    run(40);
    const from = a.x;
    run(40, B.Right);
    const ground = w.zones.find((z) => z.kind === 'sanctuary')!;
    expect(a.x).toBeGreaterThan(from + 30);
    expect(ground.x).toBeCloseTo(a.x, 5);
  });

  it('Spear of Dawn judges a foe at the first strike', () => {
    const { w, d, run } = duel([evolved('lance', 2), null], 90);
    expect(MARKS).toBeGreaterThan(1);
    run(1, B.Skill1);
    let judged = false;
    for (let i = 0; i < 70; i++) {
      run(1);
      judged ||= w.zones.some((z) => z.kind === 'verdict');
    }
    expect(judged).toBe(true);
    expect(d.percent).toBeGreaterThan(10);
  });
});

describe('Aegis', () => {
  it('bursts at its own level, whatever was cast while it held', () => {
    const burst = (other: SkillSlot | null): number => {
      const { a, d, run } = duel([evolved('aegis'), other], 300);
      run(1, B.Skill1);
      run(30);
      if (other) run(1, B.Skill2);
      run(60);
      d.percent = 0;
      for (let i = 0; i < 110 && a.aegis > 0; i++) {
        // Kept at its side, wherever the other skill took it.
        d.x = a.x + 50;
        d.y = a.y;
        d.vx = d.vy = 0;
        run(1);
      }
      run(8);
      return d.percent;
    };
    const plain = burst(null);
    expect(plain).toBeGreaterThan(5);
    expect(burst({ id: 'ascend', level: 1 })).toBeGreaterThan(plain * 0.6);
  });
});
