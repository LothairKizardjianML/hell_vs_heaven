"""Moloch, Lord of Hell. Eight horns call from the gate, and an army answers."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("f C4:2.5^ D4:.5 Eb4 | Eb4:1.5 C4:.5 Ab3:2 | ' F4:2.5^ G4:.5 Ab4 | G4:4<> | "
     "' G4:1.5^ Eb4:.5 C4:2 | Ab4:1.5 G4:.5 Eb4:2 | ' F4:2^ Db4 Ab3 | G3^ B3 D4:2<")
A2 = A.replace("f C4", "ff C4", 1)
B = ("ff C4:1.5^ Eb4:.5 Ab4:2 | G4:1.5 F4:.5 Eb4:2 | ' F4:1.5^ Ab4:.5 C5:2 | C5 Bb4:.5 Ab4:.5 G4:2 | "
     "' fff F4:1.5^ Ab4:.5 Db5:2 | C5:1.5 Ab4:.5 Eb4:2 | ' F4^ Ab4^ C5^ D5^ | B4:4^<")
# The second horns and the trumpets answer inside the long notes.
B2 = ("f Ab3:1.5 C4:.5 C4:2 | Bb3:2 Bb3:2 | ' Ab3:2 Ab4:2< | Eb4:2 Eb4:2 | "
      "' ff Db4:1.5 F4:.5 F4:2< | Eb4:2 C4:2 | ' D4:2 F4 Ab4 | G4:4<")
ANSWER = ("f _:2.5 C5:.25. C5:.25. Eb5 | _:2.5 Bb4:.25. Bb4:.25. G4 | _:2.5 Ab4:.25. Ab4:.25. C5 | _:2.5 G4:.25. G4:.25. Bb4 | "
          "_:2.5 Db5:.25. Db5:.25. F5 | _:2.5 C5:.25. C5:.25. Eb5 | ' D5^ F5^ Ab5^ Ab5^ | G5:4^<")
CA = "Cm Ab Fm G Cm Ab/C Db G"
CB = "Ab Eb/G Fm Cm/Eb Db Ab/C Dm7b5 G"
# High above, slower than all the others.
SKY = ("mf G5:4 | Ab5:2 C6:2 | ' C6:3 Bb5:.5 Ab5:.5 | B5:4 | ' f C6:2 Eb6:2 | Eb6:3 C6 | ' Db6:2 F6:2 | D6:2 B5:2")

# The same words, spat out, once it has lost half its life.
FAST = ("ff C4:1.25^ D4:.25 Eb4:.5 Eb4:.75 C4:.25 Ab3 | ' F4:1.25^ G4:.25 Ab4:.5 G4:2 | "
        "' G4:.75^ Eb4:.25 C4 Ab4:.75^ G4:.25 Eb4 | ' F4^ Db4:.5 Ab3:.5 G3:.5^ B3:.5^ D4:1<")
CF = "Cm:2 Ab:2 Fm:2 G:2 Cm:2 Ab/C:2 Db:2 G:2"

GALLOP = "0_00 0_00 0_00 0_10".replace(" ", "")
RUN = "0_00 1000 2_00 1000".replace(" ", "")
HIGH = "0121 0121 0121 0123".replace(" ", "")


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=74, meter=4)
    m = s.meter
    at = 0

    # The gate. Nothing yet but the dark, and a horn very far away.
    wake = chords("C5 C5 Db/C C5")
    s.add("basses.trem", pad(wake, "mp", 1, 28), at)
    s.add("celli.trem", pad(wake, "p", 2, 40, 7), at)
    s.add("men", pad(wake, "p", 3, 50, 5), at)
    s.add("gong", drums("X...............", 1), at, db=-3)
    s.add("gran", drums("X............... X............... X.........o..... X.....x...x.x.x.", 4 * m, level=0.85), at)
    s.add("horn", line("f G3:.5 C4:.5 G4:3> | ' G3:.5 C4:.5 Ab4 G4:2> | _:8"), at, far=0.8)
    s.add("horns", line("_:8 | f G3:.5 C4:.5 F4^ Db4:2> | ' ff G3:.5^ C4:.5^ G4:3^<"), at)
    s.add("timpani.cresc", line("f _:12 C3:4"), at, db=-2)
    s.add("swell", drums("X...", 4), at + 12)
    at += 4 * m

    # The horns say it once, over marching strings.
    ca = chords(CA)
    s.add("clash", drums("X", 4, level=0.7), at, db=-4)
    s.add("horns", line(A), at, lead=True)
    s.add("celli", figure(ca, GALLOP, "mf", 36), at)
    s.add("basses", figure(ca, GALLOP, "mf", 24), at)
    s.add("violas", figure(ca, "0_00", "mp", 48, meter=1), at)
    s.add("trombones", pad(ca, "mp", 3, 48, 5), at, db=-3)
    s.add("tuba", bass(ca, "mp", 29), at, db=-3)
    s.add("men", pad(ca, "mp", 3, 53, 5), at, db=-1)
    s.add("gran", drums("X.........x..... X.....x...x.....", 8 * m, level=0.85), at)
    s.add("war", drums("x.....x...o..... x.....x...o.o.o.", 8 * m, level=0.8), at)
    s.add("timpani", line("mf C3 _:2.5 G2:.5 | Ab2 _:3 | F2 _:2.5 F2:.5 | G2 _:2 G2:.5 G2:.5 | "
                          "C3 _:2.5 G2:.5 | C3 _:3 | Db3 _:3 | f G2 _ G2:.5 G2:.5 G2:.25 G2:.25 G2:.25 G2:.25"), at)
    s.add("swell", drums("X...", 4), at + 28)
    at += 8 * m

    # And again, with everybody.
    s.add("clash", drums("X", 4), at)
    s.add("gong", drums("X", 4, level=0.8), at, db=-3)
    s.add("horns", line(A2), at, lead=True)
    s.add("trombones", line(A2), at, shift=-1)
    s.add("horns2", pad(ca, "f", 3, 57, 5), at, db=-4)
    s.add("tuba", bass(ca, "f", 29), at)
    s.add("violins", line(SKY), at, db=0)
    s.add("violins", line(SKY), at, db=-3, shift=-1)
    s.add("violas", figure(ca, HIGH, "mf", 48), at)
    s.add("celli", figure(ca, RUN, "f", 36), at)
    s.add("basses", figure(ca, GALLOP, "f", 24), at)
    s.add("men", pad(ca, "f", 4, 54, 5), at)
    s.add("women", pad(ca, "mf", 3, 72, 5), at, db=-1)
    s.add("gran", drums("X.....x...x..... X.....x...x...x.", 8 * m), at)
    s.add("war", drums("X..x..X...x.x... X..x..X...x.xxxx", 8 * m), at)
    s.add("sticks", drums("..o...o...o...o. ..o...o...o.oooo", 8 * m, level=0.8), at)
    s.add("anvil", drums("....x.......x...", 8 * m, level=0.8), at)
    s.add("timpani", line("f C3 _:2.5 G2:.5 | Ab2 _:2.5 Ab2:.5 | F2 _:2.5 F2:.5 | G2 _:2 G2:.5 G2:.5 | "
                          "C3 _:2.5 G2:.5 | C3 _:2.5 C3:.5 | Db3 _:2.5 Db3:.5 | ff G2 G2 G2:.5 G2:.5 G2:.25 G2:.25 G2:.25 G2:.25"), at)
    s.add("swell", drums("X...", 4), at + 28)
    at += 8 * m

    # The horns climb. The choir opens its mouth.
    cb = chords(CB)
    grand(s, cb, at, 0)
    at += 8 * m

    # The army stops. One horn asks, one answers from the other side of the pit.
    call = chords("C5 Db/C C5 G")
    s.add("gong", drums("X", 4), at)
    s.add("gran", drums("X............... X............... X.......x....... X...x...x.x.xxxx", 4 * m), at)
    s.add("war", drums("X............... X............... X.......x....... x...x...x.x.xxxx", 4 * m, level=0.9), at)
    s.add("horns", line("ff G3:.5^ C4:.5^ G4:3^> | _:4 | ' G3:.5^ C4:.5^ Ab4^ G4:2> | ' fff G3:.5^ B3:.5^ D4^ G4:2^<"), at)
    s.add("horn", line("_:4 | f G3:.5 C4:.5 F4 Db4:2> | _:8"), at, far=0.8)
    s.add("basses.trem", pad(call, "mf", 1, 28), at)
    s.add("celli.trem", pad(call, "mf", 2, 43, 7), at)
    s.add("violins.trem", pad(call[2:], "mp", 3, 67, 5, ((0, 0.6), (1, 1.2))), at)
    s.add("men", pad(call, "mf", 3, 50, 5), at)
    s.add("trombones", pad(call[3:], "f", 3, 50, 5, ((0, 0.6), (1, 1.2))), at)
    s.add("timpani.cresc", line("ff _:12 G2:4"), at)
    s.add("swell", drums("X...", 4), at + 12)
    at += 4 * m

    # Everything that Hell has.
    grand(s, cb, at, 1)
    # Time bends before the last chord, and the round begins again.
    s.holds.append((at + 28, at + 32, 1.18))
    at += 8 * m
    s.ring(4, at / m)
    return s


def grand(s, cb, at, last):
    m = s.meter
    s.add("clash", drums("X............... ................ ................ ................", 8 * m), at)
    s.add("gong", drums("X", 4, level=0.9), at, db=-2)
    s.add("horns", line(B), at, db=1, lead=True)
    s.add("horns2", line(B2), at, db=0)
    s.add("trumpets", line(ANSWER), at, db=0)
    s.add("trombones", pad(cb, "ff", 3, 50, 5, how="struck", join=False), at)
    s.add("tuba", bass(cb, "ff", 29, how="struck"), at)
    s.add("violins", line(B), at, shift=1, db=1)
    if last:
        s.add("violins", line(B), at, shift=2, db=-3)
        s.add("women", line(B), at, shift=1, db=1)
        s.add("organ", pad(cb, "f", 4, 52, 7), at)
        s.add("organ", bass(cb, "f", 24), at)
        s.add("bells", line("f C4:4 | _:4 | C4:4 | _:4 | Db4:4 | _:4 | D4:4 | G4:4"), at)
    else:
        s.add("women", pad(cb, "f", 3, 72, 5), at)
    s.add("men", pad(cb, "ff", 4, 55, 5), at)
    s.add("violas", figure(cb, HIGH, "f", 48), at)
    s.add("celli", figure(cb, RUN, "f", 36), at)
    s.add("basses", figure(cb, GALLOP, "f", 24), at)
    s.add("gran", drums("X.....X...x..... X.....X...x.x.x.", 8 * m), at)
    s.add("war", drums("X..x..X..xX.x... X..x..X..xX.xxxx", 8 * m), at)
    s.add("sticks", drums("..o...o.o.o...o. ..o...o.o.o.oooo", 8 * m, level=0.9), at)
    s.add("anvil", drums("....X.......X...", 8 * m, level=0.85), at)
    s.add("timpani", line("ff Ab2 _:2.5 Ab2:.5 | G2 _:2.5 G2:.5 | F2 _:2.5 F2:.5 | Eb3 _:2.5 C3:.5 | Db3 _:2.5 Db3:.5 | "
                          "C3 _:2.5 C3:.5 | D3 D3 D3 D3 | G2 G2 G2:.5 G2:.5 G2:.25 G2:.25 G2:.25 G2:.25"), at)
    s.add("swell", drums("X...", 4), at + 28)


def second():
    """The gate is broken. Nobody marches any more, everybody runs."""
    s = Score(bpm=96, meter=4)
    m = s.meter

    def turn(at, again):
        cs = chords("C5 Db/C")
        s.add("gong", drums("X", 4), at)
        s.add("clash", drums("X", 4), at)
        s.add("horns", line("fff G3:.5^ C4:.5^ G4:1.5^ Ab4:.5 G4 | Db5:4^<>"), at, db=1, lead=True)
        s.add("trombones", line("ff C4:3^ C4^ | Db4:4^<>"), at, shift=-1)
        s.add("tuba", line("ff C2:4^ | Db2:4^"), at)
        s.add("trumpets", line("f _:2.5 C5:.25. C5:.25. Eb5 | F5:4^<"), at, db=-2)
        s.add("men", pad(cs, "ff", 4, 52, 5, ((0, 0.7), (1, 1.1))), at)
        s.add("violins.trem", pad(cs, "f", 3, 72, 5, ((0, 0.6), (1, 1.2))), at)
        s.add("celli", figure(cs, "001001001012", "f", 36), at)
        s.add("basses", figure(cs, "0__0__0__0__", "f", 24), at)
        s.add("gran", drums("X........... X.....X..X.X", 8), at)
        s.add("war", drums("X.....x..... X.....x..xxx", 8), at)
        s.add("timpani", line("ff C3 _:2 C3:.5 C3:.5 | Db3:.5 Db3:.5 Db3:.5 Db3:.5 G2:.25 G2:.25 G2:.25 G2:.25 G2:.5 G2:.5"), at)
        s.add("swell", drums("X...", 4), at + 4)

    def rush(at, high):
        cs = chords(CF, 2)
        s.add("clash", drums("X", 4), at)
        s.add("horns", line(FAST), at, db=1, lead=True)
        s.add("trombones", line(FAST), at, shift=-1)
        s.add("tuba", bass(cs, "ff", 29, how="struck"), at)
        s.add("horns2", pad(cs, "f", 3, 57, 5, how="struck", join=False), at, db=-3)
        s.add("men", pad(cs, "ff", 4, 54, 5, how="struck", join=False), at)
        s.add("violas", figure(cs, "012012012012", "f", 48), at)
        s.add("celli", figure(cs, "001001001012", "f", 36), at)
        s.add("basses", figure(cs, "0__0__0__0_0", "f", 24), at)
        s.add("gran", drums("X.....X..... X.....X..X..", 16), at)
        s.add("war", drums("X..x..X..x.x X..x..X.xxxx", 16), at)
        s.add("anvil", drums("...x.....x..", 16, level=0.8), at)
        s.add("timpani", line("ff C3 _ G2:.5 _:1.5 | F2 _ G2 G2:.5 G2:.5 | C3 _ C3 _ | Db3 _ G2:.5 G2:.5 G2:.5 G2:.5"), at)
        if high:
            s.add("women", pad(cs, "f", 3, 72, 5), at)
            s.add("violins", figure(cs, "343434343456", "f", 60), at, db=2)
            s.add("trumpets", line(FAST), at, db=-3)
            s.add("sticks", drums("..o..o..o.oo", 16, level=0.8), at)
        s.add("swell", drums("X...", 4), at + 12)

    def grand2(at, top):
        cs = chords(CB)
        s.add("clash", drums("X............... ................ ................ ................", 8 * m), at)
        s.add("gong", drums("X", 4), at, db=-2)
        s.add("horns", line(B), at, db=2, lead=True)
        s.add("horns2", line(B2), at)
        s.add("trombones", line(B), at, shift=-1)
        s.add("tuba", bass(cs, "ff", 29, how="struck"), at)
        s.add("trumpets", line(ANSWER), at)
        s.add("women", line(B), at, shift=1)
        s.add("men", pad(cs, "ff", 4, 55, 5), at)
        s.add("violins", figure(cs, "345432345432", "f", 60) if not top else line(B), at, db=2, shift=1 if top else 0)
        s.add("violas", figure(cs, "012012012123", "f", 48), at)
        s.add("celli", figure(cs, "001001001012", "f", 36), at)
        s.add("basses", figure(cs, "0__0__0__0_0", "f", 24), at)
        if top:
            s.add("organ", pad(cs, "f", 4, 52, 7), at)
            s.add("bells", line("f C4:4 | _:4 | C4:4 | _:4 | Db4:4 | _:4 | D4:4 | G4:4"), at)
        s.add("gran", drums("X.....X..x.. X.....X..x.X", 8 * m), at)
        s.add("war", drums("X..x..X.xx.x X..x..X.xxxx", 8 * m), at)
        s.add("sticks", drums("..o..o..o..o ..o..o..oooo", 8 * m, level=0.85), at)
        s.add("anvil", drums("...X.....X..", 8 * m, level=0.85), at)
        s.add("timpani", line("ff Ab2 _:2 Ab2:.5 Ab2:.5 | G2 _:2 G2 | F2 _:2 F2:.5 F2:.5 | Eb3 _:2 C3 | Db3 _:2 Db3:.5 Db3:.5 | "
                              "C3 _:2 C3 | D3 D3 D3 D3 | G2 G2 G2:.5 G2:.5 G2:.25 G2:.25 G2:.25 G2:.25"), at)
        s.add("swell", drums("X...", 4), at + 28)

    turn(0, 0)
    rush(2 * m, 0)
    rush(6 * m, 1)
    grand2(10 * m, 0)
    turn(18 * m, 1)
    grand2(20 * m, 1)
    s.ring(2, 28)
    return s
