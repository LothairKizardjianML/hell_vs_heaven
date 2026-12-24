import { dither, noise } from './noise';
import { Pix, sprite, type Ramp, type Sprite } from './pixels';
import type { Faction } from '../content/factions';
import type { RoomType } from '../sim/run';

const cache = new Map<string, Sprite>();
function once(key: string, make: () => Sprite): Sprite {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make()));
  return s;
}

const FIRE: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
const HOLY: Ramp = [0xe8a830, 0xffe890, 0xffffff];

export type SlashTint = 'plain' | 'fire' | 'holy';
const SLASH: Record<SlashTint, [number, number, number]> = {
  plain: [0xffffff, 0xd8dcf4, 0x8c90b8],
  fire: [0xfff0b0, 0xff8a30, 0xb8281c],
  holy: [0xffffff, 0xfff0a0, 0xe0a030],
};

/**
 * A crescent swept from one angle to another. `k` runs 0 to 1 over its life: the
 * tail catches up with the tip. Angles are in degrees, facing right.
 */
export function slash(from: number, to: number, r: number, k: number, tint: SlashTint): Sprite {
  const step = Math.min(5, Math.floor(k * 6));
  return once(`s${from}|${to}|${r}|${step}|${tint}`, () => {
    const size = Math.ceil(r) + 4;
    const p = new Pix(size * 2, size * 2);
    const head = Math.min(1, 0.45 + step * 0.22);
    const tail = Math.max(0, step * 0.2 - 0.25);
    const [hot, mid, low] = SLASH[tint];
    for (let y = 0; y < size * 2; y++)
      for (let x = 0; x < size * 2; x++) {
        const dx = x - size;
        const dy = size - y;
        const d = Math.hypot(dx, dy);
        if (d > r || d < r * 0.35) continue;
        let a = (Math.atan2(dy, dx) * 180) / Math.PI;
        const lo = Math.min(from, to);
        while (a < lo) a += 360;
        while (a >= lo + 360) a -= 360;
        const t = (a - from) / (to - from);
        if (t < tail || t > head) continue;
        const along = (t - tail) / Math.max(0.01, head - tail);
        const width =
          r * 0.44 * Math.sin(Math.min(1, along * 1.02) * Math.PI * 0.62) * (1 - step * 0.1);
        const inside = r - d;
        if (inside > width) continue;
        const q = inside / Math.max(1, width);
        if (step > 3 && dither(x, y) < (step - 3) * 0.3) continue;
        p.set(x, y, q < 0.3 ? hot : q < 0.65 ? mid : low);
      }
    return sprite(p, size, size);
  });
}

