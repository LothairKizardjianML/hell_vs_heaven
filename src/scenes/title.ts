import { drawBackdrop } from '../art/backdrop';
import { text } from '../art/font';
import { flame } from '../art/fx';
import { logo } from '../art/logo';
import { glow } from '../art/terrain';
import { heroFor, rigFrame } from '../art/sprites';
import { play } from '../audio/sfx';
import { menuList } from '../render/ui';
import { FIRE, HOLY } from '../render/world-view';
import { LENGTHS } from '../sim/series';
import { Particles } from '../render/particles';
import { SCREEN_H, SCREEN_W, type Game, type Scene } from './game';
import { ControlsPage, SettingsPage } from './menus';
import { SelectScene } from './select';
import { TrainingScene } from './training';
import { FACTIONS } from '../content/factions';
import { settings } from '../core/settings';

const ITEMS = [
  '1 player vs computer',
  '2 players, split screen',
  'Training',
  'Controls',
  'Settings',
];
const SIDES = ['hell', 'heaven'] as const;

export class TitleScene implements Scene {
  private sel = 0;
  /** After picking a mode, the match length is chosen: true for one player, false for two. */
  private mode: boolean | null = null;
  private length = 0;
  /** Side to train with, while it is being chosen. */
  private side: number | null = null;
  private page: ControlsPage | SettingsPage | null = null;
  private readonly parts = new Particles();

  constructor(private readonly game: Game) {
    game.track('menu');
    game.input.solo = true;
  }

  update(): void {
    const { game, parts } = this;
    parts.step();
    if (parts.rng.chance(0.4))
      parts.burst(parts.rng.range(0, 300), 370, {
        n: 1,
        colors: FIRE,
        speed: [0.6, 1.5],
        dir: -Math.PI / 2,
        spread: 0.7,
        life: [90, 200],
        size: [1, 3],
        drag: 1,
      });
    if (parts.rng.chance(0.25))
      parts.burst(parts.rng.range(340, 640), -6, {
        n: 1,
        colors: HOLY,
        speed: [0.3, 0.8],
        dir: Math.PI * 0.55,
        spread: 0.6,
        life: [160, 320],
        size: [1, 3],
        drag: 1,
        glow: false,
      });
    if (this.page) {
      if (this.page.update()) this.page = null;
      return;
    }
    const { nav } = game.input;
    if (this.mode !== null) {
      this.chooseLength(this.mode);
      return;
    }
    if (this.side !== null) {
      this.chooseSide(this.side);
      return;
    }
    if (nav.up || nav.down) {
      this.sel = (this.sel + (nav.down ? 1 : ITEMS.length - 1)) % ITEMS.length;
      play('move');
    }
    if (!nav.ok) return;
    play('select');
    if (this.sel < 2) this.mode = this.sel === 0;
    else if (this.sel === 2) this.side = 0;
    else this.page = this.sel === 3 ? new ControlsPage(game) : new SettingsPage(game);
  }

  private chooseSide(side: number): void {
    const { game } = this;
    const { nav } = game.input;
    if (nav.up || nav.down) {
      this.side = 1 - side;
      play('move');
    }
    if (nav.back) {
      this.side = null;
      play('back');
    } else if (nav.ok) {
      play('select');
      game.go(() => new TrainingScene(game, SIDES[side]));
    }
  }

  private chooseLength(solo: boolean): void {
    const { game } = this;
    const { nav } = game.input;
    if (nav.up || nav.down) {
      this.length = (this.length + (nav.down ? 1 : LENGTHS.length - 1)) % LENGTHS.length;
      play('move');
    }
    if (nav.back) {
      this.mode = null;
      play('back');
    } else if (nav.ok) {
      play('select');
      const bestOf = LENGTHS[this.length];
      game.go(() => new SelectScene(game, solo, bestOf));
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time } = this.game;
    drawBackdrop(g, 'purgatory', 64, Math.sin(time * 0.12) * 60, 0, SCREEN_W, SCREEN_H, time);
    this.parts.draw(g);

    const demon = rigFrame(
      heroFor('hell', false, { cls: 'hammer', rarity: 3, affix: 'none' }),
      'idle',
      time * 0.7,
      true,
    );
    const angel = rigFrame(
      heroFor('heaven', false, { cls: 'blade', rarity: 3, affix: 'none' }),
      'idle',
      time * 0.7 + 0.4,
      true,
    );
    const S = 5;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glow(0xff5a20), -40, 130, 340, 300);
    g.drawImage(glow(0xffe8a0), 340, 130, 340, 300);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 5; i++) {
      const f = flame('hell', time * 11 + i * 2, 1);
      g.drawImage(f.img, 20 + i * 34, 300, f.img.width * 2, f.img.height * 2);
    }
    g.drawImage(
      demon.img,
      105 - demon.ox * S,
      352 - demon.oy * S,
      demon.img.width * S,
      demon.img.height * S,
    );
    g.save();
    g.translate(535, 352);
    g.scale(-1, 1);
    g.drawImage(angel.img, -angel.ox * S, -angel.oy * S, angel.img.width * S, angel.img.height * S);
    g.restore();

    const hell = logo('HELL', 'hell');
    const heaven = logo('HEAVEN', 'heaven');
    const bob = Math.sin(time * 1.6) * 2;
    g.drawImage(hell, 26, 26 + bob);
    g.drawImage(heaven, SCREEN_W - 20 - heaven.width, 26 - bob);
    text(g, 'VS', 268, 66, { align: 'center', scale: 3, color: 0xffffff, edge: 0x2a1030 });
    text(g, 'Five minutes to build a champion. Three lives to prove it.', 320, 134, {
      align: 'center',
      color: 0xfff0dc,
    });

    if (this.page) this.page.draw(g);
    else if (this.mode !== null) {
      const n = LENGTHS[this.length];
      text(g, 'How many rounds?', 320, 172, { align: 'center', scale: 2, color: 0xffe0b0 });
      menuList(
        g,
        LENGTHS.map((l) => `Best of ${l}`),
        this.length,
        320,
        200,
        time,
        26,
      );
      text(g, `First to win ${(n + 1) / 2}. You keep your character between rounds.`, 320, 290, {
        align: 'center',
        color: 0xe4d8ec,
      });
      const { input } = this.game;
      text(g, `${input.okLabel()} to choose, ${input.backLabel()} to go back`, 320, 316, {
        align: 'center',
        color: 0xa89cb8,
      });
    } else if (this.side !== null) {
      text(g, 'Train as', 320, 172, { align: 'center', scale: 2, color: 0xffe0b0 });
      menuList(
        g,
        SIDES.map((f) => FACTIONS[f].name),
        this.side,
        320,
        208,
        time,
        26,
      );
      const { input } = this.game;
      text(g, `${input.okLabel()} to choose, ${input.backLabel()} to go back`, 320, 316, {
        align: 'center',
        color: 0xa89cb8,
      });
    } else {
      menuList(g, ITEMS, this.sel, 320, 186, time, 25);
      const hint = settings.trained
        ? 'Arrows and Enter, or a gamepad'
        : 'New here? Start with Training';
      text(g, hint, 320, 320, { align: 'center', color: settings.trained ? 0xe4d8ec : 0xffe070 });
    }
  }
}
