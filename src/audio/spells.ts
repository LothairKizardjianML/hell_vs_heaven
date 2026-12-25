import type { Say } from './cues';
import type { ELEMENTS } from './sounds/magic';

export type Matter = (typeof ELEMENTS)[number];

/** What a spell is made of, and what is heard when it is cast. */
export interface Spell {
  /** Gives the spell its hum, its hit and its burst, and its cast if nothing else is named. */
  matter: Matter;
  /** Sounds played together. Two or three from anywhere are enough to make a spell its own. */
  cast?: readonly Say[];
}

/**
 * Every spell by the id in its `cast` event. A spell that is not here is heard as well: its name is
 * searched for an element, and if it has none, its side decides.
 */
export const SPELLS: Record<string, Spell> = {
  // Hell.
  firebolt: { matter: 'fire', cast: [{ id: 'cast.firebolt' }] },
  hound: {
    matter: 'fire',
    cast: [
      { id: 'charger.hell.attack', vol: 0.9 },
      { id: 'fire.cast', vol: 0.8 },
    ],
  },
  jaws: {
    matter: 'stone',
    cast: [{ id: 'swing.any' }, { id: 'guard.hell', vol: 0.7, rate: 1.25, after: 0.12 }],
  },
  chain: { matter: 'shadow', cast: [{ id: 'cast.chain' }] },
  rush: { matter: 'fire', cast: [{ id: 'cast.rush' }] },
  pitch: {
    matter: 'fire',
    cast: [{ id: 'swing.any' }, { id: 'matter.slime', vol: 1.1, rate: 0.7, after: 0.1 }],
  },
  breath: {
    matter: 'fire',
    cast: [{ id: 'strain.hell' }, { id: 'fire.loose', rate: 0.75, after: 0.06 }],
  },
  eruption: { matter: 'fire', cast: [{ id: 'cast.eruption' }] },
  bones: {
    matter: 'stone',
    cast: [{ id: 'stone.cast' }, { id: 'matter.bone', vol: 1.1, rate: 0.75, after: 0.08 }],
  },
  bloodpact: { matter: 'blood', cast: [{ id: 'cast.bloodpact' }] },
  spite: {
    matter: 'shadow',
    cast: [{ id: 'shadow.cast' }, { id: 'strain.hell', vol: 0.8, rate: 0.85 }],
  },
  keg: {
    matter: 'fire',
    cast: [
      { id: 'step.wood', vol: 1.6, rate: 0.6 },
      { id: 'matter.shell', vol: 0.7, rate: 0.7 },
    ],
  },
  meteor: { matter: 'fire', cast: [{ id: 'cast.meteor' }] },
  // Heaven.
  lance: { matter: 'holy', cast: [{ id: 'cast.lance' }] },
  pane: {
    matter: 'holy',
    cast: [{ id: 'veil' }, { id: 'matter.glass', vol: 0.7, rate: 0.8, after: 0.05 }],
  },
  sanctuary: { matter: 'holy', cast: [{ id: 'cast.sanctuary' }] },
  angelus: {
    matter: 'holy',
    cast: [
      { id: 'bell.ready', vol: 1.3 },
      { id: 'holy.cast', vol: 0.6 },
    ],
  },
  palm: {
    matter: 'holy',
    cast: [
      { id: 'gust', vol: 0.8 },
      { id: 'holy.cast', rate: 0.8 },
    ],
  },
  ascend: { matter: 'holy', cast: [{ id: 'cast.ascend' }] },
  judgment: { matter: 'holy', cast: [{ id: 'cast.judgment' }] },
  sunray: { matter: 'holy', cast: [{ id: 'holy.cast' }, { id: 'beam.hum', vol: 0.8 }] },
  stars: {
    matter: 'holy',
    cast: [
      { id: 'holy.mark.2', vol: 1.1 },
      { id: 'holy.cast', vol: 0.6 },
    ],
  },
  halo: { matter: 'holy', cast: [{ id: 'cast.halo' }] },
  aegis: { matter: 'holy', cast: [{ id: 'cast.aegis' }] },
  likeness: { matter: 'soul', cast: [{ id: 'veil' }, { id: 'soul.cast', vol: 0.7, rate: 1.2 }] },
  cherub: {
    matter: 'holy',
    cast: [
      { id: 'airjump.heaven', rate: 1.3 },
      { id: 'holy.cast', rate: 1.2 },
    ],
  },
  // Hell's fusions. Each has something of both spells that it is made of.
  howler: {
    matter: 'fire',
    cast: [{ id: 'cast.firebolt' }, { id: 'charger.hell.warn', rate: 0.8 }],
  },
  kennel: {
    matter: 'stone',
    cast: [
      { id: 'guard.hell', rate: 0.75 },
      { id: 'charger.hell.warn', vol: 0.8, after: 0.15 },
    ],
  },
  gibbet: { matter: 'shadow', cast: [{ id: 'cast.chain', rate: 0.85 }, { id: 'creak' }] },
  haul: {
    matter: 'shadow',
    cast: [
      { id: 'cast.rush', rate: 0.9 },
      { id: 'cast.chain', vol: 0.9 },
    ],
  },
  blackroad: {
    matter: 'fire',
    cast: [
      { id: 'cast.rush', rate: 0.88 },
      { id: 'matter.slime', vol: 1.1, rate: 0.6 },
    ],
  },
  wildfire: {
    matter: 'fire',
    cast: [
      { id: 'fire.loose', rate: 0.65 },
      { id: 'matter.slime', rate: 0.8 },
      { id: 'strain.hell', vol: 0.8 },
    ],
  },
  fumarole: {
    matter: 'fire',
    cast: [
      { id: 'cast.eruption', rate: 0.85 },
      { id: 'stone.cast', vol: 0.8 },
    ],
  },
  ossuary: {
    matter: 'stone',
    cast: [
      { id: 'cast.eruption', vol: 0.8, rate: 1.1 },
      { id: 'matter.bone', vol: 1.2, rate: 0.65, after: 0.07 },
    ],
  },
  fleshwall: {
    matter: 'blood',
    cast: [
      { id: 'blood.cast', rate: 0.75 },
      { id: 'matter.flesh', vol: 1.1, rate: 0.6 },
    ],
  },
  blooddebt: {
    matter: 'blood',
    cast: [
      { id: 'cast.bloodpact', rate: 0.85 },
      { id: 'shadow.cast', vol: 0.8 },
    ],
  },
  deadman: {
    matter: 'shadow',
    cast: [
      { id: 'shadow.cast', rate: 1.15 },
      { id: 'fire.mark', vol: 1.5, rate: 1.3 },
    ],
  },
  powderstar: {
    matter: 'fire',
    cast: [
      { id: 'cast.meteor', rate: 1.15 },
      { id: 'step.wood', vol: 1.5, rate: 0.6, after: 0.1 },
    ],
  },
  golgotha: {
    matter: 'stone',
    cast: [
      { id: 'cast.meteor', rate: 0.8 },
      { id: 'stone.cast', rate: 0.7 },
    ],
  },
  // Heaven's fusions.
  rosewindow: {
    matter: 'holy',
    cast: [
      { id: 'cast.lance', rate: 0.88 },
      { id: 'matter.glass', rate: 0.7, after: 0.06 },
    ],
  },
  chapel: {
    matter: 'holy',
    cast: [
      { id: 'cast.sanctuary', rate: 1.08 },
      { id: 'matter.glass', vol: 0.8, rate: 0.75 },
    ],
  },
  evensong: {
    matter: 'holy',
    cast: [
      { id: 'cast.sanctuary', rate: 0.9 },
      { id: 'bell.ready', vol: 1.4, rate: 0.8 },
    ],
  },
  heldnote: {
    matter: 'holy',
    cast: [
      { id: 'bell.ready', vol: 1.5, rate: 0.7 },
      { id: 'gust', vol: 0.7 },
    ],
  },
  rapture: { matter: 'holy', cast: [{ id: 'cast.ascend', rate: 0.88 }, { id: 'gust' }] },
  wrathday: {
    matter: 'holy',
    cast: [{ id: 'cast.ascend' }, { id: 'cast.judgment', vol: 0.8, after: 0.1 }],
  },
  noon: {
    matter: 'holy',
    cast: [
      { id: 'cast.judgment', rate: 0.82 },
      { id: 'holy.loose', rate: 0.8 },
    ],
  },
  zodiac: {
    matter: 'holy',
    cast: [
      { id: 'holy.mark.2', rate: 0.8 },
      { id: 'veil', rate: 0.85 },
    ],
  },
  orrery: { matter: 'holy', cast: [{ id: 'cast.halo', rate: 0.85 }, { id: 'holy.mark.2' }] },
  mirrormoon: {
    matter: 'holy',
    cast: [
      { id: 'cast.halo', rate: 1.1 },
      { id: 'cast.aegis', vol: 0.7 },
    ],
  },
  emptyrobe: {
    matter: 'soul',
    cast: [
      { id: 'veil', rate: 0.85 },
      { id: 'matter.cloth', rate: 0.8 },
    ],
  },
  secondself: { matter: 'soul', cast: [{ id: 'soul.cast' }, { id: 'veil', rate: 1.15 }] },
  smallchoir: {
    matter: 'holy',
    cast: [
      { id: 'mourner.heaven.pray', vol: 0.8, rate: 1.3 },
      { id: 'airjump.heaven', rate: 1.2 },
    ],
  },
};

