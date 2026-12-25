import { Slab, type Tones } from './carve';
import { glow } from './light';
import { dice } from './paint';
import { DENSITY, css, makeCanvas } from './pixels';
import { FURNITURE, PROPS, type Prop, type PropId } from './props';
import { T } from './tones';
import { T as Tile, TILE, type TileMap } from '../sim/tilemap';
import type { StageSpec } from '../content/stages';
import { AIR } from '../scenery/air';
import { FINE, layGround } from '../scenery/ground';
import { GROUNDS, type GroundId } from '../scenery/grounds';
import { lay, sheetOf } from '../scenery/rock';

export { glow };
export type Theme = StageSpec['theme'];

export interface Light {
  x: number;
  y: number;
  r: number;
  color: number;
  /** Size of the flame that burns here, or 0 for a glow alone. */
  flame: number;
}

export interface Pool {
  x: number;
  y: number;
  w: number;
}

export interface Terrain {
  img: HTMLCanvasElement;
  lights: Light[];
  pools: Pool[];
  /**
   * Draws what lies between two places, given in units, if it is not there yet. Stops after `ms`
   * milliseconds. Returns whether all of it is there.
   */
  reach(x0: number, x1: number, ms?: number): boolean;
  /** Draws one more strip, next to those that were asked for. Returns false once all is done. */
  more(): boolean;
}

/** Maps are drawn in strips this many tiles wide, so that entering one does not stop the game. */
const STRIP = 4;

/** Furniture stands behind the edge of the floor, a little in shadow. */
interface Stand {
  x: number;
  y: number;
  id: PropId;
  seed: number;
  flip: number;
}

const carved = new Map<string, HTMLCanvasElement>();
/** Room around a piece of furniture for what sticks out of it. */
const ROOM = 8;
function furniture(id: PropId, seed: number, haze: number): HTMLCanvasElement {
  const key = `${id}|${seed}|${haze}`;
  let c = carved.get(key);
  if (c) return c;
  const prop: Prop = PROPS[id];
  const s = new Slab(
    prop.half * 2 + ROOM * 2,
    prop.tall + ROOM * 2,
    prop.half + ROOM,
    prop.tall + ROOM,
  );
  prop.draw(s, seed);
  c = s.canvas();
  const g = c.getContext('2d')!;
  // The grain of old things, then the air between them and the eye.
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.16;
  g.fillStyle = lay(g, sheetOf(T.ash, 0, 5), seed * 31, seed * 17, 300);
  g.fillRect(0, 0, c.width, c.height);
  const air = g.createLinearGradient(0, 0, 0, c.height);
  air.addColorStop(0, css(haze));
  air.addColorStop(1, '#000000');
  g.globalAlpha = 0.24;
  g.fillStyle = air;
  g.fillRect(0, 0, c.width, c.height);
  carved.set(key, c);
  return c;
}

export function drawTerrain(map: TileMap, place: GroundId, seed: number): Terrain {
  const lights: Light[] = [];
  const pools: Pool[] = [];
  const stands = furnish(map, place, seed, lights);
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.get(tx, ty) !== Tile.Hazard || map.get(tx - 1, ty) === Tile.Hazard) continue;
      let w = 1;
      while (map.get(tx + w, ty) === Tile.Hazard) w++;
      pools.push({ x: tx * TILE, y: ty * TILE + 3, w: w * TILE });
      lights.push({
        x: (tx + w / 2) * TILE,
        y: ty * TILE,
        r: 30 + w * 9,
        color: HEAVENLY.has(place) ? 0xffe890 : 0xff5a1a,
        flame: 0,
      });
    }

  const haze = AIR[place];
  const bed = layGround(map, GROUNDS[place], haze, seed);
  const img = makeCanvas(map.pxW * FINE, map.pxH * FINE);
  const g = img.getContext('2d')!;
  const wide = STRIP * TILE;
  const count = Math.ceil(map.w / STRIP);
  const done = new Array<boolean>(count).fill(false);
  let left = count;
  let near = 0;
  const strip = (i: number): void => {
    if (done[i]) return;
    done[i] = true;
    left--;
    const x = i * wide;
    // Painted apart, because shadows are laid on whatever is there already.
    const c = (sheet ??= makeCanvas(wide * FINE, map.pxH * FINE));
    if (c.height < map.pxH * FINE) c.height = map.pxH * FINE;
    const h = c.getContext('2d')!;
    h.setTransform(1, 0, 0, 1, 0, 0);
    h.clearRect(0, 0, c.width, c.height);
    h.setTransform(FINE, 0, 0, FINE, -x * FINE, 0);
    h.save();
    bed.strip(h, x, wide);
    h.restore();
    g.save();
    g.setTransform(FINE, 0, 0, FINE, 0, 0);
    g.beginPath();
    g.rect(x, 0, wide, map.pxH);
    g.clip();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    for (const p of stands) {
      const { half, tall }: Prop = PROPS[p.id];
      const reach = half + ROOM;
      if (p.x + reach < x || p.x - reach > x + wide) continue;
      const pic = furniture(p.id, p.seed, haze);
      g.save();
      g.translate(p.x, p.y + 0.5);
      g.scale(p.flip, 1);
      g.drawImage(pic, -reach, -tall - ROOM, pic.width / DENSITY, pic.height / DENSITY);
      g.restore();
    }
    g.drawImage(c, 0, 0, c.width, map.pxH * FINE, x, 0, wide, map.pxH);
    g.restore();
  };
  return {
    img,
    lights,
    pools,
    reach(x0, x1, ms = Infinity) {
      if (left === 0) return true;
      const a = Math.max(0, Math.floor(x0 / wide));
      const b = Math.min(count - 1, Math.floor(x1 / wide));
      near = Math.round((a + b) / 2);
      const end = performance.now() + ms;
      for (let i = a; i <= b; i++) {
        if (!done[i] && performance.now() > end) return false;
        strip(i);
      }
      return true;
    },
    more() {
      let best = -1;
      for (let i = 0; i < count; i++)
        if (!done[i] && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i;
      if (best >= 0) strip(best);
      return left > 0;
    },
  };
}
let sheet: HTMLCanvasElement | null = null;

