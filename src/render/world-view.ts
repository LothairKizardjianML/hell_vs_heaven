import { WAVE, drawBehind, drawFixtures, drawWave } from './fixtures';
import { SOUL, soulReady, type Soul } from '../sim/soul';
import { DIG, ENEMY_TEAM, PRAYER } from '../sim/enemies';
import { SMALL, plateOf, shelteredBy } from '../sim/traits';
import { TRAITS } from '../content/traits';
import { Ears } from '../audio/ears';
import { drawPool, flame, roomColor, shotArt, type ShotArt } from '../art/fx';
import { pickupArt, soulArt } from '../art/pickups';
import { chestArt, graveArt, merchantArt, portal, stallArt, standard } from '../art/rooms';
import { text } from '../art/font';
import { icon, type IconId } from '../art/icons';
import {
  DENSITY,
  Pix,
  css,
  makeCanvas,
  mix,
  outline,
  paste,
  silhouette,
  type Sprite,
} from '../art/pixels';
import { drawTerrain, glow, plankArt, type Light, type Terrain, type Theme } from '../art/terrain';
import { fire, type FlameId } from '../art/light';
import { dice } from '../art/paint';
import { drawMist, drawPlace, type PlaceId } from '../art/place';
import { FACTIONS, type Faction } from '../content/factions';
import { SKILLS, type SkillId } from '../content/skills';
import { MOVES, strokeOf } from '../content/weapons';
import { HURL, SHIELD, isPerfect } from '../sim/combat';
import { PLANK, type Plank } from '../sim/planks';
import { STREAK_NAMES } from '../sim/streak';
import { PIVOT } from '../sim/swing';
import { TILE } from '../sim/tilemap';
import { settings } from '../core/settings';
import { clamp, lerp } from '../core/math';
import type { Enemy, Entity, Fighter, GameEvent, Zone } from '../sim/entities';
import { DOOR_LABELS, type Chest, type Grave, type Portal, type ShopItem } from '../sim/run';
import type { World } from '../sim/world';
import { ELITE, enemySprite, fighterMotion, invaderDoll, invaderMotion } from './anim';
import { Troupe, type Shown } from './troupe';
import { heroDoll } from '../puppet/cast';
import { sweep, thrust, type SlashTint } from '../puppet/trail';
import { Between, Glide } from '../core/beat';
import { SPELL_EVENTS, SpellFx } from './spell-fx';
import { blaze, omens, thrown, wonders } from './lord-fx';
import { moundSprite } from '../art/sprites';
import { FxLayer, type RampId } from './fx-layer';
import { Particles } from './particles';
import { drawWarning } from './kit';
import { bar } from './ui';
import { arc, beam, column, ring, snap, threat } from './strokes';

export const FIRE = [0xffd078, 0xf08a2c, 0xc8481a, 0x7c2010];
const SOUL_DUST = [0xffffff, 0xc8e4ff, 0x70a8ff];
export const HOLY = [0xfffdf0, 0xfbeab0, 0xf0cc70, 0xc8983c];
/** Clods of a grave, and what glows between them. */
const EARTH = [0x40302c, 0x70584a, 0x2c2020, 0xc8481a];
const BRUISE = [0xffffff, 0xfaead0, 0xecbc7c, 0xb8804c];
const GOLD_DUST = [0xffffff, 0xffe070, 0xf0b030];
const GRUDGE = [0xffffff, 0xffd050, 0xff5030];
const WOOD = [0xb08858, 0x7c5a3a, 0x4a3626];
const BLOOD = [0xff5060, 0xc01830, 0xffb0a0];

/** Milliseconds of a frame to spend on painting a new room. */
const ROOM_MS = 5;

interface Ghost {
  s: Sprite;
  x: number;
  y: number;
  facing: number;
  age: number;
  color?: string;
}

interface Popup {
  x: number;
  y: number;
  vy: number;
  age: number;
  text: string;
  color: number;
  scale: number;
}

interface Body2 {
  /** Distance walked, for leg movement. */
  stride: number;
  /** Squash: below 1 is flat and wide. */
  sy: number;
  spin: number;
}

export interface Props {
  chest: Chest | null;
  portals: Portal[];
  shop: ShopItem[];
  /** Where goods lie for sale, each with the colour of what it holds. */
  stalls: { x: number; y: number; color: number }[];
  grave: Grave | null;
  prompt: { x: number; y: number; text: string } | null;
  key: string;
}

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far a digger stands out of the ground, from 0 to 1. */
function risen(e: Enemy): number {
  if (e.state === 'windup') return Math.min(1, e.t / 10);
  if (e.state === 'strike') return Math.min(1, 0.45 + e.t / 6);
  if (e.state === 'recover' && e.pattern === 'down') return Math.max(0, 1 - e.t / DIG.down);
  return 1;
}

/** One of Heaven's marks: a nail of light. */
function star(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.drawImage(glow(0xffe9a0), x - 8, y - 8, 16, 16);
  g.fillStyle = '#f0cc70';
  g.fillRect(x - 2.5, y - 2, 5, 1.5);
  g.fillRect(x - 1, y - 4.5, 2, 9);
  g.fillStyle = '#fffdf0';
  g.fillRect(x - 2, y - 1.5, 4, 0.5);
  g.fillRect(x - 0.5, y - 4, 1, 9.5);
}

/** Marks on their way from the slain to the next foe. */
interface Flight {
  x: number;
  y: number;
  to: { x: number; y: number };
  n: number;
  age: number;
}
/** Frames that a flight takes, and how far apart its marks follow each other. */
const FLIGHT = { time: 9, gap: 2 };

/** Draws one world into one part of the screen, and turns its events into effects. */
export class WorldView {
  readonly cam = { x: 0, y: 0, zoom: 1 };
  readonly parts = new Particles();
  private readonly fx: FxLayer;
  /** Everything that spells leave in the world, and what falls from foes. */
  private readonly spells: SpellFx;
  private readonly terrain: Terrain;
  private readonly side: 'hell' | 'heaven';
  readonly ears: Ears;
  private readonly bodies = new Map<number, Body2>();
  private ghosts: Ghost[] = [];
  private popups: Popup[] = [];
  private shake = 0;
  private time = 0;
  private flashes: { color: string; k: number }[] = [];
  /** Everything is drawn here first, at one size of pixel, and then shown as large as the camera wants. */
  private readonly film = makeCanvas(1, 1);
  /** Pixels of the film to a unit. */
  private fine = DENSITY;
  private readonly troupe = new Troupe();
  private readonly between = new Between();
  private readonly glide = new Glide();
  /** The clock and the zoom one step ago. */
  private was = { time: 0, zoom: 1 };
  /** Darkness over a room of the hunt until the part in sight is painted, then lifting. */
  private curtain: number;
  /** A cone of light where someone was knocked out. */
  private waves: { x: number; y: number; age: number; color: number }[] = [];
  private flights: Flight[] = [];
  private kos: { x: number; y: number; dx: number; dy: number; age: number; color: number }[] = [];

  constructor(
    readonly world: World,
    readonly theme: Theme,
    seed: number,
    /** Which fighters wear their side's second outfit. */
    private readonly alt: readonly boolean[],
    /** Share of the sound this view may make. Less in split screen. */
    loud = 1,
    private readonly place: PlaceId = theme === 'heaven' ? 'terraces' : 'march',
    /** The side of whoever hunts here. The land itself is the other's. */
    private readonly own: 'hell' | 'heaven' = theme === 'heaven' ? 'heaven' : 'hell',
  ) {
    this.terrain = drawTerrain(world.map, place, seed);
    this.side = theme === 'heaven' ? 'heaven' : 'hell';
    this.ears = new Ears(world, this.own, loud, this.side);
    // Light adds up quickly on Heaven's bright sky.
    this.fx = new FxLayer(theme === 'heaven' ? 0.45 : 0.85);
    this.curtain = world.mode === 'run' ? 1 : 0;
    this.spells = new SpellFx({
      world,
      fx: this.fx,
      parts: this.parts,
      kick: (n) => this.kick(n),
      twin: (g, id, of, now, how) => {
        this.troupe.move(`twin${id}`, heroDoll(of.faction, alt[of.slot], of.build.weapon), now);
        this.troupe.draw(g, `twin${id}`, 1, this.time, how);
      },
    });
  }

  private body(id: number): Body2 {
    let b = this.bodies.get(id);
    if (!b) this.bodies.set(id, (b = { stride: 0, sy: 1, spin: 0 }));
    return b;
  }

  /** Puts the camera on its target at once. */
  snap(view: View): void {
    this.follow(view, 1);
    this.was.zoom = this.cam.zoom;
  }

  private follow(view: View, k: number): void {
    const { world, cam } = this;
    if (world.mode === 'arena') {
      const alive = world.fighters.filter((f) => f.state !== 'dead');
      const mid = world.map.pxW / 2;
      const xs = alive.length ? alive.map((f) => clamp(f.x, -90, world.map.pxW + 90)) : [mid];
      const ys = alive.length ? alive.map((f) => clamp(f.y - 13, -40, world.map.pxH + 60)) : [240];
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      // Leans toward the middle of the stage so the nearest edge and the drop stay in view.
      const cx = lerp((x0 + x1) / 2, mid, 0.22);
      const y0 = Math.min(...ys, 220);
      const y1 = Math.max(...ys, 270);
      const zoom = clamp(Math.min(view.w / (x1 - x0 + 300), view.h / (y1 - y0 + 170)), 0.74, 1.45);
      cam.zoom = lerp(cam.zoom, zoom, k * 0.6);
      cam.x = lerp(cam.x, cx - view.w / 2 / cam.zoom, k);
      cam.y = lerp(cam.y, (y0 + y1) / 2 + 14 - view.h / 2 / cam.zoom, k);
      return;
    }
    const f = world.fighters[0];
    const tx = clamp(
      f.x + f.facing * view.w * 0.09 + f.vx * 8 - view.w / 2,
      0,
      Math.max(0, world.map.pxW - view.w),
    );
    const ty = clamp(f.y - 24 - view.h * 0.56, 0, Math.max(0, world.map.pxH - view.h));
    cam.x = lerp(cam.x, tx, k);
    cam.y = lerp(cam.y, ty, k * 0.8);
  }

