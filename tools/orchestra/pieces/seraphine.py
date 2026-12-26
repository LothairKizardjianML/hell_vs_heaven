"""Seraphine, the Last Choir. She sings with every mouth she ever had. For a long time nobody plays, and when
somebody does, it is horns, because nothing else that is blown sounds so much like people."""

from score import Score, bass, chords, drums, figure, lift, line, pad

A = ("mf C5:2 Db5:.5 C5:.5 Ab4 | F4 Ab4 Db5:2<> | ' C5:1.5 Bb4:.5 Ab4 Eb5 | Bb4:3> _ | ' f C5 Eb5:.5 F5:2.5<> | Db5:1.5 C5:.5 Bb4 Ab4 | "
     "' mf G4:2 Bb4 C5 | Ab4 G4 F4:2>")
B = ("f F5:2 Ab5 F5 | G5:2 Eb5:2 | ' C5 F5 Ab5:2<> | Eb5:3> _ | ' ff F5:1.5 Eb5:.5 Db5 Ab4 | Bb4 Eb5 G5:2< | "
     "' f G5 Eb5 C5 G4 | Ab4 G4 F4:2>")
LOW_A = "mf Ab3:3 G3 | F3:2 Ab3:2 | ' Ab3:4<> | Eb3:2 G3:2 | ' Ab3:2 C4:2 | Db4:2 Bb3:2 | ' Eb3:2 G3:2 | F3:4>"
LOW_B = "mf Db4:2 Ab3:2 | Bb3:4<> | ' Ab3:2 C4:2 | C4:3 _ | ' Ab3:2 F3:2 | G3:2 Bb3:2< | ' C4:2 G3:2 | F3:4>"
CA, CB = "Fm Db Ab Eb Fm Bbm7 Cm Fm", "Db Eb Fm Ab Db Eb Cm Fm"
SWELL = ((0, 0.7), (0.5, 1.1), (1, 0.7))


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=69, meter=4)
    m = s.meter
    ca, cb = chords(CA), chords(CB)

    def breath(drum):
        cs = chords("F5 Db/F")
        s.add("women", line("f C5:4<> | ' Db5:4<>"), far=0.8, db=5)
        s.add("men", pad(cs, "mf", 3, 51, 5, SWELL), db=2)
        s.add("bells", line("mf F4:8"))
        s.add("violins.harm", line("mp C6:4<> | ' F6:4<>"))
        if drum:
            s.add("horn", line("f C4:.5 F4:.5 C5:3> | ' Db4:.5 F4:.5 Db5:3>"), far=0.5, db=3)
            s.add("gran", drums("X............... X.........x.x.x.", 8), db=2)
            s.add("basses", line("mf F1:8"))
        s.now += 2 * m

    def words(bars, level):
        """Even the drum is somebody saying a word."""
        s.add("frame", drums("X.....x.o....... X.....x.o...x.o.", bars * m, level=level), db=3)
        s.add("gran", drums("X............... X.....x.........", bars * m, level=level), db=1)

    breath(0)
    s.add("women", line(A), db=6, lead=True)
    s.add("men", pad(ca, "mp", 3, 51, 5, SWELL), db=0)
    s.add("women", pad(ca, "pp", 2, 70, 5), far=0.6)
    s.now += 8 * m

    s.add("women", line(A), db=6, lead=True)
    s.add("horn", line(LOW_A), db=0)
    s.add("men", line(LOW_A), db=4)
    s.add("women", pad(ca, "p", 2, 70, 5), far=0.6)
    s.add("violas", pad(ca, "p", 3, 58, 5, SWELL))
    s.add("basses", bass(ca, "mp", 26))
    s.add("harp", figure(ca, "0_2_4_3_", "mf", 41, m))
    words(8, 0.7)
    s.now += 8 * m

    s.add("women", line(B), db=6, lead=True)
    s.add("men", line(LOW_B.replace("mf", "f", 1)), db=5)
    s.add("horns", line(LOW_B.replace("mf", "f", 1)), db=-1)
    s.add("violins", pad(cb, "mp", 3, 68, 5, SWELL))
    s.add("violas", pad(cb, "mp", 2, 57, 5, SWELL))
    s.add("celli", bass(cb, "mf", 36, shape=SWELL))
    s.add("basses", bass(cb, "mf", 26))
    s.add("harp", figure(cb, "0_2_4_3_5_4_3_2_", "mf", 41, m))
    words(8, 0.85)
    s.add("swell", drums("X...", 4), s.now + 7 * m)
    s.now += 8 * m

    breath(1)
    def all_(text, low, cs):
        s.add("clash", drums("X", 4), db=-2)
        s.add("women", line(text.replace("mf", "f", 1).replace("f ", "ff ", 1)), db=7, lead=True)
        s.add("violins", line(text.replace("mf", "ff", 1)), db=5, shift=1, lead=True)
        s.add("harp", figure(cs, "0_2_4_3_5_4_3_2_", "f", 53, 4), db=6)
        s.add("glock", figure(cs, "0_______2_______", "mf", 74, 4), db=2)
        s.add("horns", line(text.replace("mf", "f", 1).replace("f ", "ff ", 1)), db=2, shift=-1 if text is B else 0, lead=True)
        s.add("men", pad(cs, "ff", 4, 54, 5, SWELL), db=2)
        s.add("horns2", line(low.replace("mf", "f", 1)))
        s.add("trombones", pad(cs, "f", 3, 50, 5, SWELL))
        s.add("tuba", bass(cs, "f", 29))
        s.add("organ", pad(cs, "f", 4, 54, 7))
        s.add("violas", figure(cs, "0121012101210123", "f", 48), db=2)
        s.add("celli", figure(cs, "0_0_1_0_2_0_1_0_", "f", 36), db=2)
        s.add("basses", bass(cs, "f", 26))
        s.add("bells", line("f F4:4 | _:4 | Ab4:4 | _:4 | F4:4 | _:4 | G4:4 | F4:4" if cs is ca else "f Ab4:4 | _:4 | F4:4 | _:4 | Ab4:4 | _:4 | G4:4 | F4:4"))
        words(8, 1)
        s.add("war", drums("..........x..... ......x...x.x.x.", 8 * m, level=0.8))
        s.add("timpani", line("f F2 _:3 | Db3 _:3 | Ab2 _:3 | Eb3 _:2 Eb3 | F2 _:3 | Bb2 _:3 | C3 _:2 C3 | F2 _ F2 F2:.5 F2:.5" if cs is ca else
                              "f Db3 _:3 | Eb3 _:3 | F2 _:3 | Ab2 _:2 Ab2 | Db3 _:3 | Eb3 _:3 | C3 _:2 C3 | F2 _ F2 F2:.5 F2:.5"))
        s.add("swell", drums("X...", 4), s.now + 7 * m)
        s.now += 8 * m

    all_(B, LOW_B, cb)
    all_(A, LOW_A, ca)
    s.dial = [(0, 6), (8, 6), (40, 4), (72, 2), (104, 0)]
    s.ring(2, s.now / m)
    return s


