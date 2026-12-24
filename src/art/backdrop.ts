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

interface Stone {
  body: number;
  /** Edge turned to the light, and edge turned away. */
  lit: number;
  dark: number;
  /** Lamps in the windows, or null for ruins nobody lives in. */
  lamp: number | null;
}

/**
 * A row of towers joined by walls and flying arches, repeating across the layer. `ruin` runs 0 to 1:
 * the share of towers that lost their roof.
 */
function citadel(base: number, n: number, seed: number, tall: number, c: Stone, ruin: number): Pix {
  const p = new Pix(W, H);
  const r = (i: number, k: number): number => noise((i % n) * 3.7 + 0.5, k * 2.3 + 0.5, 4096, seed);
  const put = (x: number, y: number, col: number): void => p.set(((x % W) + W) % W, y, col);
  const slab = (x0: number, x1: number, y0: number, y1: number): void => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y < y1; y++) put(x, y, x >= x1 - 1 ? c.lit : x <= x0 + 1 ? c.dark : c.body);
  };
  const towers = Array.from({ length: n }, (_, i) => ({
    x: Math.round((i + 0.2 + r(i, 1) * 0.6) * (W / n)),
    w: Math.round(9 + r(i, 2) * 13),
    h: Math.round(tall * (0.4 + 0.75 * Math.pow(r(i, 3), 1.4))),
    ruined: r(i, 4) < ruin,
  }));
  // Curtain walls with pointed arches, lower than either tower they join.
  towers.forEach((t, i) => {
    const u = towers[(i + 1) % n];
    const x1 = u.x + (i === n - 1 ? W : 0);
    const top = base - Math.min(t.h, u.h) * (0.35 + r(i, 5) * 0.25);
    const span = x1 - t.x;
    const arches = Math.max(1, Math.round(span / 26));
    for (let x = t.x; x < x1; x++) {
      const q = (((x - t.x) / span) * arches) % 1;
      const open = Math.pow(1 - Math.abs(q * 2 - 1), 0.55) * 26 - 6;
      const crown = (x >> 2) % 3 === 0 ? 3 : 0;
      for (let y = Math.round(top) - crown; y < H; y++) {
        const under = y - top - 9;
        if (under > 0 && under > 26 - open && under < 44 && Math.abs(q * 2 - 1) < 0.72) continue;
        put(x, y, y < top + 1 ? c.lit : c.body);
      }
    }
  });
  towers.forEach((t, i) => {
    const { x, w, h } = t;
    const top = base - h;
    slab(x - w, x + w, top, H);
    // Buttresses step in as they climb.
    slab(x - w - 4, x - w, Math.round(top + h * 0.45), H);
    slab(x + w, x + w + 4, Math.round(top + h * 0.38), H);
    if (t.ruined)
      for (let dx = -w; dx <= w; dx++) {
        const bite = Math.round(noise((x + dx) / 4, i, 4096, seed + 3) * 20);
        for (let y = top; y < top + bite; y++) p.clear((((x + dx) % W) + W) % W, y);
        put(x + dx, top + bite, c.lit);
      }
    else {
      const spire = Math.round(w * (2.2 + r(i, 6) * 2));
      for (let y = 0; y < spire; y++) {
        const half = (w + 2) * (1 - y / spire);
        for (let dx = -Math.floor(half); dx <= half; dx++)
          put(x + dx, top - y, dx > half - 2 ? c.lit : dx < 1 - half ? c.dark : c.body);
      }
      for (let y = 0; y < 7; y++) put(x, top - spire - y, c.body);
      for (const s of [-1, 1])
        for (let y = 0; y < 12; y++)
          for (let dx = 0; dx <= (12 - y) / 5; dx++)
            put(x + s * (w + 1) + dx * s, top - y, s > 0 ? c.lit : c.body);
    }
    // Tall pointed windows.
    for (let y = top + 16; y < base - 6; y += 30)
      for (const dx of w > 15 ? [-6, 5] : [0]) {
        const on = c.lamp !== null && noise(x + dx, y, 4096, seed + 9) > 0.66;
        for (let j = 0; j < 13; j++)
          for (let k = -1; k <= 1; k++)
            if (j > 1 || k === 0) put(x + dx + k, y + j, on ? c.lamp! : c.dark);
      }
  });
  return p;
}

