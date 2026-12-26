"""Cerberus, the Threefold Hunger. Three packs hunt each other across the hall: cellos on the right, horns on
the left, trombones and trumpets behind. Each runs, cuts off the way, and howls, one bar after the other."""

from score import Score, bass, chords, drums, figure, lift, line, pad

FANG = "ff E3:1. E3:1. G3:1^ F3:1. F3:1. A3:1^ D3:1. D3:1. F3:1^"
CHASE = "f _:1 B3:1. B3:1. _:1 C4:1. C4:1. _:1 A3:1. B3:1."
HOWL = "ff E4:3^ F4:2 E4 D4:3>"
HUNT = ("ff E4:5^ F#4 G4:3 | G4:2 F#4 E4:3 C4:3 | ' A4:5^ B4 C5:3 | B4:6 F#4:3 | ' fff G4:5^ A4 B4:3 | C5:2 B4 G4:3 E4:3 | "
        "' F4:3^ A4:3 C5:3 | B4:9<")
UNDER = ("f B3:9 | G3:6 G3:3 | ' C4:6 E4:3 | D#4:9 | ' B3:6 E4:3 | E4:6 C4:3 | ' C4:3 F4:3 A4:3 | F#4:9<")
CH = "Em C Am B Em C F B"
RUN = "001001001"


def head(n, bars):
    """One head: the others do the same, a bar behind."""
    return " | ' ".join([FANG, CHASE, HOWL][(i + 3 - n) % 3] for i in range(bars))


def write(kind):
    return second() if kind == "second" else first()


def pulse(s, bars, wild):
    m = s.meter
    s.add("frame", drums("XooxooXoo" if not wild else "XoxXoxXxx", bars * m, m))
    s.add("celli.wood", figure([*chords(" ".join(["E5"] * bars), m)], "011011011", "f", 40, m, stress=3) if not wild else [], db=1)
    s.add("gran", drums("X..x..x.. X..x..x.x" if not wild else "X..X..X.. X..X..X.X", bars * m, m))
    s.add("war", drums("X....x.x. X....x.xx" if not wild else "X.xx.xX.x X.xx.xXxx", bars * m, m, 0.95))
    s.add("anvil", drums("...x..... ......x..", bars * m, m, 0.8))


def first():
    s = Score(bpm=390, meter=9)
    m = s.meter

    # Three growls, from three sides.
    s.add("gong", drums("X........", m, m))
    s.add("gran", drums("X........ ......... X........ X..x..xxx", 4 * m, m))
    s.add("contrabassoon", line("ff E1:36"), db=2)
    s.add("basses.trem", line("f E2:36<"), db=2)
    s.add("celli", line("ff _:9 | E2:9^>"), db=2)
    s.add("horns2", line("ff _:18 | B2:9^>"), db=3)
    s.add("trombones", line("fff _:27 | E3:9^<"), db=3)
    s.add("timpani.cresc", line("ff _:27 E3:9"))
    s.add("swell", drums("X", 9, 9), 3 * m)
    s.now += 4 * m

    def hunt(add):
        cs = chords(" ".join(["Em:3 F:3 Dm:3"] * 9), 3)
        pulse(s, 9, 0)
        s.add("celli", line(head(0, 9)), db=4, lead=True)
        s.add("violas", line(head(0, 9)), db=2, lead=True)
        s.add("horns2", line(head(1, 9)), db=5, lead=True)
        s.add("trombones", line(head(2, 9)), db=8, lead=True)
        s.add("trumpets", line(head(2, 9)), db=1, lead=True)
        s.add("basses", figure(cs, "0_00_00_0", "f", 26, m, stress=3))
        if add:
            # The bows come after them.
            s.add("violins", figure(cs, "012012012", "f", 59, m, stress=3), db=1)
            s.add("men", pad(cs, "f", 3, 52, 5, how="struck", join=False))
            s.add("tuba", bass(cs, "f", 29, "struck"))
            s.add("horns", line(" | ' ".join(["f _:9 | _:9 | ff B4:3^ C5:3 A4:3>"] * 3)), db=2)
            s.add("trumpets", line(" | ' ".join(["f E4:1. E4:1. G4:1^ F4:1. F4:1. A4:1^ D4:1. D4:1. F4:1^ | _:9 | _:9"] * 3)), db=-1)
        s.add("timpani", line(" | ".join(["f E3:3 F3:3 D3:3"] * 9)), db=-2)
        s.add("swell", drums("X", 9, 9), s.now + 8 * m)
        s.now += 9 * m

    def howl(last):
        cs = chords(CH, m)
        pulse(s, 8, 0)
        s.add("clash", drums("X", m, m))
        s.add("horns", line(HUNT), db=3, lead=True)
        s.add("trombones", line(HUNT), shift=-1, db=1, lead=True)
        s.add("horns2", line(UNDER))
        s.add("tuba", bass(cs, "ff", 29, "struck"))
        s.add("celli", figure(cs, RUN, "f", 36, m, stress=3), db=1)
        s.add("violas", figure(cs, "012012012", "f", 48, m, stress=3))
        s.add("basses", figure(cs, "0__0__0_0", "f", 26, m))
        s.add("men", pad(cs, "ff", 4, 54, 5))
        s.add("timpani", line("ff E3:3 _:3 E3:3 | C3:3 _:3 C3:3 | A2:3 _:3 A2:3 | B2:3 B2:3 B2:3 | E3:3 _:3 E3:3 | C3:3 _:3 C3:3 | F3:3 F3:3 F3:3 | "
                              "B2 B2 B2 B2 B2 B2 B2:.5 B2:.5 B2:.5 B2:.5 B2:.5 B2:.5"))
        if last:
            s.add("gong", drums("X", m, m))
            s.add("women", line(HUNT), shift=1, db=2, lead=True)
            s.add("violins", line(HUNT), shift=1, db=2, lead=True)
            s.add("trumpets", line("f _:6 E4 F#4 G4 | G4:9^ | ' _:6 A4 B4 C5 | B4:9^ | ' _:6 E5 F#5 G5 | G5:9^ | ' A4:3^ C5:3^ F5:3^ | D#5:9^<"))
        else:
            s.add("violins", figure(cs, "345345345", "f", 59, m, stress=3), db=2)
        s.add("swell", drums("X", 9, 9), s.now + 7 * m)
        s.now += 8 * m

    hunt(0)
    howl(0)
    hunt(1)
    howl(0)
    howl(1)
    s.ring(4, s.now / m)
    return s


