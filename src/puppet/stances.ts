import type { Stance } from '../art/poses';
import type { WeaponClass } from '../content/weapons';

/** How each weapon is carried: what a player sees most of the time. */
export const STANCES: Record<WeaponClass, Stance> = {
  hellfang: { af: -4, ef: 52, wp: -24, lean: 9 },
  scythe: { af: 26, ef: 62, wp: 62, lean: 8 },
  maul: { af: 30, ef: 96, wp: 128, lean: 5, two: 0 },
  claws: { af: 18, ef: 68, ab: 40, eb: 70, wp: 12, lean: 16, lf: 34, kf: 44, kb: 26 },
  blade: { af: 12, ef: 54, wp: 34, lean: 5 },
  lance: { af: 6, ef: 66, wp: 26, lean: 6 },
  censer: { af: 24, ef: 40, wp: -58, two: 0, lean: 3 },
  bow: { af: 34, ef: 30, wp: -12, two: 0, lean: 4 },
};