/** Fog that thickens downward. It keeps every plane apart from the one behind it. */
function mist(top: number, full: number, color: number, most: number, seed: number): Pix {
  const p = new Pix(W, H);
  for (let x = 0; x < W; x++) {
    const lift = (fbm((x / W) * 6, 2, 6, seed, 4) - 0.5) * 70;
    for (let y = 0; y < H; y++) {
      const k = Math.max(0, Math.min(1, (y - top - lift) / (full - top)));
      if (k === 0) continue;
      const curl = fbm((x / W) * 8, (y / W) * 16, 8, seed + 5, 3);
      const a = k * most * (0.65 + 0.7 * curl);
      // Stepped, so that it reads as painted bands and not as a soft gradient.
      const step = Math.floor(a * 9 + dither(x, y) * 0.9) / 9;
      if (step > 0) p.set(x, y, color, Math.min(255, Math.round(step * 255)));
    }
  }
  return p;
}

/** The nearest plane: bare ground with blades and grave markers left standing in it. */
function graves(base: number, seed: number, body: number, rim: number): Pix {
  const p = ridge(base, 60, 7, seed, 1.1, [body, body, shadeOf(body)], rim);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(noise(i * 2.7, 3, 4096, seed) * (W - 20)) + 10;
    let y = 0;
    while (y < H - 1 && !p.filled(x, y)) y++;
    y += 3;
    const tilt = (noise(i * 1.9, 8, 4096, seed) - 0.5) * 14;
    const h = 14 + noise(i * 3.1, 5, 4096, seed) * 22;
    const at = (k: number): [number, number] => [x + tilt * k, y - h * k];
    if (i % 3) {
      p.limb(...at(0), ...at(1), 0.9, 0.7, body);
      const [cx, cy] = at(0.76);
      p.line(cx - 4, cy + tilt * 0.2, cx + 4, cy - tilt * 0.2, body);
      p.set(...at(1), rim);
    } else {
      p.limb(...at(0), ...at(0.6), 4, 3.4, body);
      p.line(x + tilt * 0.6 - 2, y - h * 0.6 - 4, x + tilt * 0.6 + 2, y - h * 0.6 - 4, rim);
    }
  }
  return p;
}

const shadeOf = (c: number): number => mix(c, 0x000000, 0.4);

function darkSun(p: Pix, x: number, y: number): void {
  for (let j = -80; j <= 80; j++)
    for (let i = -80; i <= 80; i++) {
      const d = Math.hypot(i, j);
      const a = Math.atan2(j, i);
      const ray = 34 + noise((a / TAU) * 24 + 24, 2, 24, 8) * 30;
      const t = dither(x + i, y + j);
      if (d < 26) p.set(x + i, y + j, d > 24 ? 0xfff0c8 : 0x0c080a);
      else if (d < ray && (d - 26) / (ray - 26) < t)
        p.set(x + i, y + j, d < 32 ? 0xf0c890 : 0xb0603a);
    }
}

function sunrise(p: Pix, x: number, y: number): void {
  for (let j = -150; j <= 170; j++)
    for (let i = -190; i <= 190; i++) {
      const d = Math.hypot(i, j);
      const a = Math.atan2(j, i);
      const ray = Math.sin(a * 9 + Math.sin(a * 5) * 1.3) > 0.45;
      const t = dither(x + i, y + j);
      if (d < 26) p.set(x + i, y + j, d < 22 ? 0xfffdf0 : 0xfff2c8);
      else if (d < 38 && (d - 26) / 12 < t) p.set(x + i, y + j, 0xf8e4a8);
      else if (ray && d < 185 && (d - 30) / 160 < t - 0.25) p.set(x + i, y + j, 0xf2dca4);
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
      const lost = Math.max(0, (base - y) / size) * 0.55;
      // Noise hardly ever passes 0.9, so nothing can show here.
      if (0.9 - lost < 0.56) continue;
      const v = fbm((x / W) * n, (y / W) * n * 1.7, n, seed, 5) + bank * 0.5 - lost;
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
        const c = j < 2 ? 0xe8d8a8 : j < 4 ? 0xb09c68 : j < depth * 0.5 ? 0x8c8478 : 0x746e6c;
        p.set((x + dx + W) % W, y + j, c);
      }
    }
    // A small temple
    const s = Math.round(w * 0.45);
    for (let c = -s; c <= s; c += 6) p.rect(x + c, y - 16, 3, 16, 0xd4c8ac);
    p.rect(x - s - 2, y - 19, s * 2 + 7, 3, 0xeadcb8);
    p.poly(
      [
        [x - s - 3, y - 19],
        [x + s + 5, y - 19],
        [x + 1, y - 28],
      ],
      0xb8ac94,
    );
    p.rect(x - s - 2, y - 1, s * 2 + 7, 2, 0xa89c84);
    // Waterfall of light
    for (let j = 0; j < 90; j++)
      if (dither(x + w - 9, y + j) > j / 110)
        p.rect(x + Math.round(w * 0.55), y + 3 + j, 3, 1, 0xf0e4c0);
  }
  return p;
}

