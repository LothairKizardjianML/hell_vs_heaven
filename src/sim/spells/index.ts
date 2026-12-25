import type { SkillId } from '../../content/skills';
import type { Fighter, ThingKind } from '../entities';
import type { ThingRule } from '../things';
import type { Cast } from './common';
import { fusedCasts, fusedThings } from './fused';
import { heavenCasts, heavenThings } from './heaven';
import { hellCasts, hellThings } from './hell';

export const SKILL_CASTS: Record<SkillId, Cast> = { ...hellCasts, ...heavenCasts, ...fusedCasts };

export const THINGS: Record<ThingKind, ThingRule> = {
  ...hellThings,
  ...heavenThings,
  ...fusedThings,
};

/** Frames of the cast in which each of these spells waits to be struck. */
const BARED: Partial<Record<SkillId, readonly [number, number]>> = {
  spite: [2, 32],
  deadman: [2, 36],
  emptyrobe: [2, 34],
};

/** Whether someone stands there asking to be struck. */
export function isBared(f: Fighter): boolean {
  const span = f.state === 'skill' && f.skill ? BARED[f.skill] : undefined;
  return span !== undefined && f.t >= span[0] && f.t <= span[1];
}
