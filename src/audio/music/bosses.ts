import { lift, up, type Part, type Piece } from './score';

/**
 * One piece for every boss, to be told apart with closed eyes: each has a tune, a key, a pulse and a
 * lead of its own. All of them have a second half that begins when the boss has lost half its life.
 *
 *              key           pulse              lead
 *   moloch     C minor       4/4, a tread       French horns
 *   vexa       F# minor      6/8, then 5/8      a low reed, a lone violin
 *   cerberus   E, crushed    9/8, relentless    three bows that hunt each other
 *   gargoyle   Eb minor      5/4 and silence    stone, low strings
 *   dragon     B minor       3/2, immense       trombones and men
 *   seraphine  F minor       free, then 4/4     voices, nothing but voices
 *   wheel      E, with a #4  7/8, then 11/8     glass, voices that slide
 *   ram        D, a b7       6/8, hooves        a shepherd's pipe, a ram's horn
 *   archangel  Bb minor      4/4, dotted        trumpets, a choir
 *
 * The tenth, Justicar, is `bossHeaven` in `pieces.ts`.
 */

/** A part that only comes in as the fight gets hot. */
const at = (from: number, full: number, p: Part): Part => ({ ...p, heat: [from, full] });

// Hell.

const GATE = {
  A: "mf C4:2.5 D4:.5 Eb4 | Eb4:1.5 C4:.5 Ab3:2 | ' F4:2.5 G4:.5 Ab4 | G4:4<> | ' f G4:1.5 Eb4:.5 C4:2 | Ab4:1.5 G4:.5 Eb4:2 | ' F4:2 Db4 Ab3 | G3 B3 D4:2<",
  B: "f C4:1.5 Eb4:.5 Ab4:2 | G4:1.5 F4:.5 Eb4:2 | ' F4:1.5 Ab4:.5 C5:2< | C5 Bb4:.5 Ab4:.5 G4:2 | ' ff F4:1.5 Ab4:.5 Db5:2< | C5:1.5 Ab4:.5 Eb4:2 | ' F4 Ab4 C5 D5 | B4:4<",
  under:
    "f Ab3:1.5 C4:.5 C4:2 | Bb3:2 Bb3:2 | ' Ab3:2 Ab4:2< | Eb4:2 Eb4:2 | ' Db4:1.5 F4:.5 F4:2< | Eb4:2 C4:2 | ' D4:2 F4 Ab4 | G4:4<",
  // The same words, spat out.
  fast: "ff C4:1.25 D4:.25 Eb4:.5 Eb4:.75 C4:.25 Ab3 | ' F4:1.25 G4:.25 Ab4:.5 G4:2 | ' G4:.75 Eb4:.25 C4 Ab4:.75 G4:.25 Eb4 | ' F4 Db4:.5 Ab3:.5 G3:.5 B3:.5 D4<",
};
const GATE_CHORDS = {
  A: 'Cm Ab Fm G Cm Ab/C Db G',
  B: 'Ab Eb/G Fm Cm/Eb Db Ab/C Dm7b5 G',
};

/** Moloch, the Gatekeeper. Horns call from the gate, and from far behind it horns answer. */
const moloch: Piece = {
  bpm: 66,
  meter: 4,
  free: 0.35,
  wait: 1.4,
  hall: 0.75,
  chords: { ...GATE_CHORDS, wake: 'C5 C5', call: 'C5 Db/C C5 G' },
  form: ['wake', 'A:horns', 'call', 'A:horns+low', 'B:horns+two+low', 'call', 'B:horns+two+low'],
  again: 1,
  parts: [
    {
      who: 'corni',
      kind: 'line',
      role: 'horns',
      gain: 1.7,
      pan: 0.1,
      play: { A: GATE.A, B: GATE.B },
    },
    { who: 'corni', kind: 'line', role: 'two', gain: 1.15, pan: 0.35, play: { B: GATE.under } },
    {
      who: 'corni',
      kind: 'line',
      gain: 1.75,
      pan: 0.3,
      play: { call: "ff G3:.5 C4:.5 G4:3> | _:4 | ' G3:.5 C4:.5 Ab4 G4:2> | _:4" },
    },
    {
      who: 'corni',
      kind: 'line',
      gain: 1.9,
      pan: -0.7,
      far: 1,
      play: {
        wake: "mf G3:.5 C4:.5 G4:3> | ' G3:.5 C4:.5 Db4 C4:2>",
        call: "_:4 | f G3:.5 C4:.5 F4 Db4:2> | _:4 | ' G3:.5 B3:.5 G4:3>",
        A: '_:15 | mf G3:.5 D4:.5 | _:16',
      },
    },
    {
      who: 'trombones',
      kind: 'line',
      role: 'low',
      gain: 1.1,
      pan: -0.2,
      shift: -1,
      play: { A: GATE.A, B: GATE.B },
    },
    {
      who: 'trombones',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 46,
      play: { A: 'mp', B: 'mf', call: 'mf<' },
    },
    { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'mf r:1.5 r:1.5 r:1', wake: 'p r:4' } },
    {
      who: 'gran',
      kind: 'drum',
      gain: 0.95,
      play: { '*': 'X.......x.......', wake: 'X...............' },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.55,
      play: { '*': 'X.....x.....x... X.....x.....x.xx', wake: '........x.....o.' },
    },
    {
      who: 'tam',
      kind: 'drum',
      gain: 0.7,
      pan: -0.3,
      play: { wake: 'X___ ____', B: 'X___ ____ ____ ____', call: 'x___ ____ ____ ____' },
    },
    at(0.25, 0.45, {
      who: 'men',
      kind: 'pad',
      gain: 0.85,
      voices: 4,
      around: 50,
      play: { A: 'mf', B: 'f', call: 'mf<' },
    }),
    at(0.35, 0.55, {
      who: 'chop',
      kind: 'harp',
      gain: 0.8,
      shift: -1,
      play: { '*': 'mf 0010010100100101' },
    }),
    at(0.5, 0.7, {
      who: 'anvil',
      kind: 'drum',
      gain: 1.1,
      pan: -0.45,
      play: { '*': '....x.......x... ....x.......x.x.' },
    }),
    at(0.6, 0.8, {
      who: 'women',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 69,
      play: { A: 'mf', B: 'f' },
    }),
  ],
  second: {
    bpm: 88,
    meter: 4,
    free: 0.08,
    wait: 0.9,
    hall: 0.6,
    chords: {
      turn: 'C5 Db/C',
      fast: 'Cm:2 Ab:2 Fm:2 G:2 Cm:2 Ab/C:2 Db:2 G:2',
      B: GATE_CHORDS.B,
    },
    form: ['turn', 'fast:horns', 'fast:horns+high', 'B:horns+high', 'turn', 'B:horns+high'],
    again: 1,
    parts: [
      {
        who: 'corni',
        kind: 'line',
        role: 'horns',
        gain: 1.75,
        pan: 0.15,
        play: { fast: GATE.fast, B: GATE.B },
      },
      {
        who: 'corni',
        kind: 'line',
        gain: 1.9,
        pan: 0.1,
        play: { turn: 'ff G3:.5 C4:.5 G4:1.5 Ab4:.5 G4 | Db5:4<>' },
      },
      { who: 'corni', kind: 'line', role: 'horns', gain: 1, pan: 0.4, play: { B: GATE.under } },
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.3,
        pan: -0.25,
        shift: -1,
        play: { fast: GATE.fast, B: GATE.B, turn: 'ff C4:3 C4 | Db4:4<>' },
      },
      {
        who: 'men',
        kind: 'pad',
        gain: 1,
        voices: 4,
        around: 52,
        play: { fast: 'f', B: 'f', turn: 'f<' },
      },
      {
        who: 'women',
        kind: 'pad',
        role: 'high',
        gain: 0.95,
        voices: 3,
        around: 70,
        play: { fast: 'f', B: 'f' },
      },
      { who: 'chop', kind: 'harp', gain: 0.95, shift: -1, play: { '*': 'f 001001001012' } },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'f r:1' } },
      { who: 'gran', kind: 'drum', gain: 1, play: { '*': 'X...X...', turn: 'X....... X.......' } },
      {
        who: 'taiko',
        kind: 'drum',
        gain: 0.65,
        play: { '*': 'X..x..X..x.x X..x..X.xxxx', turn: 'X........... X.....x..xxx' },
      },
      { who: 'anvil', kind: 'drum', gain: 1.1, pan: -0.45, play: { '*': '...x.....x..' } },
      {
        who: 'ho',
        kind: 'harp',
        gain: 0.7,
        shift: 0,
        play: { fast: 'ff 0___0___', B: 'f 0_______' },
      },
      {
        who: 'tam',
        kind: 'drum',
        gain: 0.8,
        pan: -0.3,
        play: { turn: 'X___ X___', B: 'X___ ____ ____ ____ X___ ____ ____ ____' },
      },
    ],
  },
};

