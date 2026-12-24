import { Pix, dim, type Ramp } from './pixels';
import type { Faction } from '../content/factions';

export type BeastAnim = 'move' | 'windup' | 'strike' | 'hurt';

/** Hellhound and Sun Lion. Feet at (32, 38). */
export function drawCharger(faction: Faction, anim: BeastAnim, t: number): Pix {
  const p = new Pix(64, 48);
  const hell = faction === 'hell';
  const fur: Ramp = hell ? [0x20121c, 0x40222e, 0x6c3c44] : [0xb89a78, 0xf4e6cc, 0xffffff];
  const mane: Ramp = hell ? [0xc02a10, 0xff7a20, 0xffe070] : [0xb06a14, 0xf4b030, 0xfff0a0];
  const line = hell ? 0x12060c : 0x40304c;
  const a = t * Math.PI * 2;
  const run = anim === 'strike';
  const crouch = anim === 'windup' ? 3 : 0;
  const amp = run ? 9 : anim === 'move' ? 4 : 1;
  const y = 24 + crouch - (run ? Math.abs(Math.sin(a)) * 2 : 0);
  const legsAt = (x: number, ph: number, c: Ramp): void => {
    const s = Math.sin(a + ph) * amp;
    const lift = Math.max(0, Math.cos(a + ph)) * amp * 0.45;
    p.limb(x, y + 3, x + s * 0.4 - 1, y + 8, 2.4, 1.6, c);
    p.limb(x + s * 0.4 - 1, y + 8, x + s, 37 - lift, 1.6, 1.4, c);
    p.limb(x + s, 37 - lift, x + s + 2, 37 - lift, 1.2, 1, c);
  };
  legsAt(24, 2.6, dim(fur));
  legsAt(41, 0.6, dim(fur));
  // Tail
  const wag = Math.sin(a) * 2;
  p.limb(21, y - 1, 14, y - 5 + wag, 1.4, 1, fur);
  p.limb(14, y - 5 + wag, 11, y - 10 + wag, 1.6, hell ? 0.6 : 2.2, mane);
  // Body
  p.limb(24, y, 40, y - 1, 5, 6, fur);
  legsAt(26, 0, fur);
  legsAt(43, 3.6, fur);
  // Mane and head
  const hx = 47;
  const hy = y - 5 + (anim === 'windup' ? 2 : anim === 'hurt' ? -3 : 0);
  if (hell) {
    for (let i = 0; i < 6; i++) {
      const f = Math.sin(a * 2 + i * 1.7) * 1.6;
      p.limb(42 - i * 3, y - 4 + i * 0.3, 39 - i * 3.6 + f, y - 11 + i * 0.9 - f, 2.6, 0.5, mane);
    }
    p.poly(
      [
        [hx - 2, hy - 3],
        [hx - 4, hy - 9],
        [hx + 2, hy - 4],
      ],
      fur,
    );
  } else p.ellipse(hx - 3, hy + 1, 8, 8.4, mane);
  p.ellipse(hx, hy, 4.8, 4.4, fur);
  p.limb(hx + 2, hy + 1, hx + 7, hy + 1.4, 2.8, 2, fur);
  if (anim === 'strike' || anim === 'windup') {
    p.limb(hx + 2, hy + 4, hx + 6, hy + 5, 1.4, 1, fur);
    p.line(hx + 3, hy + 3, hx + 8, hy + 3, 0x7a1018);
    p.set(hx + 4, hy + 3, 0xffffff);
    p.set(hx + 7, hy + 3, 0xffffff);
  }
  p.set(hx + 8, hy, line);
  p.set(hx + 2, hy - 1, hell ? 0xffe060 : 0x2a70d0);
  p.set(hx + 3, hy - 1, hell ? 0xff6020 : 0x2a70d0);
  p.rim(hell ? 0xff7a30 : 0xffe4a8, 0.45);
  p.outline(line);
  return p;
}

