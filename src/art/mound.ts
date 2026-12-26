import { Slab } from './carve';
import { dice } from './paint';
import type { Sprite } from './pixels';
import { T } from './tones';

const mounds = new Map<number, Sprite>();

/** Broken earth, as wide as what comes out of it. */
export function moundSprite(wide: number): Sprite {
  let s = mounds.get(wide);
  if (!s) mounds.set(wide, (s = drawMound(wide)));
  return s;
}

/** Broken earth around whatever comes out of it. The ground is at (0, 0). */
function drawMound(wide: number): Sprite {
  // What passes below a wide one is a great deal larger.
  const big = wide > 20;
  const s = big ? new Slab(100, 32, 50, 26) : new Slab(60, 22, 30, 16);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 9; i++) {
      const u = i / 4 - 1;
      const x = u * wide * 1.15;
      const h =
        (1 - Math.abs(u) * 0.7) * (k ? 3.6 : 7) * (0.6 + dice(i, wide + k) * 0.6) * (big ? 2 : 1);
      const r = (2 + dice(i, wide + 9 + k) * 1.8) * (big ? 2 : 1);
      const lean = u * 2.4;
      s.carve(
        [
          x - r,
          1.6,
          x - r * 0.9 + lean,
          -h * 0.7,
          x + lean,
          -h,
          x + r * 0.8 + lean,
          -h * 0.6,
          x + r,
          1.6,
        ],
        k ? T.ash : T.basalt,
        { rim: 1 },
      );
    }
  s.gouge('-30,1.4 30,1.4 30,8 -30,8');
  s.rim(0xe87838, 0.2);
  s.ink(0x0a080a);
  return s.sprite();
}
