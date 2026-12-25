import { text } from '../art/font';
import { drawAhead } from '../art/sprites';
import type { TrackId } from '../audio/music';
import { music } from '../audio/music';
import type { Faction } from '../content/factions';
import type { Input } from '../input/input';
import type { Difficulty } from '../sim/run';
import type { Series } from '../sim/series';

/** The whole picture is laid out on this many units, whatever the window size. */
export const SCREEN_W = 640;
export const SCREEN_H = 360;

export interface Scene {
  update(): void;
  draw(g: CanvasRenderingContext2D): void;
}

export interface MatchConfig {
  solo: boolean;
  factions: [Faction, Faction];
  difficulty: Difficulty;
  seed: number;
  /** Length of a full phase 1. */
  seconds: number;
  /** Whether phase 1 is shorter from the second round on. */
  short: boolean;
  /** Score and characters, carried from round to round. */
  series: Series;
}

const FADE = 14;
/** Time each step may spend on drawing sprites before they are needed. */
const AHEAD_MS = 2;

/** Holds the current scene and fades between scenes. */
export class Game {
  scene: Scene | null = null;
  /** Seconds since the start, for idle motion. */
  time = 0;
  private next: (() => Scene) | null = null;
  private fade = 0;

  constructor(
    readonly input: Input,
    /** Length of phase 1 in seconds. Five minutes, unless the address asks for less. */
    readonly runSeconds: number,
  ) {}

  /** Switches scene behind a fade. The new one is built while the screen is dark. */
  go(make: () => Scene): void {
    if (this.next) return;
    this.next = make;
    this.fade = FADE;
  }

  track(id: TrackId): void {
    music.play(id);
  }

  update(): void {
    this.time += 1 / 60;
    this.input.sample();
    if (this.next) {
      if (--this.fade <= 0) {
        this.scene = this.next();
        this.next = null;
        this.fade = -FADE;
      }
      return;
    }
    if (this.fade < 0) this.fade++;
    this.scene?.update();
    drawAhead(AHEAD_MS);
  }

  draw(g: CanvasRenderingContext2D): void {
    this.scene?.draw(g);
    const { notice } = this.input;
    if (notice.left > 0)
      text(g, notice.text, SCREEN_W / 2, 346, {
        align: 'center',
        color: 0xffe9a0,
        alpha: Math.min(1, notice.left / 20),
      });
    const dark = this.next ? 1 - this.fade / FADE : -this.fade / FADE;
    if (dark > 0) {
      g.fillStyle = `rgba(6,3,9,${Math.min(1, dark)})`;
      g.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }
  }
}
