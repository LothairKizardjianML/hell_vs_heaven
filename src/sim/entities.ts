import type { Body } from './body';
import type { Build, Stats } from './build';
import type { Faction } from '../content/factions';
import type { Trait } from '../content/traits';
import type { Form } from '../content/forms';
import type { SkillId } from '../content/skills';
import type { MoveId, WeaponClass } from '../content/weapons';

export type Element = 'none' | 'fire' | 'holy';

/** Hell's mark on a foe: fire that deepens with every burning hit. */
export interface Burn {
  /** How deep it burns, from 1 to CINDERS. */
  stacks: number;
  ticks: number;
  dmg: number;
  t: number;
  from: Fighter | null;
}

/** Heaven's mark on a foe: light that gathers until it is judged. */
export interface Marks {
  n: number;
  /** Frames since the last one. */
  t: number;
}

interface Combatant extends Body {
  id: number;
  team: number;
  faction: Faction;
  facing: number;
  /** Frames this entity is frozen after an impact. */
  hitstop: number;
  invuln: number;
  /** Frames of white flash left. Read by the renderer only. */
  flash: number;
  burn: Burn | null;
  marks: Marks | null;
}

export type FighterState =
  | 'free'
  | 'attack'
  | 'skill'
  | 'dash'
  | 'shield'
  | 'stun'
  /** Helpless after a broken shield. */
  | 'dizzy'
  | 'ledge'
  | 'lag'
  | 'dead';

export interface Fighter extends Combatant {
  type: 'fighter';
  slot: number;
  build: Build;
  stats: Stats;
  hp: number;
  percent: number;
  stocks: number;

  state: FighterState;
  /** Frames spent in the current state. */
  t: number;
  input: number;
  prev: number;
  buf: {
    jump: number;
    attack: number;
    heavy: number;
    dash: number;
    skill1: number;
    skill2: number;
  };

  coyote: number;
  jumpsLeft: number;
  dashesLeft: number;
  dashCd: number;
  dashX: number;
  dashY: number;
  wallJumps: number;
  glide: number;
  /** Whether Hell's rising uppercut was used since last touching ground. */
  rose: boolean;
  fastFall: boolean;
  jumpHeld: boolean;
  downHeld: number;

  move: MoveId;
  moveCls: WeaponClass;
  moveT: number;
  charge: number;
  combo: number;
  comboT: number;
  connected: boolean;
  struck: Set<number>;

  skill: SkillId | null;
  skillLevel: number;
  /** How the skill being cast has evolved, or 0. */
  skillForm: Form | 0;
  /** Frames left in which Ascension can be followed by a dive, and the level of a dive under way. */
  perch: number;
  dive: number;
  /** Frames left before each slot is ready, and the full length for the HUD. */
  cd: [number, number];
  cdMax: [number, number];

  stun: number;
  stunHits: number;
  lag: number;
  ledge: number;
  ledgeCd: number;
  ledgeGrabs: number;

  /** Damage that Heaven's veil still soaks up, and the frames it has left. */
  ward: number;
  wardT: number;
  /** Strength left in the block bubble. */
  shield: number;
  aegis: number;
  aegisLevel: number;
  aegisForm: Form | 0;
  /** Rank of the streak in a hunt, which quickens the feet. */
  streak: number;
  rage: number;
  rageLevel: number;
  rageForm: Form | 0;
  /** Frames left to answer a hit with Martyr's Horn. */
  grudge: number;
  /** Frames left of faster skills from a claimed soul. */
  /** Frames left in which the Oath of the Phantom strengthens the next hit. */
  veil: number;
  /** Whether the current blow was struck at a run. */
  running: boolean;
  surge: number;
  /** Ripper Claws: hits landed in a row, and the frames left to add another. */
  frenzy: number;
  frenzyT: number;
  hitCount: number;
  lastHitBy: number;
  safeX: number;
  safeY: number;

  /** Totals shown on the results screen. */
  tally: { dealt: number; kills: number; bestCombo: number; hits: number };
}

export type EnemyKind =
  | 'grunt'
  | 'hopper'
  | 'flyer'
  | 'caster'
  | 'charger'
  | 'brute'
  | 'digger'
  | 'mourner'
  | 'invader'
  | 'boss';
/** Only invaders guard. */
/** `under` is under the ground, where nothing can reach. */
export type EnemyState =
  'spawn' | 'roam' | 'windup' | 'strike' | 'recover' | 'stun' | 'guard' | 'under';

/** A foe that fell a moment ago, for those who can bring it back. */
export interface Fallen {
  kind: EnemyKind;
  x: number;
  y: number;
  maxHp: number;
  dmg: number;
  /** Frame on which it fell. */
  at: number;
}

