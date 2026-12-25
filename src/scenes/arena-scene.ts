import { placeOf } from '../art/place';
import { text } from '../art/font';
import { heroFor, preloadHero } from '../art/sprites';
import { play } from '../audio/sfx';
import { DECREES } from '../content/decrees';
import { FACTIONS } from '../content/factions';
import type { StageSpec } from '../content/stages';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import { drawArenaHud } from '../render/hud';
import { DECREE_COLOR, drawPips, panel } from '../render/ui';
import { WorldView, type View } from '../render/world-view';
import { rumbleFor } from '../input/rumble';
import { ArenaMatch, COUNTDOWN, LAST_STOCKS, STOCKS, SUDDEN_DEATH } from '../sim/arena';
import type { Build } from '../sim/build';
import { CpuBrain } from '../sim/cpu';
import { SCREEN_H, SCREEN_W, type Game, type MatchConfig, type Scene } from './game';
import { PauseMenu } from './menus';
import { ResultsScene } from './results';
import { IntermissionScene } from './intermission';
import { TitleScene } from './title';

const VIEW: View = { x: 0, y: 0, w: SCREEN_W, h: SCREEN_H };

/** Phase 2: both builds on one stage, three lives each. */
export class ArenaScene implements Scene {
  private readonly match: ArenaMatch;
  private readonly view: WorldView;
  private readonly cpu: CpuBrain | null;
  private readonly pause: PauseMenu;
  private readonly names: [string, string];
  private readonly alts: [boolean, boolean];
  private slow = 0;
  private tick = 0;

  constructor(
    private readonly game: Game,
    private readonly config: MatchConfig,
    private readonly builds: [Build, Build],
    stage: StageSpec,
  ) {
    const seed = config.seed + Math.floor(game.time * 60);
    const { decree, decider } = config.series;
    this.match = new ArenaMatch(stage, builds, seed, decree, decider ? LAST_STOCKS : STOCKS);
    this.alts = [false, builds[0].faction === builds[1].faction];
    this.view = new WorldView(
      this.match.world,
      stage.theme,
      config.seed,
      this.alts,
      1,
      placeOf(stage),
    );
    this.view.snap(VIEW);
    this.view.ears.enter(stage.id);
    this.cpu = config.solo
      ? new CpuBrain(config.difficulty, new Rng(seed + 5), config.series.habits)
      : null;
    this.names = ['Player 1', config.solo ? 'Computer' : 'Player 2'];
    this.pause = new PauseMenu(game, () => game.go(() => new TitleScene(game)));
    builds.forEach((b, i) => preloadHero(heroFor(b.faction, this.alts[i], b.weapon)));
    game.input.solo = config.solo;
    game.track(decider ? 'last' : 'arena');
  }

