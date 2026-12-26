"""Agnath, the Seven-Horned. A shepherd's tune, for a flock that went up the hill and stayed there. A flute, a
drone under it like bagpipes, hooves on wood, and horns that play the plain notes a ram's horn has by itself."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf D5:1.5 E5:.5 D5 A4:3 | C5:1.5 D5:.5 C5 G4:3 | ' B4:1.5 C5:.5 D5 G5:2 E5 | F#5:5> _ | ' f A5:1.5 G5:.5 F#5 D5:3 | "
     "E5:1.5 D5:.5 C5 A4:3 | ' mf G4:1.5 A4:.5 C5 E5:2 C5 | D5:5> _")
B = ("f A4:3 D5:3 | F5:2 D5 Bb4:3 | ' E5:2 C5 D5:2 E5 | D5:6<> | ' ff G5:2 F5 D5 Bb4:2 | A4:3 F5:3 | ' Bb4:2 C5 D5:2 F5 | E5:3 C#5:3<")
LOUD_B = ("ff A4:3^ D5:3 | F5:2^ D5 Bb4:3 | ' E5:2^ C5 D5:2 E5 | D5:6^<> | ' fff G5:2^ F5 D5 Bb4:2 | A4:3^ F5:3 | ' Bb4:2^ C5 D5:2 F5 | E5:3^ C#5:3^<")
C = "ff D5:4^ Bb4:2 | A4:6 | ' F5:4^ D5:2 | C5:6 | ' fff Bb4:2^ C5 D5:3 | F5:3^ D5:3 | ' E5:3^ C#5:3 | D5:6^>"
CA, CB, CC = "D C G/B D D Am C D", "Dm Bb C Dm Gm Dm/F Bb A", "Gm Dm Bb F Gm Dm A Dm"
UNDER_B = "f F3:3 A3:3 | Bb3:6 | ' C4:6 | A3:6 | ' D4:6 | F4:6 | ' F4:6 | E4:6<"
# The seven horns of its name.
RAM = "fff D4:1^ A4:5^> | _:6 | ' D4:1^ A4:1^ D5:4^> | _:6"


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=212, meter=6)
    m = s.meter

    def hill(cs, bars, hooves, drone=True):
        s.add("log", drums("x_oo_x o_oo_x".replace("_", "."), bars * m, m, 0.95), db=6)
        if drone:
            # Bagpipes would hold these. Here the bow is never lifted.
            s.add("celli", line("mf " + " ".join(["D3:24"] * (bars // 4))), db=-2)
            s.add("violas", line("mf " + " ".join(["A3:24"] * (bars // 4))), db=-2)
            s.add("basses", line("mf " + " ".join(["D2:24"] * (bars // 4))), db=-1)
        if hooves:
            s.add("block", drums("X.xX.xX.xX.x", bars * m, m, 0.85), db=8)
            s.add("frame", drums("X..x.x X.xx.x", bars * m, m), db=1)
            s.add("gran", drums("X..x..", bars * m, m))
            s.add("celli", figure(cs, "0__00_0__0_1", "f", 38, m, stress=3), db=1)
            s.add("basses", figure(cs, "0__0__", "f", 26, m))
        if hooves > 1:
            s.add("war", drums("X.....X..x.x", bars * m, m))
            s.add("violas", figure(cs, "001001 001012", "f", 48, m, stress=3), db=1)
            s.add("tuba", bass(cs, "f", 29))
            s.add("men", pad(cs, "f", 3, 54, 5))
            s.add("swell", drums("X", 6, 6), s.now + (bars - 1) * m)

    def call(loud):
        hill([], 4, 0) if not loud else hill(chords("D5 D5 D5 D5", m), 4, 1)
        s.add("horn", line(RAM), db=6, lead=True)
        s.add("horns2", line("ff _:6 | D4:1^ A4:5^> | _:6 | ' A3:1^ D4:1^ A4:4^>"), db=3 if loud else -1, lead=True)
        s.add("harp", figure(chords("D5 D5 D5 D5", m), "0_____ ______", "mf", 38, m))
        if loud:
            s.add("horns", line(RAM), db=2, lead=True)
            s.add("timpani", line("f D3:3 D3:3 | D3:6 | D3:3 D3:3 | D3 D3 D3 D3 D3 D3"))
            s.add("violins.trem", pad(chords("D5 D5 D5 D5", m), "f", 2, 69, 5, ((0, 0.8), (1, 1.1))))
        s.now += 4 * m

    call(0)

    cs = chords(CA, m)
    hill(cs, 8, 0)
    s.add("flute", line(A), db=6, lead=True)
    s.add("harp", figure(cs, "0_24_2 0_23_2", "mf", 50, m), db=1)
    s.now += 8 * m

    hill(cs, 8, 1)
    s.add("flute", line(A), db=6, shift=1, lead=True)
    s.add("cor-anglais", line(A), db=6, lead=True)
    s.add("harp", figure(cs, "0_24_2 0_23_2", "mf", 50, m), db=1)
    s.add("horns", line("mf F#3:6 | G3:6 | ' G3:6 | F#3:6 | ' A3:6 | A3:6 | ' G3:6 | F#3:6"))
    s.add("violins", pad(cs, "mp", 2, 66, 5))
    s.now += 8 * m

    cs = chords(CB, m)
    hill(cs, 8, 1, False)
    s.add("violins", line(B), db=5, lead=True)
    s.add("flute", line(B), db=4, shift=1, lead=True)
    s.add("horns", line(UNDER_B), db=2)
    s.add("violas", pad(cs, "mf", 3, 57, 5))
    s.add("harp", figure(cs, "024542 024542", "f", 38, m), db=1)
    s.add("timpani", line("f D3:3 _:3 | Bb2:3 _:3 | C3:3 _:3 | D3:3 D3:3 | G2:3 _:3 | F2:3 _:3 | Bb2:3 _:3 | A2 A2 A2 A2 A2 A2"))
    s.now += 8 * m

    call(1)

    hill(cs, 8, 2, False)
    s.add("clash", drums("X", m, m))
    s.add("horns", line(LOUD_B), db=5, shift=-1, lead=True)
    s.add("trombones", line(LOUD_B), db=2, shift=-1, lead=True)
    s.add("violins", figure(cs, "345654345654", "f", 60, m, stress=3), db=2)
    s.add("women", pad(cs, "f", 3, 72, 5))
    s.add("trumpets", line("f _:3 A4:.5. A4:.5. A4:2^ | _:6 | _:3 C5:.5. C5:.5. C5:2^ | _:6 | _:3 D5:.5. D5:.5. D5:2^ | _:6 | _:3 F5:.5. F5:.5. F5:2^ | E5:6^<"))
    s.add("timpani", line("ff D3:3 D3:3 | Bb2:3 Bb2:3 | C3:3 C3:3 | D3:3 D3:3 | G2:3 G2:3 | F2:3 F2:3 | Bb2:3 Bb2:3 | A2 A2 A2 A2 A2 A2"))
    s.now += 8 * m

    cs = chords(CA, m)
    hill(cs, 8, 2)
    s.add("clash", drums("X", m, m))
    s.add("women", line(A.replace("mf", "f")), db=5, lead=True)
    s.add("violins", line(A.replace("mf", "f")), db=3, shift=1, lead=True)
    s.add("horns", line(A.replace("mf", "f")), db=4, shift=-1, lead=True)
    s.add("flute", line(A.replace("mf", "f")), db=4, shift=1, lead=True)
    s.add("horns2", line("ff _:18 | D4:1^ A4:5^> | _:18 | ' D4:1^ A4:5^>"), db=4)
    s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False))
    s.add("bells", line("f D4:24 | D4:24"))
    s.add("timpani", line("f D3:3 D3:3 | C3:3 C3:3 | B2:3 B2:3 | D3:3 D3:3 | D3:3 D3:3 | A2:3 A2:3 | C3:3 C3:3 | D3 D3 D3 D3 D3 D3"))
    s.now += 8 * m
    s.dial = [(0, 4), (72, 3), (120, 1), (168, 0)]
    s.ring(4, s.now / m)
    return s


def second():
    """No shepherd any more."""
    s = Score(bpm=306, meter=6)
    m = s.meter

    def charge(cs, bars, high):
        s.add("log", drums("X.xX.x", bars * m, m), db=4)
        s.add("block", drums(".xx.xX", bars * m, m))
        s.add("gran", drums("X..X..", bars * m, m))
        s.add("war", drums("X.xX.x X.xXxx", bars * m, m))
        s.add("frame", drums("XxxXxx", bars * m, m), db=1)
        s.add("celli", figure(cs, "001012", "f", 36, m, stress=3), db=2)
        s.add("violas", figure(cs, "012321 210121", "f", 48, m, stress=3), db=1)
        s.add("violins", figure(cs, high, "f", 60, m, stress=3), db=2)
        s.add("basses", figure(cs, "0__0__", "f", 26, m))
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("swell", drums("X", 6, 6), s.now + (bars - 1) * m)

    def call():
        cs = chords("D5 D5 Eb/D D5", m)
        charge(cs, 4, "343434")
        s.add("clash", drums("X..... ......", 4 * m, m))
        s.add("gong", drums("X", m, m))
        s.add("horns", line("fff D4:1^ A4:5^> | ' D4:1^ A4:1^ D5:4^> | ' Eb4:1^ Bb4:5^> | ' A4:1^ D5:5^<"), db=5, lead=True)
        s.add("horns2", line("fff A3:1^ D4:5^> | ' A3:1^ D4:1^ A4:4^> | ' Bb3:1^ Eb4:5^> | ' D4:1^ A4:5^<"), db=4, lead=True)
        s.add("trombones", line("fff D3:6^ | D3:6^ | Eb3:6^ | D3:6^<"), db=3)
        s.add("timpani", line("ff D3:3 D3:3 | D3:3 D3:3 | Eb3:3 Eb3:3 | D3 D3 D3 D3 D3 D3"))
        s.now += 4 * m

    def ram(choir):
        cs = chords(CB, m)
        charge(cs, 8, "012343 432123")
        s.add("clash", drums("X..... ...... ...... ......", 8 * m, m))
        s.add("horns", line(LOUD_B), shift=-1, db=5, lead=True)
        s.add("trombones", line(LOUD_B), shift=-1, db=4, lead=True)
        if choir:
            s.add("women", line(LOUD_B), db=6, lead=True)
            s.add("trumpets", line(LOUD_B), db=0, lead=True)
            s.add("organ", pad(cs, "f", 4, 54, 7))
        else:
            s.add("trumpets", line("f _:3 A4 A4 A4 | F5:6^ | _:3 C5 C5 C5 | A5:6^ | _:3 D5 D5 D5 | F5:6^ | _:3 D5 D5 D5 | E5:6^<"))
            s.add("women", pad(cs, "f", 3, 72, 5))
        s.add("horns2", line(UNDER_B), db=1)
        s.add("timpani", line("ff D3:3 D3:3 | Bb2:3 Bb2:3 | C3:3 C3:3 | D3:3 D3:3 | G2:3 G2:3 | F2:3 F2:3 | Bb2:3 Bb2:3 | A2 A2 A2 A2 A2 A2"))
        s.now += 8 * m

    def flock():
        """All those who followed it."""
        cs = chords(CC, m)
        charge(cs, 8, "345654 345654")
        s.add("clash", drums("X..... ...... ...... ......", 8 * m, m))
        s.add("women", line(C), db=7, lead=True)
        s.add("violins", line(C), db=4, shift=1, lead=True)
        s.add("horns", line("fff _:12 | F4:1^ C5:5^> | _:18 | ' E4:1^ A4:5^> | D4:1^ A4:1^ D5:4^>"), db=5)
        s.add("horns2", line("f Bb3:6 | A3:6 | ' D4:6 | C4:6 | ' D4:6 | A3:6 | ' C#4:6 | D4:6"), db=3)
        s.add("trombones", pad(cs, "ff", 3, 50, 5, how="struck", join=False), db=1)
        s.add("bells", line("ff D4:12 _:12 | D4:12 _:6 D4:6"))
        s.add("timpani", line("ff G2:3 G2:3 | D3:3 D3:3 | Bb2:3 Bb2:3 | F2:3 F2:3 | G2:3 G2:3 | D3:3 D3:3 | A2:3 A2:3 | D3 D3 D3 D3 D3 D3"))
        s.now += 8 * m

    call()
    ram(0)
    flock()
    ram(1)
    call()
    flock()
    ram(1)
    s.ring(4, s.now / m)
    return s