  step(view: View): void {
    const { world } = this;
    this.between.step();
    this.troupe.step();
    this.was = { time: this.time, zoom: this.cam.zoom };
    this.time += 1 / 60;
    this.terrain.more();
    this.follow(view, 0.11);
    this.shake *= 0.86;
    if (this.shake < 0.2) this.shake = 0;
    const events = world.drain();
    for (const e of events) this.react(e);
    this.ears.step(events, this.cam, view);
    this.spells.step();
    for (const f of world.fighters) this.animate(f);
    for (const e of world.enemies) {
      const b = this.body(e.id);
      if (e.hitstop === 0) b.stride += Math.abs(e.vx);
      // A thrown foe leaves a trail for as long as it can knock others over.
      const flies = e.hurler && Math.hypot(e.vx, e.vy) > HURL.min && world.frame % 2 === 0;
      if (e.kind === 'invader') {
        const now = invaderMotion(e, b.stride, this.time);
        this.troupe.move(`${e.id}`, invaderDoll(e.faction), now);
        if (flies) this.echo(e, this.stand(e), 0xffe0a8, 1);
      } else if (flies)
        this.ghosts.push({
          s: enemySprite(e, b.stride, this.time),
          x: e.x,
          y: e.y,
          facing: e.facing,
          age: 1,
          color: '#ffe0a8',
        });
    }
    this.ambient(view);
    this.loops();
    this.fx.step();
    this.parts.step();
    for (const p of this.popups) {
      p.age++;
      p.y += p.vy;
      p.vy *= 0.9;
    }
    this.popups = this.popups.filter((p) => p.age < 46);
    for (const s of this.ghosts) s.age++;
    this.ghosts = this.ghosts.filter((s) => s.age < 14);
    for (const f of this.flights) f.age++;
    this.flights = this.flights.filter((f) => f.age < FLIGHT.time + f.n * FLIGHT.gap);
    for (const v of this.waves) v.age++;
    this.waves = this.waves.filter((v) => v.age < WAVE);
    for (const k of this.kos) k.age++;
    this.kos = this.kos.filter((k) => k.age < 50);
    for (const f of this.flashes) f.k *= 0.82;
    this.flashes = this.flashes.filter((f) => f.k > 0.03);
    this.glide.mark([
      this.cam,
      ...world.fighters,
      ...world.enemies,
      ...world.shots,
      ...world.pickups.map((p) => p.body),
    ]);
  }

  /** How a painted figure stands: its feet, its side, and whether there is ground for its cloth. */
  private stand(e: Entity & { facing: number }): Shown {
    return { x: e.x, y: e.y, facing: e.facing, floor: e.grounded ? e.y : undefined };
  }

  private echo(e: Entity, how: Shown, color: number, age: number): void {
    const s = this.troupe.echo(`${e.id}`, this.time, how, color);
    if (s) this.ghosts.push({ s, x: e.x, y: e.y, facing: 1, age });
  }

  private animate(f: Fighter): void {
    const b = this.body(f.id);
    if (f.hitstop === 0) b.stride += Math.abs(f.vx);
    b.sy += (1 - b.sy) * 0.22;
    const fast = f.state === 'stun' && Math.hypot(f.vx, f.vy) > 6.5;
    b.spin = fast ? b.spin + 0.36 * -f.facing : 0;
    const doll = heroDoll(f.faction, this.alt[f.slot], f.build.weapon);
    this.troupe.move(`${f.id}`, doll, fighterMotion(f, b.stride, this.time));
    const every = this.world.frame % 2 === 0;
    if (
      every &&
      (f.state === 'dash' ||
        (f.state === 'skill' && (f.skill === 'rush' || f.skill === 'ascend')) ||
        f.dive > 0 ||
        fast)
    )
      this.echo(f, this.stand(f), f.faction === 'hell' ? 0xff6a2a : 0xffe9a0, 0);
    const colors = f.faction === 'hell' ? FIRE : HOLY;
    if (f.state === 'skill' && f.skill === 'rush')
      this.parts.burst(f.x, f.y - 13, {
        n: 4,
        colors: FIRE,
        speed: [0.5, 2],
        area: 9,
        life: [10, 24],
        size: [2, 5],
      });
    if ((f.state === 'skill' && f.skill === 'ascend') || f.dive > 0)
      this.parts.burst(f.x, f.y - 4, {
        n: 3,
        colors: HOLY,
        speed: [0.4, 1.6],
        area: 9,
        life: [14, 30],
      });
    if (fast)
      this.parts.burst(f.x, f.y - 13, {
        n: 2,
        colors: [0xffffff, 0xb0a8c8],
        speed: [0, 0.6],
        area: 5,
        life: [16, 32],
        size: [3, 6],
        glow: false,
      });
    if (f.state === 'attack' && f.charge > 4)
      this.parts.burst(f.x, f.y - 14, { n: 1, colors, speed: [0.4, 1.4], area: 14, life: [8, 18] });
    if (f.streak > 0 && Math.abs(f.vx) > 1 && this.world.frame % (8 - f.streak * 2) === 0)
      this.parts.burst(f.x, f.y - 4, {
        n: 1,
        colors: f.faction === 'hell' ? FIRE : HOLY,
        speed: [0.2, 0.9],
        dir: -Math.PI / 2,
        spread: 0.8,
        area: 6,
        life: [12, 26],
      });
    if (f.surge > 0 && (f.surge > 90 || f.surge % 20 < 10))
      this.parts.burst(f.x, f.y - 6, {
        n: 1,
        colors: SOUL_DUST,
        speed: [0.6, 1.8],
        dir: -Math.PI / 2,
        spread: 0.5,
        area: 11,
        life: [16, 34],
        size: [2, 4],
      });
    if (f.frenzy > 1 && this.world.frame % Math.max(2, 8 - f.frenzy) === 0)
      this.parts.burst(f.x + f.facing * 7, f.y - 13, {
        n: 1,
        colors: BLOOD,
        speed: [0.4, 1.4],
        area: 6,
        life: [8, 18],
      });
    if (f.grudge > 0 && this.world.frame % 3 === 0)
      this.parts.burst(f.x + f.facing * 8, f.y - 18, {
        n: 1,
        colors: GRUDGE,
        speed: [0.4, 1.2],
        area: 7,
        life: [10, 20],
      });
    if (f.burn && this.world.frame % 4 === 0)
      this.parts.burst(f.x, f.y - 12, {
        n: 1,
        colors: FIRE,
        speed: [0.3, 1],
        dir: -Math.PI / 2,
        spread: 1,
        area: 8,
      });
    if (f.fastFall && !f.grounded)
      this.parts.burst(f.x, f.y - 26, {
        n: 1,
        colors: [0xffffff],
        speed: [0, 0.2],
        area: 5,
        life: [6, 12],
      });
  }

  private ambient(view: View): void {
    const { cam, parts, world } = this;
    if (world.frame % 5 === 0) {
      const w = view.w / cam.zoom;
      const h = view.h / cam.zoom;
      const x = cam.x + parts.rng.next() * w;
      const hell = this.theme === 'hell' || (this.theme === 'purgatory' && x < world.map.pxW / 2);
      if (hell)
        parts.burst(x, cam.y + h * parts.rng.range(0.5, 1.05), {
          n: 1,
          colors: FIRE,
          speed: [0.4, 1],
          dir: -Math.PI / 2,
          spread: 0.9,
          life: [70, 170],
          size: [1, 2.4],
          drag: 1,
        });
      else
        parts.burst(x, cam.y + h * parts.rng.range(-0.05, 0.6), {
          n: 1,
          colors: [0xf8e4a0, 0xe0b850, 0xb88c38],
          speed: [0.25, 0.7],
          dir: Math.PI * 0.68,
          spread: 0.8,
          life: [90, 200],
          size: [1, 2.4],
          drag: 1,
          glow: false,
        });
    }
    for (const z of world.zones) {
      if (z.kind === 'sanctuary' && world.frame % 3 === 0)
        parts.burst(z.x + (parts.rng.next() - 0.5) * z.w, z.y - 2, {
          n: 1,
          colors: HOLY,
          speed: [0.4, 1.2],
          dir: -Math.PI / 2,
          spread: 0.3,
          life: [20, 44],
          drag: 0.99,
        });
    }
  }

  /** Effects that stay on something for as long as it lasts. */
  private loops(): void {
    const { fx, world } = this;
    for (const s of world.shots) {
      const angle = Math.atan2(s.vy, s.vx);
      const holy = s.hit.element === 'holy';
      if (s.wait > 0) continue;
      if (s.kind === 'bolt' || s.kind === 'ember')
        fx.hold(`shot${s.id}`, 'fireball', s.x, s.y, {
          ramp: 'ember',
          angle,
          radius: s.kind === 'bolt' ? s.r * 0.86 : 4,
          grow: s.r > 10 ? 2 : 1,
        });
      else if (s.kind === 'lance' || s.kind === 'orb')
        fx.hold(`shot${s.id}`, 'plasmaShot', s.x, s.y, {
          ramp: holy ? 'grace' : 'ember',
          angle,
          size: s.kind === 'lance' ? 1 + s.r : 5,
          grow: s.r > 10 ? 1.8 : 1,
        });
    }
    for (const z of world.zones)
      if (z.kind === 'meteor' && z.age <= z.delay) {
        const p = meteorAt(z);
        fx.hold(`zone${z.id}`, 'fireball', p.x, p.y, {
          ramp: 'ember',
          angle: Math.atan2(METEOR.y, -METEOR.x),
          radius: clamp(z.w * 0.2, 6, 20),
          grow: Math.max(1, z.w / 28),
        });
      }
    for (const f of world.fighters) {
      if (f.aegis > 0)
        fx.hold(`aegis${f.id}`, 'divineShield', f.x, f.y + 7, { ramp: 'moon', radius: 24 });
      if (f.state === 'dizzy') fx.hold(`dizzy${f.id}`, 'stunned', f.x, f.y + 4);
      if (f.state === 'attack' && f.grounded && f.hitstop === 0) this.scuff(f);
      if (f.state === 'attack' && f.charge > 6)
        fx.hold(`charge${f.id}`, 'spellCharge', f.x - 9 * f.facing, f.y - 19, {
          ramp: f.faction === 'hell' ? 'ember' : 'grace',
          flip: f.facing < 0,
          light: 0.7,
        });
    }
  }