/** Places on Heaven's side, where light pools instead of lava. */
const HEAVENLY = new Set<GroundId>(['throne', 'belfry', 'terraces', 'cloister']);

/** Puts things on the floors: a few together, then nothing for a while. */
function furnish(map: TileMap, place: GroundId, seed: number, lights: Light[]): Stand[] {
  const out: Stand[] = [];
  const kinds: readonly PropId[] = FURNITURE[place];
  const put = (id: PropId, x: number, y: number, n: number): void => {
    const prop: Prop = PROPS[id];
    const flip = dice(seed + n, 3) < 0.5 ? -1 : 1;
    out.push({ x, y, id, seed: seed + n, flip });
    for (const [fx, fy, size] of prop.fire ?? [])
      lights.push({
        x: x + fx * flip,
        y: y + fy,
        r: 14 + size * 38,
        color: HEAVENLY.has(place) || size < 0.5 ? 0xffd890 : 0xff7a28,
        flame: size,
      });
  };
  /** Whether a floor is wide and high enough around a column. */
  const fits = (id: PropId, tx: number, ty: number): boolean => {
    const prop: Prop = PROPS[id];
    const side = Math.ceil((prop.half - 6) / TILE);
    for (let dx = -side; dx <= side; dx++) {
      if (!map.solid(tx + dx, ty)) return false;
      for (let dy = 1; dy <= Math.ceil(prop.tall / TILE); dy++)
        if (map.get(tx + dx, ty - dy) !== Tile.Empty) return false;
    }
    return true;
  };
  if (!map.closed) {
    // A stage of the arena: a few things near its ends, and room to fight between them.
    const row = 17;
    const floor = Array.from({ length: map.w }, (_, i) => i).filter((tx) => map.solid(tx, row));
    [0.05, 0.17, 0.8, 0.94].forEach((u, i) => {
      const tx = floor[Math.round(u * (floor.length - 1))];
      put(kinds[i % kinds.length], tx * TILE + 8, row * TILE, i);
    });
    return out;
  }
  let calm = 0;
  for (let tx = 2; tx < map.w - 2; tx++) {
    if (calm-- > 0) continue;
    for (let ty = 2; ty < map.h; ty++) {
      if (!map.solid(tx, ty) || map.solid(tx, ty - 1)) continue;
      const n = tx * 13 + ty;
      const id = kinds[Math.floor(dice(seed, n) * kinds.length)];
      if (dice(seed + 9, n) > 0.55 || !fits(id, tx, ty)) continue;
      put(id, tx * TILE + 8, ty * TILE, n);
      calm = Math.ceil(PROPS[id].half / 7) + Math.floor(dice(seed + 4, n) ** 2 * 7);
      break;
    }
  }
  return out;
}

const planks = new Map<string, HTMLCanvasElement>();

/** A length of the bridge that gives way: planks tied by a rope. Its top lies three units down. */
export function plankArt(w: number, seed: number): HTMLCanvasElement {
  const key = `${w}|${seed}`;
  let el = planks.get(key);
  if (el) return el;
  const s = new Slab(w, 16, 0, 3);
  const t: Tones = T.wood;
  s.line([0, 4.5, w, 4.5], T.straw[2]);
  for (let x = 0, i = 0; x < w; x += 8, i++) {
    const h = 5 + dice(seed, i) * 3.5;
    const skew = (dice(seed, i + 9) - 0.5) * 1.4;
    s.carve(
      [x, 0, x + 7.5, 0, x + 7.3, h + skew, x + 5, h - 0.6, x + 3.4, h + 0.8, x + 0.4, h - skew],
      t,
      {
        rim: 0.7,
        lift: dice(seed, i + 4) < 0.35 ? -1 : 0,
        cast: false,
      },
    );
    s.score([x + 2.4, 1.5, x + 2.6, h - 2], t[1]);
    s.score([x + 5, 2.5, x + 5, h - 1], t[2]);
    s.line([x, 0, x + 7, 0], 0xf0d4a0);
    s.line([x, 0.5, x + 7, 0.5], t[4]);
    for (const y of [2, 3.4]) {
      s.line([x, y, x + 1.5, y - 0.5], T.straw[4]);
      s.line([x, y + 0.5, x + 1.5, y], T.straw[1]);
    }
  }
  el = s.canvas();
  planks.set(key, el);
  return el;
}
