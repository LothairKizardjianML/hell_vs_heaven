import type { RiteId } from '../content/rites';

/** Signs of 7 by 7 for the rites, small enough to sit in the corner of a spell's picture. */
const SIGNS: Record<RiteId, readonly string[]> = {
  // One mouth, and its echo.
  twice: ['.##....', '#..#...', '#..#.#.', '#..#..#', '#..#.#.', '#..#...', '.##....'],
  // An hourglass that has run out.
  kept: ['#######', '.#...#.', '..#.#..', '...#...', '..###..', '.#####.', '#######'],
  // A nail driven into the floor.
  unmoved: ['.#####.', '...#...', '...#...', '...#...', '...#...', '#######', '.#.#.#.'],
  // A door left open.
  wayout: ['####...', '#..#...', '#..#.#.', '#..####', '#..#.#.', '#..#...', '####...'],
  // A drop on a blade.
  anoint: ['...#...', '...#...', '..###..', '.#.###.', '.#.###.', '.#####.', '..###..'],
  // Two feathers, or a draught.
  updraft: ['...#...', '..###..', '.#.#.#.', '...#...', '.#.#.#.', '.#.#.#.', '...#...'],
  // Elbows out.
  elbow: ['#.....#', '.#...#.', '..#.#..', '#######', '..#.#..', '.#...#.', '#.....#'],
  // A tally of debts.
  credit: ['#.#.#.#', '#.#.#.#', '#.#.###', '#.###.#', '###.#.#', '#.#.#.#', '#.#.#.#'],
  // A snuffed candle.
  hush: ['..#....', '...#...', '..#....', '.......', '..###..', '..###..', '.#####.'],
};

/** Draws the sign of a rite on a dark disc. `scale` is a whole number of pixels. */
export function drawRite(
  g: CanvasRenderingContext2D,
  id: RiteId,
  x: number,
  y: number,
  scale = 1,
  color = '#ffd27a',
): void {
  const s = Math.max(1, Math.round(scale));
  const [x0, y0] = [Math.round(x), Math.round(y)];
  g.fillStyle = '#140a18';
  g.fillRect(x0 - s, y0 - 2 * s, 9 * s, 11 * s);
  g.fillRect(x0 - 2 * s, y0 - s, 11 * s, 9 * s);
  g.fillStyle = color;
  SIGNS[id].forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c === '#') g.fillRect(x0 + i * s, y0 + j * s, s, s);
    }),
  );
}
