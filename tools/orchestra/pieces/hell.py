"""Hell hunts slowly. It has the scent, and it has the night. The hot take plays the same bars as the calm one."""

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf D3:3 Eb3 | D3:2 C3:1.5 G2:.5 | ' Bb2:3 C3 | D3:2 Eb3:2< | ' f F3:2.5 Eb3:.5 D3 | C3:3 D3 | "
     "' mf Eb3:1.5 D3:.5 Bb2:2 | D3:4>")
B = ("mf G3:3 A3 | Bb3:2 G3 Eb3 | ' D3:3 F3 | A3:4<> | ' f G3:2.5 F3:.5 Eb3 | D3:2 Bb2:2 | "
     "' mf Eb3:2 F3 Eb3 | D3:4>")
HOT_A = ("ff D4:3^ Eb4 | D4:2 C4:1.5 G3:.5 | ' Bb3:3^ C4 | D4:2 Eb4:2< | ' fff F4:2.5^ Eb4:.5 D4 | C4:3 D4 | "
         "' ff Eb4:1.5^ D4:.5 Bb3:2 | D4:4^>")
HOT_B = ("ff G4:3^ A4 | Bb4:2 G4 Eb4 | ' D4:3^ F4 | A4:4<> | ' fff G4:2.5^ F4:.5 Eb4 | D4:2 Bb3:2 | "
         "' ff Eb4:2^ F4 Eb4 | D4:4^>")
CA = "Dm Dm:2 Cm:2 Bb Gm:2 Eb:2 Dm Cm Eb Dm"
CB = "Gm Gm:2 Eb:2 Bb F Cm Cm:2 Bb:2 Eb D5"
# What answers in the long notes.
ANSWER_A = "f _:4 | _:2 G4:.5^ Eb4:.5 C4 | _:4 | _:2 G4:.5^ Ab4:.5 Bb4 | _:4 | _:2 G4:.5^ Eb4:.5 G4 | _:4 | _ A4:.5. A4:.5. D5:2^"
ANSWER_B = "f _:4 | _:2 G4:.5^ Bb4:.5 Eb5 | _:4 | _:2 C5:.5^ A4:.5 F4 | _:4 | _:2 D5:.5^ C5:.5 Bb4 | _:4 | _ A4:.5. A4:.5. D5:2^"


def write(kind):
    s = Score(bpm=64, meter=4)
    m = s.meter
    hot = kind == "hot"

    def ground(cs, bars, level):
        """What is always there: a floor, breath, and somebody walking."""
        s.add("basses", bass(cs, level, 26))
        s.add("contrabassoon", bass(cs, level, 26), db=-2)
        s.add("men", pad(cs, level, 3, 50, 5, ((0, 0.75), (0.5, 1.05), (1, 0.75))))
        s.add("celli.trem", pad(cs, "p", 2, 45, 7))
        if not hot:
            s.add("frame", drums("X..x........x... X..x........x.o.", bars * m, level=0.9), db=3)
            s.add("gran", drums("x............... ................", bars * m, level=0.9))
            # Bones, and a cold wind over them.
            s.add("celli.wood", figure(cs, "______0_________ ______0_____0_0_", "mf", 38))
            s.add("violins.harm", pad(cs, "mf", 2, 84, 5, ((0, 0.6), (0.5, 1.1), (1, 0.6))), db=2)
            return
        s.add("celli", figure(cs, "0_00_0001_00_010", "f", 36))
        s.add("basses", figure(cs, "0_00_000__00_0__", "f", 24))
        s.add("violas", figure(cs, "0121012101210123", "mf", 48))
        s.add("trombones", pad(cs, "f", 3, 50, 5, how="struck", join=False), db=-1)
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("gran", drums("X.....X...x..... X.....X...x...x.", bars * m))
        s.add("war", drums("X..x..x...x..x.. X..x..x...x.x.xx", bars * m, level=0.9))
        s.add("frame", drums("X..xo.x.X..xo.xo", bars * m))
        s.add("anvil", drums("....x.......x... ....x.......x..o", bars * m, level=0.9), db=4)
        s.add("swell", drums("X...", 4), s.now + (bars - 1) * m)

    def drone(text, call):
        cs = chords(text)
        ground(cs, 4, "mf")
        s.add("horn", line(call), far=0.75)
        s.add("gong", drums("X", 4, level=0.7), db=-4)
        s.add("violins.trem", pad(cs, "mp" if not hot else "mf", 2, 66, 6, ((0, 0.5), (1, 1.1))))
        if hot:
            s.add("horns", line("f _:4 | D4:.5^ Eb4:.5^ D4:3^> | _:4 | ff D4:.5^ Eb4:.5^ F4:1^ A4:2^<"), db=4, lead=True)
            s.add("timpani", line("f D3 _:2 D3:.5 D3:.5 | D3 _:3 | D3 _:2 D3:.5 D3:.5 | D3 D3 D3:.5 D3:.5 D3:.25 D3:.25 D3:.25 D3:.25"))
        s.now += 4 * m

    def tune(calm, loud, answer, text, who):
        cs = chords(text)
        ground(cs, 8, "mf")
        s.add("violins", pad(cs, "p", 2, 64, 5), db=-2)
        s.add("violas", pad(cs, "p", 2, 55, 6))
        if not hot:
            for w, db, octave in who:
                s.add(w, line(calm), db=db, shift=octave, lead=True)
        else:
            s.add("clash", drums("X", 4))
            s.add("horns", line(loud), db=3, lead=True)
            s.add("trombones", line(loud), shift=-1, lead=True)
            s.add("horns2", line(answer), db=1)
            s.add("trumpets", line(answer), db=0)
            s.add("violins", figure(cs, "3432343234323456", "f", 60), db=3)
            s.add("timpani", line("f D3 _:2.5 D3:.5 | _:3 A2 | D3 _:2.5 D3:.5 | _:2 A2 A2 | D3 _:2.5 D3:.5 | _:3 C3 | Eb3 _:2.5 Eb3:.5 | D3 D3 D3:.5 D3:.5 D3:.5 D3:.5"
                                  if text == CA else
                                  "f G2 _:2.5 G2:.5 | _:3 Eb3 | Bb2 _:2.5 Bb2:.5 | F2 _:2 F2 | C3 _:2.5 C3:.5 | _:3 Bb2 | Eb3 _:2.5 Eb3:.5 | D3 D3 D3:.5 D3:.5 D3:.5 D3:.5"))
        s.now += 8 * m

    drone("D5 D5 Eb/D D5", "_:4 | mf D4:1.5 Eb4:.5 D4:2> | _:8")
    tune(A, HOT_A, ANSWER_A, CA, [("cello", 5, 0), ("bass-clarinet", 0, 0)])
    tune(B, HOT_B, ANSWER_B, CB, [("horns", 3, 0), ("horn", -2, 0)])
    drone("D5 D5 Cm/D D5", "mf A3:.5 D4:.5 Eb4:3> | _:4 | ' A3:.5 D4:.5 G4 Eb4:2> | _:4")
    if hot:
        # The whole of Hell sings with them now.
        s.add("women", line(HOT_A), shift=1, db=1, lead=True)
    tune(A, HOT_A, ANSWER_A, CA, [("horns", 4, 1), ("men", 5, 1), ("cello", 1, 0)])
    s.ring(0, s.now / m)
    return s