  /** What a blow does to the ground: it cracks under a weapon driven into it, and dust flies. */
  private scuff(f: Fighter): void {
    const { body, windows, heavy } = MOVES[f.moveCls][f.move];
    const w = windows.find((o) => o.from === f.moveT);
    if (!w) return;
    if (body === 'plant') {
      this.fx.play('groundSlam', f.x + f.facing * 4, f.y, {
        ramp: f.faction === 'hell' ? 'ember' : 'grace',
        reach: w.trail.r,
        last: heavy ? 0.6 : 0.42,
      });
      this.kick(heavy ? 3 : 1.2);
    } else if (body === 'slide' || body === 'ram' || w.trail.from < -60 || w.trail.to < -60)
      this.parts.burst(f.x + f.facing * 10, f.y - 1, {
        n: 7,
        colors: [0xb8ac98, 0x8c8070, 0xe0d8c8],
        speed: [0.6, 2.4],
        dir: f.facing > 0 ? -2.6 : -0.55,
        spread: 0.7,
        area: 10,
        gravity: 0.12,
      });
  }

  /** How far the floor is below a point, for sparks and rubble to land on. */
  private drop(x: number, y: number, most = 72): number {
    const { map } = this.world;
    for (let d = 0; d < most; d += 4)
      if (map.solid(Math.floor(x / 16), Math.floor((y + d) / 16))) return d;
    return most;
  }

  /** Plays an effect whose contact point sits above the floor. */
  private strike(
    id: 'hitSpark' | 'bluntHit' | 'critHit' | 'parry',
    x: number,
    y: number,
    ramp?: RampId,
    flip = false,
  ): void {
    const height = Math.max(6, this.drop(x, y));
    this.fx.play(id, x, y + height, { ramp, flip, height, grow: 1.6 });
  }

  private boom(x: number, y: number, r: number, ramp: RampId): void {
    const d = this.drop(x, y, r + 12);
    const size = clamp(r / 27, 0.5, 2.2);
    this.fx.play('smallExplosion', x, y + (d < r + 12 ? d : r * 0.5), {
      ramp,
      size,
      last: 0.75,
      grow: Math.max(1, size),
    });
  }

  private burstOfLight(x: number, y: number, ramp: RampId): void {
    this.fx.play('manaBurst', x, y + 28, { ramp, skip: 0.27, last: 0.8 });
  }

  private kick(n: number): void {
    if (settings.shake) this.shake = Math.min(16, Math.max(this.shake, n));
  }

