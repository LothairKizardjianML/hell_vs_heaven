import { newBuild } from '../src/sim/build';
import type { Fighter } from '../src/sim/entities';
import { newFighter } from '../src/sim/fighter';
import { TileMap } from '../src/sim/tilemap';
import { World, type Mode } from '../src/sim/world';
import type { Faction } from '../src/content/factions';
import { Rng } from '../src/core/rng';

/** A flat world 40 tiles wide with its floor at y = 160. */
export function flatWorld(mode: Mode, faction: Faction = 'hell'): { w: World; f: Fighter } {
  const rows = [...Array<string>(10).fill('.'.repeat(40)), '#'.repeat(40), '#'.repeat(40)];
  const w = new World(mode, TileMap.parse(rows, true), new Rng(7));
  const f = newFighter(w, 0, newBuild(faction), 200, 160);
  f.grounded = true;
  f.coyote = 7;
  w.fighters.push(f);
  return { w, f };
}

export function hold(w: World, input: number, frames: number): void {
  for (let i = 0; i < frames; i++) w.step([input]);
}
