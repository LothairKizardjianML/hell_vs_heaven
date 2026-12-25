import {
  BURSTS,
  burst,
  burstLight,
  isBurst,
  type Asked,
  type BurstId,
  type Effect,
} from '../art/bursts';
import type { Tones } from '../art/carve';
import { glow } from '../art/light';
import { makeCanvas, paste } from '../art/pixels';
import {
  EFFECTS,
  createFx,
  type EffectId,
  type Frame,
  type Fx,
  type FxOptions,
} from '../vendor/pixelfx/index.js';

/** Ramps from docs/ART_DIRECTION.md, dark to bright. */
export const RAMP = {
  ember: ['#2a0a0c', '#6e1812', '#b83a14', '#f07a24', '#ffc060', '#fff0c8'],
  grace: ['#3c2a10', '#7c5a20', '#c8983c', '#f0cc70', '#fbeab0', '#fffdf0'],
  moon: ['#141c30', '#2c4468', '#5c84ac', '#9cc0d8', '#d4e8f0', '#ffffff'],
  soul: ['#141a30', '#30466c', '#6484ac', '#a0c0dc', '#dcecf6', '#ffffff'],
  steel: ['#30262a', '#6a4a3c', '#b8804c', '#ecbc7c', '#faead0', '#ffffff'],
  ash: ['#18141a', '#2c262c', '#4a4246', '#746a6a', '#a49a94'],
  mist: ['#4c4a58', '#74727e', '#a4a0a0', '#d0c8b8', '#f0e8d4', '#fffcf0'],
  blood: ['#2a0610', '#5c0c1c', '#a01c28', '#e04038', '#ff9080', '#ffe0d0'],
} as const;
export type RampId = keyof typeof RAMP;

export interface FxSpec {
  ramp?: RampId;
  flip?: boolean;
  /** Radians. */
  angle?: number;
  light?: number;
  /** Settings of single effects: contact height above the floor, size, radius and so on. */
  height?: number;
  size?: number;
  radius?: number;
  reach?: number;
  /** Seconds of its opening to leave out. */
  skip?: number;
  /** Seconds after which it fades, for effects that linger longer than a fight allows. */
  last?: number;
  /** Room it may need around its usual size, as a factor. */
  grow?: number;
}

/** What an effect looked like when it was last worked out. */
interface Pic {
  color: HTMLCanvasElement;
  light: HTMLCanvasElement;
}

interface Live {
  id: EffectId;
  fx: Fx;
  end: number;
  grow: number;
  /** For loops that belong to something: the step they were last asked for. */
  seen: number;
  /** The step its pictures date from. Negative while it has none. */
  drawn: number;
  /** Where its position lies in the pictures. */
  ox: number;
  oy: number;
  back: Pic | null;
  front: Pic | null;
}

/** An effect of our own: a row of finished pictures. */
interface Drawn {
  id: BurstId;
  x: number;
  y: number;
  flip: boolean;
  light: number;
  age: number;
  seen: number;
  ask: Asked;
}

const tones = new Map<RampId, Tones>();
/** A ramp as numbers. Short ones repeat their brightest step. */
export function tonesOf(id: RampId): Tones {
  let t = tones.get(id);
  if (!t) {
    const list = RAMP[id].map((c) => parseInt(c.slice(1), 16));
    while (list.length < 6) list.push(list[list.length - 1]);
    tones.set(id, (t = list as unknown as Tones));
  }
  return t;
}

/** Colours of effects that were asked for without any. */
const PLAIN: Partial<Record<BurstId, RampId>> = {
  bluntHit: 'steel',
  parry: 'steel',
  poof: 'mist',
  stunned: 'steel',
  divineShield: 'moon',
};

const drawn = (id: BurstId, x: number, y: number, spec: FxSpec, v: number): Drawn => {
  const ramp = spec.ramp ?? PLAIN[id] ?? 'steel';
  const { size, radius, height, reach, angle = 0, flip = false, light = 1 } = spec;
  const ask = { c: tonesOf(ramp), ramp, v, size, radius, height, reach, angle };
  return { id, x, y, flip, light, age: 0, seen: 0, ask };
};

