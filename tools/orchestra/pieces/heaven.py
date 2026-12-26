"""Heaven hunts as it prays: in three, and without mercy. The hot take plays the same bars as the calm one."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf G4:2 A4 | Bb4:2 D5 | ' C5:1.5 Bb4:.5 A4 | G4:3<> | ' f Eb5:2 D5 | C5:2 Bb4 | ' mf A4:1.5 G4:.5 F#4 | G4:3>")
B = ("mf D5:2 Eb5 | D5:1.5 C5:.5 Bb4 | ' C5:2 D5 | Bb4:3<> | ' f Bb4:2 C5 | Bb4:1.5 A4:.5 G4 | ' mf F#4:2 A4 | G4:3>")
LOUD_A = ("ff G4:2^ A4 | Bb4:2^ D5 | ' C5:1.5^ Bb4:.5 A4 | G4:3^<> | ' fff Eb5:2^ D5 | C5:2^ Bb4 | "
          "' ff A4:1.5^ G4:.5 F#4 | G4:3^>")
LOUD_B = ("ff D5:2^ Eb5 | D5:1.5^ C5:.5 Bb4 | ' C5:2^ D5 | Bb4:3^<> | ' fff Bb4:2^ C5 | Bb4:1.5^ A4:.5 G4 | "
          "' ff F#4:2^ A4 | G4:3^>")
CA, CB = "Gm Eb F Gm Cm7 Ab D Gm", "Bb Gm F Bb Eb Cm D Gm"
# The fanfare that falls into the ends of the lines.
CALL_A = ("f _:3 | _:3 | _:3 | D5:.5^ D5:.25. D5:.25. G5:2^ | _:3 | _:3 | _:3 | D5:.5^ D5:.25. D5:.25. G5:2^")
CALL_B = ("f _:3 | _:3 | _:3 | D5:.5^ F5:.25. F5:.25. Bb5:2^ | _:3 | _:3 | _:3 | D5:.5^ D5:.25. D5:.25. G5:2^")
BELOW_A = "f D4:3 | G4:3 | ' F4:3 | D4:3 | ' G4:3 | Eb4:3 | ' F#4:2 D4 | D4:3"
BELOW_B = "f F4:3 | G4:3 | ' F4:3 | F4:3 | ' G4:3 | Eb4:3 | ' D4:3 | D4:3"


def write(kind):
    s = Score(bpm=66, meter=3)
    m = s.meter
    hot = kind == "hot"

    def ground(cs, bars, harp, level="p"):
        s.add("basses", bass(cs, "mp", 26))
        s.add("celli", pad(cs, level, 2, 48, 7))
        s.add("women", pad(cs, level, 3, 71, 5))
        s.add("harp", figure(cs, harp, "mf", 43, m))
        if not hot:
            return
        s.add("violins", figure(cs, "012343212343 234565434321", "f", 60, m), db=4)
        s.add("glock", figure(cs, "0_____2_____ 4_____2_____", "mf", 72, m, how="struck"))
        s.add("violas", figure(cs, "012321012321", "f", 48, m))
        s.add("celli", figure(cs, "0_0_1_0_2_1_", "f", 36, m))
        s.add("basses", figure(cs, "0__00_0___0_", "f", 26, m))
        s.add("organ", pad(cs, "mf", 4, 58, 7), db=-1)
        s.add("men", pad(cs, "f", 3, 54, 5))
        s.add("tuba", bass(cs, "f", 29))
        s.add("gran", drums("X.....x..... X.....x...x.", bars * m, m))
        s.add("war", drums("X...x.x.x... X...x.x.xxxx", bars * m, m, 0.75))
        s.add("swell", drums("X", 3, 3), s.now + (bars - 1) * m)

    def air():
        cs = chords("Gm Eb/G Cm/G D", m)
        ground(cs, 4, "0_2_4_ 5_4_2_")
        s.add("violins.harm", line("mp D6:3 | Eb6:3 | Eb6:3 | D6:3"))
        s.add("bells", line("mf G4:3" + (" | _:3 | G4:3 | D4:3" if hot else "")), db=0 if hot else -3)
        if hot:
            s.add("trumpets", line("f _:3 | G4:.5^ G4:.25. G4:.25. Bb4:2^ | ' G4:.5^ G4:.25. G4:.25. Eb5:2^ | D5:3^<"), db=5, lead=True)
            s.add("horns", line("f G3:3^ | G3:.5^ G3:.25. G3:.25. Bb3:2^ | ' G3:.5^ G3:.25. G3:.25. Eb4:2^ | D4:3^<"), db=3, lead=True)
            s.add("timpani", line("f G2 _:1.5 D3:.5 | G2 _:2 | G2 _:1.5 D3:.5 | D3 D3 D3:.25 D3:.25 D3:.25 D3:.25"))
            s.add("clash", drums("X", m, m))
        else:
            s.add("horn", line("_:3 | mf G3:.5 A3:.5 Bb3:2> | ' G3:.5 A3:.5 C4:2 | F#3:3>"), far=0.6)
        s.now += 4 * m

    def tune(calm, loud, text, call, below, who, bells):
        cs = chords(text, m)
        ground(cs, 8, "024542 0_2_4_" if text == CA else "024565 024542")
        if not hot:
            s.add("violas", pad(cs, "p", 2, 57, 6))
            for w, db, octave in who:
                s.add(w, line(calm), db=db, shift=octave, lead=True)
            s.add("bells", line(bells.replace("f ", "mp ", 1)), db=-3)
        else:
            s.add("clash", drums("X", m, m))
            s.add("horns", line(loud), db=3, lead=True)
            s.add("women", line(loud), db=3, lead=True)
            s.add("trombones", line(loud), shift=-1, db=0, lead=True)
            s.add("horns2", line(below), db=0)
            s.add("trumpets", line(call), db=0)
            s.add("bells", line(bells), db=4)
            s.add("timpani", line(
                "f G2 _:1.5 G2:.5 | Eb3 _:2 | F2 _:1.5 F2:.5 | G2 _ D3 | C3 _:1.5 C3:.5 | Ab2 _:2 | D3 D3:.5 D3:.5 D3 | G2 _ G2:.5 G2:.5"
                if text == CA else
                "f Bb2 _:1.5 Bb2:.5 | G2 _:2 | F2 _:1.5 F2:.5 | Bb2 _ Bb2 | Eb3 _:1.5 Eb3:.5 | C3 _:2 | D3 D3:.5 D3:.5 D3 | G2 _ G2:.5 G2:.5"))
        s.now += 8 * m

    bells_a, bells_b = "f G4:3 | _:9 | G4:3 | _:9", "f D4:3 | _:9 | G4:3 | _:9"
    air()
    tune(A, LOUD_A, CA, CALL_A, BELOW_A, [("women", 6, 0)], bells_a)
    tune(B, LOUD_B, CB, CALL_B, BELOW_B, [("violins", 5, 0), ("flute", 0, 1)], bells_b)
    tune(A, LOUD_A, CA, CALL_A, BELOW_A, [("cello", 5, -1), ("horn", 3, -1)], bells_a)
    tune(B, LOUD_B, CB, CALL_B, BELOW_B, [("women", 5, 0), ("violins", 4, 1), ("horns", 2, -1)], bells_b)
    s.ring(0, s.now / m)
    return s
