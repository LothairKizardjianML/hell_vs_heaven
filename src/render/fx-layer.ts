import { makeCanvas } from '../art/pixels';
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

interface Live {
  id: EffectId;
  fx: Fx;
  end: number;
  grow: number;
  /** For loops that belong to something: the step they were last asked for. */
  seen: number;
}

const MAX = 36;
const W = 900;
const H = 620;
const STEP = 1 / 60;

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

/** One pair of pixel buffers serves every view. Only the part in use is cleared and copied. */
interface Surface {
  frame: Frame;
  images: [ImageData, ImageData];
  canvases: [HTMLCanvasElement, HTMLCanvasElement];
}
let surface: Surface | null = null;

function shared(): Surface {
  if (surface) return surface;
  const images: [ImageData, ImageData] = [new ImageData(W, H), new ImageData(W, H)];
  surface = {
    images,
    canvases: [makeCanvas(W, H), makeCanvas(W, H)],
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

interface Loop {
  color: HTMLCanvasElement;
  light: HTMLCanvasElement;
}
const loops = new Map<string, Loop>();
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

/** Plays pixelfx effects in a world. Positions are world pixels, one effect pixel to each. */
export class FxLayer {
  private live: Live[] = [];
  private readonly held = new Map<string, Live>();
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
    return { id, fx, end: skip + last, grow, seen: this.clock };
  }

  /** Plays an effect once. */
  play(id: EffectId, x: number, y: number, spec: FxSpec = {}): void {
    this.live.push(this.make(id, x, y, spec));
    if (this.live.length > MAX) this.live.shift();
  }

  /** Keeps a loop on something. Call it every step; the loop fades once the calls stop. */
  hold(key: string, id: EffectId, x: number, y: number, spec: FxSpec = {}): void {
    let l = this.held.get(key);
    if (!l) this.held.set(key, (l = this.make(id, x, y, spec)));
    l.seen = this.clock;
    l.fx.options.x = Math.round(x);
    l.fx.options.y = Math.round(y);
    if (spec.angle !== undefined) l.fx.options.angle = spec.angle;
    if (spec.flip !== undefined) l.fx.options.flip = spec.flip;
  }

  step(): void {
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
    this.live = this.live.filter((l) => !l.fx.done());
  }

  /** Draws what lies in a part of the world, given in world pixels. */
  draw(
    g: CanvasRenderingContext2D,
    layer: 'back' | 'front',
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const shown: Fx[] = [];
    for (const list of [this.live, this.held.values()])
      for (const { id, fx, grow } of list) {
        const { meta, drawBack } = EFFECTS[id];
        if (layer === 'back' && !drawBack) continue;
        const { x: ex = 0, y: ey = 0, angle = 0 } = fx.options;
        const [ox, oy] = meta.origin;
        const pad = 12;
        const side = Math.max(ox, meta.size[0] - ox) * grow + pad;
        let up = oy * grow + pad;
        let down = (meta.size[1] - oy) * grow + pad;
        if (angle) up = down = Math.max(side, up, down);
        const reach = angle ? up : side;
        if (ex + reach < x || ex - reach > x + w || ey + down < y || ey - up > y + h) continue;
        shown.push(fx);
        x0 = Math.min(x0, ex - reach);
        x1 = Math.max(x1, ex + reach);
        y0 = Math.min(y0, ey - up);
        y1 = Math.max(y1, ey + down);
      }
    if (!shown.length) return;
    x0 = Math.floor(Math.max(x0, x));
    y0 = Math.floor(Math.max(y0, y));
    const pw = Math.min(W, Math.ceil(Math.min(x1, x + w)) - x0);
    const ph = Math.min(H, Math.ceil(Math.min(y1, y + h)) - y0);
    if (pw <= 0 || ph <= 0) return;

    const { frame, images, canvases } = shared();
    frame.ox = x0;
    frame.oy = y0;
    frame.h = ph;
    frame.color.fill(0, 0, W * ph);
    frame.light.fill(0, 0, W * ph);
    for (const fx of shown) fx.draw(frame, layer);
    canvases.forEach((el, i) => {
      el.getContext('2d')!.putImageData(images[i], 0, 0, 0, 0, pw, ph);
      // Screen, not plain addition: a bright sky would swallow the shapes.
      g.globalCompositeOperation = i ? 'screen' : 'source-over';
      g.drawImage(el, 0, 0, pw, ph, x0, y0, pw, ph);
    });
    g.globalCompositeOperation = 'source-over';
  }
}
