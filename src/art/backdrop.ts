import { dither, fbm, noise } from './noise';
import { Pix, mix } from './pixels';
import type { Theme } from './terrain';

export interface Layer {
  img: HTMLCanvasElement;
  /** How much it follows the camera: 0 fixed to the screen, 1 fixed to the world. */
  depth: number;
  /** Pixels it drifts per second. */
  drift: number;
  y: number;
}

/** Layers repeat every W pixels and are H high. */
export const BACKDROP_W = 768;
const W = BACKDROP_W;
const H = 400;
const TAU = Math.PI * 2;

function sky(stops: number[], stars: number): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++) {
    const v = (y / H) * (stops.length - 1);
    for (let x = 0; x < W; x++) {
      const k = v + (dither(x, y) - 0.5) * 0.5;
      const i = Math.max(0, Math.min(stops.length - 1, Math.round(k)));
      p.set(x, y, stops[i]);
    }
  }
  for (let i = 0; i < stars; i++) {
    const x = Math.floor(noise(i * 7.3, 1, 4096, 5) * W);
    const y = Math.floor(noise(i * 3.7, 9, 4096, 6) * H * 0.55);
    p.set(x, y, i % 5 ? 0xffb070 : 0xfff0d0);
  }
  return p;
}

/** Height that repeats across the layer. */
const wave = (x: number, seed: number, n: number): number => fbm((x / W) * n, seed, n, seed, 5);

function ridge(
  base: number,
  amp: number,
  n: number,
  seed: number,
  sharp: number,
  body: number[],
  rim: number,
): Pix {
  const p = new Pix(W, H);
  const top: number[] = [];
  for (let x = 0; x < W; x++) top.push(base - Math.pow(wave(x, seed, n), sharp) * amp);
  for (let x = 0; x < W; x++) {
    const h = Math.round(top[x]);
    const slope = top[(x + 2) % W] - top[(x + W - 2) % W];
    for (let y = h; y < H; y++) {
      const v =
        ((y - h) / 90) * (body.length - 1) + (dither(x, y) - 0.5) * 0.7 + (slope > 1 ? 0.5 : 0);
      p.set(x, y, body[Math.max(0, Math.min(body.length - 1, Math.round(v)))]);
    }
    p.set(x, h, rim);
    if (slope < -1) p.set(x, h + 1, rim);
  }
  return p;
}

function spires(): Pix {
  const p = new Pix(W, H);
  const body = 0x22101c;
  for (let i = 0; i < 9; i++) {
    const x = Math.round((i + 0.2 + noise(i, 3, 64, 2) * 0.6) * (W / 9));
    const w = 14 + Math.round(noise(i, 7, 64, 2) * 16);
    const h = 90 + Math.round(noise(i, 11, 64, 2) * 110);
    const base = 330;
    for (let y = 0; y < h + 70; y++) {
      const k = y / h;
      const half = Math.max(0.5, Math.min(1, k * 1.9) * (w / 2) + (y % 26 < 4 && k > 0.25 ? 2 : 0));
      for (let dx = -half; dx <= half; dx++) {
        const sx = (((x + Math.round(dx)) % W) + W) % W;
        p.set(sx, base - h + y, dx > half - 2 ? 0x4a1e28 : body);
      }
    }
    for (let y = 30; y < h; y += 17) {
      if (noise(i * 5, y, 512, 4) < 0.5) continue;
      p.rect(x - 2, base - h + y, 3, 6, 0xff8a30);
      p.rect(x - 1, base - h + y + 1, 1, 4, 0xffe080);
    }
    // Horns at the crown
    p.limb(x - 3, base - h + 8, x - 8, base - h - 6, 1.6, 0.3, body);
    p.limb(x + 3, base - h + 8, x + 8, base - h - 6, 1.6, 0.3, body);
  }
  return p;
}

