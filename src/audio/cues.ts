import type { Enemy, Fighter, GameEvent } from '../sim/entities';
import type { World } from '../sim/world';
import { SOUNDS } from './sounds';
import { ELEMENTS } from './sounds/magic';
import { SPELLS, THINGS, type Matter } from './spells';

/**
 * Which sound goes with what happens. To give something new a voice, add one line to a table here:
 *
 *   a skill or a fusion   → SPELLS      in spells.ts, by the id in the `cast` event
 *   a thing put down      → THINGS      in spells.ts, by its kind
 *   a weapon              → ARMS        by its class
 *   something struck      → MATTER      by the kind of foe
 *   an explosion, a zone  → BURSTS, HUMS by the tag of the event, or the kind of the zone
 *   a flying thing        → FLIGHTS     by the kind of the shot
 *   any other event       → EVENTS      by its type
 *
 * Nothing has to be added for a new thing to be heard. Whatever has no line of its own takes the
 * sound of its element, and if it has none, that of its side.
 */
export interface Say {
  /** Name of a sound in `src/audio/sounds`. */
  id: string;
  vol?: number;
  rate?: number;
  /** Seconds to wait. */
  after?: number;
  wet?: number;
  /** Another sound to play as long as this one is not made yet. */
  or?: string;
}

type Side = 'hell' | 'heaven';

const isMatter = (s: string): s is Matter => (ELEMENTS as readonly string[]).includes(s);
export const has = (id: string): boolean => id in SOUNDS;
/** The first of these names that is a sound. */
export const first = (...ids: string[]): string => ids.find(has) ?? ids[ids.length - 1];

/** Words that give an element away, for spells and zones that no table knows. */
const HINTS: [RegExp, Matter][] = [
  [/frost|ice|cold|snow|winter|glaci/i, 'frost'],
  [/storm|bolt|thunder|light(n)?ing|shock|spark/i, 'storm'],
  [/blood|flesh|vein|heart|gore|leech/i, 'blood'],
  [/shadow|dark|void|night|curse|abyss|raven/i, 'shadow'],
  [/venom|poison|plague|rot|acid|spore/i, 'venom'],
  [/stone|rock|earth|quake|bone|spike|grave/i, 'stone'],
  [/soul|ghost|spirit|wraith|phantom|specter/i, 'soul'],
  [/fire|flame|ember|burn|meteor|lava|ash|pyre|molten|inferno/i, 'fire'],
  [/holy|halo|sun|dawn|star|grace|angel|choir|prayer|radian|seraph/i, 'holy'],
];

/** What something is made of, by its name, or else by its side. */
export function matterOf(name: string, side: string): Matter {
  if (isMatter(name)) return name;
  const known = SPELLS[name];
  if (known) return known.matter;
  for (const [word, matter] of HINTS) if (word.test(name)) return matter;
  return side === 'heaven' ? 'holy' : 'fire';
}

/** Weapons whose sounds are named after another class. A class with sounds of its own needs no line. */
export const ARMS: Record<string, string> = {};

/** The sound of a weapon: its own, that of the class it takes after, or one of its weight. */
export function armSound(what: 'swing' | 'blow', cls: string, heavy: boolean): string {
  const name = ARMS[cls] ?? cls;
  const tail = heavy ? '.heavy' : '';
  return first(`${what}.${name}${tail}`, `${what}.${name}`, `${what}.any${tail}`);
}

/** What foes are made of, by kind and side, or by kind alone. */
export const MATTER: Record<string, string> = {
  'grunt.hell': 'flesh',
  'grunt.heaven': 'mail',
  'hopper.hell': 'slime',
  'hopper.heaven': 'cloud',
  'flyer.hell': 'bone',
  'flyer.heaven': 'bronze',
  caster: 'cloth',
  'charger.hell': 'flesh',
  'charger.heaven': 'bronze',
  'brute.hell': 'flesh',
  'brute.heaven': 'stone',
  digger: 'shell',
  mourner: 'cloth',
  invader: 'plate',
  'boss.hell.0': 'plate',
  'boss.hell.1': 'shell',
  'boss.heaven.0': 'plate',
  'boss.heaven.1': 'glass',
  'boss.hell.2': 'flesh',
  'boss.hell.3': 'stone',
  'boss.hell.4': 'shell',
  'boss.heaven.2': 'glass',
  'boss.heaven.3': 'flesh',
  'boss.heaven.4': 'plate',
};

/** Whoever makes a sound, as far as a sound needs to know. */
export interface Speaker {
  kind: string;
  side: Side;
  variant: number;
}

