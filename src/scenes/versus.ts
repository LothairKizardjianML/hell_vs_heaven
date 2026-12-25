import { drawBackdrop } from '../art/backdrop';
import { paste } from '../art/pixels';
import { paragraph, text } from '../art/font';
import { weaponArt, type IconId } from '../art/icons';
import { heroFor, preloadHero, rigFrame } from '../art/sprites';
import { play } from '../audio/sfx';
import { DECREES } from '../content/decrees';
import { FACTIONS } from '../content/factions';
import { STAGES } from '../content/stages';
import { OATHS, PASSIVES, RELICS, type PassiveId } from '../content/upgrades';
import { RARITY_COLORS } from '../content/weapons';
import { clamp, easeOut } from '../core/math';
import { MAP_H, MAP_W, drawMap } from '../render/fixtures';
import { weaponTitle } from '../render/hud';
import { DECREE_COLOR, EVOLVED, TROPHY_COLOR, drawIcon, panel, rect } from '../render/ui';
import { LAST_STOCKS } from '../sim/arena';
import { oathsOf, skillName, trophyLabel, type Build } from '../sim/build';
import { OPENINGS } from '../sim/habits';
import { ArenaScene } from './arena-scene';
import { SCREEN_H, SCREEN_W, type Game, type MatchConfig, type Scene } from './game';
import type { RunTally } from '../sim/series';

/** Shows both finished builds and lets the players choose where to fight. */
export class VersusScene implements Scene {
  private stage: number;
  private t = 0;

  constructor(
    private readonly game: Game,
    private readonly config: MatchConfig,
    private readonly builds: [Build, Build],
    private readonly tally: [RunTally, RunTally],
  ) {
    // A different place is suggested every round.
    this.stage = (config.seed + config.series.round - 1) % STAGES.length;
    game.input.solo = config.solo;
    game.track('menu');
    builds.forEach((b, i) => preloadHero(heroFor(b.faction, this.alt(i), b.weapon)));
  }

  private alt(i: number): boolean {
    return i === 1 && this.builds[0].faction === this.builds[1].faction;
  }

  update(): void {
    this.t++;
    const { nav } = this.game.input;
    if (nav.left || nav.right) {
      this.stage = (this.stage + (nav.right ? 1 : STAGES.length - 1)) % STAGES.length;
      play('move');
    }
    if (nav.ok && this.t > 50) {
      play('gong');
      const { game, config, builds } = this;
      const stage = STAGES[this.stage];
      game.go(() => new ArenaScene(game, config, builds, stage));
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const { time } = this.game;
    const stage = STAGES[this.stage];
    drawBackdrop(g, stage.theme, 64, 0, 0, SCREEN_W, SCREEN_H, time);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x0a0808, 0.45);
    for (const i of [0, 1] as const) this.side(g, i, time);
    const pop = 1 + Math.max(0, 1 - this.t / 14) * 3;
    text(g, 'VS', 320, 128 - 14 * pop, {
      align: 'center',
      scale: 5 * pop,
      color: 0xffffff,
      edge: 0x3a1412,
    });

    const { series } = this.config;
    text(g, `Round ${series.round} of ${series.bestOf}`, 320, 20, { align: 'center' });
    text(g, `${series.wins[0]} - ${series.wins[1]}`, 320, 34, {
      align: 'center',
      scale: 2,
      color: 0xffe9a0,
    });

    if (series.decider) {
      const look = { align: 'center', color: 0xff9a6a } as const;
      text(g, 'Last round:', 320, 56, look);
      text(g, `${LAST_STOCKS} lives each`, 320, 67, look);
    }

    if (series.decree) {
      const { name, text: rule } = DECREES[series.decree];
      const look = { align: 'center', color: DECREE_COLOR } as const;
      paragraph(g, `Decree of ${name}`, 320, 176, 88, look);
      paragraph(g, rule, 320, 202, 88, { align: 'center', color: 0xe0d4bc });
    }

    const { expected } = series.habits;
    if (this.config.solo && this.config.difficulty !== 'easy' && expected) {
      const look = { align: 'center', color: 0xff9a6a } as const;
      text(g, `It now expects ${OPENINGS[expected]}.`, 532, 294, look);
      text(g, 'Something else would surprise it.', 532, 306, { align: 'center', color: 0xc4b8a0 });
    }

    drawMap(g, stage, 320 - MAP_W / 2, 284 - MAP_H);
    panel(g, 210, 288, 220, stage.note ? 46 : 34, 0xb8a8d0, true);
    text(g, 'Stage', 320, 293, { align: 'center', color: 0xb4a88c });
    text(g, `←  ${stage.name}  →`, 320, 306, { align: 'center', color: 0xffe9a0 });
    if (stage.note) text(g, stage.note, 320, 319, { align: 'center', color: 0xb4a88c });
    const key = this.config.solo ? this.game.input.okLabel() : this.game.input.label(0, 'Attack');
    if (this.t > 50)
      text(g, `${key} to fight`, 320, stage.note ? 342 : 334, {
        align: 'center',
        color: 0xffffff,
        alpha: 0.6 + 0.4 * Math.sin(time * 6),
      });
  }

