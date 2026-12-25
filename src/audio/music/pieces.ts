import type { Piece } from './score';

/**
 * The music of the game. All of it is written for it.
 *
 * One theme runs through everything, called the Fall: it climbs three times, and each time comes
 * down lower than it began. The title sings it alone. Hell knows it from below, with its second
 * note crushed to a half step. Heaven has it as a prayer. In the last round everybody plays it.
 */

const FALL = {
  A: "p D4:1.5 E4:.5 F4 | A4:2 G4 | ' mp Bb4:1.5 A4:.5 E4 | F4:3 | ' G4:1.5 F4:.5 Bb3 | D4:2 C4 | ' p Eb4:1.5 D4:.5 A3 | D4:3",
  B: "mp F4:1.5 G4:.5 A4 | C5:2 Bb4 | ' A4:1.5 G4:.5 D4 | E4:3 | ' mf F4:1.5 G4:.5 A4 | D5:2 C5 | ' mp Bb4:1.5 A4:.5 C#4 | D4:3",
};
const FALL_CHORDS = {
  A: 'Dm Bbmaj7 Gm6 F Gm7 Bb:2 Am:1 Eb:2 A:1 Dm',
  B: 'F C7 Gm A Dm Bb Gm:2 A:1 Dm',
};

const title: Piece = {
  gain: 2.6,
  bpm: 52,
  meter: 3,
  free: 1,
  chords: {
    ...FALL_CHORDS,
    intro: 'Dm Bb/D Gm/D Dm Dm Bb/D Asus4 A',
    // Nothing but the hall, and a bell.
    still: 'D5 D5 D5 D5',
  },
  form: [
    'intro',
    'A:cello',
    'still',
    'A:voice',
    'B:cello+low',
    'still',
    'B:voice+low',
    'A:cello+low',
    'still',
  ],
  again: 0,
  parts: [
    { who: 'cello', kind: 'line', role: 'cello', gain: 1, pan: -0.15, play: FALL },
    { who: 'soprano', kind: 'line', role: 'voice', gain: 0.62, pan: 0.2, shift: 1, play: FALL },
    {
      who: 'harp',
      kind: 'harp',
      gain: 0.7,
      pan: 0.3,
      play: {
        intro: 'p 0_2_4_ 0_3___ 0_2_4_ 0_____',
        A: 'p 0_2_4_ 0_3_2_ 0_2_4_ 0___2_',
        B: 'mp 024543 0_2_4_ 024543 0_2___',
      },
    },
    { who: 'women', kind: 'pad', gain: 0.55, voices: 3, around: 67, play: { intro: 'pp', B: 'p' } },
    { who: 'strings', kind: 'pad', gain: 0.6, voices: 3, around: 62, play: { A: 'pp', B: 'p' } },
    { who: 'basses', kind: 'bass', role: 'low', gain: 0.8, play: { A: 'p r:3', B: 'mp r:3' } },
    { who: 'basses', kind: 'bass', gain: 0.5, play: { intro: 'pp r:3', still: 'pp r:3' } },
    {
      who: 'bell',
      kind: 'line',
      gain: 0.5,
      pan: -0.4,
      play: { still: 'p _:3 D3:3 _:6', intro: 'pp D3:3 _:21' },
    },
  ],
};

