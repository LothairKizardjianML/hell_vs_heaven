import { hasGlyph } from '../art/font';
import { B, BUTTON_NAMES, type ButtonName } from '../core/buttons';
import { PAD_ACTIONS, settings, type PadAction } from '../core/settings';
import {
  PAD_BACK,
  PAD_OK,
  PAD_START,
  PLAYER_BITS,
  downButtons,
  padButtonName,
  padKind,
  readPad,
  type PadKind,
} from './pads';

/** Menu commands. Any player or device can give them. */
export interface Nav {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  ok: boolean;
  back: boolean;
  pause: boolean;
  /** A controller in use was just unplugged or ran out of power. */
  lost: boolean;
}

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
    lost: false,
  };
  /** With one human, both key sets and every pad drive player one. */
  solo = true;
  /** When set, takes the next key instead of the game. */
  capture: ((code: string) => void) | null = null;
  /** When set, takes the next controller button instead of the game. */
  capturePad: ((button: number) => void) | null = null;
  /** A short message about controllers, and the frames it has left. */
  notice = { text: '', left: 0 };
  /** Called on the first key or click, to start sound. */
  onGesture: () => void = () => {};

  private readonly down = new Set<string>();
  /** Keys pressed since the last step, so that quick taps are never lost. */
  private readonly fresh = new Set<string>();
  private keysHeld = 0;
  private padHeld = 0;
  /** What each player touched last, so that hints name the right buttons. */
  private readonly device: ['keys' | 'pad', 'keys' | 'pad'] = ['keys', 'keys'];
  private readonly padOf: [Gamepad | null, Gamepad | null] = [null, null];
  /** After a capture, controllers stay quiet until every button is let go. */
  private muted = false;
  private wasDown = new Set<number>();
  private lost = false;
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
      if (this.capturePad && e.code === 'Escape') {
        e.preventDefault();
        this.capturePad = null;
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

    target.addEventListener('gamepadconnected', () => this.say('Controller connected'));
    target.addEventListener('gamepaddisconnected', (e) => {
      const { index } = e.gamepad;
      for (const i of [0, 1] as const)
        if (this.device[i] === 'pad' && this.padOf[i]?.index === index) {
          this.device[i] = 'keys';
          this.padOf[i] = null;
          this.lost = true;
        }
      this.say('Controller disconnected');
    });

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

  private say(text: string): void {
    this.notice = { text, left: 150 };
  }

  /** Reads every controller into `now`, and returns all of their bits together. */
  private samplePads(now: [number, number]): number {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p?.connected);
    const down = pads.flatMap(downButtons);
    const before = this.wasDown;
    this.wasDown = new Set(down);
    if (this.muted) {
      if (down.length) return 0;
      this.muted = false;
    }
    if (this.capturePad) {
      // Start always pauses, so it cannot be given away.
      // The press that opened the prompt does not count either.
      const button = down.find((i) => i < 12 && i !== 9 && !before.has(i));
      if (button !== undefined) {
        this.capturePad(button);
        this.capturePad = null;
        this.muted = true;
      }
      return 0;
    }
    let all = 0;
    pads.forEach((p, i) => {
      const m = readPad(p, settings.pad);
      all |= m;
      // A lone pad goes to player two, who has the more cramped half of the keyboard.
      const player = this.solo ? 0 : pads.length === 1 ? 1 : ((i % 2) as 0 | 1);
      now[player] |= m & PLAYER_BITS;
      if (!m) return;
      this.onGesture();
      this.device[player] = 'pad';
      this.padOf[player] = p;
    });
    return all;
  }

  /** Samples every device. Call once before each simulation step. */
  sample(): void {
    const keys: [number, number] = [this.keyMask(0), this.keyMask(1)];
    if (this.solo) {
      keys[0] |= keys[1];
      keys[1] = 0;
    }
    for (const i of [0, 1] as const) if (keys[i]) this.device[i] = 'keys';
    const now: [number, number] = [...keys];
    const pads = this.samplePads(now);
    for (const i of [0, 1] as const) {
      this.pressed[i] = now[i] & ~this.held[i];
      this.held[i] = now[i];
    }

    const any = this.pressed[0] | this.pressed[1];
    const keysNow = keys[0] | keys[1];
    const keysNew = keysNow & ~this.keysHeld;
    this.keysHeld = keysNow;
    const padNew = pads & ~this.padHeld;
    this.padHeld = pads;
    const key = (c: string): boolean => this.fresh.has(c);
    this.nav = {
      up: key('ArrowUp') || !!(any & B.Up),
      down: key('ArrowDown') || !!(any & B.Down),
      left: key('ArrowLeft') || !!(any & B.Left),
      right: key('ArrowRight') || !!(any & B.Right),
      // On a controller the bottom button accepts and the right one goes back, however
      // the actions are laid out.
      ok:
        key('Enter') ||
        key('NumpadEnter') ||
        !!(keysNew & (B.Attack | B.Jump)) ||
        !!(padNew & PAD_OK),
      back: key('Escape') || !!(keysNew & B.Dash) || !!(padNew & PAD_BACK),
      pause: key('Escape') || !!(padNew & PAD_START),
      lost: this.lost,
    };
    this.lost = false;
    if (this.notice.left > 0) this.notice.left--;
    this.fresh.clear();
  }

  /** Shakes the controller a player is holding. `power` runs from 0 to 1. */
  rumble(player: 0 | 1, power: number, ms: number): void {
    if (!settings.rumble || this.device[player] !== 'pad') return;
    const motor = this.padOf[player]?.vibrationActuator;
    motor
      ?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: power,
        weakMagnitude: Math.min(1, power * 0.8),
      })
      // Some controllers have no motors. That is not worth an error.
      .catch(() => {});
  }

  private kindOf(player: 0 | 1): PadKind {
    return padKind(this.padOf[player]?.id ?? this.padOf[0]?.id ?? this.padOf[1]?.id ?? '');
  }

  /** What to print for a player's button. */
  label(player: 0 | 1, b: ButtonName): string {
    if (this.device[player] !== 'pad') return this.keyLabel(player, b);
    const action = PAD_ACTIONS.find((a) => a === b);
    return action ? this.padLabel(action, player, 1) : 'Stick';
  }

  keyLabel(player: 0 | 1, b: ButtonName): string {
    return this.keyName(settings.keys[player][b]);
  }

  /** How a player moves: a pair of keys, or the stick. */
  moveLabel(player: 0 | 1): string {
    return this.device[player] === 'pad'
      ? 'Stick'
      : `${this.label(player, 'Left')} ${this.label(player, 'Right')}`;
  }

  /** What accepts in a menu. */
  okLabel(): string {
    return this.device.includes('pad')
      ? padButtonName(this.kindOf(this.device[0] === 'pad' ? 0 : 1), 0)
      : 'Enter';
  }

  backLabel(): string {
    return this.device.includes('pad')
      ? padButtonName(this.kindOf(this.device[0] === 'pad' ? 0 : 1), 1)
      : 'Esc';
  }

  /** Names of up to `max` controller buttons that do something. */
  padLabel(a: PadAction, player: 0 | 1 = 0, max = 2): string {
    const kind = this.kindOf(player);
    return settings.pad[a]
      .slice(0, max)
      .map((n) => padButtonName(kind, n))
      .join(' ');
  }

  keyName(code: string): string {
    if (NAMES[code]) return NAMES[code];
    const seen = this.layout?.get(code);
    if (seen && hasGlyph(seen)) return /^[a-z]$/.test(seen) ? seen.toUpperCase() : seen;
    return code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');
  }
}
