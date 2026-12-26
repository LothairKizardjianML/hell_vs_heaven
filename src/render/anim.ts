import { blowTime, type AnimId } from '../art/poses';
import type { Faction } from '../content/factions';
import type { SkillId } from '../content/skills';
import { SKILLS } from '../content/skills';
import { MOVES, starter } from '../content/weapons';
import { SMALL_BEASTS } from '../puppet/beasts';
import { groom } from '../puppet/beasts/stage';
import { heroDoll } from '../puppet/cast';
import type { Doll } from '../puppet/doll';
import { FOE_DOLLS, FOE_SIZE, type FoeKind } from '../puppet/foes';
import { dress } from '../puppet/puppet';
import { INVADER_WINDUP, PRAYER } from '../sim/enemies';
import type { Enemy, Fighter } from '../sim/entities';
import { SMALL } from '../sim/traits';
import { lordLook, lordMotion, lordSize } from './lords';
import type { Motion, Painted } from './troupe';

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
/** Pixels to a unit that the world is painted at on a large screen. */
export const FILM = 4;

/** Those who bare themselves stand with open arms. */
const BARED: readonly SkillId[] = ['spite', 'deadman', 'emptyrobe'];

/** Lines up a spell with its gesture, which lets go from 0.38 to 0.56. */
export function swingTime(t: number, startup: number, active: number, total: number): number {
  if (t < startup) return (0.37 * t) / startup;
  if (t < startup + active) return 0.4 + (0.16 * (t - startup)) / active;
  return 0.56 + (0.44 * (t - startup - active)) / Math.max(1, total - startup - active);
}

/** What a fighter is doing. `stride` counts distance walked, so that feet match the ground. */
export function fighterMotion(f: Fighter, stride: number, time: number): Motion {
  const loop = (anim: AnimId, t: number): Motion => ({ anim, t });
  switch (f.state) {
    case 'attack': {
      const m = MOVES[f.moveCls][f.move];
      // Only a level shot is drawn like one. The others aim with the whole body.
      const level = m.arrows.length > 0 && Math.abs(m.arrows[0]) <= 12;
      const id: AnimId = level ? 'shoot' : f.move;
      const t = f.move === 'slam' ? Math.min(1, f.moveT / (m.startup * 2)) : blowTime(f.moveT, m);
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

/** Invaders wear the second colours of their side. */
export const invaderDoll = (f: Faction): Doll => heroDoll(f, true, { ...starter(f), rarity: 2 });

/** Gets the foes of one side ready while the first room is still calm. */
export function prepareFoes(faction: Faction): void {
  for (const kind of ['grunt', 'caster', 'brute', 'mourner'] as const)
    if (kind !== 'mourner' || faction === 'heaven')
      dress(FOE_DOLLS[kind][faction], FILM * FOE_SIZE[kind]);
  dress(invaderDoll(faction), FILM);
  for (const both of Object.values(SMALL_BEASTS)) groom(both[faction], FILM);
}

/** When an invader's second cut comes, as in the simulation. */
const SECOND_CUT = 20;

/** How many steps a foe takes over each part of a blow: raise it, hurt with it, follow through, stand up. */
const PACE: Record<string, readonly [number, number, number, number]> = {
  grunt: [21, 9, 14, 26],
  caster: [34, 0, 0, 22],
  brute: [36, 7, 16, 40],
  mourner: [PRAYER.smite, 0, 0, 30],
};

/** The same swing for a foe: it is raised early and held there, so that it can be read. */
export function foeTime(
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

/** How a foe is painted: a figure on two legs in its clothes, or a creature. */
export function lookOf(e: Enemy): Painted {
  switch (e.kind) {
    case 'invader':
      return invaderDoll(e.faction);
    case 'boss':
      return lordLook(e);
    case 'charger':
    case 'digger':
    case 'flyer':
    case 'hopper':
      return SMALL_BEASTS[e.kind][e.faction];
    default:
      return FOE_DOLLS[e.kind][e.faction];
  }
}

/** How large a painted foe is next to a champion. */
export function sizeOf(e: Enemy): number {
  const own =
    e.kind === 'boss' ? lordSize(e) : e.kind in FOE_SIZE ? FOE_SIZE[e.kind as FoeKind] : 1;
  return own * (e.elite ? ELITE : e.small ? SMALL : 1);
}

/** Ground that a champion covers in one turn of a run. */
const STRIDE = 46;

/** What a painted foe is doing. */
export function foeMotion(e: Enemy, stride: number, time: number): Motion {
  const paces = stride / (STRIDE * sizeOf(e));
  if (e.kind === 'boss') return lordMotion(e, stride, paces, time);
  if (e.kind === 'invader') return invaderMotion(e, paces, time);
  if (e.kind in SMALL_BEASTS) return beastMotion(e, stride / sizeOf(e), time);
  const say = (anim: AnimId, t: number): Motion => ({ anim, t });
  if (e.state === 'windup' || e.state === 'strike' || e.state === 'recover') {
    const raises = e.kind === 'mourner' && e.pattern === 'raise';
    const swing = raises
      ? 'raise'
      : e.kind === 'caster' && e.faction === 'heaven'
        ? 'shoot'
        : (SWING[e.kind] ?? 'light3');
    const pace = raises ? ([PRAYER.raise * 0.6, 0, 0, 30] as const) : PACE[e.kind];
    return say(swing, foeTime(e.state, e.t, pace));
  }
  if (e.state === 'stun') return say('hurt', time * 4);
  return Math.abs(e.vx) > 0.15 ? say('run', paces) : say('idle', time * 0.8);
}

const SWING: Partial<Record<Enemy['kind'], AnimId>> = {
  grunt: 'light3',
  caster: 'cast',
  brute: 'heavy',
  mourner: 'cast',
};

/** Frames in which a beast has gathered itself to leap. */
const GATHER = 16;

/** What a small beast is doing. */
function beastMotion(e: Enemy, stride: number, time: number): Motion {
  const say = (anim: string, t: number): Motion => ({ anim, t });
  if (e.state === 'stun') return say('hurt', time * 4);
  if (e.state === 'windup') {
    const k = Math.min(1, e.t / GATHER);
    return say('windup', k * (2 - k));
  }
  if (e.kind === 'hopper') {
    if (e.grounded) return say('idle', (time * 5 + e.id) / (Math.PI * 2));
    return say(e.vy < 0 ? 'rise' : 'fall', 0);
  }
  if (e.state === 'strike') return say('strike', time * 3);
  if (e.kind !== 'charger') return say('move', time + e.id * 0.3);
  return Math.abs(e.vx) > 0.15 ? say('move', stride / 40) : say('idle', time);
}

/** What an invader is doing. They fight like champions, only slower. */
function invaderMotion(e: Enemy, paces: number, time: number): Motion {
  const say = (anim: AnimId, t: number): Motion => ({ anim, t });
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
    return say(second ? 'light2' : swing, second ? k : foeTime('strike', e.t, pace));
  }
  if (e.state === 'recover' && e.pattern === 'combo')
    return say('light2', foeTime(e.state, e.t, pace));
  if (e.state === 'windup' || e.state === 'strike' || e.state === 'recover')
    return say(swing, foeTime(e.state, e.t, pace));
  if (e.state === 'guard') return say('light1', 0.12);
  if (e.state === 'stun') return say('hurt', time * 4);
  if (!e.grounded) return say(e.vy < 0 ? 'jump' : 'fall', time * 3);
  return Math.abs(e.vx) > 0.15 ? say('run', paces) : say('idle', time * 0.8);
}
