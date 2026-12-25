import type { Entity, Fighter, Thing } from './entities';
import { SPELL_BUTTONS } from './fighter';
import { castable } from './rites';
import { SKILL_CASTS } from './spells';
import { thingsOf } from './things';
import type { World } from './world';
import { SKILLS, type SkillId } from '../content/skills';
import { B } from '../core/buttons';
import { DEG } from '../core/math';

/**
 * What a computer knows about spells: when to cast each of them, when to press again, and how to
 * steer what is held. The duelist and the bot that measures hunts share it.
 */
interface Use {
  /** How far away the foe may be, sideways: at least and at most. */
  reach: readonly [number, number];
  /** How far above and below the foe may stand. */
  above?: number;
  below?: number;
  /** Only with both feet on the ground. */
  ground?: boolean;
  /** Ground that has to lie ahead, for spells that run off with their caster. */
  run?: number;
  /** Frames to hold it for. */
  hold?: number;
  /** Set for spells that want a certain moment, whatever the distance says. */
  when?: 'struck' | 'hurt';
  /** Held straight up or not at all, instead of toward the foe. */
  still?: boolean;
}

const sky = { above: 130, below: 130 } as const;

export const CRAFT: Record<SkillId, Use> = {
  firebolt: { reach: [50, 190], above: 50, below: 60 },
  hound: { reach: [30, 260], above: 90, below: 90 },
  jaws: { reach: [24, 120], ground: true },
  chain: { reach: [55, 200], above: 24, below: 24 },
  rush: { reach: [30, 95], above: 30, below: 30, run: 110 },
  pitch: { reach: [30, 130], above: 30, below: 70 },
  breath: { reach: [34, 88], above: 60, below: 50, hold: 50 },
  eruption: { reach: [20, 125], above: 50, ground: true },
  bones: { reach: [34, 110], ground: true },
  bloodpact: { reach: [0, 150], above: 70, below: 70 },
  spite: { reach: [0, 90], when: 'struck' },
  keg: { reach: [44, 120], ground: true },
  meteor: { reach: [0, 240], ...sky },

  howler: { reach: [20, 280], above: 80, below: 90 },
  kennel: { reach: [16, 140], above: 70, below: 70 },
  gibbet: { reach: [40, 190], above: 24, below: 24 },
  haul: { reach: [20, 105], above: 30, below: 30, run: 130 },
  blackroad: { reach: [20, 105], above: 30, below: 30, run: 120 },
  wildfire: { reach: [20, 110], above: 40, below: 60, hold: 45 },
  fumarole: { reach: [0, 220], ...sky },
  ossuary: { reach: [16, 135], above: 40, ground: true },
  fleshwall: { reach: [16, 90], ground: true },
  blooddebt: { reach: [0, 60], above: 50, below: 50 },
  deadman: { reach: [0, 90], when: 'struck' },
  powderstar: { reach: [0, 230], ...sky },
  golgotha: { reach: [0, 240], ...sky },

  lance: { reach: [0, 220], above: 110, below: 110 },
  pane: { reach: [36, 170], above: 30, below: 30 },
  sanctuary: { reach: [0, 60], ground: true, when: 'hurt' },
  angelus: { reach: [16, 100], above: 60, below: 50 },
  palm: { reach: [0, 100], above: 50, below: 50 },
  ascend: { reach: [0, 26], above: 90, below: 0, still: true },
  judgment: { reach: [0, 240], ...sky },
  sunray: { reach: [24, 210], above: 90, below: 70, hold: 70 },
  stars: { reach: [16, 130], above: 80, below: 60 },
  halo: { reach: [24, 190], above: 28, below: 28 },
  aegis: { reach: [0, 90], when: 'struck' },
  likeness: { reach: [0, 60], when: 'struck' },
  cherub: { reach: [0, 280], ...sky },

  rosewindow: { reach: [0, 220], ...sky },
  chapel: { reach: [0, 170], above: 60, ground: true },
  evensong: { reach: [0, 90], ground: true },
  heldnote: { reach: [16, 100], above: 60, below: 50 },
  rapture: { reach: [0, 66], above: 60, below: 50, still: true },
  wrathday: { reach: [0, 200], above: 130, below: 60, still: true },
  noon: { reach: [0, 230], ...sky, hold: 74 },
  zodiac: { reach: [0, 240], ...sky },
  orrery: { reach: [16, 130], above: 80, below: 60 },
  mirrormoon: { reach: [0, 130], above: 60, below: 60 },
  emptyrobe: { reach: [0, 90], when: 'struck' },
  secondself: { reach: [0, 180], ...sky },
  smallchoir: { reach: [0, 280], ...sky },
};

/** What someone knows about the fight they are in. */
export interface Sight {
  /** Whether a blow is about to land on them. */
  struck: boolean;
  /** Whether they could do with some healing. */
  hurt: boolean;
  /** Whether so much ground lies ahead. */
  room(n: number): boolean;
}

/** Whether a foe stands in pitch that is not alight yet. */
const inPitch = (foe: Entity, t: Thing): boolean =>
  t.state !== 'lit' && Math.abs(foe.x - t.x) < t.w / 2 && Math.abs(foe.y - t.y) < 14;

