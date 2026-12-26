"""Four title themes, to choose one from. Each says what it is within ten seconds.

`throne`  a fifth that climbs, three times, on eight horns, over strings that never stop
`requiem` monks in the dark, answered by a choir, and then by the organ and all the brass
`realms`  Hell has a tune, Heaven has a tune, and at the end they turn out to be one piece
`elegy`   a slow waltz for harp, voices and one horn, that breaks open once and closes again
"""

from score import Score, bass, chords, drums, figure, lift, line, pad

GROW = ((0, 0.7), (1, 1.15))
SWELL = ((0, 0.8), (0.5, 1.08), (1, 0.8))


def write(kind):
    return dict(throne=throne, requiem=requiem, realms=realms, elegy=elegy)[kind]()


def throne():
    s = Score(bpm=72, meter=4)
    m = s.meter
    A = "D4:2^ A4:2 | G4:1.5 F4:.5 E4:2 | ' F4:2^ C5:2 | Bb4:1.5 A4:.5 G4:2 | ' A4:2^ D5:2 | C5:1.5 Bb4:.5 F4:2 | "
    ASK, END = A + "' G4 A4 Bb4 G4 | A4:4<", A + "' Bb4 G4 A4 C#5 | D5:4>"
    B = ("F5:3 E5:.5 D5:.5 | C5:3 D5 | ' D5:2 F5:2 | E5:4<> | ' F5:3 G5 | A5:2 F5:2 | ' G5:2 D5 E5 | E5:2 C#5:2<")
    ca = chords("Dm C F Gm Dm/F Bb Gm Asus4:2 A:2")
    ce = chords("Dm C F Gm Dm/F Bb Gm:2 A:2 Dm")
    cb = chords("Bb F/A Gm C Bb Dm Gm A")
    ABOVE = "A5:4 | G5:4 | A5:4 | Bb5:4 | ' A5:4 | F5:4 | G5:2 E5:2 | F5:4"
    UNDER = "f D4:4 | E4:2 C4:2 | ' C4:4 | D4:4 | ' F4:4 | D4:4 | ' D4:2 C#4:2 | D4:4"

    def drive(cs, bars, level, full):
        s.add("celli", figure(cs, "0__00_0_0__00_1_ 0__00_0_0_0_1_2_", level, 36), db=1)
        s.add("basses", figure(cs, "0__00_0_0__00_0_", level, 26))
        if full:
            s.add("violas", figure(cs, "0121012101210123", level, 50), db=1)
            s.add("gran", drums("X.......X..x.... X.......X..x..x.", bars * m))
            s.add("war", drums("X..x..x.X..x..x. X..x..x.X.x.xxxx", bars * m, level=0.9), db=3)
            s.add("tuba", bass(cs, "f", 29))
        else:
            s.add("violas", figure(cs, "0_0_0_0_0_0_0_1_", level, 50))
            s.add("gran", drums("X............... x.........x.....", bars * m, level=0.9))

    # The fifth, out of nothing.
    cs = chords("Dm Dm Bb F")
    s.add("gong", drums("X", m))
    s.add("gran", drums("X............... X............... X.......x....... X...x...x.x.xxxx", 4 * m))
    s.add("contrabassoon", line("f D2:8 | Bb1:4 | F1:4"))
    s.add("basses", line("f D2:8 | Bb1:4 | F2:4"))
    s.add("men", line("mf D3:4< | D3:4> | ' D3:4 | C3:4<"))
    s.add("men", line("mf A3:4< | A3:4> | ' Bb3:4 | A3:4<"))
    s.add("horns", line("ff _:2 D4:2^ | A4:4> | ' _:2 F4:2^ | C5:4<"), db=2, lead=True)
    s.add("violins.trem", pad(cs, "mp", 3, 67, 5, GROW))
    s.add("celli", [n for n in figure(cs, "0__00_0_0__00_1_", "mf", 36) if n.beat >= 8])
    s.add("swell", drums("X", 4), 3 * m)
    s.now += 4 * m

    s.add("horns", line("ff " + ASK), db=3, lead=True)
    drive(ca, 8, "f", 0)
    s.add("trombones", pad(ca, "mf", 3, 50, 5))
    s.add("violins", pad(ca, "mf", 3, 67, 5, SWELL))
    s.add("timpani", line("f D3:4 | C3:4 | F2:4 | G2:4 | F2:4 | Bb2:4 | G2:4 | A2:2 A2:.5 A2:.5 A2:.5 A2:.5"))
    s.add("swell", drums("X", 4), s.now + 7 * m)
    s.now += 8 * m

    s.add("clash", drums("X", m))
    s.add("horns", line("ff " + END), db=3, lead=True)
    s.add("violins", line("ff " + END), db=3, shift=1, lead=True)
    s.add("trombones", line("ff " + END), db=0, shift=-1, lead=True)
    drive(ce, 8, "f", 1)
    s.add("women", line("f " + ABOVE), db=1)
    s.add("men", pad(ce, "f", 3, 54, 5))
    s.add("trumpets", line("f _:4 | _:2.5 G4:.5. C5:.5. E5:.5. | ' F5:4^> | _:2.5 G4:.5. Bb4:.5. D5:.5. | ' F5:4^> | _:4 | _:4 | "
                           "_ A4:.5. A4:.5. D5:2^>"))
    s.add("timpani", line("ff D3 _:2 D3 | C3 _:2 C3 | F2 _:2 F2 | G2 _:2 G2 | F2 _:2 F2 | Bb2 _:2 Bb2 | G2 G2 A2 A2 | D3:4"))
    s.now += 8 * m

    # What was lost.
    s.add("women", line("mf " + B), db=6, lead=True)
    s.add("violins", line("mf " + B), db=1, lead=True)
    s.add("horn", line("mf D4:4 | F4:4 | ' Bb3:4 | C4:4 | ' D4:4 | F4:2 A4:2 | ' G4:4 | E4:4<"), db=0)
    s.add("harp", figure(cb, "0_2_4_3_5_4_3_2_", "mf", 41), db=2)
    s.add("violas", pad(cb, "mp", 2, 57, 6))
    s.add("celli", bass(cb, "mf", 36))
    s.add("basses", bass(cb, "mf", 26))
    s.add("men", pad(chords("Bb F/A Gm C Bb Dm Gm A"), "mp", 3, 53, 5))
    s.add("gran", drums("x............... ................", 8 * m))
    grow = [c for c in cb if c.at >= 4 * m]
    s.add("violins.trem", pad(grow, "mf", 2, 70, 5, GROW))
    s.add("war", drums("................ ................ ................ ................ x.....x.....x... x.....x.....x... "
                       "x...x...x...x... x.x.x.x.xxxxXXXX", 8 * m, level=0.85))
    s.add("trombones", pad(cb[6:], "f", 3, 50, 5, GROW))
    s.add("swell", drums("X", 4), s.now + 7 * m)
    s.holds.append((s.now + 7 * m + 1, s.now + 8 * m, 1.35))
    s.now += 8 * m

    def crown(tune, cs, bars, above, under, timp):
        s.add("clash", drums("X............... ................ X............... ................", bars * m), db=4)
        s.add("gong", drums("X", m))
        s.add("horns", line("fff " + tune), db=4, lead=True)
        s.add("trombones", line("fff " + tune), db=1, shift=-1, lead=True)
        s.add("trumpets", line("ff " + tune), db=0, lead=True)
        s.add("women", line("ff " + above), db=4)
        s.add("horns2", line(under))
        s.add("violins", figure(cs, "0123456543210123", "f", 60), db=4)
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("organ", pad(cs, "f", 4, 54, 7))
        s.add("anvil", drums("....x.......x...", bars * m, level=0.9), db=4)
        s.add("timpani", line(timp), db=3)
        drive(cs, bars, "ff", 1)
        s.now += bars * m

    crown(END, ce, 8, ABOVE, UNDER,
          "ff D3 _:2 D3 | C3 _:2 C3 | F2 _:2 F2 | G2 _:2 G2 | F2 _:2 F2 | Bb2 _:2 Bb2 | G2 G2 A2 A2 | D3 _ D3:.5 D3:.5 D3:.5 D3:.5")
    # Once more the last step, and it holds it.
    s.holds.append((s.now + 2 * m, s.now + 3 * m, 1.4))
    crown("A4:2^ D5:2 | C5:1.5^ Bb4:.5 F4:2 | ' Bb4^ G4^ A4^ C#5^ | D5:4^>", chords("Dm/F Bb Gm:2 A:2 Dm"), 4,
          "A5:4 | Bb5:4 | ' G5:2 E5:2 | A5:4>", "f F4:4 | D4:4 | ' D4:2 C#4:2 | D4:4>", "ff F2 _:2 F2 | Bb2 _:2 Bb2 | G2 G2 A2 A2 | D3:4")

    s.add("gong", drums("X", m))
    s.add("basses", line("f D2:16>"))
    s.add("celli", line("mf D3:16>"))
    s.add("men", line("mf A3:8> | ' A3:8>"))
    s.add("men", line("mf D3:8> | ' D3:8>"))
    s.add("violins.harm", line("mp A5:8<> | D6:8<>"))
    s.add("horn", line("mf _:4 | _:2 D4:2 | A4:4> | _:4"), far=0.7)
    s.add("bells", line("mf D4:8 | D4:8"))
    s.now += 4 * m
    s.dial = [(0, 2), (16, 1), (48, 0), (80, 3), (112, 0), (160, 4), (176, 3)]
    s.ring(0, s.now / m)
    return s