export interface Enemy extends Combatant {
  type: 'enemy';
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  dmg: number;
  mass: number;
  elite: boolean;
  /** What sets an elite apart. Empty for everyone else. */
  traits: readonly Trait[];
  /** Damage its armour can still take. */
  plate: number;
  /** Frames since it was last hurt. */
  calm: number;
  /** Frames before it may step through the dark again. */
  prowl: number;
  /** One half of a legion. */
  small: boolean;
  state: EnemyState;
  t: number;
  /** Frames before it may attack again. */
  rest: number;
  stun: number;
  struck: Set<number>;
  /** Damage soaked since the last flinch. Heavy foes flinch only past a limit. */
  poise: number;
  /** Which of its side's bosses this is. */
  variant: 0 | 1;
  /** Multiplies the coins it drops. */
  loot: number;
  /** Frames before a gold thief gets away. 0 for everyone else. */
  thief: number;
  pattern: string;
  aimX: number;
  aimY: number;
  phase: number;
  /** Who threw it, for as long as it tumbles and can knock others over. */
  hurler: Fighter | null;
  /** Brought back from the dead. Nothing is gained by killing it again. */
  raised: boolean;
  dead: boolean;
}

export type Entity = Fighter | Enemy;

export interface Hit {
  dmg: number;
  angle: number;
  base: number;
  growth: number;
  dir: number;
  heavy: boolean;
  source: 'melee' | 'skill' | 'shot' | 'zone' | 'body' | 'burn' | 'proc';
  element: Element;
  attacker: Entity | null;
  /** Drags the target toward the attacker. */
  pull?: boolean;
  /** Damage only: no launch, no stun. */
  soft?: boolean;
  burns?: boolean;
  /** Fills a foe's burn, or completes its marks, at once. */
  dooms?: boolean;
  /** Dealt by the weapon itself although it flew, like an arrow. */
  arm?: boolean;
}

/** Damage and side effects of older hits do not count as blows. */
export const counts = (hit: Hit): boolean => hit.source !== 'burn' && hit.source !== 'proc';

export type ShotKind =
  | 'bolt'
  | 'lance'
  | 'chain'
  | 'halo'
  | 'wave'
  | 'shock'
  | 'feather'
  | 'ember'
  | 'arrow'
  | 'orb'
  | 'reaper';

export interface Shot {
  id: number;
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  team: number;
  hit: Hit;
  life: number;
  age: number;
  gravity: number;
  pierce: boolean;
  /** Passes through walls. */
  ghost: boolean;
  blast: number;
  returns: boolean;
  /** Circles its owner at a distance, from an angle in radians. */
  orbit: { angle: number; r: number } | null;
  /** Frames before it can cut the same foe again. 0 for once only. */
  again: number;
  /** Frames it still hovers beside its owner before it flies at the nearest foe. */
  wait: number;
  /** Runs where it ends. */
  end: ((s: Shot) => void) | null;
  struck: Set<number>;
  dead: boolean;
}

export type ZoneKind =
  | 'blast'
  | 'holyblast'
  | 'pillar'
  | 'column'
  | 'meteor'
  | 'fire'
  | 'sanctuary'
  | 'quake'
  | 'bolt'
  | 'ray'
  | 'verdict'
  | 'incense';

export interface Zone {
  id: number;
  kind: ZoneKind;
  /** Centre of the base. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Frames of warning before it starts to hit. */
  delay: number;
  life: number;
  age: number;
  /** Frames between hits on one target. 0 means a single hit. */
  every: number;
  heal: number;
  /** Speed at which it walks after the nearest foe. */
  follow: number;
  /** Goes wherever its owner goes. */
  escort: boolean;
  /** Runs when it ends. */
  end: ((z: Zone) => void) | null;
  team: number;
  hit: Hit;
  owner: Fighter | null;
  struck: Map<number, number>;
}

export type PickupKind = 'xp' | 'coin' | 'heart';

export interface Pickup {
  kind: PickupKind;
  body: Body;
  value: number;
  age: number;
  dead: boolean;
}

export type GameEventType =
  | 'hit'
  | 'block'
  | 'shield'
  | 'guard'
  | 'parry'
  | 'shatter'
  | 'jump'
  | 'airjump'
  | 'gust'
  | 'dive'
  | 'land'
  | 'dash'
  | 'swing'
  | 'cast'
  | 'explode'
  | 'warn'
  | 'shoot'
  | 'reflect'
  | 'kill'
  | 'bosskill'
  | 'escape'
  | 'ambush'
  | 'invade'
  | 'ko'
  | 'down'
  | 'respawn'
  | 'pickup'
  | 'levelup'
  | 'oath'
  | 'streak'
  | 'clear'
  | 'chest'
  | 'door'
  | 'heal'
  | 'lava'
  | 'rupture'
  | 'mark'
  | 'ward'
  | 'ledge'
  | 'charge'
  | 'spawn'
  | 'crack'
  | 'collapse'
  | 'soul'
  | 'soulhit'
  | 'soulgone'
  | 'claim'
  | 'dig'
  | 'pass'
  | 'clash'
  | 'slam'
  | 'pray'
  | 'raise'
  | 'bellhit'
  | 'toll'
  | 'bellready'
  | 'reclaim'
  | 'buy'
  | 'deny';

/** Something the renderer and the sound engine may react to. */
export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  /** Damage, size or amount, by type. */
  n: number;
  dir: number;
  tag: string;
  id: number;
  heavy: boolean;
  crit: boolean;
}
