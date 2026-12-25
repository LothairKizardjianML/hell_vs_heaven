import { cerberus } from './cerberus';
import { dragon } from './dragon';
import { gargoyle } from './gargoyle';
import { carveBeast, type Beast } from './pose';
import { ram } from './ram';
import { wheel } from './wheel';
import type { Cutout } from '../background';

/** The lords that do not stand on two legs. */
const BEASTS = { cerberus, gargoyle, dragon, wheel, ram };
export type BeastId = keyof typeof BEASTS;

export const isBeast = (id: string): id is BeastId => id in BEASTS;

// Each of them has a pose of its own kind, which only its own drawing has to know.
const of = (id: BeastId): Beast => BEASTS[id] as unknown as Beast;
export const clipOf = (id: BeastId, clip: string): Beast['clips'][string] => of(id).clips[clip];
export const clipNames = (id: BeastId): string[] => Object.keys(of(id).clips);

/** Draws picture `i` of a clip. */
export const cutBeast = (id: BeastId, clip: string, i: number): Cutout =>
  carveBeast(of(id), clip, i, 1).crop();

/** Every picture of a clip with the empty space around it, to see whether anything is missing. */
export const uncut = (
  id: BeastId,
  clip: string,
): { d: Uint32Array; w: number; h: number; i: number }[] =>
  Array.from({ length: clipOf(id, clip).n }, (_, i) => {
    const { d, w, h } = carveBeast(of(id), clip, i, 1);
    return { d, w, h, i };
  });
