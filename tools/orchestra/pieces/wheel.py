"""Galgaliel, the Thousand Eyes. Rings of five, of three and of eight turn in a bar of seven, on glass and
metal and strings that are touched but not pressed. In the second half the bar has eleven beats, and it sees you."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf B4:4 E5:3 | F#5:4 C#5:3 | ' G5:4 E5:3 | D5:4 F5:3 | ' f G5:4 B4:3 | C5:4 Eb5:3 | ' F#5:3 E5 C#5 A#4:2 | B4:7>")
B = ("ff E5:6^ Bb4:5 | F5:6^ D5:5 | ' G5:6^ B4:5 | F5:6^ G#5:5 | ' fff A5:6^ E5:5 | F#5:6^ A#4:5 | ' C5:6^ Eb5:5 | B4:11^>")
CA = "E F#/E C/E Bb/E G/E Ab/E F#/E E"
CB = "E:6 Bb/E:5 Bb/E G/E C#/E A/E F#/E Ab/E E"
CC = "E F#/E C/E Bb/E"


def ring(notes, meter, bars):
    """As long as it is, and it does not care where the bar begins."""
    return " ".join("".join(notes[(b * meter + i) % len(notes)] for i in range(meter)) for b in range(bars))


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=208, meter=7)
    m = s.meter

    def rings(cs, bars, level, low):
        s.add("celeste", figure(cs, ring("02453", 7, 5), level, 66, m, how="struck", stress=7), db=2)
        s.add("crotales", figure(cs, ring("7_6", 7, 3), level, 60, m, how="struck", stress=7))
        s.add("harp", figure(cs, ring("0_2_4_3_", 7, 8), level, 52, m, how="struck", stress=7))
        s.add("violins.harm", pad(cs, "mf", 2, 90, 5), db=1)
        s.add("violas.harm", pad(cs, "mf", 1, 80), db=1)
        s.add("celli.harm", pad(cs, "mf", 1, 71), db=1)
        s.add("basses", line("mf " + " ".join(["E1:7"] * bars)) if low < 2 else figure(cs, "0__0_0_", "f", 28, m), db=1)
        if low:
            s.add("celli.pizz", figure(cs, ring("0_1_2_1_", 7, 8), "f", 40, m, stress=7), db=1)
            s.add("violas.pizz", figure(cs, ring("_2_1_3_", 7, 1), "mf", 52, m, stress=7))
            s.add("frame", drums("x.o.x.o.x.o.o. x.o.x.o.x.oxo.", bars * m, m))
            s.add("triangle", drums("o......", bars * m, m))
        if low > 1:
            s.add("celli", figure(cs, "0_0_0_1", "f", 40, m), db=2)
            s.add("violas", figure(cs, ring("0213", 7, 4), "f", 52, m, stress=7), db=1)
            s.add("gran", drums("X...X...X..... X...X...X...x.", bars * m, m))
            s.add("war", drums("x.x.x.x.x.x.xx", bars * m, m, 0.75))
            s.add("tuba", bass(cs, "f", 28))

    def bend(bars, deep):
        """Voices that never let go of a note, but bend it into the next."""
        s.add("women", line(("mf B4:7 A#4:7 C5:7 D5:7 B4:7 C5:7 C#5:7 B4:7" if bars == 8 else "mf B4:7 A#4:7 C5:7 D5:7")), db=-1)
        s.add("women", line(("mf G#4:7 F#4:7 G4:7 F4:7 G4:7 Ab4:7 A#4:7 G#4:7" if bars == 8 else "mf G#4:7 F#4:7 G4:7 F4:7")), db=-1)
        if deep:
            s.add("men", line("f E3:7 F#3:7 E3:7 D3:7 D3:7 Eb3:7 F#3:7 E3:7" if bars == 8 else "f E3:7 F#3:7 E3:7 D3:7"), db=3)

    def eyes(low, who):
        cs = chords(CA, m)
        rings(cs, 8, "mf", low)
        bend(8, low)
        for w, octave, db in who:
            s.add(w, line(A if low < 2 else A.replace("mf", "f", 1)), shift=octave, db=db, lead=True)
        if low > 1:
            s.add("horns", line("f E4:7^ | F#4:7^ | ' E4:7^ | D4:7^ | ' G4:7^ | Eb4:7^ | ' F#4:3^ E4:2 C#4:2 | E4:7^"), db=2)
            s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False))
            s.add("timpani", line("f " + " | ".join(["E3:4 E3:3"] * 8)))
            s.add("organ", pad(cs, "mf", 4, 60, 7))
        s.add("swell", drums("X", 7, 7), s.now + 7 * m)
        s.now += 8 * m

    def turn(low):
        cs = chords(CC, m)
        rings(cs, 4, "f", low)
        bend(4, 1)
        s.add("glock", figure(cs, ring("01243", 7, 5), "f", 72, m, how="struck", stress=7))
        s.add("horns", line("f _:2 B3:1^ E4:4^> | _:2 C#4:1^ F#4:4^> | ' _:2 C4:1^ G4:4^> | _:2 D4:1^ F4:4^<"), db=2, lead=True)
        s.add("gong", drums("X", 7, 7), db=-2)
        s.add("swell", drums("X", 7, 7), s.now + 3 * m)
        s.now += 4 * m

    cs = chords(CC, m)
    rings(cs, 4, "mp", 0)
    bend(4, 0)
    s.add("gong", drums("X", 7, 7), db=-4)
    s.now += 4 * m
    eyes(0, [("women", 0, 5), ("flute", 0, 3)])
    turn(1)
    eyes(1, [("violins", 0, 4), ("flute", 1, 3), ("women", 0, 3)])
    turn(2)
    eyes(2, [("violins", 1, 6), ("women", 0, 6), ("glock", 0, 6)])
    s.dial = [(0, 6), (28, 5), (84, 3), (112, 2), (168, 0)]
    s.ring(4, s.now / m)
    return s


def second():
    s = Score(bpm=330, meter=11)
    m = s.meter

    def storm(cs, bars, high):
        s.add("celeste", figure(cs, ring("54210", 11, 5), "f", 66, m, how="struck", stress=11), db=4)
        s.add("crotales", figure(cs, ring("6_7", 11, 3), "f", 60, m, how="struck", stress=11), db=2)
        s.add("violins", figure(cs, ring(high, 11, len(high)), "f", 60, m, stress=3), db=3)
        s.add("violas", figure(cs, ring("0213", 11, 4), "f", 52, m, stress=3), db=1)
        s.add("celli", figure(cs, "0_00_00_00_ 0_10_10_10_", "f", 40, m, stress=3), db=1)
        s.add("celli.pizz", figure(cs, "0__0__0__0_", "f", 40, m), db=1)
        s.add("basses", figure(cs, "0__0__0__0_", "f", 28, m))
        s.add("war", drums("X.xX.xX.xX. X.xX.xX.xXx", bars * m, m))
        s.add("gran", drums("X.....X..x.", bars * m, m), db=1)
        s.add("frame", drums("XoxXoxXoxXo", bars * m, m))
        s.add("anvil", drums("...x.....x.", bars * m, m, 0.8))
        s.add("tuba", bass(cs, "f", 28, "struck"))
        s.add("swell", drums("X", 11, 11), s.now + (bars - 1) * m)

    def open_():
        cs = chords("E Bb/E E Bb/E", m)
        storm(cs, 4, "765")
        s.add("clash", drums("X.......... ...........", 4 * m, m))
        s.add("gong", drums("X", m, m))
        s.add("horns", line("fff E4:3^ B4:8^> | ' E4:3^ Bb4:8^> | ' E4:3^ B4:3^ E5:5^> | ' D5:3^ Bb4:3^ F4:5^<"), db=3, lead=True)
        s.add("trombones", line("fff E3:11^ | F3:11^ | E3:11^ | F3:11^"), db=3)
        s.add("men", line("ff E3:11 F3:11 E3:11 F3:11"), db=3)
        s.add("women", pad(cs, "ff", 3, 72, 5))
        s.add("timpani", line("ff " + " | ".join(["E3:3 E3:3 E3:3 E3:2"] * 4)))
        s.now += 4 * m

    def see(last):
        cs = chords(CB, m)
        storm(cs, 8, "345" if not last else "7654")
        s.add("clash", drums("X.......... ........... ........... ...........", 8 * m, m))
        s.add("women", line(B), db=7, lead=True)
        s.add("horns", line(B), shift=-1, db=5, lead=True)
        s.add("trumpets", line(B), db=1 if last else -2, lead=True)
        s.add("men", line("ff E3:11 | F3:11 | G3:11 | F3:11 | ' E3:11 | F#3:11 | Ab3:11 | E3:11"), db=4)
        s.add("trombones", line("ff E3:11^ | F3:11^ | G3:11^ | F3:11^ | ' E3:11^ | F#3:11^ | Ab3:11^ | E3:11^"), db=2)
        s.add("horns2", line("f G#3:11 | D4:11 | ' D4:11 | C#4:11 | ' C#4:11 | C#4:11 | ' Eb4:11 | E4:11"), db=1)
        s.add("organ", pad(cs, "f", 4, 58, 7))
        if last:
            s.add("glock", line(B), db=9)
            s.add("bells", line("ff E4:11 | _:11 | G4:11 | _:11 | E4:11 | _:11 | C5:11 | E4:11"))
        s.add("timpani", line("ff " + " | ".join(["E3:3 E3:3 E3:3 E3:2"] * 7) + " | E3 E3 E3 E3 E3 E3 E3 E3 E3 E3:.5 E3:.5 E3:.5 E3:.5"))
        s.now += 8 * m

    open_()
    see(0)
    open_()
    see(1)
    s.ring(0, s.now / m)
    return s
