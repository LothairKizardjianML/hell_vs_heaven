import { text } from '../art/font';
import { setVolume } from '../audio/engine';
import { play } from '../audio/sfx';
import { FACTIONS } from '../content/factions';
import { ROUTES } from '../content/movesets';
import { ARSENAL, WEAPON_CLASSES, WEAPON_SPECS, type WeaponClass } from '../content/weapons';
import { BUTTON_NAMES, type ButtonName } from '../core/buttons';
import { PAD_ACTIONS, resetKeys, saveSettings, settings } from '../core/settings';
import { bar, menuList, panel, rect } from '../render/ui';
import { sayStep } from '../sim/routes';
import { fillButtons } from '../sim/training';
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
  Skill1: 'Spell 1',
  Skill2: 'Spell 2',
  Skill3: 'Spell 3',
  Block: 'Block (hold)',
  Bag: 'Bag',
};

/** Two keyboard halves, then one layout shared by every controller. */
const COLUMNS = [
  { title: 'Player 1', color: 0xff9a70 },
  { title: 'Player 2', color: 0xffe07a },
  { title: 'Controller', color: 0x9ad8ff },
] as const;
const ROW_H = 16;
/** The order on the page. New buttons come last among the bits, but not here. */
const ORDER: readonly ButtonName[] = [
  ...BUTTON_NAMES.filter((b) => b !== 'Block' && b !== 'Bag'),
  'Block',
  'Bag',
];

export class ControlsPage implements Page {
  private row = 0;
  private col = 0;

  constructor(private readonly game: Game) {}

  update(): boolean {
    const { nav, capture, capturePad } = this.game.input;
    if (capture || capturePad) return false;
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
      this.col = (this.col + (nav.right ? 1 : 2)) % 3;
      play('move');
    }
    if (nav.ok) {
      const b = ORDER[this.row];
      if (this.col === 2 && this.row < 4) {
        play('deny');
        return false;
      }
      play('select');
      if (this.row === BUTTON_NAMES.length) resetKeys();
      else if (this.col === 2) this.rebindPad(b);
      else {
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

  private rebindPad(b: ButtonName): void {
    const action = PAD_ACTIONS.find((a) => a === b)!;
    this.game.input.capturePad = (button) => {
      const { pad } = settings;
      const old = pad[action];
      // Whatever used this button takes over the freed ones, unless it has another left.
      for (const a of PAD_ACTIONS) {
        if (a === action || !pad[a].includes(button)) continue;
        const rest = pad[a].filter((n) => n !== button);
        pad[a] = rest.length ? rest : old;
      }
      pad[action] = [button];
      saveSettings();
    };
  }

  draw(g: G): void {
    const { input, time } = this.game;
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.8);
    text(g, 'Controls', SCREEN_W / 2, 18, { align: 'center', scale: 3, color: 0xffe0b0 });
    panel(g, 50, 48, 540, 262, 0x8a78a8);
    COLUMNS.forEach((c, i) =>
      text(g, c.title, 290 + i * 112, 56, { align: 'center', color: c.color }),
    );
    ORDER.forEach((b, i) => {
      const y = 69 + i * ROW_H;
      const pad = PAD_ACTIONS.find((a) => a === b);
      text(g, LABELS[b], 66, y + 4, { color: i === this.row ? 0xffffff : 0xb0a48c });
      COLUMNS.forEach((_, p) => {
        const on = i === this.row && p === this.col;
        const wait = on && (input.capture !== null || input.capturePad !== null);
        panel(g, 240 + p * 112, y, 100, 15, on ? 0xffb040 : 0x6a5836, on);
        const name = p < 2 ? input.keyLabel(p as 0 | 1, b) : pad ? input.padLabel(pad) : 'Stick';
        const label = !wait
          ? name || 'None'
          : time % 0.6 < 0.4
            ? `Press a ${p < 2 ? 'key' : 'button'}`
            : '';
        text(g, label, 290 + p * 112, y + 4, { align: 'center', color: on ? 0xffffff : 0xd4c8e0 });
      });
    });
    const on = this.row === BUTTON_NAMES.length;
    panel(g, 240, 284, 160, 18, on ? 0xffb040 : 0x6a5836, on);
    text(g, 'Reset to defaults', 320, 289, { align: 'center', color: on ? 0xffffff : 0xb0a48c });
    text(
      g,
      'Controllers also use the d-pad to move and the right stick for heavy attacks',
      320,
      318,
      {
        align: 'center',
        color: 0xa89c84,
      },
    );
    text(g, `${input.okLabel()} to change, ${input.backLabel()} to go back`, 320, 332, {
      align: 'center',
      color: 0xa89c84,
    });
  }
}

const VOLUMES = ['music', 'sfx', 'ambience'] as const;
const ROWS = [
  'Music',
  'Effects',
  'Surroundings',
  'Screen shake',
  'Controller vibration',
  'Listening room',
  'Back',
];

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
      this.row = (this.row + (nav.down ? 1 : ROWS.length - 1)) % ROWS.length;
      play('move');
    }
    const step = (nav.right ? 0.1 : 0) - (nav.left ? 0.1 : 0);
    const kind = VOLUMES[this.row];
    if (kind && step !== 0) {
      settings[kind] = Math.round(Math.max(0, Math.min(1, settings[kind] + step)) * 10) / 10;
      setVolume(kind, settings[kind]);
      saveSettings();
      play('slide');
    }
    if (this.row === 3 && (step !== 0 || nav.ok)) {
      settings.shake = !settings.shake;
      saveSettings();
      play('select');
    }
    if (this.row === 4 && (step !== 0 || nav.ok)) {
      settings.rumble = !settings.rumble;
      saveSettings();
      play('select');
    }
    if (this.row === 5 && nav.ok) {
      play('select');
      location.search = '?listen';
    }
    if (this.row === 6 && nav.ok) {
      play('back');
      return true;
    }
    return false;
  }

  draw(g: G): void {
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.8);
    text(g, 'Settings', 320, 60, { align: 'center', scale: 3, color: 0xffe0b0 });
    ROWS.forEach((label, i) => {
      const y = 104 + i * 32;
      const on = i === this.row;
      panel(g, 180, y, 280, 26, on ? 0xffb040 : 0x6a5836, on);
      const centred = i > 4;
      text(g, label, centred ? 320 : 194, y + 9, {
        align: centred ? 'center' : 'left',
        color: on ? 0xffffff : 0xb0a48c,
      });
      const kind = VOLUMES[i];
      if (kind) bar(g, 310, y + 9, 134, 8, settings[kind], [0xffc040, 0x60c8ff, 0x90b080][i]);
      if (i === 3 || i === 4)
        text(g, (i === 3 ? settings.shake : settings.rumble) ? 'On' : 'Off', 444, y + 9, {
          align: 'right',
        });
    });
  }
}

