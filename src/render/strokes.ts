import { dice } from '../art/paint';
import { css } from '../art/pixels';

/**
 * Strokes drawn straight onto the picture, always on its own pixels: half a unit each. Canvas arcs and
 * turned shapes would smear across them.
 */

type G = CanvasRenderingContext2D;
export const snap = (v: number): number => Math.round(v * 2) / 2;

/** A full ring, `w` thick inward from `r`. A `w` of `r` or more fills it. */
export function ring(g: G, x: number, y: number, r: number, w: number, color: number): void {
  if (r < 0.5 || w <= 0) return;
  g.fillStyle = css(color);
  const [cx, cy] = [snap(x), snap(y)];
  const inner = Math.max(0, r - w);
  for (let dy = -snap(r); dy < r; dy += 0.5) {
    const m = dy + 0.25;
    if (Math.abs(m) >= r) continue;
    const a = snap(Math.sqrt(r * r - m * m));
    const b = Math.abs(m) < inner ? snap(Math.sqrt(inner * inner - m * m)) : 0;
    if (b > 0) {
      g.fillRect(cx - a, cy + dy, Math.max(0.5, a - b), 0.5);
      g.fillRect(cx + b, cy + dy, Math.max(0.5, a - b), 0.5);
    } else g.fillRect(cx - a, cy + dy, a * 2, 0.5);
  }
}

/** Part of a ring, thin at both ends unless `blunt`. `flat` squeezes it, for rings on the ground. */
export function arc(
  g: G,
  x: number,
  y: number,
  r: number,
  from: number,
  to: number,
  w: number,
  color: number,
  { flat = 1, blunt = false } = {},
): void {
  g.fillStyle = css(color);
  const n = Math.max(2, Math.ceil(Math.abs(to - from) * r * 1.6));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = from + (to - from) * u;
    const t = blunt ? w : Math.max(0.5, snap(w * Math.sin(u * Math.PI)));
    const d = r - t / 2;
    g.fillRect(snap(x + Math.cos(a) * d - t / 2), snap(y + Math.sin(a) * d * flat - t / 2), t, t);
  }
}

/**
 * Light that falls on a spot of ground, from the sky or from `h` above it. `tones` run from its edge
 * to its heart. Its sides are uneven, and stir with `time`.
 */
export function column(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  tones: readonly number[],
  alpha: number,
  time: number,
): void {
  const step = 9;
  const beat = Math.floor(time * 12);
  tones.forEach((color, l) => {
    g.fillStyle = css(color);
    g.globalAlpha = alpha * (l ? 0.85 : 0.4);
    const k = 1 - l / tones.length;
    for (let i = 0; i * step < h; i++) {
      const up = (i * step) / h;
      // Its top comes apart instead of being cut off.
      const thin = up < 0.6 ? 1 - up * 0.24 : (1 - up) * 2.1;
      if (up > 0.6 && dice(i + beat, 712 + l) > thin + 0.35) continue;
      const half = snap(((w * k) / 2) * thin * (0.88 + dice(i + beat, 710 + l) * 0.24));
      if (half <= 0) continue;
      g.fillRect(snap(x) - half, snap(y - (i + 1) * step), half * 2, Math.min(step, h - i * step));
    }
  });
  g.globalAlpha = 1;
}

/**
 * A wedge of light from a point outward, `w` wide at its root and narrowing, cut into slices along
 * the axis it leans to, so that its edges stay crisp.
 */
export function beam(
  g: G,
  x: number,
  y: number,
  dx: number,
  dy: number,
  far: number,
  w: number,
  color: number,
  alpha: number,
  seed = 0,
): void {
  const wide = Math.abs(dx) >= Math.abs(dy);
  const along = wide ? dx : dy;
  const across = wide ? dy : dx;
  const n = Math.floor((far * Math.abs(along)) / 2);
  g.fillStyle = css(color);
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const t = (i * 2) / Math.abs(along);
    const c = across * t;
    const half = snap(((w * (1 - u * 0.8)) / Math.abs(along)) * (0.82 + 0.3 * dice(i >> 2, seed)));
    if (half < 0.5) continue;
    if (wide) g.fillRect(snap(x + dx * t), snap(y + c) - half, 2, half * 2);
    else g.fillRect(snap(x + c) - half, snap(y + dy * t), half * 2, 2);
  }
  g.globalAlpha = 1;
}

/** Danger from foes always looks like this: the space that will hurt, `k` of the way to doing so. */
export function threat(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
  blink: boolean,
): void {
  const [left, top] = [snap(x), snap(y - h)];
  g.fillStyle = '#ff2030';
  g.globalAlpha = 0.12 + 0.12 * k;
  g.fillRect(left, top, w, h);
  // It fills up from the ground, so the eye can tell how much time is left.
  g.globalAlpha = 0.24;
  g.fillRect(left, snap(y - h * k), w, snap(h * k));
  g.globalAlpha = blink ? 1 : 0.65;
  g.fillRect(left, y - 2, w, 2);
  const c = Math.min(6, w / 3, h / 3);
  for (const [cx, f] of [
    [left, 0],
    [left + w, -1],
  ]) {
    g.fillRect(cx + f * c, top, c, 1);
    g.fillRect(cx + f, top, 1, c);
  }
  g.globalAlpha = 1;
}

/** A mark on the ground that closes in on a point. */
export function closing(g: G, x: number, y: number, w: number, k: number, color: number): void {
  const half = snap((w * (1.4 - 0.4 * k)) / 2);
  g.fillStyle = css(color);
  g.globalAlpha = 0.4 + 0.5 * k;
  for (const f of [-1, 1]) {
    g.fillRect(f < 0 ? x - half : x, y - 1, half, 1);
    for (let i = 0; i < 4; i++)
      g.fillRect(snap(x + f * half - f * i) - 0.25, y - 1 - (4 - i), 0.5, 4 - i);
  }
  g.globalAlpha = 1;
}
