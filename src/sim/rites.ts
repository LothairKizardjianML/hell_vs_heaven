import type { RiteId } from '../content/rites';
import { SKILLS, type SkillId } from '../content/skills';
import type { Fighter } from './entities';
import { hit, midY } from './spells/common';
import { SKILL_CASTS } from './spells';
import type { World } from './world';

/** What the rites of a spell do at the moment it is cast. */

/** Frames until a spell that is said twice comes again. */
const BREATH = 46;
/** How long a weapon stays wet. */
const WET = 5 * 60;
const ELBOW = { r: 38, dmg: 3 } as const;
const HUSH = 120;
/** What a cast costs that is wholly on credit: a share of all health, or percent in the arena. */
const CREDIT = { run: 0.26, arena: 20 } as const;

export const hasRite = (f: Fighter, slot: number, rite: RiteId): boolean =>
  f.build.skills[slot]?.rites?.includes(rite) === true;

/** What it would cost to cast a spell right now, with the time it still needs. */
export function creditOf(w: World, f: Fighter, slot: number): number {
  const k = f.cd[slot] / f.cdMax[slot];
  return k * (w.mode === 'run' ? CREDIT.run * f.stats.maxHp : CREDIT.arena);
}

/** Whether a spell can be cast at once: ready, kept for later, or paid for in blood. */
export function castable(w: World, f: Fighter, slot: number): boolean {
  if (f.cd[slot] <= 0 || f.spare[slot]) return true;
  return hasRite(f, slot, 'credit') && (w.mode === 'arena' || f.hp > creditOf(w, f, slot) + 1);
}

/** Pays for a cast: with time, with the one that was kept, or with blood. */
export function pay(w: World, f: Fighter, slot: number, time: number): void {
  if (f.cd[slot] > 0) {
    if (f.spare[slot]) {
      f.spare[slot] = false;
      return;
    }
    const price = creditOf(w, f, slot);
    if (w.mode === 'run') f.hp -= price;
    else f.percent = Math.min(999, f.percent + price);
    f.flash = 5;
    w.emit('explode', f.x, midY(f), { n: 12, tag: 'rage' });
  }
  f.cd[slot] = f.cdMax[slot] = time;
}

/** Keeps a second cast once the first has had its time. */
export function keepSpare(f: Fighter, slot: number): void {
  if (f.cd[slot] > 0 || f.spare[slot] || !hasRite(f, slot, 'kept')) return;
  f.spare[slot] = true;
  f.cd[slot] = f.cdMax[slot] = Math.round(
    SKILLS[f.build.skills[slot]!.id].cooldown * 60 * f.stats.cooldown,
  );
}

/** As a spell is begun. */
export function begin(w: World, f: Fighter, slot: number): void {
  if (hasRite(f, slot, 'elbow'))
    w.blast(f.x, midY(f), ELBOW.r, f.team, hit(f, ELBOW.dmg, 38, 3.9, 0.01, { source: 'zone' }));
  if (hasRite(f, slot, 'updraft')) {
    f.jumpsLeft = Math.max(f.jumpsLeft, f.stats.airJumps);
    f.dashesLeft = Math.max(f.dashesLeft, f.stats.airDashes);
    f.dashCd = 0;
  }
  if (hasRite(f, slot, 'anoint')) f.wet = WET;
  if (!hasRite(f, slot, 'hush')) return;
  for (const s of w.shots) {
    if (s.dead || s.team === f.team || Math.hypot(s.x - f.x, s.y - midY(f)) > HUSH) continue;
    s.dead = true;
    w.emit('fade', s.x, s.y, { tag: 'shot', id: s.id });
  }
}

/** As a spell leaves the hand. */
export function loosed(w: World, f: Fighter, slot: number, id: SkillId): void {
  if (!hasRite(f, slot, 'twice')) return;
  f.uttered[slot] = !f.uttered[slot];
  if (!f.uttered[slot]) return;
  w.after(BREATH, () => {
    if (f.state === 'dead') return;
    SKILL_CASTS[id].fire?.(w, f, 1);
    w.emit('again', f.x, midY(f), { id: f.id, tag: id });
  });
}
