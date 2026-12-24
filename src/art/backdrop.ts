import { dither, fbm, noise } from './noise';
import { DENSITY, Pix, mix, pack } from './pixels';
import type { Theme } from './terrain';

export interface Layer {
  img: HTMLCanvasElement;
  /** How much it follows the camera: 0 fixed to the screen, 1 fixed to the world. */
  depth: number;
  /** Units it drifts per second. */
  drift: number;
  y: number;
}

/** Layers repeat every W units and are H high. */
export const BACKDROP_W = 768;
const W = BACKDROP_W;
const H = 400;
const TAU = Math.PI * 2;

/** The same in pixels. */
const D = DENSITY;
const PW = W * D;
const PH = H * D;
const page = (): Pix => new Pix(W, H, D);

/** A slow field worked out once a unit and read, smoothed, at every pixel. */
function field(f: (x: number, y: number) => number): (px: number, py: number) => number {
  const v = new Float32Array((W + 1) * (H + 1));
  for (let y = 0; y <= H; y++)
    for (let x = 0; x <= W; x++) v[y * (W + 1) + x] = f(x === W ? 0 : x, y);
  return (px, py) => {
    const x = Math.floor(px / D);
    const y = Math.floor(py / D);
    const fx = px / D - x;
    const fy = py / D - y;
    const at = y * (W + 1) + x;
    const a = v[at] + (v[at + 1] - v[at]) * fx;
    const b = v[at + W + 1] + (v[at + W + 2] - v[at + W + 1]) * fx;
    return a + (b - a) * fy;
  };
}

/** One pixel, placed in pixels. */
const mark = (p: Pix, x: number, y: number, c: number, a = 255): void => p.put(x, y, pack(c, a));

