import { B } from '../core/buttons';
import { PAD_ACTIONS, type PadBindings } from '../core/settings';

export type PadKind = 'xbox' | 'playstation' | 'nintendo';

/** Bits beside the player buttons, for menus. */
export const PAD_START = 1 << 20;
export const PAD_OK = 1 << 21;
export const PAD_BACK = 1 << 22;
export const PLAYER_BITS = PAD_START - 1;
const DIRECTIONS = B.Left | B.Right | B.Up | B.Down;

const DEAD_ZONE = 0.42;
/** Share of the tilt an axis needs to count, so a level run never turns into an up attack. */
const LEAN = 0.5;

const NAMES: Record<PadKind, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'LS', 'RS'],
};

export function padKind(id: string): PadKind {
  if (/054c|sony|playstation|dualshock|dualsense/i.test(id)) return 'playstation';
  if (/057e|nintendo|switch|joy-con/i.test(id)) return 'nintendo';
  return 'xbox';
}

export const padButtonName = (kind: PadKind, button: number): string =>
  NAMES[kind][button] ?? `Btn ${button + 1}`;

/** Triggers report how far they are pulled, and not every browser calls that pressed. */
const isDown = (pad: Gamepad, i: number): boolean => {
  const b = pad.buttons[i];
  return !!b && (b.pressed || b.value > 0.4);
};

export const downButtons = (pad: Gamepad): number[] =>
  pad.buttons.map((_, i) => i).filter((i) => isDown(pad, i));

function tilt(x = 0, y = 0): number {
  const r = Math.hypot(x, y);
  if (r < DEAD_ZONE) return 0;
  let m = 0;
  if (Math.abs(x) / r > LEAN) m |= x < 0 ? B.Left : B.Right;
  if (Math.abs(y) / r > LEAN) m |= y < 0 ? B.Up : B.Down;
  return m;
}

/** Everything one controller is asking for, as button bits. */
export function readPad(pad: Gamepad, map: PadBindings): number {
  let m = tilt(pad.axes[0], pad.axes[1]);
  if (isDown(pad, 12)) m |= B.Up;
  if (isDown(pad, 13)) m |= B.Down;
  if (isDown(pad, 14)) m |= B.Left;
  if (isDown(pad, 15)) m |= B.Right;
  for (const a of PAD_ACTIONS) if (map[a].some((i) => isDown(pad, i))) m |= B[a];
  // The right stick is a heavy attack in the direction it points.
  if (pad.mapping === 'standard') {
    const aim = tilt(pad.axes[2], pad.axes[3]);
    if (aim) m = (m & ~DIRECTIONS) | aim | B.Heavy;
  }
  if (isDown(pad, 9)) m |= PAD_START;
  if (isDown(pad, 0)) m |= PAD_OK;
  if (isDown(pad, 1)) m |= PAD_BACK;
  return m;
}