def requiem():
    s = Score(bpm=66, meter=4)
    m = s.meter
    A = ("A3:2 B3 C4 | B3:2 A3:2 | ' C4 D4 E4:2 | D4 C4 B3:2 | ' E4:2 F4 E4 | D4:2 C4:2 | ' B3 C4 D4 B3 | A3:4>")
    B = ("E5:3 D5 | C5:2 B4:2 | ' F5:3 E5 | D5:2 C5:2 | ' A5:3 G5 | F5:2 E5:2 | ' D5 E5 F5 D5 | E5:4<")
    ABOVE = "E5:4 | G5:2 E5:2 | ' G5:4 | B5:4 | ' A5:4 | F5:2 A5:2 | ' G#5:4 | A5:4>"
    ca = chords("Am Em:2 Am:2 C G Am/C Bb:2 F:2 E Am")
    cb = chords("Am F:2 E:2 Dm G:2 C:2 F Dm:2 Am:2 Bb Esus4:2 E:2")

    def toll(bars, text, level="f"):
        s.add("bells", line(f"{level} " + text), db=8)

    # A bell, and a floor of stone.
    s.add("bells", line("f A4:4 | A4:4"), db=9)
    s.add("gran", drums("X............... X.......x.......", 2 * m))
    s.add("basses", line("mf A1:8<"))
    s.add("celli.trem", line("mp A2:8<"))
    s.now += 2 * m

    # Monks.
    s.add("men", line("f " + A), db=8, lead=True)
    s.add("men", line("f " + A), shift=-1, db=5, lead=True)
    s.add("basses", line("mp A1:16 | ' A1:16"))
    s.add("celli", line("p A2:16 | ' A2:16"))
    s.add("gran", drums("X............... ........x.......", 8 * m, level=0.8))
    toll(8, "A4:8 | A4:8 | A4:8 | A4:8", "mf")
    s.now += 8 * m

    # Somebody answers.
    s.add("women", line("mf " + B), db=6, lead=True)
    s.add("horn", line("mf C4:4 | A3:2 G#3:2 | ' A3:4 | B3:2 C4:2 | ' C4:4 | A3:2 C4:2 | ' D4:4 | B3:4<"))
    s.add("men", pad(cb, "mp", 3, 52, 5, SWELL))
    s.add("violins", pad(cb, "mp", 3, 67, 5, SWELL))
    s.add("violas", pad(cb, "mp", 2, 57, 6))
    s.add("celli", bass(cb, "mf", 36))
    s.add("basses", bass(cb, "mf", 26))
    s.add("harp", figure(cb, "0_2_4_3_", "mf", 40), db=1)
    s.add("gran", drums("X............... ................", 8 * m, level=0.8))
    s.add("swell", drums("X", 4), s.now + 7 * m)
    s.now += 8 * m

    def procession(level, crown):
        """The monks have reached the gate, and there are thousands of them."""
        loud = "fff " if crown else "ff "
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("men", line("ff " + A), db=8, lead=True)
        s.add("men", line("ff " + A), shift=-1, db=5)
        s.add("horns", line(loud + A), db=5, lead=True)
        s.add("trombones", line(loud + A), db=2, shift=-1, lead=True)
        s.add("women", line("ff " + ABOVE), db=4 if crown else 2)
        s.add("tuba", bass(ca, level, 29))
        s.add("basses", figure(ca, "0__00_0_0__00_0_", level, 26))
        s.add("celli", figure(ca, "0__00_0_0__00_1_", level, 36), db=1)
        s.add("violas", figure(ca, "0121012101210123", level, 48))
        s.add("gran", drums("X.......X....... X.......X...x...", 8 * m))
        s.add("war", drums("X.....x.X.....xx X.....x.X.x.xxxx", 8 * m, level=0.9), db=3)
        s.add("timpani", line("ff A2:2 A2:2 | E3:2 A2:2 | C3:2 C3:2 | G2:2 G2:2 | C3:2 C3:2 | Bb2:2 F2:2 | E3 E3 E3 E3 | A2:2 A2:.5 A2:.5 A2:.5 A2:.5"), db=4)
        toll(8, "A4:8 | E4:4 D4:4 | A4:4 F4:4 | E4:4 A4:4")
        if crown:
            s.add("organ", pad(ca, "ff", 4, 55, 7), db=2)
            s.add("violins", line("ff " + ABOVE), db=4, shift=0)
            s.add("violins", figure(ca, "0123432101234321", "f", 67), db=3)
            s.add("trumpets", line("ff " + A), db=2, shift=1, lead=True)
        else:
            s.add("violins", figure(ca, "0_1_2_1_0_1_2_3_", "f", 60), db=1)
        s.now += 8 * m

    procession("f", 0)

    # The answer again, from everybody who can sing.
    s.add("clash", drums("X", m))
    s.add("gong", drums("X", m))
    s.add("women", line("ff " + B), db=7, lead=True)
    s.add("violins", line("ff " + B), db=4, lead=True)
    s.add("violins", line("ff " + B), db=2, shift=1, lead=True)
    s.add("horns", line("ff E4:4^ | C4:2 B3:2 | ' F4:4^ | D4:2 E4:2 | ' A4:4^ | F4:2 E4:2 | ' F4:4^ | E4:4^<"), db=2)
    s.add("trombones", pad(cb, "f", 3, 50, 5))
    s.add("tuba", bass(cb, "f", 29))
    s.add("organ", pad(cb, "f", 4, 54, 7), db=1)
    s.add("men", pad(cb, "ff", 4, 54, 5))
    s.add("violas", figure(cb, "0_1_2_1_0_1_2_1_", "f", 48))
    s.add("celli", bass(cb, "f", 36))
    s.add("basses", bass(cb, "f", 26))
    s.add("harp", figure(cb, "0123454323454321", "f", 40), db=3)
    s.add("gran", drums("X............... X.......x.......", 8 * m))
    s.add("timpani", line("f A2:4 | F2:2 E3:2 | D3:4 | G2:2 C3:2 | F2:4 | D3:2 A2:2 | Bb2:4 | E3:2 E3:.5 E3:.5 E3:.5 E3:.5"))
    s.add("war", drums("x.xxx.xxX.X.XXXX", 4), s.now + 7 * m)
    s.add("swell", drums("X", 4), s.now + 7 * m)
    s.holds.append((s.now + 7 * m + 1, s.now + 8 * m, 1.4))
    s.now += 8 * m

    s.add("gong", drums("X", m))
    s.holds.append((s.now + 6 * m + 2, s.now + 7 * m, 1.3))
    procession("ff", 1)

    s.add("bells", line("f A4:4 | A4:4"), db=9)
    s.add("gong", drums("X", m))
    s.add("men", line("mf A3:8>"))
    s.add("men", line("mf A2:8>"))
    s.add("basses", line("mf A1:8>"))
    s.add("celli", line("mf A2:8>"))
    s.now += 2 * m
    s.dial = [(0, 5), (8, 5), (40, 4), (72, 0), (136, 0), (168, 4)]
    s.ring(0, s.now / m)
    return s


