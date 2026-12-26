import type { TrackId } from '../src/audio/music/pieces';

/**
 * What the orchestra is told before it records.
 *
 * The orchestra is ACE-Step 1.5, a model that plays music. It never makes up a piece here: it gets a
 * sketch, played from the score by `music.ts`, and these words about who plays it and how. So the
 * tunes, the chords and the pace are those of `pieces.ts` and `bosses.ts`.
 *
 *   npx vite-node tools/music.ts take <name> <outdir>     writes the sketch and the request
 *   ace-synth --models <dir> --src-audio <name>.wav --request <name>.json
 *   python3 tools/master.py <name>.wav <from> <to>        trims it, brings it to its loudness
 */
export interface Session {
  piece: TrackId;
  /** The second half of a boss. */
  late?: true;
  heat: number;
  form: readonly string[];
  /** Part of the form at which it goes round again. */
  again: number;
  key: string;
  /** Beats a minute as they are felt, which is not always how they are written. */
  pulse: number;
  /** Beats in a bar, where it is a number that an orchestra expects. */
  meter?: 3 | 4 | 6;
  words: string;
  seed: number;
}

/** Said to everybody, after the words of each. */
export const ALWAYS =
  'Dark fantasy orchestral score, live symphony orchestra and choir recorded in a stone cathedral, real acoustic instruments, expressive human players, wide natural reverb, tragic, solemn, epic';

const hell = {
  piece: 'hell',
  form: ['drone', 'A:cello', 'B:horns'],
  again: 0,
  key: 'D minor',
  pulse: 58,
  meter: 4,
  seed: 21,
} as const;
const heaven = {
  piece: 'heaven',
  form: ['air', 'A:voice', 'B:strings', 'A:cello'],
  again: 0,
  key: 'G minor',
  pulse: 62,
  meter: 3,
  seed: 31,
} as const;
const arena = {
  piece: 'arena',
  form: ['march', 'A:horns', 'B:voice', 'A:cello'],
  again: 0,
  key: 'A minor',
  pulse: 90,
  meter: 4,
  seed: 41,
} as const;

