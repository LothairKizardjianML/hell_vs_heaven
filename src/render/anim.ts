import { FOES } from '../art/foes';
import type { Body } from '../art/heroes';
import type { Sprite } from '../art/pixels';
import type { AnimId } from '../art/poses';
import {
  chargerFrame,
  diggerFrame,
  flyerFrame,
  heroFor,
  hopperFrame,
  LOOPING,
  prepare,
  rigFrame,
} from '../art/sprites';
import { otherFaction, type Faction } from '../content/factions';
import type { SkillId } from '../content/skills';
import { SKILLS } from '../content/skills';
import { clamp } from '../core/math';
import type { MoveId, Weapon } from '../content/weapons';
import { MOVES, starter } from '../content/weapons';
import { INVADER_WINDUP, PRAYER } from '../sim/enemies';
import type { Enemy, Fighter } from '../sim/entities';
import { SMALL } from '../sim/traits';

const MOVE_ANIM: Record<MoveId, AnimId> = {
  light1: 'light1',
  light2: 'light2',
  light3: 'light3',
  up: 'up',
  low: 'low',
  air: 'air',
  airUp: 'airUp',
  spike: 'spike',
  heavy: 'heavy',
  heavyUp: 'heavyUp',
  slam: 'slam',
};

/** How spells are cast, for those that are not simply thrown. */
const SKILL_ANIM: Partial<Record<SkillId, AnimId>> = {
  rush: 'dash',
  meteor: 'raise',
  eruption: 'raise',
  bloodpact: 'raise',
  bones: 'raise',
  keg: 'low',
  haul: 'dash',
  blackroad: 'dash',
  fumarole: 'raise',
  ossuary: 'raise',
  fleshwall: 'raise',
  blooddebt: 'raise',
  powderstar: 'raise',
  golgotha: 'raise',
  ascend: 'airUp',
  judgment: 'raise',
  aegis: 'raise',
  sanctuary: 'raise',
  likeness: 'dash',
  cherub: 'raise',
  rosewindow: 'raise',
  chapel: 'raise',
  evensong: 'raise',
  rapture: 'airUp',
  wrathday: 'airUp',
  noon: 'raise',
  zodiac: 'raise',
  mirrormoon: 'raise',
  secondself: 'raise',
  smallchoir: 'raise',
};
/** Those who bare themselves stand with open arms. */
const BARED: readonly SkillId[] = ['spite', 'deadman', 'emptyrobe'];

/** Lines up any swing with the drawn one, which hurts from 0.38 to 0.56. */
export function swingTime(t: number, startup: number, active: number, total: number): number {
  if (t < startup) return (0.37 * t) / startup;
  if (t < startup + active) return 0.4 + (0.16 * (t - startup)) / active;
  return 0.56 + (0.44 * (t - startup - active)) / Math.max(1, total - startup - active);
}

/** `stride` counts distance walked, so that feet match the ground. */
export function fighterSprite(f: Fighter, alt: boolean, stride: number, time: number): Sprite {
  const look = heroFor(f.faction, alt, f.build.weapon);
  const loop = (id: AnimId, t: number): Sprite => rigFrame(look, id, t, LOOPING.has(id));
  switch (f.state) {
    case 'attack': {
      const m = MOVES[f.moveCls][f.move];
      let id = MOVE_ANIM[f.move];
      if (
        (f.moveCls === 'lance' || f.moveCls === 'bow') &&
        (id === 'light1' || id === 'light2' || id === 'light3' || id === 'heavy')
      )
        id = f.moveCls === 'bow' ? 'shoot' : 'stab';
      const t =
        f.move === 'slam'
          ? Math.min(1, f.moveT / (m.startup * 2))
          : swingTime(f.moveT, m.startup, m.active, m.total);
      return loop(id, t);
    }
    case 'skill': {
      const id = f.skill!;
      if (BARED.includes(id)) return loop('idle', 0);
      return loop(SKILL_ANIM[id] ?? 'cast', swingTime(f.t, SKILLS[id].cast, 6, SKILLS[id].total));
    }
    case 'dash':
      return loop('dash', Math.min(1, f.t / 10));
    case 'stun':
      return loop('hurt', time * 4);
    case 'dizzy':
      return loop('hurt', time);
    case 'ledge':
      return loop('ledge', 0);
    case 'shield':
    case 'lag':
      return loop('crouch', 0);
    default:
      if (f.grounded) {
        if (Math.abs(f.vx) > 0.4) return loop('run', stride / 46);
        return f.downHeld > 0 ? loop('crouch', 0) : loop('idle', time * 0.8);
      }
      if (f.wall !== 0 && f.vy > 0 && f.vy < 1.8) return loop('wall', 0);
      if (f.vy < 0) return loop('jump', Math.max(0, Math.min(1, 1 + f.vy / 6)));
      return f.glide > 0 && f.vy < 2 ? loop('glide', time * 2) : loop('fall', time * 3);
  }
}

