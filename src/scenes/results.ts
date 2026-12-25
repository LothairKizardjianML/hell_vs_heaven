import { paste } from '../art/pixels';
import { drawPlace, huntPlace } from '../art/place';
import { text } from '../art/font';
import { logo } from '../art/logo';
import { heroFor } from '../art/sprites';
import { play } from '../audio/sfx';
import { FACTIONS } from '../content/factions';
import { Particles } from '../render/particles';
import { band, divider, drawChampion, menuList, rect } from '../render/ui';
import { FIRE, HOLY } from '../render/world-view';
import { clamp, easeOut } from '../core/math';
import type { Build } from '../sim/build';
import { Series } from '../sim/series';
import { SCREEN_H, SCREEN_W, type Game, type MatchConfig, type Scene } from './game';
import { RunScene } from './run-scene';
import { SelectScene } from './select';
import { TitleScene } from './title';

/** The end of a match, with totals over all of its rounds. */
export class ResultsScene implements Scene {
  private readonly builds: [Build, Build];
  private readonly winner: 0 | 1;
  private sel = 0;
  private t = 0;
  private readonly parts = new Particles();

  constructor(
    private readonly game: Game,
    private readonly config: MatchConfig,
  ) {
    this.builds = config.series.builds!;
    this.winner = config.series.champion!;
    game.track(this.builds[this.winner].faction === 'hell' ? 'hell' : 'heaven');
    play('clear');
  }

  update(): void {
    this.t++;
    const { parts, game } = this;
    parts.step();
    const hell = this.builds[this.winner].faction === 'hell';
    if (hell)
      parts.burst(parts.rng.range(0, 640), 368, {
        n: 1,
        colors: FIRE,
        speed: [0.8, 2.4],
        dir: -Math.PI / 2,
        spread: 0.6,
        life: [90, 200],
        size: [1, 4],
        drag: 1,
      });
    else
      parts.burst(parts.rng.range(0, 640), -8, {
        n: 1,
        colors: HOLY,
        speed: [0.5, 1.4],
        dir: Math.PI / 2,
        spread: 0.7,
        life: [160, 300],
        size: [1, 4],
        drag: 1,
        glow: false,
      });
    if (this.t < 40) return;
    const { nav } = game.input;
    if (nav.up || nav.down) {
      this.sel = (this.sel + (nav.down ? 1 : 2)) % 3;
      play('move');
    }
    if (!nav.ok) return;
    play('select');
    const { config } = this;
    const { bestOf } = config.series;
    if (this.sel === 0) {
      const seed = Math.floor(Math.random() * 0x7fffffff);
      game.go(() => new RunScene(game, { ...config, seed, series: new Series(bestOf) }));
    } else if (this.sel === 1) game.go(() => new SelectScene(game, config.solo, bestOf));
    else game.go(() => new TitleScene(game));
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time } = this.game;
    const b = this.builds[this.winner];
    const f = FACTIONS[b.faction];
    // Under the great roof of the winner's side.
    drawPlace(g, huntPlace(b.faction, 'boss', 0), time * 4, 6, SCREEN_W, SCREEN_H, time);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x0a0708, 0.18);
    band(g, 440, -8, 560, 376, 0x0a0708, 0.84, false);
    const alt = this.winner === 1 && this.builds[0].faction === this.builds[1].faction;
    const rise = easeOut(clamp(this.t / 40, 0, 1));
    band(g, 130, 326, 420, 40, 0x0a0708, 0.8, false);
    drawChampion(g, heroFor(b.faction, alt, b.weapon), 'win', time * 0.8, 126, 336, 4.6);
    this.parts.draw(g);

    const word = logo(b.faction);
    g.globalAlpha = rise;
    paste(g, word.art, 440 - word.w / 2, 26 + (1 - rise) * 14);
    g.globalAlpha = 1;
    const who = this.winner === 0 ? 'Player 1' : this.config.solo ? 'The computer' : 'Player 2';
    const { wins, fights, runs } = this.config.series;
    text(g, `${who} wins ${wins[this.winner]} - ${wins[this.winner ? 0 : 1]}`, 440, 88, {
      align: 'center',
      scale: 2,
    });
    text(g, f.motto, 440, 108, { align: 'center', color: f.pale });

    divider(g, 440, 125, 330, f.color);
    const head = ['Player 1', this.config.solo ? 'Computer' : 'Player 2'];
    head.forEach((h, i) =>
      text(g, h, 470 + i * 86, 134, {
        align: 'center',
        color: FACTIONS[this.builds[i].faction].color,
      }),
    );
    const rows: [string, (i: 0 | 1) => string][] = [
      ['Knockouts', (i) => `${fights[i].kills}`],
      ['Damage dealt', (i) => `${Math.round(fights[i].dealt)}%`],
      ['Hits landed', (i) => `${fights[i].hits}`],
      ['Level reached', (i) => `${this.builds[i].level}`],
      ['Rooms cleared', (i) => `${runs[i].rooms}`],
      ['Monsters slain', (i) => `${runs[i].kills}`],
      ['Falls in phase 1', (i) => `${runs[i].deaths}`],
    ];
    rows.forEach(([label, get], r) => {
      const y = 149 + r * 14;
      if (r > 0) rect(g, 284, y - 4, 312, 0.5, f.color, 0.22);
      text(g, label, 288, y, { color: 0xd0c4a8 });
      for (const i of [0, 1] as const) text(g, get(i), 470 + i * 86, y, { align: 'center' });
    });
    menuList(g, ['Rematch', 'Change sides', 'Title screen'], this.sel, 440, 268, time, 25);
  }
}