export const speakerOf = (e: Enemy): Speaker => ({
  kind: e.kind,
  side: e.faction,
  variant: e.variant ?? 0,
});

export const nameOf = (s: Speaker): string =>
  s.kind === 'boss' ? `boss.${s.side}.${s.variant}` : `${s.kind}.${s.side}`;

export function matterUnder(e: Enemy | Fighter | undefined): string {
  if (!e) return 'flesh';
  if (e.type === 'fighter') return 'mail';
  if (e.plate > 0) return 'plate';
  return (
    MATTER[nameOf(speakerOf(e))] ?? MATTER[e.kind] ?? (e.faction === 'heaven' ? 'mail' : 'flesh')
  );
}

/** The five kinds of warning a boss can give, by the move it announces. */
const BOSS_WARNINGS: Record<string, string> = Object.fromEntries(
  Object.entries({
    smash: 'slam gate stamp plunge tail rear blades wrath',
    rush: 'leap bites pounce swoop lunge flight slash charge roll thrusts descent answer',
    cast:
      'ring rain threads mourners breath rubble gale sweep magma pillars fan spiral hymn lament ' +
      'gaze watch plumes halo seals javelin wings',
    call: 'call howl chorus behold',
    blink: 'blink perch bury riposte graze',
  }).flatMap(([kind, moves]) => moves.split(' ').map((m) => [m, kind])),
);

/** What kind of warning announces a move of a boss. */
export const kindOf = (move: string): string => BOSS_WARNINGS[move] ?? 'cast';

/** What a foe has to say: a warning, a blow, a wound or its last word. */
export function voiceOf(
  s: Speaker,
  what: 'warn' | 'attack' | 'hurt' | 'death' | 'rage' | 'wake',
  pattern = '',
): string {
  const name = nameOf(s);
  const move = s.kind === 'boss' ? kindOf(pattern) : pattern;
  return first(
    `${name}.${what}.${move}`,
    `${name}.${what}`,
    // A boss that learns a new move falls back on what it already says.
    ...(what === 'warn' ? [`${name}.warn.cast`, `${name}.warn.rush`] : []),
    `any.${s.side}.${what}`,
    `any.${s.side}.attack`,
  );
}

/** Explosions by their tag. A list is played all at once. */
export const BURSTS: Record<string, Say[]> = {
  quake: [{ id: 'quake' }],
  bolt: [{ id: 'bolt.burst' }],
  rib: [
    { id: 'matter.bone', vol: 1.1, rate: 0.7 },
    { id: 'stone.loose', vol: 0.7 },
  ],
  verdict: [{ id: 'verdict' }],
  pillar: [{ id: 'pillar.burst' }],
  meteor: [
    { id: 'fire.burst', rate: 0.82 },
    { id: 'quake', vol: 0.8 },
  ],
  blast: [{ id: 'fire.burst' }],
  holyblast: [{ id: 'holy.burst' }],
  column: [{ id: 'holy.burst', rate: 0.9 }],
  ray: [{ id: 'holy.loose', vol: 0.8 }],
  fire: [{ id: 'fire.loose', vol: 0.55, rate: 0.9 }],
  incense: [{ id: 'incense' }],
  // What was cast has already been heard.
  sanctuary: [{ id: 'holy.loose', vol: 0.4, rate: 0.7 }],
  rage: [{ id: 'fire.loose', vol: 0.7, rate: 0.8 }],
  aegis: [{ id: 'reflect', vol: 0.8, rate: 0.8 }],
};

/** Zones that are heard for as long as they last, by kind: what hums, and how loud. */
export const HUMS: Record<string, { id: string; vol: number } | null> = {
  fire: { id: 'fire.hum', vol: 0.8 },
  sanctuary: { id: 'holy.hum', vol: 1 },
  ray: { id: 'beam.hum', vol: 0.8 },
  incense: null,
  // These are over at once, and their burst says it all.
  blast: null,
  holyblast: null,
  pillar: null,
  column: null,
  meteor: null,
  quake: null,
  bolt: null,
  verdict: null,
  rib: null,
};

