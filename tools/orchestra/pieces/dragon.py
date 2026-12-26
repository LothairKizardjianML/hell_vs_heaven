"""Vharok, the Buried Flame. It has slept under Hell for longer than there has been one. Trombones, a tuba and
men, as slow as something that size can move. In the second half it burns, and the horns stand in the fire."""

from score import Score, bass, chords, drums, figure, lift, line, pad

A = ("f B2:2^ F#3 | G3:2 D3 | ' E3:1.5^ C#3:.5 A2 | C3:3<> | ' ff B2^ E3 G3 | G3:1.5 E3:.5 C3 | ' C#3^ F#3 A#3 | F#3:3^<")
B = ("ff D4:2^ F#4 | A4:2 F#4 | ' Bb4:1.5^ A4:.5 G4 | B4:2 G4 | ' fff C5:1.5^ B4:.5 G4 | A4 C5 E5< | ' C#5:2^ A#4 | F#4:3^<")
UNDER = ("f F#3:2 D3 | F#3:2 A3 | ' D3:2 G3 | G3:2 E3 | ' E3:2 C4 | E3:2 A3 | ' F#3:2 C#4 | A#3:3<")
CA, CB = "Bm Gm/Bb A F/A Em/G C F# F#", "Bm D/A Gm Em/G C Am F# F#"
WING = "_:1.5 F#4:.25. G4:.25. F#4:1^"


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=50, meter=3)
    m = s.meter
    heave = ((0, 0.65), (0.5, 1.12), (1, 0.65))

    def depth(cs, bars, awake):
        """The mountain on top of it."""
        s.add("basses", bass(cs, "f", 24, shape=heave), db=1)
        s.add("contrabassoon", bass(cs, "f", 24, shape=heave), db=2)
        s.add("celli.trem", pad(cs, "mf", 2, 43, 7, heave))
        s.add("men", pad(cs, "mf", 3, 48, 5, heave), db=1)
        # Wings, unfolding once a bar.
        s.add("gran", drums("X.....o..... X.....o...x.", bars * m, m), db=2)
        s.add("war", drums("X........... X.......x.xx", bars * m, m, 0.85))
        if awake:
            s.add("celli", figure(cs, "001001001001", "f", 36, m))
            s.add("basses", figure(cs, "0__0__0__0_0", "f", 24, m))
            s.add("violas", figure(cs, "012012012012", "mf", 48, m))
            s.add("war", drums("....x...x.xx", bars * m, m, 0.8))
            s.add("anvil", drums("....x.......", bars * m, m, 0.8))
        s.add("swell", drums("X", 3, 3), s.now + (bars - 1) * m)

    # It breathes in.
    s.add("gong", drums("X..", m, m))
    s.add("gran", drums("X..... ......", 2 * m, m), db=2)
    s.add("contrabassoon", line("f B0:3<> | B0:3<>"), db=3)
    s.add("basses.trem", line("f B1:3<> | B1:3<"), db=2)
    s.add("tuba", line("f B1:3<> | ' C2:3<"), db=2)
    s.add("men", line("f F#3:3<> | ' G3:3<"), db=2)
    s.add("horn", line("f _:1 F#3:.5 B3:.5 F#4:1> | _:1 F#3:.5 B3:.5 G4:1>"), far=0.8)
    s.add("timpani.roll", line("mf _:3 | B2:3"), db=-2)
    s.now += 2 * m

    def deep(step):
        cs = chords(CA, m)
        depth(cs, 8, step)
        s.add("clash", drums("X", m, m), db=-3 if not step else 0)
        s.add("trombones", line(A), db=6, lead=True)
        s.add("tuba", line(A), db=4, shift=-1, lead=True)
        s.add("horns", line(A), db=0 if not step else 3, lead=True)
        if step:
            s.add("men", line(A), shift=1, db=4, lead=True)
            s.add("violins", pad(cs, "mf", 3, 66, 5, heave))
            s.add("women", pad(cs, "mf", 3, 71, 5, heave))
            s.add("horns2", line("f " + " | ' ".join(["_:3 | " + WING, "_:3 | _:1.5 A4:.25. Bb4:.25. A4:1^", "_:3 | _:1.5 G4:.25. A4:.25. G4:1^",
                                                       "_:3 | A#4:.5^ C#5:.5^ F#5:2^<"])), db=1)
        s.add("timpani", line("f B2 _:1.5 B2:.5 | Bb2 _:2 | A2 _:1.5 A2:.5 | A2 _:2 | G2 _:1.5 G2:.5 | C3 _:2 | F#2 _:1.5 F#2:.5 | F#2 F#2:.5 F#2:.5 F#2:.25 F#2:.25 F#2:.25 F#2:.25"))
        s.now += 8 * m

    deep(0)
    deep(1)

    # It opens one eye.
    cs = chords(CB, m)
    depth(cs, 8, 1)
    s.add("gong", drums("X", m, m))
    s.add("clash", drums("X........... ............ ............ ............", 8 * m, m))
    s.add("horns", line(B), db=4, lead=True)
    s.add("violins", line(B), shift=1, db=3, lead=True)
    s.add("horns2", line(UNDER), db=1)
    s.add("trombones", line(UNDER), db=3)
    s.add("tuba", bass(cs, "ff", 28, "struck"), db=1)
    s.add("men", pad(cs, "ff", 4, 54, 5))
    s.add("women", line(B), shift=1, db=2, lead=True)
    s.add("organ", pad(cs, "f", 4, 54, 7))
    s.add("timpani", line("ff B2 _:1.5 B2:.5 | A2 _:1.5 A2:.5 | G2 _:1.5 G2:.5 | G2 _ G2 | C3 _:1.5 C3:.5 | A2 _ A2 | F#2 _:1.5 F#2:.5 | F#2 F#2:.5 F#2:.5 F#2:.25 F#2:.25 F#2:.25 F#2:.25"))
    s.now += 8 * m
    s.dial = [(0, 4), (6, 3), (30, 1), (54, 0)]
    s.ring(2, s.now / m)
    return s


