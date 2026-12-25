import { noise } from './noise';
import { DENSITY, Pix, dim, mix, type Ramp, type Sprite } from './pixels';
import { TILE } from '../sim/tilemap';

/** The large things that make a stage special: a balance, and a bell in its arch. */

const IRON: Ramp = [0x2a2428, 0x4c4446, 0x84786c];
const BRASS: Ramp = [0x4c3418, 0x8c6830, 0xd4b068];
const BONE: Ramp = [0x54443c, 0x94806c, 0xccb898];
const MARBLE: Ramp = [0x5a524a, 0x8c8070, 0xc0b294];

const made = new Map<string, Sprite>();
function once(key: string, make: () => Sprite): Sprite {
  let s = made.get(key);
  if (!s) made.set(key, (s = make()));
  return s;
}

/** A finished picture, held at a point given in units. */
const held = (p: Pix, ox: number, oy: number): Sprite => ({ img: p.canvas(), ox, oy, k: DENSITY });

/** An iron dish with a worn brass rim. Its top is level and `w` wide. */
export const panArt = (w: number): Sprite =>
  once(`pan${w}`, () => {
    const p = new Pix(w + 4, 24, DENSITY);
    const deep = 13;
    for (let x = 0; x < w; x += 0.5) {
      const u = (x + 0.25) / (w / 2) - 1;
      const d = 3 + deep * Math.sqrt(Math.max(0, 1 - u * u));
      for (let y = 0; y < d; y += 0.5) {
        const l = 1.5 - (y / d) * 1.7 - u * 0.35 + (noise(x / 3, y / 2, 4096, 71) - 0.5) * 1.1;
        const rib = Math.abs(((x + 8) % 16) - 8) < 0.6;
        const c = IRON[l > 0.95 ? 2 : l > 0.1 ? 1 : 0];
        p.dot(x + 2, y + 3, rib ? mix(c, 0x120c0e, 0.5) : c);
      }
    }
    for (let x = -1; x < w + 1; x += 0.5) {
      const worn = noise(x / 5, 3, 4096, 72);
      p.dot(x + 2, 2, worn > 0.7 ? BRASS[1] : BRASS[2]);
      p.dot(x + 2, 2.5, BRASS[1]);
      p.dot(x + 2, 3, BRASS[1]);
      p.dot(x + 2, 3.5, BRASS[0]);
    }
    for (let x = 8; x < w; x += 16) p.ellipse(x + 2, 4.6, 0.8, 0.8, BRASS);
    p.outline(0x0c080a);
    // Its rim is what people stand on.
    return held(p, 2, 2);
  });

/** The arm of the balance, thicker toward its middle, `half` units to either side. */
export const beamArt = (half: number): Sprite =>
  once(`beam${half}`, () => {
    const p = new Pix(half * 2 + 8, 22, DENSITY);
    const mid = half + 4;
    p.grain = 'steel';
    p.limb(mid, 11, 5, 11, 4.4, 2.2, IRON);
    p.limb(mid, 11, mid * 2 - 5, 11, 4.4, 2.2, IRON);
    for (const s of [-1, 1]) {
      for (let d = 26; d < half - 8; d += 30) p.limb(mid + s * d, 7, mid + s * d, 15, 1, 1, BRASS);
      p.ellipse(mid + s * (half - 1), 11, 4, 4, BRASS);
      p.ellipse(mid + s * (half - 1), 11, 1.6, 1.6, 0x140e10);
    }
    p.outline(0x0c080a);
    return held(p, mid, 11);
  });

/** The judge that holds the balance: a horned skull with a crown of nails. */
export const judgeArt = (): Sprite =>
  once('judge', () => {
    const p = new Pix(64, 60, DENSITY);
    const c = 32;
    p.grain = 'bone';
    for (const s of [-1, 1]) {
      p.limb(c + s * 9, 20, c + s * 21, 15, 3.6, 2.6, dim(BONE, 0.8));
      p.limb(c + s * 21, 15, c + s * 26, 3, 2.6, 0.4, dim(BONE, 0.8));
    }
    p.grain = 'steel';
    for (const x of [-8, -4, 0, 4, 8])
      p.limb(c + x, 14, c + x * 1.25, 4 + Math.abs(x) * 0.3, 1, 0.3, IRON);
    p.limb(c - 10, 15, c + 10, 15, 1.6, 1.6, BRASS);
    p.grain = 'bone';
    p.ellipse(c, 24, 11, 10, BONE);
    p.limb(c, 32, c, 38, 7, 4.6, BONE);
    for (const s of [-1, 1]) {
      p.ellipse(c + s * 4.6, 25, 3.2, 3, 0x120a0c);
      p.ellipse(c + s * 4.4, 25.4, 1.1, 1.1, 0xff8a30);
      p.dot(c + s * 4.4, 25.2, 0xffe0a0);
    }
    p.poly(
      [
        [c, 28.5],
        [c - 1.8, 32],
        [c + 1.8, 32],
      ],
      0x1c1010,
    );
    for (const x of [-5, -3, -1, 1, 3, 5]) p.line(c + x, 35, c + x, 39, 0x2c1e1a);
    p.outline(0x0c080a);
    return held(p, c, 26);
  });