def realms():
    s = Score(bpm=72, meter=4)
    m = s.meter
    HELL = ("D4:1.5^ D4:.5 F4 A4 | Bb4:2^ F4:2 | ' C4:1.5^ C4:.5 F4 A4 | G4:3^ E4 | ' G4:1.5^ G4:.5 Bb4 D5 | D5:2^ A4:2 | "
            "' Bb4:1.5^ A4:.5 G4:2 | A4:4^<")
    HEAVEN = "A5:3 F5 | D5:3 F5 | ' F5:2 A5:2 | G5:4<> | ' Bb5:3 A5 | F5:3 D5 | ' D5:2 G5:2 | E5:4<"
    dark = chords("Dm Bb F C/E Gm Dm/F Gm/Bb A")
    light = chords("F Bb Dm C Gm Bb Gm C")

    def forge(cs, bars, level):
        s.add("celli", figure(cs, "0_00_0_00_00_0_1", level, 36), db=1)
        s.add("basses", figure(cs, "0_0__0_0_0__0_0_", level, 26))
        s.add("gran", drums("X.....x.X....... X.....x.X...x...", bars * m))
        s.add("war", drums("X..xX..x..x.X.xx X..xX..x..xxX.xx", bars * m, level=0.9))
        s.add("anvil", drums("....x.......x...", bars * m, level=0.9), db=3)
        s.add("tuba", bass(cs, level, 29, "struck"))

    # Hell opens first.
    cs = chords("Dm Dm")
    forge(cs, 2, "f")
    s.add("gong", drums("X", m))
    s.add("trombones", line("fff D3:4^> | ' D3:2^ C3:2^"), db=3)
    s.add("men", line("ff D3:4^> | ' D3:2^ C3:2^"), db=4)
    s.add("swell", drums("X", 4), m)
    s.now += 2 * m

    s.add("clash", drums("X", m))
    s.add("horns", line("ff " + HELL), db=4, lead=True)
    s.add("trombones", line("ff " + HELL), db=3, shift=-1, lead=True)
    forge(dark, 8, "f")
    s.add("violas", figure(dark, "0_00_0_00_00_0_1", "f", 48))
    s.add("men", pad(dark, "ff", 4, 52, 5, how="struck", join=False), db=2)
    s.add("violins.trem", pad(dark, "f", 3, 65, 5, GROW))
    s.add("timpani", line("ff D3 _:2 D3 | Bb2 _:2 Bb2 | F2 _:2 F2 | E3 _:2 E3 | G2 _:2 G2 | F2 _:2 F2 | Bb2 _:2 Bb2 | A2 A2 A2:.5 A2:.5 A2:.5 A2:.5"))
    s.holds.append((s.now + 7 * m + 2, s.now + 8 * m, 1.3))
    s.now += 8 * m

    # And far above it.
    s.add("women", line("mf " + HEAVEN), db=7, lead=True)
    s.add("violins", line("mf " + HEAVEN), db=1, lead=True)
    s.add("horn", line("mf C4:4 | D4:4 | ' F4:4 | E4:4 | ' D4:4 | F4:4 | ' Bb3:2 D4:2 | C4:4<"), db=1)
    s.add("harp", figure(light, "0123454323454321", "mf", 41), db=3)
    s.add("celeste", figure(light, "0___2___3___2___", "mf", 72), db=2)
    s.add("violins.harm", pad(light, "p", 1, 86))
    s.add("violas", pad(light, "mf", 2, 58, 6, SWELL))
    s.add("celli", bass(light, "mf", 36, shape=SWELL))
    s.add("basses", bass(light, "mp", 26))
    s.add("violins", pad(light, "mp", 2, 66, 5, SWELL))
    s.now += 8 * m

    # They have seen each other.
    cs = chords("Dm Bb Gm A")
    forge(cs, 4, "f")
    s.add("horns", line("ff D4:1.5^ D4:.5 F4 A4 | _:4 | ' G4:1.5^ G4:.5 Bb4 D5 | E5:4^<"), db=4, lead=True)
    s.add("trombones", line("ff D3:1.5^ D3:.5 F3 A3 | _:4 | ' G3:1.5^ G3:.5 Bb3 D4 | C#4:4^<"), db=2, lead=True)
    s.add("women", line("ff _:4 | D5:3 F5 | _:4 | ' A5:4<"), db=6, lead=True)
    s.add("violins", line("ff _:4 | D5:3 F5 | _:4 | ' A5:4<"), db=4, shift=0, lead=True)
    s.add("violas", figure(cs, "0121012101210123", "f", 48))
    s.add("violins.trem", pad(cs, "f", 3, 66, 5, GROW))
    s.add("trumpets", line("ff _:12 | A4:.5. A4:.5. A4:.5. A4:.5. C#5:2^<"))
    s.add("timpani", line("ff D3 _:2 D3 | Bb2 _:2 Bb2 | G2 _:2 G2 | A2:.5 A2:.5 A2:.5 A2:.5 A2:.25 A2:.25 A2:.25 A2:.25 A2:.25 A2:.25 A2:.25 A2:.25"))
    s.add("swell", drums("X", 4), s.now + 3 * m)
    s.holds.append((s.now + 3 * m + 1, s.now + 4 * m, 1.35))
    s.now += 4 * m

    def both(up, crown):
        """One tune on top of the other, note for note as they were."""
        cs = lift(dark, up)
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("gong", drums("X", m))
        s.add("horns", line("fff " + HELL), up=up, db=4, lead=True)
        s.add("trombones", line("fff " + HELL), up=up - 12, db=3, lead=True)
        s.add("women", line("ff " + HEAVEN), up=up, db=8, lead=True)
        s.add("violins", line("ff " + HEAVEN), up=up, db=6, lead=True)
        s.add("violins", line("ff " + HEAVEN), up=up + 12, db=3, lead=True)
        forge(cs, 8, "ff")
        s.add("violas", figure(cs, "0121012101210123", "ff", 48), db=2)
        s.add("men", pad(cs, "ff", 4, 53, 5))
        s.add("organ", pad(cs, "ff" if crown else "f", 4, 54, 7), db=1)
        s.add("harp", figure(cs, "0123454323454321", "ff", 41), db=4)
        t = line("ff D3 _:2 D3 | Bb2 _:2 Bb2 | F2 _:2 F2 | E3 _:2 E3 | G2 _:2 G2 | F2 _:2 F2 | Bb2 _:2 Bb2 | A2 A2 A2:.5 A2:.5 A2:.5 A2:.5")
        s.add("timpani", t, up=up)
        s.add("bells", line("f D4:8 | F4:4 G4:4 | G4:4 F4:4 | D4:4 E4:4"), up=up)
        if crown:
            s.add("trumpets", line("ff " + HELL), up=up, db=1, lead=True)
        s.now += 8 * m

    both(0, 0)
    both(2, 1)

    # Neither of them has won.
    s.add("gong", drums("X", m))
    s.add("clash", drums("X", m))
    s.add("horns", line("fff E4:4^> | _:12"), db=3)
    s.add("trombones", line("fff E3:4^> | _:12"), db=2)
    s.add("basses", line("f E2:8> | ' D2:4 | A1:4"))
    s.add("celli", line("f E3:8> | ' D3:4 | A2:4<"))
    s.add("women", line("f B5:8> | ' mp A5:4 | A5:4>"), db=2)
    s.add("women", line("f G5:8> | ' mp F5:4 | E5:4>"), db=2)
    s.add("horn", line("_:8 | mf D4:1.5 D4:.5 F4 A4 | A4:4>"), far=0.6)
    s.add("harp", line("mf _:8 | D3:.5 A3:.5 D4:.5 F4:.5 A4:.5 D5:.5 F5:.5 A5:.5 | A2:.5 E3:.5 A3:.5 C#4:.5 E4:.5 A4:.5 C#5:.5 E5:.5"))
    s.add("gran", drums("X............... ................ x............... x.......x...x.xx", 4 * m))
    s.now += 4 * m
    s.dial = [(0, 0), (40, 4), (72, 1), (88, 0), (152, 2), (160, 5), (168, 0)]
    s.ring(0, s.now / m)
    return s


