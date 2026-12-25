/** One player's input for one frame is a bit mask of these. */
export const B = {
  Left: 1,
  Right: 2,
  Up: 4,
  Down: 8,
  Jump: 16,
  Attack: 32,
  Heavy: 64,
  Dash: 128,
  Skill1: 256,
  Skill2: 512,
  Block: 1024,
  Bag: 2048,
  Skill3: 4096,
} as const;

export type ButtonName = keyof typeof B;
export const BUTTON_NAMES = Object.keys(B) as ButtonName[];
