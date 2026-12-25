import { BUTTON_NAMES, type ButtonName } from './buttons';

export type Bindings = Record<ButtonName, string>;

/** Actions a controller button can hold. Moving always uses the stick or the d-pad. */
export const PAD_ACTIONS = [
  'Jump',
  'Attack',
  'Heavy',
  'Dash',
  'Block',
  'Skill1',
  'Skill2',
  'Skill3',
  'Bag',
] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];
/** Standard gamepad button numbers. An action may sit on several. */
export type PadBindings = Record<PadAction, number[]>;

export interface Settings {
  music: number;
  sfx: number;
  /** Wind, fire, water and whatever else a place is full of. */
  ambience: number;
  shake: boolean;
  /** Controller vibration. */
  rumble: boolean;
  /** Whether training was opened before, so the title can stop pointing to it. */
  trained: boolean;
  /** Whether phase 1 is shorter from the second round on. */
  shortHunts: boolean;
  /** Physical key codes for each player, so they sit in the same place on any layout. */
  keys: [Bindings, Bindings];
  /** Shared by every controller. */
  pad: PadBindings;
}

export const DEFAULT_PAD: PadBindings = {
  Jump: [0],
  Attack: [2],
  Heavy: [3],
  Dash: [1],
  Block: [6],
  Skill1: [4],
  Skill2: [5],
  Skill3: [7],
  Bag: [8],
};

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
    Skill3: 'KeyY',
    Block: 'KeyE',
    Bag: 'KeyQ',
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
    Skill3: 'KeyP',
    Block: 'KeyU',
    Bag: 'BracketLeft',
  },
];

const KEY = 'hell-vs-heaven';

const defaults = (): Settings => ({
  music: 0.5,
  sfx: 0.7,
  ambience: 0.6,
  shake: true,
  rumble: true,
  trained: false,
  shortHunts: false,
  keys: [{ ...DEFAULT_KEYS[0] }, { ...DEFAULT_KEYS[1] }],
  pad: structuredClone(DEFAULT_PAD),
});

/** Keys for buttons that are newer than a save, where their own is taken already. */
const SPARE: Partial<Record<ButtonName, readonly string[]>> = {
  Skill3: ['BracketLeft', 'KeyH', 'Semicolon', 'Digit0'],
};

/**
 * Fills in buttons that older saves do not know. Where the player uses the default for something
 * else, a spare key takes its place, or none, so that one key never does two things.
 */
export function mergeKeys(
  saved: readonly (Partial<Bindings> | undefined)[] = [],
): [Bindings, Bindings] {
  const used = new Set(saved.flatMap((k) => Object.values(k ?? {})));
  const fill = (i: 0 | 1): Bindings => {
    const out = { ...DEFAULT_KEYS[i] };
    for (const b of BUTTON_NAMES) {
      const key = saved[i]?.[b];
      if (key !== undefined) out[b] = key;
      else if (used.has(out[b])) out[b] = SPARE[b]?.find((k) => !used.has(k)) ?? '';
      if (key === undefined && out[b]) used.add(out[b]);
    }
    return out;
  };
  return [fill(0), fill(1)];
}

/** Does the same for controllers. A new action takes its button from one that has another left. */
export function mergePad(saved: Partial<PadBindings> = {}): PadBindings {
  const out = { ...structuredClone(DEFAULT_PAD), ...structuredClone(saved) };
  for (const a of PAD_ACTIONS) {
    if (saved[a]) continue;
    for (const o of PAD_ACTIONS) {
      if (o === a || !out[a].some((n) => out[o].includes(n))) continue;
      const rest = out[o].filter((n) => !out[a].includes(n));
      if (rest.length) out[o] = rest;
      else out[a] = out[a].filter((n) => !out[o].includes(n));
    }
  }
  return out;
}

function load(): Settings {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      music: saved.music ?? base.music,
      sfx: saved.sfx ?? base.sfx,
      ambience: saved.ambience ?? base.ambience,
      shake: saved.shake ?? base.shake,
      rumble: saved.rumble ?? base.rumble,
      trained: saved.trained ?? base.trained,
      shortHunts: saved.shortHunts ?? base.shortHunts,
      keys: mergeKeys(saved.keys),
      pad: mergePad(saved.pad),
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
  settings.pad = structuredClone(DEFAULT_PAD);
  saveSettings();
}