function sky(stops: number[], stars: number): Pix {
  const p = page();
  for (let y = 0; y < PH; y++) {
    const v = (y / PH) * (stops.length - 1);
    for (let x = 0; x < PW; x++) {
      const k = v + (dither(x, y) - 0.5) * 0.5;
      mark(p, x, y, stops[Math.max(0, Math.min(stops.length - 1, Math.round(k)))]);
    }
  }
  for (let i = 0; i < stars; i++) {
    const x = Math.floor(noise(i * 7.3, 1, 4096, 5) * PW);
    const y = Math.floor(noise(i * 3.7, 9, 4096, 6) * PH * 0.55);
    const c = i % 5 ? 0xffb070 : 0xfff0d0;
    mark(p, x, y, c);
    if (i % 5) continue;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      mark(p, x + dx, y + dy, 0x8c6858);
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
  const p = page();
  const top: number[] = [];
  for (let x = 0; x < PW; x++) top.push((base - Math.pow(wave(x / D, seed, n), sharp) * amp) * D);
  for (let x = 0; x < PW; x++) {
    const h = Math.round(top[x] + (noise(x / 3, 1, 4096, seed) - 0.5) * 2);
    const slope = (top[(x + 2 * D) % PW] - top[(x + PW - 2 * D) % PW]) / D;
    for (let y = Math.max(0, h); y < PH; y++) {
      const v =
        ((y - h) / (90 * D)) * (body.length - 1) +
        (dither(x, y) - 0.5) * 0.7 +
        (slope > 1 ? 0.5 : 0);
      mark(p, x, y, body[Math.max(0, Math.min(body.length - 1, Math.round(v)))]);
    }
    mark(p, x, h, rim);
    if (slope < -1) mark(p, x, h + 1, rim);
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
  const p = page();
  base *= D;
  const r = (i: number, k: number): number => noise((i % n) * 3.7 + 0.5, k * 2.3 + 0.5, 4096, seed);
  const put = (x: number, y: number, col: number): void => mark(p, ((x % PW) + PW) % PW, y, col);
  const faint = mix(c.body, c.dark, 0.55);
  const pale = mix(c.body, c.lit, 0.22);
  /** Masonry: courses, a few loose blocks, and stains that run down from the top. */
  const blocks = new Map<number, number>();
  const blockAt = (n: number, row: number): number => {
    const key = row * 4096 + n;
    let v = blocks.get(key);
    if (v === undefined) blocks.set(key, (v = noise(n, row, 4096, seed + 21)));
    return v;
  };
  /** How far stains run down in each column. */
  const stains = Array.from({ length: PW * 2 }, (_, x) =>
    noise(x / 5, 4, 4096, seed + 22) > 0.72 ? noise(x / 3, 9, 4096, seed) * 60 : 0,
  );
  const stone = (x: number, y: number, top: number): number => {
    const row = Math.floor(y / 7);
    const across = x + (row % 2) * 7;
    const block = blockAt(Math.floor(across / 14) + 64, row);
    if (y % 7 === 0 && block > 0.35) return faint;
    if (across % 14 === 0 && block > 0.55) return faint;
    if (block > 0.86) return pale;
    if (y - top < stains[(x + PW) % (PW * 2)]) return dither(x, y) > 0.4 ? faint : c.body;
    return c.body;
  };
  const slab = (x0: number, x1: number, y0: number, y1: number): void => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y < y1; y++)
        put(x, y, x >= x1 - 2 ? c.lit : x <= x0 + 2 ? c.dark : stone(x, y, y0));
  };
  const towers = Array.from({ length: n }, (_, i) => ({
    x: Math.round((i + 0.2 + r(i, 1) * 0.6) * (PW / n)),
    w: Math.round((9 + r(i, 2) * 13) * D),
    h: Math.round(tall * D * (0.4 + 0.75 * Math.pow(r(i, 3), 1.4))),
    ruined: r(i, 4) < ruin,
  }));
  // Curtain walls with pointed arches, lower than either tower they join.
  towers.forEach((t, i) => {
    const u = towers[(i + 1) % n];
    const x1 = u.x + (i === n - 1 ? PW : 0);
    const top = base - Math.min(t.h, u.h) * (0.35 + r(i, 5) * 0.25);
    const span = x1 - t.x;
    const arches = Math.max(1, Math.round(span / (26 * D)));
    for (let x = t.x; x < x1; x++) {
      const q = (((x - t.x) / span) * arches) % 1;
      const open = (Math.pow(1 - Math.abs(q * 2 - 1), 0.55) * 26 - 6) * D;
      const crown = Math.floor(x / (4 * D)) % 3 === 0 ? 3 * D : 0;
      const side = Math.abs(q * 2 - 1);
      const hollow = (y: number): boolean => {
        const under = y - top - 9 * D;
        return under > 26 * D - open && under > 0 && under < 44 * D && side < 0.72;
      };
      for (let y = Math.round(top) - crown; y < PH; y++) {
        if (hollow(y)) continue;
        // A moulding follows every arch.
        const lip = hollow(y + 2) || (side < 0.8 && side >= 0.72 && hollow(y - 2 * D));
        put(x, y, y < top - crown + 2 ? c.lit : lip ? pale : stone(x, y, top));
      }
    }
  });
  towers.forEach((t, i) => {
    const { x, w, h } = t;
    const top = base - h;
    slab(x - w, x + w, top, PH);
    // Ledges run round the tower.
    for (let y = top + 40; y < base; y += 60)
      for (let dx = -w - 1; dx <= w + 1; dx++) {
        put(x + dx, y, dx > w - 4 ? c.lit : pale);
        put(x + dx, y + 1, c.dark);
      }
    // Buttresses step in as they climb.
    slab(x - w - 4 * D, x - w, Math.round(top + h * 0.45), PH);
    slab(x + w, x + w + 4 * D, Math.round(top + h * 0.38), PH);
    if (t.ruined)
      for (let dx = -w; dx <= w; dx++) {
        const bite = Math.round(
          (noise((x + dx) / (4 * D), i, 4096, seed + 3) * 17 +
            noise((x + dx) / 2, i, 4096, seed + 4) * 3) *
            D,
        );
        for (let y = top; y < top + bite; y++) p.clear((((x + dx) % PW) + PW) % PW, y);
        put(x + dx, top + bite, c.lit);
        put(x + dx, top + bite + 1, pale);
      }
    else {
      const spire = Math.round(w * (2.2 + r(i, 6) * 2));
      for (let y = 0; y < spire; y++) {
        const half = (w + 2 * D) * (1 - y / spire);
        for (let dx = -Math.floor(half); dx <= half; dx++) {
          // Rows of slates.
          const slate = y % 5 === 0 || (dx + Math.floor(y / 5) * 3 + 600) % 6 === 0;
          put(
            x + dx,
            top - y,
            dx > half - 2 * D ? c.lit : dx < 1 - half ? c.dark : slate ? faint : c.body,
          );
        }
      }
      for (let y = 0; y < 9 * D; y++) put(x, top - spire - y, y % 6 === 3 ? c.lit : c.body);
      for (const dx of [-3, -2, -1, 1, 2, 3]) put(x + dx, top - spire - 11, c.body);
      for (const s of [-1, 1])
        for (let y = 0; y < 13 * D; y++)
          for (let dx = 0; dx <= (13 * D - y) / 5; dx++)
            put(x + s * (w + D) + dx * s, top - y, s > 0 ? c.lit : c.body);
    }
    // Tall pointed windows with tracery.
    for (let y = top + 16 * D; y < base - 6 * D; y += 30 * D)
      for (const dx of w > 15 * D ? [-6 * D, 5 * D] : [0]) {
        const on = c.lamp !== null && noise((x + dx) / D, y / D, 4096, seed + 9) > 0.66;
        for (let j = -1; j < 13 * D; j++)
          for (let k = -4; k <= 3; k++) {
            const wide = Math.min(3, Math.floor(j / 2) + 1);
            const inside = k >= -wide && k < wide && j >= 0;
            if (inside) {
              const bar = k === -1 || j === 9 || j === 17;
              put(x + dx + k, y + j, on ? (bar ? mix(c.lamp!, c.dark, 0.6) : c.lamp!) : c.dark);
            } else if (j < 5 || k === 3) put(x + dx + k, y + j, pale);
          }
        for (let k = -5; k <= 4; k++) put(x + dx + k, y + 13 * D, c.lit);
      }
  });
  return p;
}

