import { paragraph, text } from '../art/font';
import type { IconId } from '../art/icons';
import { drawPlace, paintAhead, placeOf } from '../art/place';
import { heroFor, preloadHero } from '../art/sprites';
import { play } from '../audio/sfx';
import { DECREES } from '../content/decrees';
import { FACTIONS } from '../content/factions';
import { STAGES } from '../content/stages';
import { OATHS, PASSIVES, RELICS, type PassiveId } from '../content/upgrades';
import { RARITY_COLORS } from '../content/weapons';
import { clamp, easeOut } from '../core/math';
import { MAP_H, MAP_W, drawMap } from '../render/fixtures';
import { weaponTitle } from '../render/hud';
import {
  DECREE_COLOR,
  EVOLVED,
  TROPHY_COLOR,
  band,
  drawChampion,
  drawIcon,
  drawPrizeArm,
  panel,
  rect,
} from '../render/ui';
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
    paintAhead(placeOf(STAGES[this.stage]));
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
      paintAhead(placeOf(STAGES[this.stage]));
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
    drawPlace(g, placeOf(stage), Math.sin(time * 0.15) * 30, 0, SCREEN_W, SCREEN_H, time);
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x0a0708, 0.34);
    band(g, 320, 6, 250, 172, 0x0a0708, 0.7, false);
    for (const i of [0, 1] as const) this.side(g, i, time);
    // The two letters fall into place and make the picture ring.
    const drop = this.t < 14 ? -((1 - this.t / 14) ** 2) * 160 : 0;
    const ring = this.t >= 14 && this.t < 26 ? Math.sin(this.t * 2.6) * (26 - this.t) * 0.25 : 0;
    text(g, 'VS', 320 + ring, 80 + drop, {
      align: 'center',
      scale: 6,
      color: 0xe8dcc8,
      edge: 0x2a0e0c,
    });

    const { series } = this.config;
    text(g, `Round ${series.round} of ${series.bestOf}`, 320, 18, {
      align: 'center',
      color: 0xe8dcc4,
    });
    text(g, `${series.wins[0]} - ${series.wins[1]}`, 320, 31, {
      align: 'center',
      scale: 2,
      color: 0xffe0a0,
    });

    if (series.decider) {
      const look = { align: 'center', color: 0xff9a6a } as const;
      text(g, 'Last round:', 320, 52, look);
      text(g, `${LAST_STOCKS} lives each`, 320, 63, look);
    }

    if (series.decree) {
      const { name, text: rule } = DECREES[series.decree];
      const look = { align: 'center', color: DECREE_COLOR } as const;
      paragraph(g, `Decree of ${name}`, 320, 134, 84, look);
      paragraph(g, rule, 320, 157, 84, { align: 'center', color: 0xe0d4bc });
    }

    const { expected } = series.habits;
    if (this.config.solo && this.config.difficulty !== 'easy' && expected) {
      const look = { align: 'center', color: 0xff9a6a } as const;
      text(g, `It now expects ${OPENINGS[expected]}.`, 532, 294, look);
      text(g, 'Something else would surprise it.', 532, 306, { align: 'center', color: 0xc4b8a0 });
    }

    panel(g, 320 - MAP_W / 2 - 5, 276 - MAP_H, MAP_W + 10, MAP_H + 9, 0xa89878, false, 0.8);
    drawMap(g, stage, 320 - MAP_W / 2, 282 - MAP_H);
    band(g, 320, 290, 440, stage.note ? 50 : 38, 0x0a0708, 0.86, false);
    text(g, `← ${stage.name} →`, 320, 298, { align: 'center', scale: 2, color: 0xffe0a0 });
    if (stage.note) text(g, stage.note, 320, 318, { align: 'center', color: 0xc8bca4 });
    const key = this.config.solo ? this.game.input.okLabel() : this.game.input.label(0, 'Attack');
    if (this.t > 50)
      text(g, `${key} to fight`, 320, stage.note ? 345 : 338, {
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
    const look = heroFor(b.faction, this.alt(i), b.weapon);
    drawChampion(g, look, 'idle', time * 0.8, x + (i ? w - 52 : 52), 112, 2, i === 1);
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
    drawPrizeArm(g, b.weapon, b.faction, x + 24, y + 7, 26);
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
