import type { Body } from './body';
import type { Build, Stats } from './build';
import type { Faction } from '../content/factions';
import type { Trait } from '../content/traits';
import type { SkillId } from '../content/skills';
import type { MoveId, WeaponClass } from '../content/weapons';
import type { Item } from './items';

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

/** What keeps a foe in place. Jaws hold it down, light holds it up, and a gibbet hangs it. */
export interface Bind {
  kind: 'jaws' | 'light' | 'gibbet' | 'stun';
  t: number;
  /** Blows it withstands before the foe comes loose. */
  blows: number;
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
  bind: Bind | null;
  /** Frames left of wading through something thick. */
  slow: number;
  /** Frames before it can be bound again. */
  loose: number;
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
    skill3: number;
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
  /** The blows that landed in the string under way, and frames left to go on with it. */
  route: MoveId[];
  routeT: number;
  connected: boolean;
  struck: Set<number>;

  skill: SkillId | null;
  skillRank: number;
  /** The slot being cast from. */
  casting: number;
  /** Frames for which a held spell has been going on, and where it is aimed, in degrees. */
  channel: number;
  bearing: number;
  /** Where the spell being cast began, or where it is falling. */
  from: { x: number; y: number };
  /** Rank of the dive under way, or 0, and the spell it came from. */
  dive: number;
  diveOf: SkillId;
  /** Frames left before each slot is ready, and the full length for the HUD. */
  cd: number[];
  cdMax: number[];
  /** Frames left in which each slot answers to a second press. */
  again: number[];
  /** Where a hook that caught a wall is dragging its owner. */
  tow: { x: number; y: number; t: number } | null;
  /** Foes dragged along by a charge. */
  hauled: Entity[];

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
  /** Frames left behind the mirror of Aegis, its rank, and the light it has caught. */
  aegis: number;
  aegisRank: number;
  caught: number;
  /** Rank of the streak in a hunt, which quickens the feet. */
  streak: number;
  /** Frames left of Blood Pact, and its rank. */
  pact: number;
  pactRank: number;
  /** Frames left of Blood Debt, its rank, what is owed, and whether it was forgiven. */
  debt: number;
  debtRank: number;
  owed: number;
  /** Spells of which a second cast is kept, and how long the weapon stays wet. See `rites.ts`. */
  spare: boolean[];
  /** Spells whose last cast was said twice, so the next one is not. */
  uttered: boolean[];
  wet: number;
  paid: boolean;
  /** Frames left to answer a hit with Martyr's Horn. */
  grudge: number;
  /** Frames left in which the Smoke Vial strengthens the next hit. */
  smoke: number;
  /** Whether the current blow was struck at a run. */
  running: boolean;
  /** Frames left of faster spells from a claimed soul. */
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
  /** Which of its side's bosses this is: its place in `BOSSES`. */
  variant: number;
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
  /** What it carries, and drops when it falls. */
  carries: Item[];
  /** Brought back from the dead. Nothing is gained by killing it again. */
  raised: boolean;
  /** What a boss has hung in the air: marks, echoes, eyes. They hurt nobody by themselves. */
  signs: Sign[];
  dead: boolean;
}

export interface Sign {
  kind: 'mark' | 'echo' | 'eye' | 'spear';
  x: number;
  y: number;
  /** Where it looks or points, in radians. */
  a: number;
  t: number;
  life: number;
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
  /** Launches away from the attacker, whichever side the target is on. */
  out?: boolean;
  /** Extra frames of helplessness, for blows that open the way for others. */
  holds?: number;
  /** Damage only: no launch, no stun. */
  soft?: boolean;
  burns?: boolean;
  /** What it does to whoever it hits, besides the blow: hold them in place, or slow them down. */
  binds?: { kind: Bind['kind']; t: number; blows?: number };
  slows?: number;
  /** Health it brings back to whoever dealt it. */
  drinks?: number;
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
  | 'reaper'
  | 'sickle'
  | 'shard'
  | 'bone'
  | 'pitch'
  | 'pot'
  | 'trap'
  // Shots of bosses.
  | 'rock'
  | 'magma'
  | 'wolf'
  | 'note'
  | 'sword'
  | 'spear';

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
  /** Springs back from walls. */
  bounces?: boolean;
  blast: number;
  returns: boolean;
  /** Circles its owner at a distance, from an angle in radians. */
  orbit: { angle: number; r: number } | null;
  /** Frames before it can cut the same foe again. 0 for once only. */
  again: number;
  /** Frames it still hovers beside its owner before it flies at the nearest foe. */
  wait: number;
  /** Once those are over, whether it goes on hovering until there is a foe to fly at. */
  patient: boolean;
  /** Has been through a pane of glass. */
  split: boolean;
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
  | 'incense'
  | 'rib';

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
  /** Holds up the shots of foes. */
  still: boolean;
  /** Runs when it ends. */
  end: ((z: Zone) => void) | null;
  team: number;
  hit: Hit;
  owner: Fighter | null;
  struck: Map<number, number>;
}

/** Things that spells set down, let loose or hang in the air. Their rules are in `things.ts`. */
export type ThingKind =
  | 'hound'
  | 'jaws'
  | 'pitch'
  | 'bones'
  | 'keg'
  | 'howler'
  | 'kennel'
  | 'road'
  | 'vent'
  | 'fleshwall'
  | 'boulder'
  | 'pane'
  | 'bell'
  | 'star'
  | 'likeness'
  | 'cherub'
  | 'choir'
  | 'rose'
  | 'vesper'
  | 'note'
  | 'zodiac'
  | 'orrery'
  | 'moon'
  | 'second';

export interface Thing extends Body {
  id: number;
  kind: ThingKind;
  owner: Fighter;
  team: number;
  facing: number;
  rank: number;
  /** Frames since it came, and how many it has. */
  t: number;
  life: number;
  /** What it can take before it breaks. 0 for things that nothing can touch. */
  hp: number;
  maxHp: number;
  flash: number;
  /** What it is doing, and since when. */
  state: string;
  st: number;
  /** Frames before it can act again, and how often it has. */
  cd: number;
  n: number;
  /** An angle or a distance, by kind. */
  a: number;
  struck: Set<number>;
  dead: boolean;
}

/** Something to wear that a foe has dropped. It lies there until someone walks over it. */
export interface Gear {
  id: number;
  item: Item;
  body: Body;
  age: number;
  /** Set once its owner has found that there is no room for it. */
  full: boolean;
  dead: boolean;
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
  /** A great moment: a fusion, a trophy. */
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
  | 'ripe'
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
  | 'deny'
  /** Spells: something set down, broken or gone, a second press, and a trap that closes. */
  | 'place'
  | 'break'
  | 'fade'
  | 'again'
  | 'snap'
  | 'ring'
  | 'vanish'
  /** Something to wear falls, lands, and is picked up. */
  | 'gear'
  | 'gearland'
  | 'gearpick';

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
