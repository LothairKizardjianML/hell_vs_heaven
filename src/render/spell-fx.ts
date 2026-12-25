import { FxLayer, type RampId } from './fx-layer';
import type { Particles } from './particles';
import { flame, shotArt } from '../art/fx';
import { icon, weaponArt } from '../art/icons';
import { css, mix, paste, silhouette, type Sprite } from '../art/pixels';
import {
  bellArt,
  boneWall,
  cage,
  cherub,
  fleshWall,
  greatSkull,
  hound,
  jaws,
  keg,
  lancet,
  mirrorDisc,
  pool,
  rosette,
  thrown,
  ventArt,
} from '../art/spell-things';
import { glow } from '../art/terrain';
import type { SoundId } from '../audio/sfx';
import type { Faction } from '../content/factions';
import { RARITY_COLORS } from '../content/weapons';
import { TAU, clamp, lerp } from '../core/math';
import type { Entity, Fighter, GameEvent, Gear, Shot, Thing, Zone } from '../sim/entities';
import { rarityOf } from '../sim/items';
import { heading } from '../sim/spells/hell';
import { figure, rayPath } from '../sim/spells/heaven';
import { NOON, joined, noonSpot, orbiting, zodiacRay, zodiacStars } from '../sim/spells/fused';
import type { World } from '../sim/world';

type G = CanvasRenderingContext2D;

const FIRE = [0xffd078, 0xf08a2c, 0xc8481a, 0x7c2010];
const HOLY = [0xfffdf0, 0xfbeab0, 0xf0cc70, 0xc8983c];
const BLOOD = [0xff5060, 0xc01830, 0xffb0a0];
const BONES = [0xf8f0d8, 0xd4c4a0, 0x8c7860];
const SHARDS = [0xd4eeff, 0x62a0d8, 0xd05870, 0xfff0a8];
const SMOKE = [0xa8a4b0, 0x6c6874, 0x3c3844];
const SPLINTERS = [0xb07e4c, 0x7a4c2c, 0x3e2418];

/** What each kind of thing breaks into. */
const PIECES: Partial<Record<Thing['kind'], readonly number[]>> = {
  bones: BONES,
  boulder: BONES,
  pane: SHARDS,
  rose: SHARDS,
  moon: SHARDS,
  keg: SPLINTERS,
  kennel: [0xc07048, 0x84422a, 0x5c5a66],
  fleshwall: BLOOD,
  hound: FIRE,
};

/** Things that lie on the ground, under whoever walks there. */
const LOW: readonly Thing['kind'][] = ['pitch', 'road', 'vent', 'jaws'];

/** Events that are drawn here, and the sound that goes with each. */
export const CUES: Partial<Record<GameEvent['type'], SoundId | null>> = {
  place: 'pick',
  fade: null,
  break: 'shatter',
  again: 'charge',
  snap: 'clash',
  ring: 'toll',
  vanish: 'dash',
  gear: 'chest',
  gearland: 'land',
  gearpick: 'pick',
};

/** What the drawing of spells borrows from the view of the world. */
export interface Stage {
  world: World;
  fx: FxLayer;
  parts: Particles;
  kick(n: number): void;
  /** The picture of a fighter as they would stand or strike. */
  pose(f: Fighter, state: 'idle' | 'light' | 'heavy', k: number): Sprite;
}

/** Draws everything that spells put into the world, and what falls from foes. */
export class SpellFx {
  private time = 0;
  private rings: { x: number; y: number; r: number; age: number; color: string }[] = [];

  constructor(private readonly stage: Stage) {}

  step(): void {
    this.time += 1 / 60;
    for (const r of this.rings) r.age++;
    this.rings = this.rings.filter((r) => r.age < 34);
    this.breathe();
  }

