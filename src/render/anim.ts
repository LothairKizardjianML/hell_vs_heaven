import { FOE_LOOKS } from '../art/looks';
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

/** Lines up any swing with the drawn one: 0.35 is the first active frame, 0.6 the last. */
export function swingTime(t: number, startup: number, active: number, total: number): number {
  if (t < startup) return (0.34 * t) / startup;
  if (t < startup + active) return 0.42 + (0.18 * (t - startup)) / active;
  return 0.6 + (0.4 * (t - startup - active)) / Math.max(1, total - startup - active);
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
        id = f.moveCls === 'bow' ? 'cast' : 'stab';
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
      return loop('dash', 0);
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
      if (f.vy < 0) return loop('jump', 0);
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
  prepare(FOE_LOOKS.grunt[faction], [...common, 'light3']);
  prepare(FOE_LOOKS.caster[faction], [...common, 'cast']);
  prepare(FOE_LOOKS.brute[faction], [...common, 'heavy']);
  if (faction === 'heaven') prepare(FOE_LOOKS.mourner.heaven, [...common, 'raise', 'cast']);
  // The other side's bosses come as well, after those of this one.
  const boss = [...new Set(Object.values(BOSS_ANIM))];
  for (const side of [faction, otherFaction(faction)]) {
    prepare(FOE_LOOKS.boss[side], [...common, ...boss]);
    prepare(FOE_LOOKS.boss2[side], [...common, ...boss]);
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

export function enemySprite(e: Enemy, stride: number, time: number): Sprite {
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
      return chargerFrame(e.faction, beast, e.state === 'strike' ? time * 3 : stride / 40);
    case 'digger':
      return diggerFrame(beast, time * (e.state === 'windup' ? 3 : 0.7) + e.id * 0.3);
    case 'flyer':
      return flyerFrame(e.faction, beast, time * 1.6 + e.id * 0.3);
    case 'hopper': {
      const squash =
        e.state === 'windup'
          ? -1
          : e.grounded
            ? Math.sin(time * 5 + e.id) * 0.3
            : e.vy < 0
              ? 1
              : 0.5;
      return hopperFrame(e.faction, squash, time);
    }
    case 'invader': {
      const look = heroFor(e.faction, true, invaderArm(e.faction));
      const thrust = e.pattern === 'thrust';
      const swing: AnimId = thrust ? 'stab' : e.pattern === 'crush' ? 'heavy' : 'light1';
      if (e.state === 'windup')
        return rigFrame(look, swing, Math.min(0.34, (0.5 * e.t) / INVADER_WINDUP[e.pattern]));
      if (e.state === 'strike') {
        const second = e.pattern === 'combo' && e.t > 13;
        const t = second ? e.t - 13 : e.t;
        const at = thrust ? 0.48 + t * 0.012 : second ? 0.2 + t * 0.03 : 0.42 + t * 0.025;
        return rigFrame(look, second ? 'light2' : swing, Math.min(0.8, at));
      }
      if (e.state === 'recover') return rigFrame(look, swing, Math.min(1, 0.7 + e.t * 0.012));
      if (e.state === 'guard') return rigFrame(look, 'light1', 0.12);
      if (e.state === 'stun') return rigFrame(look, 'hurt', time * 4, true);
      if (!e.grounded) return rigFrame(look, e.vy < 0 ? 'jump' : 'fall', 0, e.vy >= 0);
      return Math.abs(e.vx) > 0.15
        ? rigFrame(look, 'run', stride / 40, true)
        : rigFrame(look, 'idle', time * 0.8, true);
    }
    default: {
      const look = FOE_LOOKS[e.kind === 'boss' && e.variant ? 'boss2' : e.kind][e.faction];
      const swing: AnimId =
        e.kind === 'boss'
          ? (BOSS_ANIM[e.pattern] ?? 'heavy')
          : e.kind === 'caster'
            ? 'cast'
            : e.kind === 'mourner'
              ? e.pattern === 'raise'
                ? 'raise'
                : 'cast'
              : e.kind === 'brute'
                ? 'heavy'
                : 'light3';
      const wind = {
        grunt: 21,
        caster: 34,
        brute: 36,
        mourner: e.pattern === 'raise' ? PRAYER.raise * 0.5 : PRAYER.smite,
        boss: 30,
      }[e.kind];
      if (e.state === 'windup')
        return rigFrame(look, swing, Math.min(0.34, (0.34 * e.t) / (wind * 0.6)));
      if (e.state === 'strike') return rigFrame(look, swing, Math.min(0.75, 0.42 + e.t * 0.025));
      if (e.state === 'recover') return rigFrame(look, swing, Math.min(1, 0.7 + e.t * 0.01));
      if (e.state === 'stun') return rigFrame(look, 'hurt', time * 4, true);
      return Math.abs(e.vx) > 0.15
        ? rigFrame(
            look,
            'run',
            stride / (e.kind === 'boss' ? 70 : e.kind === 'brute' ? 44 : 28),
            true,
          )
        : rigFrame(look, 'idle', time * 0.8, true);
    }
  }
}