const WEB = {
  A: "mp C#4:3 D4 C#4 A3 | F#3:3 A3 D4:2 | ' D4:2 C#4 B3:3 | G#3:2 F3 C#4:3<> | ' mf F#4:3 ~E4 D4 C#4 | B3:2 D4 ~G4:3> | ' mp F4:2 E4 D4 C#4 B3 | A3:1.5 G#3:.5 F#3:4>",
  B: "p E5:3 C#5:3 | D5 E5 D5 B4:3 | ' C#5:3 A4:3 | B4 C#5 B4 G#4:3 | ' mf F#5:3 D5:3 | E5:2 F#5 E5 C#5:2 | ' mp D5:3 B4 C#5 D5 | C#5:2 ~D5 ~C#5:3>",
  // One beat is missing from every bar. She limps now, and is the faster for it.
  limp: "f C#5:2.5 D5:.5 C#5 A4 | F#4:2.5 A4:.5 D5:2 | ' D5:2 C#5 B4:2 | G#4:2 F4 C#5:2< | ' ff F#5:2.5 ~E5:.5 D5 C#5 | B4:2 D5 ~G5:2> | ' f F5 E5 D5 C#5 B4 | A4 G#4 F#4:3>",
};
const WEB_CHORDS = 'F#m D/F# Bm C#7 F#m G C#7 F#m';

/** Vexa, the Ash Widow. A dance for one who is left, played low, and closer than you would like. */
const vexa: Piece = {
  gain: 1.35,
  bpm: 172,
  meter: 6,
  free: 0.75,
  wait: 1.6,
  hall: 0.35,
  chords: { A: WEB_CHORDS, B: 'A E/G# F#m C#m D A/C# Bm7 C#7', web: 'F#m F#m C#7 F#m' },
  form: ['web', 'A:reed', 'B:fiddle', 'A:reed+shade', 'web', 'B:fiddle+shade', 'A:fiddle'],
  again: 1,
  parts: [
    { who: 'reed', kind: 'line', role: 'reed', gain: 1.45, pan: -0.12, play: { A: WEB.A } },
    {
      who: 'fiddle',
      kind: 'line',
      role: 'fiddle',
      gain: 1.25,
      pan: 0.2,
      play: { B: WEB.B, A: up(WEB.A, 12) },
    },
    // Somebody hums along who is not there.
    {
      who: 'women',
      kind: 'line',
      role: 'shade',
      gain: 0.8,
      far: 0.7,
      pan: 0.6,
      play: {
        A: "p F#4:6 | A4:6 | ' B4:6 | ~G#4:6 | ' A4:6 | ~B4:6 | ' ~G#4:6 | F#4:6",
        B: "p C#5:6 | B4:6 | ' A4:6 | G#4:6 | ' A4:6 | ~C#5:6 | ' B4:6 | ~G#4:6",
      },
    },
    {
      who: 'pizz',
      kind: 'harp',
      gain: 1,
      shift: -1,
      play: { A: 'mp 0__2_1 0__2__', B: 'p 0__2_4 0__2_1', web: 'p 0__2__ 0_____' },
    },
    {
      who: 'harp',
      kind: 'harp',
      gain: 0.6,
      pan: 0.45,
      shift: 1,
      play: { web: 'p ___4_3 ______', A: 'p ____2_ ______', B: 'p _2_3_2 _1_2_1' },
    },
    {
      who: 'chime',
      kind: 'line',
      gain: 0.5,
      pan: -0.5,
      play: { web: 'p C#6:12 _:12', A: 'pp _:42 C#6:6', B: 'pp _:42 F5:6' },
    },
    at(0.2, 0.4, {
      who: 'cello',
      kind: 'line',
      gain: 0.85,
      pan: -0.4,
      play: {
        A: "p F#3:3 E3:3 | D3:6 | ' D3:3 C#3:3 | B2:3 C#3:3 | ' A3:3 G#3:3 | G3:6 | ' G#3:3 F3:3 | F#3:6",
        B: "p C#4:6 | B3:6 | ' A3:6 | G#3:6 | ' F#3:6 | E3:6 | ' D3:6 | C#3:6",
      },
    }),
    at(0.3, 0.5, {
      who: 'frame',
      kind: 'drum',
      gain: 0.75,
      pan: 0.2,
      play: { '*': 'x..o.o x..oo.' },
    }),
    at(0.42, 0.62, {
      who: 'strings',
      kind: 'harp',
      gain: 0.55,
      shift: 1,
      play: { '*': 'mp 001002001012' },
    }),
    at(0.5, 0.7, {
      who: 'chop',
      kind: 'harp',
      gain: 0.75,
      shift: -1,
      play: { '*': 'mf 0__0_1 0__0__' },
    }),
    at(0.6, 0.8, { who: 'taiko', kind: 'drum', gain: 0.45, play: { '*': 'X....x x.....' } }),
    at(0.68, 0.85, {
      who: 'women',
      kind: 'pad',
      gain: 0.7,
      voices: 3,
      around: 67,
      play: { '*': 'mf' },
    }),
  ],
  second: {
    gain: 1.05,
    bpm: 250,
    meter: 5,
    free: 0.25,
    wait: 1,
    hall: 0.4,
    chords: { torn: 'F#m G F#m G', A: WEB_CHORDS, B: 'D E C#m F#m D Bm G C#7' },
    form: ['torn', 'A:fiddle', 'A:fiddle+reed', 'B:cry', 'torn', 'A:fiddle+reed', 'B:cry'],
    again: 1,
    parts: [
      { who: 'fiddle', kind: 'line', role: 'fiddle', gain: 1.75, pan: 0.15, play: { A: WEB.limp } },
      {
        who: 'reed',
        kind: 'line',
        role: 'reed',
        gain: 1.5,
        pan: -0.25,
        shift: -1,
        play: { A: WEB.limp },
      },
      {
        who: 'women',
        kind: 'line',
        role: 'cry',
        gain: 1.4,
        play: {
          B: "f A4:3 ~D5:2 | B4:5 | ' G#4:3 ~C#5:2 | A4:5 | ' ff F#5:3 ~D5:2 | ~B4:5 | ' ~G5:3 ~D5:2 | ~C#5:5<",
        },
      },
      {
        who: 'chime',
        kind: 'harp',
        gain: 0.5,
        pan: -0.4,
        shift: 2,
        play: { torn: 'mf 4_3_2 5_4_3' },
      },
      { who: 'pizz', kind: 'harp', gain: 1, shift: -1, play: { '*': 'f 0_21_ 0_2__' } },
      {
        who: 'chop',
        kind: 'harp',
        gain: 0.95,
        shift: -1,
        play: { '*': 'f 0010011010 0010010110' },
      },
      { who: 'strings', kind: 'harp', gain: 0.75, shift: 1, play: { '*': 'mf 0120210120' } },
      { who: 'basses', kind: 'bass', gain: 0.9, play: { '*': 'mf r:3 r:2' } },
      { who: 'taiko', kind: 'drum', gain: 0.6, play: { '*': 'X..x. X..xx' } },
      { who: 'frame', kind: 'drum', gain: 0.9, pan: 0.3, play: { '*': '..xo.o.xoo' } },
      at(0.8, 0.95, {
        who: 'women',
        kind: 'pad',
        gain: 0.75,
        voices: 3,
        around: 69,
        play: { A: 'f' },
      }),
    ],
  },
};

/** The three bars of the round. Laid over each other in any order, they are one chord. */
const FANG = 'f E3 E3 G3 F3 F3 A3 D3 D3 F3';
const CHASE = "' _ B3 B3 _ C4 C4 _ A3 B3";
const HOWL = "' E4:3 F4:2 E4 D4:3>";
/** One head: it runs, it cuts off the way, it howls. The others do the same, a bar behind. */
const head = (n: number): string => {
  const bars = [FANG, CHASE, HOWL];
  return Array.from({ length: 9 }, (_, i) => bars[(i + 3 - n) % 3]).join(" | ' ");
};
const HUNT =
  "f E4:5 F#4 G4:3 | G4:2 F#4 E4:3 C4:3 | ' A4:5 B4 C5:3 | B4:6 F#4:3 | ' ff G4:5 A4 B4:3 | C5:2 B4 G4:3 E4:3 | ' F4:3 A4:3 C5:3 | B4:9<";