/** Fog that thickens downward. It keeps every plane apart from the one behind it. */
function mist(top: number, full: number, color: number, most: number, seed: number): Pix {
  const p = page();
  const lift = Array.from({ length: W }, (_, x) => (fbm((x / W) * 6, 2, 6, seed, 4) - 0.5) * 70);
  const a = field((x, y) => {
    const k = Math.max(0, Math.min(1, (y - top - lift[x]) / (full - top)));
    return k && k * most * (0.65 + 0.7 * fbm((x / W) * 8, (y / W) * 16, 8, seed + 5, 3));
  });
  const from = Math.max(0, Math.floor((top - 36) * D));
  for (let y = from; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      // Stepped, so that it reads as painted bands and not as a soft gradient.
      const step = Math.floor(a(x, y) * 9 + dither(x, y) * 0.9) / 9;
      if (step > 0) mark(p, x, y, color, Math.min(255, Math.round(step * 255)));
    }
  return p;
}

/** The nearest plane: bare ground with blades and grave markers left standing in it. */
function graves(base: number, seed: number, body: number, rim: number): Pix {
  const p = ridge(base, 60, 7, seed, 1.1, [body, body, shadeOf(body)], rim);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(noise(i * 2.7, 3, 4096, seed) * (W - 20)) + 10;
    let y = 0;
    while (y < H - 1 && !p.filled(x * D, y * D)) y++;
    y += 3;
    const tilt = (noise(i * 1.9, 8, 4096, seed) - 0.5) * 14;
    const h = 14 + noise(i * 3.1, 5, 4096, seed) * 22;
    const at = (k: number): [number, number] => [x + tilt * k, y - h * k];
    if (i % 3) {
      p.limb(...at(0), ...at(1), 0.9, 0.7, body);
      const [cx, cy] = at(0.76);
      p.limb(cx - 3.4, cy + tilt * 0.2, cx + 3.4, cy - tilt * 0.2, 0.3, 0.3, body);
      p.line(x + tilt + 0.6, y - h, x + 0.8, y, rim);
      p.ellipse(...at(1.04), 0.8, 0.8, rim);
    } else {
      p.limb(...at(0), ...at(0.6), 4, 3.4, body);
      p.line(x + tilt * 0.6 - 2, y - h * 0.6 - 4, x + tilt * 0.6 + 2, y - h * 0.6 - 4, rim);
    }
  }
  return p;
}