  private side(g: CanvasRenderingContext2D, i: 0 | 1, time: number): void {
    const b = this.builds[i];
    const f = FACTIONS[b.faction];
    const slide = (1 - easeOut(clamp(this.t / 24, 0, 1))) * 320 * (i ? 1 : -1);
    const x = (i ? 368 : 16) + slide;
    const w = 256;
    panel(g, x, 16, w, 262, f.color, false, 0.86);
    const s = rigFrame(heroFor(b.faction, this.alt(i), b.weapon), 'idle', time * 0.8, true);
    g.save();
    g.translate(x + (i ? w - 46 : 46), 108);
    g.scale(i ? -2.5 : 2.5, 2.5);
    paste(g, s);
    g.restore();
    // Beside the far edge of the panel, clear of whatever the champion swings.
    const tx = x + (i ? 12 : w - 12);
    const align = i ? 'left' : 'right';
    const name = i === 0 ? 'Player 1' : this.config.solo ? 'Computer' : 'Player 2';
    text(g, name, tx, 26, { align });
    text(g, f.name, tx, 38, { align, scale: 2, color: f.color });
    const mastery = Object.values(b.mastery).reduce((a, n) => a + n, 0);
    text(g, `Level ${b.level}${mastery ? `, mastery ${mastery}` : ''}`, tx, 60, {
      align,
      color: 0xb8ccd4,
    });
    text(g, `Rooms cleared: ${this.tally[i].rooms}`, tx, 72, { align, color: 0xc4b8a0 });

    if (b.trophies)
      text(g, `${trophyLabel(b.trophies)}: tougher`, tx, 84, {
        align,
        color: TROPHY_COLOR,
      });

    const y = 122;
    g.drawImage(weaponArt(b.weapon.cls, b.faction, b.weapon.rarity), x + 12, y - 5, 24, 24);
    text(g, weaponTitle(b), x + 42, y + 3, { color: RARITY_COLORS[b.weapon.rarity] });
    b.skills.forEach((k, n) => {
      if (!k) return;
      drawIcon(g, k.id as IconId, x + 14, y + 24 + n * 22);
      text(g, skillName(k), x + 42, y + 29 + n * 22, { color: k.form ? EVOLVED : 0xe0c8ff });
      const rank = k.form ? 'Evolved' : `Lv ${k.level}`;
      text(g, rank, x + w - 12, y + 29 + n * 22, { align: 'right', color: 0xffe070 });
    });
    const ranks = Object.entries(b.passives) as [PassiveId, number][];
    ranks.slice(0, 12).forEach(([id, n], k) => {
      const px = x + 12 + (k % 6) * 40;
      const py = y + 68 + Math.floor(k / 6) * 21;
      drawIcon(g, id, px, py);
      text(g, `${n}`, px + 20, py + 6, { color: n >= PASSIVES[id].max ? 0xffe070 : 0xd4c8ac });
    });
    const oaths = oathsOf(b).map((id) => OATHS.find((o) => o.id === id)!.name);
    if (oaths.length)
      paragraph(g, `Oaths: ${oaths.join(', ')}`, x + 12, y + 108, w - 24, { color: 0xd8b060 });
    b.relics.forEach((r, k) => {
      const rx = x + 12 + k * 80;
      panel(g, rx, y + 128, 22, 22, RARITY_COLORS[RELICS[r].rarity]);
      drawIcon(g, r, rx + 2, y + 130);
    });
  }
}
