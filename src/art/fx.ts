import { dither, noise } from './noise';
import { DENSITY, Pix, dim, sprite, type Ramp, type Sprite } from './pixels';
import { weaponIcon } from './rig';
import type { Faction } from '../content/factions';
import { ULTIMATE } from '../content/weapons';
import type { RoomType } from '../sim/run';

const cache = new Map<string, Sprite>();
function once(key: string, make: () => Sprite): Sprite {
  let s = cache.get(key);
  if (!s) cache.set(key, (s = make()));
  return s;
}

const FIRE: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
const HOLY: Ramp = [0xe8a830, 0xffe890, 0xffffff];

export type SlashTint = 'ash' | 'steel' | 'fire' | 'holy';
const SLASH: Record<SlashTint, [number, number, number]> = {
  ash: [0xf4d8b8, 0xb06448, 0x542430],
  steel: [0xffffff, 0xd8dcf4, 0x8c90b8],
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
    const p = new Pix(size * 2, size * 2, DENSITY);
    const head = Math.min(1, 0.45 + step * 0.22);
    const tail = Math.max(0, step * 0.2 - 0.25);
    const [hot, mid, low] = SLASH[tint];
    // Hell's cuts are torn, Heaven's are clean.
    const torn = tint === 'ash' || tint === 'fire' ? 1.1 : 0.3;
    for (let py = 0; py < p.h; py++)
      for (let px = 0; px < p.w; px++) {
        const dx = (px + 0.5) / DENSITY - size - 0.5;
        const dy = size + 0.5 - (py + 0.5) / DENSITY;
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
        // Streaks run along the sweep, and it breaks up as it fades.
        const streak = (noise(d * 1.1, along * 5, 4096, 51) - 0.5) * torn;
        if (
          dither(px, py) <
          (step > 3 ? (step - 3) * 0.3 : 0) +
            Math.max(0, q - 0.75 + (torn > 1 ? streak * 0.7 : 0)) * 2
        )
          continue;
        const v = q + streak;
        p.dot(dx + size, size - dy, v < 0.28 ? hot : v < 0.62 ? mid : low);
      }
    return sprite(p, size, size);
  });
}

