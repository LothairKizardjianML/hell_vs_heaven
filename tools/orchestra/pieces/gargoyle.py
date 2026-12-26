"""Malgrith, the Perched Stone. It is a statue. It is still a statue. It is not a statue. Low strings, silence,
wood on string, and then everything falls at once and hits the ground on the fourth beat."""

import re

from score import Score, bass, chords, drums, figure, line, pad

A = ("mf Eb3:2 F3:.5 F#3:.5 B3:2< | Bb3:3 _:2 | ' f Ab3:2 F#3:.5 F3:.5 D3:2< | Eb3:3 _:2 | "
     "' F#3:2 Ab3:.5 Bb3:.5 E4:2< | Eb4:3 _:2 | ' B3:1.5 Bb3:.5 Ab3 F3 D3 | Eb3:3 _:2")
STRUCK = re.sub(r"(Eb3|Ab3|F#3):2 ", r"\1:2^ ", A.replace("mf", "ff").replace("' f ", "' ff ")).replace("B3:1.5", "B3:1.5^")
CA = "Ebm:3 B:2 Ebm/Bb Abm:3 Bb:2 Ebm B:3 E:2 B Abm:3 Bb:2 Ebm"
CB = "Ebm E Ebm D Ebm B E Bb"
# A dive: everything falls at once.
DIVE = "ff Bb4:.125 Ab4:.125 F#4:.125 F4:.125 Eb4:.125 D4:.125 B3:.125 Bb3:.125"
FALL = f"_:7 {DIVE} _:17 {DIVE} _:12"
CIRCLE = ("ff Bb4:2^ A4 Ab4 G4 | B4:2^ G#4:3 | ' Eb4:2^ D4 Db4 C4 | D4:2^ A3:3 | ' Bb4:2^ A4 Ab4 G4 | F#4:2^ Eb4:3 | "
          "' E4:2^ Eb4 D4 B3 | Bb3:5^<")


def write(kind):
    return second() if kind == "second" else first()


def first():
    s = Score(bpm=72, meter=5)
    m = s.meter

    def still(deep):
        s.add("ratchet", drums("x.... ...o.", 2 * m, m, 0.8))
        s.add("log", drums("...o. .o..x", 2 * m, m, 0.8), far=0.4)
        s.add("celli.wood", line("f _:2.5 Eb3:.25 Eb3:.25 _:3 | Bb2:.25 _:1.75 Eb3:.25 Eb3:.25 Eb3:.25 _:.25 F#3:.25"), db=2)
        s.add("contrabassoon", line("f Eb1:10"), db=2)
        s.add("basses.trem", line("mp Eb2:10<>"), db=2)
        s.add("violins.harm", line("mp Bb5:5<> | ' B5:5<"))
        s.add("gong", drums("x....", m, m), db=-2)
        s.add("horn", line("f _:1 Bb3:.5 Eb4:.5 E4:3> | _:5"), far=0.8)
        if deep:
            s.add("men", line("f Eb3:5<> | ' E3:5<"), db=2)
            s.add("gran", drums("X.... x..xx", 2 * m, m))
        s.now += 2 * m

    def creep(who, step):
        cs = chords(CA, m)
        for w, octave, db in who:
            s.add(w, line(A if step < 2 else STRUCK), shift=octave, db=db, lead=True)
        s.add("violins", line(FALL), db=6)
        s.add("violas", line(FALL), db=4)
        s.add("celli", line(FALL), shift=-1, db=1)
        # The weight.
        s.add("trombones", line("fff _:8 Bb2:2^> _:8 Eb3:2^> _:8 B2:2^> _:8 Eb3:2^>"), db=3)
        s.add("tuba", line("fff _:8 Bb1:2^> _:8 Eb2:2^> _:8 B1:2^> _:8 Eb2:2^>"), db=3)
        s.add("horns", line("ff _:8 Bb3:2^> | ' _:8 Eb4:2^> | ' _:8 F#4:2^> | ' _:8 Eb4:2^>") if step == 0 else [])
        s.add("gran", drums("..... ...X.", 8 * m, m), db=2)
        s.add("war", drums("..... ...X.", 8 * m, m), db=2)
        s.add("log", drums("....o ...Xo", 8 * m, m), db=2)
        s.add("ratchet", drums("..... ....o ..... ..... ....x ..... ..... ....o", 8 * m, m, 0.8))
        s.add("timpani", line("ff " + " ".join(f"_:8 {n}:2" for n in ("Bb2", "Eb3", "B2", "Eb3"))))
        s.add("contrabassoon", bass(cs, "mf", 26), db=1)
        s.add("basses.trem", bass(cs, "mp", 26), db=1)
        if step:
            # The hotter it gets, the less it can pretend.
            s.add("celli.wood", figure(cs, "0_00_0__0_ 00_0_00_0_", "f", 39, m), db=5)
            s.add("basses", figure(cs, "0_00_0__0_ 00_0_00_0_", "mf", 27, m))
            s.add("frame", drums("x..x..x... X..x..x.xx", 8 * m, m, 0.95), db=5)
            s.add("men", pad(cs, "mf", 3, 51, 5, ((0, 0.7), (1, 1.1))))
            s.add("violins.trem", pad(cs, "mf", 3, 67, 5, ((0, 0.6), (1, 1.15))), db=4)
        if step == 2:
            s.add("celli", figure(cs, "0010100101 0010100121", "f", 39, m), db=1)
            s.add("violas", figure(cs, "0121012101", "f", 48, m))
            s.add("war", drums("x.....x... X..x....xx", 8 * m, m))
            s.add("women", pad(cs, "f", 3, 71, 5, ((0, 0.7), (1, 1.1))))
            s.add("trumpets", line("f _:8 Bb4:2^< | ' B4:3^ _:5 Eb5:2^< | ' F#5:3^ _:5 F#5:2^< | ' F5:5^< | Eb5:3^ _:2"), db=4)
            s.add("clash", drums("..... ...X.", 8 * m, m))
        s.now += 8 * m

    still(0)
    creep([("cello", 0, 5), ("celli", 0, 0), ("bass-clarinet", 0, 1)], 0)
    still(1)
    creep([("horns", 0, 2), ("celli", 0, 1)], 1)
    creep([("horns", 1, 2), ("trombones", 0, 1), ("celli", 0, -1)], 2)
    s.dial = [(0, 4), (50, 2), (100, 0)]
    s.ring(0, s.now / m)
    return s


