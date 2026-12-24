import { text } from '../art/font';
import { setVolume } from '../audio/engine';
import { play } from '../audio/sfx';
import { BUTTON_NAMES, type ButtonName } from '../core/buttons';
import { resetKeys, saveSettings, settings } from '../core/settings';
import { bar, menuList, panel, rect } from '../render/ui';
import { SCREEN_H, SCREEN_W, type Game } from './game';

type G = CanvasRenderingContext2D;

/** A page of options. `update` returns true once it is closed. */
interface Page {
  update(): boolean;
  draw(g: G): void;
}

const LABELS: Record<ButtonName, string> = {
  Left: 'Left',
  Right: 'Right',
  Up: 'Up, use',
  Down: 'Down, drop',
  Jump: 'Jump',
  Attack: 'Attack',
  Heavy: 'Heavy (hold to charge)',
  Dash: 'Dash, dodge',
  Skill1: 'Skill 1',
  Skill2: 'Skill 2',
};

export class ControlsPage implements Page {
  private row = 0;
  private col: 0 | 1 = 0;

  constructor(private readonly game: Game) {}

  update(): boolean {
    const { nav, capture } = this.game.input;
    if (capture) return false;
    const rows = BUTTON_NAMES.length + 1;
    if (nav.back) {
      play('back');
      return true;
    }
    if (nav.up || nav.down) {
      this.row = (this.row + (nav.down ? 1 : rows - 1)) % rows;
      play('move');
    }
    if (nav.left || nav.right) {
      this.col = this.col === 0 ? 1 : 0;
      play('move');
    }
    if (nav.ok) {
      play('select');
      if (this.row === BUTTON_NAMES.length) resetKeys();
      else {
        const b = BUTTON_NAMES[this.row];
        const player = this.col;
        this.game.input.capture = (code) => {
          if (code === 'Escape') return;
          // A key can only do one thing, so its old use takes over the freed key.
          const old = settings.keys[player][b];
          for (const k of settings.keys)
            for (const n of BUTTON_NAMES) if (k[n] === code) k[n] = old;
          settings.keys[player][b] = code;
          saveSettings();
        };
      }
    }
    return false;
  }

  draw(g: G): void {
    const { input, time } = this.game;
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x08040c, 0.8);
    text(g, 'Controls', SCREEN_W / 2, 18, { align: 'center', scale: 3, color: 0xffe0b0 });
    panel(g, 110, 50, 420, 264, 0x8a78a8);
    text(g, 'Player 1', 350, 60, { align: 'center', color: 0xff9a70 });
    text(g, 'Player 2', 460, 60, { align: 'center', color: 0xffe07a });
    BUTTON_NAMES.forEach((b, i) => {
      const y = 76 + i * 20;
      text(g, LABELS[b], 128, y + 5, { color: i === this.row ? 0xffffff : 0xb4a8c4 });
      for (const p of [0, 1] as const) {
        const on = i === this.row && p === this.col;
        const wait = on && input.capture !== null;
        panel(g, 305 + p * 110, y, 90, 17, on ? 0xffb040 : 0x5a4a70, on);
        const label = wait ? (time % 0.6 < 0.4 ? 'Press a key' : '') : input.label(p, b);
        text(g, label, 350 + p * 110, y + 5, { align: 'center', color: on ? 0xffffff : 0xd4c8e0 });
      }
    });
    const on = this.row === BUTTON_NAMES.length;
    panel(g, 240, 284, 160, 18, on ? 0xffb040 : 0x5a4a70, on);
    text(g, 'Reset to defaults', 320, 289, { align: 'center', color: on ? 0xffffff : 0xb4a8c4 });
    text(g, 'Gamepad: stick, A jump, X attack, Y heavy, B dash, bumpers for skills', 320, 324, {
      align: 'center',
      color: 0xa89cb8,
    });
    text(g, 'Enter to change, Esc to go back', 320, 338, { align: 'center', color: 0xa89cb8 });
  }
}

export class SettingsPage implements Page {
  private row = 0;

  constructor(private readonly game: Game) {}

  update(): boolean {
    const { nav } = this.game.input;
    if (nav.back) {
      play('back');
      return true;
    }
    if (nav.up || nav.down) {
      this.row = (this.row + (nav.down ? 1 : 3)) % 4;
      play('move');
    }
    const step = (nav.right ? 0.1 : 0) - (nav.left ? 0.1 : 0);
    if (this.row < 2 && step !== 0) {
      const kind = this.row === 0 ? 'music' : 'sfx';
      settings[kind] = Math.round(Math.max(0, Math.min(1, settings[kind] + step)) * 10) / 10;
      setVolume(kind, settings[kind]);
      saveSettings();
      play('move');
    }
    if (this.row === 2 && (step !== 0 || nav.ok)) {
      settings.shake = !settings.shake;
      saveSettings();
      play('select');
    }
    if (this.row === 3 && nav.ok) {
      play('back');
      return true;
    }
    return false;
  }

  draw(g: G): void {
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x08040c, 0.8);
    text(g, 'Settings', 320, 60, { align: 'center', scale: 3, color: 0xffe0b0 });
    const rows = ['Music', 'Effects', 'Screen shake', 'Back'];
    rows.forEach((label, i) => {
      const y = 116 + i * 34;
      const on = i === this.row;
      panel(g, 180, y, 280, 26, on ? 0xffb040 : 0x5a4a70, on);
      text(g, label, i === 3 ? 320 : 194, y + 9, {
        align: i === 3 ? 'center' : 'left',
        color: on ? 0xffffff : 0xb4a8c4,
      });
      if (i < 2)
        bar(
          g,
          310,
          y + 9,
          134,
          8,
          i === 0 ? settings.music : settings.sfx,
          i === 0 ? 0xffc040 : 0x60c8ff,
        );
      if (i === 2) text(g, settings.shake ? 'On' : 'Off', 444, y + 9, { align: 'right' });
    });
  }
}

/** Stops the game and offers a way out. */
export class PauseMenu {
  open = false;
  private sel = 0;
  private page: Page | null = null;

  constructor(
    private readonly game: Game,
    private readonly quit: () => void,
  ) {}

  /** Returns true while the game must stand still. */
  update(): boolean {
    const { nav } = this.game.input;
    if (!this.open) {
      if (nav.pause) {
        this.open = true;
        this.sel = 0;
        play('select');
        return true;
      }
      return false;
    }
    if (this.page) {
      if (this.page.update()) this.page = null;
      return true;
    }
    if (nav.up || nav.down) {
      this.sel = (this.sel + (nav.down ? 1 : 3)) % 4;
      play('move');
    }
    if (nav.pause || (nav.ok && this.sel === 0)) {
      play('back');
      this.open = false;
    } else if (nav.ok) {
      play('select');
      if (this.sel === 1) this.page = new ControlsPage(this.game);
      else if (this.sel === 2) this.page = new SettingsPage(this.game);
      else this.quit();
    }
    return true;
  }

  draw(g: G): void {
    if (!this.open) return;
    if (this.page) {
      this.page.draw(g);
      return;
    }
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x08040c, 0.72);
    text(g, 'Paused', 320, 96, { align: 'center', scale: 4, color: 0xffe0b0 });
    menuList(
      g,
      ['Resume', 'Controls', 'Settings', 'Quit to title'],
      this.sel,
      320,
      160,
      this.game.time,
      24,
    );
  }
}