const HUNT_CHORDS = 'Em C Am B Em C F B';
const three = (f: (n: number, pan: number) => Part): Part[] =>
  [-0.75, 0.75, 0].map((pan, n) => f(n, pan));

/** Cerberus, the Threefold Hunger. Three voices hunt each other from ear to ear. */
const cerberus: Piece = {
  bpm: 390,
  meter: 9,
  free: 0.04,
  wait: 0.8,
  hall: 0.3,
  chords: {
    wake: 'E5 E5',
    round: Array(9).fill('Em:3 F:3 Dm:3').join(' '),
    B: HUNT_CHORDS,
  },
  form: ['wake', 'round', 'B:horns', 'round', 'B:horns+low'],
  again: 1,
  parts: [
    // The pulse never lets go.
    { who: 'frame', kind: 'drum', gain: 0.95, play: { '*': 'xooxooxoo' } },
    {
      who: 'gran',
      kind: 'drum',
      gain: 0.8,
      play: { '*': 'X..x..x..', wake: 'X........ X..x..xxx' },
    },
    { who: 'basses', kind: 'bass', gain: 0.9, play: { round: 'mf r:3', B: 'mf r:3 r:3 f:3' } },
    ...three((n, pan) => ({
      who: 'chop',
      kind: 'line',
      gain: 1.25,
      pan,
      play: { round: head(n) },
    })),
    // Each head has one note of the chord.
    ...three((n, pan) => ({
      who: 'chop',
      kind: 'harp',
      gain: 1,
      pan,
      play: { B: `f ${['0__0__0__', '_1__1__1_', '__2__2__2'][n]}` },
    })),
    ...three((n, pan) => ({
      who: 'ho',
      kind: 'line',
      gain: 0.95,
      pan,
      play: {
        round: `f ${Array.from({ length: 9 }, (_, i) => (i % 3 === n ? `${['E3', 'B3', 'G3'][n]} _:8` : '_:9')).join(' ')}`,
        wake: `f _:${9 + n * 3} ${['E3', 'B3', 'E4'][n]}:3`,
      },
    })),
    { who: 'corni', kind: 'line', role: 'horns', gain: 1.6, pan: 0.15, play: { B: HUNT } },
    {
      who: 'trombones',
      kind: 'line',
      role: 'low',
      gain: 1.1,
      pan: -0.15,
      shift: -1,
      play: { B: HUNT },
    },
    at(0.3, 0.5, { who: 'taiko', kind: 'drum', gain: 0.6, play: { '*': 'X....x.x. X....x.xx' } }),
    at(0.45, 0.65, {
      who: 'trombones',
      kind: 'pad',
      gain: 0.75,
      voices: 3,
      around: 47,
      play: { round: 'mf>', B: 'mf' },
    }),
    at(0.55, 0.75, {
      who: 'men',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 52,
      play: { round: 'mf', B: 'f' },
    }),
    at(0.65, 0.82, {
      who: 'anvil',
      kind: 'drum',
      gain: 0.95,
      pan: 0.4,
      play: { '*': '___x_____ ______x__' },
    }),
  ],
  second: {
    bpm: 450,
    meter: 9,
    free: 0.04,
    wait: 0.7,
    hall: 0.35,
    chords: {
      close: lift('Em Em F F Dm Dm F B', 1),
      B: lift(HUNT_CHORDS, 1),
    },
    form: ['close', 'B', 'close', 'B:high'],
    again: 0,
    parts: [
      { who: 'frame', kind: 'drum', gain: 0.95, play: { '*': 'xxoxxoxxo' } },
      { who: 'gran', kind: 'drum', gain: 0.95, play: { '*': 'X..X..X..' } },
      { who: 'taiko', kind: 'drum', gain: 0.75, play: { '*': 'X.xx.xX.x X.xx.xXxx' } },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'f r:3' } },
      // They have closed in: each howls before the last one is done.
      ...three((n, pan) => ({
        who: 'corni',
        kind: 'line',
        gain: 1.3,
        pan: pan * 0.8,
        play: {
          close: up(
            [
              "ff E4:6> _:3 | ' G4:6> _:3 | ' F4:6> _:3 | ' A4:6> _:3 | ' D4:6> _:3 | ' F4:6> _:3 | ' F4:6> _:3 | ' D#4:9<",
              "ff _:3 B4:6> | ' _:3 B4:6> | ' _:3 C5:6> | ' _:3 C5:6> | ' _:3 A4:6> | ' _:3 A4:6> | ' _:3 C5:6> | ' _:3 B4:6<",
              "ff _:6 E5:3> | ' _:6 D5:3> | ' _:6 F5:3> | ' _:6 E5:3> | ' _:6 D5:3> | ' _:6 F5:3> | ' _:6 A4:3> | ' _:6 F#4:3<",
            ][n],
            1,
          ),
        },
      })),
      ...three((n, pan) => ({
        who: 'chop',
        kind: 'harp',
        gain: 1.05,
        pan,
        play: { '*': `f ${['0_00_00_0', '1_11_1_11', '_22_2222_'][n]}` },
      })),
      ...three((n, pan) => ({
        who: 'ho',
        kind: 'harp',
        gain: 0.8,
        pan,
        play: { close: `ff ${['0________', '___1_____', '______2__'][n]}` },
      })),
      { who: 'corni', kind: 'line', gain: 1.6, pan: 0.15, play: { B: up(HUNT, 1) } },
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.35,
        pan: -0.15,
        shift: -1,
        play: { B: up(HUNT, 1) },
      },
      { who: 'men', kind: 'pad', gain: 0.95, voices: 4, around: 54, play: { '*': 'f' } },
      {
        who: 'women',
        kind: 'pad',
        role: 'high',
        gain: 0.9,
        voices: 3,
        around: 71,
        play: { B: 'f' },
      },
      { who: 'anvil', kind: 'drum', gain: 1, pan: 0.4, play: { '*': '___x_____ ______x__' } },
    ],
  },
};

const PERCH = {
  A: "p Eb3:2 F3:.5 F#3:.5 B3:2< | Bb3:3 _:2 | ' mp Ab3:2 F#3:.5 F3:.5 D3:2< | Eb3:3 _:2 | ' mf F#3:2 Ab3:.5 Bb3:.5 E4:2< | Eb4:3 _:2 | ' mp B3:1.5 Bb3:.5 Ab3 F3 D3 | Eb3:3 _:2",
};
const PERCH_CHORDS = 'Ebm:3 B:2 Ebm/Bb Abm:3 Bb:2 Ebm B:3 E:2 B Abm:3 Bb:2 Ebm';
/** A dive: everything falls at once, and hits the ground on the fourth beat. */
const DIVE = 'ff Bb4:.125 Ab4:.125 F#4:.125 F4:.125 Eb4:.125 D4:.125 B3:.125 Bb3:.125';