/** Cinder Skull and Ophan. Centre at (32, 28). */
export function drawFlyer(faction: Faction, anim: BeastAnim, t: number): Pix {
  const p = new Pix(64, 56);
  const a = t * Math.PI * 2;
  const x = 32;
  const y = 28;
  if (faction === 'hell') {
    const fire: Ramp = [0xc02a10, 0xff7a20, 0xffe070];
    const len = anim === 'strike' ? 1.5 : 1;
    for (let i = 0; i < 7; i++) {
      const ang = -2.6 + i * 0.42;
      const f = Math.sin(a * 2 + i * 2.1) * 2;
      const l = (10 + f) * len;
      p.limb(
        x + Math.cos(ang) * 4 - 1,
        y + Math.sin(ang) * 4,
        x + Math.cos(ang) * l - (len > 1 ? 7 : 2),
        y + Math.sin(ang) * l - 2,
        2.8,
        0.5,
        fire,
      );
    }
    const bone: Ramp = [0x9a8468, 0xe4d4ac, 0xfffae0];
    p.ellipse(x, y, 7, 6.4, bone);
    const jaw = anim === 'windup' || anim === 'strike' ? 3 : 0;
    p.poly(
      [
        [x - 2, y + 5 + jaw],
        [x + 6, y + 5 + jaw],
        [x + 5, y + 8 + jaw],
        [x, y + 8 + jaw],
      ],
      bone,
    );
    p.rect(x, y - 1, 3, 3, 0x240a10);
    p.rect(x + 5, y - 1, 2, 3, 0x240a10);
    p.set(x + 1, y, 0xff5020);
    p.set(x + 6, y, 0xff5020);
    p.set(x + 4, y + 3, 0x240a10);
    for (const i of [0, 2, 4]) p.set(x + i, y + 5, 0x240a10);
    p.outline(0x200810);
  } else {
    const flap = Math.sin(a) * 6;
    const white: Ramp = [0x90a0d0, 0xdce6fa, 0xffffff];
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        p.limb(
          x + s * 6,
          y - 1 + i,
          x + s * (19 - i * 3),
          y - 6 + flap * (1 - i * 0.2) + i * 4,
          2,
          0.9,
          i % 2 ? white : dim(white, 0.9),
        );
    p.ellipse(x, y, 7.4, 7.4, [0xb0701c, 0xf2b83c, 0xfff0a0]);
    p.ellipse(x, y, 5.8, 5.4, [0xc8d0e8, 0xffffff, 0xffffff]);
    const look = anim === 'strike' ? 2 : 1;
    p.ellipse(x + look, y, 3, 3.2, [0x1a50b0, 0x3c90f0, 0x90d0ff]);
    p.rect(x + look, y - 1, 2, 3, 0x101840);
    p.set(x + look - 1, y - 2, 0xffffff);
    if (anim === 'windup') p.rect(x - 5, y - 5, 11, 3, 0xf2b83c);
    p.outline(0x2a2850);
    for (let i = 0; i < 8; i++) {
      const q = a * 0.5 + (i / 8) * Math.PI * 2;
      p.set(x + Math.cos(q) * 13, y + Math.sin(q) * 13, 0xffe680);
    }
  }
  return p;
}

/** Magma Slime and Cloudling. Feet at (24, 34). `squash` is -1 flat to 1 tall. */
export function drawHopper(faction: Faction, squash: number, t: number): Pix {
  const p = new Pix(48, 40);
  const hell = faction === 'hell';
  const rx = 10 - squash * 2.4;
  const ry = 8 + squash * 3;
  const x = 24;
  const y = 34 - ry;
  const a = t * Math.PI * 2;
  if (hell) {
    const rock: Ramp = [0x2a1218, 0x4c2024, 0x7a3830];
    p.ellipse(x, y, rx, ry, [0xc02a10, 0xff7a20, 0xffe070]);
    for (let i = 0; i < 5; i++) {
      const q = -2.8 + i * 0.6;
      p.ellipse(x + Math.cos(q) * rx * 0.66, y + Math.sin(q) * ry * 0.7, 3.2, 2.4, rock);
    }
    p.ellipse(x - rx * 0.6, y + ry * 0.5, 2.6, 2, rock);
    p.limb(
      x - 3,
      y - ry,
      x - 4 + Math.sin(a) * 1.5,
      y - ry - 4,
      1.4,
      0.4,
      [0xff7a20, 0xffb040, 0xffe070],
    );
    p.rect(x + 2, y, 2, 3, 0x240a10);
    p.rect(x + 6, y, 2, 3, 0x240a10);
    p.line(x + 3, y + 4, x + 6, y + 4, 0x240a10);
    p.outline(0x1c080c);
  } else {
    const c: Ramp = [0x90a8dc, 0xe0ecff, 0xffffff];
    p.ellipse(x - rx * 0.55, y + ry * 0.3, rx * 0.55, ry * 0.62, c);
    p.ellipse(x + rx * 0.55, y + ry * 0.3, rx * 0.55, ry * 0.62, c);
    p.ellipse(x, y, rx * 0.8, ry, c);
    p.rect(x + 1, y, 2, 3, 0x304080);
    p.rect(x + 5, y, 2, 3, 0x304080);
    p.set(x, y + 4, 0xffa0b0);
    p.set(x + 7, y + 4, 0xffa0b0);
    p.poly(
      [
        [x - 2, y - ry - 1],
        [x + 1, y - ry - 5 + Math.sin(a)],
        [x + 3, y - ry + 1],
      ],
      0xffe070,
    );
    p.outline(0x40508c);
  }
  return p;
}
