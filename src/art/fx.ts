import { drawArm } from './arms';
import { crescent, lick, lump, spike } from './bursts';
import { Slab, type Tones } from './carve';
import { fire } from './light';
import { dice } from './paint';
import type { Sprite } from './pixels';
import { T } from './tones';
import type { Faction } from '../content/factions';
import { ULTIMATE } from '../content/weapons';
import type { RoomType } from '../sim/run';

/** What weapons leave in the air, and what is thrown. */

const cache = new Map<string, Sprite>();
function once(key: string, make: () => Slab): Sprite {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make().sprite()));
  return s;
}

const FIRE: Tones = [0x2a0a0c, 0x6e1812, 0xb83a14, 0xf07a24, 0xffc060, 0xfff0c8];
const HOLY: Tones = [0x3c2a10, 0x7c5a20, 0xc8983c, 0xf0cc70, 0xfbeab0, 0xfffdf0];

export type SlashTint = 'ash' | 'steel' | 'fire' | 'holy';
/** Dark to bright: the body of a sweep, its middle, and its edge. */
const SLASH: Record<SlashTint, readonly [number, number, number, number]> = {
  ash: [0x3c2228, 0x7c4038, 0xc88a68, 0xf8e4c8],
  steel: [0x54586c, 0x9498ac, 0xd4d4dc, 0xffffff],
  fire: [0x6e1812, 0xc8481a, 0xffa03c, 0xfff0c0],
  holy: [0x8a6428, 0xd8a848, 0xfbe4a0, 0xffffff],
};
const TORN: Record<SlashTint, number> = { ash: 1, steel: 0.25, fire: 1, holy: 0.15 };

/**
 * A crescent swept from one angle to another. `k` runs 0 to 1 over its life: the tail catches up with
 * the tip. Angles are in degrees, facing right. It never reaches past `r`, which is where it cuts.
 */
export function slash(from: number, to: number, r: number, k: number, tint: SlashTint): Sprite {
  const step = Math.min(6, Math.floor(k * 7));
  return once(`s${from}|${to}|${r}|${step}|${tint}`, () => {
    const s = new Slab(r * 2 + 8, r * 2 + 8, r + 4, r + 4);
    const head = Math.min(1, [0.5, 0.82, 1, 1, 1, 1, 1][step]);
    const tail = [0, 0.04, 0.16, 0.34, 0.52, 0.7, 0.84][step];
    const body = [0.4, 0.46, 0.42, 0.32, 0.22, 0.13, 0.06][step] * r;
    const torn = TORN[tint];
    const at = (t: number, d: number): [number, number] => {
      const a = ((from + (to - from) * t) * Math.PI) / 180;
      return [Math.cos(a) * d, -Math.sin(a) * d];
    };
    const n = Math.max(8, Math.ceil((Math.abs(to - from) * r) / 170));
    SLASH[tint].forEach((color, l) => {
      const deep = body * [1, 0.72, 0.42, 0.17][l];
      const out: number[] = [];
      const back: number[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const t = tail + (head - tail) * u;
        // It is widest close behind the blade, and closes on it at once.
        const w = Math.sin(Math.min(1, u ** 1.7 * 0.94 + 0.05) * Math.PI) ** 0.8 * deep;
        // Hell's cuts are ragged on the inside, like a torn cloak.
        const rag = l < 3 && i % 2 ? 1 - torn * (0.16 + 0.5 * dice(i + step, 700 + l)) : 1;
        out.push(...at(t, r - l * 0.3));
        back.unshift(...at(t, r - l * 0.3 - w * rag));
      }
      s.fill([...out, ...back], color);
    });
    // Scratches that lag behind the sweep.
    for (let i = 0; i < 4; i++) {
      const d = r * (0.5 + dice(i, 701) * 0.4);
      const [a, b] = [
        tail + (head - tail) * (0.1 + dice(i, 702) * 0.3),
        tail + (head - tail) * (0.5 + dice(i, 703) * 0.4),
      ];
      if (step > 4 || (b - a) * Math.abs(to - from) < 6) continue;
      const line: number[] = [];
      for (let q = 0; q <= 6; q++) line.push(...at(a + ((b - a) * q) / 6, d + q * 0.3));
      s.line(line, SLASH[tint][step < 3 ? 3 : 2]);
    }
    return s;
  });
}