def second():
    s = Score(bpm=66, meter=3)
    m = s.meter

    def burn(cs, bars, high):
        s.add("violins", figure(cs, high, "f", 60, m), db=2)
        s.add("violas", figure(cs, "012321012321", "f", 49, m), db=1)
        s.add("celli", figure(cs, "001001001012", "f", 36, m), db=1)
        s.add("basses", figure(cs, "0__0__0__0_0", "f", 25, m))
        s.add("gran", drums("X.....X..... X.....X..x.x", bars * m, m), db=1)
        s.add("war", drums("X..x..X.x.xx X..x.xX.xxxx", bars * m, m))
        s.add("sticks", drums("..o..o..o.oo", bars * m, m, 0.85))
        s.add("anvil", drums("....x...x...", bars * m, m, 0.9))
        s.add("men", pad(cs, "ff", 4, 53, 5))
        s.add("swell", drums("X", 3, 3), s.now + (bars - 1) * m)

    def roar():
        cs = chords("C#5 D/C#", m)
        burn(cs, 2, "345654345654")
        s.add("gong", drums("X", m, m), db=2)
        s.add("clash", drums("X..... X.....", 2 * m, m))
        s.add("horns", line("fff G#3:.5^ C#4:.5^ G#4:2^> | ' G#3:.5^ C#4:.5^ A4:2^<"), db=4, lead=True)
        s.add("trombones", line("fff C#3:3^> | ' D3:3^<"), db=4)
        s.add("tuba", line("fff C#2:3^> | ' D2:3^<"), db=4)
        s.add("trumpets", line("ff _:1.5 G#4:.25. G#4:.25. C#5:1^ | _:1 A4:.5^ D5:.5^ F#5:1^<"), db=1, lead=True)
        s.add("timpani", line("ff C#3:.5 C#3:.5 C#3:.5 C#3:.5 C#3:.5 C#3:.5 | D3 D3 C#3:.25 C#3:.25 C#3:.25 C#3:.25"))
        s.now += 2 * m

    def ash():
        """The tune of the deep, with the whole orchestra on its back."""
        cs = lift(chords(CA, m), 2)
        burn(cs, 8, "012321012343")
        s.add("clash", drums("X........... ............ ............ ............", 8 * m, m))
        s.add("trombones", line(A), up=2, db=6, lead=True)
        s.add("horns", line(A), up=14, db=4, lead=True)
        s.add("tuba", line(A), up=-10, db=3, lead=True)
        s.add("women", line("f G#4:3 | A4:3 | ' B4:3 | D5:3 | ' C#5:3 | D5:3 | ' D#5:3 | G#5:3<"), db=2)
        s.add("trumpets", line("f _:2 C#5:.25. C#5:.25. C#5:.5 | D5:3^ | _:2 B4:.25. B4:.25. B4:.5 | D5:3^ | _:2 C#5:.25. C#5:.25. C#5:.5 | D5:3^ | "
                               "_:2 D#5:.25. D#5:.25. D#5:.5 | G#5:3^<"))
        s.add("timpani", line("ff C#3 _ C#3:.5 C#3:.5 | C3 _ C3 | B2 _ B2:.5 B2:.5 | B2 _ B2 | A2 _ A2:.5 A2:.5 | D3 _ D3 | G#2 _ G#2:.5 G#2:.5 | "
                              "G#2 G#2 G#2:.25 G#2:.25 G#2:.25 G#2:.25"))
        s.now += 8 * m

    def fire(last):
        cs = lift(chords(CB, m), 2)
        burn(cs, 8, "345654345654")
        s.add("gong", drums("X", m, m))
        s.add("clash", drums("X........... ............ ............ ............", 8 * m, m))
        s.add("horns", line(B), up=2, db=5, lead=True)
        s.add("trombones", line(B), up=-10, db=3, lead=True)
        s.add("women", line(B.replace("E5<", "E4<")), up=14, db=3, lead=True)
        if last:
            s.add("violins", line(B), up=14, db=3, lead=True)
            s.add("bells", line("ff C#4:3 | _:3 | A4:3 | _:3 | D4:3 | _:3 | G#4:3 | _:3"))
        s.add("horns2", line(UNDER), up=2, db=2)
        s.add("tuba", bass(cs, "ff", 28, "struck"), db=2)
        s.add("organ", pad(cs, "f", 4, 54, 7))
        s.add("trumpets", line("f _:2 G#4:.25. G#4:.25. C#5:.5 | E5:3^ | _:2 D5:.25. D5:.25. F5:.5 | F#5:3^ | _:2 F#5:.25. F#5:.25. A5:.5 | F#5:3^ | "
                               "' D#5:2^ G#5 | C5:3^<"))
        s.add("timpani", line("ff C#3 _ C#3:.5 C#3:.5 | B2 _ B2 | A2 _ A2:.5 A2:.5 | A2 _ A2 | D3 _ D3:.5 D3:.5 | B2 _ B2 | G#2 _ G#2:.5 G#2:.5 | "
                              "G#2 G#2 G#2:.25 G#2:.25 G#2:.25 G#2:.25"))
        s.now += 8 * m

    roar()
    ash()
    fire(0)
    roar()
    fire(1)
    s.ring(2, s.now / m)
    return s