/** Malgrith, the Perched Stone. It is a statue. It is still a statue. It is not a statue. */
const gargoyle: Piece = {
  gain: 1.15,
  bpm: 72,
  meter: 5,
  free: 0.6,
  wait: 1.8,
  hall: 0.6,
  chords: { still: 'Eb5 Eb5', A: PERCH_CHORDS },
  form: ['still', 'A', 'still', 'A:low'],
  again: 0,
  parts: [
    // Stone moves somewhere, and then nothing does.
    {
      who: 'drag',
      kind: 'drum',
      gain: 1.5,
      pan: -0.5,
      play: { still: 'x____ ___o_', A: '_____ ____o _____ _____ ____x _____ _____ ____o' },
    },
    {
      who: 'stone',
      kind: 'drum',
      gain: 0.9,
      pan: 0.5,
      far: 0.5,
      play: { still: '___o_ _o__x', A: '_____ ____o' },
    },
    { who: 'basses', kind: 'bass', gain: 0.85, play: { still: 'p r:5', A: 'pp r:5' } },
    { who: 'cello', kind: 'line', gain: 1.5, pan: -0.1, play: { A: PERCH.A } },
    { who: 'basses', kind: 'line', role: 'low', gain: 1.25, shift: -1, play: { A: PERCH.A } },
    // The weight.
    at(0.12, 0.3, {
      who: 'chop',
      kind: 'line',
      gain: 1.1,
      play: { A: `_:7 ${DIVE} _:17 ${DIVE} _:12` },
    }),
    at(0.12, 0.3, { who: 'gran', kind: 'drum', gain: 1.15, play: { A: '_____ ___X_' } }),
    at(0.12, 0.3, {
      who: 'stone',
      kind: 'drum',
      gain: 1.25,
      pan: 0.15,
      play: { A: '_____ ___X_' },
    }),
    at(0.12, 0.3, {
      who: 'trombones',
      kind: 'line',
      gain: 1.5,
      play: { A: 'ff _:8 Bb1:2> _:8 Eb2:2> _:8 B1:2> _:8 Eb2:2>' },
    }),
    // The hotter it gets, the less it can pretend.
    at(0.38, 0.55, {
      who: 'chop',
      kind: 'harp',
      gain: 0.95,
      shift: -1,
      play: { A: 'mf 0_00_0__0_ 00_0_00_0_', still: 'mp 0____0____' },
    }),
    at(0.45, 0.65, {
      who: 'taiko',
      kind: 'drum',
      gain: 0.65,
      play: { A: 'x.....x... X..x....xx' },
    }),
    at(0.5, 0.7, {
      who: 'corni',
      kind: 'line',
      gain: 1.15,
      pan: 0.3,
      play: { A: "mf _:8 Bb3:2< | ' B3:3 _:5 Eb4:2< | ' F#4:3 _:5 F#4:2< | ' F4:5< | Eb4:3 _:2" },
    }),
    at(0.55, 0.75, {
      who: 'men',
      kind: 'pad',
      gain: 0.9,
      voices: 3,
      around: 49,
      play: { A: 'mf<' },
    }),
    at(0.68, 0.84, {
      who: 'women',
      kind: 'pad',
      gain: 0.75,
      voices: 3,
      around: 67,
      play: { A: 'mf<' },
    }),
    { who: 'tam', kind: 'drum', gain: 0.6, pan: -0.3, play: { still: 'o____ _____' } },
  ],
  second: {
    bpm: 156,
    meter: 5,
    free: 0.05,
    wait: 1.1,
    hall: 0.45,
    chords: { drop: 'Eb5 Eb5', A: PERCH_CHORDS, B: 'Ebm E Ebm D Ebm B E Bb' },
    form: ['drop', 'A', 'B', 'A:high', 'drop', 'B', 'A:high'],
    again: 1,
    parts: [
      { who: 'chop', kind: 'harp', gain: 1.1, shift: -1, play: { '*': 'f 0010100101 0010100121' } },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'f r:2 r:3' } },
      { who: 'gran', kind: 'drum', gain: 1.05, play: { '*': 'X_x__ X_X__' } },
      {
        who: 'stone',
        kind: 'drum',
        gain: 1.1,
        pan: 0.4,
        play: { '*': '____x __x_x', drop: 'X____ X_X_X' },
      },
      { who: 'taiko', kind: 'drum', gain: 0.65, play: { '*': 'X...X..x.. X...X..xxx' } },
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.5,
        pan: -0.15,
        play: { A: PERCH.A.replace(/m?[pf]\b|\bp\b/g, 'f'), drop: 'ff Eb2:5> Eb2:5>' },
      },
      {
        who: 'corni',
        kind: 'line',
        gain: 1.35,
        pan: 0.25,
        shift: 1,
        play: { A: PERCH.A.replace(/m?[pf]\b|\bp\b/g, 'f') },
      },
      // It circles, and it falls, again and again.
      {
        who: 'strings',
        kind: 'line',
        gain: 1.4,
        play: {
          B: "ff Bb5:2 A5 Ab5 G5 | F#5:2 F5:3 | ' Eb5:2 D5 Db5 C5 | B4:2 Bb4:3 | ' Bb5:2 A5 Ab5 G5 | F#5:2 Eb5:3 | ' E5:2 Eb5 D5 B4 | Bb4:5<",
        },
      },
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.3,
        play: { B: 'ff Eb2:5> E2:5> Eb2:5> D2:5> Eb2:5> B1:5> E2:5> Bb1:5<' },
      },
      { who: 'men', kind: 'pad', gain: 0.95, voices: 4, around: 51, play: { A: 'f', B: 'f' } },
      {
        who: 'women',
        kind: 'pad',
        role: 'high',
        gain: 0.9,
        voices: 3,
        around: 68,
        play: { A: 'f' },
      },
    ],
  },
};

const ORE = {
  A: "mf B2:2 F#3 | G3:2 D3 | ' E3:1.5 C#3:.5 A2 | C3:3<> | ' f B2 E3 G3 | G3:1.5 E3:.5 C3 | ' C#3 F#3 A#3 | F#3:3<",
  B: "f D4:2 F#4 | A4:2 F#4 | ' Bb4:1.5 A4:.5 G4 | B4:2 G4 | ' ff C5:1.5 B4:.5 G4 | A4 C5 E5< | ' C#5:2 A#4 | F#4:3<",
};
const ORE_CHORDS = { A: 'Bm Gm/Bb A F/A Em/G C F# F#', B: 'Bm D/A Gm Em/G C Am F# F#' };

/** Vharok, the Buried Flame. It has slept under Hell for longer than there has been one. */
const dragon: Piece = {
  bpm: 50,
  meter: 3,
  free: 0.6,
  wait: 1.6,
  hall: 0.9,
  chords: { ...ORE_CHORDS, breath: 'B5 B5' },
  form: ['breath', 'A:deep', 'A:deep+men', 'breath', 'B:horns+deep', 'A:deep+men'],
  again: 1,
  parts: [
    {
      who: 'trombones',
      kind: 'line',
      role: 'deep',
      gain: 1.7,
      pan: -0.1,
      play: {
        A: ORE.A,
        B: "f F#3:2 D3 | F#3:2 A3 | ' D3:2 G3 | G3:2 E3 | ' E3:2 C3 | E3:2 C3 | ' F#3:2 C#3 | A#2:3<",
      },
    },
    { who: 'men', kind: 'line', role: 'men', gain: 1.6, shift: 1, play: { A: ORE.A } },
    { who: 'corni', kind: 'line', role: 'horns', gain: 1.6, pan: 0.2, play: { B: ORE.B } },
    { who: 'basses', kind: 'bass', gain: 1.1, play: { '*': 'mf r:3' } },
    {
      who: 'trombones',
      kind: 'pad',
      gain: 0.8,
      voices: 2,
      around: 38,
      play: { A: 'mp<>', B: 'mf<>' },
    },
    // Wings, unfolding once a bar.
    { who: 'gran', kind: 'drum', gain: 1.15, play: { '*': 'X.....o..... X.....o...x.' } },
    {
      who: 'drag',
      kind: 'drum',
      gain: 1.1,
      pan: 0.5,
      play: { breath: 'x__ ___', A: '___ ___ ___ _o_' },
    },
    {
      who: 'tam',
      kind: 'drum',
      gain: 0.85,
      pan: -0.35,
      play: { breath: 'X__ ___', B: 'X__ ___ ___ ___' },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.9,
      voices: 3,
      around: 45,
      play: { breath: 'mp<>', A: 'p', B: 'mf' },
    },
    at(0.25, 0.45, { who: 'taiko', kind: 'drum', gain: 0.65, play: { '*': '....x...x.xx' } }),
    at(0.35, 0.55, {
      who: 'chop',
      kind: 'harp',
      gain: 0.95,
      shift: -1,
      play: { '*': 'mf 001001001001' },
    }),
    at(0.45, 0.65, {
      who: 'strings',
      kind: 'pad',
      gain: 0.8,
      voices: 4,
      around: 62,
      play: { '*': 'mf<>' },
    }),
    at(0.55, 0.75, { who: 'anvil', kind: 'drum', gain: 1, pan: -0.45, play: { '*': '__x ___' } }),
    at(0.62, 0.8, {
      who: 'women',
      kind: 'pad',
      gain: 0.85,
      voices: 3,
      around: 69,
      play: { A: 'mf<>', B: 'f' },
    }),
  ],
  // Now it burns.
  second: {
    bpm: 66,
    meter: 3,
    free: 0.2,
    wait: 1.2,
    hall: 0.75,
    chords: {
      A: lift(ORE_CHORDS.A, 2),
      B: lift(ORE_CHORDS.B, 2),
      roar: 'C#5 D/C#',
    },
    form: ['roar', 'A', 'B', 'roar', 'B', 'A'],
    again: 1,
    parts: [
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.75,
        pan: -0.15,
        play: { A: up(ORE.A, 2).replace('mf', 'ff'), B: up(ORE.B, -10), roar: 'ff C#2:3> | D2:3<' },
      },
      {
        who: 'corni',
        kind: 'line',
        gain: 1.6,
        pan: 0.2,
        play: {
          B: up(ORE.B, 2),
          A: up(ORE.A, 14).replace('mf', 'ff'),
          roar: "ff G#3 C#4 G#4> | ' A4:3<",
        },
      },
      {
        who: 'men',
        kind: 'line',
        gain: 1.3,
        shift: 1,
        play: { A: up(ORE.A, 2).replace('mf', 'ff') },
      },
      {
        who: 'women',
        kind: 'line',
        gain: 1.25,
        play: {
          A: "f G#4:3 | A4:3 | ' B4:3 | D5:3 | ' C#5:3 | D5:3 | ' D#5:3 | G#5:3<",
          B: "f G#4:3 | B4:3 | ' C5:3 | C#5:3 | ' F#5:3 | F#5:3 | ' D#5:3 | C5:3<",
        },
      },
      { who: 'men', kind: 'pad', gain: 0.95, voices: 4, around: 50, play: { '*': 'f' } },
      {
        who: 'strings',
        kind: 'harp',
        gain: 0.95,
        shift: 1,
        play: { '*': 'f 012321012343 432123210123' },
      },
      { who: 'chop', kind: 'harp', gain: 1.05, shift: -1, play: { '*': 'f 001001001012' } },
      { who: 'basses', kind: 'bass', gain: 1.1, play: { '*': 'f r:1' } },
      { who: 'gran', kind: 'drum', gain: 1.15, play: { '*': 'X.....x.....' } },
      { who: 'taiko', kind: 'drum', gain: 0.75, play: { '*': 'X..x..X.x.xx X..x.xX.xxxx' } },
      {
        who: 'timpani',
        kind: 'line',
        gain: 0.9,
        play: { roar: 'ff C#3:.5 C#3:.5 C#3:.5 C#3:.5 C#3:.5 C#3:.5 _:3' },
      },
      { who: 'anvil', kind: 'drum', gain: 1.1, pan: -0.45, play: { '*': '__x_x_' } },
      {
        who: 'tam',
        kind: 'drum',
        gain: 0.95,
        pan: 0.35,
        play: { roar: 'X__ ___', A: 'X__ ___ ___ ___', B: 'X__ ___ ___ ___' },
      },
    ],
  },
};

