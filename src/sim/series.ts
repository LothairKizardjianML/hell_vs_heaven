import { rollChoices, type Build, type Choice } from './build';
import type { Fighter } from './entities';
import { Habits } from './habits';
import type { RivalRun } from './run';
import { DECREE_IDS, type Decree } from '../content/decrees';
import { clamp } from '../core/math';
import type { Rng } from '../core/rng';

export const LENGTHS = [3, 5, 7] as const;
export type BestOf = (typeof LENGTHS)[number];

/** Part of the full phase 1 that is left from the second round on, when hunts are short. */
const SHORT_HUNT = 0.6;
/** Rough minutes a duel takes, with the screens around it. */
const DUEL_MINUTES = 1.75;

/** Share of the full phase 1 that a round has. */
export const huntShare = (round: number, short: boolean): number =>
  short && round > 1 ? SHORT_HUNT : 1;

/** Rough length of a match in minutes: at its quickest, and if every round is needed. */
export function matchMinutes(bestOf: BestOf, short: boolean, hunt = 5): [number, number] {
  const total = (rounds: number): number => {
    let sum = rounds * DUEL_MINUTES;
    for (let r = 1; r <= rounds; r++) sum += hunt * huntShare(r, short);
    return Math.round(sum);
  };
  return [total((bestOf + 1) / 2), total(bestOf)];
}

/** Levels behind the winner at which the loser also gets a free power-up. */
export const COMEBACK_GAP = 3;
const COMEBACK_COINS = 75;
const COINS_PER_LEVEL = 15;
/** More coins for every further round behind, and the rounds behind that earn a power-up as well. */
const COINS_PER_ROUND = 60;
export const COMEBACK_ROUNDS = 2;

/** What one player did in phase 1. */
export interface RunTally {
  rooms: number;
  kills: number;
  deaths: number;
}
export type FightTally = Fighter['tally'];

/** What the loser of a round is given before the next one. */
export interface Comeback {
  player: 0 | 1;
  coins: number;
  /** Three cards to choose from, or none if the players are close in level and in rounds. */
  cards: Choice[];
  /** Three rules, one of which the loser names for the next duel. */
  decrees: Decree[];
}

/** A whole match: phase 1 and phase 2, over and over, until one side has most of the rounds. */
export class Series {
  readonly wins: [number, number] = [0, 0];
  /** Winner of each round so far. */
  readonly history: (0 | 1)[] = [];
  /** Both characters, once the first phase 1 is over. They are kept between rounds. */
  builds: [Build, Build] | null = null;
  /** The computer's phase 1, when there is one. */
  rival: RivalRun | null = null;
  /** What the computer has learned of the way its foe attacks. */
  readonly habits = new Habits();
  /** The rule of the coming duel. The first round has none. */
  decree: Decree | null = null;
  readonly runs: [RunTally, RunTally] = [
    { rooms: 0, kills: 0, deaths: 0 },
    { rooms: 0, kills: 0, deaths: 0 },
  ];
  readonly fights: [FightTally, FightTally] = [
    { dealt: 0, kills: 0, bestCombo: 0, hits: 0 },
    { dealt: 0, kills: 0, bestCombo: 0, hits: 0 },
  ];

  constructor(readonly bestOf: BestOf) {}

  /** The round being played, from 1. */
  get round(): number {
    return this.history.length + 1;
  }

  get target(): number {
    return (this.bestOf + 1) / 2;
  }

  /** Whether the coming duel settles the match for both sides. It is fought with a life more. */
  get decider(): boolean {
    return this.wins.every((n) => n === this.target - 1);
  }

  get champion(): 0 | 1 | null {
    return this.wins[0] >= this.target ? 0 : this.wins[1] >= this.target ? 1 : null;
  }

  addRun(builds: [Build, Build], tally: readonly RunTally[]): void {
    this.builds = builds;
    this.runs.forEach((total, i) => {
      total.rooms += tally[i].rooms;
      total.kills += tally[i].kills;
      total.deaths += tally[i].deaths;
    });
  }

  addFight(winner: 0 | 1, tally: readonly FightTally[]): void {
    this.wins[winner]++;
    this.history.push(winner);
    this.fights.forEach((total, i) => {
      total.dealt += tally[i].dealt;
      total.kills += tally[i].kills;
      total.hits += tally[i].hits;
      total.bestCombo = Math.max(total.bestCombo, tally[i].bestCombo);
    });
  }

  /**
   * Pays the loser of the last round, draws cards if they are far behind, and lets them
   * name the next decree. The caller applies what they choose. Call once per round.
   */
  comeback(rng: Rng): Comeback {
    const winner = this.history[this.history.length - 1];
    const player = winner === 0 ? 1 : 0;
    const build = this.builds![player];
    const gap = Math.max(0, this.builds![winner].level - build.level);
    const behind = clamp(this.wins[winner] - this.wins[player], 1, 3);
    const coins =
      COMEBACK_COINS + COINS_PER_LEVEL * Math.min(gap, 5) + COINS_PER_ROUND * (behind - 1);
    build.coins += coins;
    const far = gap >= COMEBACK_GAP || behind >= COMEBACK_ROUNDS;
    const cards = far ? rollChoices(build, 'level', rng, build.level) : [];
    const decrees = rng.shuffle(DECREE_IDS.filter((d) => d !== this.decree)).slice(0, 3);
    this.decree = null;
    return { player, coins, cards, decrees };
  }
}
