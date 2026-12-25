import type { Fighter } from './entities';
import type { MoveId } from '../content/weapons';
import { clamp } from '../core/math';

/** The ways to open an attack that a rival tells apart. */
export type Opening = 'light' | 'heavy' | 'air' | 'skill';

/** What a rival waits for, in the words of the versus screen. */
export const OPENINGS: Record<Opening, string> = {
  light: 'quick blows',
  heavy: 'heavy blows',
  air: 'blows from the air',
  skill: 'your skills',
};

const AIR: readonly MoveId[] = ['air', 'airSide', 'airUp', 'spike', 'slam'];
const HEAVY: readonly MoveId[] = ['heavy', 'heavyUp', 'heavyLow', 'finish'];

/** How much of an old habit is left with every new attack, so that a change is noticed. */
const FADE = 0.96;
/** Attacks to see before there is anything to say about them. */
const ENOUGH = 8;
/** Share of all attacks that surprises no more than any other, and that makes a habit. */
const USUAL = 0.35;
const HABIT = 0.55;

export function openingOf(f: Fighter): Opening | null {
  if (f.state === 'skill') return 'skill';
  if (f.state !== 'attack') return null;
  return AIR.includes(f.move) ? 'air' : HEAVY.includes(f.move) ? 'heavy' : 'light';
}

/** What a computer player remembers of how its foe attacks, from one duel to the next. */
export class Habits {
  private readonly seen: Record<Opening, number> = { light: 0, heavy: 0, air: 0, skill: 0 };
  private last: Opening | null = null;

  private get total(): number {
    return Object.values(this.seen).reduce((a, n) => a + n, 0);
  }

  /** Runs every frame. A string of blows counts once, since only its start can be foreseen. */
  watch(foe: Fighter): void {
    const now = openingOf(foe);
    if (now && now !== this.last) {
      for (const k of Object.keys(this.seen) as Opening[]) this.seen[k] *= FADE;
      this.seen[now]++;
    }
    this.last = now;
  }

  /** Share of the recent attacks that began this way, or null if too few were seen. */
  share(o: Opening): number | null {
    const { total } = this;
    return total < ENOUGH ? null : this.seen[o] / total;
  }

  /** How much likelier it is to answer an attack: more for the usual ones, less for the rare. */
  alert(o: Opening | null): number {
    const p = o && this.share(o);
    return p === null ? 1 : 1 + clamp((p - USUAL) * 1.5, -0.35, 0.9);
  }

  /** What it has come to expect, if its foe is that predictable. */
  get expected(): Opening | null {
    const all = Object.keys(this.seen) as Opening[];
    return all.find((o) => (this.share(o) ?? 0) >= HABIT) ?? null;
  }
}
