import type { Input } from './input';
import type { Fighter } from '../sim/entities';
import type { World } from '../sim/world';

/** Shakes a player's controller for what just happened to their fighter. Call once per step. */
export function rumbleFor(input: Input, player: 0 | 1, w: World, f: Fighter): void {
  for (const e of w.events) {
    if (e.id !== f.id) continue;
    if (e.type === 'hit' && e.tag !== 'burn') {
      const power = Math.min(1, 0.25 + e.n * 0.035 + (e.heavy ? 0.2 : 0));
      input.rumble(player, power, e.heavy ? 200 : 110);
    } else if (e.type === 'guard') input.rumble(player, 0.25, 70);
    else if (e.type === 'parry') input.rumble(player, 0.6, 90);
    else if (e.type === 'claim') input.rumble(player, 0.7, 260);
    else if (e.type === 'shatter') input.rumble(player, 1, 400);
    else if (e.type === 'ko' || e.type === 'down') input.rumble(player, 1, 500);
  }
}