def second():
    """Every mouth at once."""
    s = Score(bpm=104, meter=4)
    m = s.meter
    ca, cb = lift(chords(CA), 3), lift(chords(CB), 3)

    def shout(cs, bars):
        s.add("men", pad([c.__class__(b * m + o, 0.75, c.bass, c.tones) for b, c in enumerate(cs) for o in (0, 1.5, 3)], "ff", 4, 54, 5, how="struck", join=False), db=3)
        s.add("celli", figure(cs, "0_00_00_0_00_010", "f", 36), db=1)
        s.add("basses", figure(cs, "0__0__0_0__0__0_", "f", 25))
        s.add("violas", figure(cs, "0121012101210123", "f", 48))
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("gran", drums("X.....X.....X... X.....X.....X.x.", bars * m), db=1)
        s.add("war", drums("X..x..X..x..X.x. X..x..X..x..Xxxx", bars * m))
        s.add("frame", drums("X.xoX.xoX.xoXoxo", bars * m), db=1)
        s.add("swell", drums("X...", 4), s.now + (bars - 1) * m)

    def cry():
        cs = chords("Ab5 A/Ab")
        shout(cs, 2)
        s.add("clash", drums("X............... X...............", 2 * m))
        s.add("gong", drums("X", 4))
        s.add("women", line("fff Eb5:4^< | ' E5:4^>"), db=6, lead=True)
        s.add("women", line("fff Ab5:4^< | ' A5:4^>"), db=4, lead=True)
        s.add("horns", line("fff Ab3:.5^ Eb4:.5^ Ab4:3^> | ' Ab3:.5^ E4:.5^ A4:3^<"), db=3)
        s.add("trombones", line("fff Ab3:4^ | ' A3:4^"), db=1)
        s.add("violins.trem", pad(cs, "ff", 3, 75, 5))
        s.add("timpani", line("ff Ab2 _ Ab2 Ab2:.5 Ab2:.5 | A2 A2 Ab2:.5 Ab2:.5 Ab2:.25 Ab2:.25 Ab2:.25 Ab2:.25"))
        s.add("bells", line("ff Ab4:8"))
        s.now += 2 * m

    def mouths(text, low, cs, top, timp):
        shout(cs, 8)
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("women", line(text.replace("mf", "ff", 1)), up=3, db=7, lead=True)
        s.add("horns", line(text.replace("mf", "ff", 1)), up=-9 if text is B else 3, db=4, lead=True)
        s.add("violins", line(text.replace("mf", "ff", 1)), up=15 if text is A else 3, db=3, lead=True)
        s.add("horns2", line(low.replace("mf", "ff", 1)), up=3)
        s.add("trombones", pad(cs, "ff", 3, 50, 5, how="struck", join=False))
        s.add("trumpets", line("f _:2.5 G#4:.25. G#4:.25. C#5 | _:4 | _:2.5 B4:.25. B4:.25. Eb5 | _:4 | _:2.5 G#4:.25. G#4:.25. C#5 | _:4 | _:2.5 Bb4:.25. Bb4:.25. Eb5 | _:4"
                               if cs is ca else
                               "f _:2.5 G#4:.25. G#4:.25. B4 | _:4 | _:2.5 Eb5:.25. Eb5:.25. Ab5 | _:4 | _:2.5 G#4:.25. G#4:.25. B4 | _:4 | _:2.5 Bb4:.25. Bb4:.25. Eb5 | _:4"))
        if top:
            s.add("organ", pad(cs, "f", 4, 54, 7), db=1)
            s.add("organ", bass(cs, "f", 25), db=1)
            s.add("bells", line("f G#4:4 | _:4 | B4:4 | _:4 | G#4:4 | _:4 | A#4:4 | G#4:4" if cs is ca else "f B4:4 | _:4 | G#4:4 | _:4 | B4:4 | _:4 | A#4:4 | G#4:4"))
        s.add("timpani", line(timp))
        s.now += 8 * m

    ta = "ff G#2 _:2 G#2:.5 G#2:.5 | E3 _:2 E3 | B2 _:2 B2:.5 B2:.5 | F#2 _:2 F#2 | G#2 _:2 G#2:.5 G#2:.5 | C#3 _:2 C#3 | Eb3 _ Eb3 _ | G#2 G#2 G#2:.5 G#2:.5 G#2:.5 G#2:.5"
    tb = "ff E3 _:2 E3:.5 E3:.5 | F#2 _:2 F#2 | G#2 _:2 G#2:.5 G#2:.5 | B2 _:2 B2 | E3 _:2 E3:.5 E3:.5 | F#2 _:2 F#2 | Eb3 _ Eb3 _ | G#2 G#2 G#2:.5 G#2:.5 G#2:.5 G#2:.5"
    cry()
    mouths(A, LOW_A, ca, 0, ta)
    mouths(B, LOW_B, cb, 0, tb)
    cry()
    mouths(A, LOW_A, ca, 1, ta)
    mouths(B, LOW_B, cb, 1, tb)
    s.ring(2, s.now / m)
    return s
