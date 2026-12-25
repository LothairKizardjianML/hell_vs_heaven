import { text } from '../art/font';
import type { Body } from '../art/heroes';
import { logo, type Logo } from '../art/logo';
import { DENSITY, paste, silhouette } from '../art/pixels';
import { drawPlace, paintAhead } from '../art/place';
import { heroFor } from '../art/sprites';
import { drawTerrain, type Terrain } from '../art/terrain';
import { play } from '../audio/sfx';
import { band, drawChampion, menuList, rect } from '../render/ui';
import { FIRE, HOLY, vignette } from '../render/world-view';
import { LENGTHS, matchMinutes } from '../sim/series';
import { T as Tile, TILE, TileMap } from '../sim/tilemap';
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

/** Where the two champions stand, and the ground that broke between them. */
const FLOOR = 18;
const GROUND = [
  '#############..........................#############',
  '############............................############',
  '##########................................##########',
  '########....................................########',
  '#######......................................#######',
];
let made: Terrain | null = null;

/** Two ends of a road that no longer meet. */
function road(): Terrain {
  if (made) return made;
  const map = new TileMap(GROUND[0].length, FLOOR + GROUND.length, false);
  GROUND.forEach((row, j) =>
    [...row].forEach((c, i) => c === '#' && map.set(i, FLOOR + j, Tile.Solid)),
  );
  return (made = drawTerrain(map, 'gate', 11));
}
/** Top of the lettering. */
const TITLE_Y = 42;
/** The road is wider than the screen, so that it seems to come from somewhere. */
const ROAD_X = (SCREEN_W - GROUND[0].length * TILE) / 2;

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
    // The next screens show these.
    paintAhead('gate', 'march', 'terraces');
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

  /** The two champions, face to face where the road broke. */
  private ledge(g: CanvasRenderingContext2D, time: number): void {
    const { img, reach, more } = road();
    if (!reach(0, GROUND[0].length * TILE, 3)) more();
    g.drawImage(img, ROAD_X, 0, img.width / DENSITY, img.height / DENSITY);
    const look = (side: Faction, cls: WeaponClass): Body =>
      heroFor(side, false, { cls, rarity: 1, affixes: [] });
    drawChampion(g, look('hell', 'scythe'), 'idle', time * 0.6, 92, FLOOR * TILE, 2.5);
    drawChampion(
      g,
      look('heaven', 'lance'),
      'idle',
      time * 0.6 + 0.4,
      548,
      FLOOR * TILE,
      2.5,
      true,
    );
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time } = this.game;
    drawPlace(g, 'gate', Math.sin(time * 0.11) * 16, 10, SCREEN_W, SCREEN_H, time);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x140c18, 0.24);
    this.ledge(g, time);
    this.parts.draw(g);
    g.drawImage(vignette(), 0, 0, SCREEN_W, SCREEN_H);

    if (this.page) {
      this.page.draw(g);
      return;
    }
    // One line of lettering: HELL vs HEAVEN, centred as a whole.
    const hell = logo('hell');
    const heaven = logo('heaven');
    const gap = 82;
    const x = Math.round((SCREEN_W - hell.w - heaven.w - gap) / 2);
    const place = (l: Logo, at: number): void => {
      // A shadow lifts the letters off the pale gate.
      g.globalAlpha = 0.6;
      const { art } = l;
      paste(g, { ...art, img: silhouette(art.img, '#0c0810') }, at + 2, TITLE_Y + 3);
      g.globalAlpha = 1;
      paste(g, art, at, TITLE_Y);
    };
    place(hell, x);
    place(heaven, x + hell.w + gap);
    text(g, 'vs', x + hell.w + 40, TITLE_Y + 25, { align: 'center', scale: 2.5, color: 0xe8dcc4 });
    band(g, 320, 113, 460, 17, 0x0c080c, 0.72, false);
    text(g, 'Five minutes to build a champion. Three lives to prove it.', 320, 118, {
      align: 'center',
      color: 0xf0e2c4,
    });

    band(g, 320, 136, 340, 222, 0x0c080c, 0.82, false);
    if (this.mode !== null) {
      const n = LENGTHS[this.length];
      text(g, 'How many rounds?', 320, 160, { align: 'center', scale: 2, color: 0xffe0b0 });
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
      text(g, 'Train as', 320, 160, { align: 'center', scale: 2, color: 0xffe0b0 });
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
      menuList(g, ITEMS, this.sel, 320, 162, time, 24);
      const hint = settings.trained
        ? 'Arrows and Enter, or a gamepad'
        : 'New here? Start with Training';
      text(g, hint, 320, 320, { align: 'center', color: settings.trained ? 0xe0d4bc : 0xffe070 });
    }
  }
}
