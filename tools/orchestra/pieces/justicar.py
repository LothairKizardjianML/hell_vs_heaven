"""Justicar, the First Blade. A dance for the dead, on the organ of a cathedral. The choir knows the steps."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("f E5:2 F#5 | G5:2 E5 | ' D5:2 C5 | B4:3<> | ' ff C5:2 D5 | E5:2 A4 | ' f G4:1.5 E4:.5 F#4 | E4:3>")
B = ("f A4:1.5 B4:.5 C5 | B4:2 G4 | ' A4:1.5 C5:.5 F5 | E5:3<> | ' ff C5:1.5 B4:.5 A4 | G4:2 E4 | ' f F4:1.5 A4:.5 C5 | B4:3<")
LOUD_A = ("ff E5:2^ F#5 | G5:2^ E5 | ' D5:2^ C5 | B4:3^<> | ' fff C5:2^ D5 | E5:2^ A4 | ' ff G4:1.5^ E4:.5 F#4 | E4:3^>")
CA, CB = "Em C G B Am7 F Bsus4:2 B:1 Em", "Am Em F C Am Em F B"
UNDER_A = "f G3:3 | G3:3 | ' B3:3 | D#4:3 | ' E4:3 | C4:3 | ' B3:2 D#4 | E4:3"
UNDER_B = "f C4:3 | B3:3 | ' A3:3 | G3:3 | ' A3:3 | B3:3 | ' A3:3 | F#3:2 D#4<"
CALL = "f _:3 | _:3 | _:3 | B4:.5^ B4:.25. B4:.25. D#5:2^ | _:3 | _:3 | _:3 | B4:.5^ B4:.25. B4:.25. E5:2^"


def write(kind):
    s = Score(bpm=92, meter=3)
    m = s.meter
    ca, cb = chords(CA, m), chords(CB, m)
    low_a = ("f E2 _:1.5 E2:.5 | C3 _:2 | G2 _:1.5 G2:.5 | B2 _ B2 | A2 _:1.5 A2:.5 | F2 _:2 | B2 B2:.5 B2:.5 B2 | E2 _ E2:.5 E2:.5").replace("E2", "E3")
    low_b = "f A2 _:1.5 A2:.5 | E3 _:2 | F2 _:1.5 F2:.5 | C3 _ C3 | A2 _:1.5 A2:.5 | E3 _:2 | F2 _:1.5 F2:.5 | B2 B2 B2:.5 B2:.5"

    def floor(cs, level):
        s.add("organ", bass(cs, level, 28), db=2)
        s.add("organ", pad(cs, level, 3, 59, 5), db=-2)
        s.add("basses", figure(cs, "0_1200" if level == "mf" else "001200", level, 28, m))
        s.add("celli", figure(cs, "0_1200", level, 40, m))

    def dance(cs, drum, runs):
        """The dead have been waiting for this."""
        s.add("violins", figure(cs, runs, "f", 60, m), db=1)
        s.add("violas", figure(cs, "012321012343", "f", 48, m))
        s.add("gran", drums("X.....x..... X.....x...x.", 8 * m, m))
        s.add("war", drums(drum, 8 * m, m, 0.85))
        s.add("tuba", bass(cs, "f", 29))
        s.add("men", pad(cs, "f", 4, 54, 5))
        s.add("clash", drums("X", m, m))
        s.add("swell", drums("X", 3, 3), s.now + 7 * m)

    # The doors open. Somebody already plays.
    cs = chords("E5 E5 C/E E5", m)
    s.add("organ", pad(cs, "mf", 4, 59, 7, join=False))
    s.add("organ", line("mf E1:12"), db=3)
    s.add("bells", line("f E4:3 | _:3 | E4:3 | B4:3"))
    s.add("timpani", line("f E3:3 | _:3 | E3 _:2 | B2 B2 B2:.5 B2:.5"))
    s.add("gong", drums("X", m, m), db=-3)
    s.add("women", pad(cs, "mp", 3, 72, 5, ((0, 0.6), (1, 1.1))))
    s.add("horn", line("f _:3 | E3:.5 B3:.5 E4:2> | ' G4:2 E4 | F#4:3<"), far=0.6)
    s.now += 4 * m

    s.add("organ", line(A), db=6, lead=True)
    s.add("violins", line(A), db=0, lead=True)
    floor(ca, "mf")
    s.add("timpani", line(low_a.replace("f ", "mf ", 1)))
    s.add("violas", pad(ca, "mp", 2, 57, 6))
    s.now += 8 * m

    s.add("women", line(A), db=5, lead=True)
    s.add("flute", line(A), db=1, lead=True)
    floor(ca, "mf")
    s.add("violas", figure(ca, "012321012343", "mf", 48, m))
    s.add("horn", line(UNDER_A.replace("f ", "mf ", 1)))
    s.add("timpani", line(low_a.replace("f ", "mf ", 1)))
    s.add("war", drums("X...x. X..xx.", 8 * m, m, 0.6))
    s.add("swell", drums("X", 3, 3), s.now + 7 * m)
    s.now += 8 * m

    s.add("organ", line(B), db=7, lead=True)
    s.add("horns", line(B), db=3, lead=True)
    floor(cb, "f")
    dance(cb, "X.x.x. X..xxx", "210123210123 432101234321")
    s.add("women", pad(cb, "mf", 3, 72, 5))
    s.add("timpani", line(low_b))
    s.now += 8 * m

    s.add("violins", line(LOUD_A), db=5, lead=True)
    s.add("violins", line(LOUD_A), db=1, shift=1, lead=True)
    s.add("horns", line(LOUD_A), db=2, shift=-1, lead=True)
    floor(ca, "f")
    s.add("violas", figure(ca, "012321012343", "f", 48, m))
    s.add("horns2", line(UNDER_A))
    s.add("trumpets", line(CALL))
    s.add("men", pad(ca, "f", 4, 54, 5))
    s.add("gran", drums("X.....x..... X.....x...x.", 8 * m, m))
    s.add("war", drums("X...x. X..xx.", 8 * m, m, 0.8))
    s.add("timpani", line(low_a))
    s.add("clash", drums("X", m, m))
    s.now += 8 * m

    s.add("women", line(B), db=7, lead=True)
    s.add("violins", line(B), db=5, shift=1, lead=True)
    s.add("trumpets", line(B), db=0, lead=True)
    s.add("horns", line(UNDER_B), db=0)
    floor(cb, "f")
    dance(cb, "X.x.x. X..xxx", "234565432345")
    s.add("trombones", pad(cb, "f", 3, 50, 5, how="struck", join=False))
    s.add("bells", line("f A4:3 | _:3 | F4:3 | _:3 | A4:3 | _:3 | F4:3 | B4:3"))
    s.add("timpani", line(low_b))
    s.now += 8 * m

    s.add("organ", line(LOUD_A), db=8, lead=True)
    s.add("women", line(LOUD_A), db=5, lead=True)
    s.add("horns", line(LOUD_A), db=4, shift=-1, lead=True)
    s.add("trombones", line(LOUD_A), db=1, shift=-2, lead=True)
    s.add("trumpets", line(CALL), db=1)
    s.add("horns2", line(UNDER_A))
    floor(ca, "f")
    dance(ca, "X..xx.X.xxxx", "345654345654")
    s.add("gong", drums("X", m, m))
    s.add("bells", line("f E4:3 | _:3 | G4:3 | _:3 | A4:3 | _:3 | B4:3 | E4:3"))
    s.add("timpani", line(low_a))
    s.holds.append((s.now + 6 * m, s.now + 7 * m, 1.12))
    s.now += 8 * m
    s.dial = [(0, 3), (12, 3), (36, 1), (60, 0)]
    s.ring(4, s.now / m)
    return s