// Heaven.

const CHOIR = {
  A: "mp C5:2 Db5:.5 C5:.5 Ab4 | F4 Ab4 Db5:2<> | ' C5:1.5 Bb4:.5 Ab4 Eb5 | Bb4:3> _ | ' mf C5 Eb5:.5 F5:2.5<> | Db5:1.5 C5:.5 Bb4 Ab4 | ' mp G4:2 Bb4 C5 | Ab4 G4 F4:2>",
  B: "mf F5:2 Ab5 F5 | G5:2 Eb5:2 | ' C5 F5 Ab5:2<> | Eb5:3> _ | ' f F5:1.5 Eb5:.5 Db5 Ab4 | Bb4 Eb5 G5:2< | ' mf G5 Eb5 C5 G4 | Ab4 G4 F4:2>",
  low: "p Ab4:3 G4 | F4:2 Ab4:2 | ' Ab4:4<> | Eb4:2 G4:2 | ' Ab4:2 C5:2 | Db5:2 Bb4:2 | ' Eb4:2 G4:2 | F4:4>",
};
const CHOIR_CHORDS = { A: 'Fm Db Ab Eb Fm Bbm7 Cm Fm', B: 'Db Eb Fm Ab Db Eb Cm Fm' };

/** Seraphine, the Last Choir. Nobody plays. Even the drum is somebody saying a word. */
const seraphine: Piece = {
  gain: 1.25,
  bpm: 69,
  meter: 4,
  free: 0.85,
  wait: 1.6,
  hall: 0.95,
  chords: { ...CHOIR_CHORDS, breath: 'F5 Db/F' },
  form: ['breath', 'A:one', 'A:one+two', 'B:one+two', 'breath', 'B:all+two', 'A:all'],
  again: 1,
  parts: [
    {
      who: 'soprano',
      kind: 'line',
      role: 'one',
      gain: 1.3,
      pan: -0.05,
      play: { A: CHOIR.A, B: CHOIR.B },
    },
    { who: 'women', kind: 'line', role: 'all', gain: 1.4, play: { A: CHOIR.A, B: CHOIR.B } },
    {
      who: 'women',
      kind: 'line',
      role: 'two',
      gain: 0.95,
      pan: 0.3,
      play: {
        A: CHOIR.low,
        B: "mp Db5:2 Ab4:2 | Bb4:4<> | ' Ab4:2 C5:2 | C5:3 _ | ' Ab4:2 F4:2 | G4:2 Bb4:2< | ' C5:2 G4:2 | F4:4>",
      },
    },
    {
      who: 'women',
      kind: 'line',
      gain: 1,
      far: 0.9,
      pan: -0.5,
      play: { breath: "mp C5:4<> | ' ~Db5:4<>" },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.95,
      voices: 3,
      around: 51,
      play: { A: 'p<>', B: 'mp<>', breath: 'pp<>' },
    },
    { who: 'women', kind: 'pad', gain: 0.55, voices: 3, around: 64, play: { A: 'pp', B: 'p' } },
    { who: 'bell', kind: 'line', gain: 0.4, pan: 0.45, play: { breath: 'p F3:4 _:4' } },
    at(0.2, 0.4, {
      who: 'ho',
      kind: 'harp',
      gain: 0.8,
      shift: 0,
      play: { A: 'mf 0_____0_ 0_______', B: 'mf 0_____0_ 0___0_0_' },
    }),
    at(0.32, 0.52, {
      who: 'ta',
      kind: 'harp',
      gain: 0.75,
      pan: 0.25,
      shift: 1,
      play: { A: 'mp __2__2_2 __1__12_', B: 'mp _22_2_22 _11_1_12' },
    }),
    at(0.42, 0.62, {
      who: 'ta',
      kind: 'harp',
      gain: 0.65,
      pan: -0.45,
      shift: 1,
      play: { '*': 'mp 3__3__3_ 4__3__4_' },
    }),
    at(0.55, 0.75, {
      who: 'men',
      kind: 'line',
      gain: 1.15,
      pan: -0.2,
      play: {
        A: "mf F3:2 Ab3:2 | Db4:2 Ab3:2 | ' C4:4 | Bb3:2 G3:2 | ' Ab3:2 C4:2 | Db4:2 F3:2 | ' G3:2 Eb3:2 | F3:4",
        B: "mf Ab3:2 F3:2 | G3:2 Bb3:2 | ' C4:2 Ab3:2 | Eb3:4 | ' F3:2 Ab3:2 | Bb3:2 G3:2 | ' C4:2 Eb4:2 | F3:4",
      },
    }),
    at(0.66, 0.84, {
      who: 'women',
      kind: 'pad',
      gain: 0.85,
      voices: 4,
      around: 71,
      play: { '*': 'mf<>' },
    }),
  ],
  // Every mouth she ever sang with, at once.
  second: {
    gain: 1.1,
    bpm: 104,
    meter: 4,
    free: 0.15,
    wait: 1.3,
    hall: 0.7,
    chords: {
      A: lift(CHOIR_CHORDS.A, 3),
      B: lift(CHOIR_CHORDS.B, 3),
      cry: 'Ab5 A/Ab',
    },
    form: ['cry', 'A', 'B:top', 'cry', 'A:top', 'B:top'],
    again: 1,
    parts: [
      {
        who: 'women',
        kind: 'line',
        gain: 1.6,
        play: {
          A: up(CHOIR.A, 3).replace(/m?[pf]\b/g, 'f'),
          B: up(CHOIR.B, -9).replace(/m?[pf]\b/g, 'f'),
          cry: "ff Eb5:4< | ' ~E5:4>",
        },
      },
      {
        who: 'soprano',
        kind: 'line',
        role: 'top',
        gain: 1.3,
        pan: -0.1,
        play: {
          B: up(CHOIR.B, 3),
          A: "f Eb5:4 | E5:4 | ' Eb5:4<> | F#5:4 | ' Ab5:4 | Ab5:2 E5:2 | ' F#5:2 Bb5:2< | Ab5:4>",
        },
      },
      {
        who: 'men',
        kind: 'line',
        gain: 1.4,
        shift: -1,
        play: { A: up(CHOIR.A, 3).replace(/m?[pf]\b/g, 'f'), cry: "ff Ab4:4 | ' A4:4" },
      },
      { who: 'men', kind: 'pad', gain: 0.95, voices: 3, around: 50, play: { B: 'f', A: 'mf' } },
      {
        who: 'ho',
        kind: 'harp',
        gain: 1.2,
        shift: 0,
        play: { '*': 'ff 0__0__0_ 0__0_00_', cry: 'ff 0_______ 0___0_00' },
      },
      {
        who: 'ta',
        kind: 'harp',
        gain: 0.95,
        pan: 0.4,
        shift: 1,
        play: { A: 'f 2_22_22_', B: 'f 22_22_22', cry: 'f ________ 22222222' },
      },
      {
        who: 'ta',
        kind: 'harp',
        gain: 0.95,
        pan: -0.4,
        shift: 1,
        play: { A: 'f _3__3__3', B: 'f __4__4__' },
      },
      {
        who: 'women',
        kind: 'pad',
        gain: 0.8,
        voices: 3,
        around: 72,
        play: { A: 'mf', B: 'f', cry: 'f<' },
      },
      { who: 'basses', kind: 'bass', gain: 0.8, play: { '*': 'mf r:1.5 r:1.5 r:1' } },
      {
        who: 'bell',
        kind: 'line',
        gain: 0.8,
        pan: 0.4,
        play: { cry: 'f Ab3:8', A: 'mf Ab3:16 C#4:16', B: 'mf E3:16 Ab3:16' },
      },
      at(0.8, 0.92, { who: 'gran', kind: 'drum', gain: 0.8, play: { '*': 'X..x..X.' } }),
    ],
  },
};