function darkSun(p: Pix, x: number, y: number): void {
  for (let j = -80; j <= 80; j++)
    for (let i = -80; i <= 80; i++) {
      const d = Math.hypot(i, j);
      const a = Math.atan2(j, i);
      const ray = 34 + noise((a / TAU) * 24 + 24, 2, 24, 8) * 30;
      const t = dither(x + i, y + j);
      if (d < 26) p.set(x + i, y + j, d > 24 ? 0xffe0a0 : 0x16060e);
      else if (d < ray && (d - 26) / (ray - 26) < t)
        p.set(x + i, y + j, d < 34 ? 0xffb050 : 0xe8582a);
    }
}

function sunrise(p: Pix, x: number, y: number): void {
  for (let j = -150; j <= 170; j++)
    for (let i = -190; i <= 190; i++) {
      const d = Math.hypot(i, j);
      const a = Math.atan2(j, i);
      const ray = Math.sin(a * 14) > 0.25;
      const t = dither(x + i, y + j);
      if (d < 26) p.set(x + i, y + j, d < 21 ? 0xffffff : 0xfff6cc);
      else if (d < 38 && (d - 26) / 12 < t) p.set(x + i, y + j, 0xfff0b4);
      else if (ray && d < 185 && (d - 30) / 160 < t - 0.25) p.set(x + i, y + j, 0xffeec0);
    }
}

function clouds(
  base: number,
  n: number,
  seed: number,
  size: number,
  tones: [number, number, number],
): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const bank = Math.max(0, (y - base) / 70);
      const v =
        fbm((x / W) * n, (y / W) * n * 1.7, n, seed, 5) +
        bank * 0.5 -
        Math.max(0, (base - y) / size) * 0.55;
      if (v < 0.56) continue;
      const lit = fbm((x / W) * n + 0.03, (y / W) * n * 1.7 - 0.05, n, seed, 5) + bank * 0.5;
      const k = v - lit + (dither(x, y) - 0.5) * 0.03;
      p.set(x, y, v < 0.58 ? tones[2] : k > 0.012 ? tones[2] : k < -0.012 ? tones[0] : tones[1]);
    }
  return p;
}

function isles(): Pix {
  const p = new Pix(W, H);
  for (let i = 0; i < 5; i++) {
    const x = Math.round((i + 0.3 + noise(i, 5, 64, 3) * 0.4) * (W / 5));
    const y = 130 + Math.round(noise(i, 9, 64, 3) * 110);
    const w = 34 + Math.round(noise(i, 2, 64, 3) * 30);
    for (let dx = -w; dx <= w; dx++) {
      const depth =
        Math.pow(1 - Math.abs(dx) / w, 0.7) * w * 0.8 + noise((dx + 90) / 6, i, 256, 4) * 8;
      for (let j = 0; j < depth; j++) {
        const c = j < 2 ? 0xe8f4ff : j < 4 ? 0x9cd0c8 : j < depth * 0.5 ? 0x9eb0da : 0x8498c8;
        p.set((x + dx + W) % W, y + j, c);
      }
    }
    // A small temple
    const s = Math.round(w * 0.45);
    for (let c = -s; c <= s; c += 6) p.rect(x + c, y - 16, 3, 16, 0xe4ecfc);
    p.rect(x - s - 2, y - 19, s * 2 + 7, 3, 0xf6faff);
    p.poly(
      [
        [x - s - 3, y - 19],
        [x + s + 5, y - 19],
        [x + 1, y - 28],
      ],
      0xd2def6,
    );
    p.rect(x - s - 2, y - 1, s * 2 + 7, 2, 0xc4d2f0);
    // Waterfall of light
    for (let j = 0; j < 90; j++)
      if (dither(x + w - 9, y + j) > j / 110)
        p.rect(x + Math.round(w * 0.55), y + 3 + j, 3, 1, 0xf4faff);
  }
  return p;
}

const HELL_SKY = [0x12060f, 0x1c0914, 0x2c0e1a, 0x44141e, 0x681e20, 0x963020, 0xc85424, 0xe88034];
const HEAVEN_SKY = [0x4a86dc, 0x64a0ea, 0x86bcf4, 0xa8d4fa, 0xcae6fc, 0xeaf2f6, 0xfdeccc, 0xffdca4];