def second():
    """They have closed in. Each howls before the last one is done."""
    s = Score(bpm=440, meter=9)
    m = s.meter
    ONE = "ff E4:6^> _:3 | ' G4:6^> _:3 | ' F4:6^> _:3 | ' A4:6^> _:3 | ' D4:6^> _:3 | ' F4:6^> _:3 | ' F4:6^> _:3 | ' D#4:9^<"
    TWO = "ff _:3 B4:6^> | ' _:3 B4:6^> | ' _:3 C5:6^> | ' _:3 C5:6^> | ' _:3 A4:6^> | ' _:3 A4:6^> | ' _:3 C5:6^> | ' _:3 B4:6^<"
    THREE = "ff _:6 E5:3^> | ' _:6 D5:3^> | ' _:6 F5:3^> | ' _:6 E5:3^> | ' _:6 D5:3^> | ' _:6 F5:3^> | ' _:6 A4:3^> | ' _:6 F#4:3^<"

    def close(add):
        cs = lift(chords("Em Em F F Dm Dm F B", m), 1)
        pulse(s, 8, 1)
        s.add("clash", drums("X........ ......... ......... .........", 8 * m, m))
        s.add("women", line(THREE), up=1, db=4, lead=True)
        s.add("horns", line(ONE), up=1, db=7, lead=True)
        s.add("horns2", line(TWO), up=1, db=9, lead=True)
        s.add("trumpets", line(THREE), up=1, db=9, lead=True)
        s.add("trombones", pad(cs, "ff", 3, 48, 5, how="struck", join=False), db=1)
        s.add("tuba", bass(cs, "ff", 29, "struck"))
        s.add("celli", figure(cs, "0_00_00_0", "f", 36, m, stress=3), db=1)
        s.add("violas", figure(cs, "1_11_1_11", "f", 48, m, stress=3))
        s.add("violins", figure(cs, "_22_2222_" if not add else "543543543", "f", 60, m, stress=3), db=1)
        s.add("basses", figure(cs, "0__0__0__", "f", 26, m))
        s.add("men", pad(cs, "ff", 4, 54, 5, how="struck", join=False))
        s.add("timpani", line("ff F3:3 F3:3 F3:3 | F3:9 | F#3:3 F#3:3 F#3:3 | F#3:9 | Eb3:3 Eb3:3 Eb3:3 | Eb3:9 | F#3:3 F#3:3 F#3:3 | C3 C3 C3 C3 C3 C3 C3 C3 C3"))
        s.now += 8 * m

    def kill(last):
        cs = lift(chords(CH, m), 1)
        pulse(s, 8, 1)
        s.add("clash", drums("X........ ......... ......... .........", 8 * m, m))
        s.add("horns", line(HUNT), up=1, db=4, lead=True)
        s.add("trombones", line(HUNT), up=-11, db=2, lead=True)
        s.add("violins", line(HUNT), up=13, db=3, lead=True)
        s.add("horns2", line(UNDER), up=1, db=1)
        s.add("tuba", bass(cs, "ff", 29, "struck"))
        s.add("violas", figure(cs, "012012012", "f", 48, m, stress=3), db=1)
        s.add("celli", figure(cs, RUN, "f", 36, m, stress=3), db=1)
        s.add("basses", figure(cs, "0__0__0__", "f", 26, m))
        s.add("men", pad(cs, "ff", 4, 54, 5))
        if last:
            s.add("women", line(HUNT), up=13, db=3, lead=True)
            s.add("trumpets", line("f _:6 E4 F#4 G4 | G4:9^ | ' _:6 A4 B4 C5 | B4:9^ | ' _:6 E5 F#5 G5 | G5:9^ | ' A4:3^ C5:3^ F5:3^ | D#5:9^<"), up=1, db=1)
            s.add("organ", pad(cs, "f", 4, 54, 7))
        else:
            s.add("women", pad(cs, "f", 3, 72, 5))
        s.add("timpani", line("ff F3:3 _:3 F3:3 | Db3:3 _:3 Db3:3 | Bb2:3 _:3 Bb2:3 | C3:3 C3:3 C3:3 | F3:3 _:3 F3:3 | Db3:3 _:3 Db3:3 | F#3:3 F#3:3 F#3:3 | "
                              "C3 C3 C3 C3 C3 C3 C3:.5 C3:.5 C3:.5 C3:.5 C3:.5 C3:.5"))
        s.add("swell", drums("X", 9, 9), s.now + 7 * m)
        s.now += 8 * m

    close(0)
    kill(0)
    close(1)
    kill(1)
    s.ring(0, s.now / m)
    return s
