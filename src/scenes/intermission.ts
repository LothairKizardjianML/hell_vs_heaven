import { text } from '../art/font';
import { drawPlace, huntPlace, paintAhead } from '../art/place';
import { heroFor } from '../art/sprites';
import { play } from '../audio/sfx';
import { DECREES } from '../content/decrees';
import { FACTIONS, realmOf } from '../content/factions';
import { B } from '../core/buttons';
import { Rng } from '../core/rng';
import {
  DECREE_COLOR,
  TROPHY_COLOR,
  drawChoices,
  drawDecrees,
  drawPips,
  band,
  drawChampion,
  panel,
  rect,
} from '../render/ui';
import { applyChoice, describeChoice, type Build, type Choice } from '../sim/build';
import { wisest } from '../sim/decrees';
import { takeCard } from '../sim/run';
import type { Comeback } from '../sim/series';
import { SCREEN_H, SCREEN_W, type Game, type MatchConfig, type Scene } from './game';
import { RunScene } from './run-scene';

/** Frames before the cards or the prompt appear, so that nobody skips the score by accident. */
const REVEAL = 70;
const PICK_LOCK = 24;

/** Between rounds: the score, and a hand up for whoever lost. */
export class IntermissionScene implements Scene {
  private readonly builds: [Build, Build];
  private readonly gift: Comeback;
  private readonly winner: 0 | 1;
  /** The card taken, once there is one. */
  private taken: Choice | null = null;
  /** Frame on which the cards now on screen came up. */
  private shown = REVEAL;
  private sel = 1;
  private t = 0;

  constructor(
    private readonly game: Game,
    private readonly config: MatchConfig,
  ) {
    const { series, solo, seed } = config;
    const rng = new Rng(seed ^ (series.round * 0x9e3b));
    this.builds = series.builds!;
    this.winner = series.history[series.history.length - 1];
    this.gift = series.comeback(rng);
    if (solo && this.gift.player === 1) {
      if (this.gift.cards.length) this.taken = takeCard(this.builds[1], this.gift.cards, rng);
      series.decree = wisest(this.gift.decrees, this.builds[1], this.builds[0], rng);
    }
    game.track('menu');
    const sides = this.builds.map((b) => huntPlace(realmOf(b.faction), '', 1));
    paintAhead('gate', ...sides);
    play('clear');
  }

  /** What the loser still has to choose: the free power-up first, then the decree. */
  private get choosing(): 'card' | 'decree' | null {
    if (this.gift.cards.length > 0 && this.taken === null) return 'card';
    return this.config.series.decree === null ? 'decree' : null;
  }

  update(): void {
    this.t++;
    const { game, config, gift } = this;
    const { input } = game;
    if (this.t < REVEAL) return;
    if (this.choosing) {
      if (this.t < this.shown + PICK_LOCK) return;
      // Only the player who lost gets to choose.
      const mine = input.pressed[config.solo ? 0 : gift.player];
      const { nav } = input;
      const left = mine & B.Left || (config.solo && nav.left);
      const right = mine & B.Right || (config.solo && nav.right);
      if (left || right) {
        this.sel = (this.sel + (right ? 1 : 2)) % 3;
        play('move');
      }
      if (mine & (B.Attack | B.Jump) || (config.solo && nav.ok)) {
        if (this.choosing === 'card') {
          this.taken = gift.cards[this.sel];
          applyChoice(this.builds[gift.player], this.taken);
          play('levelup');
        } else {
          config.series.decree = gift.decrees[this.sel];
          play('gong');
        }
        this.sel = 1;
        this.shown = this.t;
      }
      return;
    }
    if (input.nav.ok && this.t > this.shown + 15) {
      play('gong');
      game.go(() => new RunScene(game, config));
    }
  }

