import { text } from '../art/font';
import { huntPlace } from '../art/place';
import { ANIM_FRAMES, type AnimId } from '../art/poses';
import { heroFor, prepare, preloadHero } from '../art/sprites';
import { bossTrack } from '../audio/music/pieces';
import { play } from '../audio/sfx';
import { prepareFoes } from '../render/anim';
import { prepareBosses } from '../render/lords';
import { drawBag } from '../render/bag';
import { drawRunHud, stallsOf } from '../render/hud';
import { clock, divide, drawChoices, drawPips, panel, proclaim, rect } from '../render/ui';
import { WorldView, type View } from '../render/world-view';
import { rumbleFor } from '../input/rumble';
import { FACTIONS } from '../content/factions';
import type { Weapon } from '../content/weapons';
import type { Build, ChoicePool } from '../sim/build';
import { huntShare, type RunTally } from '../sim/series';
import { RivalRun, RunSession } from '../sim/run';
import { SCREEN_H, SCREEN_W, type Game, type MatchConfig, type Scene } from './game';
import { PauseMenu } from './menus';
import { TitleScene } from './title';
import { VersusScene } from './versus';

const TITLES: Record<ChoicePool, string> = {
  spell: 'Learn a spell',
  altar: 'The altar',
  level: 'Level up!',
  relic: 'Choose a relic',
  weapon: 'Choose your reward',
};

const TIME_UP = 150;

/** Phase 1. Every player has a world of their own, side by side, under one clock. */
export class RunScene implements Scene {
  private readonly sessions: RunSession[];
  private readonly views: View[];
  private readonly worlds: WorldView[];
  private readonly rival: RivalRun | null;
  private readonly pause: PauseMenu;
  private readonly total: number;
  private left: number;
  private over = 0;
  /** What each player held last, to notice a change. */
  private readonly weapons: Weapon[];

  constructor(
    private readonly game: Game,
    private readonly config: MatchConfig,
  ) {
    const { solo, factions, series } = config;
    // Every round has rooms of its own.
    const seed = config.seed + (series.round - 1) * 7717;
    game.input.solo = solo;
    const share = huntShare(series.round, config.short);
    this.total = this.left = Math.round(config.seconds * share) * 60;
    this.sessions = (solo ? [0] : [0, 1]).map(
      (i) => new RunSession(factions[i], seed, i, series.builds?.[i]),
    );
    if (solo && !series.rival)
      series.rival = new RivalRun(factions[1], config.seed, config.difficulty);
    else series.rival?.nextRound(share);
    this.rival = series.rival;
    const w = SCREEN_W / this.sessions.length;
    this.views = this.sessions.map((_, i) => ({ x: i * w, y: 0, w, h: SCREEN_H }));
    this.worlds = this.sessions.map((_, i) => this.makeView(i));
    this.pause = new PauseMenu(
      game,
      () => game.go(() => new TitleScene(game)),
      () => this.sessions[0].build.weapon.cls,
    );
    this.sessions.forEach((s, i) => preloadHero(heroFor(s.faction, this.isAlt(i), s.build.weapon)));
    this.weapons = this.sessions.map((s) => s.build.weapon);
    for (const side of new Set(this.sessions.map((s) => s.realm))) prepareFoes(side);
    this.awaitLords();
    this.setTrack();
  }

  private isAlt(i: number): boolean {
    return i === 1 && this.config.factions[0] === this.config.factions[1];
  }

  private makeView(i: number): WorldView {
    const s = this.sessions[i];
    const alt = [this.isAlt(i), this.isAlt(i)];
    const v = new WorldView(
      s.world,
      s.realm,
      this.config.seed + s.room * 101,
      alt,
      this.sessions.length > 1 ? 0.75 : 1,
      huntPlace(s.realm, s.type, s.room),
      s.faction,
    );
    v.snap(this.views[i]);
    v.ears.enter(s.type);
    return v;
  }

  /** Has the bosses drawn that are here, and those that come next. */
  private awaitLords(): void {
    prepareBosses(
      this.sessions.flatMap((s) => [
        ...s.world.enemies
          .filter((e) => e.kind === 'boss')
          .map((e) => [e.faction, e.variant] as const),
        s.nextLord,
      ]),
    );
  }

  private setTrack(): void {
    const room = this.sessions.find((s) => s.type === 'boss' && !s.cleared);
    const boss = room?.world.enemies.find((e) => e.kind === 'boss');
    // With one player on each side the two themes take turns.
    const turn = Math.floor((this.total - this.left) / (60 * 45)) % this.sessions.length;
    this.game.track(boss ? bossTrack(boss) : this.sessions[turn].realm);
  }

