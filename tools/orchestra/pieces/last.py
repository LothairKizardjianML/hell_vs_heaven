"""The last round. The Fall once more, with everybody in it, and running."""

from pieces.fall import CA, CB, RISE_A, RISE_B, SKY_A, UNDER_A, UNDER_B
from score import Score, bass, chords, drums, figure, line, pad


def write(kind):
    s = Score(bpm=84, meter=3)
    m = s.meter

    def run(cs, bars, high):
        s.add("violins", figure(cs, high, "f", 60, m), db=2)
        s.add("violas", figure(cs, "012321012321 012321234321", "f", 50, m))
        s.add("celli", figure(cs, "0_000_0_0_1_ 0_000_0_1_2_", "f", 36, m))
        s.add("basses", figure(cs, "0_000_0_0_0_", "f", 26, m))
        s.add("gran", drums("X.....X.x... X.....X.x.x.", bars * m, m))
        s.add("war", drums("X..x.xX.x.x. X..x.xX.xxxx", bars * m, m, 0.9))
        s.add("sticks", drums("..o...o...o. ..o...o.oooo", bars * m, m, 0.8))
        s.add("anvil", drums("....x....... ....x...x...", bars * m, m, 0.7))
        s.add("swell", drums("X", 3, 3), s.now + (bars - 1) * m)
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("men", pad(cs, "f", 4, 54, 5))

    def beat(text):
        s.add("timpani", line(text))

    ca, cb = chords(CA, m), chords(CB, m)
    beat_a = ("ff D3 _:1.5 D3:.5 | Bb2 _:1.5 Bb2:.5 | G2 _:1.5 G2:.5 | F2 _ F2:.5 F2:.5 | G2 _:1.5 G2:.5 | Bb2 _ A2 | Eb3 _ A2 | "
              "D3 D3 D3:.5 D3:.5")
    beat_b = ("ff F2 _:1.5 F2:.5 | C3 _:1.5 C3:.5 | G2 _:1.5 G2:.5 | A2 _ A2:.5 A2:.5 | D3 _:1.5 D3:.5 | Bb2 _:1.5 Bb2:.5 | "
              "G2 G2 A2 | D3 _ D3:.5 D3:.5")

    # One bell. Everybody knows what it means.
    cs = chords("D5 D5 Eb/D A", m)
    s.add("bells", line("ff D4:3"))
    s.add("gong", drums("X", m, m))
    s.add("clash", drums("X", m, m))
    s.add("horns", line("ff D4:.5^ E4:.5^ F4:2^> | ' D4:.5^ E4:.5^ A4:2^> | ' Eb4:.5^ F4:.5^ Bb4:2^ | A4:3^<"), db=2, lead=True)
    s.add("trombones", pad(cs, "f", 3, 50, 5, ((0, 0.7), (1, 1.1))))
    s.add("men", pad(cs, "f", 3, 52, 5, ((0, 0.7), (1, 1.1))))
    s.add("violins.trem", pad(cs, "f", 3, 69, 5, ((0, 0.6), (1, 1.2))))
    s.add("celli", figure(cs, "0_000_0_0_0_", "f", 36, m))
    s.add("basses", figure(cs, "0_000_0_0_0_", "f", 26, m))
    s.add("gran", drums("X........... X.....X..... X.....X.x... X.X.X.X.X.X.", 4 * m, m))
    beat("f D3 _:2 | D3 _ D3 | D3 _ D3:.5 D3:.5 | ff A2:.5 A2:.5 A2:.5 A2:.5 A2:.25 A2:.25 A2:.25 A2:.25")
    s.add("swell", drums("X", 3, 3), 3 * m)
    s.now += 4 * m

    # The horns have it.
    run(ca, 8, "012343012321 012343234321")
    s.add("clash", drums("X", m, m))
    s.add("horns", line(RISE_A), db=3, lead=True)
    s.add("horns2", line(UNDER_A))
    s.add("trombones", pad(ca, "f", 3, 50, 5, how="struck", join=False), db=-1)
    s.add("women", pad(ca, "f", 3, 72, 5))
    beat(beat_a)
    s.now += 8 * m

    # Then those who sing.
    run(cb, 8, "432343432123")
    s.add("clash", drums("X", m, m))
    s.add("women", line(RISE_B), shift=1, db=5, lead=True)
    s.add("horns", line(RISE_B), db=0, lead=True)
    s.add("horns2", line(UNDER_B))
    s.add("trumpets", line("f _:2 C5:.25. C5:.25. C5:.5 | E5:3^ | _:2 D5:.25. D5:.25. D5:.5 | C#5:3^ | _:2 F5:.25. F5:.25. F5:.5 | F5:3^ | "
                           "' G5:2^ E5 | F5:3^>"))
    s.add("organ", pad(cb, "f", 4, 54, 7))
    s.add("trombones", pad(cb, "f", 3, 50, 5, how="struck", join=False))
    beat(beat_b)
    s.now += 8 * m

    # The trombones from below, and the strings far above them.
    s.add("violas", figure(ca, "012321234321", "f", 50, m))
    s.add("celli", figure(ca, "0_000_0_0_1_ 0_000_0_1_2_", "f", 36, m))
    s.add("basses", figure(ca, "0_000_0_0_0_", "f", 26, m))
    s.add("trombones", line(RISE_A), shift=-1, db=5, lead=True)
    s.add("horns", line(RISE_A), db=0, lead=True)
    s.add("violins", line(SKY_A), db=2)
    s.add("violins", line(SKY_A), shift=-1, db=0)
    s.add("men", pad(ca, "ff", 4, 54, 5))
    s.add("tuba", bass(ca, "ff", 29, "struck"))
    s.add("gran", drums("X.....x..... X.....x...x.", 8 * m, m))
    s.add("war", drums("X..x..x...x. X..x..x.xxxx", 8 * m, m, 0.9))
    s.add("clash", drums("X", m, m))
    beat(beat_a)
    s.add("swell", drums("X", 3, 3), s.now + 7 * m)
    s.now += 8 * m

    # And then there is nobody who does not play.
    run(cb, 8, "345654345654")
    s.add("clash", drums("X........... ............ ............ ............", 8 * m, m))
    s.add("gong", drums("X", m, m))
    s.add("horns", line(RISE_B), db=4, lead=True)
    s.add("women", line(RISE_B), shift=1, db=4, lead=True)
    s.add("trombones", line(RISE_B), shift=-1, db=1, lead=True)
    s.add("trumpets", line(RISE_B), shift=1, db=-1, lead=True)
    s.add("horns2", line(UNDER_B))
    s.add("organ", pad(cb, "f", 4, 54, 7))
    s.add("organ", bass(cb, "f", 24))
    s.add("bells", line("f D4:3 | _:3 | G4:3 | _:3 | D4:3 | _:3 | G4:3 | D4:3"))
    beat(beat_b)
    s.now += 8 * m
    s.ring(4, s.now / m)
    return s