  private name(i: number): string {
    return i === 0 ? 'Player 1' : this.config.solo ? 'Computer' : 'Player 2';
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time, input } = this.game;
    const { series } = this.config;
    drawPlace(g, 'gate', Math.sin(time * 0.12) * 30, -20, SCREEN_W, SCREEN_H, time);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x0a0708, 0.4);
    band(g, 320, 14, 700, 56, 0x0a0708, 0.8, false);
    band(g, 320, 230, 700, 112, 0x0a0708, 0.8, false);
    const top = FACTIONS[this.builds[this.winner].faction];
    text(g, `Round ${series.history.length}: ${this.name(this.winner)} wins`, 320, 26, {
      align: 'center',
      scale: 3,
      color: top.pale,
    });
    text(g, `Best of ${series.bestOf}, first to ${series.target}`, 320, 56, {
      align: 'center',
      color: 0xc4b8a0,
    });

    const same = this.builds[0].faction === this.builds[1].faction;
    for (const i of [0, 1] as const) {
      const b = this.builds[i];
      const f = FACTIONS[b.faction];
      const x = i ? 344 : 56;
      panel(g, x, 76, 240, 150, f.color, i === this.winner);
      const won = i === this.winner;
      const look = heroFor(b.faction, i === 1 && same, b.weapon);
      const cx = x + (i ? 180 : 60);
      drawChampion(g, look, won ? 'win' : 'crouch', time * 0.8, cx, 212, 3, i === 1);
      // Near the edge, clear of whatever the champion swings.
      const tx = x + (i ? 44 : 196);
      text(g, this.name(i), tx, 88, { align: 'center' });
      text(g, `${series.wins[i]}`, tx, 104, { align: 'center', scale: 6, color: f.color });
      drawPips(g, tx, 160, series.wins[i], series.target, f.color);
      text(g, `Level ${b.level}`, tx, 180, { align: 'center', color: 0xb8ccd4 });
      text(g, `${b.coins} ${f.soul}`, tx, 194, { align: 'center', color: 0xffe9a0 });
    }

    const { gift, taken } = this;
    const b = this.builds[gift.player];
    const f = FACTIONS[b.faction];
    if (this.t > 30)
      text(g, `${this.name(gift.player)} gets ${gift.coins} ${f.soul} to come back`, 320, 240, {
        align: 'center',
        color: 0xffe9a0,
      });
    if (taken)
      text(g, `Free power-up: ${describeChoice(taken, b).title}`, 320, 256, {
        align: 'center',
        color: 0x9cffa0,
      });
    if (series.decree && this.t > 30) {
      const { name, text: rule } = DECREES[series.decree];
      text(g, `${this.name(gift.player)} decrees ${name}: ${rule}`, 320, 272, {
        align: 'center',
        color: DECREE_COLOR,
      });
    }
    if (this.t < REVEAL) return;
    if (this.choosing) {
      const p = this.config.solo ? 0 : gift.player;
      const hint = `${input.moveLabel(p)} to move, ${this.config.solo ? input.okLabel() : input.label(p, 'Attack')} to take`;
      const view = { x: 0, y: 0, w: SCREEN_W, h: SCREEN_H };
      const age = this.t - this.shown;
      const who = this.name(gift.player);
      rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x0a0708, 0.55 * Math.min(1, age / 12));
      if (this.choosing === 'card')
        drawChoices(g, view, `${who}: free power-up`, gift.cards, this.sel, age, b, hint);
      else drawDecrees(g, view, `${who} decrees the next duel`, gift.decrees, this.sel, age, hint);
      return;
    }
    text(g, `Round ${series.round}: both characters keep everything they have`, 320, 288, {
      align: 'center',
      color: 0xe0d4bc,
    });
    text(g, 'Every boss you slay is a trophy: tougher in the next duel, and only there', 320, 301, {
      align: 'center',
      color: TROPHY_COLOR,
    });
    text(g, `${input.okLabel()} to go on`, 320, 320, {
      align: 'center',
      scale: 2,
      color: 0xffffff,
      alpha: 0.6 + 0.4 * Math.sin(time * 6),
    });
  }
}
