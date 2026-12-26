import type { Faction } from '../../content/factions';
import { cerberus } from './cerberus';
import { dragon } from './dragon';
import { cinderSkull, ophan } from './flyers';
import { gargoyle } from './gargoyle';
import { heap, incense } from './hoppers';
import { maw } from './maw';
import { ram } from './ram';
import { hound, lion } from './runners';
import type { Creature } from './stage';
import { wheel } from './wheel';

/** The lords that do not stand on two legs. */
export const GREAT_BEASTS = { cerberus, gargoyle, dragon, wheel, ram } satisfies Record<
  string,
  Creature
>;
export type BeastId = keyof typeof GREAT_BEASTS;

export const isBeast = (id: string): id is BeastId => id in GREAT_BEASTS;

/** Foes that do not walk on two legs, as Hell and Heaven have them. */
export const SMALL_BEASTS = {
  charger: { hell: hound, heaven: lion },
  flyer: { hell: cinderSkull, heaven: ophan },
  hopper: { hell: heap, heaven: incense },
  digger: { hell: maw, heaven: maw },
} satisfies Record<string, Record<Faction, Creature>>;
