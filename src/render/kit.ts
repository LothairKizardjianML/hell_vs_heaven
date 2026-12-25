import { closing, column, snap, threat } from './strokes';
import { burst, burstLight, type Asked } from '../art/bursts';
import { ARM_SIZE, SIZE, icon, weaponArt, type IconId } from '../art/icons';
import { spot } from '../art/light';
import { droppedWeapon } from '../art/pickups';
import { DENSITY, css, outline, paste } from '../art/pixels';
import { LIT, RARE } from '../art/tones';
import type { Faction } from '../content/factions';
import type { WeaponClass } from '../content/weapons';

/**
 * Ready-made drawings for new content: things on the ground, shots and zones, by side and rarity. All
 * of them keep to the shared grid of pixels. `docs/ART_DIRECTION.md` shows how to use them.
 */

type G = CanvasRenderingContext2D;

/** What can be won: a picture by name, or a weapon. */
export type Prize = { icon: IconId } | { weapon: WeaponClass; side: Faction };

/** A prize as a flat picture with its middle at a point, carved `zoom` times as large as usual. */
export function drawPrize(
  g: G,
  prize: Prize,
  x: number,
  y: number,
  rarity: number,
  zoom = 1,
): void {
  const own = 'icon' in prize;
  const img = own
    ? icon(prize.icon, zoom)
    : weaponArt(prize.weapon, prize.side, rarity, (zoom * SIZE) / ARM_SIZE);
  const [w, h] = [img.width / DENSITY, img.height / DENSITY];
  g.drawImage(img, snap(x - w / 2), snap(y - h / 2), w, h);
}

/**
 * A prize that lies on the ground at (x, y), in the light of its rarity. Weapons stick in the earth,
 * and all else floats. The rarer it is, the higher its light stands. `age` counts frames since it
 * landed.
 */
export function drawDrop(
  g: G,
  prize: Prize,
  x: number,
  y: number,
  rarity: number,
  age: number,
  time: number,
): void {
  const c = RARE[rarity];
  const k = Math.min(1, age / 24);
  g.globalCompositeOperation = 'screen';
  spot(g, x, y - 6, 22 + rarity * 3, c[2], 0.75 + 0.15 * Math.sin(time * 5 + x));
  column(g, x, y, (5 + rarity * 2.5) * k, (34 + rarity * 26) * k, [c[1], c[2], c[4]], 0.62, time);
  g.globalCompositeOperation = 'source-over';
  if ('weapon' in prize) {
    const s = droppedWeapon(prize.weapon, rarity);
    paste(g, outline(s, c[3]), x, y);
    paste(g, s, x, y);
  } else drawPrize(g, prize, x, y - 15 + Math.sin(time * 3 + x) * 1.5, rarity);
  // Motes rise from it, more of them from better things.
  for (let i = 0; i < 2 + rarity * 2; i++) {
    const q = (time * 0.5 + i * 0.37) % 1;
    g.fillStyle = css(c[q < 0.5 ? 5 : 3]);
    g.fillRect(
      snap(x + Math.sin(i * 2.4 + q * 3) * 9),
      snap(y - 4 - q * (30 + rarity * 9)),
      0.5,
      1,
    );
  }
}

/**
 * A shot in flight, `r` units thick, turned to where it goes: a ball of fire for Hell, a dart of light
 * for Heaven. `tones` can be any six, such as those of a rarity.
 */
export function drawShot(
  g: G,
  side: Faction,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  tones = LIT[side],
): void {
  const id = side === 'hell' ? 'fireball' : 'plasmaShot';
  const i = Math.floor(time * 15) % 6;
  const ask: Asked = { c: tones, ramp: `${tones[3]}`, v: 0, angle, radius: r, size: r };
  const light = burstLight(id, i, ask);
  g.globalCompositeOperation = 'screen';
  if (light) spot(g, x, y, Math.round(light[1] * 0.8), tones[2], 0.7);
  g.globalCompositeOperation = 'source-over';
  paste(g, burst(id, i, ask), snap(x), snap(y));
}

/**
 * The ground that is about to be struck, `w` wide around x and `h` high above y. `k` runs from 0 to 1.
 * What foes prepare always looks the same, and is red; the rest wears the colours of its side.
 */
export function drawWarning(
  g: G,
  side: Faction,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
  time: number,
  foe = false,
): void {
  const c = LIT[side];
  const blink = Math.floor(time * 10) % 2 === 0;
  closing(g, x, y, w, k, c[blink ? 3 : 2]);
  if (foe) threat(g, x - w / 2, y, w, h, k, blink);
  else if (side === 'heaven')
    column(g, x, y, 3 + 8 * k, h, [c[2], c[3], c[5]], 0.3 + 0.3 * k, time);
}

export { arc, beam, closing, column, ring, snap, threat } from './strokes';
export { Etch } from '../art/etch';
export { crescent, lick, lump, puff, spike } from '../art/bursts';