  private react(e: GameEvent): void {
    const { parts } = this;
    if (SPELL_EVENTS.has(e.type)) {
      this.spells.react(e);
      return;
    }
    const own = e.tag === 'heaven' ? HOLY : FIRE;
    const ramp: RampId = e.tag === 'heaven' ? 'grace' : 'ember';
    switch (e.type) {
      case 'hit': {
        if (e.tag === 'fizzle') {
          parts.burst(e.x, e.y, { n: 4, colors: [0xffffff, 0xc0b8d8], speed: [0.5, 2] });
          return;
        }
        const colors =
          e.tag === 'fire' || e.tag === 'burn'
            ? FIRE
            : e.tag === 'holy'
              ? HOLY
              : [0xffffff, 0xffe8b0, 0xffb060];
        if (e.tag === 'burn') {
          parts.burst(e.x, e.y, { n: 3, colors, speed: [0.5, 1.5], area: 6 });
        } else {
          const big = e.heavy || e.crit;
          this.kick(big ? 4 + e.n * 0.16 : 1.4 + e.n * 0.06);
          const tint = e.tag === 'fire' ? 'ember' : e.tag === 'holy' ? 'grace' : 'steel';
          this.strike(e.crit ? 'critHit' : 'hitSpark', e.x, e.y, tint, e.dir < 0);
          if (e.heavy && !e.crit) this.strike('bluntHit', e.x, e.y);
        }
        this.popups.push({
          x: e.x + (parts.rng.next() - 0.5) * 10,
          y: e.y - 18,
          vy: -1.7,
          age: 0,
          text: e.crit ? `${Math.round(e.n)}!` : `${Math.max(1, Math.round(e.n))}`,
          color: e.crit ? 0xffd040 : e.tag === 'burn' ? 0xff8a40 : 0xffffff,
          scale: e.crit ? 2 : 1,
        });
        return;
      }
      case 'block':
        this.strike('hitSpark', e.x, e.y, 'moon', e.dir < 0);
        return;
      case 'guard':
        this.kick(1 + e.n * 0.15);
        this.strike('hitSpark', e.x, e.y, ramp, e.dir > 0);
        return;
      case 'parry':
        this.kick(4);
        this.strike('parry', e.x, e.y);
        this.popups.push({
          x: e.x,
          y: e.y - 22,
          vy: -1.2,
          age: 0,
          text: 'Perfect!',
          color: 0xfff0a0,
          scale: 1,
        });
        return;
      case 'shatter':
        this.kick(9);
        this.burstOfLight(e.x, e.y, ramp);
        parts.burst(e.x, e.y, { n: 18, colors: own, speed: [2, 6], life: [18, 40], size: [2, 3] });
        this.popups.push({
          x: e.x,
          y: e.y - 24,
          vy: -1.2,
          age: 0,
          text: 'Shield broken!',
          color: 0xff8060,
          scale: 1,
        });
        return;
      case 'reflect':
        this.strike('parry', e.x, e.y, 'moon');
        return;
      case 'jump':
      case 'airjump': {
        const b = this.body(e.id);
        b.sy = 1.22;
        if (e.type === 'airjump')
          parts.burst(e.x, e.y, {
            n: 9,
            colors: own,
            speed: [0.8, 2.6],
            dir: Math.PI / 2,
            spread: 1.6,
          });
        else
          parts.burst(e.x, e.y, {
            n: 5,
            colors: [0xd8cce0, 0xa89c84],
            speed: [0.4, 1.6],
            dir: -Math.PI / 2,
            spread: 2.6,
            glow: false,
          });
        return;
      }
      case 'land':
        this.body(e.id).sy = 0.76;
        if (e.n > 8) this.kick(5);
        if (e.n > 5) {
          this.fx.play('heavyLanding', e.x, e.y, { ramp: 'ash', last: 0.7 });
          return;
        }
        parts.burst(e.x, e.y, {
          n: Math.min(14, 2 + e.n),
          colors: [0xd8cce0, 0xa89c84],
          speed: [0.6, 2.4],
          dir: -Math.PI / 2,
          spread: 2.8,
          glow: false,
        });
        return;
      case 'dash':
        parts.burst(e.x, e.y + 8, {
          n: 9,
          colors: own,
          speed: [1, 3],
          dir: e.dir > 0 ? Math.PI : 0,
          spread: 1,
        });
        return;
      case 'swing':
        // The wind of a blow struck at a run, blown out behind it.
        if (e.n > 0)
          parts.burst(e.x - e.dir * 8, e.y, {
            n: 9,
            colors: [0xffffff, 0xe8e0c8],
            speed: [1.5, 3.6],
            dir: e.dir > 0 ? Math.PI : 0,
            spread: 0.5,
            area: 9,
            life: [8, 18],
          });
        return;
      case 'cast':
        parts.burst(e.x, e.y, {
          n: 10,
          colors: SKILLS[e.tag as SkillId].faction === 'hell' ? FIRE : HOLY,
          speed: [0.5, 2.4],
          area: 6,
        });
        return;
      case 'explode': {
        const holy =
          e.tag === 'holy' ||
          e.tag === 'column' ||
          e.tag === 'ray' ||
          e.tag === 'verdict' ||
          e.tag === 'incense' ||
          e.tag === 'aegis' ||
          e.tag === 'sanctuary';
        const tint = holy ? HOLY : FIRE;
        if (e.tag === 'incense') return;
        this.kick(
          e.tag === 'sanctuary' || e.tag === 'rage' || e.tag === 'aegis' ? 2 : 3 + e.n * 0.12,
        );
        this.blaze(e, tint);
        return;
      }
      case 'rupture':
        this.kick(4 + e.n * 1.5);
        parts.burst(e.x, e.y, {
          n: 12 + e.n * 8,
          colors: FIRE,
          speed: [1.5, 4.5 + e.n * 0.6],
          area: 6,
          life: [16, 40],
          size: [2, 5],
        });
        return;
      case 'mark':
        parts.burst(e.x, e.y - 6, { n: 6, colors: HOLY, speed: [0.3, 1.2], area: 8 });
        return;
      case 'ward':
        parts.burst(e.x, e.y, {
          n: 12,
          colors: HOLY,
          speed: [0.6, e.tag === 'gone' ? 2.6 : 1.4],
          area: 12,
        });
        return;
      case 'spawn':
        this.fx.play('collectBurst', e.x, e.y + 30, { ramp });
        return;
      case 'dig':
        // It crawls along, dives, or breaks out.
        if (e.n === 2) this.kick(4);
        parts.burst(e.x, e.y - 1, {
          n: [3, 10, 22][e.n],
          colors: EARTH,
          speed: e.n === 2 ? [1.5, 5] : [0.4, 1.8],
          dir: -Math.PI / 2,
          spread: e.n === 2 ? 0.9 : 1.3,
          area: e.n === 2 ? 10 : 7,
          life: [14, 34],
          size: [1, e.n === 2 ? 4 : 2],
        });
        return;
      case 'pass': {
        const to = this.world.enemies.find((o) => o.id === e.id);
        if (to) this.flights.push({ x: e.x, y: e.y, to, n: e.n, age: 0 });
        return;
      }
      case 'dive':
        this.body(e.id).sy = 1.3;
        parts.burst(e.x, e.y, { n: 14, colors: own, speed: [1, 3.4], life: [10, 22] });
        return;
      case 'gust': {
        // Wind rolls down and outward from under the wings: down for Heaven, ash for Hell.
        const holy = e.tag === 'heaven';
        for (const side of [-1, 1]) {
          const roll = { dir: Math.PI / 2 - side * 0.95, spread: 0.5, area: 6 };
          parts.burst(e.x + side * 8, e.y + 6, {
            ...roll,
            n: 16 + e.n * 4,
            colors: holy ? [0xffffff, 0xdce6fa, 0xa8b4d8] : [0x6a5a5c, 0x4a4246, 0x8a7472],
            speed: [2.4, 6],
            life: [10, 24],
            size: [2, 4],
            glow: false,
          });
          parts.burst(e.x + side * 8, e.y + 4, {
            ...roll,
            n: 6 + e.n * 3,
            colors: own,
            speed: [3, 6.5],
            life: [8, 18],
          });
        }
        // A little of it hangs in the air and sinks.
        parts.burst(e.x, e.y + 10, {
          n: 4 + e.n * 2,
          colors: holy ? [0xffffff, 0xdce6fa] : [0x6a5a5c, 0xc8481a],
          speed: [0.4, 1.6],
          area: 12,
          life: [26, 48],
          size: [1, 3],
          gravity: 0.03,
          glow: false,
        });
        return;
      }
      case 'clash':
        this.kick(2.5 + e.n * 0.6);
        this.strike('bluntHit', e.x, e.y, 'steel', e.dir < 0);
        parts.burst(e.x, e.y, { n: 12, colors: BRUISE, speed: [1.5, 4.5], life: [10, 24] });
        return;
      case 'slam':
        this.kick(4 + e.n);
        this.strike('bluntHit', e.x, e.y, 'steel', e.dir > 0);
        parts.burst(e.x, e.y, {
          n: 22,
          colors: EARTH,
          speed: [1, 4.5],
          dir: e.dir > 0 ? Math.PI : 0,
          spread: 1.2,
          area: 8,
          life: [16, 36],
          size: [1, 4],
        });
        return;
      case 'raise':
        this.fx.play('collectBurst', e.x, e.y + 14, { ramp: 'grace' });
        parts.burst(e.x, e.y, { n: 18, colors: HOLY, speed: [0.4, 2.4], life: [18, 40], area: 9 });
        return;
      case 'kill':
        this.fx.play('poof', e.x, e.y + 17, {
          ramp: e.tag === 'heaven' ? undefined : 'ash',
          last: 0.6,
        });
        parts.burst(e.x, e.y, { n: 16, colors: own, speed: [1, 5], life: [16, 40], size: [1, 3] });
        return;
      case 'escape':
        parts.burst(e.x, e.y, { n: 24, colors: GOLD_DUST, speed: [0.8, 3.4], life: [14, 34] });
        return;
      case 'ambush':
        this.kick(6);
        return;
      case 'invade':
        this.kick(8);
        this.fx.play('lightningStrike', e.x, e.y + 13, { ramp: 'blood' });
        this.fx.play('collectBurst', e.x, e.y + 30, { ramp: 'blood' });
        return;
      case 'bosskill':
        this.kick(16);
        this.flashes.push({ color: '#ffffff', k: 0.8 });
        if (e.tag === 'heaven') {
          this.burstOfLight(e.x, e.y, 'grace');
          this.fx.play('featherBurst', e.x, e.y);
        } else this.fx.play('darkExplosion', e.x, e.y + 40, { ramp: 'ember', skip: 0.55 });
        for (let i = 0; i < 2; i++)
          parts.burst(e.x, e.y, {
            n: 24,
            colors: own,
            speed: [1, 9],
            life: [30, 80],
            size: [2, 7],
            area: 16,
          });
        return;
      case 'ko': {
        this.kick(16);
        const cx = this.world.map.pxW / 2;
        const d = Math.hypot(cx - e.x, 200 - e.y) || 1;
        const color = FACTIONS[e.tag as 'hell' | 'heaven'].color;
        this.kos.push({ x: e.x, y: e.y, dx: (cx - e.x) / d, dy: (200 - e.y) / d, age: 0, color });
        this.flashes.push({ color: css(mix(color, 0xffffff, 0.5)), k: 0.5 });
        return;
      }
      case 'down':
        this.kick(9);
        this.boom(e.x, e.y, 40, ramp);
        parts.burst(e.x, e.y, { n: 20, colors: own, speed: [1, 6], life: [24, 60], size: [1, 3] });
        return;
      case 'respawn':
        this.fx.play('lootBeam', e.x, e.y + 14, { ramp, last: 0.7 });
        if (e.tag === 'heaven') this.fx.play('featherBurst', e.x, e.y, { last: 1 });
        return;
      case 'pickup':
        parts.burst(e.x, e.y, {
          n: 3,
          colors: [0xffffff, 0xffe8a0],
          speed: [0.4, 1.4],
          life: [8, 16],
        });
        return;
      case 'levelup':
        this.fx.play('collectBurst', e.x, e.y + 30, { ramp: 'grace', grow: 1.2 });
        if (e.tag !== 'pick') this.fx.play('lootBeam', e.x, e.y + 13, { ramp: 'grace', last: 0.5 });
        if (e.tag !== 'pick')
          this.popups.push({
            x: e.x,
            y: e.y - 24,
            vy: -1.2,
            age: -20,
            text: 'Level up!',
            color: 0xffe070,
            scale: 1,
          });
        return;
      case 'chest':
        this.fx.play('lootBeam', e.x, e.y, { ramp: 'grace', last: 1.1 });
        parts.burst(e.x, e.y - 14, {
          n: 16,
          colors: [0xffe070, 0xffffff],
          speed: [1, 4.5],
          dir: -Math.PI / 2,
          spread: 1.8,
          gravity: 0.08,
          life: [24, 50],
        });
        return;
      case 'heal':
        if (e.n >= 4) {
          this.fx.play('collectBurst', e.x, e.y + 30, { ramp: 'grace', light: 0.5 });
          parts.burst(e.x, e.y + 12, {
            n: 7,
            colors: [0x80ffa0, 0xd0ffd8],
            speed: [0.4, 1.2],
            dir: -Math.PI / 2,
            spread: 0.8,
            area: 8,
            life: [18, 36],
          });
        }
        return;
      case 'crack':
        parts.burst(e.x, e.y + 6, {
          n: 6,
          colors: WOOD,
          speed: [0.3, 1.4],
          area: 14,
          gravity: 0.12,
        });
        return;
      case 'collapse':
        parts.burst(e.x, e.y + 6, {
          n: 16,
          colors: WOOD,
          speed: [0.5, 2.6],
          life: [18, 44],
          size: [1, 3],
          area: 16,
          gravity: 0.16,
        });
        return;
      case 'lava':
        this.kick(4);
        parts.burst(e.x, e.y, {
          n: 22,
          colors: this.side === 'hell' ? FIRE : HOLY,
          speed: [1, 5],
          dir: -Math.PI / 2,
          spread: 1.3,
          gravity: 0.16,
        });
        return;
      case 'charge':
        this.strike('parry', e.x, e.y);
        return;
      case 'ripe':
        // The weapon glints: its last blow is ready.
        this.fx.play('collectBurst', e.x, e.y + 26, { ramp, last: 0.45 });
        return;
      case 'soul':
        this.fx.play('collectBurst', e.x, e.y + 30, { ramp: 'soul' });
        return;
      case 'soulhit':
        this.kick(e.heavy ? 4 : 1.5);
        this.strike('hitSpark', e.x, e.y, 'soul', e.dir < 0);
        return;
      case 'soulgone':
        this.fx.play('poof', e.x, e.y + 17, { ramp: 'soul', last: 0.7 });
        return;
      case 'streak':
        this.burstOfLight(e.x, e.y + 13, ramp);
        this.popups.push({
          x: e.x,
          y: e.y - 14,
          vy: -1.2,
          age: -14,
          text: STREAK_NAMES[e.tag as Faction].name + '!'.repeat(e.n),
          color: FACTIONS[e.tag as Faction].color,
          scale: 1,
        });
        return;
      case 'oath':
        this.burstOfLight(e.x, e.y, 'grace');
        return;
      case 'claim':
        this.kick(8);
        this.burstOfLight(e.x, e.y, 'soul');
        parts.burst(e.x, e.y, { n: 14, colors: own, speed: [1, 5], life: [20, 50] });
        this.popups.push({
          x: e.x,
          y: e.y - 18,
          vy: -1.2,
          age: -30,
          text: 'Soul claimed!',
          color: FACTIONS[e.tag as 'hell' | 'heaven'].pale,
          scale: 1,
        });
        return;
      case 'bellhit':
        this.kick(3);
        this.strike('hitSpark', e.x, e.y, ramp);
        return;
      case 'toll': {
        this.kick(9);
        this.burstOfLight(e.x, e.y, ramp);
        const { color } = FACTIONS[e.tag as 'hell' | 'heaven'];
        this.waves.push({ x: e.x, y: e.y, age: 0, color });
        return;
      }
      case 'bellready':
        this.fx.play('collectBurst', e.x, e.y + 30, { ramp: 'grace', light: 0.5 });
        return;
      case 'reclaim':
        this.fx.play('collectBurst', e.x, e.y + 12, { ramp });
        this.popups.push({
          x: e.x,
          y: e.y - 18,
          vy: -1.2,
          age: -20,
          text: `+${e.n}`,
          color: 0xffe9a0,
          scale: 1,
        });
        return;
    }
  }

  private blaze(e: GameEvent, sparks: readonly number[]): void {
    const { fx } = this;
    const floor = e.y + 8;
    switch (e.tag) {
      case 'pillar': {
        const pillar = (dx: number, height: number, last: number): void =>
          fx.play('flamePillar', e.x + dx, floor, { ramp: 'ember', skip: 0.52, last, height });
        if (e.n < 30) pillar(0, 66, 0.16);
        else {
          // The Volcano: a tall blaze between two lower ones.
          pillar(-28, 82, 0.24);
          pillar(28, 82, 0.24);
          pillar(0, 124, 0.34);
          fx.play('groundSlam', e.x, floor, { ramp: 'ember', reach: e.n * 1.2, last: 0.6 });
        }
        return;
      }
      case 'verdict':
      case 'column':
        fx.play('smite', e.x, floor, { ramp: 'grace', skip: 0.6, last: 0.55 });
        return;
      case 'bolt':
        fx.play('lightningStrike', e.x, floor, { ramp: 'grace', skip: 0.72, last: 0.4 });
        return;
      case 'quake':
        fx.play('groundSlam', e.x, floor, {
          ramp: this.side === 'hell' ? 'ember' : 'grace',
          reach: e.n * 1.1,
          last: 0.6,
        });
        return;
      case 'sanctuary':
        fx.play('healAoe', e.x, floor, { ramp: 'grace', skip: 0.28, reach: e.n });
        return;
      case 'ray':
        this.burstOfLight(e.x, e.y, 'grace');
        return;
      case 'aegis':
        this.burstOfLight(e.x, e.y, 'moon');
        return;
      case 'rage':
        this.burstOfLight(e.x, e.y, 'blood');
        return;
      case 'holy':
        this.burstOfLight(e.x, e.y, 'grace');
        return;
      case 'meteor':
        this.boom(e.x, e.y - 8, Math.max(34, e.n), 'ember');
        return;
      case 'fire':
        this.boom(e.x, e.y, e.n, 'ember');
        return;
      default:
        this.boom(e.x, e.y, e.n * 0.8, 'steel');
        this.parts.burst(e.x, e.y, { n: 6, colors: sparks, speed: [1, 3], life: [14, 30] });
    }
  }

