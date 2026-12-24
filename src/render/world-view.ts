import { SOUL, soulReady, type Soul } from '../sim/soul';
import { ENEMY_TEAM } from '../sim/enemies';
import { play, type SoundId } from '../audio/sfx';
import { BACKDROP_W, drawBackdrop } from '../art/backdrop';
import {
  chestArt,
  drawPool,
  flame,
  pickupArt,
  portal,
  roomColor,
  shotArt,
  slash,
  stab,
  type ShotArt,
  type SlashTint,
  soulArt,
} from '../art/fx';
import { text } from '../art/font';
import { icon, type IconId } from '../art/icons';
import { css, mix, silhouette, type Sprite } from '../art/pixels';
import { drawTerrain, glow, type Terrain, type Theme } from '../art/terrain';
import { FACTIONS } from '../content/factions';
import { SKILLS, type SkillId } from '../content/skills';
import { MOVES } from '../content/weapons';
import { SHIELD, isPerfect } from '../sim/combat';
import { PIVOT } from '../sim/swing';
import { settings } from '../core/settings';
import { clamp, lerp } from '../core/math';
import type { Enemy, Fighter, GameEvent, Zone } from '../sim/entities';
import type { Chest, Portal, ShopItem } from '../sim/run';
import type { World } from '../sim/world';
import { enemySprite, fighterSprite } from './anim';
import { Particles } from './particles';

export const FIRE = [0xffe070, 0xff9a30, 0xff5a1c, 0xc02a10];
const SOUL_DUST = [0xffffff, 0xc8e4ff, 0x70a8ff];
export const HOLY = [0xffffff, 0xfff0a0, 0xffd050, 0xa0d8ff];
const GOLD_DUST = [0xffffff, 0xffe070, 0xf0b030];
const GRUDGE = [0xffffff, 0xffd050, 0xff5030];
const BLOOD = [0xff5060, 0xc01830, 0xffb0a0];

interface Ghost {
  s: Sprite;
  x: number;
  y: number;
  facing: number;
  age: number;
  color: string;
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
  prompt: { x: number; y: number; text: string } | null;
  key: string;
}

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draws one world into one part of the screen, and turns its events into effects. */
export class WorldView {
  readonly cam = { x: 0, y: 0, zoom: 1 };
  readonly parts = new Particles();
  private readonly terrain: Terrain;
  private readonly side: 'hell' | 'heaven';
  private readonly bodies = new Map<number, Body2>();
  private ghosts: Ghost[] = [];
  private popups: Popup[] = [];
  private shake = 0;
  private time = 0;
  private flashes: { color: string; k: number }[] = [];
  /** A cone of light where someone was knocked out. */
  private kos: { x: number; y: number; dx: number; dy: number; age: number; color: number }[] = [];

  constructor(
    readonly world: World,
    readonly theme: Theme,
    seed: number,
    /** Which fighters wear their side's second outfit. */
    private readonly alt: readonly boolean[],
    /** Share of the sound this view may make. Halved in split screen. */
    private readonly loud = 1,
  ) {
    this.terrain = drawTerrain(world.map, theme, seed);
    this.side = theme === 'heaven' ? 'heaven' : 'hell';
  }

  private body(id: number): Body2 {
    let b = this.bodies.get(id);
    if (!b) this.bodies.set(id, (b = { stride: 0, sy: 1, spin: 0 }));
    return b;
  }

  /** Puts the camera on its target at once. */
  snap(view: View): void {
    this.follow(view, 1);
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
    this.time += 1 / 60;
    this.follow(view, 0.11);
    this.shake *= 0.86;
    if (this.shake < 0.2) this.shake = 0;
    for (const e of world.drain()) this.react(e, view);
    for (const f of world.fighters) this.animate(f);
    for (const e of world.enemies) {
      const b = this.body(e.id);
      if (e.hitstop === 0) b.stride += Math.abs(e.vx);
    }
    this.ambient(view);
    this.parts.step();
    for (const p of this.popups) {
      p.age++;
      p.y += p.vy;
      p.vy *= 0.9;
    }
    this.popups = this.popups.filter((p) => p.age < 46);
    for (const s of this.ghosts) s.age++;
    this.ghosts = this.ghosts.filter((s) => s.age < 14);
    for (const k of this.kos) k.age++;
    this.kos = this.kos.filter((k) => k.age < 50);
    for (const f of this.flashes) f.k *= 0.82;
    this.flashes = this.flashes.filter((f) => f.k > 0.03);
  }

