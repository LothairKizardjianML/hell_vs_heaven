import { dice } from '../art/paint';
import { DENSITY, css, makeCanvas } from '../art/pixels';

/** Strokes drawn straight onto the picture, soft where light is and thin where metal would be. */

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Keeps things that stand still sharp. */
export const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/** A full ring, `w` thick inward from `r`. A `w` of `r` or more fills it. */
export function ring(g: G, x: number, y: number, r: number, w: number, color: number): void {
  if (r < 0.5 || w <= 0) return;
  const inner = Math.max(0, r - w);
  g.fillStyle = css(color);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (inner > 0) g.arc(x, y, inner, 0, TAU, true);
  g.fill();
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
  const n = Math.max(6, Math.ceil(Math.abs(to - from) * 14));
  const at = (i: number, d: number): [number, number] => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d * flat];
  };
  g.beginPath();
  for (let i = 0; i <= n; i++) g.lineTo(...at(i, r));
  for (let i = n; i >= 0; i--) {
    const t = blunt ? w : w * Math.sin((i / n) * Math.PI);
    g.lineTo(...at(i, Math.max(0, r - t)));
  }
  g.fill();
}

/** A round grain of light. */
export function mote(g: G, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** A star with four points, twice as high as it is wide. */
export function glint(g: G, x: number, y: number, r: number): void {
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r * 0.55, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r * 0.55, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}

/** An iron chain between two points. Every second link is seen from its edge. */
export function chain(g: G, x0: number, y0: number, x1: number, y1: number): void {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(long / 4.4));
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  const w = long / n;
  for (const [color, wide, up] of [
    ['#0c0b0e', 2, 0],
    ['#5c5a66', 1.1, 0],
    ['#b4b2bc', 0.4, -0.35],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = wide;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w;
      if (i % 2) {
        g.moveTo(x - w * 0.62, up);
        g.lineTo(x + w * 0.62, up);
      } else {
        g.moveTo(x + w * 0.68, up);
        g.ellipse(x, up, w * 0.68, 1.5, 0, 0, TAU);
      }
    }
    g.stroke();
  }
  g.restore();
}

const shafts = new Map<number, HTMLCanvasElement>();
/** Light seen from the side: full in the middle, nothing at both sides, fading at the top. */
function shaft(color: number): HTMLCanvasElement {
  let c = shafts.get(color);
  if (c) return c;
  c = makeCanvas(48, 96);
  const g = c.getContext('2d')!;
  const across = g.createLinearGradient(0, 0, 48, 0);
  for (const [u, a] of [
    [0, 0],
    [0.24, 0.3],
    [0.5, 1],
    [0.76, 0.3],
    [1, 0],
  ])
    across.addColorStop(u, css(color, a));
  g.fillStyle = across;
  g.fillRect(0, 0, 48, 96);
  g.globalCompositeOperation = 'destination-in';
  const up = g.createLinearGradient(0, 0, 0, 96);
  up.addColorStop(0, '#0000');
  up.addColorStop(0.45, '#000b');
  up.addColorStop(1, '#000');
  g.fillStyle = up;
  g.fillRect(0, 0, 48, 96);
  if (shafts.size > 80) shafts.clear();
  shafts.set(color, c);
  return c;
}

/**
 * Light that falls on a spot of ground, from the sky or from `h` above it. `tones` run from its edge
 * to its heart. It stirs with `time`.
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
  if (w <= 0 || h <= 0) return;
  tones.forEach((color, l) => {
    const k = (1 - l / tones.length) * (1 + 0.08 * Math.sin(time * (5 + l * 2.3) + x + l));
    g.globalAlpha = Math.min(1, alpha * (l ? 1 : 0.7));
    const wide = w * k * 1.7;
    const tall = h * (1 - l * 0.06);
    g.drawImage(shaft(color), x - wide / 2, y - tall, wide, tall);
  });
  g.globalAlpha = 1;
}

/** A wedge of light from a point outward, `w` wide at its root and narrowing, that thins out. */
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
  if (far <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(dy, dx));
  const fade = g.createLinearGradient(0, 0, far, 0);
  fade.addColorStop(0, css(color));
  fade.addColorStop(0.5, css(color, 0.7));
  fade.addColorStop(1, css(color, 0));
  g.fillStyle = fade;
  for (const [q, a] of [
    [1.25, 0.35],
    [0.85, 0.55],
    [0.42, 0.8],
  ]) {
    const wave = 0.92 + 0.16 * dice(seed, Math.round(q * 9));
    g.globalAlpha = Math.min(1, alpha * a);
    g.beginPath();
    g.moveTo(0, -w * q * wave);
    g.lineTo(far, -w * 0.2 * q);
    g.lineTo(far, w * 0.2 * q);
    g.lineTo(0, w * q * wave);
    g.fill();
  }
  g.restore();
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
  const up = g.createLinearGradient(0, top, 0, y);
  up.addColorStop(0, '#ff203018');
  up.addColorStop(1, '#ff203070');
  g.fillStyle = up;
  g.globalAlpha = 0.45 + 0.3 * k;
  g.fillRect(left, top, w, h);
  // It fills up from the ground, so the eye can tell how much time is left.
  g.fillStyle = '#ff2030';
  g.globalAlpha = 0.24;
  g.fillRect(left, snap(y - h * k), w, snap(h * k));
  g.globalAlpha = blink ? 1 : 0.65;
  g.fillRect(left, y - 1, w, 1);
  const c = Math.min(6, w / 3, h / 3);
  for (const [cx, f] of [
    [left, 0],
    [left + w, -1],
  ]) {
    g.fillRect(cx + f * c, top, c, 0.5);
    g.fillRect(cx + f * 0.5, top, 0.5, c);
  }
  g.globalAlpha = 1;
}

/** A mark on the ground that closes in on a point. */
export function closing(g: G, x: number, y: number, w: number, k: number, color: number): void {
  const half = (w * (1.4 - 0.4 * k)) / 2;
  g.fillStyle = css(color);
  g.globalAlpha = 0.4 + 0.5 * k;
  for (const f of [-1, 1]) {
    g.beginPath();
    g.moveTo(x, y - 0.6);
    g.lineTo(x + f * half, y - 1);
    g.lineTo(x + f * (half + 0.6), y - 6);
    g.lineTo(x + f * (half - 2.4), y - 0.4);
    g.lineTo(x, y);
    g.fill();
  }
  g.globalAlpha = 1;
}