/** Whether this is the moment for the second press of a spell. */
function anew(w: World, me: Fighter, foe: Entity, id: SkillId, see: Sight): boolean {
  const dx = Math.abs(foe.x - me.x);
  const dy = foe.y - me.y;
  switch (id) {
    case 'pitch':
      return thingsOf(w, me, 'pitch').some((t) => inPitch(foe, t));
    case 'ascend':
    case 'wrathday':
      return !me.grounded && me.vy > -3 && dx < 46 && dy > -24;
    case 'rapture':
      return !me.grounded && me.vy > -1 && (me.hauled.some((e) => e.bind) || (dx < 46 && dy > 0));
    case 'palm':
      return me.hauled.some((e) => e.bind && e.bind.t < 26);
    case 'judgment':
      return w.zones.some(
        (z) => z.kind === 'ray' && z.owner === me && z.age > z.delay && Math.abs(z.x - foe.x) < 14,
      );
    case 'halo':
      return w.shots.some(
        (s) =>
          s.kind === 'halo' &&
          s.returns &&
          s.hit.attacker === me &&
          Math.hypot(s.x - foe.x, s.y - foe.y + foe.h / 2) < 24,
      );
    case 'mirrormoon':
      return dx > 34 && dx < 170 && Math.abs(dy) < 28;
    case 'likeness':
    case 'secondself':
      return see.struck;
    case 'rush':
    case 'haul':
      return dx < 100 && Math.abs(dy) < 36 && see.room(110);
    default:
      return false;
  }
}

/** Whether a spell in a slot is worth casting right now. */
export function fits(w: World, me: Fighter, foe: Entity, slot: number, see: Sight): boolean {
  const s = me.build.skills[slot];
  if (!s) return false;
  const cast = SKILL_CASTS[s.id];
  if (me.again[slot] > 0 && cast.again && s.rank >= (cast.againFrom ?? 1))
    if (anew(w, me, foe, s.id, see)) return true;
  if (!castable(w, me, slot)) return false;
  // Blood is only worth it while there is plenty, and for a spell that is nearly back.
  if (me.cd[slot] > 0 && !me.spare[slot]) {
    const safe = w.mode === 'run' ? me.hp > me.stats.maxHp * 0.7 : me.percent < 70;
    if (!safe || me.cd[slot] > me.cdMax[slot] * 0.45) return false;
  }
  const u = CRAFT[s.id];
  const dx = Math.abs(foe.x - me.x);
  const dy = foe.y - me.y;
  if (u.when === 'struck' && !see.struck) return false;
  if (u.when === 'hurt' && !see.hurt) return false;
  if (u.ground && !me.grounded) return false;
  if (u.run && !see.room(u.run)) return false;
  return dx >= u.reach[0] && dx <= u.reach[1] && dy >= -(u.above ?? 40) && dy <= (u.below ?? 40);
}

/** The buttons that cast it at a foe. */
export function pressOf(me: Fighter, foe: Entity, slot: number): number {
  const id = me.build.skills[slot]!.id;
  const toward = foe.x > me.x ? B.Right : B.Left;
  return SPELL_BUTTONS[slot] | (CRAFT[id].still ? 0 : toward);
}

/** For how many frames it should be held. */
export const holdOf = (me: Fighter, slot: number): number =>
  CRAFT[me.build.skills[slot]!.id].hold ?? 0;

/** What to hold while a spell pours out, to keep it on a foe. */
export function steerSpell(me: Fighter, foe: Entity): number {
  const at = SPELL_BUTTONS[me.casting];
  const dx = foe.x - me.x;
  if (me.skill === 'noon') {
    const off = foe.x + foe.vx * 6 - me.from.x;
    return at | (off > 5 ? B.Right : off < -5 ? B.Left : 0);
  }
  const want = Math.atan2(me.y - 17 - (foe.y - foe.h / 2), Math.abs(dx)) / DEG;
  const off = want - me.bearing;
  // Turns round after a foe that has slipped past, and otherwise keeps its feet still.
  const turn = Math.sign(dx) !== me.facing && Math.abs(dx) > 8 ? (dx > 0 ? B.Right : B.Left) : 0;
  return at | turn | (off > 4 ? B.Up : off < -4 ? B.Down : 0);
}

/** A keg or a wall of one's own that stands between oneself and a foe, ready to be struck. */
export const ownBait = (w: World, me: Fighter, foe: Entity, reach: number): boolean =>
  [...thingsOf(w, me, 'keg'), ...thingsOf(w, me, 'bones')].some(
    (t) =>
      Math.sign(t.x - me.x) === Math.sign(foe.x - me.x) &&
      Math.abs(t.x - me.x) < reach &&
      Math.abs(t.y - me.y) < 16 &&
      Math.abs(foe.x - me.x) > 16,
  );

/** Spells that carry their caster upward, which is a way back to the stage. */
export const CLIMBS: readonly SkillId[] = [
  'ascend',
  'rush',
  'rapture',
  'wrathday',
  'haul',
  'blackroad',
];

export const isHeld = (me: Fighter): boolean =>
  me.state === 'skill' && me.skill !== null && SKILLS[me.skill].hold !== undefined;