/** Hell hunts slowly. It has the scent, and it has the night. */
const hell: Piece = {
  gain: 1.5,
  bpm: 58,
  meter: 4,
  free: 0.55,
  chords: {
    drone: 'D5 D5 Eb/D D5 D5 D5 Cm/D D5',
    A: 'Dm Dm:2 Cm:2 Bb Gm:2 Eb:2 Dm Cm Eb Dm',
    B: 'Gm Gm:2 Eb:2 Bb F Cm Cm:2 Bb:2 Eb D5',
  },
  form: ['drone', 'A:cello', 'drone', 'B:cello', 'A:horns', 'drone', 'A:men', 'B:horns'],
  again: 0,
  parts: [
    { who: 'basses', kind: 'bass', gain: 0.9, until: 0.5, play: { '*': 'p r:4' } },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.75,
      voices: 3,
      around: 50,
      play: { drone: 'pp', A: 'p', B: 'p' },
    },
    {
      who: 'cello',
      kind: 'line',
      role: 'cello',
      gain: 1.25,
      pan: -0.2,
      play: {
        A: "p D3:3 Eb3 | D3:2 C3:1.5 G2:.5 | ' mp Bb2:3 C3 | D3:2 Eb3:2 | ' F3:2.5 Eb3:.5 D3 | C3:3 D3 | ' p Eb3:1.5 D3:.5 Bb2:2 | D3:4",
        B: "mp G3:3 A3 | Bb3:2 G3 Eb3 | ' D3:3 F3 | A3:4 | ' mf G3:2.5 F3:.5 Eb3 | D3:2 Bb2:2 | ' p Eb3:2 F3 Eb3 | D3:4",
      },
    },
    {
      who: 'horns',
      kind: 'line',
      role: 'horns',
      gain: 1.2,
      pan: 0.2,
      play: {
        A: "mp D3:3 Eb3 | D3:2 C3:2 | ' Bb2:3 C3 | D3:2 Eb3:2 | ' mf F3:2.5 Eb3:.5 D3 | C3:3 D3 | ' Eb3:1.5 D3:.5 Bb2:2 | D3:4",
        B: "mf G3:3 A3 | Bb3:2 G3 Eb3 | ' D3:3 F3 | A3:4 | ' f G3:2.5 F3:.5 Eb3 | D3:2 Bb2:2 | ' mp Eb3:2 F3 Eb3 | D3:4",
      },
    },
    {
      who: 'men',
      kind: 'line',
      role: 'men',
      gain: 1.2,
      play: {
        A: "mp D3:3 Eb3 | D3:2 C3:2 | ' Bb2:3 C3 | D3:2 Eb3:2 | ' F3:2.5 Eb3:.5 D3 | C3:3 D3 | ' Eb3:1.5 D3:.5 Bb2:2 | D3:4",
      },
    },
    // A heart, or somebody walking.
    {
      who: 'frame',
      kind: 'drum',
      gain: 0.8,
      heat: [0.1, 0.3],
      until: 0.72,
      play: { '*': 'x..o........o... x..o........o.o.' },
    },
    {
      who: 'basses',
      kind: 'bass',
      gain: 0.95,
      shift: 0,
      heat: [0.3, 0.52],
      play: {
        '*': 'mp r:.75 r:.25 r:.5 _:.5 r:.5 r:.5 f:.5 r:.5',
      },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.5,
      heat: [0.42, 0.66],
      play: {
        '*': 'X.....x...x..... X.....x...x.x.xx',
        drone: 'X.........x.....',
      },
    },
    {
      who: 'anvil',
      kind: 'drum',
      gain: 0.95,
      pan: 0.45,
      heat: [0.58, 0.75],
      play: { '*': '....x.......x... ....x.......x..o' },
    },
    {
      who: 'strings',
      kind: 'pad',
      gain: 0.75,
      voices: 3,
      around: 60,
      heat: [0.55, 0.8],
      play: { '*': 'mf' },
    },
    {
      who: 'tam',
      kind: 'drum',
      gain: 0.5,
      pan: -0.3,
      heat: [0.7, 0.85],
      play: { A: 'x_______ ________ ________ ________' },
    },
  ],
};