const EYES = {
  A: "mp B4:4 E5:3 | ~F#5:4 ~C#5:3 | ' ~G5:4 E5:3 | ~D5:4 ~F5:3 | ' mf ~G5:4 ~B4:3 | ~C5:4 ~Eb5:3 | ' F#5:3 E5 C#5 A#4:2 | ~B4:7>",
  // The wheel turns the other way.
  B: "f E5:6 ~Bb4:5 | ~F5:6 ~D5:5 | ' ~G5:6 ~B4:5 | ~F5:6 ~G#5:5 | ' ff ~A5:6 ~E5:5 | ~F#5:6 ~A#4:5 | ' ~C5:6 ~Eb5:5 | ~B4:11>",
};
const EYES_CHORDS = {
  A: 'E F#/E C/E Bb/E G/E Ab/E F#/E E',
  B: 'E Bb/E G/E C#/E A/E F#/E Ab/E E',
};
/** A ring of notes that is as long as it is, and does not care where the bar begins. */
const wheel = (ring: string, meter: number, bars: number): string =>
  Array.from({ length: bars }, (_, b) =>
    Array.from({ length: meter }, (_, i) => ring[(b * meter + i) % ring.length]).join(''),
  ).join(' ');

/** Galgaliel, the Thousand Eyes. Rings of five, of three and of eight turn in a bar of seven. */
const galgaliel: Piece = {
  gain: 1.35,
  bpm: 208,
  meter: 7,
  free: 0.12,
  wait: 1.6,
  hall: 0.8,
  chords: { ...EYES_CHORDS, A: EYES_CHORDS.A, open: 'E F#/E', B: 'E F#/E C/E Bb/E' },
  form: ['open', 'A:voice', 'B', 'A:voice+glass', 'B', 'A:glass'],
  again: 1,
  parts: [
    { who: 'soprano', kind: 'line', role: 'voice', gain: 1.4, pan: -0.1, play: { A: EYES.A } },
    {
      who: 'glass',
      kind: 'line',
      role: 'glass',
      gain: 1.5,
      pan: 0.2,
      shift: 1,
      play: { A: EYES.A },
    },
    {
      who: 'chime',
      kind: 'harp',
      gain: 0.8,
      pan: -0.55,
      shift: 2,
      play: { '*': `mp ${wheel('02453', 7, 5)}` },
    },
    {
      who: 'chime',
      kind: 'harp',
      gain: 0.6,
      pan: 0.6,
      shift: 2,
      play: { A: `p ${wheel('7_6', 7, 3)}`, B: `mp ${wheel('7_6', 7, 3)}` },
    },
    { who: 'glass', kind: 'pad', gain: 0.75, voices: 3, around: 74, play: { '*': 'p<>' } },
    // Three voices that never let go of a note, but bend it into the next.
    {
      who: 'women',
      kind: 'line',
      gain: 0.95,
      pan: -0.3,
      play: {
        A: 'mp B4:7 ~A#4:7 ~C5:7 ~D5:7 ~B4:7 ~C5:7 ~C#5:7 ~B4:7',
        B: 'mp B4:7 ~A#4:7 ~C5:7 ~D5:7',
        open: 'p B4:7 ~A#4:7',
      },
    },
    {
      who: 'women',
      kind: 'line',
      gain: 0.9,
      pan: 0.3,
      play: {
        A: 'mp G#4:7 ~F#4:7 ~G4:7 ~F4:7 ~G4:7 ~Ab4:7 ~A#4:7 ~G#4:7',
        B: 'mp G#4:7 ~F#4:7 ~G4:7 ~F4:7',
        open: 'p G#4:7 ~F#4:7',
      },
    },
    { who: 'basses', kind: 'bass', gain: 0.9, play: { '*': 'p r:7' } },
    at(0.25, 0.45, {
      who: 'pizz',
      kind: 'harp',
      gain: 0.95,
      shift: -1,
      play: { '*': `mf ${wheel('0_1_2_1_', 7, 8)}` },
    }),
    at(0.35, 0.55, {
      who: 'frame',
      kind: 'drum',
      gain: 0.8,
      pan: 0.25,
      play: { '*': 'x.o.x.o.x.o.o. x.o.x.o.x.oxo.' },
    }),
    at(0.45, 0.65, {
      who: 'chop',
      kind: 'harp',
      gain: 0.95,
      shift: -1,
      play: { '*': 'mf 0_0_0_1' },
    }),
    at(0.52, 0.72, {
      who: 'men',
      kind: 'line',
      gain: 1.1,
      play: {
        A: 'mf E3:7 ~F#3:7 ~E3:7 ~D3:7 ~D3:7 ~Eb3:7 ~F#3:7 ~E3:7',
        B: 'mf E3:7 ~F#3:7 ~E3:7 ~D3:7',
      },
    }),
    at(0.6, 0.78, {
      who: 'taiko',
      kind: 'drum',
      gain: 0.6,
      play: { '*': 'X...X...X..... X...X...X...x.' },
    }),
    { who: 'tam', kind: 'drum', gain: 0.5, pan: -0.3, play: { open: 'x_______ ________' } },
  ],
  second: {
    gain: 1.1,
    bpm: 330,
    meter: 11,
    free: 0.05,
    wait: 1.2,
    hall: 0.7,
    chords: { B: EYES_CHORDS.B, open: 'E Bb/E' },
    form: ['open', 'B:voice', 'B:voice+glass'],
    again: 1,
    parts: [
      { who: 'women', kind: 'line', role: 'voice', gain: 1.6, pan: -0.1, play: { B: EYES.B } },
      {
        who: 'glass',
        kind: 'line',
        role: 'glass',
        gain: 1.5,
        pan: 0.2,
        shift: 1,
        play: { B: EYES.B },
      },
      {
        who: 'chime',
        kind: 'harp',
        gain: 0.85,
        pan: -0.6,
        shift: 2,
        play: { '*': `mf ${wheel('54210', 11, 5)}` },
      },
      {
        who: 'chime',
        kind: 'harp',
        gain: 0.75,
        pan: 0.6,
        shift: 2,
        play: { '*': `mf ${wheel('6_7', 11, 3)}` },
      },
      {
        who: 'chop',
        kind: 'harp',
        gain: 1.05,
        shift: -1,
        play: { '*': 'f 0__0__0__0_ 0_10_10_10_' },
      },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'mf r:3 r:3 r:3 r:2' } },
      { who: 'taiko', kind: 'drum', gain: 0.65, play: { '*': 'X..X..X..x. X..X..X..xx' } },
      { who: 'gran', kind: 'drum', gain: 0.9, play: { '*': 'X_____x____' } },
      {
        who: 'men',
        kind: 'line',
        gain: 1.3,
        play: {
          B: "f E3:11 | ~F3:11 | ~G3:11 | ~F3:11 | ' ~E3:11 | ~F#3:11 | ~Ab3:11 | ~E3:11",
          open: 'f E3:11 ~F3:11',
        },
      },
      {
        who: 'soprano',
        kind: 'line',
        gain: 1,
        pan: 0.35,
        play: { B: "mf B4:11 | ~D5:11 | ~B4:11 | ~C#5:11 | ' ~C#5:11 | ~C#5:11 | ~C5:11 | ~B4:11" },
      },
      {
        who: 'strings',
        kind: 'harp',
        gain: 0.75,
        shift: 1,
        play: { '*': `mf ${wheel('0213', 11, 4)}` },
      },
      {
        who: 'tam',
        kind: 'drum',
        gain: 0.7,
        pan: 0.3,
        play: {
          open: 'X__________ ___________',
          B: 'x__________ ___________ ___________ ___________',
        },
      },
    ],
  },
};