const HELL_SKY = [0x141014, 0x1e161a, 0x2e2024, 0x46302e, 0x664438, 0x8c6048, 0xb08058, 0xcc9c6c];
const HEAVEN_SKY = [0x5c5a58, 0x7c7058, 0x9c8858, 0xbca05c, 0xd8b868, 0xeccc7c, 0xf6de98, 0xfaeab8];

const KEEP_FAR: Stone = { body: 0x6e4c40, lit: 0x9a6c50, dark: 0x5c3e38, lamp: null };
const KEEP: Stone = { body: 0x30222a, lit: 0x6c4638, dark: 0x20161c, lamp: 0xff9a40 };
const CITY_FAR: Stone = { body: 0xc4a868, lit: 0xf0d48c, dark: 0xac9058, lamp: null };
const CITY: Stone = { body: 0x846c44, lit: 0xe4bc68, dark: 0x64523a, lamp: 0xffe8a0 };

const still = (p: Pix, depth: number, y = 0): Layer => ({ img: p.canvas(), depth, drift: 0, y });

function hell(): Layer[] {
  const s = sky(HELL_SKY, 26);
  darkSun(s, 470, 112);
  return [
    still(s, 0.02),
    {
      img: clouds(250, 4, 31, 150, [0x5c4038, 0x48322f, 0x36282a]).canvas(),
      depth: 0.05,
      drift: 4,
      y: 0,
    },
    still(citadel(300, 11, 12, 190, KEEP_FAR, 0.4), 0.1),
    still(mist(190, 330, 0xa87458, 0.8, 71), 0.12),
    still(citadel(330, 7, 23, 170, KEEP, 0.5), 0.22),
    { img: mist(250, 390, 0x6c4438, 0.7, 73).canvas(), depth: 0.3, drift: 5, y: 0 },
    still(graves(352, 25, 0x140e12, 0x5c3c30), 0.42),
  ];
}

function heaven(): Layer[] {
  const s = sky(HEAVEN_SKY, 0);
  sunrise(s, 470, 118);
  return [
    still(s, 0.02),
    {
      img: clouds(250, 4, 41, 130, [0xf4d890, 0xe8c87c, 0xd8b46c]).canvas(),
      depth: 0.05,
      drift: 3,
      y: 0,
    },
    still(citadel(310, 9, 47, 240, CITY_FAR, 0.15), 0.1),
    still(mist(180, 340, 0xecc878, 0.85, 75), 0.12),
    still(isles(), 0.18),
    still(citadel(345, 6, 58, 170, CITY, 0.5), 0.24),
    { img: mist(260, 395, 0xe4c47c, 0.8, 77).canvas(), depth: 0.34, drift: 6, y: 0 },
  ];
}

/** Hell on the left, Heaven on the right, a seam of light between them. */
function purgatory(): Layer[] {
  const a = backdrop('hell');
  const b = backdrop('heaven');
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
          p.set(x, y, d < 3 ? 0xfff6dc : mix(0xf0c890, 0x8c7468, d / 9));
      }
    return p.canvas();
  };
  return [
    { img: blend(a[0].img, b[0].img, true), depth: 0.03, drift: 0, y: 0 },
    { img: blend(a[2].img, b[2].img, false), depth: 0.1, drift: 0, y: 10 },
    { img: blend(a[3].img, b[3].img, false), depth: 0.12, drift: 0, y: 10 },
    { img: blend(a[4].img, b[5].img, false), depth: 0.2, drift: 0, y: 14 },
    { img: blend(a[5].img, b[6].img, false), depth: 0.24, drift: 0, y: 14 },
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