/** What a fight needs at any moment, so that the first blow does not cost a frame. */
const COMMON: readonly (readonly [BurstId, FxSpec])[] = [
  ['hitSpark', { ramp: 'steel' }],
  ['bluntHit', {}],
  ['hitSpark', { ramp: 'ember' }],
  ['hitSpark', { ramp: 'grace' }],
  ['parry', {}],
  ['critHit', { ramp: 'steel' }],
  ['heavyLanding', { ramp: 'ash' }],
  ['poof', { ramp: 'ash' }],
  ['poof', {}],
  ['collectBurst', { ramp: 'ember' }],
  ['collectBurst', { ramp: 'grace' }],
  ['manaBurst', { ramp: 'grace' }],
  ['manaBurst', { ramp: 'ember' }],
  ['smallExplosion', { ramp: 'ember' }],
  ['critHit', { ramp: 'ember' }],
  ['critHit', { ramp: 'grace' }],
];
let warm = 0;
const POINTS = COMMON.flatMap(([id, spec]) =>
  [0, 1].flatMap((v) =>
    Array.from({ length: BURSTS[id].frames }, (_, i) => [id, spec, v, i] as const),
  ),
);
/** Makes the next few pictures ahead of time. */
function warmUp(ms: number): void {
  for (
    const end = performance.now() + ms;
    warm < POINTS.length && performance.now() < end;
    warm++
  ) {
    const [id, spec, v, i] = POINTS[warm];
    burst(id, i, drawn(id, 0, 0, spec, v).ask);
  }
}

const MAX = 36;
const W = 900;
const H = 620;
const STEP = 1 / 60;
/** Steps between two pictures of one effect: working one out can take a third of a frame. */
const EVERY = 2;
/** Milliseconds of a frame to spend on that. Effects still waiting keep their last picture. */
const BUDGET = 4;

/** Nobody stands inside these effects, so the ones that trace a body get an empty one. */
const NOBODY = {
  w: 24,
  h: 38,
  x: -12,
  y: -38,
  mask: { w: 24, h: 38, data: new Uint8Array(24 * 38) },
  pixels: new Uint32Array(24 * 38),
  head: [0, -38],
  chest: [0, -26],
};

/** One pair of pixel buffers serves every effect. Only the part in use is cleared and copied. */
interface Surface {
  frame: Frame;
  images: [ImageData, ImageData];
}
let surface: Surface | null = null;

function shared(): Surface {
  if (surface) return surface;
  const images: [ImageData, ImageData] = [new ImageData(W, H), new ImageData(W, H)];
  surface = {
    images,
    frame: {
      w: W,
      h: H,
      ox: 0,
      oy: 0,
      color: new Uint32Array(images[0].data.buffer),
      light: new Uint32Array(images[1].data.buffer),
    },
  };
  return surface;
}

/** Pictures of effects that are over, by size, ready to be used again. */
const spare = new Map<string, Pic[]>();

function takePic(w: number, h: number): Pic {
  return spare.get(`${w}x${h}`)?.pop() ?? { color: makeCanvas(w, h), light: makeCanvas(w, h) };
}

function givePic(p: Pic | null): void {
  if (!p) return;
  const key = `${p.color.width}x${p.color.height}`;
  const pile = spare.get(key);
  if (!pile) spare.set(key, [p]);
  else if (pile.length < 6) pile.push(p);
}

function release(l: Live): void {
  givePic(l.back);
  givePic(l.front);
  l.back = l.front = null;
}

/** Works out one layer of an effect, with (x, y) at the top left. */
function paint(fx: Fx, layer: 'back' | 'front', old: Pic | null, box: number[]): Pic {
  const [x, y, w, h] = box;
  let pic = old;
  if (!pic || pic.color.width !== w || pic.color.height !== h) {
    givePic(pic);
    pic = takePic(w, h);
  }
  const { frame, images } = shared();
  Object.assign(frame, { ox: x, oy: y, h });
  frame.color.fill(0, 0, W * h);
  frame.light.fill(0, 0, W * h);
  fx.draw(frame, layer);
  pic.color.getContext('2d')!.putImageData(images[0], 0, 0, 0, 0, w, h);
  pic.light.getContext('2d')!.putImageData(images[1], 0, 0, 0, 0, w, h);
  return pic;
}