/** Two links of a chain: one seen from the front, one from the side. Four units in all. */
export const linkArt = (): Sprite =>
  once('link', () => {
    const p = new Pix(5, 8, DENSITY);
    p.ring(2, 2, 1.5, 2, 0x4c4446, 0x9c8c74);
    for (let y = 3.5; y < 7.5; y += 0.5) {
      p.dot(2, y, 0x746a60);
      p.dot(2.5, y, 0x2a2428);
    }
    return held(p, 2.5, 0);
  });
/** Length of what `linkArt` draws. */
export const LINK = 6;

/** Half the width of a bell at each height, from its crown at 0 to its lip at 1. */
const profile = (v: number): number => 6.5 + 4.5 * Math.min(1, v * 3) ** 0.6 + 6 * v ** 3.2;

/** Tarnished bronze. It is held by its yoke, so that it swings from there. */
export const bellArt = (asleep: boolean): Sprite =>
  once(`bell${asleep}`, () => {
    const p = new Pix(44, 46, DENSITY);
    const c = 22;
    const [top, tall] = [8, 29];
    const metal = asleep ? dim(BRASS, 0.62) : BRASS;
    p.grain = 'steel';
    p.limb(c, 37, c, 41, 1.4, 2.6, IRON);
    for (let y = 0; y < tall; y += 0.5) {
      const v = y / tall;
      const half = profile(v);
      const band = (v > 0.2 && v < 0.25) || (v > 0.72 && v < 0.77) || v > 0.95;
      for (let x = -half; x <= half; x += 0.5) {
        const u = x / half;
        const l = 0.9 - Math.abs(u - 0.32) * 1.75 + (noise(x / 2.4, y / 4, 4096, 73) - 0.5) * 0.8;
        // Green has crept into the grooves.
        const near = Math.abs(v - 0.25) < 0.05 || Math.abs(v - 0.77) < 0.06 || u < -0.72;
        const rust = noise(x / 1.6, y / 2.6, 4096, 74) > (near ? 0.42 : 0.86);
        const base = metal[l > 0.5 ? 2 : l > -0.35 ? 1 : 0];
        const tone = band ? mix(base, l > 0 ? 0xfff0c0 : 0x201408, 0.32) : base;
        p.dot(c + x, top + y, rust && !band ? mix(tone, 0x55685c, 0.3) : tone);
      }
    }
    // A pair of wings in relief.
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        p.line(c + s * 1.5, 19 + i * 1.6, c + s * (8 - i * 1.4), 16 + i * 2.6, metal[0]);
    p.limb(c - 6, 7, c + 6, 7, 1.8, 1.8, metal);
    p.limb(c, 6, c, 2, 1.6, 1.6, IRON);
    p.outline(0x140e0a);
    return held(p, c, 2);
  });

/** A slender arch of broken stone. `h` is how high its crown stands above the ground. */
export const archArt = (half: number, h: number): Sprite =>
  once(`arch${half}|${h}`, () => {
    const p = new Pix(half * 2 + 28, h + 16, DENSITY);
    const c = half + 14;
    const foot = h + 14;
    const stone = dim(MARBLE, 0.74);
    const spring = foot - h + half * 0.8;
    p.grain = 'stone';
    for (const s of [-1, 1]) {
      const x = c + s * half;
      p.limb(x, foot - 4, x, spring, 3.6, 3, stone);
      for (let y = foot - 12; y > spring + 6; y -= 13) p.line(x - 3, y, x + 3, y, 0x342e2a);
      p.limb(x - 6, foot - 2, x + 6, foot - 2, 2, 2, stone);
      p.limb(x - 5, spring, x + 5, spring, 1.6, 1.6, BRASS);
      // A thin spire on either side. One of them has lost its point.
      p.limb(x, spring - 3, x, spring - (s < 0 ? 24 : 12), 2.6, s < 0 ? 0.3 : 1.8, stone);
    }
    for (let a = 0.04; a < 0.97; a += 0.02) {
      const at = (q: number): [number, number] => [
        c - Math.cos(q * Math.PI) * half,
        spring - Math.sin(q * Math.PI) ** 0.8 * half * 0.72,
      ];
      const [x0, y0] = at(a);
      const [x1, y1] = at(a + 0.02);
      p.limb(x0, y0, x1, y1, 2.8, 2.8, stone);
    }
    const crown = spring - half * 0.72;
    p.limb(c, crown - 3, c, crown - 9, 1.6, 0.4, BRASS);
    p.outline(0x1c1612);
    return held(p, c, foot);
  });

/** Where the bell hangs from, measured from the ground up. */
export const archHeight = (floorRow: number, bellY: number): number =>
  Math.round(floorRow * TILE - bellY + 44);