/** Things in flight that are heard on their way, by kind. */
export const FLIGHTS: Record<string, { id: string; vol: number; rate?: number } | null> = {
  bolt: { id: 'fire.hum', vol: 0.8, rate: 1.3 },
  ember: { id: 'fire.hum', vol: 0.35, rate: 1.5 },
  orb: null,
  halo: { id: 'halo.hum', vol: 1 },
  reaper: { id: 'halo.hum', vol: 0.8, rate: 0.6 },
  wave: { id: 'fire.hum', vol: 0.8, rate: 0.9 },
  shock: { id: 'fire.hum', vol: 0.4, rate: 0.7 },
  lance: null,
  chain: null,
  feather: null,
  arrow: null,
  sickle: null,
  shard: null,
  bone: null,
  pitch: null,
  pot: null,
  trap: null,
};

/** The hum of a zone or a shot that has no line above: that of its element, and quietly. */
export function humOf(
  table: typeof HUMS | typeof FLIGHTS,
  kind: string,
  element: string,
  side: string,
): { id: string; vol: number; rate?: number } | null {
  if (kind in table) return table[kind];
  const matter = element === 'none' ? matterOf(kind, side) : matterOf(kind + element, side);
  return { id: `${matter}.hum`, vol: 0.6 };
}

/** What lets fly, by the tag of the `shoot` event. */
const SHOTS: Record<string, Say[]> = {
  fire: [{ id: 'fire.loose' }],
  holy: [{ id: 'holy.loose' }],
  arrow: [{ id: 'swing.bow' }],
  // Heard when it is cast.
  chain: [],
};

const sided = (id: string, tag: string): string =>
  first(`${id}.${tag === 'heaven' ? 'heaven' : 'hell'}`, id);

/** What is heard when a spell is cast. */
const spell = (id: string, side: string): readonly Say[] =>
  SPELLS[id]?.cast ?? [{ id: first(`cast.${id}`, `${matterOf(id, side)}.cast`) }];

