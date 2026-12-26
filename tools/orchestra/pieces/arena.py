"""The duel. Both sides have the same drums. The hot take plays the same bars as the calm one."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("f A3:1.5^ B3:.5 C4 E4 | D4:3 C4 | ' B3:1.5^ C4:.5 D4 F4 | E4:4<> | ' ff F4:1.5^ E4:.5 D4 A3 | G3:3 F3 | "
     "' f E3:1.5 A3:.5 C4 G#3 | A3:4>")
B = ("f C4:3^ D4:.5 C4:.5 | G3:3 A3 | ' F4:1.5^ E4:.5 D4 F4 | E4:4<> | ' ff A3:1.5^ Bb3:.5 C4 F4 | E4:3 G3 | "
     "' G#3:2^ B3 D4 | E4:4<")
CA, CB = "Am Dm G7 E Dm C Am:2 E:2 Am", "F C Dm Am F C E E"
MARCH = "Am Am F/A E"
UNDER_A = "f E3:2 A3:2 | F3:4 | ' G3:2 B3:2 | G#3:4 | ' A3:2 F3:2 | E3:4 | ' C3:2 E3:2 | E3:4"
UNDER_B = "f A3:4 | E3:4 | ' A3:4 | C4:4 | ' C4:4 | G3:4 | ' E3:2 G#3:2 | B3:4<"
ANSWER_A = ("f _:4 | _ D5:.5. D5:.25. D5:.25. F5:2^ | _:4 | _ E5:.5. E5:.25. E5:.25. G#5:2^ | _:4 | _ C5:.5. C5:.25. C5:.25. E5:2^ | "
            "_:4 | _ A4:.5. A4:.25. A4:.25. E5:2^")
ANSWER_B = ("f _:4 | _ C5:.5. C5:.25. C5:.25. E5:2^ | _:4 | _ A4:.5. A4:.25. A4:.25. E5:2^ | _:4 | _ C5:.5. C5:.25. C5:.25. G5:2^ | "
            "' B4^ D5^ E5^ G#5^ | E5:.5. E5:.25. E5:.25. G#5:3^<")


def write(kind):
    s = Score(bpm=90, meter=4)
    m = s.meter
    hot = kind == "hot"

    def ground(cs, bars, level):
        s.add("celli", figure(cs, "0_000_0_0_000_1_", level, 36), db=0 if hot else 3)
        s.add("basses", figure(cs, "0_0__0_0_0__0_0_", level, 24), db=0 if hot else 3)
        s.add("men", pad(cs, "mp", 3, 52, 5))
        if not hot:
            s.add("violas", figure(cs, "0_12_1_00_12_1_0", "mf", 48), db=1)
            s.add("violins", pad(cs, "p", 2, 66, 5), db=-2)
            s.add("frame", drums("X..o..x...o.o... X..o..x...o.o.oo", bars * m, level=0.95), db=6)
            s.add("gran", drums("X............... X.......x.......", bars * m, level=0.85))
            s.add("log", drums("....x.......x..o", bars * m, level=0.8))
            return
        s.add("violins", figure(cs, "0121012101210123 0121012101213432", "f", 60), db=2)
        s.add("violas", figure(cs, "0012001200120121", "f", 48))
        s.add("men", pad(cs, "f", 4, 55, 5, how="struck", join=False))
        s.add("women", pad(cs, "f", 3, 72, 5))
        s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False), db=-2)
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("gran", drums("X.....X...x..... X.....X...x.x.x.", bars * m))
        s.add("war", drums("X..x..X..xX.x... X..x..X..xX.xxxx", bars * m, level=0.9))
        s.add("sticks", drums("..o...o...o...o. ..o...o...o.oooo", bars * m, level=0.8))
        s.add("anvil", drums("....x.......x...", bars * m, level=0.8))
        s.add("swell", drums("X...", 4), s.now + (bars - 1) * m)

    def march(call):
        cs = chords(MARCH)
        ground(cs, 4, "mf" if not hot else "f")
        s.add("clash", drums("X", 4, level=1 if hot else 0.6), db=0 if hot else -4)
        if call:
            # Two sides, two horns, one word.
            s.add("horn", line("f E3:.5^ A3:.5^ E4:3^> | _:4 | ' F3:.5^ A3:.5^ F4:3^> | _:4"), db=4, lead=True)
            s.add("horn", line("_:4 | f E3:.5 A3:.5 C4:3> | _:4 | ' E3:.5 G#3:.5 B3:3<"), far=0.7, lead=True)
        if hot:
            s.add("horns", line("ff E3:.5^ A3:.5^ E4:3^> | ' E3:.5^ A3:.5^ C4:3^> | ' F3:.5^ A3:.5^ F4:3^> | ' E4:.5^ D4:.5^ B3^ G#3:2^<"), db=2, lead=True)
            s.add("trumpets", line("f _:4 | _:2 A4:.5. A4:.25. A4:.25. C5 | _:4 | E5:.5^ D5:.5^ B4^ E5:2^<"))
        s.add("timpani", line("mf A2 _:2 A2:.5 A2:.5 | A2 _:3 | A2 _:2 A2:.5 A2:.5 | f E3 E3 E3:.5 E3:.5 E3:.25 E3:.25 E3:.25 E3:.25"))
        s.now += 4 * m

    def tune(text, under, answer, cs, who, loud):
        cs_ = chords(cs)
        ground(cs_, 8, "mf" if not hot else "f")
        if not hot:
            for w, db, octave in who:
                s.add(w, line(text), db=db, shift=octave, lead=True)
            s.add("timpani", line(("mf A2 _:3 | D3 _:3 | G2 _:3 | E3 _:2 E3:.5 E3:.5 | D3 _:3 | C3 _:3 | A2 _ E3 _ | A2 _:2 A2:.5 A2:.5")
                                  if cs == CA else
                                  ("mf F2 _:3 | C3 _:3 | D3 _:3 | A2 _:2 A2:.5 A2:.5 | F2 _:3 | C3 _:3 | E3 _:3 | E3 _ E3 E3")))
        else:
            s.add("clash", drums("X............... ................ ................ ................", 8 * m))
            s.add("horns", line(text.replace("f ", "ff ", 1)), db=3, lead=True)
            s.add("trombones", line(text.replace("f ", "ff ", 1)), shift=-1, lead=True)
            for w, db, octave in loud:
                s.add(w, line(text.replace("f ", "ff ", 1)), db=db, shift=octave, lead=True)
            s.add("horns2", line(under), db=0)
            s.add("trumpets", line(answer), db=0)
            s.add("timpani", line(("ff A2 _:2 A2:.5 A2:.5 | D3 _:2.5 D3:.5 | G2 _:2 G2:.5 G2:.5 | E3 _:2 E3:.5 E3:.5 | D3 _:2.5 D3:.5 | C3 _:2 C3:.5 C3:.5 | "
                                   "A2 A2 E3 E3 | A2 _ A2:.5 A2:.5 A2:.25 A2:.25 A2:.25 A2:.25") if cs == CA else
                                  ("ff F2 _:2 F2:.5 F2:.5 | C3 _:2.5 C3:.5 | D3 _:2 D3:.5 D3:.5 | A2 _:2 A2:.5 A2:.5 | F2 _:2.5 F2:.5 | C3 _:2 C3:.5 C3:.5 | "
                                   "E3 E3 E3 E3 | E3 E3 E3:.5 E3:.5 E3:.25 E3:.25 E3:.25 E3:.25")))
        s.now += 8 * m

    march(True)
    tune(A, UNDER_A, ANSWER_A, CA, [("horns", 2, 0)], [])
    tune(B, UNDER_B, ANSWER_B, CB, [("women", 3, 1), ("horn", 0, 0)], [("women", 3, 1)])
    march(False)
    tune(A, UNDER_A, ANSWER_A, CA, [("cello", 3, 0), ("violas", 1, 1), ("horn", -2, 0)], [("women", 2, 1)])
    tune(B, UNDER_B, ANSWER_B, CB, [("horns", 1, 0), ("violins", 0, 1)], [("women", 3, 1), ("violins", 3, 1)])
    s.ring(0, s.now / m)
    return s