/** Heaven hunts as it prays: in three, and without mercy. */
const heaven: Piece = {
  gain: 1.5,
  bpm: 62,
  meter: 3,
  free: 0.7,
  chords: {
    air: 'Gm Eb/G Gm Dsus4 Gm Eb/G Cm/G D',
    A: 'Gm Eb F Gm Cm7 Ab D Gm',
    B: 'Bb Gm F Bb Eb Cm D Gm',
  },
  form: ['air', 'A:voice', 'B:strings', 'air', 'A:cello', 'B:voice', 'air', 'A:strings'],
  again: 0,
  parts: [
    {
      who: 'women',
      kind: 'pad',
      gain: 0.75,
      voices: 3,
      around: 66,
      play: { air: 'p', A: 'pp', B: 'p' },
    },
    {
      who: 'harp',
      kind: 'harp',
      gain: 0.85,
      pan: 0.3,
      play: {
        air: 'p 0_2_4_ 5_4_2_',
        A: 'mp 024542 0_2_4_',
        B: 'mp 024565 024542',
      },
    },
    { who: 'basses', kind: 'bass', gain: 0.7, play: { air: 'pp r:3', A: 'p r:3', B: 'p r:3' } },
    {
      who: 'soprano',
      kind: 'line',
      role: 'voice',
      gain: 1.05,
      pan: -0.12,
      play: {
        A: "p G4:2 A4 | Bb4:2 D5 | ' mp C5:1.5 Bb4:.5 A4 | G4:3 | ' mf Eb5:2 D5 | C5:2 Bb4 | ' p A4:1.5 G4:.5 F#4 | G4:3",
        B: "mp D5:2 Eb5 | D5:1.5 C5:.5 Bb4 | ' C5:2 D5 | Bb4:3 | ' Bb4:2 C5 | Bb4:1.5 A4:.5 G4 | ' p F#4:2 A4 | G4:3",
      },
    },
    {
      who: 'cello',
      kind: 'line',
      role: 'cello',
      gain: 1.2,
      pan: -0.2,
      shift: -1,
      play: {
        A: "p G4:2 A4 | Bb4:2 D5 | ' mp C5:1.5 Bb4:.5 A4 | G4:3 | ' mf Eb5:2 D5 | C5:2 Bb4 | ' p A4:1.5 G4:.5 F#4 | G4:3",
      },
    },
    {
      who: 'strings',
      kind: 'line',
      role: 'strings',
      gain: 1.2,
      play: {
        A: "mp G4:2 A4 | Bb4:2 D5 | ' C5:1.5 Bb4:.5 A4 | G4:3 | ' mf Eb5:2 D5 | C5:2 Bb4 | ' mp A4:1.5 G4:.5 F#4 | G4:3",
        B: "mp D5:2 Eb5 | D5:1.5 C5:.5 Bb4 | ' C5:2 D5 | Bb4:3 | ' mf Bb4:2 C5 | Bb4:1.5 A4:.5 G4 | ' mp F#4:2 A4 | G4:3",
      },
    },
    {
      who: 'timpani',
      kind: 'line',
      gain: 0.75,
      pan: 0.15,
      heat: [0.32, 0.55],
      play: {
        air: 'mp G2 _:1.5 D3:.5 | _:3',
        A: 'mf G2 _:1.5 G2:.5 | _:3 | F2 _:2 | G2 _ D3 | C3 _:1.5 C3:.5 | _:3 | D3 D3:.5 D3:.5 D3 | G2 _:2',
        B: 'mf Bb2 _:2 | G2 _:1.5 G2:.5 | F2 _:2 | Bb2 _:2 | Eb3 _:2 | C3 _:1.5 C3:.5 | D3 D3:.5 D3:.5 D3 | G2 _:2',
      },
    },
    {
      who: 'basses',
      kind: 'bass',
      gain: 0.85,
      heat: [0.36, 0.6],
      play: { '*': 'mp r:.5 _:.5 r:.5 r:.5 f:.5 r:.5' },
    },
    {
      who: 'strings',
      kind: 'harp',
      gain: 0.5,
      heat: [0.46, 0.7],
      shift: 1,
      play: { '*': 'mp 001012 001021' },
    },
    {
      who: 'organ',
      kind: 'pad',
      gain: 0.42,
      voices: 4,
      around: 58,
      heat: [0.62, 0.85],
      play: { '*': 'mf' },
    },
    { who: 'taiko', kind: 'drum', gain: 0.42, heat: [0.6, 0.8], play: { '*': 'X...x. X...xx' } },
    {
      who: 'bell',
      kind: 'line',
      gain: 0.55,
      pan: 0.4,
      heat: [0.68, 0.85],
      play: { A: 'mf G3:3 _:9 | G3:3 _:9', B: 'mf Bb3:3 _:9 | G3:3 _:9' },
    },
  ],
};

