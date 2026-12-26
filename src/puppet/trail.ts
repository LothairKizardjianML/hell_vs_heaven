import { css, type G } from './brush';

/** What a weapon leaves in the air: a blade of light that thins out behind it. */

export type SlashTint = 'ash' | 'steel' | 'fire' | 'holy';

/** Dark to bright: the body of a sweep, its middle, and its edge. */
const TONES: Record<SlashTint, readonly [number, number, number, number]> = {
  ash: [0x3c1a24, 0x8c4438, 0xdc9c74, 0xfff2dc],
  steel: [0x4c5a80, 0x90a4cc, 0xd4e2f6, 0xffffff],
  fire: [0x7a1410, 0xdc4a18, 0xffa83c, 0xfff6cc],
  holy: [0x9a6a20, 0xe8b448, 0xffe89c, 0xffffff],
};
/** How much the inside of a cut is torn into tongues. Hell's are. */
const TORN: Record<SlashTint, number> = { ash: 0.8, steel: 0, fire: 1, holy: 0.12 };

/** A value along a row of them, from 0 to 1. */
function run(row: readonly number[], k: number): number {
  const v = Math.max(0, Math.min(1, k)) * (row.length - 1);
  const i = Math.min(row.length - 2, Math.floor(v));
  return row[i] + (row[i + 1] - row[i]) * (v - i);
}

const HEAD = [0.5, 0.84, 1, 1, 1, 1, 1, 1];
const TAIL = [0, 0.04, 0.16, 0.34, 0.52, 0.7, 0.85, 0.97];
const BODY = [0.36, 0.44, 0.4, 0.3, 0.21, 0.13, 0.07, 0.02];

/**
 * A crescent swept from one angle to another. `k` runs 0 to 1 over its life: the tail catches up with
 * the tip. Angles are in degrees, facing right. It never reaches past `r`, which is where it cuts.
 */
export function sweep(g: G, from: number, to: number, r: number, k: number, tint: SlashTint): void {
  const [head, tail, body] = [run(HEAD, k), run(TAIL, k), run(BODY, k) * r];
  const at = (t: number, d: number): [number, number] => {
    const a = ((from + (to - from) * t) * Math.PI) / 180;
    return [Math.cos(a) * d, -Math.sin(a) * d];
  };
  const n = Math.max(14, Math.ceil((Math.abs(to - from) * r) / 130));
  const tongues = Math.max(2, (Math.abs(to - from) * r * (head - tail)) / 1150);
  const tones = TONES[tint];
  tones.forEach((color, l) => {
    const deep = body * [1, 0.7, 0.4, 0.15][l];
    const edge = r - l * 0.22;
    g.beginPath();
    for (let i = 0; i <= n; i++) g.lineTo(...at(tail + ((head - tail) * i) / n, edge));
    for (let i = n * 4; i >= 0; i--) {
      const u = i / (n * 4);
      // It is widest close behind the blade, and closes on it at once.
      const w = Math.sin(Math.min(1, u ** 1.7 * 0.94 + 0.05) * Math.PI) ** 0.8 * deep;
      // Each tongue swells toward the blade and breaks off, like fire blown back.
      const lap = u * tongues + l * 0.21;
      const tongue = (1 - (lap - Math.floor(lap))) ** 1.8;
      const rag = l < 3 ? 1 - TORN[tint] * 0.62 * tongue * (1 - u * 0.55) : 1;
      g.lineTo(...at(tail + (head - tail) * u, edge - w * rag));
    }
    g.closePath();
    g.fillStyle = css(color);
    g.globalAlpha = [0.6, 0.85, 0.95, 1][l];
    g.fill();
  });
  // Fine scratches that lag behind the sweep.
  g.lineCap = 'round';
  g.strokeStyle = css(tones[k < 0.45 ? 3 : 2]);
  for (const [d, a, b, w] of [
    [0.54, 0.24, 0.72, 0.5],
    [0.66, 0.12, 0.86, 0.35],
    [0.8, 0.3, 0.8, 0.45],
  ]) {
    if (k > 0.7) break;
    g.beginPath();
    const [s, e] = [a + k * 0.3, b + k * 0.1];
    for (let i = 0; i <= 10; i++)
      g.lineTo(...at(tail + (head - tail) * (s + ((e - s) * i) / 10), r * d + i * 0.15));
    g.lineWidth = w * (1 - k);
    g.globalAlpha = 0.9 * (1 - k);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** A thrust to the right that reaches `r`. */
export function thrust(g: G, r: number, k: number, tint: SlashTint): void {
  const x0 = run([0, 3, 9, 16, 23, 29, 35], k) * (r / 40);
  const w = run([4.2, 5, 4, 2.8, 1.7, 0.9, 0.2], k);
  const tones = TONES[tint];
  tones.forEach((color, l) => {
    const q = [1, 0.72, 0.46, 0.2][l];
    const x = x0 + l * 2;
    const tip = r - l * 0.4;
    const mid = x + (tip - x) * 0.68;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(mid, -w * q * 2, tip, 0);
    g.quadraticCurveTo(mid, w * q * 2, x, 0);
    g.fillStyle = css(color);
    g.globalAlpha = [0.6, 0.85, 0.95, 1][l];
    g.fill();
  });
  // The air it pushed aside.
  g.fillStyle = css(tones[2]);
  g.globalAlpha = 0.85 * (1 - k);
  for (const f of [-1, 1]) {
    const x = x0 + (r - x0) * 0.45;
    g.beginPath();
    g.moveTo(x - 10, f * (w + 4));
    g.quadraticCurveTo(x, f * (w + 3.4), x + 8, f * (w + 1.2));
    g.quadraticCurveTo(x, f * (w + 2.4), x - 10, f * (w + 4));
    g.fill();
  }
  g.globalAlpha = 1;
}