const shadeOf = (c: number): number => mix(c, 0x000000, 0.4);

function darkSun(p: Pix, x: number, y: number): void {
  for (let j = -80 * D; j <= 80 * D; j++)
    for (let i = -80 * D; i <= 80 * D; i++) {
      const d = Math.hypot(i, j) / D;
      const a = Math.atan2(j, i);
      const ray = 34 + noise((a / TAU) * 24 + 24, 2, 24, 8) * 30;
      const t = dither(x * D + i, y * D + j);
      if (d < 26) mark(p, x * D + i, y * D + j, d > 24.8 ? 0xfff0c8 : 0x0c080a);
      else if (d < ray && (d - 26) / (ray - 26) < t)
        mark(p, x * D + i, y * D + j, d < 31 ? 0xf0c890 : 0xb0603a);
    }
}

function sunrise(p: Pix, x: number, y: number): void {
  for (let j = -150 * D; j <= 170 * D; j++)
    for (let i = -190 * D; i <= 190 * D; i++) {
      const d = Math.hypot(i, j) / D;
      if (d > 185) continue;
      const a = Math.atan2(j, i);
      const ray = Math.sin(a * 9 + Math.sin(a * 5) * 1.3) > 0.45;
      const px = x * D + i;
      const py = y * D + j;
      const t = dither(px, py);
      if (d < 26) mark(p, px, py, d < 22 ? 0xfffdf0 : 0xfff2c8);
      else if (d < 38 && (d - 26) / 12 < t) mark(p, px, py, 0xf8e4a8);
      else if (ray && (d - 30) / 160 < t - 0.25) mark(p, px, py, 0xf2dca4);
    }
}

function clouds(
  base: number,
  n: number,
  seed: number,
  size: number,
  tones: [number, number, number],
): Pix {
  const p = page();
  const bank = (y: number): number => Math.max(0, (y - base) / 70) * 0.5;
  const lost = (y: number): number => (Math.max(0, base - y) / size) * 0.55;
  // Noise hardly ever passes 0.9, so nothing can show where this much is lost.
  const none = (y: number): boolean => 0.9 - lost(y) < 0.56;
  const puff = field((x, y) =>
    none(y) ? 0 : fbm((x / W) * n, (y / W) * n * 1.7, n, seed, 6) + bank(y) - lost(y),
  );
  const light = field((x, y) =>
    none(y) ? 0 : fbm((x / W) * n + 0.03, (y / W) * n * 1.7 - 0.05, n, seed, 5) + bank(y),
  );
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const v = puff(x, y);
      if (v < 0.56) continue;
      const k = v - light(x, y) + (dither(x, y) - 0.5) * 0.03;
      mark(p, x, y, v < 0.57 ? tones[2] : k > 0.012 ? tones[2] : k < -0.012 ? tones[0] : tones[1]);
    }
  return p;
}

