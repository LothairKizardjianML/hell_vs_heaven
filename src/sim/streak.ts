import type { Faction } from '../content/factions';

/** Slain foes that each rank of a streak asks for. */
export const RANKS = [4, 8, 12] as const;
const MOST = RANKS[RANKS.length - 1];

/** What each rank adds in the hunt: running speed, and experience. */
export const STREAK = { speed: 0.06, xp: 0.08 } as const;

/** Hell: frames without landing a blow before the streak fades, then frames for each kill lost. */
const HOLD = 150;
const FADE = 40;
/** Heaven: kills lost to a wound, and frames before another one can cost more. */
const WOUND = 2;
const MERCY = 90;

export const STREAK_NAMES: Record<Faction, { name: string; rule: string }> = {
  hell: { name: 'Slaughter', rule: 'Keep striking, or it fades' },
  heaven: { name: 'Unscathed', rule: 'Every wound takes some away' },
};

/**
 * Foes slain in a row during a hunt. Each side keeps its streak in its own way: Hell by never
 * ceasing to strike, Heaven by never being hurt.
 */
export class Streak {
  kills = 0;
  private quiet = 0;
  private mercy = 0;

  constructor(private readonly faction: Faction) {}

  get rank(): number {
    return RANKS.filter((n) => this.kills >= n).length;
  }

  /** How far it is to the most a streak can be, from 0 to 1. */
  get share(): number {
    return this.kills / MOST;
  }

  /** Whether it is slipping away right now. */
  get fading(): boolean {
    return this.kills > 0 && (this.faction === 'hell' ? this.quiet > HOLD : this.mercy > 0);
  }

  /** Counts slain foes. Returns true when they reach a new rank. */
  add(n: number): boolean {
    const before = this.rank;
    this.kills = Math.min(MOST, this.kills + n);
    return this.rank > before;
  }

  /** Runs every frame that the hunter could be fighting. */
  step(struck: boolean, hurt: boolean): void {
    if (this.faction === 'hell') {
      this.quiet = struck ? 0 : this.quiet + 1;
      if (this.quiet > HOLD && (this.quiet - HOLD) % FADE === 0) this.lose(1);
      return;
    }
    if (this.mercy > 0) this.mercy--;
    if (!hurt || this.mercy > 0) return;
    this.mercy = MERCY;
    this.lose(WOUND);
  }

  end(): void {
    this.kills = 0;
    this.quiet = 0;
    this.mercy = 0;
  }

  private lose(n: number): void {
    this.kills = Math.max(0, this.kills - n);
  }
}