def second():
    """It does not pretend any more. It circles, and it falls, again and again."""
    s = Score(bpm=156, meter=5)
    m = s.meter

    def beat(cs, bars):
        s.add("celli", figure(cs, "0010100101 0010100121", "f", 39, m), db=1)
        s.add("celli.wood", figure(cs, "0010100101 0010100121", "f", 39, m), db=1)
        s.add("basses", figure(cs, "0__0__0___ 0__0__0_0_", "f", 27, m))
        s.add("gran", drums("X...x..... X...X.X...", bars * m, m))
        s.add("war", drums("X..xX..x.. X..xX..xxx", bars * m, m))
        s.add("log", drums("....X ..x.X", bars * m, m), db=1)
        s.add("frame", drums("x.x.xx.x.x", bars * m, m, 0.9))
        s.add("tuba", bass(cs, "f", 29, "struck"))
        s.add("swell", drums("X", 5, 5), s.now + (bars - 1) * m)

    def drop():
        cs = chords("Eb5 Eb5", m)
        beat(cs, 2)
        s.add("clash", drums("X.... .....", 2 * m, m))
        s.add("gong", drums("X", m, m))
        s.add("horns", line("fff Eb4:2^ E4:3^> | ' Eb4:2^ Bb4:3^<"), db=3, lead=True)
        s.add("trombones", line("fff Eb3:2^ E3:3^> | ' Eb3:2^ Bb3:3^<"), db=1, lead=True)
        s.add("violins", line("ff " + "Bb5:.25 A5:.25 Ab5:.25 G5:.25 F#5:.25 F5:.25 E5:.25 Eb5:.25 " + "_:3 | " + "Bb5:.25 A5:.25 Ab5:.25 G5:.25 F#5:.25 F5:.25 E5:.25 Eb5:.25 " + "_:3"), db=3)
        s.add("timpani", line("ff Eb3:2 Eb3 Eb3 Eb3 | Eb3 Eb3 Eb3:.5 Eb3:.5 Eb3:.5 Eb3:.5 Eb3:.5 Eb3:.5"))
        s.now += 2 * m

    def climb(high):
        cs = chords(CA, m)
        beat(cs, 8)
        s.add("clash", drums("X.... ..... ..... .....", 8 * m, m))
        s.add("horns", line(STRUCK), shift=1, db=4, lead=True)
        s.add("trombones", line(STRUCK), db=3, lead=True)
        s.add("violas", figure(cs, "0121012101", "f", 48, m))
        s.add("violins", figure(cs, "3432343234 3432345654" if high else "0121012101", "f", 60, m), db=2)
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("trumpets", line("f _:7 Bb4:.5. Bb4:.5. Bb4:2^ | _:7 Eb5:.5. Eb5:.5. Eb5:2^ | _:7 F#5:.5. F#5:.5. F#5:2^ | _:7 Eb5:.5. Eb5:.5. Eb5:2^"))
        if high:
            s.add("women", line(STRUCK), shift=2, db=4, lead=True)
            s.add("organ", pad(cs, "f", 4, 54, 7))
        s.add("timpani", line("ff " + " | ".join(f"{a}:3 {b}:2 | {c}:3 {c} {c}" for a, b, c in (("Eb3", "B2", "Bb2"), ("Ab2", "Bb2", "Eb3"), ("B2", "E3", "B2"), ("Ab2", "Bb2", "Eb3")))))
        s.now += 8 * m

    def circle(last):
        cs = chords(CB, m)
        beat(cs, 8)
        s.add("clash", drums("X.... .....", 8 * m, m))
        s.add("violins", line(CIRCLE), shift=1, db=5, lead=True)
        s.add("horns", line(CIRCLE), db=3, lead=True)
        s.add("violas", line(CIRCLE), db=1, lead=True)
        s.add("trombones", line("fff Eb3:5^> | E3:5^> | Eb3:5^> | D3:5^> | Eb3:5^> | B2:5^> | E3:5^> | Bb2:5^<"), db=3)
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("women", pad(cs, "f", 3, 72, 5) if not last else line(CIRCLE), shift=1 if last else 0, db=3 if last else 0)
        if last:
            s.add("bells", line("f Eb4:5 | _:5 | Eb4:5 | _:5 | Eb4:5 | _:5 | E4:5 | Bb4:5"))
            s.add("trumpets", line("f Eb5:5^> | ' E5:5^> | ' Eb5:5^> | ' D5:5^> | ' Eb5:5^> | ' F#5:5^> | ' G#5:5^> | ' F5:5^<"))
        s.add("timpani", line("ff Eb3:2 Eb3:3 | E3:2 E3:3 | Eb3:2 Eb3:3 | D3:2 D3:3 | Eb3:2 Eb3:3 | B2:2 B2:3 | E3:2 E3:3 | Bb2 Bb2 Bb2 Bb2:.5 Bb2:.5 Bb2:.5 Bb2:.5"))
        s.now += 8 * m

    drop()
    climb(0)
    circle(0)
    drop()
    climb(1)
    circle(1)
    s.ring(2, s.now / m)
    return s