/** A lord of Hell. Eight beats that limp, three and three and two, and never stop. */
const bossHell: Piece = {
  bpm: 74,
  meter: 4,
  free: 0.12,
  wait: 2.2,
  chords: {
    wake: 'C5 C5 C5 Db/C',
    A: 'Cm Db/C Ab G Cm Fm Db G',
    B: 'Fm Cm Db Ab Fm Cm Db G',
  },
  form: ['wake', 'A:horns', 'A:men', 'B:horns', 'wake', 'A:men+high', 'B:horns+high'],
  again: 1,
  parts: [
    {
      who: 'basses',
      kind: 'bass',
      gain: 1,
      play: {
        '*': 'mf r:.5 r:.25 r:.25 _:.5 r:.5 r:.25 r:.25 _:.5 r:.5 f:.5',
        wake: 'p r:4',
      },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.55,
      play: {
        '*': 'X.....x.....X... X.....x.....X.xx',
        wake: 'x.....o.........',
      },
    },
    {
      who: 'frame',
      kind: 'drum',
      gain: 0.6,
      pan: 0.25,
      heat: [0.3, 0.5],
      play: { '*': '..o..xo..x.o..xo' },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.75,
      voices: 4,
      around: 50,
      play: { wake: 'p', A: 'mf', B: 'mf' },
    },
    {
      who: 'horns',
      kind: 'line',
      role: 'horns',
      gain: 1.5,
      pan: 0.2,
      play: {
        A: "mf C3:3 Db3:.5 C3:.5 | Eb3:1.5 Db3:1.5 C3 | ' Ab2:3 Bb2 | B2:4 | ' f C3:3 Eb3 | F3:1.5 Ab3:1.5 F3 | ' Db3:1.5 F3:1.5 Eb3 | D3:4",
        B: "f F3:1.5 G3:1.5 Ab3 | G3:3 Eb3 | ' F3:1.5 Db3:1.5 F3 | Eb3:4 | ' Ab3:1.5 G3:1.5 F3 | Eb3:3 C3 | ' Db3:1.5 Eb3:1.5 F3 | D3:4",
      },
    },
    {
      who: 'men',
      kind: 'line',
      role: 'men',
      gain: 1.35,
      shift: 0,
      play: {
        A: "f C4:3 Db4:.5 C4:.5 | Eb4:1.5 Db4:1.5 C4 | ' Ab3:3 Bb3 | B3:4 | ' C4:3 Eb4 | F4:1.5 Ab3:1.5 F3 | ' Db4:1.5 F4:1.5 Eb4 | D4:4",
      },
    },
    {
      who: 'anvil',
      kind: 'drum',
      gain: 1.2,
      pan: -0.45,
      heat: [0.45, 0.65],
      play: { A: '......x......... ......x.......x.', B: '......x.....x...' },
    },
    {
      who: 'strings',
      kind: 'harp',
      gain: 0.62,
      shift: 1,
      heat: [0.4, 0.62],
      play: { A: 'mf 0010020100100210', B: 'mf 0020010200200120' },
    },
    {
      who: 'women',
      kind: 'pad',
      role: 'high',
      gain: 0.8,
      voices: 3,
      around: 70,
      heat: [0.5, 0.75],
      play: { A: 'mf', B: 'f' },
    },
    {
      who: 'women',
      kind: 'pad',
      gain: 0.7,
      voices: 3,
      around: 67,
      heat: [0.78, 0.86],
      play: { A: 'f', B: 'f' },
    },
    {
      who: 'tam',
      kind: 'drum',
      gain: 0.7,
      play: {
        wake: 'X_______________ ________________ ________________ ________________',
        B: 'x_______________ ________________ ________________ ________________',
      },
    },
  ],
};