def elegy():
    s = Score(bpm=88, meter=3)
    m = s.meter
    A = ("B4:2 E5 | G5:2 F#5 | E5:2 D5 | B4:3<> | ' C5:2 E5 | D5:2 B4 | C5:2 A4 | B4:3<> | "
         "' B4:2 E5 | G5:2 A5 | B5:2 A5 | F#5:3<> | ' G5:2 E5 | D5:2 C5 | B4:2 D#5 | E5:3>")
    B = ("C4:2 E4 | D4:2 B3 | C4:2 A3 | E4:3<> | ' F4:2 A4 | G4:2 E4 | F#4:2 A4 | B4:3<")
    ca = chords("Em Em/D C G Am G/B Am/C B Em Em/D G/B D C G B Em", m)
    cb = chords("C G Am Em F C D B", m)
    # The horn walks beside the voices.
    BESIDE = ("G3:3 | B3:3 | ' C4:3 | D4:3 | ' E4:3 | D4:3 | ' E4:2 C4 | D#4:3 | ' E4:3 | B3:3 | ' D4:3 | A3:2 D4 | "
              "' E4:3 | B3:3 | ' F#4:2 A3 | G3:3>")

    # A harp in an empty house.
    cs = chords("Em C Am B", m)
    s.add("harp", figure(cs, "024543 0_2_4_", "mf", 40, m), db=5)
    s.add("violins.harm", line("mp B5:6<> | ' E6:3 | D#6:3>"))
    s.add("basses", bass(cs, "mp", 26))
    s.add("celli", pad(cs, "p", 2, 50, 7))
    s.add("horn", line("mf _:3 | _ B3 E4 | G4:2 E4 | F#4:3>"), db=1, far=0.5)
    s.now += 4 * m

    s.add("women", line("mf " + A), db=6, lead=True)
    s.add("harp", figure(ca, "024543 0_2_4_", "mf", 40, m), db=4)
    s.add("celli", pad(ca, "mp", 2, 50, 7))
    s.add("basses", bass(ca, "mp", 26))
    s.add("violas", pad(ca, "p", 2, 60, 5))
    second = [n for n in line("mf " + BESIDE) if n.beat >= 8 * m]
    s.add("horn", second, db=1)
    s.add("violins", [n for n in pad(ca, "p", 2, 68, 5) if n.beat >= 8 * m])
    s.now += 16 * m

    # The horns remember it differently.
    s.add("horns", line("f " + B), db=3, lead=True)
    s.add("violins", line("f G5:3 | B5:3 | ' A5:3 | G5:3 | ' C6:3 | E6:2 C6 | ' A5:2 D6 | D#6:3<"), db=1)
    s.add("violas", figure(cb, "012321", "mf", 50, m), db=2)
    s.add("celli", bass(cb, "f", 36))
    s.add("basses", bass(cb, "f", 26))
    s.add("harp", figure(cb, "024543", "f", 40, m), db=4)
    s.add("men", pad(cb, "mf", 3, 53, 5))
    s.add("trombones", pad(cb[4:], "mf", 3, 50, 5, GROW))
    s.add("timpani", line("mf _:18 | D3:3 | f B2 B2:.5 B2:.5 B2:.25 B2:.25 B2:.25 B2:.25"))
    s.add("swell", drums("X", 3, 3), s.now + 7 * m)
    s.holds.append((s.now + 7 * m, s.now + 8 * m, 1.4))
    s.now += 8 * m

    # It breaks open.
    s.add("clash", drums("X.. ... ... ... ... ... ... ...", 16 * m, m))
    s.add("gong", drums("X", m, m))
    s.add("women", line("ff " + A), db=7, lead=True)
    s.add("violins", line("ff " + A), db=5, shift=1, lead=True)
    s.add("violins", line("ff " + A), db=4, lead=True)
    s.add("horns", line("ff " + A), db=3, shift=-1, lead=True)
    s.add("horns2", line("f " + BESIDE), db=1)
    s.add("trombones", pad(ca, "f", 3, 50, 5))
    s.add("tuba", bass(ca, "f", 29))
    s.add("men", pad(ca, "f", 4, 54, 5))
    s.add("violas", figure(ca, "012321012321", "f", 50, m), db=2)
    s.add("celli", figure(ca, "0_2_1_ 0_1_2_", "f", 36, m), db=1)
    s.add("basses", bass(ca, "f", 26))
    s.add("harp", figure(ca, "024543", "ff", 40, m), db=5)
    s.add("gran", drums("X..... ....x.", 16 * m, m))
    s.add("war", drums("x...x. x...xx", 16 * m, m, 0.7))
    s.add("timpani", line("f E3:3 | D3:3 | C3:3 | G2:3 | A2:3 | B2:3 | C3:3 | B2 B2 B2 | E3:3 | D3:3 | B2:3 | D3:3 | C3:3 | G2:3 | B2 B2 B2 | E3:3"))
    s.add("bells", line("f E4:12 | A4:3 G4:3 | A4:3 B4:3 | E4:12 | G4:6 F#4:3 E4:3"))
    s.holds.append((s.now + 14 * m, s.now + 15 * m, 1.35))
    s.now += 16 * m

    # And closes.
    cs = chords("Em C Am B Em C Am Em", m)
    s.add("horn", line("mf B3:2 E4 | G4:2 F#4 | E4:2 C4 | B3:3> | _:12"), db=4, lead=True)
    s.add("women", line("mp _:12 | B4:2 E5 | G5:2 E5 | C5:2 A4 | B4:3>"), db=4, lead=True)
    s.add("harp", figure(cs, "024543 0_2_4_", "mf", 40, m), db=4)
    s.add("celli", pad(cs, "p", 2, 50, 7))
    s.add("basses", bass(cs, "mp", 26))
    s.add("violins", pad(cs, "p", 2, 67, 5))
    s.holds.append((s.now + 6 * m, s.now + 8 * m, 1.25))
    s.now += 8 * m
    s.dial = [(0, 6), (12, 6), (60, 4), (84, 0), (130, 1), (133, 6)]
    s.ring(0, s.now / m)
    return s