  private animate(f: Fighter): void {
    const b = this.body(f.id);
    if (f.hitstop === 0) b.stride += Math.abs(f.vx);
    b.sy += (1 - b.sy) * 0.22;
    const fast = f.state === 'stun' && Math.hypot(f.vx, f.vy) > 6.5;
    b.spin = fast ? b.spin + 0.36 * -f.facing : 0;
    const every = this.world.frame % 2 === 0;
    if (
      every &&
      (f.state === 'dash' ||
        (f.state === 'skill' && (f.skill === 'rush' || f.skill === 'ascend')) ||
        fast)
    )
      this.ghosts.push({
        s: fighterSprite(f, this.alt[f.slot], b.stride, this.time),
        x: f.x,
        y: f.y,
        facing: f.facing,
        age: 0,
        color: f.faction === 'hell' ? '#ff6a2a' : '#ffe9a0',
      });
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
    if (f.state === 'skill' && f.skill === 'ascend')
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
    if (f.rage > 0 && this.world.frame % 3 === 0)
      this.parts.burst(f.x, f.y - 8, {
        n: 1,
        colors: BLOOD,
        speed: [0.3, 1],
        dir: -Math.PI / 2,
        spread: 1,
        area: 9,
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
          colors: [0xffffff, 0xfff0b0],
          speed: [0.15, 0.5],
          dir: Math.PI * 0.6,
          spread: 0.8,
          life: [90, 200],
          size: [1, 2.4],
          drag: 1,
          glow: false,
        });
    }
    for (const s of world.shots) {
      if (s.kind === 'bolt' || s.kind === 'ember')
        parts.burst(s.x, s.y, {
          n: 1,
          colors: FIRE,
          speed: [0, 0.7],
          area: 3,
          life: [10, 22],
          size: [2, 4],
        });
      else if (s.kind === 'lance' || s.kind === 'halo')
        parts.burst(s.x, s.y, {
          n: 1,
          colors: HOLY,
          speed: [0, 0.6],
          area: s.r * 0.6,
          life: [8, 20],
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
      if (z.kind === 'meteor' && z.age <= z.delay) {
        const p = meteorAt(z);
        parts.burst(p.x, p.y, {
          n: 3,
          colors: FIRE,
          speed: [0.2, 1.2],
          area: 6,
          life: [10, 26],
          size: [2, 6],
        });
      }
    }
  }

  private sound(id: SoundId, x: number, view: View, vol = 1): void {
    const pan = ((x - this.cam.x) * this.cam.zoom) / view.w;
    // In split screen each half keeps to its own side.
    const middle = (view.x + clamp(pan, 0, 1) * view.w) / 640;
    play(id, (middle - 0.5) * 1.3, vol * this.loud);
  }

  private kick(n: number): void {
    if (settings.shake) this.shake = Math.min(16, Math.max(this.shake, n));
  }

  private react(e: GameEvent, view: View): void {
    const { parts } = this;
    const say = (id: SoundId, vol = 1): void => this.sound(id, e.x, view, vol);
    const own = e.tag === 'heaven' ? HOLY : FIRE;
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
          say('burn');
          parts.burst(e.x, e.y, { n: 3, colors, speed: [0.5, 1.5], area: 6 });
        } else {
          const big = e.heavy || e.crit;
          say(big ? 'bighit' : 'hit');
          if (e.crit) say('crit');
          this.kick(big ? 4 + e.n * 0.16 : 1.4 + e.n * 0.06);
          const dir = e.dir < 0 ? Math.PI : 0;
          parts.burst(e.x, e.y, {
            n: big ? 16 : 7,
            colors,
            speed: [1.5, big ? 7 : 4.5],
            dir,
            spread: 2,
            life: [8, 22],
            size: [1, big ? 4 : 3],
          });
          parts.burst(e.x, e.y, {
            n: 1,
            colors: [0xffffff],
            speed: [0, 0],
            life: [5, 6],
            size: [big ? 18 : 10, big ? 20 : 12],
          });
        }
        this.popups.push({
          x: e.x + (parts.rng.next() - 0.5) * 10,
          y: e.y - 10,
          vy: -1.7,
          age: 0,
          text: e.crit ? `${Math.round(e.n)}!` : `${Math.max(1, Math.round(e.n))}`,
          color: e.crit ? 0xffd040 : e.tag === 'burn' ? 0xff8a40 : 0xffffff,
          scale: e.crit ? 2 : 1,
        });
        return;
      }
      case 'block':
        say('block');
        parts.burst(e.x, e.y, { n: 12, colors: HOLY, speed: [1, 4] });
        return;
      case 'shield':
        say('shield');
        return;
      case 'guard':
        say('guard');
        this.kick(1 + e.n * 0.15);
        parts.burst(e.x, e.y, { n: 8, colors: own, speed: [1, 3.5] });
        return;
      case 'parry':
        say('parry');
        this.kick(4);
        parts.burst(e.x, e.y, { n: 22, colors: [0xffffff, 0xfff0a0, 0xa0e8ff], speed: [2, 6] });
        parts.burst(e.x, e.y, {
          n: 1,
          colors: [0xffffff],
          speed: [0, 0],
          life: [8, 9],
          size: [30, 34],
        });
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
        say('shatter');
        this.kick(9);
        parts.burst(e.x, e.y, { n: 34, colors: own, speed: [2, 7], life: [18, 40], size: [2, 4] });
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
        say('reflect');
        parts.burst(e.x, e.y, { n: 14, colors: [0xffffff, 0xa0e0ff], speed: [1, 5] });
        return;
      case 'jump':
      case 'airjump': {
        const b = this.body(e.id);
        b.sy = 1.22;
        say(e.type);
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
            colors: [0xd8cce0, 0xa89cb8],
            speed: [0.4, 1.6],
            dir: -Math.PI / 2,
            spread: 2.6,
            glow: false,
          });
        return;
      }
      case 'land':
        this.body(e.id).sy = 0.76;
        say(e.n > 8 ? 'quake' : 'land', e.n > 8 ? 1 : 0.7);
        if (e.n > 8) this.kick(5);
        parts.burst(e.x, e.y, {
          n: Math.min(14, 2 + e.n),
          colors: [0xd8cce0, 0xa89cb8],
          speed: [0.6, 2.4],
          dir: -Math.PI / 2,
          spread: 2.8,
          glow: false,
        });
        return;
      case 'dash':
        say('dash');
        parts.burst(e.x, e.y + 8, {
          n: 9,
          colors: own,
          speed: [1, 3],
          dir: e.dir > 0 ? Math.PI : 0,
          spread: 1,
        });
        return;
      case 'swing':
        say(e.heavy ? 'bigswing' : 'swing');
        return;
      case 'cast':
        parts.burst(e.x, e.y, {
          n: 10,
          colors: SKILLS[e.tag as SkillId].faction === 'hell' ? FIRE : HOLY,
          speed: [0.5, 2.4],
          area: 6,
        });
        return;
      case 'shoot':
        say(
          e.tag === 'fire'
            ? 'fire'
            : e.tag === 'holy'
              ? 'holy'
              : e.tag === 'chain'
                ? 'chain'
                : 'arrow',
        );
        return;
      case 'explode': {
        const holy =
          e.tag === 'holy' || e.tag === 'column' || e.tag === 'aegis' || e.tag === 'sanctuary';
        const tint = holy ? HOLY : FIRE;
        if (e.tag === 'quake') say('quake');
        else if (e.tag === 'bolt') say('bolt');
        else if (holy) say('holyburst');
        else say('explode');
        this.kick(
          e.tag === 'sanctuary' || e.tag === 'rage' || e.tag === 'aegis' ? 2 : 3 + e.n * 0.12,
        );
        const n = Math.round(clamp(8 + e.n * 0.5, 8, 34));
        parts.burst(e.x, e.y, {
          n,
          colors: tint,
          speed: [1, 2 + e.n * 0.1],
          life: [14, 34],
          size: [2, 6],
        });
        if (!holy)
          parts.burst(e.x, e.y, {
            n: 6,
            colors: [0x4a3440, 0x2a1c28],
            speed: [0.3, 1.6],
            life: [26, 50],
            size: [4, 9],
            glow: false,
            gravity: -0.03,
          });
        return;
      }
      case 'warn':
        say('warn', 0.8);
        return;
      case 'spawn':
        say('spawn');
        parts.burst(e.x, e.y, { n: 16, colors: own, speed: [0.6, 3] });
        return;
      case 'kill':
        say('kill');
        parts.burst(e.x, e.y, { n: 22, colors: own, speed: [1, 5], life: [16, 40], size: [2, 5] });
        parts.burst(e.x, e.y, {
          n: 8,
          colors: [0x5a4858, 0x322432],
          speed: [0.4, 1.6],
          life: [24, 48],
          size: [4, 8],
          glow: false,
        });
        return;
      case 'escape':
        say('dash');
        parts.burst(e.x, e.y, { n: 24, colors: GOLD_DUST, speed: [0.8, 3.4], life: [14, 34] });
        return;
      case 'ambush':
        say('warn');
        this.kick(6);
        return;
      case 'bosskill':
        say('bosskill');
        this.kick(16);
        this.flashes.push({ color: '#ffffff', k: 0.8 });
        for (let i = 0; i < 4; i++)
          parts.burst(e.x, e.y, {
            n: 30,
            colors: own,
            speed: [1, 9],
            life: [30, 80],
            size: [2, 7],
            area: 16,
          });
        return;
      case 'ko': {
        say('ko');
        this.kick(16);
        const cx = this.world.map.pxW / 2;
        const d = Math.hypot(cx - e.x, 200 - e.y) || 1;
        const color = FACTIONS[e.tag as 'hell' | 'heaven'].color;
        this.kos.push({ x: e.x, y: e.y, dx: (cx - e.x) / d, dy: (200 - e.y) / d, age: 0, color });
        this.flashes.push({ color: css(mix(color, 0xffffff, 0.5)), k: 0.5 });
        return;
      }
      case 'down':
        say('down');
        this.kick(9);
        parts.burst(e.x, e.y, { n: 40, colors: own, speed: [1, 6], life: [24, 60], size: [2, 5] });
        return;
      case 'respawn':
        say('respawn');
        parts.burst(e.x, e.y, { n: 28, colors: own, speed: [0.6, 3.6], life: [20, 46] });
        return;
      case 'pickup':
        say(e.tag === 'coin' ? 'coin' : e.tag === 'heart' ? 'heart' : 'xp', 0.8);
        parts.burst(e.x, e.y, {
          n: 3,
          colors: [0xffffff, 0xffe8a0],
          speed: [0.4, 1.4],
          life: [8, 16],
        });
        return;
      case 'levelup':
        say(e.tag === 'pick' ? 'pick' : 'levelup');
        parts.burst(e.x, e.y, {
          n: 30,
          colors: [0xffffff, 0xffe070, 0xa0f0ff],
          speed: [1, 4],
          life: [20, 44],
        });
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
      case 'clear':
        say('clear');
        return;
      case 'chest':
        say('chest');
        parts.burst(e.x, e.y - 14, {
          n: 26,
          colors: [0xffe070, 0xffffff],
          speed: [1, 4.5],
          dir: -Math.PI / 2,
          spread: 1.8,
          gravity: 0.08,
          life: [24, 50],
        });
        return;
      case 'door':
        say('door');
        return;
      case 'heal':
        if (e.n >= 4) {
          say('heal', 0.7);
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
      case 'lava':
        say('lava');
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
      case 'ledge':
        say('ledge');
        return;
      case 'charge':
        say('charge');
        parts.burst(e.x, e.y, { n: 16, colors: [0xffffff, 0xffe070], speed: [1, 3.4] });
        return;
      case 'soul':
        say('soul');
        parts.burst(e.x, e.y, { n: 26, colors: SOUL_DUST, speed: [0.5, 2.5], life: [30, 60] });
        return;
      case 'soulhit':
        say('soulhit');
        this.kick(e.heavy ? 4 : 1.5);
        parts.burst(e.x, e.y, { n: e.heavy ? 16 : 8, colors: SOUL_DUST, speed: [1, 4.5] });
        return;
      case 'soulgone':
        say('soulgone');
        parts.burst(e.x, e.y, { n: 22, colors: SOUL_DUST, speed: [0.3, 1.8], life: [30, 70] });
        return;
      case 'claim':
        say('claim');
        this.kick(8);
        parts.burst(e.x, e.y, { n: 30, colors: SOUL_DUST, speed: [1, 6], life: [20, 50] });
        parts.burst(e.x, e.y, { n: 24, colors: own, speed: [1, 5], life: [20, 50] });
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
      case 'buy':
        say('buy');
        return;
      case 'deny':
        say('deny');
    }
  }

  draw(g: CanvasRenderingContext2D, view: View, props?: Props): void {
    const { cam, world, terrain } = this;
    const { rng } = this.parts;
    const sx = this.shake ? (rng.next() - 0.5) * this.shake : 0;
    const sy = this.shake ? (rng.next() - 0.5) * this.shake : 0;
    g.save();
    g.beginPath();
    g.rect(view.x, view.y, view.w, view.h);
    g.clip();
    g.translate(view.x, view.y);
    if (world.mode === 'arena') {
      // Arena skies are centred on the stage, so that both halves of Purgatory show.
      const dx = cam.x + view.w / 2 / cam.zoom - world.map.pxW / 2;
      drawBackdrop(g, this.theme, (BACKDROP_W - view.w) / 2, dx, cam.y, view.w, view.h, this.time);
    } else drawBackdrop(g, this.theme, 0, cam.x, cam.y, view.w, view.h, this.time);
    g.scale(cam.zoom, cam.zoom);
    g.translate(-cam.x + sx, -cam.y + sy);

    this.lights(g, 0.55);
    g.drawImage(terrain.img, 0, 0);
    for (const l of terrain.lights)
      if (l.flame)
        this.put(
          g,
          flame(this.side === 'heaven' ? 'heaven' : 'hell', this.time * 12 + l.x, 0.62),
          l.x,
          l.y + 5,
        );
    if (props) this.props(g, props);
    for (const z of world.zones)
      if (z.kind === 'sanctuary' || z.kind === 'fire' || z.age <= z.delay) this.zone(g, z);
    for (const p of world.pickups)
      if (p.age > 0)
        this.put(
          g,
          pickupArt(p.kind, this.side, this.time * 8),
          p.body.x,
          p.body.y + Math.sin(this.time * 5 + p.body.x) * 1.5,
        );
    for (const e of world.enemies) this.enemy(g, e);
    for (const s of this.ghosts) {
      g.globalAlpha = 0.5 * (1 - s.age / 14);
      this.put(g, s.s, s.x, s.y, s.facing, 1, 1, 0, s.color);
      g.globalAlpha = 1;
    }
    for (const f of world.fighters) this.fighter(g, f);
    if (world.soul) this.soul(g, world.soul);
    for (const s of world.shots) this.shot(g, s);
    for (const z of world.zones)
      if (z.kind !== 'sanctuary' && z.kind !== 'fire' && z.age > z.delay) this.zone(g, z);
    for (const p of terrain.pools) drawPool(g, p.x, p.y, p.w, p.side, this.time);
    this.parts.draw(g);
    this.lights(g, 0.5);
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
    if (props?.prompt) {
      const { x, y, text: t } = props.prompt;
      const bob = Math.sin(this.time * 6) * 1.5;
      text(g, `${props.key}  ${t}`, x, y - 8 + bob, { align: 'center', color: 0xffe9a0 });
    }
    g.restore();

    for (const f of this.flashes) {
      g.globalAlpha = f.k;
      g.fillStyle = f.color;
      g.fillRect(view.x, view.y, view.w, view.h);
      g.globalAlpha = 1;
    }
  }

  private lights(g: CanvasRenderingContext2D, strength: number): void {
    // Heaven is bright already: full glow would bleach it.
    const k = this.theme === 'heaven' ? strength * 0.4 : strength;
    g.globalCompositeOperation = 'lighter';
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
        at(f.x, f.y - 14, 44, FACTIONS[f.faction].color, 0.34);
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
    g.translate(Math.round(x), Math.round(y));
    if (rot) {
      g.translate(0, -13);
      g.rotate(rot);
      g.translate(0, 13);
    }
    g.scale(facing * sx, sy);
    g.drawImage(tint ? tinted(s.img, tint) : s.img, -s.ox, -s.oy);
    g.restore();
  }

  private fighter(g: CanvasRenderingContext2D, f: Fighter): void {
    if (f.state === 'dead') return;
    const b = this.body(f.id);
    const s = fighterSprite(f, this.alt[f.slot], b.stride, this.time);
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
    g.globalAlpha = blink ? 0.45 : 1;
    this.put(
      g,
      f.flash > 2 ? { ...s, img: silhouette(s.img) } : s,
      f.x + jig,
      f.y,
      f.facing,
      2 - b.sy,
      b.sy,
      b.spin,
    );
    g.globalAlpha = 1;
    if (f.state === 'attack') this.trail(g, f, true);
    if (f.state === 'shield') this.bubble(g, f);
    if (f.state === 'dizzy') this.stars(g, f);
    if (f.aegis > 0) {
      const r = 21 + Math.sin(this.time * 10) * 1.2;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = f.aegis < 30 && this.world.frame % 6 < 3 ? 0.3 : 0.8;
      g.drawImage(glow(0x80c8ff), f.x - r * 1.5, f.y - 13 - r * 1.5, r * 3, r * 3);
      g.strokeStyle = '#d8f2ff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(f.x, f.y - 13, r, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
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
      g.lineWidth = 4;
      g.strokeStyle = '#141a3c';
      g.beginPath();
      g.arc(s.x, s.y, 18, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 2;
      g.strokeStyle = '#c8e4ff';
      g.beginPath();
      g.arc(s.x, s.y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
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

  /** The block bubble. It shrinks and reddens as its strength runs out. */
  private bubble(g: CanvasRenderingContext2D, f: Fighter): void {
    const k = clamp(f.shield / SHIELD.max, 0, 1);
    const jolt = f.hitstop > 0 ? (this.world.frame % 2 ? 1.5 : -1.5) : 0;
    const r = 11 + 13 * k + Math.min(1, f.t / 4) * 2 + Math.sin(this.time * 8) * 0.5;
    const x = f.x + jolt;
    const y = f.y - 13;
    const color = isPerfect(f) ? 0xffffff : mix(0xff3020, FACTIONS[f.faction].color, k);
    g.fillStyle = css(color);
    g.globalAlpha = f.hitstop > 0 ? 0.62 : 0.36;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.95;
    g.strokeStyle = css(color);
    g.lineWidth = 2;
    g.stroke();
    // A highlight up and to the left makes it read as a ball.
    g.strokeStyle = '#ffffff';
    g.globalAlpha = 0.8;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, r - 4, Math.PI * 1.08, Math.PI * 1.42);
    g.stroke();
    g.globalAlpha = 1;
  }

  private stars(g: CanvasRenderingContext2D, f: Fighter): void {
    for (let i = 0; i < 4; i++) {
      const a = this.time * 5 + (i * Math.PI) / 2;
      const x = Math.round(f.x + Math.cos(a) * 13);
      const y = Math.round(f.y - f.h - 5 + Math.sin(a) * 4);
      g.fillStyle = i % 2 ? '#ffffff' : '#ffe060';
      g.fillRect(x - 2, y, 5, 1);
      g.fillRect(x, y - 2, 1, 5);
    }
  }

  /** The bright sweep that follows a weapon. */
  private trail(g: CanvasRenderingContext2D, f: Fighter, front: boolean): void {
    const m = MOVES[f.moveCls][f.move];
    if (front !== (m.trail.kind === 'stab' || f.move !== 'up')) return;
    const t = f.moveT - m.startup + 1;
    const tint: SlashTint =
      f.stats.burn > 0 || f.build.weapon.rarity >= 2 || m.heavy
        ? f.faction === 'hell'
          ? 'fire'
          : 'holy'
        : 'plain';
    if (f.move === 'slam') {
      if (t < 1) return;
      g.save();
      g.translate(f.x, f.y - 36);
      g.rotate(Math.PI / 2);
      this.put(g, stab(42, 0.2, tint), 0, 0);
      g.restore();
      return;
    }
    // Fades soon after the last frame that can hit, so it never promises a hit it cannot give.
    const life = m.active + 4;
    if (t < 1 || t > life) return;
    const k = (t - 1) / life;
    const y = f.y + PIVOT.y;
    if (m.trail.kind === 'stab') {
      const mid = (m.trail.from + m.trail.to) / 2;
      const deg =
        f.move === 'up' || f.move === 'airUp' || f.move === 'heavyUp'
          ? 86
          : f.move === 'spike'
            ? -88
            : f.move === 'low'
              ? -14
              : mid * 0.05;
      g.save();
      g.translate(f.x, y);
      g.scale(f.facing, 1);
      g.rotate((-deg * Math.PI) / 180);
      this.put(g, stab(m.trail.r, k, tint), 0, 0);
      g.restore();
      return;
    }
    this.put(
      g,
      slash(m.trail.from, m.trail.to, Math.round(m.trail.r), k, tint),
      f.x + f.facing * PIVOT.x,
      y,
      f.facing,
    );
  }

  private enemy(g: CanvasRenderingContext2D, e: Enemy): void {
    const b = this.body(e.id);
    const s = enemySprite(e, b.stride, this.time);
    const scale = e.elite ? 1.25 : 1;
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
    if (e.elite || (e.kind === 'boss' && e.phase === 2)) {
      g.globalCompositeOperation = 'lighter';
      const r = e.h * 1.3;
      g.drawImage(
        glow(e.faction === 'hell' ? 0xff3020 : 0x60c0ff),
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
    this.put(
      g,
      e.flash > 2 ? { ...s, img: silhouette(s.img) } : s,
      e.x + jig,
      e.y,
      e.facing,
      scale,
      scale,
    );
    g.globalAlpha = 1;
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
      text(g, '!', e.x, top - 6, { color: 0xffd040, edge: 0x7a1010, align: 'center', scale: 2 });
    if (e.kind !== 'boss' && e.hp < e.maxHp) {
      const w = Math.max(18, e.w);
      g.fillStyle = '#140a18';
      g.fillRect(Math.round(e.x - w / 2) - 1, Math.round(top) - 1, w + 2, 4);
      g.fillStyle = e.elite ? '#ffb040' : '#ff4a50';
      g.fillRect(
        Math.round(e.x - w / 2),
        Math.round(top),
        Math.ceil(w * clamp(e.hp / e.maxHp, 0, 1)),
        2,
      );
    }
  }

  private shot(g: CanvasRenderingContext2D, s: World['shots'][number]): void {
    const side = s.hit.element === 'holy' ? 'heaven' : 'hell';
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
    const kind: ShotArt = spins && s.r > 10 ? 'bighalo' : s.kind;
    const art = shotArt(kind, side, this.time * (spins ? 18 : 14));
    const flat = s.kind === 'shock' || spins;
    const rot = flat ? 0 : Math.atan2(s.vy, Math.abs(s.vx));
    g.save();
    g.translate(Math.round(s.x), Math.round(s.y));
    g.scale(s.vx < 0 ? -1 : 1, 1);
    g.rotate(rot);
    g.drawImage(art.img, -art.ox, -art.oy);
    g.restore();
  }

  private zone(g: CanvasRenderingContext2D, z: Zone): void {
    const holy = z.hit.element === 'holy';
    const [hot, mid, low] = holy
      ? ['#ffffff', '#fff0a0', '#e8b040']
      : ['#fff0b0', '#ff9a30', '#d0381c'];
    const left = Math.round(z.x - z.w / 2);
    if (z.age <= z.delay) {
      // A mark on the ground shows where it will strike.
      const k = z.age / z.delay;
      g.globalAlpha = 0.35 + 0.5 * k;
      g.fillStyle = this.world.frame % 6 < 3 ? mid : low;
      const w = z.w * (1.4 - 0.4 * k);
      g.fillRect(Math.round(z.x - w / 2), z.y - 2, w, 2);
      if (z.team === ENEMY_TEAM) {
        // Danger from foes is always the same red, readable on any sky.
        g.fillStyle = '#ff2030';
        g.globalAlpha = 0.14 + 0.24 * k;
        g.fillRect(left, z.y - z.h, z.w, z.h);
        g.globalAlpha = this.world.frame % 6 < 3 ? 1 : 0.6;
        g.fillRect(left, z.y - 3, z.w, 3);
      } else if (z.kind === 'column' || z.kind === 'bolt') {
        g.globalAlpha = 0.12 + 0.2 * k;
        g.fillRect(z.x - 2 - 4 * k, z.y - z.h, 4 + 8 * k, z.h);
      }
      g.globalAlpha = 1;
      if (z.kind === 'meteor') {
        const p = meteorAt(z);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(this.time * 9);
        g.fillStyle = '#3a1a20';
        g.fillRect(-9, -9, 18, 18);
        g.fillStyle = '#7a3428';
        g.fillRect(-7, -9, 12, 14);
        g.fillStyle = '#ffa040';
        g.fillRect(-4, -4, 5, 2);
        g.fillRect(2, 1, 3, 5);
        g.restore();
      }
      return;
    }
    const k = clamp((z.age - z.delay) / z.life, 0, 1);
    switch (z.kind) {
      case 'fire':
        g.globalAlpha = Math.min(1, (1 - k) * 3);
        this.put(g, flame('hell', this.time * 12 + z.x, 0.75), z.x, z.y + 1);
        g.globalAlpha = 1;
        return;
      case 'pillar': {
        const h = z.h * Math.min(1, k * 4) * (1 - Math.max(0, k - 0.6));
        for (const [w, c] of [
          [1, low],
          [0.66, mid],
          [0.32, hot],
        ] as const) {
          g.fillStyle = c;
          for (let y = 0; y < h; y += 3) {
            const sway = Math.sin(y * 0.2 + this.time * 40) * 2;
            const ww = z.w * w * (1 - (y / h) * 0.55);
            g.fillRect(Math.round(z.x - ww / 2 + sway), Math.round(z.y - y - 3), Math.round(ww), 3);
          }
        }
        return;
      }
      case 'column':
      case 'bolt': {
        const w = z.w * (1 - k * 0.75);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 1 - k * 0.5;
        for (const [m, c] of [
          [1.5, low],
          [1, mid],
          [0.5, hot],
        ] as const) {
          g.fillStyle = c;
          g.globalAlpha = (1 - k) * (m > 1 ? 0.35 : 0.9);
          g.fillRect(z.x - (w * m) / 2, z.y - z.h - 60, w * m, z.h + 60);
        }
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        return;
      }
      case 'sanctuary': {
        const pulse = 0.55 + 0.2 * Math.sin(this.time * 5);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = pulse * Math.min(1, (1 - k) * 6);
        g.drawImage(glow(0xffe9a0), left - 10, z.y - 34, z.w + 20, 50);
        g.fillStyle = '#fff0a0';
        g.fillRect(left, z.y - 2, z.w, 2);
        for (let i = 0; i <= 6; i++) {
          const x = left + (i / 6) * z.w;
          g.fillRect(Math.round(x) - 1, z.y - 8 - Math.abs(Math.sin(this.time * 3 + i)) * 12, 2, 8);
        }
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        return;
      }
      default: {
        // Blasts, quakes and meteor impacts: an opening ring.
        const cy = z.kind === 'quake' ? z.y - 3 : z.y - z.h / 2;
        const r = (z.w / 2) * (0.5 + 0.6 * k);
        g.save();
        g.translate(z.x, cy);
        g.scale(1, z.kind === 'quake' ? 0.25 : 1);
        for (const [m, c, a] of [
          [1, low, 0.7],
          [0.75, mid, 0.85],
          [0.45, hot, 1],
        ] as const) {
          g.globalAlpha = a * (1 - k * 0.7);
          g.fillStyle = c;
          g.beginPath();
          g.arc(0, 0, r * m, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        g.globalAlpha = 1;
      }
    }
  }

  private koBeam(
    g: CanvasRenderingContext2D,
    k: { x: number; y: number; dx: number; dy: number; age: number; color: number },
  ): void {
    const t = k.age / 50;
    const w = 46 * Math.sin(Math.min(1, t * 1.5 + 0.15) * Math.PI);
    if (w <= 0) return;
    g.save();
    g.translate(k.x - k.dx * 40, k.y - k.dy * 40);
    g.rotate(Math.atan2(k.dy, k.dx));
    g.globalCompositeOperation = 'lighter';
    for (const [m, c] of [
      [1, css(k.color)],
      [0.6, css(mix(k.color, 0xffffff, 0.5))],
      [0.25, '#ffffff'],
    ] as const) {
      g.globalAlpha = 0.7 * (1 - t);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, -w * m);
      g.lineTo(620, -w * m * 0.15);
      g.lineTo(620, w * m * 0.15);
      g.lineTo(0, w * m);
      g.fill();
    }
    g.restore();
  }

  private props(g: CanvasRenderingContext2D, p: Props): void {
    for (const d of p.portals) {
      this.put(g, portal(this.side, this.time * 9), d.x, d.y);
      const bob = Math.sin(this.time * 3 + d.x) * 1.5;
      const img = icon(d.type as IconId);
      g.drawImage(img, Math.round(d.x - 9), Math.round(d.y - 36 + bob));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.5;
      g.drawImage(glow(roomColor[d.type]), d.x - 34, d.y - 62, 68, 68);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (p.chest) {
      if (!p.chest.open) {
        g.globalCompositeOperation = 'lighter';
        g.drawImage(glow(0xffe070), p.chest.x - 40, p.chest.y - 52, 80, 80);
        g.globalCompositeOperation = 'source-over';
      }
      this.put(g, chestArt(this.side, p.chest.open), p.chest.x, p.chest.y);
    }
  }
}

const meteorAt = (z: Zone): { x: number; y: number } => {
  const k = clamp(z.age / z.delay, 0, 1);
  return { x: z.x + (1 - k) * 110, y: z.y - 14 - (1 - k) * 260 };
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