  /** Readies the film for a view. */
  private expose(w: number, h: number, camX: number, camY: number): CanvasRenderingContext2D {
    const { film } = this;
    const [pw, ph] = [Math.ceil(w * this.fine) + 4, Math.ceil(h * this.fine) + 4];
    if (film.width < pw || film.height < ph) {
      film.width = Math.max(film.width, pw);
      film.height = Math.max(film.height, ph);
    }
    const g = film.getContext('2d')!;
    g.setTransform(this.fine, 0, 0, this.fine, 0, 0);
    g.imageSmoothingEnabled = true;
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const { world } = this;
    const dx = camX + w / 2 - world.map.pxW / 2;
    const dy = camY + h / 2 - (world.mode === 'arena' ? REST : world.map.pxH - h / 2);
    drawPlace(g, this.place, dx, dy, w + 1, h + 1, this.time);
    g.translate(-camX, -camY);
    return g;
  }

  /** Shows the world where it is between its last two steps. */
  draw(screen: CanvasRenderingContext2D, view: View, props?: Props): void {
    const { k } = this.between;
    const { time, cam, was } = this;
    const { zoom } = cam;
    // No finer than the screen can show, and no finer than things are made.
    this.fine = Math.max(2, Math.min(DENSITY, Math.ceil(screen.getTransform().a)));
    this.time = lerp(was.time, time, k);
    cam.zoom = lerp(was.zoom, zoom, k);
    this.glide.show(k, () => this.picture(screen, view, k, props));
    this.time = time;
    cam.zoom = zoom;
  }

  private picture(screen: CanvasRenderingContext2D, view: View, part: number, props?: Props): void {
    const { cam, world, terrain } = this;
    // Painting it at once would stop the game, which the other player would notice.
    const ms = this.curtain === 1 ? ROOM_MS : Infinity;
    if (!terrain.reach(cam.x - 4, cam.x + view.w / cam.zoom + 4, ms)) {
      screen.fillStyle = '#000';
      screen.fillRect(view.x, view.y, view.w, view.h);
      return;
    }
    const { rng } = this.parts;
    const sx = this.shake ? (rng.next() - 0.5) * this.shake : 0;
    const sy = this.shake ? (rng.next() - 0.5) * this.shake : 0;
    const [vw, vh] = [view.w / cam.zoom, view.h / cam.zoom];
    // The camera stops between pixels only when the film is shown.
    const camX = Math.floor((cam.x - sx) * DENSITY) / DENSITY;
    const camY = Math.floor((cam.y - sy) * DENSITY) / DENSITY;
    const g = this.expose(vw, vh, camX, camY);

    this.lights(g, 0.55);
    drawBehind(g, world);
    g.drawImage(terrain.img, 0, 0, world.map.pxW, world.map.pxH);
    for (const l of terrain.lights)
      if (l.flame) this.put(g, fire(this.fireOf(l), l.flame, this.time + l.x * 0.13), l.x, l.y);
    for (const p of world.planks) this.plank(g, p);
    drawFixtures(g, world, this.time);
    if (props) this.props(g, props);
    this.fx.prepare(cam.x - 8, cam.y - 8, vw + 16, vh + 16);
    this.fx.draw(g, 'back');
    for (const z of world.zones)
      if (z.kind === 'sanctuary' || z.kind === 'fire' || z.age <= z.delay) this.zone(g, z);
    this.spells.low(g);
    for (const p of world.pickups)
      if (p.age > 0)
        this.put(
          g,
          pickupArt(p.kind, this.own, this.time * 8),
          p.body.x,
          p.body.y + Math.sin(this.time * 5 + p.body.x) * 1.5,
        );
    this.spells.back(g);
    const lords = world.enemies.filter((e) => e.kind === 'boss');
    for (const e of lords) omens(g, world, e, this.time);
    for (const e of world.enemies) this.enemy(g, e, part);
    this.passing(g);
    for (const s of this.ghosts) {
      g.globalAlpha = 0.5 * (1 - s.age / 14);
      this.put(g, s.s, s.x, s.y, s.facing, 1, 1, 0, s.color);
      g.globalAlpha = 1;
    }
    for (const f of world.fighters) this.fighter(g, f, part);
    if (world.soul) this.soul(g, world.soul);
    for (const s of world.shots) if (!this.spells.shot(g, s)) this.shot(g, s);
    for (const e of lords) wonders(g, world, e, this.time);
    this.spells.front(g);
    for (const z of world.zones)
      if (z.kind !== 'sanctuary' && z.kind !== 'fire' && z.age > z.delay) this.zone(g, z);
    for (const p of terrain.pools) drawPool(g, p.x, p.y, p.w, this.side, this.time);
    this.fx.draw(g, 'front');
    this.parts.draw(g);
    this.lights(g, 0.5);
    for (const v of this.waves) drawWave(g, v);
    for (const k of this.kos) this.koBeam(g, k);
    for (const p of this.popups) {
      const k = p.age < 6 && p.age >= 0 ? 1.35 : 1;
      text(g, p.text, p.x, p.y, {
        color: p.color,
        align: 'center',
        scale: p.scale * k,
        alpha: clamp((46 - p.age) / 14, 0, 1),
      });
    }
    for (const d of props?.portals ?? [])
      text(g, DOOR_LABELS[d.type], d.x, d.y - 88, {
        align: 'center',
        color: mix(roomColor[d.type], 0xffffff, 0.55),
      });
    if (props?.prompt) {
      const { x, y, text: t } = props.prompt;
      const bob = Math.sin(this.time * 6) * 1.5;
      text(g, `${props.key}  ${t}`, x, y - 8 + bob, { align: 'center', color: 0xffe9a0 });
    }
    g.save();
    g.translate(camX, camY);
    drawMist(g, this.place, camX - world.map.pxW / 2, vw + 1, vh + 1, this.time);
    g.restore();
    this.show(screen, view, cam.x - sx - camX, cam.y - sy - camY, vw, vh);
  }

