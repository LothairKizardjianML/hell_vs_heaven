import type { Faction } from '../content/factions';
import { serif } from './serif';

/** A word in the title lettering: old copper for Hell, tarnished gold for Heaven. */
export const logo = (word: string, side: Faction, size = 48): HTMLCanvasElement =>
  serif(word, size, side === 'hell' ? 0xd87448 : 0xe4c070);
