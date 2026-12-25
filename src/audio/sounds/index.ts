import type { Book } from '../synth/recipe';
import { ARMS } from './arms';
import { BLOWS } from './blows';
import { BEASTS } from './beasts';
import { BEDS } from './beds';
import { BODY } from './body';
import { MAGIC } from './magic';
import { PLACES, TOUCH, WORLD } from './world';

/** Every sound in the game, by where it belongs. */
export const SHELVES: Record<string, Book> = {
  Weapons: ARMS,
  Blows: BLOWS,
  Bodies: BODY,
  Magic: MAGIC,
  Monsters: BEASTS,
  World: WORLD,
  Menus: TOUCH,
  'Far away': PLACES,
  Beds: BEDS,
};

/** Every sound in the game, by name. */
export const SOUNDS: Book = Object.assign({}, ...Object.values(SHELVES)) as Book;