/** Every other event, by type. `[]` is silence on purpose. */
export const EVENTS: Record<string, (e: GameEvent) => readonly Say[]> = {
  block: () => [{ id: 'reflect' }],
  shield: (e) => [{ id: sided('guard.raise', e.tag) }],
  guard: (e) => [
    {
      id: sided('guard', e.tag),
      vol: Math.min(1.2, 0.75 + e.n * 0.03),
      rate: 1.06 - Math.min(0.2, e.n * 0.012),
    },
  ],
  parry: () => [{ id: 'parry' }],
  shatter: (e) => [{ id: sided('shatter', e.tag) }],
  reflect: () => [{ id: 'reflect' }],
  jump: (e) => [{ id: sided('jump', e.tag) }],
  airjump: (e) => [{ id: sided('airjump', e.tag) }],
  gust: (e) => [{ id: 'gust', vol: 0.8 + e.n * 0.12, rate: e.tag === 'heaven' ? 1.05 : 0.85 }],
  dive: () => [{ id: 'dive' }],
  land: (e) =>
    e.n > 8
      ? [{ id: 'quake', vol: 0.9 }]
      : e.n > 5
        ? [{ id: 'land.hard', vol: Math.min(1.1, 0.5 + e.n * 0.08) }]
        : [{ id: 'land', vol: Math.min(1, 0.35 + e.n * 0.13) }],
  dash: (e) => [{ id: sided('dash', e.tag) }],
  // Nothing is said twice: a second strike of the same spell is lighter.
  again: (e) => spell(e.tag, '').map((s) => ({ ...s, vol: (s.vol ?? 1) * 0.7, rate: 1.12 })),
  place: (e) => [THINGS[e.tag]?.place ?? { id: `${matterOf(e.tag, '')}.loose`, vol: 0.7 }],
  break: (e) => [THINGS[e.tag]?.break ?? { id: `${matterOf(e.tag, '')}.burst`, vol: 0.7 }],
  fade: () => [{ id: 'veil.gone', vol: 0.6 }],
  vanish: (e) => [
    { id: 'veil', rate: 1.2 },
    { id: sided('dash', e.tag), vol: 0.7 },
  ],
  // Something closes round a foe, or opens again.
  snap: (e) =>
    e.tag === 'light'
      ? [
          { id: 'aegis.hum', vol: 0.8 },
          { id: 'veil', rate: 0.9 },
        ]
      : [{ id: 'guard.hell', vol: e.tag === 'open' ? 0.5 : 1, rate: e.tag === 'open' ? 1.4 : 1.1 }],
  ring: (e) => [
    e.tag === 'stars'
      ? { id: 'holy.mark.2' }
      : { id: 'bell.hit', rate: e.tag === 'heldnote' ? 0.8 : 1 },
  ],
  gear: () => [{ id: 'ready', vol: 0.8, rate: 0.9 }],
  gearland: (e) => [
    { id: 'matter.plate', vol: 0.6, rate: 1.1 },
    // The rarer it is, the more it rings.
    ...(e.n > 1 ? [{ id: 'reflect', vol: 0.3 + e.n * 0.15, rate: 0.8 }] : []),
  ],
  gearpick: (e) => [{ id: 'pick', vol: 0.9 + e.n * 0.05 }, { id: 'guard.raise.hell' }],
  shoot: (e) => SHOTS[e.tag] ?? [{ id: `${matterOf(e.tag, 'hell')}.loose` }],
  explode: (e) => {
    const big = Math.min(1.15, 0.72 + e.n * 0.009);
    const list = BURSTS[e.tag] ?? [{ id: `${matterOf(e.tag, 'hell')}.burst` }];
    return list.map((s) => ({
      ...s,
      vol: (s.vol ?? 1) * big,
      rate: (s.rate ?? 1) * (1.12 - Math.min(0.24, e.n * 0.003)),
    }));
  },
  rupture: (e) => [{ id: 'rupture', vol: 0.8 + e.n * 0.05, rate: 1.1 - e.n * 0.035 }],
  mark: (e) => [{ id: e.n > 1 ? 'holy.mark.2' : 'holy.mark' }],
  ward: (e) => [{ id: e.tag === 'gone' ? 'veil.gone' : 'veil' }],
  spawn: (e) => [{ id: e.tag === 'heaven' ? 'holy.cast' : 'fire.cast', vol: 0.8, rate: 0.85 }],
  dig: (e) => [{ id: ['dig.crawl', 'dig.down', 'digger.hell.attack'][e.n] ?? 'dig.crawl' }],
  pass: () => [{ id: 'pass' }],
  clash: (e) => [{ id: 'clash', vol: Math.min(1.1, 0.6 + e.n * 0.06) }],
  slam: (e) => [{ id: 'slam', vol: Math.min(1.15, 0.6 + e.n * 0.06) }],
  pray: () => [{ id: 'mourner.heaven.pray' }],
  raise: () => [{ id: 'raise' }],
  escape: () => [{ id: 'escape' }],
  ambush: () => [{ id: 'ambush' }],
  invade: () => [{ id: 'invade' }],
  bosskill: () => [],
  ko: (e) => [{ id: sided('ko', e.tag) }],
  down: (e) => [{ id: sided('dead', e.tag) }, { id: 'blow.weight' }],
  respawn: (e) => [{ id: sided('respawn', e.tag) }],
  pickup: (e) => [
    { id: e.tag === 'coin' ? 'coin' : e.tag === 'heart' ? 'life' : first(`pickup.${e.tag}`, 'xp') },
  ],
  levelup: () => [{ id: 'pick' }],
  oath: () => [{ id: 'oath' }],
  streak: (e) => [{ id: sided('streak', e.tag), rate: 1 + (e.n - 1) * 0.06 }],
  clear: () => [{ id: 'clear' }],
  chest: () => [{ id: 'chest' }],
  door: () => [{ id: 'door' }],
  heal: (e) => (e.n >= 4 ? [{ id: 'relief' }] : []),
  crack: () => [{ id: 'creak' }],
  collapse: () => [{ id: 'collapse' }],
  lava: () => [{ id: 'lava.hell' }],
  ledge: () => [{ id: 'ledge' }],
  charge: () => [{ id: 'ready' }],
  // The last blow of a string is open: the same sign as a full charge, but lighter.
  ripe: () => [{ id: 'ready', vol: 0.5, rate: 1.3 }],
  soul: () => [{ id: 'soul' }],
  soulhit: () => [{ id: 'soul.hit' }],
  soulgone: () => [{ id: 'soul.gone' }],
  claim: (e) => [{ id: sided('claim', e.tag) }],
  bellhit: () => [{ id: 'bell.hit' }],
  toll: () => [{ id: 'bell.toll' }],
  bellready: () => [{ id: 'bell.ready' }],
  reclaim: () => [{ id: 'reclaim' }],
  buy: () => [{ id: 'buy' }],
  deny: () => [{ id: 'deny' }],
};