  /** Sparks and flames of whatever burns or shines for a while. */
  private breathe(): void {
    const { world, parts, fx } = this.stage;
    const { frame } = world;
    for (const t of world.things) {
      const mid = t.y - t.h / 2;
      if ((t.kind === 'hound' || t.kind === 'howler') && frame % 2 === 0)
        parts.burst(t.x - t.facing * 4, t.y - 12, {
          n: t.kind === 'howler' && t.a === 0 ? 3 : 1,
          colors: FIRE,
          speed: [0.3, 1.2],
          dir: -Math.PI / 2 - t.facing * 0.5,
          spread: 1,
          area: 7,
          life: [10, 26],
        });
      else if (t.kind === 'boulder')
        parts.burst(t.x, mid, { n: 2, colors: FIRE, speed: [0.4, 1.6], area: 16, life: [12, 28] });
      else if (t.kind === 'vent' && frame % 3 === 0)
        parts.burst(t.x, t.y - 4, {
          n: 2,
          colors: FIRE,
          speed: [1, 3],
          dir: -Math.PI / 2,
          spread: 0.4,
          area: 6,
        });
      else if (t.kind === 'keg' && t.state !== '' && frame % 2 === 0)
        parts.burst(t.x + 2, t.y - 20, { n: 2, colors: FIRE, speed: [0.6, 2], life: [6, 16] });
      else if ((t.kind === 'road' || (t.kind === 'pitch' && t.state === 'lit')) && frame % 3 === 0)
        parts.burst(t.x + (parts.rng.next() - 0.5) * t.w, t.y - 6, {
          n: 1,
          colors: FIRE,
          speed: [0.5, 1.6],
          dir: -Math.PI / 2,
          spread: 0.7,
        });
      else if (t.kind === 'likeness' && frame % 4 === 0)
        parts.burst(t.x, t.y - 4, {
          n: 1,
          colors: HOLY,
          speed: [0.3, 1],
          dir: -Math.PI / 2,
          spread: 0.4,
          area: 9,
        });
    }
    for (const f of world.fighters) this.aura(f);
    for (const z of world.zones)
      if (z.kind === 'rib' && z.age === z.delay + 1)
        fx.play('groundSlam', z.x, z.y, { ramp: 'ember', reach: 24, last: 0.4 });
    for (const g of world.gear) {
      if (frame % 6 !== 0 || g.age < 12) continue;
      parts.burst(g.body.x, g.body.y - 6, {
        n: 1,
        colors: [RARITY_COLORS[rarityOf(g.item)], 0xffffff],
        speed: [0.3, 0.9],
        dir: -Math.PI / 2,
        spread: 0.5,
        area: 8,
        life: [24, 50],
      });
    }
  }

  private aura(f: Fighter): void {
    const { world, parts } = this.stage;
    const { frame } = world;
    if (f.pact > 0 && frame % 3 === 0)
      parts.burst(f.x, f.y - 8, {
        n: 1,
        colors: BLOOD,
        speed: [0.3, 1],
        dir: -Math.PI / 2,
        spread: 1,
        area: 9,
      });
    if (f.debt > 0)
      parts.burst(f.x, f.y - 13, {
        n: 1,
        colors: BLOOD,
        speed: [0.2, 1.4],
        area: 15,
        life: [8, 20],
      });
    if (f.smoke > 0 && frame % 2 === 0)
      parts.burst(f.x, f.y - 8, {
        n: 1,
        colors: SMOKE,
        speed: [0.1, 0.7],
        area: 9,
        life: [16, 34],
        size: [3, 6],
        glow: false,
      });
    if (f.state !== 'skill' || !f.skill) return;
    const hot = f.skill === 'breath' || f.skill === 'wildfire';
    if (!hot || f.channel === 0) return;
    const [dx, dy] = heading(f);
    const a = Math.atan2(dy, dx);
    // The breath itself is nothing but sparks and smoke, thicker the nearer they are.
    parts.burst(f.x + f.facing * 9, f.y - 17, {
      n: f.skill === 'breath' ? 11 : 3,
      colors: FIRE,
      speed: f.skill === 'breath' ? [4, 9.4] : [2, 5],
      dir: a,
      spread: 0.55,
      life: [10, 19],
      size: [2, 7],
      drag: 0.94,
    });
  }

  /** Under everyone's feet: pools, vents and traps. */
  low(g: G): void {
    for (const t of this.stage.world.things) if (LOW.includes(t.kind)) this.thing(g, t);
  }

