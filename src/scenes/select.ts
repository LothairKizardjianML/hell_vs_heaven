import { heroDoll } from '../puppet/cast';
import { dress } from '../puppet/puppet';
import { FILM } from '../render/anim';
import { Slab } from '../art/carve';
import { paragraph, text } from '../art/font';
import { fire } from '../art/light';
import { mix, paste, type Sprite } from '../art/pixels';
import { drawPlace, paintAhead, type PlaceId } from '../art/place';
import { drawTerrain, type Terrain } from '../art/terrain';
import { metal } from '../art/titles';
import { play } from '../audio/sfx';
import { starter } from '../content/weapons';
import { FACTIONS, otherFaction, type Faction } from '../content/factions';
import { B } from '../core/buttons';
import { band, divider, drawChampion, rect } from '../render/ui';
import type { Difficulty } from '../sim/run';
import { settings } from '../core/settings';
import { Series, type BestOf } from '../sim/series';
import { T as Tile, TILE, TileMap } from '../sim/tilemap';
import { SCREEN_H, type Game, type Scene } from './game';
import { RunScene } from './run-scene';
import { TitleScene } from './title';

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'];
const LEVEL_NAMES: Record<Difficulty, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

/** Each player takes a side. Both may take the same one. */
export class SelectScene implements Scene {
  private readonly pick: [Faction, Faction] = ['hell', 'heaven'];
  private readonly ready: [boolean, boolean] = [false, false];
  private level = 1;
  private t = 0;
  private started = false;

  constructor(
    private readonly game: Game,
    private readonly solo: boolean,
    private readonly bestOf: BestOf,
  ) {
    game.input.solo = solo;
    game.track('menu');
    paintAhead(HOMES.hell, HOMES.heaven);
  }

  update(): void {
    this.t++;
    if (this.started) return;
    const { input } = this.game;
    if (input.nav.pause) {
      play('back');
      this.game.go(() => new TitleScene(this.game));
      return;
    }
    if (this.solo) this.updateSolo();
    else for (const i of [0, 1] as const) this.updatePlayer(i, input.pressed[i]);
    if (this.ready[0] && this.ready[1]) this.start();
  }

  private flip(i: 0 | 1): void {
    this.pick[i] = otherFaction(this.pick[i]);
    play('move');
  }

  private updatePlayer(i: 0 | 1, pressed: number): void {
    if (!this.ready[i] && pressed & (B.Left | B.Right)) this.flip(i);
    if (pressed & (B.Attack | B.Jump) && !this.ready[i]) {
      this.ready[i] = true;
      play('select');
    } else if (pressed & B.Dash && this.ready[i]) {
      this.ready[i] = false;
      play('back');
    }
  }

  private updateSolo(): void {
    const { nav } = this.game.input;
    const i = this.ready[0] ? 1 : 0;
    if (nav.left || nav.right) {
      this.flip(i);
      if (i === 0) this.pick[1] = otherFaction(this.pick[0]);
    }
    if (i === 1 && (nav.up || nav.down)) {
      this.level = (this.level + (nav.up ? 1 : 2)) % 3;
      play('move');
    }
    if (nav.ok) {
      this.ready[i] = true;
      play('select');
    } else if (nav.back) {
      play('back');
      if (i === 1) this.ready[0] = false;
      else this.game.go(() => new TitleScene(this.game));
    }
  }

  private start(): void {
    this.started = true;
    play('gong');
    const { game, solo, pick } = this;
    pick.forEach((f, i) => dress(heroDoll(f, i === 1 && pick[0] === f, starter(f)), FILM));
    const config = {
      solo,
      factions: [...pick] as [Faction, Faction],
      difficulty: LEVELS[this.level],
      seed: Math.floor(Math.random() * 0x7fffffff),
      seconds: game.runSeconds,
      short: settings.shortHunts,
      series: new Series(this.bestOf),
    };
    game.go(() => new RunScene(game, config));
  }

  draw(g: CanvasRenderingContext2D): void {
    for (const i of [0, 1] as const) this.half(g, i);
    paste(g, dividingSword(), 320, 0);
    band(g, 320, 4, 330, 30, 0x0a0708, 0.86, false);
    text(g, 'Choose your side', 320, 11, { align: 'center', scale: 2, color: 0xfff4e0 });
  }