  update(): void {
    if (this.pause.update()) return;
    const { match, game } = this;
    this.tick++;
    // The last blow plays out in slow motion.
    if (this.slow > 0) {
      this.slow--;
      if (this.tick % 4 !== 0) return;
    }
    const before = match.winner;
    const { held } = game.input;
    const second = this.cpu ? this.cpu.think(match.world, match.world.fighters[1]) : held[1];
    match.step([held[0], second]);
    match.world.fighters.forEach((f, i) => {
      if (i === 0 || !this.cpu) rumbleFor(game.input, i as 0 | 1, match.world, f);
    });
    this.view.step(VIEW);
    if (match.t < COUNTDOWN && match.t >= 20 && (match.t - 20) % 60 === 0)
      play(match.t < COUNTDOWN - 1 ? 'count' : 'fight');
    if (match.t === COUNTDOWN) play('fight');
    if (before === null && match.winner !== null) this.slow = 110;
    if (match.overT === 130) {
      const [a, b] = match.world.fighters;
      const { config } = this;
      const { series } = config;
      series.addFight(match.winner as 0 | 1, [a.tally, b.tally]);
      game.go(() =>
        series.champion === null
          ? new IntermissionScene(game, config)
          : new ResultsScene(game, config),
      );
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const { match, view, game } = this;
    view.draw(g, VIEW);
    this.tags(g);
    drawArenaHud(g, match, game.input, this.names, this.alts, game.time, this.config.solo);

    if (match.t < COUNTDOWN) {
      const n = 3 - Math.floor((match.t - 20) / 60);
      const k = ((match.t - 20) % 60) / 60;
      if (match.t >= 20 && n > 0)
        text(g, `${n}`, 320, 110 - 20 * (1 - k), {
          align: 'center',
          scale: 8 + (1 - k) * 4,
          color: 0xffffff,
          edge: 0x3a1412,
          alpha: clamp(1.6 - k * 1.4, 0, 1),
        });
    } else if (match.t < COUNTDOWN + 50) {
      const k = (match.t - COUNTDOWN) / 50;
      text(g, 'Fight!', 320, 110, {
        align: 'center',
        scale: 8 + k * 2,
        color: 0xffd060,
        edge: 0x7a1010,
        alpha: clamp(2 - k * 2, 0, 1),
      });
    }
    const { series } = this.config;
    for (const i of [0, 1] as const)
      drawPips(
        g,
        i ? 356 : 284,
        8,
        series.wins[i],
        series.target,
        FACTIONS[this.builds[i].faction].color,
      );
    text(g, `${series.round}`, 320, 8, { align: 'center', color: 0xd0c4a8 });
    const { soul, decree } = match.world;
    if (decree) {
      const { name, text: rule } = DECREES[decree];
      const k = clamp((COUNTDOWN + 90 - match.t) / 30, 0, 1);
      text(g, `Decree of ${name}`, 320, 54, {
        align: 'center',
        scale: 2,
        color: DECREE_COLOR,
        alpha: k,
      });
      text(g, rule, 320, 76, { align: 'center', color: 0xe0d4bc, alpha: k });
      if (match.t < COUNTDOWN + SUDDEN_DEATH)
        text(g, name, 320, 20, { align: 'center', color: DECREE_COLOR, alpha: 0.8 * (1 - k) });
    }
    if (soul && soul.t < 200 && match.winner === null)
      text(g, 'A lost soul! The last hit claims it, and your skills surge', 320, 32, {
        align: 'center',
        color: 0xc8e4ff,
        alpha: clamp(Math.min(soul.t / 15, (200 - soul.t) / 30), 0, 1),
      });
    const late = match.t - COUNTDOWN - SUDDEN_DEATH;
    if (late > 0 && match.winner === null)
      text(g, 'Final judgment: damage rises for everyone', 320, 20, {
        align: 'center',
        color: late % 40 < 26 ? 0xff7060 : 0xffd0b0,
      });
    if (match.winner !== null)
      text(g, 'Game!', 320, 110, {
        align: 'center',
        scale: 10,
        color: 0xffffff,
        edge: 0x7a1010,
        alpha: clamp(match.overT / 10, 0, 1),
      });
    this.pause.draw(g);
  }

  /** Names over heads, and markers for fighters outside the picture. */
  private tags(g: CanvasRenderingContext2D): void {
    const { cam } = this.view;
    this.match.world.fighters.forEach((f, i) => {
      if (f.state === 'dead') return;
      const x = (f.x - cam.x) * cam.zoom;
      const y = (f.y - f.h - 14 - cam.y) * cam.zoom;
      const color = FACTIONS[f.faction].pale;
      const name = i === 0 ? 'P1' : this.config.solo ? 'CPU' : 'P2';
      if (x > 0 && x < SCREEN_W && y > -20 && y < SCREEN_H) {
        text(g, name, x, y - 8, { align: 'center', color });
        return;
      }
      const ex = clamp(x, 24, SCREEN_W - 24);
      const ey = clamp(y + 20, 26, 280);
      panel(g, ex - 16, ey - 12, 32, 24, FACTIONS[f.faction].color, true);
      text(g, name, ex, ey - 8, { align: 'center', color });
      text(g, x < 0 ? '←' : x > SCREEN_W ? '→' : y < 0 ? '↑' : '↓', ex, ey + 2, {
        align: 'center',
      });
    });
  }
}