/** A lord of Heaven. A dance for the dead, on an organ. */
const bossHeaven: Piece = {
  bpm: 92,
  meter: 3,
  free: 0.2,
  wait: 2.2,
  chords: {
    wake: 'E5 E5 C/E E5',
    A: 'Em C G B Am7 F Bsus4:2 B:1 Em',
    B: 'Am Em F C Am Em F B',
  },
  form: ['wake', 'A:organ', 'A:voice', 'B:organ', 'A:strings', 'wake', 'B:voice', 'A:organ+voice'],
  again: 1,
  parts: [
    {
      who: 'organ',
      kind: 'pad',
      gain: 0.6,
      voices: 4,
      around: 59,
      play: { wake: 'p', A: 'mf', B: 'mf' },
    },
    {
      who: 'organ',
      kind: 'line',
      role: 'organ',
      gain: 1.5,
      play: {
        A: "mf E5:2 F#5 | G5:2 E5 | ' D5:2 C5 | B4:3 | ' f C5:2 D5 | E5:2 A4 | ' G4:1.5 E4:.5 F#4 | E4:3",
        B: "f A4:1.5 B4:.5 C5 | B4:2 G4 | ' A4:1.5 C5:.5 F5 | E5:3 | ' C5:1.5 B4:.5 A4 | G4:2 E4 | ' F4:1.5 A4:.5 C5 | B4:3",
      },
    },
    {
      who: 'women',
      kind: 'line',
      role: 'voice',
      gain: 1.45,
      play: {
        A: "mf E5:2 F#5 | G5:2 E5 | ' D5:2 C5 | B4:3 | ' f C5:2 D5 | E5:2 A4 | ' G4:1.5 E4:.5 F#4 | E4:3",
        B: "f A4:1.5 B4:.5 C5 | B4:2 G4 | ' A4:1.5 C5:.5 F5 | E5:3 | ' C5:1.5 B4:.5 A4 | G4:2 E4 | ' F4:1.5 A4:.5 C5 | B4:3",
      },
    },
    {
      who: 'strings',
      kind: 'line',
      role: 'strings',
      gain: 1.45,
      play: {
        A: "f E5:2 F#5 | G5:2 E5 | ' D5:2 C5 | B4:3 | ' C5:2 D5 | E5:2 A4 | ' G4:1.5 E4:.5 F#4 | E4:3",
      },
    },
    {
      who: 'basses',
      kind: 'bass',
      gain: 0.95,
      play: { '*': 'mf r:1 r:.5 r:.5 f:1', wake: 'p r:3' },
    },
    {
      who: 'timpani',
      kind: 'line',
      gain: 0.85,
      pan: 0.15,
      play: {
        wake: 'mf E2:3 | _:3 | E2 _:2 | _ B2 B2',
        A: 'f E2 _:1.5 E2:.5 | C3 _:2 | G2 _:1.5 G2:.5 | B2 _ B2 | A2 _:1.5 A2:.5 | F2 _:2 | B2 B2:.5 B2:.5 B2 | E2 _:2',
        B: 'f A2 _:1.5 A2:.5 | E2 _:2 | F2 _:1.5 F2:.5 | C3 _ C3 | A2 _:1.5 A2:.5 | E2 _:2 | F2 _:1.5 F2:.5 | B2 B2 B2',
      },
    },
    {
      who: 'strings',
      kind: 'harp',
      gain: 0.6,
      shift: 1,
      heat: [0.35, 0.58],
      play: { A: 'mf 012321 012343', B: 'mf 210123 432101' },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.5,
      heat: [0.4, 0.6],
      play: { A: 'X...x. X..xx.', B: 'X.x.x. X..xxx' },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 52,
      heat: [0.5, 0.72],
      play: { A: 'mf', B: 'f' },
    },
    {
      who: 'bell',
      kind: 'line',
      gain: 0.7,
      pan: -0.35,
      heat: [0.6, 0.8],
      play: { A: 'f E3:3 _:9 | A3:3 _:9', B: 'f A3:3 _:9 | A3:3 _:9' },
    },
    {
      who: 'women',
      kind: 'pad',
      gain: 0.8,
      voices: 3,
      around: 69,
      heat: [0.78, 0.86],
      play: { A: 'f', B: 'f' },
    },
  ],
};

