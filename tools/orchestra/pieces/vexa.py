"""Vexa, the Ash Widow. A dance for one who is left: a bass clarinet, a lone violin, and strings that are
plucked like a web. In the second half a beat is missing from every bar. She limps, and is the faster for it."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf C#4:3 D4 C#4 A3 | F#3:3 A3 D4:2 | ' D4:2 C#4 B3:3 | G#3:2 F3 C#4:3<> | ' f F#4:3 E4 D4 C#4 | B3:2 D4 G4:3> | "
     "' mf F4:2 E4 D4 C#4 B3 | A3:1.5 G#3:.5 F#3:4>")
B = ("mf E5:3 C#5:3 | D5 E5 D5 B4:3 | ' C#5:3 A4:3 | B4 C#5 B4 G#4:3 | ' f F#5:3 D5:3 | E5:2 F#5 E5 C#5:2 | "
     "' mf D5:3 B4 C#5 D5 | C#5:2 D5 C#5:3>")
LIMP = ("ff C#5:2.5^ D5:.5 C#5 A4 | F#4:2.5 A4:.5 D5:2 | ' D5:2^ C#5 B4:2 | G#4:2 F4 C#5:2< | ' F#5:2.5^ E5:.5 D5 C#5 | "
        "B4:2 D5 G5:2> | ' F5^ E5 D5 C#5 B4 | A4 G#4 F#4:3>")
CRY = ("ff A4:3^ D5:2 | B4:5 | ' G#4:3^ C#5:2 | A4:5 | ' fff F#5:3^ D5:2 | B4:5 | ' G5:3^ D5:2 | C#5:5<")
CA, CB = "F#m D/F# Bm C#7 F#m G C#7 F#m", "A E/G# F#m C#m D A/C# Bm7 C#7"
CC = "D E C#m F#m D Bm G C#7"
CELLO_A = "mp F#3:3 E3:3 | D3:6 | ' D3:3 B2:3 | C#3:3 F3:3 | ' A3:3 F#3:3 | G3:6 | ' G#3:3 F3:3 | F#3:6"
CELLO_B = "mp C#4:6 | B3:6 | ' A3:6 | G#3:6 | ' F#3:6 | E3:6 | ' D3:6 | C#3:6"
# Somebody hums along who is not there.
SHADE_A = "mp F#4:6 | A4:6 | ' B4:6 | G#4:6 | ' A4:6 | B4:6 | ' G#4:6 | F#4:6"
SHADE_B = "mp C#5:6 | B4:6 | ' A4:6 | G#4:6 | ' A4:6 | C#5:6 | ' B4:6 | G#4:6"


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=172, meter=6)
    m = s.meter
    ca, cb = chords(CA, m), chords(CB, m)

    def web(cs, bars, level, drum):
        """Plucked by many small hands."""
        s.add("basses.pizz", figure(cs, "0__0__", level, 28, m, stress=3))
        s.add("celli.pizz", figure(cs, "0__2_1 0__2__", level, 36, m, stress=3))
        s.add("violas.pizz", figure(cs, "_12_21 _12_32", level, 50, m, stress=3), db=-1)
        s.add("basses", bass(cs, "p", 26))
        if drum:
            s.add("frame", drums("x..o.o x..oo.", bars * m, m, drum))
            s.add("log", drums("..o..x ..o.x.", bars * m, m, drum * 0.7), db=-3)

    # A thread is touched, somewhere in the dark.
    cs = chords("F#m F#m C#7 F#m", m)
    web(cs, 4, "mp", 0)
    s.add("celeste", line("mf _:3 C#6 A5 F#5 | _:6 | ' _:3 B5 G#5 F5 | _:6"))
    s.add("violins.harm", line("mp C#6:12<> | ' F6:6<> | C#6:6>"))
    s.add("celli.trem", pad(cs, "p", 2, 45, 7))
    s.add("ratchet", drums("o.....", m, m, 0.6), db=-6)
    s.now += 4 * m

    s.add("bass-clarinet", line(A), db=4, lead=True)
    web(ca, 8, "mf", 0.7)
    s.add("violas", pad(ca, "p", 2, 57, 6), db=-1)
    s.add("harp", figure(ca, "____2_ ______", "mf", 54, m))
    s.add("celeste", line("mp _:42 C#6 A5 F#5 C#5:3"))
    s.now += 8 * m

    s.add("fiddle", line(B), db=4, lead=True)
    web(cb, 8, "mf", 0.75)
    s.add("cello", line(CELLO_B), db=1)
    s.add("harp", figure(cb, "_2_3_2 _1_2_1", "mf", 54, m), db=-1)
    s.add("violins", pad(cb, "p", 2, 64, 5), db=-3)
    s.now += 8 * m

    # The horns wake up, very low.
    s.add("bass-clarinet", line(A), db=4, lead=True)
    s.add("fiddle", line(A), db=1, shift=1, lead=True)
    s.add("women", line(SHADE_A), db=0, far=0.5)
    s.add("horn", line(CELLO_A.replace("mp", "mf")), db=0)
    web(ca, 8, "f", 0.9)
    s.add("violins", figure(ca, "0_0121 0_0212", "mf", 62, m, stress=3))
    s.add("gran", drums("x.....", 8 * m, m, 0.8))
    s.now += 8 * m

    cs = chords("F#m D/F# G C#7", m)
    web(cs, 4, "f", 0.9)
    s.add("horns", line("f F#3:3^ C#4:3 | D4:6<> | ' G3:3^ D4:3 | C#4:6<"), db=1, lead=True)
    s.add("celeste", line("mf _:3 C#6 A5 F#5 | _:3 D6 A5 F#5 | _:3 D6 B5 G5 | _:3 C#6 B5 G#5"))
    s.add("violins.trem", pad(cs, "mf", 3, 66, 5, ((0, 0.6), (1, 1.15))))
    s.add("celli.trem", pad(cs, "mf", 2, 45, 7))
    s.add("gran", drums("X..... x..... X..... x..x.x", 4 * m, m))
    s.add("timpani", line("f F#2:6 | F#2:6 | G2:6 | C#3 C#3 C#3 C#3 C#3 C#3"))
    s.add("swell", drums("X", 6, 6), s.now + 3 * m)
    s.now += 4 * m

    def dance(text, cs, low, shade, shift=0):
        """Everybody who ever died of her, in a ring."""
        s.add("fiddle", line(text.replace("mf", "f", 1)), db=8, shift=shift, lead=True)
        s.add("violins", line(text.replace("mf", "ff", 1)), db=6, shift=shift, lead=True)
        s.add("horn", line(text.replace("mf", "f", 1)), db=5, shift=shift - 1, lead=True)
        s.add("horns", line(low.replace("mp", "f")), db=-1)
        s.add("celli", line(low.replace("mp", "f")), db=-1)
        s.add("women", line(shade.replace("mp", "f")), db=1)
        web(cs, 8, "f", 1)
        s.add("violas", figure(cs, "001200120012", "f", 48, m, stress=3), db=1)
        s.add("trombones", pad(cs, "mf", 3, 50, 5), db=-1)
        s.add("tuba", bass(cs, "mf", 29))
        s.add("men", pad(cs, "mf", 3, 54, 5))
        s.add("gran", drums("X..x.. X..x.x", 8 * m, m))
        s.add("war", drums("X.x..x.x..xx X.x..x.xx.xx", 8 * m, m, 0.75))
        s.add("clash", drums("X", m, m))
        s.add("swell", drums("X", 6, 6), s.now + 7 * m)
        s.now += 8 * m

    dance(B, cb, CELLO_B, SHADE_B)
    s.add("bass-clarinet", line(A.replace("mf", "f", 1)), db=3)
    dance(A, ca, CELLO_A, SHADE_A, 1)
    s.ring(4, s.now / m)
    return s


def second():
    s = Score(bpm=250, meter=5)
    m = s.meter

    def limp(cs, bars, high="0120210120"):
        s.add("celli", figure(cs, "0010011010 0010010110", "f", 36, m, stress=3))
        s.add("basses", figure(cs, "0__0_ 0__00", "f", 26, m))
        s.add("celli.pizz", figure(cs, "0_21_ 0_2__", "f", 36, m), db=2)
        s.add("violins", figure(cs, high, "f", 60, m, stress=3), db=1)
        s.add("violas.wood", figure(cs, "__1_21_12_", "f", 52, m), db=1)
        s.add("frame", drums("X.xo.oX.oo X.xo.oX.xx", bars * m, m))
        s.add("war", drums("X..x. X..xx", bars * m, m, 0.9))
        s.add("gran", drums("X....X.... X....X..x.", bars * m, m))
        s.add("log", drums("..x.x..x.x", bars * m, m, 0.8))
        s.add("tuba", bass(cs, "f", 29, "struck"))

    def torn():
        cs = chords("F#m G F#m G", m)
        limp(cs, 4, "3435343534")
        s.add("clash", drums("X", m, m))
        s.add("gong", drums("X", m, m))
        s.add("horns", line("fff F#4:3^ C#4:2^ | G4:5^> | ' F#4:3^ C#4:2^ | D5:5^<"), db=2, lead=True)
        s.add("trombones", line("ff F#4:3^ C#4:2^ | G4:5^> | ' F#4:3^ C#4:2^ | D4:5^<"), shift=-1, lead=True)
        s.add("celeste", line("f C#6 _ A5 _ F#5 | D6 _ B5 _ G5 | C#6 _ A5 _ F#5 | D6 _ B5 _ G5"))
        s.add("women", pad(cs, "ff", 3, 72, 5, ((0, 1.1), (1, 0.7))))
        s.add("timpani", line("ff F#2:3 F#2:2 | G2:3 G2:2 | F#2:3 F#2:2 | G2 G2 G2 G2:.5 G2:.5 G2:.5 G2:.5"))
        s.now += 4 * m

    def tune(low, brass):
        cs = chords(CA, m)
        limp(cs, 8)
        s.add("clash", drums("X", m, m))
        s.add("fiddle", line(LIMP), db=6, lead=True)
        s.add("violins", line(LIMP), db=3, lead=True)
        if low:
            s.add("bass-clarinet", line(LIMP), db=3, shift=-1, lead=True)
            s.add("celli", line(LIMP), db=1, shift=-1, lead=True)
        s.add("horns", line("f F#3:5 | A3:5< | ' B3:5 | C#4:3 G#3:2 | ' F#4:5 | G4:5> | ' G#3:3 B3:2 | A3:5"), db=brass)
        s.add("men", pad(cs, "f", 3, 54, 5))
        s.add("women", pad(cs, "mf", 3, 71, 5))
        s.add("timpani", line("f F#2:5 | F#2:5 | B2:5 | C#3:3 C#3:2 | F#2:5 | G2:5 | C#3:3 C#3:2 | F#2:3 F#2 F#2"))
        s.now += 8 * m

    def cry(last):
        cs = chords(CC, m)
        limp(cs, 8, "3432343234")
        s.add("clash", drums("X.... ..... ..... .....", 8 * m, m))
        s.add("women", line(CRY), db=5, lead=True)
        s.add("horns", line(CRY), db=1, lead=True)
        s.add("fiddle", line("ff D6:5 | E6:3 D6:2 | ' C#6:5 | F#6:3 E6:2 | ' D6:5 | D6:3 F#6:2 | ' G6:5 | F6:5<"), db=4)
        s.add("trombones", pad(cs, "ff", 3, 50, 5, how="struck", join=False))
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("trumpets", line("f _:3 A4 A4 | E5:5^ | _:3 G#4 G#4 | C#5:5^ | _:3 D5 D5 | F#5:5^ | _:3 G5 G5 | G#5:5^<"))
        if last:
            s.add("organ", pad(cs, "f", 4, 54, 7))
            s.add("bells", line("f D4:10 | C#4:10 | D4:10 | C#4:10"))
        s.add("timpani", line("ff D3:3 D3:2 | E3:5 | C#3:3 C#3:2 | F#2:5 | D3:3 D3:2 | B2:5 | G2:3 G2:2 | C#3 C#3 C#3 C#3:.5 C#3:.5 C#3:.5 C#3:.5"))
        s.add("swell", drums("X", 5, 5), s.now + 7 * m)
        s.now += 8 * m

    torn()
    tune(0, 0)
    tune(1, 1)
    cry(0)
    torn()
    tune(1, 2)
    cry(1)
    s.ring(4, s.now / m)
    return s
