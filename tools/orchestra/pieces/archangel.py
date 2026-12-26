"""Raguel, the Sealed Helm. It does not hate you: that would take a face. Trumpets in dotted steps, horns that
answer every line, and a choir over the marching. In the second half the seal is broken, and there is light inside."""

from score import Score, bass, chords, drums, figure, lift, line, pad

A = ("f F4:.75^ F4:.25 Bb4:2 C5:.5 Db5:.5 | Db5:1.5 Bb4:.5 F#4:2 | ' Ab4:.75^ Ab4:.25 Db5:2 Eb5:.5 F5:.5 | Eb5:3< _ | "
     "' ff F#5:1.5^ F5:.5 Eb5 Db5 | F5:1.5 Db5:.5 Bb4:2 | ' Eb5^ Db5:.5 C5:.5 F#4 C5 | A4 C5 F5:2<")
B = ("f Bb4:3^ Db5 | C5:2 Eb5:2 | ' Db5:3^ F5 | C5:4<> | ' ff Bb4^ Db5 F#5:2 | F5:1.5 Eb5:.5 Db5:2 | ' Eb5^ F#5 Bb5 Ab5 | F5 C5 A4:2<")
CA, CB = "Bbm F# Db Ab Ebm Bbm/Db Cm7b5 F", "F# Ab Bbm Fm F# Db/F Ebm7 F"
# The answer to every line of the trumpets.
REPLY_A = ("ff _:4 | _:2 F#3:.75^ F#3:.25 C#4 | _:4 | _:1 Ab3:.75^ Ab3:.25 Eb4:2^> | _:4 | _:2 Bb3:.75^ Bb3:.25 F4 | "
           "' F#3:2 C4:2 | F3:.75^ F3:.25 C4 F4:2^<")
REPLY_B = "f F#3:4 | Ab3:4 | ' Bb3:4 | Ab3:4 | ' Bb3:4 | Ab3:4 | ' Bb3:4 | C4:4<"
MARCH = "0__00___0__00_1_"
TIMP_A = ("f Bb2 _:2 Bb2:.75 Bb2:.25 | F#2 _:2 F#2 | Db3 _:2 Db3:.75 Db3:.25 | Ab2 _:2 Ab2 | Eb3 _:2 Eb3:.75 Eb3:.25 | Db3 _:2 Db3 | "
          "C3 _ C3 _ | F2:.5 F2:.5 F2:.5 F2:.5 F2 F2")
TIMP_B = ("f F#2 _:2 F#2 | Ab2 _:2 Ab2 | Bb2 _:2 Bb2:.75 Bb2:.25 | F2 _:2 F2 | F#2 _:2 F#2:.75 F#2:.25 | F2 _:2 F2 | Eb3 _:2 Eb3 | "
          "F2 F2 F2:.5 F2:.5 F2:.25 F2:.25 F2:.25 F2:.25")


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=104, meter=4)
    m = s.meter

    def march(cs, bars, full):
        s.add("basses", figure(cs, MARCH, "f", 25))
        s.add("celli", figure(cs, MARCH, "f", 37), db=1)
        s.add("snare", drums("X..xX...X..xX.xx X..xX...X.xxXxxx", bars * m, level=0.75))
        s.add("gran", drums("X.......X....... X.......X...x.x.", bars * m))
        s.add("men", pad(cs, "mf" if not full else "f", 3, 53, 5))
        if full:
            s.add("war", drums("X.....xxX.....x. X.....xxX...x.xx", bars * m, level=0.9))
            s.add("anvil", drums("....x.......x..o", bars * m, level=0.85), db=3)
            s.add("violins", figure(cs, "0121012301210123" if full < 2 else "3456543234565432", "f", 60), db=2)
            s.add("violas", figure(cs, "0012001200120012", "f", 48))
            s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("swell", drums("X...", 4), s.now + (bars - 1) * m)

    # The gate opens by itself.
    cs = chords("Bb5 Bb5 F# F")
    march(cs, 4, 0)
    s.add("clash", drums("X", 4))
    s.add("gong", drums("X", 4), db=-2)
    s.add("trumpets", line("f F4:.75^ F4:.25 F4:.75 F4:.25 Bb4:2^> | ' F4:.75^ F4:.25 Bb4:.75 Bb4:.25 F5:2^> | ' F#4:.75^ F#4:.25 Bb4:.75 Bb4:.25 F#5:2^> | "
                           "' F5:4^<"), db=2, lead=True)
    s.add("horns", line("ff _:4 | _:2 F3:.75^ F3:.25 Bb3 | _:2 F#3:.75^ F#3:.25 Bb3 | ' F3:.75^ F3:.25 A3 C4:2^<"), db=2, lead=True)
    s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False), db=-1)
    s.add("timpani", line("f Bb2 _ Bb2 F2 | Bb2 _ Bb2 F2 | F#2 _ F#2 _ | F2:.5 F2:.5 F2:.5 F2:.5 F2:.25 F2:.25 F2:.25 F2:.25 F2"))
    s.now += 4 * m

    def helm(full, high):
        cs = chords(CA)
        march(cs, 8, full)
        s.add("clash", drums("X", 4))
        s.add("trumpets", line(A), db=3, lead=True)
        s.add("horns", line(A), db=2 if not full else 4, shift=-1, lead=True)
        s.add("horns2", line(REPLY_A), db=3)
        s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False))
        if high:
            s.add("women", line(A), db=4, lead=True)
            s.add("violins", line(A), db=3, shift=1, lead=True)
        s.add("timpani", line(TIMP_A))
        s.now += 8 * m

    def choir(last):
        cs = chords(CB)
        march(cs, 8, 1 + last)
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("women", line(B), db=7, lead=True)
        s.add("violins", line(B), db=2, shift=1 if last else 0, lead=True)
        s.add("horns", line(REPLY_B) if not last else line(B), db=4, shift=0 if not last else -1)
        s.add("organ", pad(cs, "f", 4, 56, 7))
        s.add("bells", line("f F#4:4 | _:4 | Bb4:4 | _:4 | F#4:4 | _:4 | Bb4:4 | F4:4"))
        if last:
            s.add("trumpets", line(B), db=1, lead=True)
            s.add("horns2", line(REPLY_B), db=2)
            s.add("trombones", pad(cs, "ff", 3, 50, 5, how="struck", join=False))
            s.add("gong", drums("X", 4))
        s.add("timpani", line(TIMP_B))
        s.now += 8 * m

    helm(0, 0)
    helm(1, 0)
    choir(0)
    helm(2, 1)
    choir(1)
    s.dial = [(0, 2), (16, 2), (48, 0)]
    s.ring(4, s.now / m)
    return s


