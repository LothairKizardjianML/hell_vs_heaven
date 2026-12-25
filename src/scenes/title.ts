import { drawBackdrop } from '../art/backdrop';
import { text } from '../art/font';
import { logo } from '../art/logo';
import { fbm } from '../art/noise';
import { Pix, mix, paste, type Sprite } from '../art/pixels';
import { heroFor, rigFrame } from '../art/sprites';
import { play } from '../audio/sfx';
import { band, menuList } from '../render/ui';
import { drawLoop } from '../render/fx-layer';
import { FIRE, HOLY, vignette } from '../render/world-view';
import { LENGTHS, matchMinutes } from '../sim/series';
import { Particles } from '../render/particles';
import { SCREEN_H, SCREEN_W, type Game, type Scene } from './game';
import { ControlsPage, SettingsPage } from './menus';
import { SandboxScene } from './sandbox';
import { SelectScene } from './select';
import { TrainingScene } from './training';
import { FACTIONS, type Faction } from '../content/factions';
import type { WeaponClass } from '../content/weapons';
import { saveSettings, settings } from '../core/settings';

const ITEMS = [
  '1 player vs computer',
  '2 players, split screen',
  'Training',
  'Proving ground',
  'Controls',
  'Settings',
];
const SIDES = ['hell', 'heaven'] as const;

const BRIDGE_H = 84;
let made: HTMLCanvasElement | null = null;

/** Two dark spans of stone that no longer meet. */
function bridge(): HTMLCanvasElement {
  if (made) return made;
  const p = new Pix(SCREEN_W, BRIDGE_H);
  for (let x = 0; x < SCREEN_W; x++) {
    const hell = x < SCREEN_W / 2;
    const end = hell ? 214 - x : x - 426;
    const lip = hell ? 0xa8643c : 0xecc878;
    for (let y = 22; y < BRIDGE_H; y++) {
      const broken = fbm(3, y / 9, 64, hell ? 5 : 8) * 34 + (y - 22) * 0.75;
      if (end < broken - 12) continue;
      const row = Math.floor((y - 22) / 10);
      const seam = (y - 22) % 10 === 0 || (x + (row % 2) * 11) % 22 === 0;
      const stone = mix(hell ? 0x241a1c : 0x4c4030, 0x080606, ((y - 22) / BRIDGE_H) * 1.1);
      p.set(
        x,
        y,
        y === 22 ? lip : y === 23 ? mix(lip, stone, 0.6) : seam ? mix(stone, 0, 0.4) : stone,
      );
    }
  }
  return (made = p.canvas());
}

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
    else if (this.sel === 3) game.go(() => new SandboxScene(game));
    else this.page = this.sel === 4 ? new ControlsPage(game) : new SettingsPage(game);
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
    if (nav.left || nav.right) {
      settings.shortHunts = !settings.shortHunts;
      saveSettings();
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

  /** The two champions, small under a huge sky, on either side of a broken bridge. */
  private ledge(g: CanvasRenderingContext2D, time: number): void {
    g.drawImage(bridge(), 0, SCREEN_H - BRIDGE_H);
    const pose = (side: Faction, cls: WeaponClass): Sprite =>
      rigFrame(heroFor(side, false, { cls, rarity: 1, affixes: [] }), 'idle', time * 0.6, true);
    const foot = SCREEN_H - BRIDGE_H + 22;
    drawLoop(g, 'brazier', time, 52, foot, 0.7);
    const demon = pose('hell', 'scythe');
    paste(g, demon, 150, foot);
    const angel = pose('heaven', 'lance');
    g.save();
    g.translate(490, foot);
    g.scale(-1, 1);
    paste(g, angel);
    g.restore();
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time } = this.game;
    drawBackdrop(g, 'purgatory', 64, Math.sin(time * 0.12) * 60, 0, SCREEN_W, SCREEN_H, time);
    this.parts.draw(g);

    this.ledge(g, time);
    g.drawImage(vignette(), 0, 0, SCREEN_W, SCREEN_H);

    // One line of lettering: HELL vs HEAVEN, centred as a whole.
    const y = 40;
    const hell = logo('HELL', 'hell');
    const heaven = logo('HEAVEN', 'heaven');
    band(g, 320, y - 14, 620, 84, 0x080606, 0.62, false);
    const gap = 50;
    const x = Math.round((SCREEN_W - hell.width - heaven.width - gap) / 2);
    g.drawImage(hell, x, y);
    g.drawImage(heaven, x + hell.width + gap, y);
    text(g, 'VS', x + hell.width + gap / 2, y + 26, {
      align: 'center',
      scale: 2,
      color: 0xb0a48c,
    });
    band(g, 320, y + 66, 420, 1, 0xc89c50, 0.8, false);
    text(g, 'Five minutes to build a champion. Three lives to prove it.', 320, y + 78, {
      align: 'center',
      color: 0xd8c8a4,
    });

    if (!this.page) band(g, 320, 166, 400, 172, 0x080606, 0.6, false);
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
      const [least, most] = matchMinutes(n, settings.shortHunts);
      const later = settings.shortHunts ? '3 minutes' : '5 minutes';
      text(g, `←  Hunts after the first round: ${later}  →`, 320, 284, {
        align: 'center',
        color: 0xffe0b0,
      });
      text(
        g,
        `First to win ${(n + 1) / 2}, about ${least} to ${most} minutes. You keep your character.`,
        320,
        299,
        { align: 'center', color: 0xe0d4bc },
      );
      const { input } = this.game;
      text(g, `${input.okLabel()} to choose, ${input.backLabel()} to go back`, 320, 316, {
        align: 'center',
        color: 0xa89c84,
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
        color: 0xa89c84,
      });
    } else {
      menuList(g, ITEMS, this.sel, 320, 182, time, 22);
      const hint = settings.trained
        ? 'Arrows and Enter, or a gamepad'
        : 'New here? Start with Training';
      text(g, hint, 320, 320, { align: 'center', color: settings.trained ? 0xe0d4bc : 0xffe070 });
    }
  }
}
