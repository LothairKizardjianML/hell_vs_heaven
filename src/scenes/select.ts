import { starter } from '../content/weapons';
import { drawBackdrop } from '../art/backdrop';
import { paste } from '../art/pixels';
import { paragraph, text } from '../art/font';
import { glow } from '../art/terrain';
import { heroFor, rigFrame } from '../art/sprites';
import { play } from '../audio/sfx';
import { FACTIONS, otherFaction, type Faction } from '../content/factions';
import { B } from '../core/buttons';
import { panel, rect } from '../render/ui';
import type { Difficulty } from '../sim/run';
import { settings } from '../core/settings';
import { Series, type BestOf } from '../sim/series';
import { SCREEN_H, type Game, type Scene } from './game';
import { RunScene } from './run-scene';
import { TitleScene } from './title';

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const LEVEL_NAMES: Record<Difficulty, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

/** Each player takes a side. Both may take the same one. */
export class SelectScene implements Scene {
  private readonly pick: [Faction, Faction] = ['hell', 'heaven'];
  private readonly ready: [boolean, boolean] = [false, false];
  private level = 1;
  private t = 0;
  private started = false;

  constructor(
    private readonly game: Game,
    private readonly solo: boolean,
    private readonly bestOf: BestOf,
  ) {
    game.input.solo = solo;
    game.track('menu');
  }

  update(): void {
    this.t++;
    if (this.started) return;
    const { input } = this.game;
    if (input.nav.pause) {
      play('back');
      this.game.go(() => new TitleScene(this.game));
      return;
    }
    if (this.solo) this.updateSolo();
    else for (const i of [0, 1] as const) this.updatePlayer(i, input.pressed[i]);
    if (this.ready[0] && this.ready[1]) this.start();
  }

  private flip(i: 0 | 1): void {
    this.pick[i] = otherFaction(this.pick[i]);
    play('move');
  }

  private updatePlayer(i: 0 | 1, pressed: number): void {
    if (!this.ready[i] && pressed & (B.Left | B.Right)) this.flip(i);
    if (pressed & (B.Attack | B.Jump) && !this.ready[i]) {
      this.ready[i] = true;
      play('select');
    } else if (pressed & B.Dash && this.ready[i]) {
      this.ready[i] = false;
      play('back');
    }
  }

  private updateSolo(): void {
    const { nav } = this.game.input;
    const i = this.ready[0] ? 1 : 0;
    if (nav.left || nav.right) {
      this.flip(i);
      if (i === 0) this.pick[1] = otherFaction(this.pick[0]);
    }
    if (i === 1 && (nav.up || nav.down)) {
      this.level = (this.level + (nav.up ? 1 : 2)) % 3;
      play('move');
    }
    if (nav.ok) {
      this.ready[i] = true;
      play('select');
    } else if (nav.back) {
      play('back');
      if (i === 1) this.ready[0] = false;
      else this.game.go(() => new TitleScene(this.game));
    }
  }

  private start(): void {
    this.started = true;
    play('gong');
    const { game, solo, pick } = this;
    const config = {
      solo,
      factions: [...pick] as [Faction, Faction],
      difficulty: LEVELS[this.level],
      seed: Math.floor(Math.random() * 0x7fffffff),
      seconds: game.runSeconds,
      short: settings.shortHunts,
      series: new Series(this.bestOf),
    };
    game.go(() => new RunScene(game, config));
  }

  draw(g: CanvasRenderingContext2D): void {
    const { input, time } = this.game;
    for (const i of [0, 1] as const) {
      const f = FACTIONS[this.pick[i]];
      const x = i * 320;
      const mine = this.solo ? (this.ready[0] ? i === 1 : i === 0) : !this.ready[i];
      g.save();
      g.beginPath();
      g.rect(x, 0, 320, SCREEN_H);
      g.clip();
      g.translate(x, 0);
      drawBackdrop(g, f.id, 330, time * 24, 0, 320, SCREEN_H, time);
      rect(g, 0, 0, 320, SCREEN_H, f.dark, 0.35);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glow(f.color), 10, 40, 300, 260);
      g.globalCompositeOperation = 'source-over';

      const alt = i === 1 && this.pick[0] === this.pick[1];
      const s = rigFrame(
        heroFor(f.id, alt, starter(f.id)),
        // On guard: a raised weapon would cross the name above.
        this.ready[i] ? 'crouch' : 'idle',
        time * 0.8,
        true,
      );
      g.save();
      g.translate(160, 224);
      g.scale(i === 0 ? 4 : -4, 4);
      paste(g, s);
      g.restore();

      const cpu = this.solo && i === 1;
      text(g, cpu ? 'Computer' : `Player ${i + 1}`, 160, 34, { align: 'center', color: 0xffffff });
      text(g, f.name, 160, 46, { align: 'center', scale: 3, color: f.color });
      if (mine) {
        const b = Math.sin(time * 6) * 3;
        text(g, '←', 52 - b, 54, { align: 'center', scale: 2 });
        text(g, '→', 268 + b, 54, { align: 'center', scale: 2 });
      }

      panel(g, 30, 233, 260, 68, f.color, mine);
      text(g, f.champion, 160, 239, { align: 'center', color: f.pale });
      text(g, f.trait, 160, 251, { align: 'center', color: f.color });
      paragraph(g, f.traitText, 160, 264, 244, { align: 'center', color: 0xe0d4bc });

      if (cpu) {
        text(g, `Difficulty: ${LEVEL_NAMES[LEVELS[this.level]]}`, 160, 306, {
          align: 'center',
          color: 0xffffff,
        });
        if (mine) text(g, 'Up and down to change', 160, 318, { align: 'center', color: 0xd0c4a8 });
      }
      if (this.ready[i])
        text(g, 'Ready!', 160, 336, { align: 'center', scale: 2, color: 0x9cffa0 });
      else if (mine) {
        const key = this.solo ? input.okLabel() : input.label(i, 'Attack');
        text(g, `${key} to choose`, 160, 338, {
          align: 'center',
          color: 0xffffff,
          alpha: 0.6 + 0.4 * Math.sin(time * 5),
        });
      }
      g.restore();
    }
    rect(g, 319, 0, 2, SCREEN_H, 0xffffff, 0.7);
    text(g, 'Choose your side', 320, 10, { align: 'center', scale: 2, color: 0xfff4e0 });
  }
}