export const SESSIONS: Record<string, Session> = {
  menu: {
    piece: 'menu',
    heat: 0.2,
    form: ['intro', 'A:cello', 'B:voice+low', 'climb', 'A:all', 'B:all', 'still'],
    again: 0,
    key: 'D minor',
    pulse: 52,
    meter: 3,
    seed: 11,
    words:
      'Main theme. Begins almost in silence: concert harp, low strings and a distant bell, then a solo cello lament, then a lone soprano. War drums and timpani rise, and the whole orchestra with a great mixed choir, French horns and trombones sings the theme, mournful and majestic, then only a bell is left',
  },
  // The grand part of the title once more, with a stricter hand for its drums. `master.py` joins them.
  'menu-grand': {
    piece: 'menu',
    heat: 0.6,
    form: ['climb', 'A:all', 'B:all', 'still'],
    again: 0,
    key: 'D minor',
    pulse: 52,
    meter: 3,
    seed: 12,
    words:
      'Main theme at its height. War drums and timpani rise, then the whole orchestra with a great mixed choir, French horns and trombones sings the theme over pounding drums, mournful and majestic, then only a bell is left',
  },
  hell: {
    ...hell,
    heat: 0.15,
    words:
      'Slow, dark and lonely. A low male choir hums over sustained double basses, a solo cello plays a grieving melody, then distant French horns, a soft frame drum like a heartbeat',
  },
  'hell-hot': {
    ...hell,
    heat: 0.92,
    words:
      'A grim battle march. Pounding taiko and bass drum, driving low strings, struck anvil, a dark male choir, a grieving cello melody and then loud French horns, tremolo violins, menacing and relentless',
  },
  heaven: {
    ...heaven,
    heat: 0.15,
    words:
      'A slow sacred waltz. Concert harp, soft female choir, a lone soprano sings a sorrowful wordless melody, then warm strings, then a solo cello, cold light in an empty cathedral',
  },
  'heaven-hot': {
    ...heaven,
    heat: 0.92,
    words:
      'A merciless sacred battle waltz. Timpani and war drums, driving strings, pipe organ, church bells, female choir, a soprano and then full strings carry a sorrowful melody, grand and severe',
  },
  arena: {
    ...arena,
    heat: 0.25,
    words:
      'The moment before a duel. Pulsing low strings and a frame drum, noble French horns, then a female choir, then a solo cello, tense and proud',
  },
  'arena-hot': {
    ...arena,
    heat: 0.92,
    words:
      'A duel to the death. Thundering taiko and bass drum, racing string ostinato, bold French horns and trombones, full mixed choir, struck anvil, fierce, heroic and tragic',
  },
  last: {
    piece: 'last',
    heat: 0.95,
    form: ['wake', 'A:horns', 'B:voice', 'A:strings', 'B:horns+voice'],
    again: 1,
    key: 'D minor',
    pulse: 84,
    meter: 3,
    seed: 51,
    words:
      'The final battle. The main theme returns as a tragic, thundering waltz: French horns and trombones, soaring violins, full mixed choir, pipe organ, church bell, taiko drums and a great gong, desperate and magnificent',
  },
  justicar: {
    piece: 'justicar',
    heat: 0.85,
    form: ['wake', 'A:organ', 'A:voice', 'B:organ', 'A:strings'],
    again: 1,
    key: 'E minor',
    pulse: 92,
    meter: 3,
    seed: 61,
    words:
      'A dance for the dead. A great pipe organ leads a dark waltz, then a female choir, then full strings, timpani and church bells, holy, cold and merciless',
  },
  moloch: {
    piece: 'moloch',
    heat: 0.85,
    form: ['wake', 'A:horns', 'B:horns+two+low', 'call'],
    again: 1,
    key: 'C minor',
    pulse: 66,
    meter: 4,
    seed: 71,
    words:
      'The gatekeeper of Hell. A section of loud French horns carries a dramatic, tragic theme, answered by horns far away, over trombones, tuba, heavy bass drum, gong and a deep male choir',
  },
  'moloch-late': {
    piece: 'moloch',
    late: true,
    heat: 0.9,
    form: ['turn', 'fast:horns', 'fast:horns+high', 'B:horns+high', 'turn', 'B:horns+high'],
    again: 1,
    key: 'C minor',
    pulse: 88,
    meter: 4,
    seed: 72,
    words:
      'The gatekeeper of Hell in fury. Blazing French horns at full force, trombones, racing low strings, taiko, anvil and a shouting male choir, desperate, violent and grand',
  },
  vexa: {
    piece: 'vexa',
    heat: 0.85,
    form: ['web', 'A:reed', 'B:fiddle', 'A:reed+shade', 'web', 'B:fiddle+shade'],
    again: 1,
    key: 'F# minor',
    pulse: 57,
    meter: 6,
    seed: 81,
    words:
      'The ash widow. A slow, seductive and sinister dance: a low bass clarinet, then a lone solo violin full of longing, plucked strings, harp and whispering women, intimate and dangerous',
  },
  'vexa-late': {
    piece: 'vexa',
    late: true,
    heat: 0.9,
    form: ['torn', 'A:fiddle', 'A:fiddle+reed', 'B:cry', 'torn', 'A:fiddle+reed', 'B:cry'],
    again: 0,
    key: 'F# minor',
    pulse: 100,
    seed: 82,
    words:
      'The ash widow torn apart. A frantic limping dance in five, a wild solo violin, a wailing woman, stabbing strings, hand drums and low brass, feverish and cruel',
  },
  cerberus: {
    piece: 'cerberus',
    heat: 0.9,
    form: ['wake', 'round', 'B:horns', 'round', 'B:horns+low'],
    again: 1,
    key: 'E minor',
    pulse: 130,
    seed: 91,
    words:
      'A three-headed hound hunts. Three savage cello sections chase each other from side to side with harsh short bows, relentless drums, snarling low brass and howling French horns, brutal and fast',
  },
  'cerberus-late': {
    piece: 'cerberus',
    late: true,
    heat: 0.95,
    form: ['close', 'B', 'close', 'B:high'],
    again: 0,
    key: 'F minor',
    pulse: 150,
    seed: 92,
    words:
      'A three-headed hound goes mad. Frenzied low strings, pounding war drums, roaring trombones, howling French horns and shouting men, savage and breathless',
  },
  gargoyle: {
    piece: 'gargoyle',
    heat: 0.85,
    form: ['still', 'A', 'still', 'A:low'],
    again: 0,
    key: 'Eb minor',
    pulse: 72,
    seed: 101,
    words:
      'A statue that may be alive. Long silences, scraping stone, very low cellos and double basses, a muted gong, hollow strokes on stone, a dark murmur of men, dread and patience',
  },
  'gargoyle-late': {
    piece: 'gargoyle',
    late: true,
    heat: 0.9,
    form: ['drop', 'A', 'B', 'A:high'],
    again: 0,
    key: 'Eb minor',
    pulse: 156,
    seed: 102,
    words:
      'The statue takes flight. Strings plunge from high to low, hammering stone and bass drum in five, trombones and shouting men, heavy, sudden and violent',
  },
  dragon: {
    piece: 'dragon',
    heat: 0.85,
    form: ['breath', 'A:deep', 'A:deep+men', 'B:horns+deep'],
    again: 1,
    key: 'B minor',
    pulse: 50,
    meter: 3,
    seed: 111,
    words:
      'An ancient dragon buried under the earth awakes. Immense and slow: massed trombones and tuba, deep male choir, a huge gong and bass drum, then French horns, awe and doom',
  },
  'dragon-late': {
    piece: 'dragon',
    late: true,
    heat: 0.95,
    form: ['roar', 'A', 'B', 'roar', 'B'],
    again: 1,
    key: 'C# minor',
    pulse: 66,
    meter: 3,
    seed: 112,
    words:
      'The ancient dragon in flames. Full brass at its loudest, great mixed choir, thundering drums, gong, sweeping strings, colossal and apocalyptic',
  },
  seraphine: {
    piece: 'seraphine',
    heat: 0.85,
    form: ['breath', 'A:one', 'B:one+two', 'A:all'],
    again: 1,
    key: 'F minor',
    pulse: 69,
    meter: 4,
    seed: 121,
    words:
      'The last choir. Voices only, no instruments: a lone soprano, answered by a second, then a full female and male choir in close, aching harmony like a lament from Bulgaria, a cappella in a vast cathedral',
  },
  'seraphine-late': {
    piece: 'seraphine',
    late: true,
    heat: 0.9,
    form: ['cry', 'A', 'B:top', 'cry', 'A:top', 'B:top'],
    again: 1,
    key: 'Ab minor',
    pulse: 104,
    meter: 4,
    seed: 122,
    words:
      'The last choir in fury. Voices only: a huge choir sings loud, sharp and rhythmic, men stamp and chant below, sopranos soar above, ecstatic and terrifying, a cappella',
  },
  wheel: {
    piece: 'wheel',
    heat: 0.85,
    form: ['open', 'A:voice', 'B', 'A:voice+glass'],
    again: 1,
    key: 'E major',
    pulse: 104,
    seed: 131,
    words:
      'An angel made of wheels and eyes. Unearthly and hypnotic: ringing glass, celesta, sliding voices in close dissonant clusters, turning high strings, an organ, wonder and terror',
  },
  'wheel-late': {
    piece: 'wheel',
    late: true,
    heat: 0.9,
    form: ['open', 'B:voice', 'B:voice+glass'],
    again: 1,
    key: 'E major',
    pulse: 165,
    seed: 132,
    words:
      'The wheels of the angel spin out of control. Whirling glass, celesta and strings, a screaming cluster choir, organ, heavy drums in uneven bars, dizzy and overwhelming',
  },
  ram: {
    piece: 'ram',
    heat: 0.85,
    form: ['call', 'A:pipe', 'B:pipe+horns', 'call', 'B:horns', 'A:pipe+all'],
    again: 1,
    key: 'D minor',
    pulse: 71,
    meter: 6,
    seed: 141,
    words:
      "A divine beast on a mountain. An ancient ram's horn calls, a lonely wooden shepherd's flute plays a folk melody, frame drums like hooves, then French horns and strings, pastoral, old and mournful",
  },
  'ram-late': {
    piece: 'ram',
    late: true,
    heat: 0.9,
    form: ['call', 'B:horns', 'C:choir', 'B:horns+choir', 'call', 'C:choir'],
    again: 1,
    key: 'D minor',
    pulse: 102,
    meter: 6,
    seed: 142,
    words:
      "The divine beast charges. Galloping drums, ram's horns, bold French horns, driving strings and a full choir, wild, sacred and unstoppable",
  },
  archangel: {
    piece: 'archangel',
    heat: 0.85,
    form: ['wake', 'A:brass', 'A:brass+low', 'B:choir', 'B:choir+brass'],
    again: 1,
    key: 'Bb minor',
    pulse: 104,
    meter: 4,
    seed: 151,
    words:
      'An archangel in sealed armour. Stern trumpets and trombones with a proud dotted theme, a marching snare and timpani, then a great choir, church bells, glorious and without pity',
  },
  'archangel-late': {
    piece: 'archangel',
    late: true,
    heat: 0.95,
    form: ['wake', 'B:choir', 'A:brass', 'B:choir+brass'],
    again: 1,
    key: 'C# minor',
    pulse: 134,
    meter: 4,
    seed: 152,
    words:
      'The archangel unleashed. Blazing trumpets, French horns and trombones, a huge choir at full voice, racing strings, timpani and bells, triumphant, terrible and tragic',
  },
};