  /** Shows the film on the screen, and what lies over everything. */
  private show(
    g: CanvasRenderingContext2D,
    view: View,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const k = this.fine;
    // At rest every pixel of the film falls on one of the screen. Any other zoom is smoothed.
    const plain = Math.abs(w - view.w) < 0.01;
    const at = (v: number): number => (plain ? Math.round(v * k) : v * k);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.film, at(x), at(y), w * k, h * k, view.x, view.y, view.w, view.h);
    g.imageSmoothingEnabled = true;
    g.drawImage(vignette(), view.x, view.y, view.w, view.h);
    for (const f of this.flashes) {
      g.globalAlpha = f.k;
      g.fillStyle = f.color;
      g.fillRect(view.x, view.y, view.w, view.h);
      g.globalAlpha = 1;
    }
    if (this.curtain > 0) {
      this.curtain = Math.max(0, this.curtain - 0.1);
      g.globalAlpha = this.curtain;
      g.fillStyle = '#000';
      g.fillRect(view.x, view.y, view.w, view.h);
      g.globalAlpha = 1;
    }
  }

  private fireOf(l: Light): FlameId {
    return l.color === 0xff7a28 ? 'hell' : 'heaven';
  }

  /** A length of the bridge: whole, shaking, falling away, or about to return. */
  private plank(g: CanvasRenderingContext2D, p: Plank): void {
    const s = plankArt(p.n * TILE, p.tx);
    let x = p.tx * TILE;
    let y = p.ty * TILE;
    if (p.state === 'cracking') {
      const k = p.t / PLANK.hold;
      x += Math.sin(p.t * 1.9) * (0.5 + k * 1.3);
      y += k * 2.5;
    } else if (p.state === 'gone') {
      const left = PLANK.gone - p.t;
      if (p.t < 40) {
        y += 3 + p.t * p.t * 0.09;
        g.globalAlpha = 1 - p.t / 40;
      } else if (left < PLANK.hint)
        g.globalAlpha = (1 - left / PLANK.hint) * (p.t % 8 < 4 ? 0.95 : 0.55);
      else return;
    }
    g.drawImage(s, Math.round(x), Math.round(y) - 3, s.width / DENSITY, s.height / DENSITY);
    g.globalAlpha = 1;
  }

  private lights(g: CanvasRenderingContext2D, strength: number): void {
    // Heaven is bright already: full glow would bleach it.
    const k = this.theme === 'heaven' ? strength * 0.4 : strength;
    g.globalCompositeOperation = 'screen';
    const at = (x: number, y: number, r: number, color: number, a: number): void => {
      g.globalAlpha = a * k;
      g.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
    };
    for (const l of this.terrain.lights)
      at(l.x, l.y, l.r * (1 + Math.sin(this.time * 9 + l.x) * 0.05), l.color, 0.85);
    for (const s of this.world.shots)
      at(s.x, s.y, s.r * 4.2, s.hit.element === 'holy' ? 0xffe9a0 : 0xff7a28, 1);
    for (const f of this.world.fighters)
      if (f.state !== 'dead') {
        at(f.x, f.y - 14, 40, FACTIONS[f.faction].color, 0.12);
        if (f.surge > 0) at(f.x, f.y - 14, 40, 0x70a8ff, 0.9);
      }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  private put(
    g: CanvasRenderingContext2D,
    s: Sprite,
    x: number,
    y: number,
    facing = 1,
    sx = 1,
    sy = 1,
    rot = 0,
    tint?: string,
  ): void {
    g.save();
    g.translate(Math.round(x * DENSITY) / DENSITY, Math.round(y * DENSITY) / DENSITY);
    if (rot) {
      g.translate(0, -13);
      g.rotate(rot);
      g.translate(0, 13);
    }
    g.scale(facing * sx, sy);
    paste(g, tint ? { ...s, img: tinted(s.img, tint) } : s);
    g.restore();
  }

  private fighter(g: CanvasRenderingContext2D, f: Fighter, part: number): void {
    if (f.state === 'dead') return;
    const b = this.body(f.id);
    // Trembles while frozen by a hit.
    const jig =
      f.hitstop > 0 && f.state === 'stun'
        ? this.world.frame % 2
          ? 1.5
          : -1.5
        : f.charge > 20 && f.state === 'attack'
          ? this.world.frame % 2
            ? 0.7
            : -0.7
          : 0;
    const blink =
      f.invuln > 0 &&
      f.state !== 'dash' &&
      f.state !== 'skill' &&
      f.state !== 'shield' &&
      f.state !== 'stun' &&
      Math.floor(this.world.frame / 3) % 2 === 0;
    if (f.state === 'attack') this.trail(g, f, false);
    const how = this.stand(f);
    this.troupe.draw(g, `${f.id}`, part, this.time, {
      ...how,
      x: how.x + jig,
      sx: 2 - b.sy,
      sy: b.sy,
      spin: b.spin,
      alpha: blink ? 0.45 : 1,
      flat: f.flash > 2 ? 0xffffff : undefined,
    });
    if (f.state === 'attack') this.trail(g, f, true);
    if (f.state === 'shield') this.bubble(g, f);
    if (f.ward > 0) this.veil(g, f);
    this.brands(g, f);
  }

  /** What each side leaves on a foe: Hell's cinders, or Heaven's marks. */
  private brands(g: CanvasRenderingContext2D, e: Entity): void {
    const y = e.y - e.h / 2;
    if (e.burn)
      // Embers glow in the wounds, one for each step the fire has deepened.
      for (let i = 0; i < e.burn.stacks; i++) {
        const x = e.x + (i - (e.burn.stacks - 1) / 2) * 8;
        this.put(g, flame('hell', this.time * 14 + i * 3, 0.42), x, y + 6 + (i % 2) * 4);
      }
    if (!e.marks) return;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < e.marks.n; i++) {
      const a = this.time * 2.4 + i * Math.PI;
      const x = e.x + Math.cos(a) * (e.w / 2 + 9);
      const top = y - 4 + Math.sin(a) * 5;
      star(g, x, top);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** Marks fly in an arc from whoever fell to the next foe, one after the other. */
  private passing(g: CanvasRenderingContext2D): void {
    g.globalCompositeOperation = 'lighter';
    for (const f of this.flights)
      for (let i = 0; i < f.n; i++) {
        const k = (f.age - i * FLIGHT.gap) / FLIGHT.time;
        if (k < 0 || k > 1) continue;
        for (const [back, alpha] of [
          [0.24, 0.25],
          [0.12, 0.5],
          [0, 1],
        ]) {
          const q = Math.max(0, k - back);
          const x = lerp(f.x, f.to.x, q);
          const y = lerp(f.y, f.to.y - 14, q) - Math.sin(q * Math.PI) * (18 + i * 8);
          g.globalAlpha = alpha;
          star(g, x, y);
        }
      }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** Heaven's veil: two thin arcs of light that turn around whoever wears it. */
  private veil(g: CanvasRenderingContext2D, f: Fighter): void {
    if (f.wardT < 60 && this.world.frame % 8 < 4) return;
    for (const [i, r] of [17, 20].entries()) {
      const a = this.time * (i ? -1.7 : 2.3);
      g.globalAlpha = i ? 0.55 : 0.95;
      for (const o of [0, Math.PI]) arc(g, f.x, f.y - 14, r, a + o, a + o + 1.9, 2, 0xffe9a0);
    }
    g.globalAlpha = 1;
  }

  /** A lost soul, with a ring that empties as it gives in. */
  private soul(g: CanvasRenderingContext2D, s: Soul): void {
    const ready = soulReady(s);
    // Fades in on arrival and blinks when about to leave.
    const leaving = SOUL.stay - s.t < 180 && this.world.frame % 16 < 6;
    const alpha = (ready ? 1 : 0.25 + 0.45 * (s.t / SOUL.arrive)) * (leaving ? 0.4 : 1);
    const r = 34 + Math.sin(this.time * 4) * 3;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha;
    g.drawImage(glow(0x70a8ff), s.x - r, s.y - r, r * 2, r * 2);
    g.globalCompositeOperation = 'source-over';
    const art = soulArt(this.time * 9);
    const jolt = s.flash > 0 ? (this.world.frame % 2 ? 2 : -2) : 0;
    this.put(g, s.flash > 3 ? { ...art, img: silhouette(art.img) } : art, s.x + jolt, s.y);
    if (ready) {
      const k = clamp(s.hp / SOUL.hp, 0, 1);
      ring(g, s.x, s.y, 20.5, 4, 0x101c34);
      const top = -Math.PI / 2;
      if (k > 0) arc(g, s.x, s.y, 19.5, top, top + Math.PI * 2 * k, 2, 0xc4e8f4, { blunt: true });
    }
    g.globalAlpha = 1;
    if (this.world.frame % 4 === 0)
      this.parts.burst(s.x, s.y + 12, {
        n: 1,
        colors: SOUL_DUST,
        speed: [0.1, 0.7],
        area: 8,
        life: [20, 44],
      });
  }

  /** An invader's guard covers only the side it faces. */
  private wall(g: CanvasRenderingContext2D, e: Enemy): void {
    const x = e.x + e.facing * 3;
    const mid = e.facing > 0 ? 0 : Math.PI;
    const color = e.hitstop > 0 ? 0xffffff : 0xff6050;
    g.globalAlpha = 0.4;
    arc(g, x, e.y - 14, 19, mid - 1.2, mid + 1.2, 6, color);
    g.globalAlpha = 1;
    arc(g, x, e.y - 14, 19, mid - 1.1, mid + 1.1, 2, color);
    arc(g, x, e.y - 14, 15, mid - 0.7, mid + 0.4, 1, 0xffc8b8);
  }

  /** Draws around a point, toward one side, turned by some degrees. */
  private from(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    deg: number,
    draw: () => void,
  ): void {
    g.save();
    g.translate(x, y);
    g.scale(facing, 1);
    g.rotate((deg * Math.PI) / 180);
    draw();
    g.restore();
  }

  /** The sweep of an invader's blade, over the space where it cuts. */
  private cut(g: CanvasRenderingContext2D, e: Enemy): void {
    const second = e.pattern === 'combo' && e.t > 13;
    const t = second ? e.t - 20 : e.t;
    const tint = e.faction === 'hell' ? 'fire' : 'holy';
    if (e.pattern === 'thrust') {
      if (t <= 14) this.from(g, e.x, e.y - 15, e.facing, 0, () => thrust(g, 38, t / 15, tint));
      return;
    }
    if (t < 0 || t > 9) return;
    const [from, to] = second ? [-55, 65] : e.pattern === 'crush' ? [150, -50] : [80, -40];
    const r = e.pattern === 'crush' ? 44 : 36;
    this.from(g, e.x, e.y - 15, e.facing, 0, () => sweep(g, from, to, r, t / 9, tint));
  }

  /** The block bubble. It shrinks and reddens as its strength runs out. */
  private bubble(g: CanvasRenderingContext2D, f: Fighter): void {
    const k = clamp(f.shield / SHIELD.max, 0, 1);
    const jolt = f.hitstop > 0 ? (this.world.frame % 2 ? 1.5 : -1.5) : 0;
    const r = 11 + 13 * k + Math.min(1, f.t / 4) * 2 + Math.sin(this.time * 8) * 0.5;
    const x = f.x + jolt;
    const y = f.y - 13;
    const color = isPerfect(f) ? 0xffffff : mix(0xff3020, FACTIONS[f.faction].color, k);
    g.globalAlpha = f.hitstop > 0 ? 0.5 : 0.22;
    ring(g, x, y, r, r, color);
    // Thicker toward its edge, like glass.
    g.globalAlpha = 0.3;
    ring(g, x, y, r, r * 0.26, color);
    g.globalAlpha = 1;
    ring(g, x, y, r, 1.5, mix(color, 0xffffff, 0.2));
    arc(g, x, y, r - 3.5, Math.PI * 1.06, Math.PI * 1.44, 2.5, 0xffffff);
    arc(g, x, y, r - 3, Math.PI * 0.14, Math.PI * 0.36, 1, mix(color, 0xffffff, 0.6));
    // Cracks run in from the rim once it is about to give.
    if (k < 0.5) {
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 3 + (1 - k * 2) * 5; i++) {
        const a = i * 2.4 + 0.5;
        for (let q = 0; q < r * (0.7 - k * 0.6); q += 1) {
          const b = a + Math.sin(q * 0.9 + i) * 0.13;
          g.fillRect(snap(x + Math.cos(b) * (r - q)), snap(y + Math.sin(b) * (r - q)), 0.5, 0.5);
        }
      }
    }
  }

  /** The bright sweep that follows a weapon. */
  private trail(g: CanvasRenderingContext2D, f: Fighter, front: boolean): void {
    const m = MOVES[f.moveCls][f.move];
    // The stroke under way, or the last one, whose trail still hangs in the air.
    const w = strokeOf(m, f.moveT);
    const { kind, from, to, r } = w.trail;
    if (front !== (kind === 'stab' || f.move !== 'up')) return;
    const t = f.moveT - w.from + 1;
    const tint: SlashTint =
      f.stats.burn > 0 || f.build.weapon.rarity >= 2 || m.heavy
        ? f.faction === 'hell'
          ? 'fire'
          : 'holy'
        : f.faction === 'hell'
          ? 'ash'
          : 'steel';
    if (f.move === 'slam') {
      if (t < 1) return;
      this.from(g, f.x, f.y - 36, 1, 90, () => thrust(g, 42, 0.2, tint));
      return;
    }
    // Fades soon after the last frame that can hit, so it never promises a hit it cannot give.
    const life = w.to - w.from + 4;
    if (t < 1 || t > life) return;
    const k = (t - 1) / life;
    const y = f.y + PIVOT.y;
    if (kind === 'stab') {
      this.from(g, f.x, y, f.facing, -from, () => thrust(g, r, k, tint));
      return;
    }
    g.save();
    if (f.grounded) {
      // The part of a sweep that runs through the ground is not seen.
      g.beginPath();
      g.rect(f.x - r - 20, f.y - r - 40, r * 2 + 40, r + 42);
      g.clip();
    }
    const x = f.x + f.facing * PIVOT.x;
    this.from(g, x, y, f.facing, 0, () => sweep(g, from, to, r, k, tint));
    g.restore();
  }

  private enemy(g: CanvasRenderingContext2D, e: Enemy, part: number): void {
    if (e.state === 'under') return this.furrow(g, e);
    const b = this.body(e.id);
    const s = e.kind === 'invader' ? null : enemySprite(e, b.stride, this.time);
    const scale = e.elite ? ELITE : e.small ? SMALL : 1;
    const traits = e.traits.map((t) => TRAITS[t]);
    const guarded = shelteredBy(this.world, e) !== undefined;
    if (e.state === 'spawn') {
      g.globalAlpha = Math.min(1, e.t / 30);
      if (this.world.frame % 3 === 0)
        this.parts.burst(e.x, e.y - e.h / 2, {
          n: 1,
          colors: e.faction === 'hell' ? FIRE : HOLY,
          speed: [0.3, 1.4],
          area: e.w / 2,
        });
    }
    if (e.thief > 0) {
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glow(0xffc030), e.x - 26, e.y - e.h / 2 - 26, 52, 52);
      g.globalCompositeOperation = 'source-over';
      if (this.world.frame % 5 === 0)
        this.parts.burst(e.x, e.y - 10, { n: 1, colors: GOLD_DUST, speed: [0.2, 0.9], area: 8 });
    }
    if (e.kind === 'invader') {
      // A red presence, so it is never taken for the player.
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.75;
      g.drawImage(glow(0xff2030), e.x - 34, e.y - 47, 68, 68);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (e.elite || (e.kind === 'boss' && e.phase === 2)) {
      g.globalCompositeOperation = 'lighter';
      const r = e.h * 1.3;
      g.drawImage(
        glow(traits[0]?.color ?? (e.faction === 'hell' ? 0xff3020 : 0x60c0ff)),
        e.x - r,
        e.y - e.h / 2 - r,
        r * 2,
        r * 2,
      );
      g.globalCompositeOperation = 'source-over';
    }
    const jig =
      e.hitstop > 0
        ? this.world.frame % 2
          ? 1.5
          : -1.5
        : e.state === 'windup'
          ? this.world.frame % 4 < 2
            ? 0.6
            : -0.6
          : 0;
    if (e.kind === 'digger' && e.state === 'windup') this.grave(g, e);
    if (e.kind === 'mourner' && e.state === 'windup' && e.pattern === 'raise') this.prayer(g, e);
    if (e.raised && s) {
      // Not quite here, and worth nothing.
      g.globalAlpha *= 0.8;
      this.put(g, outline(s, 0xfbeab0), e.x + jig, e.y, e.facing);
    }
    const rise = e.kind === 'digger' ? risen(e) : 1;
    if (rise < 1) {
      g.save();
      g.beginPath();
      g.rect(e.x - 60, e.y - 100, 120, 100.5);
      g.clip();
      g.translate(0, (1 - rise) * 46 * scale);
    }
    // An elite carries the colours it fights under.
    if (e.elite && traits[0])
      this.put(
        g,
        standard(traits[0].color, Math.round(e.h * 0.9), this.time * 9 + e.id),
        e.x + jig - e.facing * 3,
        e.y - e.h * 0.5,
        e.facing,
      );
    // The rim names the trait at a glance. Allies of a herald wear its colour.
    let rimmed: number | undefined;
    const rims = guarded ? [TRAITS.herald] : traits;
    if (rims.length > 0) {
      const rim = rims[Math.floor(this.time * 1.5) % rims.length].color;
      if (s) this.put(g, outline(s, rim), e.x + jig, e.y, e.facing);
      else rimmed = rim;
    }
    if (s)
      this.put(g, e.flash > 2 ? { ...s, img: silhouette(s.img) } : s, e.x + jig, e.y, e.facing);
    else
      this.troupe.draw(g, `${e.id}`, part, this.time, {
        ...this.stand(e),
        x: e.x + jig,
        size: scale,
        flat: e.flash > 2 ? 0xffffff : undefined,
        rim: rimmed,
      });
    if (rise < 1) g.restore();
    g.globalAlpha = 1;
    if (e.kind === 'digger' && e.grounded && (rise < 1 || e.pattern === 'open'))
      this.put(g, moundSprite(e.state === 'windup' ? 11 : 13), e.x, e.y + 1);
    this.brands(g, e);
    if (e.kind === 'invader' && e.state === 'guard') this.wall(g, e);
    if (e.kind === 'invader' && e.state === 'strike') this.cut(g, e);
    if (e.burn && this.world.frame % 4 === 0)
      this.parts.burst(e.x, e.y - e.h / 2, {
        n: 1,
        colors: FIRE,
        speed: [0.3, 1],
        dir: -Math.PI / 2,
        spread: 1,
        area: e.w / 2,
      });
    const top = e.y - e.h * scale - 12;
    if (e.state === 'windup' && e.kind !== 'boss' && this.world.frame % 8 < 6)
      text(g, '!', e.x, top - (traits.length > 0 ? 16 : 6), {
        color: 0xffd040,
        edge: 0x7a1010,
        align: 'center',
        scale: 2,
      });
    const wide = Math.max(18, e.w);
    if (e.kind !== 'boss' && e.hp < e.maxHp)
      bar(g, e.x - wide / 2, top, wide, 2, e.hp / e.maxHp, e.elite ? 0xf0a030 : 0xd83c38);
    if (e.plate > 0)
      bar(g, e.x - wide / 2, top - 4, wide, 2, e.plate / plateOf(e), TRAITS.plated.color);
    if (traits.length > 0 && e.state !== 'spawn')
      text(g, traits.map((t) => t.name).join(' '), e.x, top - (e.plate > 0 ? 13 : 10), {
        color: traits[0].color,
        align: 'center',
      });
  }

  /** The earth heaves where something passes below. */
  private furrow(g: CanvasRenderingContext2D, e: Enemy): void {
    // Not everyone who is out of sight is in the ground.
    if (e.kind === 'boss' && e.pattern !== 'bury') return;
    const wide = e.kind === 'boss' ? 26 : 7;
    this.put(g, moundSprite(wide), e.x, e.y + 1.5 + Math.sin(this.time * 22) * 0.8);
  }

  /** Where a digger is about to break out. */
  private grave(g: CanvasRenderingContext2D, e: Enemy): void {
    const k = Math.min(1, e.t / DIG.warn);
    threat(g, e.x - DIG.wide / 2, e.y, DIG.wide, DIG.tall, k, this.world.frame % 6 < 3);
  }

  /** Beads of light run to a corpse, and its shape comes back as the ring around it closes. */
  private prayer(g: CanvasRenderingContext2D, e: Enemy): void {
    const dead = this.world.fallen.find((d) => d.x === e.aimX && d.y === e.aimY);
    if (!dead) return;
    const k = Math.min(1, e.t / PRAYER.raise);
    const ghost: Enemy = {
      ...e,
      kind: dead.kind,
      state: 'roam',
      vx: 0,
      grounded: true,
      pattern: '',
    };
    g.globalAlpha = 0.12 + 0.5 * k;
    this.put(
      g,
      enemySprite(ghost, 0, this.time),
      dead.x,
      dead.y + 8 * (1 - k),
      1,
      1,
      1,
      0,
      '#fffdf0',
    );
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 + 0.4 * k;
    g.drawImage(glow(0xffe9a0), dead.x - 24, dead.y - 30, 48, 48);
    arc(g, dead.x, dead.y - 1, 18, 0, Math.PI * 2 * k, 1, 0xffe9a0, { flat: 0.24, blunt: true });
    g.fillStyle = '#fffdf0';
    for (let i = 0; i < 7; i++) {
      const q = (this.time * 0.9 + i / 7) % 1;
      const x = lerp(e.x + e.facing * 6, dead.x, q);
      const y = lerp(e.y - 24, dead.y - 8, q) - Math.sin(q * Math.PI) * 22;
      g.fillRect(x - 0.5, y - 0.5, 1.2, 1.2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  private shot(g: CanvasRenderingContext2D, s: World['shots'][number]): void {
    if (s.kind === 'bolt' || s.kind === 'ember' || s.kind === 'orb') return;
    if (thrown(g, s, this.time)) return;
    if (s.wait > 0) {
      // A lance that hovers points up until it is its turn.
      g.save();
      g.translate(Math.round(s.x), s.y + Math.sin(this.time * 6 + s.id) * 1.5);
      g.rotate(-Math.PI / 2);
      paste(g, shotArt('lance', 'heaven', this.time * 14), 0, 0, s.r / 6);
      g.restore();
      return;
    }
    const side = s.hit.element === 'holy' ? 'heaven' : 'hell';
    if (s.kind === 'reaper') {
      // A ghost of the scythe itself, spinning in its own afterimages.
      const art = shotArt('reaper', side, 0);
      const turn = (s.vx < 0 || (s.vx === 0 && s.hit.dir < 0) ? -1 : 1) * this.time * 22;
      g.save();
      g.translate(Math.round(s.x), Math.round(s.y));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.5;
      g.drawImage(glow(0xff6a30), -20, -20, 40, 40);
      g.globalCompositeOperation = 'source-over';
      for (const [back, alpha] of [
        [0.9, 0.2],
        [0.45, 0.4],
        [0, 0.9],
      ]) {
        g.save();
        g.rotate(turn - back * Math.sign(turn));
        g.globalAlpha = alpha;
        paste(g, art);
        g.restore();
      }
      g.restore();
      return;
    }
    if (s.kind === 'chain' && s.hit.attacker) {
      // Links back to whoever threw it.
      const a = s.hit.attacker;
      const x0 = a.x + a.facing * 8;
      const y0 = a.y - 15;
      const n = Math.max(1, Math.floor(Math.hypot(s.x - x0, s.y - y0) / 6));
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? '#9aa3c0' : '#5a5f7a';
        g.fillRect(
          Math.round(lerp(x0, s.x, i / n)) - 1,
          Math.round(lerp(y0, s.y, i / n)) - 1,
          i % 2 ? 4 : 3,
          i % 2 ? 2 : 3,
        );
      }
    }
    const spins = s.kind === 'halo';
    const kind = (spins && s.r > 10 ? 'bighalo' : s.kind) as ShotArt;
    const art = shotArt(kind, side, this.time * (spins ? 18 : 14));
    const flat = s.kind === 'shock' || spins;
    const rot = flat ? 0 : Math.atan2(s.vy, Math.abs(s.vx));
    g.save();
    g.translate(Math.round(s.x), Math.round(s.y));
    g.scale(s.vx < 0 ? -1 : 1, 1);
    g.rotate(rot);
    paste(
      g,
      art,
      0,
      0,
      s.kind === 'lance' ? s.r / 6 : s.kind === 'halo' && s.r > 14 ? s.r / 12 : 1,
    );
    g.restore();
  }

  private zone(g: CanvasRenderingContext2D, z: Zone): void {
    if (this.spells.zone(g, z)) return;
    const holy = z.hit.element === 'holy';
    const [hot, mid, low] = holy ? [0xffffff, 0xfbeab0, 0xc8983c] : [0xfff0c8, 0xf07a24, 0xb83a14];
    const left = Math.round(z.x - z.w / 2);
    if (z.age <= z.delay) {
      // A mark on the ground shows where it will strike.
      const side = holy ? 'heaven' : 'hell';
      const k = z.age / z.delay;
      drawWarning(g, side, z.x, z.y, z.w, z.h, k, this.time, z.team === ENEMY_TEAM);
      return;
    }
    const k = clamp((z.age - z.delay) / z.life, 0, 1);
    switch (z.kind) {
      case 'fire':
        for (let x = left + 9, i = 0; x <= left + z.w - 8; x += 13, i++)
          // It burns down instead of fading.
          this.put(
            g,
            flame('hell', this.time * 12 + x, (i % 2 ? 0.6 : 0.8) * Math.min(1, (1 - k) * 3 + 0.2)),
            x,
            z.y + 1,
          );
        return;
      case 'incense':
        // Smoke lit from within. It clings to where the bowl passed.
        if (this.world.frame % 2 === 0)
          this.parts.burst(z.x, z.y - 14, {
            n: 1,
            colors: [0xfff0c0, 0xd8c8a0, 0xa89878],
            speed: [0.1, 0.5],
            dir: -Math.PI / 2,
            spread: 2,
            area: z.w * 0.42,
            life: [26, 60],
            size: [3, 7],
          });
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.4 * Math.min(1, (1 - k) * 4);
        g.drawImage(glow(0xe8d090), left - 8, z.y - z.h, z.w + 16, z.h + 8);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        return;
      case 'ray': {
        // A steady beam. It flickers on each tick and gathers width before its burst.
        const beat = 1 - ((z.age - z.delay) % z.every) / z.every;
        const w = z.w * (0.42 + 0.16 * beat + 0.25 * k * k) * Math.min(1, (z.age - z.delay) / 6);
        g.globalCompositeOperation = 'screen';
        g.drawImage(glow(0xffe9a0), z.x - 40, z.y - 30, 80, 44);
        column(g, z.x, z.y, w * 1.7, z.h + 90, [low, low, mid, hot], 0.8, this.time);
        g.globalCompositeOperation = 'source-over';
        if (this.world.frame % 3 === 0)
          this.parts.burst(z.x, z.y - 3, {
            n: 2,
            colors: HOLY,
            speed: [0.6, 2.2],
            dir: -Math.PI / 2,
            spread: 1.6,
            area: 8,
          });
        return;
      }
      case 'pillar':
        // The burst itself is not as tall as some of them are.
        if (z.h > 70) blaze(g, z.x, z.y, z.w, z.h, k, this.time);
        return;
      case 'column': {
        g.globalCompositeOperation = 'screen';
        const w = z.w * 1.4 * (1 - k * 0.85);
        column(g, z.x, z.y, w, z.h + 60, [low, mid, mid, hot], 1 - k * 0.6, this.time);
        g.globalCompositeOperation = 'source-over';
        return;
      }
      case 'sanctuary': {
        const on = Math.min(1, (1 - k) * 6, (z.age - z.delay) / 10);
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = (0.55 + 0.1 * Math.sin(this.time * 3)) * on;
        g.drawImage(glow(0xffe9a0), left - 14, z.y - 36, z.w + 28, 52);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        // A row of candles that nobody lit.
        g.fillStyle = '#f0cc70';
        g.fillRect(left, z.y - 1, z.w, 1);
        const n = Math.max(3, Math.round(z.w / 15));
        for (let i = 0; i <= n; i++) {
          const x = snap(left + (i / n) * z.w);
          const tall = 4 + dice(i, z.id) * 6;
          g.fillStyle = '#c8983c';
          g.fillRect(x - 1, z.y - tall, 2, tall);
          g.fillStyle = '#fbeab0';
          g.fillRect(x - 1, z.y - tall, 1, tall);
          this.put(g, fire('heaven', 0.25 * on, this.time + i * 0.37), x, z.y - tall);
        }
        return;
      }
    }
  }

  /** Light from the edge of the stage, where someone went over it. */
  private koBeam(
    g: CanvasRenderingContext2D,
    k: { x: number; y: number; dx: number; dy: number; age: number; color: number },
  ): void {
    const t = k.age / 50;
    const w = 46 * Math.sin(Math.min(1, t * 1.5 + 0.15) * Math.PI);
    if (w <= 0) return;
    const [x, y] = [k.x - k.dx * 40, k.y - k.dy * 40];
    const beat = k.age >> 2;
    g.globalCompositeOperation = 'screen';
    for (const [m, color, a] of [
      [1.25, mix(k.color, 0x200810, 0.4), 0.55],
      [0.9, k.color, 0.7],
      [0.55, mix(k.color, 0xffffff, 0.5), 0.8],
      [0.24, 0xffffff, 0.95],
    ])
      beam(g, x, y, k.dx, k.dy, 620, w * m, color, a * (1 - t), beat);
    g.globalCompositeOperation = 'source-over';
    // Splinters fly along it.
    for (let i = 0; i < 16; i++) {
      const q = (t * 1.6 + dice(i, 720)) % 1;
      const side = (dice(i, 721) - 0.5) * w * 2.2;
      const d = 20 + q * 460;
      beam(
        g,
        x + k.dx * d - k.dy * side,
        y + k.dy * d + k.dx * side,
        k.dx,
        k.dy,
        26 * (1 - q),
        1,
        0xffffff,
        1 - t,
        i,
      );
    }
  }

  private props(g: CanvasRenderingContext2D, p: Props): void {
    const shine = (color: number, x: number, y: number, r: number, a: number): void => {
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = a;
      g.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    };
    if (p.grave) {
      // A fire before what was lost, bright enough to find from across the room.
      const { x, y } = p.grave;
      shine(
        this.side === 'hell' ? 0xff8a30 : 0xffe08a,
        x,
        y - 12,
        36,
        0.6 + 0.1 * Math.sin(this.time * 4),
      );
      this.put(g, graveArt(this.side), x, y);
      this.put(g, flame(this.side, this.time * 10, 0.9), x - 9, y);
    }
    for (const d of p.portals) {
      this.put(g, portal(this.side, this.time * 9), d.x, d.y);
      shine(roomColor[d.type], d.x, d.y - 28, 34, 0.5);
      const bob = Math.round(Math.sin(this.time * 2.4 + d.x) * 3) / 2;
      g.drawImage(icon(d.type as IconId), Math.round(d.x - 9), Math.round(d.y - 36) + bob, 18, 18);
    }
    if (p.chest) {
      const { x, y, open } = p.chest;
      shine(0xffd070, x, y - 14, open ? 44 : 34, open ? 0.9 : 0.55 + 0.1 * Math.sin(this.time * 3));
      this.put(g, chestArt(this.side, open), x, y);
    }
    if (p.stalls.length) {
      const { x, y } = p.stalls[0];
      this.put(g, merchantArt(this.side, this.time), x - 46, y, -1);
      shine(0xffa848, x - 26, y - 16, 26, 0.6 + 0.08 * Math.sin(this.time * 7));
    }
    for (const s of p.stalls) this.put(g, stallArt(this.side, s.color), s.x, s.y);
  }
}

/** Darkens the corners a little, so the eye stays on the fight. */
let shadeMap: HTMLCanvasElement | null = null;
export function vignette(): HTMLCanvasElement {
  if (shadeMap) return shadeMap;
  const p = new Pix(320, 180);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const d = Math.hypot((x / p.w - 0.5) * 1.05, (y / p.h - 0.48) * 1.05);
      p.set(x, y, 0x0a0608, Math.round(clamp((d - 0.42) * 1.1, 0, 0.42) * 255));
    }
  return (shadeMap = p.canvas());
}

/** Height of the camera's middle when nobody is in the air. Skies are composed for it. */
const REST = 259;

/** Where a meteor starts, seen from where it lands. */
const METEOR = { x: 110, y: 260 };

const meteorAt = (z: Zone): { x: number; y: number } => {
  const k = clamp(z.age / z.delay, 0, 1);
  return { x: z.x + (1 - k) * METEOR.x, y: z.y - 14 - (1 - k) * METEOR.y };
};

const tints = new Map<string, WeakMap<HTMLCanvasElement, HTMLCanvasElement>>();
function tinted(img: HTMLCanvasElement, color: string): HTMLCanvasElement {
  let byImg = tints.get(color);
  if (!byImg) tints.set(color, (byImg = new WeakMap()));
  let el = byImg.get(img);
  if (!el) {
    el = document.createElement('canvas');
    el.width = img.width;
    el.height = img.height;
    const c = el.getContext('2d')!;
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, el.width, el.height);
    byImg.set(img, el);
  }
  return el;
}