/** The duel. Both sides have the same drums. */
const arena: Piece = {
  gain: 1.2,
  bpm: 90,
  meter: 4,
  free: 0.12,
  chords: {
    march: 'Am Am F/A E Am Am Dm E',
    A: 'Am Dm G7 E Dm C Am:2 E:2 Am',
    B: 'F C Dm Am F C E E',
  },
  form: ['march', 'A:horns', 'march', 'A:voice', 'B:horns', 'A:cello', 'march', 'B:voice'],
  again: 0,
  parts: [
    {
      who: 'basses',
      kind: 'bass',
      gain: 0.95,
      play: {
        march: 'mp r:.5 _:.5 r:.5 r:.5 _:.5 r:.5 f:.5 r:.5',
        '*': 'mf r:.5 r:.5 _:.5 r:.5 r:.5 _:.5 f:.5 r:.5',
      },
    },
    {
      who: 'frame',
      kind: 'drum',
      gain: 0.8,
      until: 0.75,
      play: { '*': 'x..o..x...o.o... x..o..x...o.o.oo' },
    },
    {
      who: 'strings',
      kind: 'pad',
      gain: 0.6,
      voices: 3,
      around: 62,
      play: { march: 'p', A: 'p', B: 'mp' },
    },
    {
      who: 'horns',
      kind: 'line',
      role: 'horns',
      gain: 1.35,
      pan: 0.2,
      play: {
        A: "mf A3:1.5 B3:.5 C4 E4 | D4:3 C4 | ' B3:1.5 C4:.5 D4 F4 | E4:4 | ' f F4:1.5 E4:.5 D4 A3 | G3:3 F3 | ' mf E3:1.5 A3:.5 C4 G#3 | A3:4",
        B: "f C4:3 D4:.5 C4:.5 | G3:3 A3 | ' F4:1.5 E4:.5 D4 F4 | E4:4 | ' A3:1.5 Bb3:.5 C4 F4 | E4:3 G3 | ' G#3:2 B3 D4 | E4:4",
      },
    },
    {
      who: 'women',
      kind: 'line',
      role: 'voice',
      gain: 1.35,
      shift: 1,
      play: {
        A: "mf A3:1.5 B3:.5 C4 E4 | D4:3 C4 | ' B3:1.5 C4:.5 D4 F4 | E4:4 | ' f F4:1.5 E4:.5 D4 A3 | G3:3 F3 | ' mf E3:1.5 A3:.5 C4 G#3 | A3:4",
        B: "f C4:3 D4:.5 C4:.5 | G3:3 A3 | ' F4:1.5 E4:.5 D4 F4 | E4:4 | ' A3:1.5 Bb3:.5 C4 F4 | E4:3 G3 | ' G#3:2 B3 D4 | E4:4",
      },
    },
    {
      who: 'cello',
      kind: 'line',
      role: 'cello',
      gain: 1.35,
      pan: -0.2,
      play: {
        A: "mf A3:1.5 B3:.5 C4 E4 | D4:3 C4 | ' B3:1.5 C4:.5 D4 F4 | E4:4 | ' F4:1.5 E4:.5 D4 A3 | G3:3 F3 | ' mp E3:1.5 A3:.5 C4 G#3 | A3:4",
      },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.5,
      heat: [0.22, 0.45],
      play: { '*': 'X.....x...x..... X.....x...x.x.xx' },
    },
    {
      who: 'strings',
      kind: 'harp',
      gain: 0.42,
      shift: 1,
      heat: [0.3, 0.55],
      play: { '*': 'mf 0012001200120121', B: 'mf 0123012301230321' },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.85,
      voices: 3,
      around: 51,
      heat: [0.42, 0.65],
      play: { '*': 'mf' },
    },
    {
      who: 'anvil',
      kind: 'drum',
      gain: 1,
      pan: 0.45,
      heat: [0.6, 0.78],
      play: { '*': '....x.......x...' },
    },
    {
      who: 'women',
      kind: 'pad',
      gain: 0.7,
      voices: 3,
      around: 69,
      heat: [0.7, 0.88],
      play: { '*': 'f' },
    },
  ],
};