/** A thrust to the right that reaches `r`. */
export function stab(r: number, k: number, tint: SlashTint): Sprite {
  const step = Math.min(5, Math.floor(k * 6));
  return once(`t${r}|${step}|${tint}`, () => {
    const s = new Slab(r + 10, 26, 6, 13);
    const x0 = [0, 3, 9, 16, 23, 29][step] * (r / 40);
    const w = [4.4, 5, 4, 2.8, 1.6, 0.8][step];
    SLASH[tint].forEach((color, l) => {
      const q = [1, 0.74, 0.48, 0.24][l];
      const x = x0 + l * 2;
      s.fill(
        [
          x,
          0,
          x + (r - x) * 0.62,
          -w * q,
          x + (r - x) * 0.86,
          -w * q * 0.7,
          r - l * 0.5,
          0,
          x + (r - x) * 0.86,
          w * q * 0.7,
          x + (r - x) * 0.62,
          w * q,
        ],
        color,
      );
    });
    // The air it pushed aside.
    if (step < 5)
      for (const f of [-1, 1]) {
        const x = x0 + (r - x0) * 0.4;
        s.fill([x - 7, f * (w + 3.5), x + 6, f * (w + 1.5), x + 1, f * (w + 3)], SLASH[tint][2]);
      }
    return s;
  });
}

export type ShotArt =
  | 'bolt'
  | 'ember'
  | 'orb'
  | 'lance'
  | 'arrow'
  | 'chain'
  | 'halo'
  | 'bighalo'
  | 'wave'
  | 'shock'
  | 'feather'
  | 'reaper';

const round = (rx: number, ry: number): number[] =>
  Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return [Math.cos(a) * rx, Math.sin(a) * ry];
  }).flat();

/** Shots point right and are turned to face their flight. */
export function shotArt(kind: ShotArt, side: Faction, t: number): Sprite {
  const i = ((Math.floor(t) % 4) + 4) % 4;
  const c = side === 'hell' ? FIRE : HOLY;
  if (kind === 'reaper')
    return once(`p${kind}${side}`, () => {
      const s = new Slab(80, 80, 40, 40);
      s.at(-4, 4, -45, () => drawArm(s, 'scythe', Math.min(4, ULTIMATE)));
      s.ink(0x2a0610);
      return s;
    });
  return once(`p${kind}${side}${i}`, () => {
    const s = new Slab(64, 56, 36, 28);
    const wob = [0, 1, 0, -1][i];
    switch (kind) {
      case 'bolt':
      case 'ember': {
        const r = kind === 'bolt' ? 5.4 : 4;
        [c[1], c[2], c[3], c[4], c[5]].forEach((color, l) => {
          const q = [1.1, 1, 0.8, 0.56, 0.3][l];
          for (const u of [-0.6, 0, 0.6])
            s.at(0, u * r * q, -90, () =>
              lick(s, 0, 0, r * (3 - Math.abs(u)) * q, r * 0.5 * q, wob * 2 * (u || 1), color),
            );
          lump(s, 0, 0, r * q, color, 3 + i);
        });
        break;
      }
      case 'orb':
        lump(s, 0, 0, 5.4, c[2], 2 + i);
        lump(s, 0, 0, 4.2, c[3], 5 + i);
        lump(s, 0.3, -0.3, 2.4, c[5], 8 + i);
        crescent(s, 0, 0, 7, i * 1.57, i * 1.57 + 1.8, 1.6, c[4]);
        break;
      case 'lance':
        s.fill([-24, 0, -2, -3 - wob * 0.3, 14, 0, -2, 3 + wob * 0.3], c[2]);
        s.fill([-18, 0, 2, -2, 15, 0, 2, 2], c[3]);
        s.carve([-14, -0.8, 6, -1.2, 6, 1.2, -14, 0.8], T.gilt, { as: 'ridge' });
        s.carve([4, 0, 7, -4, 18, 0, 7, 4], T.star, { as: 'ridge', top: 5, lift: 0.6 });
        s.carve([2, -4.6, 5, -5, 5.6, 5, 2.6, 4.6], T.gilt, { rim: 0.8 });
        break;
      case 'arrow':
        s.fill([-20, 0, -4, -1.6, 9, 0, -4, 1.6], c[2]);
        s.line([-12, 0, 6, 0], T.wood[4]);
        s.line([-12, 0.5, 6, 0.5], T.wood[2]);
        s.carve([4, -2.6, 11, 0, 4, 2.6, 5.4, 0], T.silver, { as: 'ridge', top: 5 });
        s.carve([-14, -2.6, -9, -2.4, -6, 0, -9, 2.4, -14, 2.6, -11, 0], T.feather, { rim: 0.8 });
        break;
      case 'chain':
        s.carve([-4, -1.6, 4, -2, 5, 2, -4, 1.6], T.iron, { rim: 1, lift: 0.6 });
        for (const f of [-1, 1])
          s.carve([3, f * 1, 6, f * 5, 2, f * 8.6, 9, f * 6, 10, f * 2, 6, 0], T.iron, {
            as: 'ridge',
            lift: 0.8,
          });
        s.carve([4, -1.6, 13, 0, 4, 1.6], T.iron, { as: 'ridge', lift: 0.8 });
        s.dots([12, 0, 9, -5.5, 9, 5.5], 0xf07a24);
        s.ink(0x0c0a0f);
        break;
      case 'halo':
      case 'bighalo': {
        const r = kind === 'halo' ? 9 : 12.5;
        const ry = r * [1, 0.72, 0.36, 0.72][i];
        s.carve(round(r, ry), T.gilt, { as: 'round', rim: 2, top: 5, lift: 0.5 });
        s.gouge(round(r - 2.6, Math.max(0.6, ry - 2.6)));
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + i * 0.2;
          s.at(Math.cos(a) * (r - 0.6), Math.sin(a) * (ry - 0.6), (a * 180) / Math.PI, () =>
            s.carve([-1, -1.4, 4 * (ry / r) + 0.6, 0, -1, 1.4], T.gilt, { as: 'ridge', top: 5 }),
          );
        }
        break;
      }
      case 'wave':
        [c[2], c[3], c[4], c[5]].forEach((color, l) => {
          const q = [1, 0.78, 0.5, 0.24][l];
          const o: number[] = [];
          const back: number[] = [];
          for (let k = 0; k <= 12; k++) {
            const u = k / 6 - 1;
            const x = 8 - u * u * 13;
            const w = 9 * (1 - u * u) ** 0.8 * q * (k % 2 ? 0.8 - 0.3 * dice(k + i, 704) : 1);
            o.push(x - l * 0.3, u * 16);
            back.unshift(x - l * 0.3 - w, u * 15);
          }
          s.fill([...o, ...back], color);
        });
        break;
      case 'shock':
        for (let k = 0; k < 5; k++) {
          const h = 9 + ((k * 2 + i) % 3) * 5;
          const x = -10 + k * 5;
          s.fill([x - 4, 8, x + 2, 6 - h, x + 4, 8], c[3]);
          s.carve([x - 3, 8, x - 1, 8 - h * 0.6, x + 2, 8 - h, x + 3, 8], T.basalt, {
            as: 'ridge',
            lift: 0.6,
          });
        }
        for (let k = 0; k < 4; k++)
          spike(
            s,
            -4 + k * 4,
            6,
            -2.2 + k * 0.4 + wob * 0.1,
            5,
            13 + dice(k + i, 705) * 7,
            0.9,
            c[4],
          );
        s.fill([-13, 8, 13, 8, 10, 6.4, -10, 6.4], c[4]);
        break;
      case 'feather':
        s.fill([-20, 0, -4, -1.4, 6, 0, -4, 1.4], c[3], 0.7);
        s.carve('-9,0.4 ~-4,-4 4,-2.6 9,0 4,2 ~-3,3 -9,0.4', T.feather, {
          rim: 1.4,
          top: 5,
          lift: 0.6,
        });
        s.line([-12, 0.5, 7, 0], T.gilt[3]);
        break;
    }
    return s;
  });
}