const loops = new Map<string, Pic>();
const LOOP_FPS = 12;

/** Draws a loop that belongs to the scenery. Its frames are made once, on first use. */
export function drawLoop(
  g: CanvasRenderingContext2D,
  id: EffectId,
  time: number,
  x: number,
  y: number,
  glow = 1,
): void {
  const { meta } = EFFECTS[id];
  const [w, h] = meta.size;
  const n = Math.round(meta.duration * LOOP_FPS);
  const i = ((Math.floor(time * LOOP_FPS) % n) + n) % n;
  const key = id + i;
  let l = loops.get(key);
  if (!l) {
    const fx = createFx(EFFECTS[id], { x: meta.origin[0], y: meta.origin[1] });
    fx.update(i / LOOP_FPS);
    const { frame, images } = shared();
    Object.assign(frame, { ox: 0, oy: 0, h });
    frame.color.fill(0, 0, W * h);
    frame.light.fill(0, 0, W * h);
    fx.draw(frame);
    const [color, light] = images.map((img) => {
      const el = makeCanvas(w, h);
      el.getContext('2d')!.putImageData(img, 0, 0, 0, 0, w, h);
      return el;
    });
    loops.set(key, (l = { color, light }));
  }
  const left = Math.round(x) - meta.origin[0];
  const top = Math.round(y) - meta.origin[1];
  g.drawImage(l.color, left, top);
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = glow;
  g.drawImage(l.light, left, top);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/**
 * Plays effects in a world. Those in `BURSTS` are our own, drawn in the pixels of everything else.
 * Any other name is taken from pixelfx, at one of its pixels to a unit. `skip`, `last` and `grow` only
 * matter to those.
 */
export class FxLayer {
  private live: Live[] = [];
  private readonly held = new Map<string, Live>();
  private own: Drawn[] = [];
  private readonly loops = new Map<string, Drawn>();
  /** The effects in sight. */
  private shown: Live[] = [];
  private clock = 0;
  private seed = 1;

  /** `glow` scales the light every effect gives off. */
  constructor(private readonly glow = 1) {}

  private make(id: EffectId, x: number, y: number, spec: FxSpec): Live {
    const { ramp, skip = 0, last = Infinity, grow = 1, light = 1, ...rest } = spec;
    const options: FxOptions = {
      seed: (this.seed = (this.seed * 16807) % 2147483647) % 9973,
      actor: NOBODY,
      ...rest,
      light: light * this.glow,
      x: Math.round(x),
      y: Math.round(y),
    };
    if (ramp) options.palette = RAMP[ramp];
    const fx = createFx(EFFECTS[id], options);
    for (let t = 0; t < skip; t += STEP) fx.update(STEP);
    const end = skip + last;
    const none = { drawn: -1, ox: 0, oy: 0, back: null, front: null };
    return { id, fx, end, grow, seen: this.clock, ...none };
  }

  /** Plays an effect once. */
  play(id: EffectId, x: number, y: number, spec: FxSpec = {}): void {
    if (isBurst(id)) {
      this.own.push(drawn(id, x, y, spec, (this.seed = (this.seed * 16807) % 2147483647) % 2));
      if (this.own.length > MAX * 2) this.own.shift();
      return;
    }
    this.live.push(this.make(id, x, y, spec));
    if (this.live.length > MAX) release(this.live.shift()!);
  }

  /** Keeps a loop on something. Call it every step; the loop fades once the calls stop. */
  hold(key: string, id: EffectId, x: number, y: number, spec: FxSpec = {}): void {
    if (isBurst(id)) {
      const age = this.loops.get(key)?.age ?? 0;
      this.loops.set(key, { ...drawn(id, x, y, spec, 0), age, seen: this.clock });
      return;
    }
    let l = this.held.get(key);
    if (!l) this.held.set(key, (l = this.make(id, x, y, spec)));
    l.seen = this.clock;
    l.fx.options.x = Math.round(x);
    l.fx.options.y = Math.round(y);
    if (spec.angle !== undefined) l.fx.options.angle = spec.angle;
    if (spec.flip !== undefined) l.fx.options.flip = spec.flip;
  }

  step(): void {
    warmUp(1.2);
    for (const [key, l] of this.loops)
      if (l.seen < this.clock) this.loops.delete(key);
      else l.age++;
    for (const l of this.own) l.age++;
    this.own = this.own.filter((l) => l.age < BURSTS[l.id].frames * BURSTS[l.id].hold);
    for (const [key, l] of this.held)
      if (l.seen < this.clock) {
        l.fx.stop();
        this.held.delete(key);
        this.live.push(l);
      } else l.fx.update(STEP);
    this.clock++;
    for (const l of this.live) {
      l.fx.update(STEP);
      if (l.fx.t > l.end) l.fx.stop();
    }
    this.live = this.live.filter((l) => {
      const over = l.fx.done();
      if (over) release(l);
      return !over;
    });
  }

  /**
   * Brings the pictures up to date of what lies in a part of the world, given in world pixels.
   * Call it once a frame, before drawing.
   */
  prepare(x: number, y: number, w: number, h: number): void {
    this.shown = [];
    const due: { l: Live; box: number[] }[] = [];
    for (const list of [this.live, this.held.values()])
      for (const l of list) {
        const { meta } = EFFECTS[l.id];
        const { x: ex = 0, y: ey = 0, angle = 0 } = l.fx.options;
        const [ox, oy] = meta.origin;
        const pad = 12;
        let side = Math.max(ox, meta.size[0] - ox) * l.grow + pad;
        let up = oy * l.grow + pad;
        let down = (meta.size[1] - oy) * l.grow + pad;
        if (angle) side = up = down = Math.max(side, up, down);
        if (ex + side < x || ex - side > x + w || ey + down < y || ey - up > y + h) continue;
        this.shown.push(l);
        if (l.drawn >= 0 && this.clock - l.drawn < EVERY) continue;
        side = Math.ceil(side);
        up = Math.ceil(up);
        const box = [ex - side, ey - up, Math.min(W, side * 2), Math.min(H, up + Math.ceil(down))];
        due.push({ l, box });
      }
    // New ones first, then whichever has waited longest.
    due.sort((a, b) => a.l.drawn - b.l.drawn);
    const end = performance.now() + BUDGET;
    for (const { l, box } of due) {
      const { x: ex = 0, y: ey = 0 } = l.fx.options;
      if (EFFECTS[l.id].drawBack) l.back = paint(l.fx, 'back', l.back, box);
      l.front = paint(l.fx, 'front', l.front, box);
      l.ox = ex - box[0];
      l.oy = ey - box[1];
      l.drawn = this.clock;
      if (performance.now() > end) break;
    }
  }

  draw(g: CanvasRenderingContext2D, layer: 'back' | 'front'): void {
    this.drawOwn(g, layer);
    for (const part of ['color', 'light'] as const) {
      // Screen, not plain addition: a bright sky would swallow the shapes.
      g.globalCompositeOperation = part === 'light' ? 'screen' : 'source-over';
      for (const l of this.shown) {
        const pic = l[layer];
        const { x = 0, y = 0 } = l.fx.options;
        if (pic) g.drawImage(pic[part], x - l.ox, y - l.oy);
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  private drawOwn(g: CanvasRenderingContext2D, layer: 'back' | 'front'): void {
    for (const list of [this.own, this.loops.values()])
      for (const l of list) {
        const e: Effect = BURSTS[l.id];
        if ((layer === 'back') !== (e.back ?? false)) continue;
        const i = Math.floor(l.age / e.hold) % e.frames;
        const x = Math.round(l.x * 2) / 2;
        const y = Math.round((l.y - (e.above ? (l.ask.height ?? 0) : 0)) * 2) / 2;
        const shine = burstLight(l.id, i, l.ask);
        if (shine) {
          const [dy, r, a] = shine;
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = Math.max(0, Math.min(1, a * l.light * this.glow));
          g.drawImage(glow(l.ask.c[3]), x - r, y + dy - r, r * 2, r * 2);
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
        }
        const s = burst(l.id, i, l.ask);
        if (!l.flip) paste(g, s, x, y);
        else {
          g.save();
          g.translate(x, y);
          g.scale(-1, 1);
          paste(g, s);
          g.restore();
        }
      }
  }
}