const FLOCK = {
  A: "mp D5:1.5 E5:.5 D5 A4:3 | C5:1.5 D5:.5 C5 G4:3 | ' B4:1.5 C5:.5 D5 G5:2 E5 | F#5:5> _ | ' mf A5:1.5 G5:.5 F#5 D5:3 | E5:1.5 D5:.5 C5 A4:3 | ' mp G4:1.5 A4:.5 C5 E5:2 C5 | D5:5> _",
  B: "mf A4:3 D5:3 | F5:2 D5 Bb4:3 | ' E5:2 C5 D5:2 E5 | D5:6<> | ' f G5:2 F5 D5 Bb4:2 | A4:3 F5:3 | ' Bb4:2 C5 D5:2 F5 | E5:3 C#5:3<",
};
const FLOCK_CHORDS = {
  A: 'D C G/B D D Am C D',
  B: 'Dm Bb C Dm Gm Dm/F Bb A',
};
/** The seven horns of its name: the plain notes that a horn has by itself, and the slide up to them. */
const CALL = "ff D4 ~A4:4> _ | _:6 | ' D4 ~A4 ~D5:3> _ | _:6";

/** Agnath, the Seven-Horned. A shepherd's tune, for a flock that went up the hill and stayed there. */
const agnath: Piece = {
  gain: 1.15,
  bpm: 212,
  meter: 6,
  free: 0.45,
  wait: 1.2,
  hall: 0.55,
  chords: { ...FLOCK_CHORDS, call: 'D5 D5 D5 D5' },
  form: ['call', 'A:pipe', 'A:pipe', 'B:pipe+horns', 'call', 'B:horns', 'A:pipe+all'],
  again: 1,
  parts: [
    {
      who: 'pipe',
      kind: 'line',
      role: 'pipe',
      gain: 1.45,
      pan: -0.15,
      play: { A: FLOCK.A, B: FLOCK.B },
    },
    {
      who: 'corni',
      kind: 'line',
      role: 'horns',
      gain: 1.45,
      pan: 0.2,
      shift: -1,
      play: { B: FLOCK.B },
    },
    { who: 'women', kind: 'line', role: 'all', gain: 1.2, play: { A: FLOCK.A } },
    { who: 'shofar', kind: 'line', gain: 1.35, pan: 0.45, far: 0.45, play: { call: CALL } },
    // Bagpipes would hold these. Here it is strings, with the bow never lifted.
    {
      who: 'basses',
      kind: 'bass',
      gain: 0.9,
      play: { call: 'mp r:6', A: 'mp r:6', B: 'mf r:3 r:3' },
    },
    { who: 'strings', kind: 'pad', gain: 0.6, voices: 3, around: 57, play: { A: 'p', B: 'mp' } },
    {
      who: 'harp',
      kind: 'harp',
      gain: 0.75,
      pan: 0.35,
      play: { A: 'mp 0_24_2 0_23_2', B: 'mp 024542 024542' },
    },
    {
      who: 'hoof',
      kind: 'drum',
      gain: 0.75,
      pan: 0.1,
      play: { '*': 'x_oo_x o_oo_x', call: 'o_____ o__o__' },
    },
    at(0.3, 0.48, {
      who: 'hoof',
      kind: 'drum',
      gain: 0.95,
      pan: -0.3,
      play: { '*': 'X.xX.xX.xX.x' },
    }),
    at(0.35, 0.55, { who: 'gran', kind: 'drum', gain: 0.85, play: { '*': 'X__x__' } }),
    at(0.4, 0.6, {
      who: 'shofar',
      kind: 'line',
      gain: 1,
      pan: 0.5,
      play: {
        A: "f _:18 D4 ~A4:4> _ | _:18 | ' D4 ~A4:4> _",
        B: "f _:18 D4 ~A4 ~D5:3> _ | _:18 | ' E4 ~A4:5>",
      },
    }),
    at(0.48, 0.68, { who: 'taiko', kind: 'drum', gain: 0.6, play: { '*': 'X.....X..x.x' } }),
    at(0.5, 0.7, { who: 'chop', kind: 'harp', gain: 0.95, shift: -1, play: { '*': 'mf 001001' } }),
    at(0.6, 0.8, {
      who: 'men',
      kind: 'pad',
      gain: 0.95,
      voices: 3,
      around: 52,
      play: { A: 'mf', B: 'f' },
    }),
  ],
  // No shepherd any more.
  second: {
    bpm: 306,
    meter: 6,
    free: 0.06,
    wait: 1,
    hall: 0.5,
    chords: { B: FLOCK_CHORDS.B, call: 'D5 D5 Eb/D D5', C: 'Gm Dm Bb F Gm Dm A Dm' },
    form: ['call', 'B:horns', 'C:choir', 'B:horns+choir', 'call', 'C:choir', 'B:horns+choir'],
    again: 1,
    parts: [
      {
        who: 'corni',
        kind: 'line',
        role: 'horns',
        gain: 1.65,
        pan: 0.15,
        shift: -1,
        play: { B: FLOCK.B.replace('mf', 'ff') },
      },
      {
        who: 'trombones',
        kind: 'line',
        role: 'horns',
        gain: 1.25,
        pan: -0.2,
        shift: -2,
        play: { B: FLOCK.B.replace('mf', 'ff') },
      },
      {
        who: 'women',
        kind: 'line',
        role: 'choir',
        gain: 1.5,
        play: {
          B: FLOCK.B.replace('mf', 'f'),
          C: "ff D5:4 Bb4:2 | A4:6 | ' F5:4 D5:2 | C5:6 | ' Bb4:2 C5 D5:3 | F5:3 D5:3 | ' E5:3 C#5:3 | D5:6>",
        },
      },
      {
        who: 'shofar',
        kind: 'line',
        gain: 1.6,
        pan: 0.4,
        play: {
          call: "ff D4 ~A4:5> | D4 ~A4 ~D5:4> | ' Eb4 ~Bb4:5> | A4 ~D5:5>",
          C: "ff _:12 F4 ~C5:5> | _:18 | ' E4 ~A4:5> | D4 ~A4 ~D5:4>",
        },
      },
      { who: 'hoof', kind: 'drum', gain: 1.25, pan: -0.35, play: { '*': 'X.xX.x' } },
      { who: 'hoof', kind: 'drum', gain: 1.1, pan: 0.35, play: { '*': '.xx.xX' } },
      { who: 'taiko', kind: 'drum', gain: 0.75, play: { '*': 'X.xX.x X.xXxx' } },
      { who: 'gran', kind: 'drum', gain: 1, play: { '*': 'X__X__' } },
      { who: 'chop', kind: 'harp', gain: 1.1, shift: -1, play: { '*': 'f 001012' } },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'f r:3' } },
      {
        who: 'men',
        kind: 'pad',
        gain: 1,
        voices: 4,
        around: 53,
        play: { B: 'f', C: 'f', call: 'mf<' },
      },
      { who: 'strings', kind: 'harp', gain: 0.8, shift: 1, play: { '*': 'f 012321 210121' } },
      { who: 'bell', kind: 'line', gain: 0.8, pan: 0.4, play: { C: 'f G3:24 G3:24' } },
    ],
  },
};