  private half(g: CanvasRenderingContext2D, i: 0 | 1): void {
    const { input, time } = this.game;
    const f = FACTIONS[this.pick[i]];
    const cpu = this.solo && i === 1;
    const mine = this.solo ? (this.ready[0] ? i === 1 : i === 0) : !this.ready[i];
    const mid = 160;
    g.save();
    g.beginPath();
    g.rect(i * 320, 0, 320, SCREEN_H);
    g.clip();
    g.translate(i * 320, 0);
    // The same side twice is seen from two places.
    drawPlace(g, HOMES[f.id], i ? 150 : -60, 24, 320, SCREEN_H, time);
    if (!mine && !this.ready[i]) rect(g, 0, 0, 320, SCREEN_H, 0x080506, 0.42);
    drawGround(g, f.id, i, time);

    const alt = i === 1 && this.pick[0] === this.pick[1];
    const look = heroDoll(f.id, alt, starter(f.id));
    // On guard once chosen: a raised weapon would cross the name above.
    drawChampion(g, look, this.ready[i] ? 'crouch' : 'idle', mid, STAND, 3.4, i === 1);

    text(g, cpu ? 'Computer' : `Player ${i + 1}`, mid, 42, { align: 'center', color: 0xfff4e0 });
    text(g, f.name, mid, 53, { align: 'center', scale: 4, color: f.color });
    if (mine) {
      const b = Math.sin(time * 6) * 3;
      text(g, '←', 40 - b, 58, { align: 'center', scale: 2.5, color: 0xffe0b0 });
      text(g, '→', 280 + b, 58, { align: 'center', scale: 2.5, color: 0xffe0b0 });
    }

    divider(g, mid, STAND + 13, 230, mix(f.color, 0x807060, 0.4));
    text(g, f.champion, mid, STAND + 20, { align: 'center', scale: 1.5, color: f.pale });
    text(g, f.trait, mid, STAND + 35, { align: 'center', color: f.color });
    paragraph(g, f.traitText, mid, STAND + 47, 250, { align: 'center', color: 0xe4d8c0 });

    if (cpu) {
      const level = LEVEL_NAMES[LEVELS[this.level]];
      const label = mine ? `↑  Difficulty: ${level}  ↓` : `Difficulty: ${level}`;
      text(g, label, mid, 322, { align: 'center', color: mine ? 0xffe0b0 : 0xc8bca4 });
    }
    if (this.ready[i]) text(g, 'Ready', mid, 336, { align: 'center', scale: 2, color: 0xb8e08c });
    else if (mine) {
      const key = this.solo ? input.okLabel() : input.label(i, 'Attack');
      text(g, `${key} to choose`, mid, 340, {
        align: 'center',
        color: 0xffffff,
        alpha: 0.7 + 0.3 * Math.sin(time * 5),
      });
    }
    g.restore();
  }
}

/** Where each side comes from. */
const HOMES: Record<Faction, PlaceId> = { hell: 'march', heaven: 'terraces' };
/** Height of the ground under the champions, and how much of it shows above the words. */
const STAND = 236;
const grounds = new Map<string, Terrain>();

/** The ground of a side, going down into the dark where the words are. */
function drawGround(g: CanvasRenderingContext2D, side: Faction, i: number, time: number): void {
  let t = grounds.get(side + i);
  if (!t) {
    const map = new TileMap(20, 12, true);
    for (let x = 0; x < 20; x++) for (let y = 4; y < 12; y++) map.set(x, y, Tile.Solid);
    grounds.set(side + i, (t = drawTerrain(map, HOMES[side], (side === 'hell' ? 5 : 8) + i * 6)));
  }
  if (!t.reach(0, 320, 3)) t.more();
  // Without the first row, where a roof would begin.
  const row = t.img.height / 12;
  g.drawImage(
    t.img,
    ...([0, row, t.img.width, t.img.height - row] as const),
    ...([0, STAND - 3 * TILE, 20 * TILE, 11 * TILE] as const),
  );
  for (const l of t.lights)
    if (l.flame) paste(g, fire(side, l.flame, time + l.x), l.x, l.y + STAND - 4 * TILE);
  for (const [y, a] of [
    [6, 0.34],
    [10, 0.5],
    [15, 0.62],
  ])
    rect(g, 0, STAND + y, 320, SCREEN_H, 0x0a0708, a);
}

let sword: Sprite | null = null;
/** A sword as tall as the picture parts the two sides. */
function dividingSword(): Sprite {
  if (sword) return sword;
  const s = new Slab(60, SCREEN_H + 20, 30, 10);
  const steel = metal(0xb8b4bc);
  const gold = metal(0xc89a48);
  const ridge = { as: 'ridge', top: 5, cast: false } as const;
  s.carve('-3.6,60 3.6,60 3.2,190 3.4,330 0,358 -3.4,330 -3,190', steel, ridge);
  s.score('0,64 0,300', steel[1]);
  s.gouge('3.8,131 1.6,133 3.8,136');
  s.gouge('-3.8,247 -1.2,250 -3.8,252');
  for (const y of [84, 158, 211, 287]) s.score([-2.4, y, 1.6, y - 5], steel[5]);
  s.carve('-2.4,32 2.4,32 2.8,58 -2.8,58', metal(0x6c3428), { as: 'round', rim: 2 });
  for (let y = 35; y < 57; y += 4) s.score([-2.6, y, 2.6, y + 2], 0x2a1210);
  s.carve(
    '0,53 ~7,54 13,51 ~20,48 24,42 ~24,55 13,60 ~5,63 0,67 ~-5,63 -13,60 ~-24,55 -24,42 ~-20,48 -13,51 ~-7,54 0,53',
    gold,
    ridge,
  );
  s.carve('0,55 3.4,59 0,64 -3.4,59', metal(0xb83028), ridge);
  s.ink(0x0a0607);
  return (sword = s.sprite());
}