/** How a thing that stands in the world is heard: set down, broken, and for as long as it is there. */
interface Thing {
  place: Say;
  break: Say;
  hum?: { id: string; vol: number; rate?: number };
}

const glass: Thing = {
  place: { id: 'matter.glass', vol: 0.8, rate: 0.9 },
  break: { id: 'shatter.heaven', vol: 0.7, rate: 1.15 },
};
const star: Thing = {
  place: { id: 'holy.mark' },
  break: { id: 'veil.gone' },
  hum: { id: 'holy.hum', vol: 0.5, rate: 1.2 },
};
const bell: Thing = { place: { id: 'bell.ready' }, break: { id: 'bell.hit', rate: 1.2 } };
const ghost: Thing = { place: { id: 'veil', vol: 0.7 }, break: { id: 'veil.gone' } };
const beast: Thing = {
  place: { id: 'fire.loose', vol: 0.7 },
  break: { id: 'fire.burst', vol: 0.8, rate: 1.2 },
  hum: { id: 'fire.hum', vol: 0.5, rate: 1.2 },
};

/** Things by kind. Unknown ones are set down and broken with the sounds of their element. */
export const THINGS: Record<string, Thing> = {
  hound: beast,
  howler: beast,
  jaws: {
    place: { id: 'matter.plate', vol: 0.8, rate: 1.2 },
    break: { id: 'guard.hell', vol: 0.8, rate: 1.2 },
  },
  pitch: {
    place: { id: 'matter.slime', rate: 0.75 },
    break: { id: 'fire.loose' },
  },
  road: { place: { id: 'matter.slime', rate: 0.6 }, break: { id: 'fire.burst' } },
  bones: {
    place: { id: 'matter.bone', rate: 0.7 },
    break: { id: 'collapse', vol: 0.8, rate: 1.2 },
  },
  keg: {
    place: { id: 'land', vol: 1.1, rate: 0.8 },
    break: { id: 'collapse', vol: 0.7, rate: 1.3 },
  },
  kennel: { place: { id: 'slam', vol: 0.8 }, break: { id: 'shatter.hell', vol: 0.8 } },
  vent: {
    place: { id: 'stone.loose' },
    break: { id: 'fire.loose', rate: 0.7 },
    hum: { id: 'fire.hum', vol: 0.9, rate: 0.8 },
  },
  fleshwall: {
    place: { id: 'matter.flesh', rate: 0.6 },
    break: { id: 'blood.burst', vol: 0.8 },
    hum: { id: 'blood.hum', vol: 0.7 },
  },
  boulder: {
    place: { id: 'quake' },
    break: { id: 'stone.burst' },
    hum: { id: 'stone.hum', vol: 1 },
  },
  pane: glass,
  rose: { ...glass, hum: { id: 'holy.hum', vol: 0.8 } },
  bell,
  vesper: { ...bell, hum: { id: 'holy.hum', vol: 0.7 } },
  note: bell,
  star,
  zodiac: star,
  orrery: { ...star, hum: { id: 'halo.hum', vol: 0.7 } },
  moon: {
    place: { id: 'cast.aegis', vol: 0.6 },
    break: glass.break,
    hum: { id: 'halo.hum', vol: 0.8 },
  },
  likeness: ghost,
  second: ghost,
  cherub: { ...ghost, place: { id: 'airjump.heaven', rate: 1.3 } },
  choir: { ...ghost, place: { id: 'airjump.heaven', rate: 1.2 } },
};