def second():
    s = Score(bpm=134, meter=4)
    m = s.meter
    U = 3

    def light(cs, bars, high):
        s.add("violins", figure(cs, high, "f", 60), db=2)
        s.add("violas", figure(cs, "012012012123", "f", 48), db=1)
        s.add("celli", figure(cs, "001001001012", "f", 36), db=1)
        s.add("basses", figure(cs, "0__0__0__0_0", "f", 25))
        s.add("gran", drums("X.....X..... X.....X..x.x", bars * m))
        s.add("war", drums("X.xx.xX.xx.x X.xx.xX.xxxx", bars * m, level=0.95))
        s.add("snare", drums("x..x..x..xxx x..x..xxxxxx", bars * m, level=0.7))
        s.add("anvil", drums("...x.....x..", bars * m, level=0.9), db=2)
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("swell", drums("X...", 4), s.now + (bars - 1) * m)

    def wake():
        cs = chords("C#5 D/C#")
        light(cs, 2, "345654345654")
        s.add("clash", drums("X............... X...............", 2 * m))
        s.add("gong", drums("X", 4))
        s.add("trumpets", line("fff Ab4:.75^ Ab4:.25 C#5:.75 C#5:.25 Ab5:2^> | ' A5:4^<"), db=4, lead=True)
        s.add("horns", line("fff Ab3:.75^ Ab3:.25 C#4:.75 C#4:.25 Ab4:2^> | ' A4:4^<"), db=4, lead=True)
        s.add("trombones", line("fff C#3:4^> | ' D3:4^<"), db=3)
        s.add("women", pad(cs, "ff", 3, 74, 5))
        s.add("bells", line("ff C#4:8"))
        s.add("timpani", line("ff C#3 _ C#3 G#2 | D3 D3 C#3:.25 C#3:.25 C#3:.25 C#3:.25 C#3:.25 C#3:.25 C#3:.25 C#3:.25"))
        s.now += 2 * m

    def choir(brass):
        cs = lift(chords(CB), U)
        light(cs, 8, "012343210123 432123432101" if not brass else "345654345654")
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("women", line(B), up=U, db=7, lead=True)
        s.add("horns", line(B), up=U - 12, db=4, lead=True)
        s.add("trombones", line("ff A2:3^ A2 | B2:4^ | C#3:3^ C#3 | Ab2:4^ | A2:3^ A2 | Ab2:4^ | F#3:4^ | Ab2:4^<"), db=2)
        s.add("horns2", line(REPLY_B), up=U, db=2)
        s.add("organ", pad(cs, "f", 4, 56, 7))
        if brass:
            s.add("trumpets", line(B), up=U, db=1, lead=True)
            s.add("violins", line(B), up=U + 12, db=3, lead=True)
            s.add("bells", line("ff C#4:4 | _:4 | C#4:4 | _:4 | A4:4 | _:4 | C#4:4 | G#4:4"))
        s.add("timpani", line("ff A2 _:2 A2 | B2 _:2 B2 | C#3 _:2 C#3:.75 C#3:.25 | G#2 _:2 G#2 | A2 _:2 A2:.75 A2:.25 | G#2 _:2 G#2 | F#2 _:2 F#2 | "
                              "G#2 G#2 G#2:.5 G#2:.5 G#2:.25 G#2:.25 G#2:.25 G#2:.25"))
        s.now += 8 * m

    def helm():
        cs = lift(chords(CA), U)
        light(cs, 8, "012343210123 432123432101")
        s.add("clash", drums("X............... ................ ................ ................", 8 * m))
        s.add("trumpets", line(A.replace("f ", "ff ", 1)), up=U, db=5, lead=True)
        s.add("horns", line(A.replace("f ", "ff ", 1)), up=U - 12, db=5, lead=True)
        s.add("horns2", line(REPLY_A), up=U, db=4)
        s.add("trombones", line("ff C#3:3^ C#3 | A2:4^ | E3:3^ E3 | B2:4^ | F#3:3^ F#3 | E3:4^ | Eb3:4^ | Ab2:4^<"), db=2)
        s.add("women", pad(cs, "f", 3, 72, 5))
        s.add("timpani", line("ff C#3 _:2 C#3:.75 C#3:.25 | A2 _:2 A2 | E3 _:2 E3:.75 E3:.25 | B2 _:2 B2 | F#2 _:2 F#2:.75 F#2:.25 | E3 _:2 E3 | "
                              "Eb3 _ Eb3 _ | G#2:.5 G#2:.5 G#2:.5 G#2:.5 G#2 G#2"))
        s.now += 8 * m

    wake()
    choir(0)
    helm()
    choir(1)
    wake()
    helm()
    choir(1)
    s.ring(2, s.now / m)
    return s