/** The last round. The Fall again, with everybody in it. */
const last: Piece = {
  bpm: 84,
  meter: 3,
  free: 0.25,
  wait: 0.6,
  chords: { ...FALL_CHORDS, wake: 'D5 D5 Eb/D A' },
  form: ['wake', 'A:horns', 'B:voice', 'A:strings', 'B:horns+voice'],
  again: 1,
  parts: [
    {
      who: 'horns',
      kind: 'line',
      role: 'horns',
      gain: 1.5,
      pan: 0.2,
      play: {
        A: FALL.A.replace('p D4', 'mf D4').replace(/ mp /g, ' f ').replace(' p Eb4', ' mf Eb4'),
        B: FALL.B.replace('mp F4', 'f F4').replace(/ mp /g, ' f '),
      },
    },
    {
      who: 'women',
      kind: 'line',
      role: 'voice',
      gain: 1.5,
      shift: 1,
      play: { B: FALL.B.replace('mp F4', 'mf F4') },
    },
    {
      who: 'strings',
      kind: 'line',
      role: 'strings',
      gain: 1.45,
      shift: 1,
      play: { A: FALL.A.replace('p D4', 'mf D4') },
    },
    {
      who: 'men',
      kind: 'pad',
      gain: 0.9,
      voices: 4,
      around: 51,
      play: { wake: 'p', A: 'mf', B: 'mf' },
    },
    {
      who: 'basses',
      kind: 'bass',
      gain: 1,
      play: { '*': 'mf r:.5 r:.25 r:.25 r:.5 r:.5 f:.5 r:.5', wake: 'mp r:3' },
    },
    {
      who: 'taiko',
      kind: 'drum',
      gain: 0.55,
      play: { '*': 'X.....x.x... X.....x.x.xx', wake: 'x...........' },
    },
    {
      who: 'strings',
      kind: 'harp',
      gain: 0.62,
      shift: 1,
      heat: [0.3, 0.5],
      play: { A: 'mf 012343 012321', B: 'mf 432343 432123' },
    },
    {
      who: 'organ',
      kind: 'pad',
      gain: 0.5,
      voices: 4,
      around: 58,
      heat: [0.45, 0.68],
      play: { A: 'mf', B: 'f' },
    },
    {
      who: 'bell',
      kind: 'line',
      gain: 0.7,
      pan: -0.35,
      play: { wake: 'f D3:3 _:9', B: 'mf D3:3 _:21' },
    },
    {
      who: 'anvil',
      kind: 'drum',
      gain: 1,
      pan: 0.45,
      heat: [0.6, 0.8],
      play: { A: '....x.......', B: '....x...x...' },
    },
    {
      who: 'tam',
      kind: 'drum',
      gain: 0.6,
      pan: -0.3,
      play: { wake: 'X_____ ______ ______ ______', B: 'x_____ ______ ______ ______' },
    },
  ],
};

export const PIECES = {
  menu: title,
  hell,
  heaven,
  'boss.hell': bossHell,
  'boss.heaven': bossHeaven,
  arena,
  last,
} satisfies Record<string, Piece>;
export type TrackId = keyof typeof PIECES;
