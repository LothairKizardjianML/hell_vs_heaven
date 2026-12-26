"""The Fall, the tune that runs through the whole game: it climbs three times, and each time comes down
lower than it began. The title sings it alone, and then with everybody. The last round runs with it."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mp D4:1.5 E4:.5 F4 | A4:2 G4 | ' mf Bb4:1.5 A4:.5 E4 | F4:3 | ' G4:1.5 F4:.5 Bb3 | D4:2 C4 | "
     "' mp Eb4:1.5 D4:.5 A3 | D4:3>")
B = ("mf F4:1.5 G4:.5 A4 | C5:2 Bb4 | ' A4:1.5 G4:.5 D4 | E4:3 | ' f F4:1.5 G4:.5 A4 | D5:2 C5 | "
     "' mf Bb4:1.5 A4:.5 C#4 | D4:3>")
# As everybody sings it.
RISE_A = ("ff D4:1.5^ E4:.5 F4 | A4:2^ G4 | ' Bb4:1.5^ A4:.5 E4 | F4:3<> | ' G4:1.5^ F4:.5 Bb3 | D4:2^ C4 | "
          "' Eb4:1.5^ D4:.5 A3 | D4:3<")
RISE_B = ("ff F4:1.5^ G4:.5 A4 | C5:2^ Bb4 | ' A4:1.5^ G4:.5 D4 | E4:3< | ' fff F4:1.5^ G4:.5 A4 | D5:2^ C5 | "
          "' ff Bb4:1.5^ A4:.5 C#4 | D4:3>")
CA = "Dm Bbmaj7 Gm6 F Gm7 Bb:2 Am:1 Eb:2 A:1 Dm"
CB = "F C7 Gm A Dm Bb Gm:2 A:1 Dm"
# What the second horns have to say to it.
UNDER_A = "f A3:2 C4 | D4:3 | ' E4:2 D4 | C4:3 | ' Bb3:2 D4 | F4:2 E4 | ' G3:2 C#4 | A3:3"
UNDER_B = "f C4:2 F4 | E4:3 | ' D4:2 Bb3 | C#4:3 | ' D4:2 F4 | F4:3 | ' D4:2 E4 | F4:3"
SKY_A = "f A5:3 | D6:2 C6 | ' Bb5:3 | A5:2 C6 | ' D6:3 | F6:2 E6 | ' Eb6:2 C#6 | D6:3"


def write(kind):
    s = Score(bpm=52, meter=3)
    m = s.meter

    def low(cs, at, level, **more):
        s.add("basses", bass(cs, level, 26), at, **more)

    # Nobody yet. A harp, a hall, and a horn that remembers the beginning of it.
    at = 0
    cs = chords("Dm Bb/D Gm/D Dm Dm Bb/D Asus4 A", m)
    s.add("harp", figure(cs, "0_2_4_ 0_3___ 0_2_4_ 0_____", "mp", 38, m), at)
    s.add("basses", line("p D2:12 | ' D2:6 | A1:6"), at)
    s.add("celli", pad(cs, "p", 2, 48, 7, ((0, 0.8), (0.5, 1.05), (1, 0.8))), at)
    s.add("women", pad(cs, "pp", 3, 72, 5), at, db=-2)
    s.add("violins.harm", line("p A5:3< | Bb5:3> | ' D6:6<> | ' F6:6<> | ' E6:6<>"), at)
    s.add("bells", line("p D4:3"), at)
    s.add("gran", drums("x.....", m, m, 0.6), at)
    s.add("horn", line("_:6 | mf D4:1.5 E4:.5 F4 | A4:3> | _:6 | ' D4:1.5 E4:.5 D4 | C#4:3>"), at, far=0.7)
    at += 8 * m

    # One cello.
    ca, cb = chords(CA, m), chords(CB, m)
    s.add("cello", line(A), at, db=6, lead=True)
    s.add("harp", figure(ca, "0_2_4_ 0_3_2_ 0_2_4_ 0___2_", "mp", 38, m), at)
    low(ca, at, "p")
    s.add("violas", pad(ca, "p", 2, 57, 6), at)
    s.add("celli", pad(ca, "pp", 1, 48), at)
    s.add("violins", pad(ca, "pp", 2, 67, 5), at, db=-2)
    at += 8 * m

    # The voices take it over, and the horns are under them.
    s.add("women", line(B), at, shift=1, db=3, lead=True)
    s.add("horn", line("p C4:3 | E4:3 | ' D4:3 | C#4:3 | ' mp D4:3 | F4:3 | ' D4:2 E4 | D4:3"), at, db=-2)
    s.add("harp", figure(cb, "024543 0_2_4_ 024543 0_2___", "mp", 38, m), at)
    low(cb, at, "mp")
    s.add("celli", pad(cb, "p", 2, 48, 7), at)
    s.add("violas", pad(cb, "p", 2, 58, 6), at)
    s.add("violins", pad(cb, "p", 2, 69, 5), at, db=-2)
    s.add("men", pad(cb, "pp", 3, 53, 5), at)
    at += 8 * m

    # The ground begins to move.
    cc = chords("Dm Bb/D Gm/D A", m)
    grow = ((0, 0.75), (1, 1.15))
    walk = "0_000_0_0_1_"
    for i, level in enumerate(("mp", "mf", "f", "ff")):
        bar = [c.__class__(0, m, c.bass, c.tones) for c in cc[i : i + 1]]
        s.add("celli", figure(bar, walk, level, 36, m), at + i * m)
        s.add("basses", figure(bar, walk, level, 26, m), at + i * m)
        s.add("violas", figure(bar, "0121_1012121" if i > 1 else walk, level, 50, m), at + i * m)
        s.add("trombones", pad(bar, level, 3, 50, 5, grow), at + i * m)
        s.add("men", pad(bar, level, 3, 52, 5, grow), at + i * m)
        s.add("violins.trem", pad(bar, level, 3, 65 + 2 * i, 5, grow), at + i * m)
    s.add("horns", line("mf A3:2 D4:1< | ' f D4:2 F4:1< | ' ff G4:1.5^ A4:.5 Bb4 | A4:3^<"), at, lead=True)
    s.add("timpani", line("mp D3 _:2 | mf D3 _ D3 | f D3 _ D3:.5 D3:.5 | ff A2:.5 A2:.5 A2:.5 A2:.5 A2:.25 A2:.25 A2:.25 A2:.25"), at)
    s.add("gran", drums("x..... x..... x...x. X.X.X.", 4 * m, m), at)
    s.add("swell", drums("X", 3, 3), at + 3 * m)
    s.holds.append((at + 3 * m + 1, at + 4 * m, 1.35))
    at += 4 * m

    # Everybody.
    s.add("clash", drums("X", m, m), at)
    s.add("gong", drums("X", m, m), at, db=-2)
    s.add("horns", line(RISE_A), at, db=2, lead=True)
    s.add("trombones", line(RISE_A), at, shift=-1, lead=True)
    s.add("horns2", line(UNDER_A), at, db=-2)
    s.add("tuba", bass(ca, "f", 29), at)
    s.add("violins", line(SKY_A), at)
    s.add("violins", line(SKY_A), at, shift=-1, db=-2)
    s.add("women", line(RISE_A), at, shift=1, db=1, lead=True)
    s.add("men", pad(ca, "f", 4, 55, 5), at)
    walks(s, ca, at, 8)
    s.add("timpani", line("ff D3 _:1.5 D3:.5 | Bb2 _:2 | G2 _:1.5 G2:.5 | F2 _ F2:.5 F2:.5 | G2 _:1.5 G2:.5 | Bb2 _ A2 | "
                          "Eb3 _ A2 | D3 _ D3:.5 D3:.5"), at)
    s.add("swell", drums("X", 3, 3), at + 7 * m)
    at += 8 * m

    s.add("clash", drums("X" + "." * 11 + (" " + "." * 12) * 3, 8 * m, m), at)
    s.add("gong", drums("X", m, m), at)
    s.add("horns", line(RISE_B), at, db=2, lead=True)
    s.add("violins", line(RISE_B), at, shift=1, db=2, lead=True)
    s.add("violins", line(RISE_B), at, shift=2, db=-1, lead=True)
    s.add("women", line(RISE_B), at, shift=1, db=2, lead=True)
    s.add("horns2", line(UNDER_B), at)
    s.add("trumpets", line("f _:2 C5:.25. C5:.25. C5:.5 | E5:3^ | _:2 D5:.25. D5:.25. D5:.5 | C#5:3^ | _:2 F5:.25. F5:.25. F5:.5 | "
                           "F5:3^ | ' G5:2^ E5 | F5:3^>"), at, db=-1)
    s.add("trombones", pad(cb, "ff", 3, 50, 5, how="struck", join=False), at)
    s.add("tuba", bass(cb, "ff", 29, how="struck"), at)
    s.add("organ", pad(cb, "f", 4, 54, 7), at)
    s.add("men", pad(cb, "ff", 4, 55, 5), at)
    s.add("bells", line("f D4:3 | _:3 | G4:3 | _:3 | D4:3 | _:3 | G4:3 | D4:3"), at)
    walks(s, cb, at, 8)
    s.add("timpani", line("ff F2 _:1.5 F2:.5 | C3 _:2 | G2 _:1.5 G2:.5 | A2 _ A2:.5 A2:.5 | D3 _:1.5 D3:.5 | Bb2 _:1.5 Bb2:.5 | "
                          "G2 G2 A2:.5 A2:.5 | D3 _:2"), at)
    s.holds.append((at + 6 * m, at + 7 * m, 1.3))
    at += 8 * m

    # It is over. Those who are left say it once more.
    s.add("cor-anglais", line(A), at, db=7, lead=True)
    s.add("cello", line("_:9 | mp A3:3<> | ' Bb3:3 | F3:2 E3 | ' G3:2 C#3 | D3:3>"), at)
    s.add("harp", figure(ca, "0_2_4_ 0_3_2_ 0_2_4_ 0___2_", "mp", 38, m), at)
    low(ca, at, "p")
    s.add("women", pad(ca, "pp", 3, 70, 5), at)
    s.add("violas", pad(ca, "p", 2, 57, 6), at)
    s.add("celli", pad(ca, "p", 1, 48), at)
    at += 8 * m
    s.add("basses", line("p D2:12>"), at)
    s.add("celli", line("p D3:12>"), at)
    s.add("violins.harm", line("p A5:6<> | ' D6:6>"), at)
    s.add("women", line("p D5:6<> | ' A4:6>"), at)
    s.add("bells", line("mp D4:6 | D4:6"), at)
    s.add("horn", line("_:6 | mp D4:1.5 E4:.5 F4 | D4:3>"), at, far=0.7)
    at += 4 * m
    s.dial = [(0, 6), (24, 5), (48, 4), (72, 2), (84, 0), (132, 5), (156, 6), (168, 6)]
    s.ring(0, at / m)
    return s


def walks(s, cs, at, bars):
    """Under the slow tune everything walks four times as fast."""
    m = s.meter
    s.add("violas", figure(cs, "012321012321 012321234321", "f", 50, m), at, db=1)
    s.add("celli", figure(cs, "0_000_0_0_1_ 0_000_0_1_2_", "f", 36, m), at)
    s.add("basses", figure(cs, "0_000_0_0_0_", "f", 26, m), at)
    s.add("gran", drums("X.....o.x... X.....o.x.x.", bars * m, m), at)
    s.add("war", drums("X..x..x...x. X..x..x.xxxx", bars * m, m, 0.8), at)
