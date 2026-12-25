import type { Fighter } from './entities';
import type { World } from './world';
import { B } from '../core/buttons';

/** What a practice dummy does. */
export type Act = 'stand' | 'hop' | 'swing' | 'guard';

/** Frames between the swings of a dummy, and of the warning before each. */
const SWING_EVERY = 110;
const SWING_WARN = 34;

/** Plays a dummy that does one simple thing over and over. */
export class Puppet {
  private beat = 0;

  /** True while it is about to swing. */
  get warning(): boolean {
    return this.beat > SWING_EVERY - SWING_WARN;
  }

  reset(): void {
    this.beat = 0;
  }

  think(w: World, me: Fighter, dummy: Fighter, act: Act): number {
    const mid = w.map.pxW / 2;
    const go = (x: number): number => (x > dummy.x ? B.Right : B.Left);
    if (dummy.state === 'ledge') return w.frame % 20 === 0 ? B.Up : 0;
    if (!dummy.grounded && Math.abs(dummy.x - mid) > 190)
      return go(mid) | (dummy.vy > 1 && w.frame % 12 === 0 ? B.Jump : 0);
    if (act === 'guard') return B.Block;
    const dx = me.x - dummy.x;
    if (act === 'hop' && dummy.grounded && Math.abs(dummy.x - mid) <= 70)
      return w.frame % 70 < 14 ? B.Jump : 0;
    if (act === 'hop' && !dummy.grounded) return dummy.vy < 0 ? B.Jump : 0;
    if (act !== 'swing' || me.state === 'dead') {
      if (Math.abs(dummy.x - mid) > 70) return go(mid);
      // A tap turns it to face the player.
      return Math.sign(dx) !== dummy.facing && Math.abs(dx) > 8 && dummy.grounded ? go(me.x) : 0;
    }
    if (Math.abs(dx) > 34 && !this.warning) return go(me.x);
    if (Math.abs(dx) > 60) return go(me.x);
    this.beat++;
    if (this.beat < SWING_EVERY) return 0;
    this.beat = 0;
    return B.Attack | go(me.x);
  }
}
