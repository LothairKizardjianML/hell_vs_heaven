import type { Bones, Joints, Pt } from '../art/figure';
import type { Actor, Pose } from '../art/poses';
import { makeCanvas } from '../art/pixels';
import { Brush, css } from './brush';
import type { ChainSpec } from './chain';
import type { Ribbon } from './ribbon';

/** What the face shows. */
export type Mood = 'calm' | 'shut' | 'fierce' | 'hurt';

/** A piece of the body, painted once and then moved like paper on a stick. */
export interface Part {
  /** Left, top, right and bottom, in units around its joint. */
  box: readonly [number, number, number, number];
  paint(b: Brush): void;
  /** Light that surrounds it: its reach in units, its colour, its strength, and where its middle is. */
  aura?: readonly [number, number, number, number?, number?];
  /** Never scratched: cloth, light, feathers. */
  clean?: boolean;
}

export type LimbId =
  | 'thigh'
  | 'shin'
  | 'foot'
  | 'upper'
  | 'fore'
  | 'hand'
  | 'shoulder'
  | 'tasset'
  /** Long and short feathers, for those with wings. */
  | 'quill'
  | 'down';

/** Cloth and hair, which nobody poses: they follow. */
export interface Cloth {
  spec: ChainSpec;
  /** Behind everything, just behind the body, or in front of the legs. */
  layer: 'back' | 'hair' | 'front';
  /** Where it hangs from, and the way it was cut to fall: 0 is down, below 0 to the back. */
  root(j: Joints, p: Pose, on: Frames): readonly [Pt, number];
  wide(v: number): number;
  ripple?: number;
  /** `flat` asks for its outline alone, in one colour. */
  draw(r: Ribbon, flat?: number): void;
}

/** Turns points in the frame of a piece into the frame of the figure. */
export interface Frames {
  head(x: number, y: number): Pt;
  chest(x: number, y: number): Pt;
}

/** What all painted pieces of one figure share. */
export interface Look {
  ink: number;
  back: readonly [number, number];
  /** Marks of use to a square unit, and the colours of soot and of bare metal. */
  wear?: readonly [number, readonly [number, number]];
  /** Thickness of the line around it, in units. */
  line?: number;
}

export interface Doll extends Bones, Look {
  id: string;
  actor: Actor;
  limbs: Partial<Record<LimbId, Part>>;
  /** Drawn over the near shoulder only, when it is not the same as the far one. */
  chest: Part;
  hips2: Part;
  head: (mood: Mood) => Part;
  weapon?: Part;
  /** Those with a bow: the colour of its arrow. The far hand draws the string. */
  string?: number;
  cloths: readonly Cloth[];
  /** Where wings grow from, in the frame of the chest. */
  winged?: Pt;
  /** Something that hangs behind the head and turns, by some degrees a second. */
  halo?: { part: Part; at: Pt; turn: number };
}

export interface Tex {
  img: HTMLCanvasElement;
  /** The same outline, a little larger, in ink. */
  line: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Thickness of the line around the whole figure, in units. */
export const CONTOUR = 0.07;
/** Pixels to a unit that pieces are painted at. The next larger one is taken. */
const FINE = [3, 5, 8, 12, 20] as const;
export const fineFor = (k: number): number => FINE.find((f) => f >= k * 0.85) ?? FINE[4];

/** A picture in one flat colour. */
export function flatten(img: HTMLCanvasElement, color: number): HTMLCanvasElement {
  const out = makeCanvas(img.width, img.height);
  const g = out.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = css(color);
  g.fillRect(0, 0, out.width, out.height);
  return out;
}

/** Paints a piece. Far ones stand in the shadow of the body. */
export function bake(part: Part, look: Look, k: number, far: boolean): Tex {
  const thick = look.line ?? CONTOUR;
  let [x0, y0, x1, y1] = part.box;
  const [reach = 0, color = 0, alpha = 0, ax = 0, ay = 0] = part.aura ?? [];
  if (reach) {
    [x0, y0] = [Math.min(x0, ax - reach), Math.min(y0, ay - reach)];
    [x1, y1] = [Math.max(x1, ax + reach), Math.max(y1, ay + reach)];
  }
  const pad = thick + 0.6;
  const [x, y, w, h] = [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
  const img = makeCanvas(w * k, h * k);
  const g = img.getContext('2d')!;
  g.setTransform(k, 0, 0, k, -x * k, -y * k);
  const b = new Brush(g, look.back);
  part.paint(b);
  if (look.wear && !part.clean)
    b.wear(part.box, w * 31 + h * 17, Math.round(w * h * look.wear[0]), ...look.wear[1]);
  if (far) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.42;
    g.fillStyle = css(look.ink);
    g.fillRect(0, 0, img.width, img.height);
  }
  const line = makeCanvas(img.width, img.height);
  const l = line.getContext('2d')!;
  const r = thick * k;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    l.drawImage(img, Math.cos(a) * r, Math.sin(a) * r);
  }
  if (reach) {
    const light = g.createRadialGradient(ax, ay, 0, ax, ay, reach);
    light.addColorStop(0, css(color));
    light.addColorStop(1, `${css(color)}00`);
    g.setTransform(k, 0, 0, k, -x * k, -y * k);
    g.globalCompositeOperation = 'destination-over';
    g.globalAlpha = alpha;
    g.fillStyle = light;
    g.fillRect(x, y, w, h);
  }
  return { img, line: flatten(line, look.ink), x, y, w, h };
}