/** A fighter as they would stand, or a moment of their swing, for whatever takes after them. */
export function poseSprite(
  f: Fighter,
  alt: boolean,
  state: 'idle' | 'light' | 'heavy',
  k: number,
): Sprite {
  const look = heroFor(f.faction, alt, f.build.weapon);
  if (state === 'idle') return rigFrame(look, 'idle', k, true);
  return rigFrame(look, state === 'heavy' ? 'heavy' : 'light1', clamp(k, 0, 1), false);
}

const BOSS_ANIM: Record<string, AnimId> = {
  slam: 'heavy',
  charge: 'light3',
  slash: 'light1',
  leap: 'air',
  ring: 'raise',
  call: 'raise',
  pillars: 'raise',
  fan: 'cast',
  blink: 'heavy',
  rain: 'raise',
  spiral: 'cast',
};

const invaderArm = (f: Faction): Weapon => ({ ...starter(f), rarity: 2 });

/** Gets the foes of one side ready while the first room is still calm. The boss comes later on. */
export function prepareFoes(faction: Faction): void {
  const common = ['run', 'idle', 'hurt'] as const;
  prepare(FOES.grunt[faction], [...common, 'light3']);
  prepare(FOES.caster[faction], [...common, faction === 'heaven' ? 'shoot' : 'cast']);
  prepare(FOES.brute[faction], [...common, 'heavy']);
  if (faction === 'heaven') prepare(FOES.mourner.heaven, [...common, 'raise', 'cast']);
  // The other side's bosses come as well, after those of this one.
  const boss = [...new Set(Object.values(BOSS_ANIM))];
  for (const side of [faction, otherFaction(faction)]) {
    prepare(FOES.boss[side], [...common, ...boss]);
    prepare(FOES.boss2[side], [...common, ...boss]);
  }
  prepare(heroFor(otherFaction(faction), true, invaderArm(otherFaction(faction))), [
    ...common,
    'light1',
    'light2',
    'heavy',
    'stab',
    'jump',
    'fall',
  ]);
}

/** When an invader's second cut comes, as in the simulation. */
const SECOND_CUT = 20;

/** How many steps a foe takes over each part of a blow: raise it, hurt with it, follow through, stand up. */
const PACE: Record<string, readonly [number, number, number, number]> = {
  grunt: [21, 9, 14, 26],
  caster: [34, 0, 0, 22],
  brute: [36, 7, 16, 40],
  mourner: [PRAYER.smite, 0, 0, 30],
  boss: [30, 8, 26, 34],
};

/** The same swing for a foe: it is raised early and held there, so that it can be read. */
function foeTime(
  state: Enemy['state'],
  t: number,
  pace: readonly [number, number, number, number],
) {
  const [wind, active, strike, stand] = pace;
  if (state === 'windup') {
    const k = Math.min(1, t / (wind * 0.62));
    return 0.35 * k * (2 - k);
  }
  if (state === 'strike')
    return t < active
      ? 0.4 + (0.16 * t) / active
      : Math.min(0.72, 0.56 + (0.16 * (t - active)) / Math.max(1, strike - active));
  const from = strike ? 0.72 : 0.4;
  return Math.min(1, from + ((1 - from) * t) / stand);
}

/** Elites stand out by a quarter. */
export const ELITE = 1.25;