function hell(): Layer[] {
  const s = sky(HELL_SKY, 70);
  darkSun(s, 470, 120);
  return [
    { img: s.canvas(), depth: 0.02, drift: 0, y: 0 },
    {
      img: clouds(60, 6, 31, 60, [0x5a1a22, 0x3c121c, 0x2a0d18]).canvas(),
      depth: 0.05,
      drift: 4,
      y: -60,
    },
    {
      img: ridge(300, 230, 7, 12, 1.5, [0x5a1c22, 0x4a1820, 0x7a2820], 0xa03c28).canvas(),
      depth: 0.12,
      drift: 0,
      y: 0,
    },
    { img: spires().canvas(), depth: 0.24, drift: 0, y: 0 },
    {
      img: ridge(350, 150, 9, 25, 1.2, [0x180a14, 0x120810, 0x0c050b], 0x4a1c24).canvas(),
      depth: 0.4,
      drift: 0,
      y: 0,
    },
  ];
}

function heaven(): Layer[] {
  const s = sky(HEAVEN_SKY, 0);
  sunrise(s, 470, 130);
  return [
    { img: s.canvas(), depth: 0.02, drift: 0, y: 0 },
    {
      img: clouds(250, 5, 41, 150, [0xffffff, 0xe6f0fe, 0xc2d8f6]).canvas(),
      depth: 0.08,
      drift: 3,
      y: 10,
    },
    { img: isles().canvas(), depth: 0.2, drift: 0, y: 0 },
    {
      img: clouds(300, 6, 57, 70, [0xffffff, 0xf0f6ff, 0xc8dcf8]).canvas(),
      depth: 0.36,
      drift: 7,
      y: 10,
    },
  ];
}

/** Hell on the left, Heaven on the right, a seam of light between them. */
function purgatory(): Layer[] {
  const a = hell();
  const b = heaven();
  const blend = (l: HTMLCanvasElement, r: HTMLCanvasElement, seam: boolean): HTMLCanvasElement => {
    const p = new Pix(W, H);
    const read = (c: HTMLCanvasElement): Uint32Array =>
      new Uint32Array(c.getContext('2d')!.getImageData(0, 0, W, H).data.buffer);
    const dl = read(l);
    const dr = read(r);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const edge = W / 2 + (noise(y / 26, 4, 4096, 2) - 0.5) * 60 + (dither(x, y) - 0.5) * 26;
        // Mirror the hell side so that its sun sits well inside the picture.
        p.d[y * W + x] = x < edge ? dl[y * W + ((x + 230) % W)] : dr[y * W + ((x + W - 90) % W)];
        const d = Math.abs(x - edge);
        if (seam && d < 9 && dither(x, y) > d / 9)
          p.set(x, y, d < 3 ? 0xffffff : mix(0xffd0f0, 0xb8a0ff, d / 9));
      }
    return p.canvas();
  };
  return [
    { img: blend(a[0].img, b[0].img, true), depth: 0.03, drift: 0, y: 0 },
    { img: blend(a[2].img, b[1].img, false), depth: 0.1, drift: 0, y: 14 },
    { img: blend(a[3].img, b[2].img, false), depth: 0.2, drift: 0, y: 16 },
  ];
}

const made: Partial<Record<Theme, Layer[]>> = {};

export function backdrop(theme: Theme): Layer[] {
  return (made[theme] ??= theme === 'hell' ? hell() : theme === 'heaven' ? heaven() : purgatory());
}

/**
 * Paints a backdrop behind a view `w` by `h`. `anchor` is where each layer starts
 * and (cx, cy) is how far the camera has moved from there.
 */
export function drawBackdrop(
  g: CanvasRenderingContext2D,
  theme: Theme,
  anchor: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  time: number,
): void {
  backdrop(theme).forEach((l, i) => {
    const x0 = -((((anchor + cx * l.depth + time * l.drift) % W) + W) % W);
    // No layer may leave a gap below, and the sky may not leave one above either.
    let y = Math.max(h - H, l.y - cy * l.depth * 0.5 - (H - h) * 0.4);
    if (i === 0) y = Math.min(0, y);
    for (let x = Math.floor(x0); x < w; x += W) g.drawImage(l.img, x, Math.floor(y));
  });
}