  /** What stands or hovers, behind the fighters. */
  back(g: G): void {
    const { world } = this.stage;
    this.lines(g);
    for (const t of world.things) if (!LOW.includes(t.kind)) this.thing(g, t);
    for (const e of world.enemies) this.carried(g, e);
  }

  /** What lies over them: chains, light, and whatever has been dropped. */
  front(g: G): void {
    const { world } = this.stage;
    for (const f of world.fighters) {
      this.held(g, f);
      this.stance(g, f);
      if (f.state !== 'dead') this.bond(g, f);
      if (f.tow) this.links(g, f.x + f.facing * 6, f.y - 15, f.tow.x, f.tow.y - 13);
    }
    for (const e of world.enemies) this.bond(g, e);
    for (const o of world.gear) this.gear(g, o);
    g.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const k = r.age / 34;
      g.globalAlpha = (1 - k) * 0.9;
      g.strokeStyle = r.color;
      for (const [d, w] of [
        [1, 2],
        [0.72, 1],
      ]) {
        g.lineWidth = w;
        g.beginPath();
        g.arc(r.x, r.y, r.r * d * (0.2 + 0.8 * Math.sqrt(k)), 0, TAU);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** Puts a sprite down, flashing if it was just struck. */
  private put(
    g: G,
    s: Sprite,
    x: number,
    y: number,
    o: { facing?: number; rot?: number; flash?: boolean; scale?: number; alpha?: number } = {},
  ): void {
    const { facing = 1, rot = 0, flash = false, scale = 1, alpha = 1 } = o;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
    if (facing < 0) g.scale(-1, 1);
    if (rot) g.rotate(rot);
    paste(g, flash ? { ...s, img: silhouette(s.img) } : s, 0, 0, scale);
    g.restore();
  }

  private shine(g: G, x: number, y: number, r: number, color: number, alpha: number): void {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha;
    g.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  private thing(g: G, t: Thing): void {
    const { time } = this;
    const mid = t.y - t.h / 2;
    const flash = t.flash > 2;
    const hurt = t.maxHp > 0 ? 1 - t.hp / t.maxHp : 0;
    // Whatever is about to go blinks.
    const left = t.life - t.t;
    const alpha = left < 60 && t.t % 10 < 4 ? 0.5 : 1;
    const { facing } = t;
    switch (t.kind) {
      case 'hound':
        this.put(g, hound(t.t * 0.42, !t.grounded, false), t.x, t.y, { facing, flash, alpha });
        break;
      case 'howler': {
        const scale = t.a > 0 ? 0.62 : 1.2;
        this.shine(g, t.x, mid, 34 * scale, 0xff7a28, 0.7);
        this.put(g, hound(t.t * 0.46, !t.grounded, true), t.x, t.y, { facing, scale });
        break;
      }
      case 'jaws': {
        const shut = t.state === 'shut' ? 1 : clamp(1 - t.t / 16, 0, 1);
        this.put(g, jaws(shut), t.x, t.y + 1);
        break;
      }
      case 'pitch':
      case 'road': {
        const lit = t.kind === 'road' || t.state === 'lit';
        const grown = clamp(t.t / 10, 0, 1);
        const w = t.w * grown;
        pool(g, t.x, t.y + 1, w, time, lit ? 0.9 : 0);
        if (!lit) break;
        g.globalAlpha = Math.min(1, left / 30);
        const n = Math.max(1, Math.round(w / 15));
        for (let i = 0; i < n; i++) {
          const x = t.x - w / 2 + (w * (i + 0.5)) / n;
          this.put(g, flame('hell', time * 12 + i * 1.7, i % 2 ? 0.7 : 0.95), x, t.y);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'bones':
        this.put(g, boneWall(t.h, hurt, t.t / 9), t.x, t.y + 1, { facing, flash, alpha });
        break;
      case 'keg': {
        const spin = t.state === 'flying' ? t.st * 0.3 * Math.sign(t.vx || 1) : 0;
        const roll = t.state === 'rolling' ? t.x * 0.14 : 0;
        const lit = t.state === 'lit' ? t.t % 4 < 2 : left < 60 && t.t % 12 < 6;
        this.put(g, keg(lit), t.x, mid, { rot: spin + roll, flash: lit && t.state === 'lit' });
        break;
      }
      case 'kennel':
        this.put(g, cage(t.state === 'open'), t.x, t.y + 1, { facing, flash, alpha });
        break;
      case 'vent':
        this.shine(g, t.x, t.y - 4, 30, 0xff6a20, 0.5 + 0.2 * Math.sin(time * 6));
        this.put(g, ventArt(), t.x, t.y + 1, { alpha });
        break;
      case 'fleshwall':
        this.put(g, fleshWall(time * 3, t.state === 'bites' && t.st < 12, hurt), t.x, t.y + 1, {
          facing,
          flash,
          alpha,
        });
        break;
      case 'boulder':
        this.put(g, greatSkull(), t.x, mid, { rot: t.x * 0.055 });
        break;
      case 'pane': {
        this.shine(g, t.x, mid, 34, 0xa8d4ff, 0.28);
        this.put(g, lancet(t.h, hurt), t.x, t.y, { flash, alpha });
        break;
      }
      case 'bell':
      case 'note':
      case 'vesper': {
        const size = t.kind === 'bell' ? 1 : 1.25;
        const rings = t.kind === 'vesper' ? (t.t + 36) % 60 : t.state === 'rings' ? t.st : 99;
        const rot = Math.sin(rings * 0.42) * Math.max(0, 1 - rings / 46) * 0.55;
        this.shine(g, t.x, mid, 24 * size, 0xffe9a0, 0.4);
        const up = mid - 9 * size + Math.sin(time * 2.4 + t.id) * 1.2;
        this.put(g, bellArt(size), t.x, up, { rot, alpha });
        break;
      }
      case 'star':
        this.star(g, t.x, mid, 5 + Math.sin(time * 5 + t.id), alpha);
        break;
      case 'likeness': {
        const s = this.stage.pose(t.owner, 'idle', time * 0.8);
        this.shine(g, t.x, mid, 32, 0xffe9a0, 0.5);
        this.put(g, s, t.x, t.y, { facing, alpha: 0.78 * alpha });
        this.put(g, { ...s, img: silhouette(s.img, '#fff0b8') }, t.x, t.y, {
          facing,
          alpha: 0.3 + 0.14 * Math.sin(time * 6),
        });
        break;
      }
      case 'second': {
        const busy = t.state !== '' && t.st < 22;
        const pose = !busy ? 'idle' : t.state === 'crushes' ? 'heavy' : 'light';
        const s = this.stage.pose(t.owner, pose, busy ? t.st / 22 : time * 0.8);
        const pale = { ...s, img: silhouette(s.img, '#ffe9b0') };
        this.shine(g, t.x, mid, 30, 0xffe9a0, 0.4);
        this.put(g, s, t.x, t.y, { facing, alpha: 0.55 * alpha });
        this.put(g, pale, t.x, t.y, { facing, alpha: 0.42 });
        break;
      }
      case 'cherub':
      case 'choir': {
        const sings = t.state === 'shoots' && t.st < 12;
        const scale = t.kind === 'choir' ? 0.86 : 1;
        this.shine(g, t.x, mid, 18, 0xffe9a0, 0.4);
        // One that took a blow for its owner is spent, and looks it.
        this.put(g, cherub(time * 11 + t.id, sings), t.x, mid, {
          facing,
          flash,
          scale,
          alpha: t.kind === 'cherub' && t.rank >= 2 && t.n > 0 ? 0.6 * alpha : alpha,
        });
        break;
      }
      case 'rose': {
        const grown = clamp(t.t / 14, 0.1, 1);
        this.shine(g, t.x, mid, 46, 0xfff0c0, 0.5);
        this.put(g, rosette(hurt), t.x, mid, { rot: time * 0.5, scale: grown, flash, alpha });
        break;
      }
      case 'moon':
        this.shine(g, t.x, mid, 22, 0xa8d4ff, 0.45);
        this.put(g, mirrorDisc(), t.x, mid, { flash, alpha, scale: 0.95 });
        break;
      case 'orrery': {
        const at = orbiting(t);
        const r = Math.hypot(at.x - t.x, at.y - mid);
        g.strokeStyle = 'rgba(255, 233, 160, 0.28)';
        g.lineWidth = 0.5;
        g.beginPath();
        g.arc(t.x, mid, r, 0, TAU);
        g.stroke();
        this.star(g, t.x, mid, 6, alpha);
        this.shine(g, at.x, at.y, 20, 0xffe9a0, 0.5);
        g.save();
        g.translate(at.x, at.y);
        paste(g, shotArt('bighalo', 'heaven', time * 18), 0, 0, 0.8);
        g.restore();
        break;
      }
      case 'zodiac':
        this.zodiac(g, t);
        break;
    }
  }

  private star(g: G, x: number, y: number, r: number, alpha: number): void {
    this.shine(g, x, y, r * 3.2, 0xffe9a0, 0.7 * alpha);
    g.globalAlpha = alpha;
    // A dark rim first, or it would drown in Heaven's bright sky.
    for (const [color, grow] of [
      ['#7a4a14', 1.5],
      ['#ffe9a0', 0],
    ] as const) {
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU - TAU / 4;
        const d = (i % 2 ? r * 0.32 : i % 4 ? r * 0.8 : r) + grow;
        g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      g.fill();
    }
    g.fillStyle = '#ffffff';
    g.fillRect(x - 1, y - 1, 2, 2);
    g.globalAlpha = 1;
  }

  /** A line of light between two points. `k` is how strong it is. */
  private beam(
    g: G,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    k: number,
  ): void {
    g.lineCap = 'round';
    g.globalAlpha = 0.3 * k;
    g.strokeStyle = '#7a4a14';
    g.lineWidth = width * 1.4 + 1.5;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (const [w, c, a] of [
      [width * 3, '#c8983c', 0.22],
      [width * 1.4, '#ffe9a0', 0.6],
      [width * 0.5, '#ffffff', 1],
    ] as const) {
      g.globalAlpha = a * k;
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** The lines between stars, brighter as they cut. */
  private lines(g: G): void {
    const { world } = this.stage;
    const pulse = 1 - (world.frame % 26) / 26;
    for (const f of world.fighters) {
      for (const [a, b] of figure(world, f))
        this.beam(g, a.x, a.y - a.h / 2, b.x, b.y - b.h / 2, 1.2 + pulse, 0.45 + 0.55 * pulse);
      const line = joined(world, f);
      if (!line) continue;
      const [a, b] = line;
      this.beam(g, a.x, a.y - a.h / 2, b.x, b.y - b.h / 2, 1.4 + pulse, 0.5 + 0.5 * pulse);
    }
  }

  private zodiac(g: G, t: Thing): void {
    const stars = zodiacStars(t);
    const now = zodiacRay(t);
    const k = clamp(t.t / 16, 0, 1);
    g.strokeStyle = `rgba(255, 233, 160, ${0.22 * k})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(t.x, t.y - t.h / 2, Math.hypot(stars[0].x - t.x, stars[0].y - t.y + t.h / 2), 0, TAU);
    g.stroke();
    // The rays that have been drawn stay as faint lines, and add up to a star.
    const drawn = Math.floor((t.t - 18) / 15);
    for (let i = 0; i < Math.min(5, drawn); i++) {
      const [a, b] = [stars[(i * 2) % 5], stars[(i * 2 + 2) % 5]];
      this.beam(g, a.x, a.y, b.x, b.y, 0.7, 0.35);
    }
    if (now) {
      const q = ((t.t - 18) % 15) / 15;
      this.beam(g, stars[now[0]].x, stars[now[0]].y, stars[now[1]].x, stars[now[1]].y, 4, 1 - q);
    }
    for (const s of stars) this.star(g, s.x, s.y, 5.5 * k, 1);
  }

  /** What pours out while a button is held: a ray, or the noon sun. */
  private held(g: G, f: Fighter): void {
    if (f.state !== 'skill' || f.channel === 0) return;
    const { world, parts } = this.stage;
    const beat = 0.8 + 0.2 * Math.sin(this.time * 40);
    if (f.skill === 'sunray') {
      const path = rayPath(world, f, f.skillRank);
      for (let i = 1; i < path.length; i++)
        this.beam(g, path[i - 1].x, path[i - 1].y, path[i].x, path[i].y, 4 * beat, 1);
      const end = path[path.length - 1];
      this.shine(g, path[0].x, path[0].y, 26, 0xffe9a0, 0.8);
      this.shine(g, end.x, end.y, 20, 0xffe9a0, 0.8);
      if (world.frame % 3 === 0)
        parts.burst(end.x, end.y, { n: 2, colors: HOLY, speed: [0.6, 2.4], life: [8, 20] });
    } else if (f.skill === 'noon') {
      const at = noonSpot(world, f);
      const w = NOON.w * clamp(f.channel / 10, 0.1, 1) * beat;
      g.globalCompositeOperation = 'lighter';
      for (const [m, c, a] of [
        [1.5, '#c8983c', 0.22],
        [0.9, '#ffe9a0', 0.5],
        [0.4, '#ffffff', 0.85],
      ] as const) {
        g.globalAlpha = a;
        g.fillStyle = c;
        g.beginPath();
        // Wide at the foot, as light is that falls from one point far above.
        g.moveTo(at.x - w * m * 0.32, at.y - NOON.high - 60);
        g.lineTo(at.x + w * m * 0.32, at.y - NOON.high - 60);
        g.lineTo(at.x + (w * m) / 2, at.y);
        g.lineTo(at.x - (w * m) / 2, at.y);
        g.fill();
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      this.shine(g, at.x, at.y - 4, 40, 0xffe9a0, 0.8);
      if (world.frame % 2 === 0)
        parts.burst(at.x, at.y - 3, {
          n: 2,
          colors: HOLY,
          speed: [0.8, 2.8],
          dir: -Math.PI / 2,
          spread: 1.8,
          area: 12,
        });
    }
  }

  /** Those who wait to be struck glow from within, so that a wary foe can tell. */
  private stance(g: G, f: Fighter): void {
    if (f.state !== 'skill') return;
    const red = f.skill === 'spite' || f.skill === 'deadman';
    if (!red && f.skill !== 'emptyrobe') return;
    const beat = 0.6 + 0.4 * Math.sin(this.time * 18);
    this.shine(g, f.x, f.y - 15, 16 + 6 * beat, red ? 0xff3020 : 0xb8d8ff, 0.9);
    g.strokeStyle = red ? 'rgba(255, 80, 50, 0.8)' : 'rgba(200, 228, 255, 0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(f.x, f.y - 14, 19 - 3 * beat, 0, TAU);
    g.stroke();
  }

  /** What holds someone in place, or clings to their feet. */
  private bond(g: G, e: Entity): void {
    const mid = e.y - e.h / 2;
    if (e.slow > 0) {
      pool(g, e.x, e.y + 1, e.w + 8, this.time, 0);
      g.fillStyle = '#20161c';
      for (let i = 0; i < 3; i++)
        g.fillRect(e.x - 6 + i * 5, e.y - 6 - ((i * 7) % 4), 1.5, 6 + ((i * 5) % 3));
    }
    if (!e.bind) return;
    switch (e.bind.kind) {
      case 'jaws':
        this.put(g, jaws(0.75), e.x, e.y + 1);
        break;
      case 'gibbet': {
        this.links(g, e.x, mid - 14, e.x, mid - 120);
        g.strokeStyle = '#74727e';
        g.lineWidth = 1.5;
        for (const k of [-1, -0.35, 0.35, 1]) {
          g.beginPath();
          g.ellipse(e.x, mid, Math.abs(k) * (e.w / 2 + 6), e.h / 2 + 7, 0, 0, TAU);
          g.stroke();
        }
        // One notch for each blow that it still takes.
        for (let i = 0; i < e.bind.blows; i++) {
          g.fillStyle = '#ffd27a';
          g.fillRect(e.x - 6 + i * 5, mid - e.h / 2 - 14, 3, 3);
        }
        break;
      }
      case 'light': {
        this.shine(g, e.x, mid, 30, 0xffe9a0, 0.6);
        g.strokeStyle = '#ffe9a0';
        g.lineWidth = 1;
        for (const d of [0, 1]) {
          g.beginPath();
          const y = e.y + 3 - ((this.time * 26 + d * 14) % 28);
          g.ellipse(e.x, y, e.w / 2 + 7, 3.4, 0, 0, TAU);
          g.stroke();
        }
        break;
      }
      case 'stun':
        this.stage.fx.hold(`bound${e.id}`, 'stunned', e.x, e.y + 4);
    }
  }

  private links(g: G, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let i = 0; i <= n; i++) {
      g.fillStyle = i % 2 ? '#a4a2ae' : '#5c5a66';
      const [x, y] = [lerp(x0, x1, i / n), lerp(y0, y1, i / n)];
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, i % 2 ? 2 : 3, i % 2 ? 4 : 3);
    }
  }

  /** Draws a shot that is new here. Returns false for all the others. */
  shot(g: G, s: Shot): boolean {
    const { kind } = s;
    if (
      kind !== 'sickle' &&
      kind !== 'shard' &&
      kind !== 'bone' &&
      kind !== 'pitch' &&
      kind !== 'pot' &&
      kind !== 'trap'
    )
      return false;
    const tumbles = kind === 'bone' || kind === 'pot';
    const rot = tumbles ? s.age * 0.34 * Math.sign(s.vx || 1) : Math.atan2(s.vy, s.vx);
    const scale = kind === 'sickle' ? s.r / 9 : 1;
    this.put(g, thrown(kind, s.id), s.x, s.y, { rot: kind === 'trap' ? 0 : rot, scale });
    return true;
  }

  /** Ribs that burst out of the ground. */
  zone(g: G, z: Zone): boolean {
    if (z.kind !== 'rib') return false;
    if (z.age <= z.delay) return true;
    const k = (z.age - z.delay) / z.life;
    const rise = Math.min(1, k * 4);
    g.globalAlpha = Math.min(1, (1 - k) * 4);
    for (const [dx, h] of [
      [-6, 40],
      [5, 54],
    ])
      this.put(g, boneWall(h, 0.7, rise), z.x + dx, z.y + 1, { facing: z.hit.dir });
    g.globalAlpha = 1;
    return true;
  }

  /** Whoever carries something shows what it is. */
  private carried(g: G, e: World['enemies'][number]): void {
    if (e.dead || !e.carries.length || e.state === 'spawn' || e.state === 'under') return;
    e.carries.forEach((item, i) => {
      const x = e.x + (i - (e.carries.length - 1) / 2) * 18;
      const y = e.y - e.h - 26 + Math.sin(this.time * 3 + i) * 1.5;
      const color = RARITY_COLORS[rarityOf(item)];
      this.shine(g, x, y, 15, color, 0.7);
      this.item(g, item, e.faction === 'hell' ? 'heaven' : 'hell', x, y, 0.8);
    });
  }

  private item(g: G, item: Gear['item'], side: Faction, x: number, y: number, scale: number): void {
    const img =
      item.kind === 'relic' ? icon(item.id) : weaponArt(item.weapon.cls, side, item.weapon.rarity);
    const s = item.kind === 'relic' ? scale : (scale * 18) / img.width;
    g.drawImage(
      img,
      x - (img.width * s) / 2,
      y - (img.height * s) / 2,
      img.width * s,
      img.height * s,
    );
  }

  /** Something to wear, under a beam in the colour of its rarity. */
  private gear(g: G, o: Gear): void {
    const { x, y } = o.body;
    const rarity = rarityOf(o.item);
    const color = RARITY_COLORS[rarity];
    const k = clamp((o.age - 14) / 24, 0, 1);
    const high = (46 + rarity * 26) * k;
    const beat = 0.8 + 0.2 * Math.sin(this.time * 5 + o.id);
    g.globalCompositeOperation = 'lighter';
    for (const [w, a, c] of [
      [11 + rarity * 2, 0.24, color],
      [4 + rarity, 0.5, mix(color, 0xffffff, 0.35)],
    ]) {
      const fade = g.createLinearGradient(0, y - high, 0, y);
      fade.addColorStop(0, css(c, 0));
      fade.addColorStop(1, css(c, 1));
      g.globalAlpha = a * beat;
      g.fillStyle = fade;
      g.fillRect(x - w / 2, y - high, w, high);
    }
    g.globalAlpha = 0.8 * beat;
    g.drawImage(glow(color), x - 22, y - 26, 44, 34);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const bob = o.body.grounded ? Math.sin(this.time * 3 + o.id) * 1.5 - 5 : 0;
    const side = this.stage.world.fighters[0].faction;
    this.item(g, o.item, side, x, y - 9 + bob, 1.1);
  }

  /** Turns an event that is new here into light, sparks and splinters. */
  react(e: GameEvent): void {
    const { parts, fx, kick, world } = this.stage;
    const kind = e.tag as Thing['kind'];
    const burst = (
      colors: readonly number[],
      n: number,
      speed: [number, number] = [0.8, 3],
    ): void => parts.burst(e.x, e.y, { n, colors, speed, area: 8, life: [14, 34] });
    switch (e.type) {
      case 'place':
        if (e.tag === 'palm') {
          fx.play('manaBurst', e.x, e.y + 8, { ramp: 'grace', skip: 0.27, last: 0.7 });
          return;
        }
        burst(PIECES[kind] ?? HOLY, 9, [0.5, 2]);
        return;
      case 'break': {
        const colors = PIECES[kind] ?? HOLY;
        parts.burst(e.x, e.y, {
          n: 22,
          colors,
          speed: [1.4, 5],
          area: 9,
          life: [20, 46],
          size: [2, 5],
          gravity: 0.2,
          glow: colors === FIRE || colors === BLOOD,
        });
        kick(3);
        return;
      }
      case 'fade':
        burst(PIECES[kind] ?? HOLY, 8, [0.4, 1.6]);
        return;
      case 'again':
        fx.play('collectBurst', e.x, e.y + 8, { ramp: this.rampOf(world, e), last: 0.4 });
        burst([0xffffff, 0xffe9a0], 6);
        return;
      case 'snap': {
        const light = e.tag === 'light' || e.tag === 'stun';
        burst(light ? HOLY : [0xffffff, 0xa4a2ae, 0xc07048], 12, [1, 4]);
        if (e.tag !== 'open') kick(light ? 2 : 4);
        return;
      }
      case 'ring':
        this.rings.push({ x: e.x, y: e.y, r: e.n, age: 0, color: '#ffe9a0' });
        this.rings.push({ x: e.x, y: e.y, r: e.n * 0.7, age: -5, color: '#ffffff' });
        kick(3);
        return;
      case 'vanish':
        parts.burst(e.x, e.y, {
          n: 18,
          colors: e.tag === 'hell' ? [0x2c2028, 0x7a1018, 0xd42838] : HOLY,
          speed: [0.4, 2.6],
          area: 10,
          life: [16, 36],
          size: [2, 6],
          glow: e.tag !== 'hell',
        });
        return;
      case 'gear':
        fx.play('collectBurst', e.x, e.y + 10, { ramp: 'grace', last: 0.6, grow: 1.4 });
        burst([RARITY_COLORS[e.n], 0xffffff], 16 + e.n * 6, [1, 3 + e.n]);
        if (e.n >= 2) kick(3 + e.n);
        return;
      case 'gearland':
        burst([RARITY_COLORS[e.n], 0xffffff], 8 + e.n * 5);
        if (e.n >= 3)
          this.rings.push({ x: e.x, y: e.y, r: 46, age: 0, color: css(RARITY_COLORS[e.n]) });
        return;
      case 'gearpick':
        fx.play('collectBurst', e.x, e.y + 10, { ramp: 'grace', last: 0.5 });
        burst([RARITY_COLORS[e.n], 0xffffff], 14);
    }
  }

  private rampOf(world: World, e: GameEvent): RampId {
    return world.fighters.find((f) => f.id === e.id)?.faction === 'hell' ? 'ember' : 'grace';
  }
}