const SEAL = {
  A: "mf F4:.75 F4:.25 Bb4:2 C5:.5 Db5:.5 | Db5:1.5 Bb4:.5 F#4:2 | ' f Ab4:.75 Ab4:.25 Db5:2 Eb5:.5 F5:.5 | Eb5:3< _ | ' ff F#5:1.5 F5:.5 Eb5 Db5 | F5:1.5 Db5:.5 Bb4:2 | ' f Eb5 Db5:.5 C5:.5 F#4 C5 | A4 C5 F5:2<",
  B: "f Bb4:3 Db5 | C5:2 Eb5:2 | ' Db5:3 F5 | C5:4<> | ' ff Bb4 Db5 F#5:2 | F5:1.5 Eb5:.5 Db5:2 | ' Eb5 F#5 Bb5 Ab5 | F5 C5 A4:2<",
};
const SEAL_CHORDS = {
  A: 'Bbm F# Db Ab Ebm Bbm/Db Cm7b5 F',
  B: 'F# Ab Bbm Fm F# Db/F Ebm7 F',
};

/** Raguel, the Sealed Helm. It does not hate you. That would take a face. */
const raguel: Piece = {
  bpm: 104,
  meter: 4,
  free: 0.12,
  wait: 1.4,
  hall: 0.55,
  chords: { ...SEAL_CHORDS, wake: 'Bb5 Bb5' },
  form: ['wake', 'A:brass', 'A:brass+low', 'B:choir', 'A:brass+low', 'B:choir+brass'],
  again: 1,
  parts: [
    {
      who: 'trumpets',
      kind: 'line',
      role: 'brass',
      gain: 1.45,
      pan: -0.15,
      play: { A: SEAL.A, B: SEAL.B },
    },
    {
      who: 'trumpets',
      kind: 'line',
      gain: 1.35,
      pan: 0.3,
      play: {
        wake: "f F4:.75 F4:.25 F4:.75 F4:.25 Bb4:2> | ' F4:.75 F4:.25 Bb4:.75 Bb4:.25 F5:2<",
      },
    },
    {
      who: 'corni',
      kind: 'line',
      role: 'low',
      gain: 1.2,
      pan: 0.3,
      shift: -1,
      play: { A: SEAL.A },
    },
    { who: 'women', kind: 'line', role: 'choir', gain: 1.55, play: { B: SEAL.B } },
    // The answer to every line of the trumpets.
    {
      who: 'corni',
      kind: 'line',
      gain: 1.1,
      pan: 0.45,
      play: {
        A: 'f _:12 _ Ab3:.75 Ab3:.25 Eb4:2> | _:12 | F3:.75 F3:.25 C4 F4:2<',
        B: "mf F#3:4 | Ab3:4 | ' Bb3:4 | Ab3:4 | ' Bb3:4 | Ab3:4 | ' Bb3:4 | C4:4<",
      },
    },
    { who: 'men', kind: 'pad', gain: 0.9, voices: 3, around: 53, play: { A: 'mf', B: 'mf' } },
    { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'mf r:.75 r:.25 r:1 r:.75 r:.25 f:1' } },
    {
      who: 'timpani',
      kind: 'line',
      gain: 0.95,
      pan: 0.15,
      play: {
        wake: 'f Bb2 _ Bb2 F2 | Bb2 _ Bb2:.5 Bb2:.5 Bb2:.5 Bb2:.5',
        A: 'f Bb2 _:2 Bb2:.75 Bb2:.25 | F#2 _:3 | Db3 _:2 Db3:.75 Db3:.25 | Ab2 _:2 Ab2 | Eb3 _:2 Eb3:.75 Eb3:.25 | Db3 _:3 | C3 _ C3 _ | F2:.5 F2:.5 F2:.5 F2:.5 F2 F2',
        B: 'f F#2 _:3 | Ab2 _:3 | Bb2 _:2 Bb2:.75 Bb2:.25 | F2 _:3 | F#2 _:3 | F2 _:3 | Eb3 _:2 Eb3 | F2 F2 F2:.5 F2:.5 F2',
      },
    },
    { who: 'taiko', kind: 'drum', gain: 0.5, play: { '*': 'X.....xxX.....x. X.....xxX...x.xx' } },
    // Armour, marching by itself.
    at(0.25, 0.45, {
      who: 'anvil',
      kind: 'drum',
      gain: 0.85,
      pan: -0.4,
      play: { '*': '....x.......x..o' },
    }),
    at(0.35, 0.55, {
      who: 'strings',
      kind: 'harp',
      gain: 0.8,
      shift: 1,
      play: { A: 'mf 0121012301210123', B: 'mf 0123432101234321' },
    }),
    at(0.45, 0.65, {
      who: 'chop',
      kind: 'harp',
      gain: 0.95,
      shift: -1,
      play: { '*': 'mf 0_0100_10_0100_1' },
    }),
    at(0.55, 0.75, {
      who: 'trombones',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 47,
      play: { A: 'mf>', B: 'mf' },
    }),
    at(0.66, 0.82, {
      who: 'women',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 70,
      play: { A: 'f', B: 'f' },
    }),
  ],
  // The seal is broken, and there is light inside.
  second: {
    bpm: 134,
    meter: 4,
    free: 0.05,
    wait: 1,
    hall: 0.55,
    chords: { A: lift(SEAL_CHORDS.A, 3), B: lift(SEAL_CHORDS.B, 3), wake: 'C#5 D/C#' },
    form: ['wake', 'B:choir', 'A:brass', 'B:choir+brass', 'wake', 'A:brass', 'B:choir+brass'],
    again: 1,
    parts: [
      {
        who: 'trumpets',
        kind: 'line',
        role: 'brass',
        gain: 1.45,
        pan: -0.2,
        play: { A: up(SEAL.A, 3).replace('mf', 'ff'), B: up(SEAL.B, -9) },
      },
      {
        who: 'women',
        kind: 'line',
        role: 'choir',
        gain: 1.7,
        play: { B: up(SEAL.B, 3).replace('f Db5', 'ff Db5') },
      },
      {
        who: 'corni',
        kind: 'line',
        gain: 1.45,
        pan: 0.3,
        shift: -1,
        play: { A: up(SEAL.A, 3).replace('mf', 'ff'), B: up(SEAL.B, 3) },
      },
      {
        who: 'trumpets',
        kind: 'line',
        gain: 1.5,
        play: { wake: "ff Ab4:.75 Ab4:.25 C#5:.75 C#5:.25 Ab5:2> | ' A5:4<>" },
      },
      {
        who: 'trombones',
        kind: 'line',
        gain: 1.25,
        pan: -0.3,
        play: {
          wake: 'ff C#3:4> | D3:4<',
          A: 'ff C#3:3 C#3 | A2:4 | E3:3 E3 | B2:4 | F#3:3 F#3 | E3:4 | D#3:4 | Ab2:4<',
          B: 'ff A2:3 A2 | B2:4 | C#3:3 C#3 | Ab2:4 | A2:3 A2 | Ab2:4 | F#3:4 | Ab2:4<',
        },
      },
      {
        who: 'ta',
        kind: 'harp',
        gain: 0.95,
        pan: 0.2,
        shift: 1,
        play: { A: 'f 2__2__2_ 3__3__3_', wake: 'f 22222222' },
      },
      { who: 'men', kind: 'pad', gain: 1, voices: 4, around: 54, play: { '*': 'f' } },
      {
        who: 'strings',
        kind: 'harp',
        gain: 0.95,
        shift: 1,
        play: { '*': 'f 012343210123 432123432101' },
      },
      { who: 'chop', kind: 'harp', gain: 1.05, shift: -1, play: { '*': 'f 001001001012' } },
      { who: 'basses', kind: 'bass', gain: 1, play: { '*': 'f r:1' } },
      { who: 'taiko', kind: 'drum', gain: 0.7, play: { '*': 'X.xx.xX.xx.x X.xx.xX.xxxx' } },
      { who: 'gran', kind: 'drum', gain: 0.9, play: { '*': 'X___X___' } },
      { who: 'anvil', kind: 'drum', gain: 1, pan: -0.45, play: { '*': '___x_____x__' } },
      {
        who: 'bell',
        kind: 'line',
        gain: 0.8,
        pan: 0.4,
        play: { wake: 'f C#4:8', B: 'f C#4:16 C#4:16' },
      },
    ],
  },
};

export const BOSS_PIECES = {
  moloch,
  vexa,
  cerberus,
  gargoyle,
  dragon,
  seraphine,
  wheel: galgaliel,
  ram: agnath,
  archangel: raguel,
} satisfies Record<string, Piece>;