  update(): void {
    if (this.pause.update()) return;
    const { input } = this.game;
    if (this.over > 0) {
      this.worlds.forEach((w, i) => w.step(this.views[i]));
      if (++this.over === TIME_UP) this.finish();
      return;
    }
    this.left--;
    this.sessions.forEach((s, i) => {
      s.update(input.held[i as 0 | 1]);
      if (this.weapons[i] !== s.build.weapon) {
        this.weapons[i] = s.build.weapon;
        const look = heroFor(s.faction, this.isAlt(i), s.build.weapon);
        prepare(look, Object.keys(ANIM_FRAMES) as AnimId[], true);
      }
      if (this.worlds[i].world !== s.world) {
        this.worlds[i] = this.makeView(i);
        this.awaitLords();
        this.setTrack();
      }
      if (s.pick || s.bag) return;
      rumbleFor(input, i as 0 | 1, s.world, s.fighter);
      this.worlds[i].step(this.views[i]);
    });
    this.rival?.update(1 - this.left / this.total);
    if (this.left % 60 === 0) {
      if (this.left <= 600 && this.left > 0) play('tick');
      this.setTrack();
    }
    if (this.left <= 0) {
      this.over = 1;
      play('timeup');
      for (const s of this.sessions) s.finish();
    }
  }

  private finish(): void {
    const builds = [0, 1].map((i) => this.sessions[i]?.build ?? this.rival!.build) as [
      Build,
      Build,
    ];
    const tally = [0, 1].map((i): RunTally => {
      const s = this.sessions[i];
      return s
        ? { rooms: s.visited, kills: s.kills, deaths: s.deaths }
        : { rooms: this.rival!.visited, kills: this.rival!.visited * 6, deaths: 0 };
    }) as [RunTally, RunTally];
    this.config.series.addRun(builds, tally);
    this.game.go(() => new VersusScene(this.game, this.config, builds, tally));
  }

  draw(g: CanvasRenderingContext2D): void {
    const { input, time } = this.game;
    this.sessions.forEach((s, i) => {
      const v = this.views[i];
      const player = i as 0 | 1;
      this.worlds[i].draw(g, v, {
        chest: s.chest,
        portals: s.portals,
        shop: s.shop,
        stalls: stallsOf(s),
        grave: s.grave,
        prompt: s.prompt,
        key: input.label(player, 'Up'),
      });
      const age = this.total - this.left;
      drawRunHud(g, s, v, input, player, this.worlds[i], time, this.config.series.decree, age);
      if (s.pick) {
        const { pool, cards, sel, t, swap } = s.pick;
        const take = `${input.moveLabel(player)} to move, ${input.label(player, 'Attack')} to take`;
        const keys = swap === null ? take : `${take}, ${input.label(player, 'Dash')} to go back`;
        drawChoices(g, v, TITLES[pool], cards, sel, t, s.build, keys, swap);
      } else if (s.bag) drawBag(g, v, s.bag, s.build, input, player, time);
    });
    if (this.sessions.length > 1) {
      divide(g, 320, SCREEN_H);
    }

    const last = this.left <= 600;
    panel(g, 287, 3, 66, 22, last ? 0xff4030 : 0xc8b8dc, last);
    const beat = last && this.left % 60 > 40 ? 0xffffff : last ? 0xff6050 : 0xffffff;
    text(g, clock(this.left), 320, 7, { align: 'center', scale: 2, color: beat });
    const { series, factions } = this.config;
    if (series.round > 1)
      for (const i of [0, 1] as const)
        drawPips(g, i ? 343 : 297, 42, series.wins[i], series.target, FACTIONS[factions[i]].color);
    if (this.rival) {
      const f = FACTIONS[this.config.factions[1]];
      text(g, `Rival: Lv ${this.rival.build.level}, room ${this.rival.room}`, 320, 30, {
        align: 'center',
        color: f.pale,
      });
    }

    if (this.over > 0) {
      const k = Math.min(1, this.over / 20);
      rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.66 * k);
      proclaim(g, "Time's up!", 134, 7, 0xe8b860, this.over);
      text(g, 'The gates of Purgatory open', 320, 200, {
        align: 'center',
        scale: 2,
        color: 0xffffff,
        alpha: Math.max(0, (this.over - 40) / 20),
      });
    }
    this.pause.draw(g);
  }
}
