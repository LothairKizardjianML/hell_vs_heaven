import type { Fighter } from '../entities';
import type { World } from '../world';
import { boxOf } from '../body';
import { Contact } from '../combat';
import { hit } from './common';

/** Which dives have already struck someone on this way down, by whoever is diving. */
const took = new WeakSet<Fighter>();

/** A dive takes along whoever it meets on its way down. */
export function diveStrike(w: World, f: Fighter): void {
  const b = boxOf(f);
  const box = { x: b.x - 12, y: b.y - 6, w: b.w + 24, h: b.h + 22 };
  if (w.strike(box, f.team, hit(f, 8, 270, 7, 0.012), f.struck) === Contact.Hit) took.add(f);
}

/** Where a dive comes down. */
export function diveBurst(w: World, f: Fighter): void {
  const near = [...w.foes(f.team)].some((e) => Math.hypot(e.x - f.x, e.y - f.y) < 58);
  w.blast(f.x, f.y - 14, 52, f.team, hit(f, 17, 58, 4, 0.024));
  if (f.diveOf === 'wrathday' && f.dive >= 2) {
    const beam = hit(f, 20, 80, 4.6, 0.045, { heavy: true, source: 'zone' });
    w.zone('column', f.team, f.x, f.y, 88, 200, beam, { delay: 9, life: 9 });
  }
  // Ascension comes back at once for whoever brought someone down with them.
  if (f.diveOf === 'ascend' && f.dive >= 3 && (took.has(f) || near)) {
    const slot = f.build.skills.findIndex((s) => s?.id === 'ascend');
    if (slot >= 0) f.cd[slot] = Math.min(f.cd[slot], 6);
    w.emit('again', f.x, f.y - 13, { id: f.id, tag: 'ascend' });
  }
  took.delete(f);
}