function isles(): Pix {
  const p = page();
  const put = (x: number, y: number, c: number): void => mark(p, ((x % PW) + PW) % PW, y, c);
  for (let i = 0; i < 5; i++) {
    const x = Math.round((i + 0.3 + noise(i, 5, 64, 3) * 0.4) * (W / 5));
    const y = 130 + Math.round(noise(i, 9, 64, 3) * 110);
    const w = 34 + Math.round(noise(i, 2, 64, 3) * 30);
    for (let dx = -w * D; dx <= w * D; dx++) {
      const u = dx / D;
      const depth =
        (Math.pow(1 - Math.abs(u) / w, 0.7) * w * 0.8 +
          noise((u + 90) / 6, i, 256, 4) * 8 +
          noise((u + 90) / 1.4, i, 256, 5) * 3) *
        D;
      for (let j = 0; j < depth; j++) {
        // Rock falls away in facets below the turf.
        const v =
          j / depth +
          (noise((dx + 400) / 9, j / 14, 4096, 24) - 0.5) * 0.7 +
          (dither(dx & 3, j) - 0.5) * 0.25;
        put(
          x * D + dx,
          y * D + j,
          j < 2 ? 0xf0e0b0 : j < 5 ? 0xb8a46c : v < 0.3 ? 0x9c9484 : v < 0.65 ? 0x868074 : 0x6c6664,
        );
      }
    }
    // A small temple: steps, fluted columns, a broken pediment.
    const s = Math.round(w * 0.45);
    p.rect(x - s - 2, y - 1, s * 2 + 7, 1, 0xb8ac8c);
    p.rect(x - s - 1, y - 2, s * 2 + 5, 1, 0xd8ccac);
    for (let c = -s; c <= s; c += 6) {
      p.rect(x + c, y - 16, 3, 14, 0xd4c8ac);
      p.line(x + c, y - 16, x + c, y - 3, 0xa89c84);
      p.line(x + c + 2.5, y - 16, x + c + 2.5, y - 3, 0xf4ead0);
      p.rect(x + c - 0.5, y - 16.5, 4, 1, 0xf0e4c4);
    }
    p.rect(x - s - 2, y - 19, s * 2 + 7, 2.5, 0xeadcb8);
    for (let c = -s; c <= s + 3; c += 2) p.dot(x + c, y - 17.6, 0xa4987c);
    p.poly(
      [
        [x - s - 3, y - 19.5],
        [x + s + 5, y - 19.5],
        [x + 1, y - 28],
      ],
      0xb8ac94,
    );
    p.line(x - s - 3, y - 19.5, x + 1, y - 28, 0xf0e4c4);
    p.line(x + 1, y - 28, x + s + 5, y - 19.5, 0xf8f0d8);
    // Waterfall of light
    for (let j = 0; j < 90 * D; j++)
      for (let k = 0; k < 3 * D; k++)
        if (dither(k, j) > j / (110 * D) + (noise(k, j / 9, 4096, 26) - 0.5) * 0.4)
          put(Math.round(x + w * 0.55) * D + k, (y + 3) * D + j, k === 2 ? 0xfff8e0 : 0xf0e4c0);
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
    const p = page();
    const read = (c: HTMLCanvasElement): Uint32Array =>
      new Uint32Array(c.getContext('2d')!.getImageData(0, 0, PW, PH).data.buffer);
    const dl = read(l);
    const dr = read(r);
    for (let y = 0; y < PH; y++) {
      const middle = PW / 2 + (noise(y / D / 26, 4, 4096, 2) - 0.5) * 60 * D;
      for (let x = 0; x < PW; x++) {
        const edge = middle + (dither(x, y) - 0.5) * 26 * D;
        // Mirror the hell side so that its sun sits well inside the picture.
        p.d[y * PW + x] =
          x < edge ? dl[y * PW + ((x + 230 * D) % PW)] : dr[y * PW + ((x + PW - 90 * D) % PW)];
        const d = Math.abs(x - edge) / D;
        if (seam && d < 9 && dither(x, y) > d / 9)
          mark(p, x, y, d < 3 ? 0xfff6dc : mix(0xf0c890, 0x8c7468, d / 9));
      }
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
    y = Math.floor(y * D) / D;
    for (let x = Math.floor(x0 * D) / D; x < w; x += W) g.drawImage(l.img, x, y, W, H);
  });
}