export function stab(r: number, k: number, tint: SlashTint): Sprite {
  const step = Math.min(4, Math.floor(k * 5));
  return once(`t${r}|${step}|${tint}`, () => {
    const p = new Pix(Math.ceil(r) + 14, 20);
    const [hot, mid, low] = SLASH[tint];
    const x0 = 4 + step * r * 0.16;
    p.limb(x0, 10, r - 2, 10, 0.6, 4 - step * 0.7, low);
    p.limb(x0 + 4, 10, r - 1, 10, 0.5, 2.8 - step * 0.5, mid);
    p.limb(x0 + 8, 10, r, 10, 0.3, 1.6 - step * 0.3, hot);
    return sprite(p, 0, 10);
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
  | 'feather';

/** Shots point right and are turned to face their flight. */
export function shotArt(kind: ShotArt, side: Faction, t: number): Sprite {
  const i = Math.floor(t) % 4;
  return once(`p${kind}${side}${i}`, () => {
    const hot = side === 'hell' ? FIRE : HOLY;
    const p = new Pix(48, 40);
    const x = 26;
    const y = 20;
    const wob = [0, 1.2, 0, -1.2][i];
    switch (kind) {
      case 'bolt':
      case 'ember': {
        const r = kind === 'bolt' ? 5.4 : 4;
        p.limb(x, y, x - r * 3, y + wob, r * 0.9, 0.4, hot[0]);
        p.limb(x, y, x - r * 2.2, y - wob, r * 0.8, 0.4, hot[1]);
        p.ellipse(x, y, r, r, hot);
        p.ellipse(x + 1, y - 0.5, r * 0.5, r * 0.5, 0xffffff);
        break;
      }
      case 'orb':
        p.ellipse(x, y, 5, 5, hot[0]);
        p.ellipse(x, y, 3.8 + (i % 2) * 0.4, 3.8, hot[1]);
        p.ellipse(x, y, 2, 2, hot[2]);
        break;
      case 'lance':
        p.limb(x - 22, y, x + 8, y, 0.4, 2.6, hot[1]);
        p.limb(x - 14, y, x + 12, y, 0.4, 1.5, 0xffffff);
        p.limb(x + 8, y, x + 17, y, 2.6, 0.3, hot[2]);
        p.limb(x + 4, y - 5, x + 7, y + 5, 0.7, 0.7, hot[0]);
        break;
      case 'arrow':
        p.line(x - 10, y, x + 5, y, 0xfff0b0);
        p.poly(
          [
            [x + 4, y - 3],
            [x + 10, y],
            [x + 4, y + 3],
          ],
          hot,
        );
        p.line(x - 12, y - 2, x - 8, y, 0xffffff);
        p.line(x - 12, y + 2, x - 8, y, 0xffffff);
        break;
      case 'chain':
        p.limb(x - 2, y, x + 6, y, 1.6, 1.4, [0x5a5f7a, 0x9aa3c0, 0xe6ecff]);
        p.limb(x + 6, y, x + 3, y - 6, 1.4, 0.4, [0x5a5f7a, 0x9aa3c0, 0xe6ecff]);
        p.limb(x + 6, y, x + 3, y + 6, 1.4, 0.4, [0x5a5f7a, 0x9aa3c0, 0xe6ecff]);
        p.limb(x + 5, y, x + 10, y, 1.2, 0.3, [0xc02a10, 0xff7a20, 0xffe070]);
        break;
      case 'halo':
      case 'bighalo': {
        const r = kind === 'halo' ? 9 : 12.5;
        const ry = r * [1, 0.72, 0.4, 0.72][i];
        for (const d of [0, 1, 2])
          p.ring(
            x - 2,
            y,
            r - d,
            Math.max(1, ry - d),
            [0xfff6c0, 0xffd050, 0xc88820][d],
            [0xffffff, 0xfff0a0, 0xffd050][d],
          );
        break;
      }
      case 'wave':
        p.poly(
          [
            [x - 6, y - 15],
            [x + 5, y - 7],
            [x + 8, y],
            [x + 5, y + 7],
            [x - 6, y + 15],
            [x + 1, y],
          ],
          hot[1],
        );
        p.poly(
          [
            [x - 3, y - 12],
            [x + 6, y - 5],
            [x + 9, y],
            [x + 6, y + 5],
            [x - 3, y + 12],
            [x + 4, y],
          ],
          0xffffff,
        );
        break;
      case 'shock':
        for (let k = 0; k < 4; k++)
          p.limb(x - 9 + k * 5, y + 7, x - 7 + k * 5, y - 3 - ((k + i) % 3) * 4, 2.6, 0.4, hot);
        break;
      case 'feather':
        p.limb(x - 8, y, x + 5, y, 0.6, 2.2, [0x90a0d0, 0xdce6fa, 0xffffff]);
        p.line(x - 11, y, x + 8, y, 0xffe890);
        break;
    }
    return sprite(p, x, y);
  });
}

/** A small ghost with a face, trailing wisps. */
export function soulArt(t: number): Sprite {
  const i = Math.floor(t) % 6;
  return once(`soul${i}`, () => {
    const p = new Pix(32, 40);
    const c: Ramp = [0x4a6cc8, 0x9cc8ff, 0xf4fbff];
    for (const [dx, len] of [
      [-6, 9],
      [0, 13],
      [6, 9],
    ] as const) {
      const sway = Math.sin(i * 1.05 + dx) * 2.4;
      p.limb(16 + dx, 18, 16 + dx + sway, 20 + len, 3.6, 0.5, c);
    }
    p.ellipse(16, 14, 9.5, 9.5, c);
    p.ellipse(12.5, 14, 1.6, 2.6, 0x1c2450);
    p.ellipse(19.5, 14, 1.6, 2.6, 0x1c2450);
    p.ellipse(16, 19, 1.4, 1.2, 0x1c2450);
    return sprite(p, 16, 14);
  });
}

export function flame(side: Faction, t: number, size: number): Sprite {
  const i = Math.floor(t) % 6;
  return once(`f${side}${i}${size}`, () => {
    const p = new Pix(24, 32);
    const c = side === 'hell' ? FIRE : HOLY;
    const lick = (dx: number, h: number, r: number, col: number): void => {
      const s = Math.sin(i * 1.05 + dx * 2) * 2;
      p.limb(12 + dx, 29, 12 + dx * 0.5 + s, 29 - h * size, r * size, 0.3, col);
    };
    lick(0, 17 + (i % 3) * 2, 5, c[0]);
    lick(-2, 11 + ((i + 1) % 3) * 2, 3.4, c[1]);
    lick(2, 12 + ((i + 2) % 3) * 2, 3.4, c[1]);
    lick(0, 8, 2.4, c[2]);
    return sprite(p, 12, 30);
  });
}

/** A doorway of light, with room for an icon in the middle. */
export function portal(side: Faction, t: number): Sprite {
  const i = Math.floor(t) % 6;
  return once(`d${side}${i}`, () => {
    const p = new Pix(48, 60);
    const frame: Ramp =
      side === 'hell' ? [0x2c1420, 0x5a2c3a, 0x9a5058] : [0x98a8d4, 0xdce6fa, 0xffffff];
    const glowC = side === 'hell' ? [0x5a0c18, 0xb02818, 0xff7a28] : [0x4a90e0, 0x9cd0ff, 0xf0faff];
    for (let y = 4; y < 58; y++)
      for (let x = 6; x < 42; x++) {
        const nx = (x - 24) / 15;
        const ny = y < 22 ? (y - 22) / 17 : 0;
        const d = Math.hypot(nx, ny);
        if (d > 1.18) continue;
        if (d > 0.98) p.set(x, y, frame[x < 24 ? 1 : x > 38 ? 0 : 2]);
        else {
          const v =
            noise(x / 5 + Math.sin(y / 6 + i) * 0.8, (y + i * 10) / 10, 6, 3) +
            (1 - d) * 0.5 +
            (dither(x, y) - 0.5) * 0.3;
          p.set(x, y, v > 0.95 ? glowC[2] : v > 0.6 ? glowC[1] : glowC[0]);
        }
      }
    if (side === 'hell') {
      p.limb(8, 14, 2, 3, 2.6, 0.5, [0x9a8468, 0xd9c8a0, 0xfff4d2]);
      p.limb(40, 14, 46, 3, 2.6, 0.5, [0x9a8468, 0xd9c8a0, 0xfff4d2]);
    } else {
      p.ring(24, 3, 9, 2, 0xe8a830, 0xfff0a0);
      p.rect(5, 54, 6, 4, 0xf0b63a);
      p.rect(37, 54, 6, 4, 0xf0b63a);
    }
    p.outline(side === 'hell' ? 0x12060c : 0x5a6aa0);
    return sprite(p, 24, 58);
  });
}

export function chestArt(side: Faction, open: boolean): Sprite {
  return once(`c${side}${open}`, () => {
    const p = new Pix(36, 34);
    const wood: Ramp =
      side === 'hell' ? [0x2c1420, 0x5a2a34, 0x904c4c] : [0xa8b4dc, 0xe4ecfc, 0xffffff];
    const trim: Ramp =
      side === 'hell' ? [0x9a5010, 0xe08a2c, 0xffd070] : [0xa8701c, 0xf0b83c, 0xfff0a0];
    p.poly(
      [
        [6, 18],
        [30, 18],
        [29, 32],
        [7, 32],
      ],
      wood,
    );
    p.rect(6, 18, 25, 2, trim[1]);
    p.rect(6, 30, 25, 2, trim[0]);
    for (const x of [8, 27]) p.rect(x, 18, 2, 14, trim[1]);
    if (open) {
      p.poly(
        [
          [5, 4],
          [31, 4],
          [30, 12],
          [6, 12],
        ],
        [wood[0], wood[0], wood[1]],
      );
      p.rect(5, 11, 27, 2, trim[1]);
      p.rect(8, 14, 21, 4, 0xffe890);
      p.rect(12, 13, 13, 2, 0xffffff);
    } else {
      p.poly(
        [
          [7, 9],
          [29, 9],
          [31, 17],
          [5, 17],
        ],
        wood,
      );
      p.rect(5, 16, 27, 2, trim[2]);
      p.rect(16, 14, 5, 7, trim[1]);
      p.rect(18, 17, 1, 2, 0x201018);
    }
    p.outline(side === 'hell' ? 0x12060c : 0x3a4070);
    return sprite(p, 18, 32);
  });
}

export function pickupArt(kind: 'xp' | 'coin' | 'heart', side: Faction, t: number): Sprite {
  const i = Math.floor(t) % 4;
  return once(`k${kind}${side}${i}`, () => {
    const p = new Pix(14, 16);
    if (kind === 'xp') {
      const c: Ramp =
        side === 'hell' ? [0x9a1840, 0xff4a70, 0xffc0d0] : [0x1a70c0, 0x50c8ff, 0xe0f8ff];
      p.poly(
        [
          [7, 3],
          [10, 7],
          [7, 11],
          [4, 7],
        ],
        c,
      );
      if (i === 0) p.set(6, 6, 0xffffff);
    } else if (kind === 'coin') {
      if (side === 'hell') {
        p.limb(7, 10, 7 + (i % 2 ? 1 : -1), 4, 3, 0.4, [0x5a28a0, 0xa060f0, 0xe0c0ff]);
        p.set(6, 10, 0xffffff);
        p.set(8, 10, 0xffffff);
      } else {
        const rx = [4.4, 3, 1, 3][i];
        p.ring(7, 8, rx, 4, 0xf0b63a, 0xfff0a0);
        p.ring(7, 8, Math.max(0.6, rx - 1), 3, 0xc88820, 0xf0b63a);
      }
    } else {
      p.ellipse(5, 6, 2.6, 2.6, [0xa01828, 0xf04050, 0xff9aa0]);
      p.ellipse(9, 6, 2.6, 2.6, [0xa01828, 0xf04050, 0xff9aa0]);
      p.poly(
        [
          [2, 7],
          [12, 7],
          [7, 13],
        ],
        0xf04050,
      );
    }
    p.outline(0x180a18);
    return sprite(p, 7, 9);
  });
}

export const roomColor: Record<RoomType, number> = {
  skill: 0xc090ff,
  passive: 0xffd860,
  weapon: 0xc8d4f0,
  elite: 0xff7078,
  rest: 0xff9a50,
  shop: 0xe0b070,
  boss: 0xff4030,
};

/** Surface of a hazard pool: a wavy line with bright crests. */
export function drawPool(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  side: Faction,
  time: number,
): void {
  const [deep, mid, top] =
    side === 'hell' ? ['#a82410', '#f0601c', '#ffd060'] : ['#e8b850', '#ffe8a0', '#ffffff'];
  g.fillStyle = deep;
  g.fillRect(x, y + 2, w, 13);
  for (let i = 0; i < w; i += 2) {
    const h = Math.sin((x + i) * 0.12 + time * 2.4) * 1.6 + Math.sin((x + i) * 0.31 - time * 3.1);
    g.fillStyle = mid;
    g.fillRect(x + i, Math.round(y + h), 2, 6);
    g.fillStyle = top;
    g.fillRect(x + i, Math.round(y + h), 2, 1);
  }
}
