import { B, BUTTON_NAMES, type ButtonName } from '../core/buttons';
import { settings } from '../core/settings';

/** Menu commands. Any player or device can give them. */
export interface Nav {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  ok: boolean;
  back: boolean;
  pause: boolean;
}

const PAD_BUTTONS: [number, number][] = [
  [0, B.Jump],
  [1, B.Dash],
  [2, B.Attack],
  [3, B.Heavy],
  [4, B.Skill1],
  [5, B.Skill2],
  [6, B.Skill1],
  [7, B.Skill2],
  [12, B.Up],
  [13, B.Down],
  [14, B.Left],
  [15, B.Right],
];
const START = 1 << 20;
const DEAD_ZONE = 0.45;

const NAMES: Record<string, string> = {
  Space: 'Space',
  ShiftLeft: 'L Shift',
  ShiftRight: 'R Shift',
  ControlLeft: 'L Ctrl',
  ControlRight: 'R Ctrl',
  AltLeft: 'L Alt',
  AltRight: 'R Alt',
  Enter: 'Enter',
  Backspace: 'Bksp',
  Tab: 'Tab',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
};

const NAV_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  'NumpadEnter',
  'Escape',
];

/** Reads keyboards and gamepads into one bit mask per player and step. */
export class Input {
  readonly held: [number, number] = [0, 0];
  readonly pressed: [number, number] = [0, 0];
  nav: Nav = {
    up: false,
    down: false,
    left: false,
    right: false,
    ok: false,
    back: false,
    pause: false,
  };
  /** With one human, both key sets and every pad drive player one. */
  solo = true;
  /** When set, takes the next key instead of the game. */
  capture: ((code: string) => void) | null = null;
  /** Called on the first key or click, to start sound. */
  onGesture: () => void = () => {};

  private readonly down = new Set<string>();
  /** Keys pressed since the last step, so that quick taps are never lost. */
  private readonly fresh = new Set<string>();
  private padMenu = 0;
  private layout: Map<string, string> | null = null;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      this.onGesture();
      if (this.capture) {
        e.preventDefault();
        const take = this.capture;
        this.capture = null;
        this.down.clear();
        take(e.code);
        return;
      }
      if (e.metaKey || e.ctrlKey) return;
      if (this.isBound(e.code) || NAV_KEYS.includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.fresh.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
    target.addEventListener('pointerdown', () => this.onGesture());

    // Shows the letters printed on this keyboard, where the browser can tell.
    const kb = (
      navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }
    ).keyboard;
    kb?.getLayoutMap().then(
      (m) => (this.layout = m),
      () => {},
    );
  }

  private isBound(code: string): boolean {
    return settings.keys.some((k) => BUTTON_NAMES.some((b) => k[b] === code));
  }

  private keyMask(player: 0 | 1): number {
    const keys = settings.keys[player];
    let m = 0;
    for (const b of BUTTON_NAMES) if (this.down.has(keys[b]) || this.fresh.has(keys[b])) m |= B[b];
    return m;
  }

  private padMask(pad: Gamepad): number {
    let m = 0;
    for (const [i, bit] of PAD_BUTTONS) if (pad.buttons[i]?.pressed) m |= bit;
    const [x, y] = pad.axes;
    if (x < -DEAD_ZONE) m |= B.Left;
    if (x > DEAD_ZONE) m |= B.Right;
    if (y < -DEAD_ZONE) m |= B.Up;
    if (y > DEAD_ZONE) m |= B.Down;
    if (pad.buttons[9]?.pressed) m |= START;
    return m;
  }

  /** Samples every device. Call once before each simulation step. */
  sample(): void {
    const now: [number, number] = [this.keyMask(0), this.keyMask(1)];
    const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p?.connected);
    let padAll = 0;
    pads.forEach((p, i) => {
      const m = this.padMask(p);
      padAll |= m;
      // A lone pad goes to player two, who has the more cramped half of the keyboard.
      now[pads.length === 1 ? 1 : ((i % 2) as 0 | 1)] |= m & ~START;
    });
    if (this.solo) {
      now[0] |= now[1];
      now[1] = 0;
    }
    for (const i of [0, 1] as const) {
      this.pressed[i] = now[i] & ~this.held[i];
      this.held[i] = now[i];
    }

    const any = this.pressed[0] | this.pressed[1];
    const padNew = padAll & ~this.padMenu;
    this.padMenu = padAll;
    const key = (c: string): boolean => this.fresh.has(c);
    this.nav = {
      up: key('ArrowUp') || !!(any & B.Up),
      down: key('ArrowDown') || !!(any & B.Down),
      left: key('ArrowLeft') || !!(any & B.Left),
      right: key('ArrowRight') || !!(any & B.Right),
      ok: key('Enter') || key('NumpadEnter') || !!(any & (B.Attack | B.Jump)),
      back: key('Escape') || !!(any & B.Dash),
      pause: key('Escape') || !!(padNew & START),
    };
    this.fresh.clear();
  }

  /** What to print for a player's button. */
  label(player: 0 | 1, b: ButtonName): string {
    return this.keyName(settings.keys[player][b]);
  }

  keyName(code: string): string {
    if (NAMES[code]) return NAMES[code];
    const seen = this.layout?.get(code);
    if (seen && /^[\x21-\x7e]$/.test(seen)) return seen.toUpperCase();
    return code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');
  }
}
