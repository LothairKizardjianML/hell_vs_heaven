import { flatWorld } from './helpers';
import { ARSENAL, MOVES, type MoveId, type WeaponClass } from '../src/content/weapons';
import { B } from '../src/core/buttons';
import { newBuild } from '../src/sim/build';
import { newFighter, refreshStats } from '../src/sim/fighter';
import { canStrike, keysOf, reaches } from '../src/sim/routes';

const PRESSES = B.Attack | B.Heavy;

export interface Outcome {
  ok: boolean;
  /** The step that failed, and how. */
  at: string;
  why: string;
  damage: number;
}

/**
 * Plays a string of blows on somebody who does nothing, with the buttons a person has. Every blow
 * after the first has to land before they could act again.
 */
export function playRoute(
  cls: WeaponClass,
  steps: readonly (MoveId | 'jump')[],
  percent: number,
  distance: number,
): Outcome {
  const side = ARSENAL.hell.includes(cls) ? 'hell' : 'heaven';
  const { w, f } = flatWorld('arena', side);
  f.build.weapon = { cls, rarity: 0, affixes: [] };
  f.moveCls = cls;
  refreshStats(f, 'arena');
  f.stats.crit = 0;
  const foe = newFighter(w, 1, newBuild(side === 'hell' ? 'heaven' : 'hell'), f.x + distance, 160);
  foe.grounded = true;
  foe.percent = percent;
  w.fighters.push(foe);
  const done = (at: string, why: string): Outcome => ({
    ok: why === '',
    at,
    why,
    damage: foe.percent - percent,
  });
  let i = 0;
  let pressed = 0;
  let free = 0;
  for (let t = 0; t < 400; t++) {
    const step = steps[i];
    const dir = Math.sign(foe.x - f.x) || f.facing;
    let keys = 0;
    if (step === 'jump') {
      if (pressed === 0) keys = B.Jump;
      if (!f.grounded && f.state === 'free') {
        i++;
        pressed = 0;
        continue;
      }
    } else if (f.state === 'free' || f.connected) {
      // A blow in the air waits until it would hit.
      const ready =
        i === 0 || f.state === 'attack' || reaches(f, foe, step, 160) !== null || foe.stun < 9;
      keys = keysOf(step, dir);
      // The direction is held all along, and the button pressed again and again.
      if (!ready || !canStrike(f.grounded, step) || pressed > 0) keys &= ~PRESSES;
      if (f.state === 'free')
        keys &= f.grounded ? ~0 : ~(B.Up | B.Down) | (keys & PRESSES ? ~0 : 0);
      // A lunge from a standstill needs a run.
      if (i === 0 && step === 'side') f.vx = 2.2;
    }
    pressed = keys & (PRESSES | B.Jump) ? 5 : Math.max(0, pressed - 1);
    const before = f.route.length;
    const finishing = f.state === 'attack' && f.move === 'finish' && f.connected;
    w.step([keys, 0]);
    if (i > 0 && foe.state !== 'stun') free++;
    if (i > 0 && free > 1)
      return done(
        String(step),
        `${f.state === 'attack' ? f.move : f.state}@${Math.round((foe.x - f.x) * f.facing)},${Math.round(f.y - foe.y)}`,
      );
    const landed =
      f.state === 'attack' &&
      f.move === step &&
      (f.route.length > before || (step === 'finish' && f.connected && !finishing));
    if (!landed) continue;
    i++;
    pressed = 0;
    if (i === steps.length) {
      // Every stroke of the last blow has to land, the final one above all.
      const { windows } = MOVES[cls][f.move];
      const end = windows[windows.length - 1];
      while (
        f.state === 'attack' &&
        f.moveT < end.to &&
        !(f.moveT >= end.from && f.struck.has(foe.id))
      )
        w.step([0, 0]);
      const last = f.moveT >= end.from && f.struck.has(foe.id);
      for (let k = 0; k < 30; k++) w.step([0, 0]);
      if (!last) return done(String(step), `half @${Math.round((foe.x - f.x) * f.facing)}`);
      return done('', '');
    }
  }
  return done(String(steps[i]), 'time');
}