export function enemySprite(e: Enemy, stride: number, time: number): Sprite {
  const size = e.elite ? ELITE : e.small ? SMALL : 1;
  const rig = (look: Body, id: AnimId, t: number, loops = false): Sprite =>
    rigFrame(look, id, t, loops, size);
  const beast =
    e.state === 'stun'
      ? 'hurt'
      : e.state === 'windup'
        ? 'windup'
        : e.state === 'strike'
          ? 'strike'
          : 'move';
  switch (e.kind) {
    case 'charger':
      return chargerFrame(e.faction, beast, e.state === 'strike' ? time * 3 : stride / 40, size);
    case 'digger':
      return diggerFrame(beast, time * (e.state === 'windup' ? 3 : 0.7) + e.id * 0.3, size);
    case 'flyer':
      return flyerFrame(e.faction, beast, time * 1.6 + e.id * 0.3, size);
    case 'hopper': {
      const squash =
        e.state === 'windup'
          ? -1
          : e.grounded
            ? Math.sin(time * 5 + e.id) * 0.3
            : e.vy < 0
              ? 1
              : 0.5;
      return hopperFrame(e.faction, squash, time, size);
    }
    case 'invader': {
      const look = heroFor(e.faction, true, invaderArm(e.faction));
      const thrust = e.pattern === 'thrust';
      const swing: AnimId = thrust ? 'stab' : e.pattern === 'crush' ? 'heavy' : 'light1';
      const pace = [
        INVADER_WINDUP[e.pattern],
        thrust ? 12 : 6,
        thrust ? 18 : 16,
        e.pattern === 'crush' ? 42 : 30,
      ] as const;
      if (e.state === 'strike' && e.pattern === 'combo') {
        // Two cuts: the second is raised out of the end of the first.
        const second = e.t > SECOND_CUT - 5;
        const k = e.t < SECOND_CUT ? 0.36 : foeTime('strike', e.t - SECOND_CUT, pace);
        return rig(look, second ? 'light2' : swing, second ? k : foeTime('strike', e.t, pace));
      }
      if (e.state === 'recover' && e.pattern === 'combo')
        return rig(look, 'light2', foeTime(e.state, e.t, pace));
      if (e.state === 'windup' || e.state === 'strike' || e.state === 'recover')
        return rig(look, swing, foeTime(e.state, e.t, pace));
      if (e.state === 'guard') return rig(look, 'light1', 0.12);
      if (e.state === 'stun') return rig(look, 'hurt', time * 4, true);
      if (!e.grounded) return rig(look, e.vy < 0 ? 'jump' : 'fall', 0, e.vy >= 0);
      return Math.abs(e.vx) > 0.15
        ? rig(look, 'run', stride / 40, true)
        : rig(look, 'idle', time * 0.8, true);
    }
    default: {
      const look = FOES[e.kind === 'boss' && e.variant ? 'boss2' : e.kind][e.faction];
      const bow = e.kind === 'caster' && e.faction === 'heaven';
      const swing: AnimId =
        e.kind === 'boss'
          ? (BOSS_ANIM[e.pattern] ?? 'heavy')
          : e.kind === 'caster'
            ? bow
              ? 'shoot'
              : 'cast'
            : e.kind === 'mourner'
              ? e.pattern === 'raise'
                ? 'raise'
                : 'cast'
              : e.kind === 'brute'
                ? 'heavy'
                : 'light3';
      const pace =
        e.kind === 'mourner' && e.pattern === 'raise'
          ? ([PRAYER.raise * 0.6, 0, 0, 30] as const)
          : PACE[e.kind];
      if (e.state === 'windup' || e.state === 'strike' || e.state === 'recover')
        return rig(look, swing, foeTime(e.state, e.t, pace));
      if (e.state === 'stun') return rig(look, 'hurt', time * 4, true);
      return Math.abs(e.vx) > 0.15
        ? rig(look, 'run', stride / (e.kind === 'boss' ? 70 : e.kind === 'brute' ? 44 : 28), true)
        : rig(look, 'idle', time * 0.8, true);
    }
  }
}