/** How much is left of the music for a great moment, for how long, and how long it takes to return. */
export const DUCKS: Record<string, readonly [number, number, number]> = {
  ko: [0.05, 0.5, 1.6],
  bosskill: [0.02, 2.6, 2.4],
  down: [0.12, 1, 1.4],
  invade: [0.1, 1.4, 2],
  ambush: [0.3, 0.7, 1.2],
  toll: [0.25, 0.8, 1.6],
  parry: [0.45, 0.12, 0.5],
  shatter: [0.35, 0.3, 0.8],
  verdict: [0.55, 0.2, 0.7],
  rupture: [0.5, 0.2, 0.7],
  claim: [0.4, 0.8, 1.2],
  oath: [0.4, 1.4, 1.6],
  levelup: [0.6, 0.5, 1],
  clear: [0.5, 0.6, 1.4],
  chest: [0.6, 0.5, 1.2],
  // Time is up: nothing but the bell.
  'menu.timeup': [0.03, 2.4, 2],
  'menu.fight': [0.45, 0.5, 1],
};

/** An event for which nobody chose a sound: its element or its side speaks for it. */
function unknown(e: GameEvent): Say[] {
  if (has(e.type)) return [{ id: e.type }];
  const matter = matterOf(e.tag || e.type, e.tag);
  return [{ id: `${matter}.${e.n >= 20 || e.heavy ? 'burst' : 'hit'}` }];
}

const at = (w: World, id: number): Enemy | Fighter | undefined =>
  w.enemies.find((o) => o.id === id) ?? w.fighters.find((f) => f.id === id);

const sideOf = (w: World, id: number): string | undefined =>
  w.fighters.find((f) => f.id === id)?.faction;

/** Who swings a weapon at `t` right now, if anybody does. Blows stop both sides for a moment. */
function striker(w: World, t: Enemy | Fighter | undefined): Fighter | undefined {
  return w.fighters.find((f) => f !== t && f.state === 'attack' && f.hitstop > 0);
}

/** The sound of a blow: the weapon, what it met, and its weight. */
function blow(e: GameEvent, w: World): Say[] {
  if (e.tag === 'fizzle') return [{ id: 'matter.stone', vol: 0.3, rate: 1.3 }];
  if (e.tag === 'burn') return [{ id: 'fire.mark' }];
  const t = at(w, e.id);
  const by = striker(w, t);
  const out: Say[] = [];
  // Burning ground and small shots tick many times. A blow that costs an arm is heard as one.
  const size = Math.min(1.15, 0.5 + e.n * 0.045);
  const deep = 1.08 - Math.min(0.2, e.n * 0.008);
  if (by) out.push({ id: armSound('blow', by.moveCls, e.heavy), vol: size, rate: deep });
  else if (t?.type === 'fighter' && e.tag !== 'none' && !w.enemies.length)
    out.push({ id: `${matterOf(e.tag, 'hell')}.hit`, vol: size * 1.2, wet: 0 });
  else out.push({ id: armSound('blow', 'any', e.heavy), vol: size * 0.9, rate: deep });
  out.push({ id: first(`matter.${matterUnder(t)}`, 'matter.flesh'), vol: size, rate: deep });
  if (e.heavy) out.push({ id: 'blow.weight', vol: size });
  if (e.crit) out.push({ id: 'blow.crit' });
  if (e.tag !== 'none' && by)
    out.push({ id: `${matterOf(e.tag, by.faction)}.hit`, vol: 0.8, wet: 0 });
  return out;
}

/**
 * Everything that is heard for one event. Voices, swings and warnings are not here: they belong to
 * whoever makes them, and `ears.ts` watches those.
 */
export function cues(e: GameEvent, w: World, side: string): readonly Say[] {
  if (e.type === 'hit') return blow(e, w);
  if (e.type === 'swing' || e.type === 'warn' || e.type === 'kill') return [];
  if (e.type === 'cast') return spell(e.tag, sideOf(w, e.id) ?? side);
  if (e.type === 'lava') return [{ id: sided('lava', side) }];
  if (e.type === 'levelup' && e.tag !== 'pick') return [{ id: sided('levelup', side) }];
  if (e.type === 'jump' && !e.tag) return [{ id: sided('jump', sideOf(w, e.id) ?? side) }];
  return EVENTS[e.type]?.(e) ?? unknown(e);
}

/** Menus and scenes, by what a sound means there. */
export const MENU = {
  move: { id: 'ui.move' },
  select: { id: 'ui.select' },
  back: { id: 'ui.back' },
  deny: { id: 'ui.deny' },
  slide: { id: 'ui.bead' },
  tick: { id: 'tick' },
  count: { id: 'count' },
  fight: { id: 'fight' },
  gong: { id: 'gong' },
  timeup: { id: 'timeup' },
  clear: { id: 'ui.page' },
  levelup: { id: 'pick' },
  warn: { id: 'count', rate: 1.3 },
} satisfies Record<string, Say>;
export type MenuSound = keyof typeof MENU;