export function stab(r: number, k: number, tint: SlashTint): Sprite {
  const step = Math.min(4, Math.floor(k * 5));
  return once(`t${r}|${step}|${tint}`, () => {
    const p = new Pix(Math.ceil(r) + 14, 20, DENSITY);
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
  | 'feather'
  | 'reaper';

/** Shots point right and are turned to face their flight. */
export function shotArt(kind: ShotArt, side: Faction, t: number): Sprite {
  const i = Math.floor(t) % 4;
  if (kind === 'reaper')
    return once(`p${kind}${side}`, () =>
      sprite(weaponIcon('scythe', side, ULTIMATE, DENSITY), 14, 14),
    );
  return once(`p${kind}${side}${i}`, () => {
    const hot = side === 'hell' ? FIRE : HOLY;
    const p = new Pix(48, 40, DENSITY);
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
    const p = new Pix(32, 40, DENSITY);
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
    const p = new Pix(24, 32, DENSITY);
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
    const p = new Pix(48, 60, DENSITY);
    const hell = side === 'hell';
    const frame: Ramp = hell ? [0x1c1418, 0x40363a, 0x7c6a66] : [0x605a54, 0x988e7e, 0xd4c8ac];
    const gilt: Ramp = [0x6c4c20, 0xb88c3c, 0xf4d888];
    const glowC = hell
      ? [0x2a0808, 0x6e1812, 0xb83a14, 0xf07a24]
      : [0x5c4a28, 0xa88440, 0xe4c060, 0xfbeab0];
    for (let py = 0; py < p.h; py++)
      for (let px = 0; px < p.w; px++) {
        const x = px / DENSITY;
        const y = py / DENSITY;
        if (y < 4 || y >= 58 || Math.abs(x - 24) > 17) continue;
        const nx = (x - 24) / 15;
        const ny = y < 22 ? (y - 22) / 17 : 0;
        const d = Math.hypot(nx, ny);
        if (d > 0.98) continue;
        const v =
          noise(x / 4 + Math.sin(y / 6 + i) * 0.8, (y + i * 10) / 10, 6, 3) * 2.6 +
          (1 - d) * 1.2 +
          (dither(px, py) - 0.5) * 0.8 -
          0.6;
        p.dot(x - 0.25, y - 0.25, glowC[Math.max(0, Math.min(3, Math.floor(v)))]);
      }
    // The arch, stone by stone.
    p.grain = 'stone';
    for (const s of [-1, 1])
      for (let n = 0; n < 6; n++)
        p.limb(
          24 + s * 16.4,
          24 + n * 6,
          24 + s * 16.4,
          27.4 + n * 6,
          2.3,
          2.3,
          n % 2 ? frame : dim(frame, 0.88),
        );
    for (let n = 0; n <= 8; n++) {
      const q = Math.PI + (n / 8) * Math.PI;
      const [x, y] = [24 + Math.cos(q) * 16.4, 22 + Math.sin(q) * 18.2];
      p.ellipse(x, y, 3.1, 2.9, n % 2 ? frame : dim(frame, 0.88));
    }
    p.limb(5, 57, 11, 57, 1.4, 1.4, frame);
    p.limb(37, 57, 43, 57, 1.4, 1.4, frame);
    if (hell) {
      p.grain = 'bone';
      const bone: Ramp = [0x6c5a48, 0xb09c7c, 0xe8d8b4];
      for (const s of [-1, 1]) {
        p.limb(24 + s * 15, 13, 24 + s * 21, 9, 2.2, 1.6, bone);
        p.limb(24 + s * 21, 9, 24 + s * 22, 1.5, 1.6, 0.1, bone);
      }
      p.grain = 'skin';
      p.ellipse(24, 4.4, 3.2, 3, bone);
      p.ellipse(22.8, 4.6, 0.8, 0.8, 0x140608);
      p.ellipse(25.2, 4.6, 0.8, 0.8, 0x140608);
    } else {
      p.grain = 'steel';
      p.ring(24, 3, 8, 1.8, gilt[1], gilt[2]);
      for (const n of [-2, -1, 0, 1, 2])
        p.limb(24 + n * 3, 4, 24 + n * 4.4, 1 + Math.abs(n), 0.5, 0.1, gilt);
      for (const s of [-1, 1]) p.limb(24 + s * 13.6, 24, 24 + s * 19, 24, 0.7, 0.7, gilt);
    }
    p.outline(hell ? 0x0e0608 : 0x2a2420);
    return sprite(p, 24, 58);
  });
}

export function chestArt(side: Faction, open: boolean): Sprite {
  return once(`c${side}${open}`, () => {
    const p = new Pix(36, 34, DENSITY);
    const hell = side === 'hell';
    const wood: Ramp = hell ? [0x20141a, 0x4a3230, 0x80604e] : [0x5c5850, 0xa09884, 0xe4d8b8];
    const trim: Ramp = hell ? [0x4c2c14, 0x9c6428, 0xe0a860] : [0x6c4c20, 0xb88c3c, 0xf4d888];
    const band = (x0: number, y0: number, x1: number, y1: number): void => {
      p.grain = 'steel';
      p.limb(x0, y0, x1, y1, 0.8, 0.8, trim);
    };
    p.grain = hell ? 'wood' : 'stone';
    p.poly(
      [
        [6, 18],
        [30, 18],
        [29, 32],
        [7, 32],
      ],
      wood,
    );
    for (const y of [22, 26]) p.line(7, y, 29, y, wood[0]);
    band(6.6, 18.6, 29.6, 18.6);
    band(7.4, 31, 28.8, 31);
    for (const x of [8.4, 27.6]) {
      band(x, 19, x, 31);
      for (const y of [20.5, 25, 29.5]) p.dot(x, y, trim[2]);
    }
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
      band(5.6, 4, 30.4, 4);
      band(6, 12, 30, 12);
      p.limb(8, 15.4, 28, 15.4, 1.9, 1.9, 0xffe08a);
      p.limb(12, 15, 24, 15, 0.9, 0.9, 0xffffff);
    } else {
      p.grain = hell ? 'wood' : 'stone';
      p.poly(
        [
          [8, 8],
          [28, 8],
          [31, 17],
          [5, 17],
        ],
        wood,
      );
      p.line(6.6, 12.4, 29.4, 12.4, wood[0]);
      band(5.4, 17, 30.6, 17);
      for (const x of [9.6, 26.4]) band(x, 8.6, x - (x < 18 ? 1.4 : -1.4), 16.4);
      p.ellipse(18, 18, 2.4, 3, trim);
      p.ellipse(18, 17.4, 0.7, 0.7, 0x140a0c);
      p.line(18, 17.6, 18, 19.6, 0x140a0c);
    }
    p.outline(hell ? 0x0e0608 : 0x2a2420);
    return sprite(p, 18, 32);
  });
}

export function pickupArt(kind: 'xp' | 'coin' | 'heart', side: Faction, t: number): Sprite {
  const i = Math.floor(t) % 4;
  return once(`k${kind}${side}${i}`, () => {
    const p = new Pix(14, 16, DENSITY);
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