/** A fire of either side, in the terms the effects use: `t` counts tenths of a second. */
export const flame = (side: Faction, t: number, size: number): Sprite =>
  fire(side, size * 0.62, t / 10);

export const roomColor: Record<RoomType, number> = {
  skill: 0xc090ff,
  passive: 0xffd860,
  weapon: 0xc8d4f0,
  elite: 0xff7078,
  rest: 0xff9a50,
  shop: 0xe0b070,
  boss: 0xff4030,
};
/** Surface of a hazard pool: slow swells in flat bands, with crusts or petals drifting on it. */
export function drawPool(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  side: Faction,
  time: number,
): void {
  const c =
    side === 'hell'
      ? ['#4c0f10', '#8c2414', '#d2561c', '#ffb048', '#fff0b8']
      : ['#8a621c', '#c4943a', '#eccb70', '#fff0b0', '#ffffff'];
  g.fillStyle = c[0];
  g.fillRect(x, y + 3, w, 12);
  const wave = (u: number, k: number): number =>
    Math.round(
      (Math.sin(u * 0.11 + time * 1.5 + k) + Math.sin(u * 0.047 - time * 0.9 + k * 2)) * 1.6,
    ) / 2;
  for (let i = 0; i < w; i += 0.5) {
    const u = x + i;
    const top = y + 0.5 + wave(u, 0);
    g.fillStyle = c[1];
    g.fillRect(u, top, 0.5, 9 + wave(u, 2));
    g.fillStyle = c[2];
    g.fillRect(u, top, 0.5, 4.5 + wave(u, 1) * 1.6);
    g.fillStyle = c[3];
    g.fillRect(u, top, 0.5, 1.5 + Math.max(0, wave(u * 1.7, 4)));
    g.fillStyle = c[4];
    g.fillRect(u, top, 0.5, 0.5);
  }
  for (let i = 0; i < w / 14; i++) {
    const at = ((i * 37.7 + time * (3 + (i % 3))) % (w - 7)) + 1;
    const top = y + 0.5 + wave(x + at + 2, 0);
    g.fillStyle = side === 'hell' ? '#26232a' : '#fff8dc';
    const l = 3 + (i % 3) * 1.5;
    g.fillRect(Math.round((x + at) * 2) / 2, top - 0.5, l, 1);
    g.fillRect(Math.round((x + at + 1) * 2) / 2, top + 0.5, l - 1.5, 0.5);
  }
}