/** Puts the player's own button names into a text. */
export const spell = (game: Game, words: string): string =>
  fillButtons(words, (b) => {
    const name = game.input.label(0, b);
    // The stick has one name for every direction, so the way to push it is spelled out.
    return name === 'Stick' ? `${name} ${b.toLowerCase()}` : name;
  });

/** What can be strung together with each weapon. */
class StringsPage implements Page {
  constructor(
    private readonly game: Game,
    private at: number,
  ) {}

  update(): boolean {
    const { nav } = this.game.input;
    if (nav.back || nav.ok) {
      play('back');
      return true;
    }
    if (nav.left || nav.right) {
      const n = WEAPON_CLASSES.length;
      this.at = (this.at + (nav.right ? 1 : n - 1)) % n;
      play('move');
    }
    return false;
  }

  draw(g: G): void {
    const cls = WEAPON_CLASSES[this.at];
    const { name, label } = WEAPON_SPECS[cls];
    const side = ARSENAL.hell.includes(cls) ? 'hell' : 'heaven';
    const { color } = FACTIONS[side];
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.86);
    text(g, name, 320, 44, { align: 'center', scale: 3, color: 0xffe0b0 });
    text(g, `< ${label} >`, 320, 78, { align: 'center', color });
    ROUTES[cls].forEach((r, i) => {
      const y = 104 + i * 58;
      panel(g, 70, y, 500, 48, color, false);
      text(g, r.name, 320, y + 9, { align: 'center', scale: 1.5, color: 0xffe0b0 });
      const steps = r.steps.map((s) => spell(this.game, sayStep(s)));
      text(g, steps.join('  >  '), 320, y + 31, { align: 'center', color: 0xffffff });
    });
    const more = [
      'Hold the direction and press each blow as the one before lands. None comes twice in a string.',
      'Three different blows in a row open the last one of the weapon.',
    ];
    more.forEach((line, i) =>
      text(g, line, 320, 288 + i * 14, { align: 'center', color: 0xc8bca0 }),
    );
    text(g, 'Left and right: other weapons', 320, 330, { align: 'center', color: 0xa89c84 });
  }
}

const PAUSED = ['Resume', 'Strings of blows', 'Controls', 'Settings', 'Quit to title'];

/** Stops the game and offers a way out. */
export class PauseMenu {
  open = false;
  private sel = 0;
  private page: Page | null = null;

  constructor(
    private readonly game: Game,
    private readonly quit: () => void,
    /** The weapon in hand, to begin with on the page of strings. */
    private readonly arm: () => WeaponClass = () => 'hellfang',
  ) {}

  /** Returns true while the game must stand still. */
  update(): boolean {
    const { nav } = this.game.input;
    if (!this.open) {
      if (nav.pause || nav.lost) {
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
      this.sel = (this.sel + (nav.down ? 1 : PAUSED.length - 1)) % PAUSED.length;
      play('move');
    }
    if (nav.pause || nav.back || (nav.ok && this.sel === 0)) {
      play('back');
      this.open = false;
    } else if (nav.ok) {
      play('select');
      if (this.sel === 1)
        this.page = new StringsPage(this.game, WEAPON_CLASSES.indexOf(this.arm()));
      else if (this.sel === 2) this.page = new ControlsPage(this.game);
      else if (this.sel === 3) this.page = new SettingsPage(this.game);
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
    rect(g, 0, 0, SCREEN_W, SCREEN_H, 0x080606, 0.72);
    text(g, 'Paused', 320, 96, { align: 'center', scale: 4, color: 0xffe0b0 });
    menuList(g, PAUSED, this.sel, 320, 160, this.game.time, 24);
  }
}
