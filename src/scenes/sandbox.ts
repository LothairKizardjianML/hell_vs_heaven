import { heroDoll } from '../puppet/cast';
import { dress } from '../puppet/puppet';
import { FILM } from '../render/anim';
import { placeOf } from '../art/place';
import { paragraph, text } from '../art/font';
import { play } from '../audio/sfx';
import { DECREES } from '../content/decrees';
import { FACTIONS } from '../content/factions';
import { B } from '../core/buttons';
import { rumbleFor } from '../input/rumble';
import { drawArenaHud } from '../render/hud';
import { band, DECREE_COLOR, EVOLVED, panel, rect } from '../render/ui';
import { WorldView, type View } from '../render/world-view';
import { ROWS, Sandbox, isFusedRow, newSetup, type Setup } from '../sim/sandbox';
import { SCREEN_H, SCREEN_W, type Game, type Scene } from './game';
import { PauseMenu } from './menus';
import { TitleScene } from './title';

const VIEW: View = { x: 0, y: 0, w: SCREEN_W, h: SCREEN_H };
const ROW_H = 16;

/** What was tried last, so that coming back does not mean starting over. */
let last: Setup = newSetup('hell');

/** A place to try any spell, weapon or decree without earning it first. */
export class SandboxScene implements Scene {
  private setup: Setup;
  private sandbox!: Sandbox;
  private view!: WorldView;
  private readonly pause: PauseMenu;
  /** Whether the board is up. The fight stands still behind it. */
  private board = true;
  private row = 0;

  constructor(private readonly game: Game) {
    this.setup = last;
    this.pause = new PauseMenu(
      game,
      () => game.go(() => new TitleScene(game)),
      () => this.sandbox.match.world.fighters[0].build.weapon.cls,
    );
    game.input.solo = true;
    game.track('arena');
    this.begin();
  }

  /** Starts over with what the board says. */
  private begin(): void {
    last = this.setup;
    // The fight keeps its own copy, as the board may be changed again behind it.
    this.sandbox = new Sandbox(structuredClone(this.setup), Math.floor(this.game.time * 60) + 1);
    const { match } = this.sandbox;
    this.view = new WorldView(
      match.world,
      match.stage.theme,
      1,
      [false, false],
      1,
      placeOf(match.stage),
    );
    this.view.snap(VIEW);
    for (const f of match.world.fighters) {
      dress(heroDoll(f.faction, false, f.build.weapon), FILM);
      // Whatever closed the board must not also swing a weapon.
      f.input = 0xffff;
    }
  }

  update(): void {
    const { game, sandbox } = this;
    if (this.board) {
      this.updateBoard();
      return;
    }
    if (this.pause.update()) return;
    if (game.input.pressed[0] & B.Bag) {
      this.board = true;
      play('select');
      return;
    }
    const before = sandbox.warning;
    sandbox.step(game.input.held[0]);
    if (!before && sandbox.warning) play('warn');
    const { world } = sandbox.match;
    rumbleFor(game.input, 0, world, world.fighters[0]);
    this.view.step(VIEW);
  }

  private updateBoard(): void {
    const { game, setup } = this;
    const { nav, pressed } = game.input;
    if (nav.up || nav.down) {
      this.row = (this.row + (nav.down ? 1 : ROWS.length - 1)) % ROWS.length;
      play('move');
    }
    if (nav.left || nav.right) {
      ROWS[this.row].turn(setup, nav.right ? 1 : -1);
      play('move');
    }
    if (nav.ok || pressed[0] & B.Bag) {
      play('gong');
      this.board = false;
      this.begin();
    } else if (nav.back) {
      play('back');
      game.go(() => new TitleScene(game));
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const { game, sandbox, view } = this;
    const { match, setup, warning } = sandbox;
    view.draw(g, VIEW);
    const foe = match.world.fighters[1];
    if (warning && foe.state !== 'dead') {
      const { cam } = view;
      const x = (foe.x - cam.x) * cam.zoom;
      const y = (foe.y - foe.h - 24 - cam.y) * cam.zoom;
      text(g, '!', x, y - 8, { align: 'center', scale: 3, color: 0xffd040, edge: 0x7a1010 });
    }
    if (this.board) {
      this.drawBoard(g);
      return;
    }
    drawArenaHud(g, match, game.input, ['You', 'Opponent'], [false, false], true);
    text(g, `${game.input.label(0, 'Bag')} to change anything`, 320, 8, {
      align: 'center',
      color: 0xe0d4bc,
    });
    if (setup.decree)
      text(g, `Decree of ${DECREES[setup.decree].name}`, 320, 20, {
        align: 'center',
        color: DECREE_COLOR,
      });
    this.pause.draw(g);
  }

  private drawBoard(g: CanvasRenderingContext2D): void {
    const { setup } = this;
    const { input } = this.game;
    const color = FACTIONS[setup.faction].color;
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.7);
    text(g, 'Proving ground', 320, 14, { align: 'center', scale: 3, color: 0xffe0b0 });
    panel(g, 130, 48, 380, 272, color, true);
    ROWS.forEach((r, i) => {
      const y = 56 + i * ROW_H;
      const on = i === this.row;
      if (on) band(g, 320, y - 3, 400, ROW_H, color, 0.34, false);
      text(g, r.label, 146, y + 3, { color: on ? 0xffffff : 0xb0a48c });
      text(g, r.value(setup), 370, y + 3, {
        align: 'center',
        color: isFusedRow(r, setup) ? EVOLVED : on ? 0xffffff : 0xe0d4bc,
      });
      if (!on) return;
      text(g, '←', 262, y + 3, { align: 'center', color: 0xffe0b0 });
      text(g, '→', 478, y + 3, { align: 'center', color: 0xffe0b0 });
    });
    const foot = 56 + ROWS.length * ROW_H + 4;
    rect(g, 146, foot, 348, 1, color, 0.5);
    paragraph(g, ROWS[this.row].text(setup), 320, foot + 10, 340, {
      align: 'center',
      color: 0xe0d4bc,
    });
    text(g, `${input.okLabel()} to fight, ${input.backLabel()} to leave`, 320, 330, {
      align: 'center',
      color: 0xa89c84,
    });
  }
}
