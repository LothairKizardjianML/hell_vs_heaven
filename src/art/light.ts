import { Slab } from './carve';
import { dice, halo } from './paint';
import { makeCanvas, type Sprite } from './pixels';

/** A round glow for lights, laid on by adding. */
const glows = new Map<number, HTMLCanvasElement>();
export function glow(color: number): HTMLCanvasElement {
  let el = glows.get(color);
  if (!el) {
    el = makeCanvas(64, 64);
    const g = el.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const c = `${(color >> 16) & 255},${(color >> 8) & 255},${color & 255}`;
    grad.addColorStop(0, `rgba(${c},0.6)`);
    grad.addColorStop(0.35, `rgba(${c},0.22)`);
    grad.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glows.set(color, el);
  }
  return el;
}

const spots = new Map<string, HTMLCanvasElement>();
/** The light around a far lamp: a few flat rounds with torn edges, one pixel of art for one of the picture. */
export function spot(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: number,
  alpha: number,
): void {
  const key = `${r}|${color}`;
  let el = spots.get(key);
  if (!el) {
    const s = new Slab(r * 2 + 1, r * 2 + 1, r + 0.5, r + 0.5);
    halo(
      s,
      0,
      0,
      r * 0.92,
      r * 0.84,
      [
        [color, 0.62],
        [color, 0.44],
        [color, 0.3],
        [color, 0.19],
        [color, 0.1],
      ],
      r,
      0.26,
    );
    spots.set(key, (el = s.canvas()));
  }
  g.globalAlpha = alpha;
  g.drawImage(
    el,
    Math.round((x - r - 0.5) * 2) / 2,
    Math.round((y - r - 0.5) * 2) / 2,
    r * 2 + 1,
    r * 2 + 1,
  );
  g.globalAlpha = 1;
}

/** The four colours of a fire, from its smoky edge to its heart. */
export const FLAMES = {
  hell: [0x7c2010, 0xd8501c, 0xffa038, 0xfff0b0],
  heaven: [0xa87830, 0xf0b850, 0xffe490, 0xffffff],
  soul: [0x1c4058, 0x3c8cb0, 0x90dcec, 0xffffff],
  grudge: [0x5c0818, 0xb41c30, 0xff5048, 0xffd0a8],
} as const;
export type FlameId = keyof typeof FLAMES;

const FRAMES = 10;
const fires = new Map<string, Sprite[]>();

/**
 * One moment of a fire that stands on (0, 0). Tongues rise, lean and let go of their tips, each at
 * its own pace, and come back to where they were after one second.
 */
export function fire(id: FlameId, size: number, time: number): Sprite {
  const big = Math.round(size * 8) / 8 || 0.125;
  const key = `${id}${big}`;
  let list = fires.get(key);
  if (!list)
    fires.set(key, (list = Array.from({ length: FRAMES }, (_, i) => burn(id, big, i / FRAMES))));
  return list[((Math.floor(time * FRAMES) % FRAMES) + FRAMES) % FRAMES];
}

function burn(id: FlameId, size: number, t: number): Sprite {
  const [w, h] = [Math.max(6, 26 * size), Math.max(9, 36 * size)];
  const s = new Slab(w, h + 2, w / 2, h);
  const colors = FLAMES[id];
  const tongues = size < 0.4 ? 1 : 5;
  colors.forEach((c, k) => {
    const q = 1 - k * 0.24;
    for (let i = 0; i < tongues; i++) {
      const u = tongues === 1 ? 0 : (i - (tongues - 1) / 2) / ((tongues - 1) / 2);
      const phase = (t * (1 + (i % 2)) + dice(i, 5)) % 1;
      const rise = Math.sin(phase * Math.PI) * 0.5 + 0.5;
      const tall = (1 - Math.abs(u) * 0.5) * (0.56 + rise * 0.44) * h * 0.92 * q ** 1.4;
      const half = w * (tongues === 1 ? 0.34 : 0.17) * q;
      const x = u * w * 0.3 * q;
      const lean = Math.sin((t + i * 0.31) * Math.PI * 2) * w * 0.12;
      s.fill(
        [
          x - half,
          -half * 0.5,
          x - half * 0.9 + lean * 0.2,
          -tall * 0.4,
          x + lean * 0.5 - half * 0.2,
          -tall * 0.72,
          x + lean,
          -tall,
          x + lean * 0.7 + half * 0.35,
          -tall * 0.66,
          x + half * 0.95 + lean * 0.1,
          -tall * 0.36,
          x + half,
          -half * 0.4,
          x,
          half * 0.4,
        ],
        c,
      );
      // A tip that has let go.
      if (k < 2 && size >= 0.4 && phase > 0.6) {
        const y = -tall - (phase - 0.6) * h * 0.5;
        const r = (1 - phase) * 3.4 * q;
        s.fill([x + lean - r, y, x + lean, y - r * 1.6, x + lean + r, y, x + lean, y + r], c);
      }
    }
  });
  return s.sprite();
}
