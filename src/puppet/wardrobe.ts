import { later } from '../art/ahead';
import { bake, fineFor, flatten, type Look, type Part, type Tex } from './doll';

/** The painted pieces of one figure at one fineness. */
export class Wardrobe {
  private readonly made = new Map<string, Tex>();
  private readonly white = new Map<Tex, Map<number, HTMLCanvasElement>>();

  constructor(
    private readonly look: Look,
    private readonly find: (key: string) => Part | undefined,
    private readonly k: number,
  ) {}

  get(key: string, far: boolean): Tex | null {
    const name = far ? `${key}|far` : key;
    let t = this.made.get(name);
    if (!t) {
      const part = this.find(key);
      if (!part) return null;
      this.made.set(name, (t = bake(part, this.look, this.k, far)));
    }
    return t;
  }

  /** The picture of a piece as it is, as the line around it, or in one colour. */
  image(t: Tex, color?: number): HTMLCanvasElement {
    if (color === undefined) return t.img;
    if (color === this.look.ink) return t.line;
    let by = this.white.get(t);
    if (!by) this.white.set(t, (by = new Map()));
    let img = by.get(color);
    if (!img) by.set(color, (img = flatten(t.line, color)));
    return img;
  }
}

const all = new WeakMap<Look, Map<number, Wardrobe>>();

/** The pieces of a figure, painted for a scale of so many pixels to a unit. */
export function wardrobe<L extends Look>(
  look: L,
  scale: number,
  find: (look: L, key: string) => Part | undefined,
): Wardrobe {
  const k = fineFor(scale);
  let by = all.get(look);
  if (!by) all.set(look, (by = new Map()));
  let w = by.get(k);
  if (!w) by.set(k, (w = new Wardrobe(look, (key) => find(look, key), k)));
  return w;
}

/** Has pieces painted soon, rather than in the middle of a fight. */
export function paintSoon(w: Wardrobe, near: readonly string[], both: readonly string[]): void {
  later([
    ...near.map((key) => () => void w.get(key, false)),
    ...both.flatMap((key) => [false, true].map((far) => () => void w.get(key, far))),
  ]);
}
