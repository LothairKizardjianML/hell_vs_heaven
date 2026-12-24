import type { ButtonName } from './buttons';

export type Bindings = Record<ButtonName, string>;

export interface Settings {
  music: number;
  sfx: number;
  shake: boolean;
  /** Physical key codes for each player, so they sit in the same place on any layout. */
  keys: [Bindings, Bindings];
}

export const DEFAULT_KEYS: [Bindings, Bindings] = [
  {
    Left: 'KeyA',
    Right: 'KeyD',
    Up: 'KeyW',
    Down: 'KeyS',
    Jump: 'Space',
    Attack: 'KeyF',
    Heavy: 'KeyG',
    Dash: 'ShiftLeft',
    Skill1: 'KeyR',
    Skill2: 'KeyT',
  },
  {
    Left: 'ArrowLeft',
    Right: 'ArrowRight',
    Up: 'ArrowUp',
    Down: 'ArrowDown',
    Jump: 'KeyM',
    Attack: 'KeyK',
    Heavy: 'KeyL',
    Dash: 'KeyJ',
    Skill1: 'KeyI',
    Skill2: 'KeyO',
  },
];

const KEY = 'hell-vs-heaven';

const defaults = (): Settings => ({
  music: 0.5,
  sfx: 0.7,
  shake: true,
  keys: [{ ...DEFAULT_KEYS[0] }, { ...DEFAULT_KEYS[1] }],
});

function load(): Settings {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      music: saved.music ?? base.music,
      sfx: saved.sfx ?? base.sfx,
      shake: saved.shake ?? base.shake,
      keys: [
        { ...base.keys[0], ...saved.keys?.[0] },
        { ...base.keys[1], ...saved.keys?.[1] },
      ],
    };
  } catch {
    // Storage can be blocked or hold something unreadable. Defaults always work.
    return base;
  }
}

export const settings: Settings = load();

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Playing without saved settings is fine.
  }
}

export function resetKeys(): void {
  settings.keys = [{ ...DEFAULT_KEYS[0] }, { ...DEFAULT_KEYS[1] }];
  saveSettings();
}
