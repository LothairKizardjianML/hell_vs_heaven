import { makeBody, moveBody, touchesHazard } from './body';
import type { Gear } from './entities';
import { rarityOf, type Item } from './items';
import type { World } from './world';

/** Frames in the air before something can be picked up, so that everyone sees what falls. */
const SHOWN = 26;
/** How near someone has to be. */
const REACH = { x: 17, y: 30 } as const;

/** Lets something to wear fall out of a foe. Rarer things leap higher. */
export function dropGear(w: World, item: Item, x: number, y: number): Gear {
  const body = makeBody(x, y, 12, 10);
  const rarity = rarityOf(item);
  body.vx = w.rng.range(-1.4, 1.4);
  body.vy = -5.4 - rarity * 0.7;
  const g: Gear = { id: w.id(), item, body, age: 0, full: false, dead: false };
  w.gear.push(g);
  w.emit('gear', x, y, { n: rarity, id: g.id, tag: item.kind });
  return g;
}

export function stepGear(w: World): void {
  for (const g of w.gear) {
    const b = g.body;
    g.age++;
    const falling = b.vy;
    const up = !b.grounded;
    b.vy = Math.min(b.vy + 0.28, 6);
    if (b.grounded) b.vx *= 0.8;
    moveBody(w.map, b);
    if (up && b.grounded) {
      if (falling > 2.4) b.vy = -falling * 0.35;
      w.emit('gearland', b.x, b.y, { n: rarityOf(g.item), id: g.id });
    }
    // Nothing is lost to fire or to a pit: it leaps back to where its owner last stood.
    const f = w.fighters[0];
    if ((touchesHazard(w.map, b) || b.y > w.map.pxH + 20) && f) {
      b.x = f.safeX;
      b.y = f.safeY - 30;
      b.vx = 0;
      b.vy = -3;
    }
  }
  w.gear = w.gear.filter((g) => !g.dead);
}

/** What the player could pick up from where they stand, nearest first. */
export function gearInReach(w: World): Gear | null {
  const f = w.fighters[0];
  if (f.state === 'dead') return null;
  const near = w.gear.filter(
    (g) =>
      !g.dead &&
      g.age > SHOWN &&
      Math.abs(g.body.x - f.x) < REACH.x &&
      Math.abs(g.body.y - f.y) < REACH.y,
  );
  // What there is no room for must not hide what lies beside it.
  const off = (g: Gear): number => Math.abs(g.body.x - f.x) + (g.full ? 100 : 0);
  return near.sort((a, b) => off(a) - off(b))[0] ?? null;
}
