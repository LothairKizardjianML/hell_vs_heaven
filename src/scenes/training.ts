import { placeOf } from '../art/place';
import { paragraph, text } from '../art/font';
import { heroFor, preloadHero } from '../art/sprites';
import { play } from '../audio/sfx';
import { FACTIONS, type Faction } from '../content/factions';
import { settings, saveSettings } from '../core/settings';
import { clamp } from '../core/math';
import { rumbleFor } from '../input/rumble';
import { drawBag } from '../render/bag';
import { drawArenaHud } from '../render/hud';
import { drawPips, panel } from '../render/ui';
import { WorldView, type View } from '../render/world-view';
import { Training, fillButtons } from '../sim/training';
import { SCREEN_H, SCREEN_W, type Game, type Scene } from './game';
import { PauseMenu } from './menus';
import { TitleScene } from './title';

const VIEW: View = { x: 0, y: 0, w: SCREEN_W, h: SCREEN_H };

/** Teaches the moves one by one against a dummy. */
export class TrainingScene implements Scene {
  private readonly training: Training;
  private readonly view: WorldView;
  private readonly pause: PauseMenu;

  constructor(
    private readonly game: Game,
    faction: Faction,
  ) {
    const seed = Math.floor(game.time * 60) + 1;
    this.training = new Training(faction, seed);
    const { match } = this.training;
    this.view = new WorldView(
      match.world,
      match.stage.theme,
      seed,
      [false, false],
      1,
      placeOf(match.stage),
    );
    this.view.snap(VIEW);
    this.pause = new PauseMenu(game, () => game.go(() => new TitleScene(game)));
    for (const f of match.world.fighters) preloadHero(heroFor(f.faction, false, f.build.weapon));
    game.input.solo = true;
    game.track('arena');
    settings.trained = true;
    saveSettings();
  }

  update(): void {
    if (this.pause.update()) return;
    const { game, training } = this;
    const { world } = training.match;
    const before = training.warning;
    if (training.step(game.input.held[0])) play('levelup');
    if (!before && training.warning) play('warn');
    rumbleFor(game.input, 0, world, world.fighters[0]);
    this.view.step(VIEW);
  }

  draw(g: CanvasRenderingContext2D): void {
    const { game, training, view } = this;
    const { match, lesson } = training;
    view.draw(g, VIEW);
    const dummy = match.world.fighters[1];
    if (training.warning && dummy.state !== 'dead') {
      const { cam } = view;
      const x = (dummy.x - cam.x) * cam.zoom;
      const y = (dummy.y - dummy.h - 24 - cam.y) * cam.zoom;
      text(g, '!', x, y - 8, { align: 'center', scale: 3, color: 0xffd040, edge: 0x7a1010 });
    }
    drawArenaHud(g, match, game.input, ['You', 'Dummy'], [false, false], game.time, true);

    const color = FACTIONS[match.world.fighters[0].faction].color;
    panel(g, 130, 8, 380, 62, color, true, 0.88);
    if (!lesson) {
      text(g, 'Training complete!', 320, 18, { align: 'center', scale: 2, color: 0xffe070 });
      text(g, 'Keep practising, or pause to leave.', 320, 44, { align: 'center' });
      this.pause.draw(g);
      return;
    }
    text(g, `${training.index + 1} / ${training.lessons.length}`, 140, 15, { color: 0xb4a88c });
    const ok = training.pause > 0;
    text(
      g,
      ok ? (lesson.gift ? `Forged: ${training.made}` : 'Well done!') : lesson.title,
      320,
      14,
      {
        align: 'center',
        scale: 2,
        color: ok ? 0x9cff9c : 0xffe0b0,
      },
    );
    if (lesson.goal > 1)
      drawPips(g, 484, 15, Math.min(training.count, lesson.goal), lesson.goal, 0x9cff9c);
    // The stick has one name for every direction, so the way to push it is spelled out.
    const words = fillButtons(lesson.text, (b) => {
      const name = game.input.label(0, b);
      return name === 'Stick' ? `${name} ${b.toLowerCase()}` : name;
    });
    paragraph(g, words, 320, 36, 356, { align: 'center', color: 0xffffff });
    text(g, `${game.input.label(0, 'Skill2')} to skip`, 320, 58, {
      align: 'center',
      color: 0xa89c84,
      alpha: clamp(1 - training.pause / 20, 0, 1),
    });
    if (training.bag)
      drawBag(g, VIEW, training.bag, match.world.fighters[0].build, game.input, 0, game.time);
    this.pause.draw(g);
  }
}
