import { INSTRUMENTS, bakeNote, instrument, type InstrumentId } from './music/instruments';
import { SOUNDS } from './sounds';
import { HALLS, echo, type HallId } from './synth/halls';
import { bake, pack, type Take } from './synth/recipe';

/** One thing to make: every take of a sound, an echo, or every note of an instrument. */
export interface Order {
  kind: 'sound' | 'hall' | 'note';
  id: string;
  /** Every fight needs it, so nothing may be made before it. */
  core?: boolean;
}

/** A finished piece. `n` counts the takes of a sound, or names the pitch of a note. */
export interface Piece extends Order {
  n: number;
  sides: Take[];
}

/** Makes what was ordered, piece by piece, so that whoever asks can pause in between. */
export function* forge({ kind, id }: Order): Generator<Piece> {
  if (kind === 'hall') yield { kind, id, n: 0, sides: echo(id as HallId).map((x) => pack(x)) };
  else if (kind === 'note') {
    const it = instrument(id as InstrumentId);
    for (const midi of it.pitches) {
      // Nobody plays so hard that the highs of a dark instrument would be heard.
      const x = bakeNote(id as InstrumentId, midi);
      yield { kind, id, n: midi, sides: [it.hard < 7000 ? pack(x, false, true) : pack(x)] };
    }
  } else {
    const recipe = SOUNDS[id];
    for (let n = 0; n < recipe.takes; n++)
      yield { kind, id, n, sides: [pack(bake(id, recipe, n), !!recipe.loop)] };
  }
}

/**
 * Everything the game needs, in the order it is needed: menus and the title first, then what every
 * fight uses, then the monsters, and bosses at the end.
 */
export function orders(): Order[] {
  const left = new Set(Object.keys(SOUNDS).filter((id) => !SOUNDS[id].spare));
  const sounds = (...heads: string[]): Order[] => {
    const ids = [...left].filter((id) => heads.some((h) => id.startsWith(h)));
    for (const id of ids) left.delete(id);
    return ids.map((id) => ({ kind: 'sound', id }));
  };
  const notes = (...ids: InstrumentId[]): Order[] => ids.map((id) => ({ kind: 'note', id }));
  const halls = (...ids: HallId[]): Order[] => ids.map((id) => ({ kind: 'hall', id }));
  const core: Order[] = [
    ...sounds('ui.'),
    ...halls('hall', 'cathedral'),
    ...notes('harp', 'cello', 'basses'),
    ...sounds('bed.wind', 'swing.', 'blow.', 'matter.', 'step.', 'jump.', 'airjump.', 'land'),
    ...sounds('dash.', 'effort.', 'strain.', 'hurt.', 'rustle', 'guard.', 'parry', 'kill.'),
    ...notes('women', 'strings', 'bell', 'soprano'),
    ...halls('keep'),
    ...sounds('xp', 'coin', 'any.', 'fire.', 'holy.'),
  ].map((o) => ({ ...o, core: true }));
  const first: Order[] = [
    ...core,
    ...notes('men', 'frame', 'taiko'),
    ...sounds('grunt.', 'hopper.', 'flyer.', 'bed.draft', 'door', 'clear', 'pick', 'count'),
    ...sounds('cast.', 'levelup.', 'chest', 'caster.', 'charger.', 'brute.', 'fight', 'tick'),
    ...sounds('bed.sky', 'bed.embers', 'bed.choir', 'bed.damned'),
    ...notes('horns', 'timpani', 'anvil', 'organ', 'tam'),
  ];
  const last = sounds('invader.', 'boss.');
  // Whatever has no place above still comes, and so does any hall or instrument that is new.
  const named = new Set(first.map((o) => o.kind + o.id));
  const others = [
    ...notes(...(Object.keys(INSTRUMENTS) as InstrumentId[])),
    ...halls(...(Object.keys(HALLS) as HallId[])),
  ].filter((o) => !named.has(o.kind + o.id));
  return [...first, ...sounds(''), ...others, ...last];
}
