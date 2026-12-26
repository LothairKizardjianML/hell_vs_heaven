"""Who sits where, and which recordings each of them plays from."""

from dataclasses import dataclass


@dataclass
class Desk:
    """One group of people. `loud` takes over from `soft` as the music gets louder."""

    soft: str
    loud: str = ""
    db: float = 0
    pan: float = 0
    late: float = 0
    # Takes the recording of a neighbouring note, so that two desks are not the same people twice.
    other: int = 0


@dataclass
class Player:
    seat: tuple
    db: float
    held: tuple = ()
    short: tuple = ()
    wet: float = 0.3
    # Seconds in which a held note lets go.
    release: float = 0.3
    width: float = 0.7
    # Hertz below which there is nothing of it but noise.
    floor: float = 60


STRINGS = dict(release=0.32, wet=0.3)
BRASS = dict(release=0.22, wet=0.34)
PLAYERS = {
    # Eight horns, as in the films: a section, the section behind it, and two who play for themselves.
    "horns": Player((-3.5, 11), 1, (
        Desk("horns.mp", "horns.ff", 0, -0.12), Desk("horns.mp", "horns.ff", -3.5, 0.3, 0.014, 1),
        Desk("horn", "horn", -8, -0.35, 0.008), Desk("horn2.mf", "horn2.ff", -7, 0.05, 0.005)),
        (Desk("horns.short", "", 0, -0.1), Desk("horn2.short", "", -5, 0.2, 0.006)), floor=70, **BRASS),
    "horns2": Player((-6, 12), -2, (
        Desk("horns.mp", "horns.ff", 0, -0.45, 0.006, 1), Desk("horn", "horn", -5, -0.2, 0.012)),
        (Desk("horns.short", "", 0, -0.45),), floor=70, **BRASS),
    "horn": Player((-3, 10), -4, (Desk("horn2.mf", "horn2.ff", 0, -0.1), Desk("horn", "horn", -4, -0.1, 0.01)), (),
                   floor=70, release=0.3, wet=0.42),
    "trumpets": Player((3, 12), 2, (Desk("trumpets", "", 0, 0.25),), (Desk("trumpets.short", "", 0, 0.25),),
                       floor=140, **BRASS),
    "trombones": Player((5.5, 12), -4, (
        Desk("trombones", "", 0, 0.35), Desk("trombone2.mf", "trombone2.ff", -5, 0.5, 0.008),
        Desk("bass-trombone", "", -6, 0.55, 0.01)),
        (Desk("trombones.short", "", 0, 0.35), Desk("trombone2.short", "", -4, 0.5, 0.006)), floor=45, **BRASS),
    "tuba": Player((7.5, 12), -3, (Desk("tuba", "", 0, 0.5),), (Desk("tuba.short", "", 0, 0.5),), floor=35, **BRASS),
    "violins": Player((-6, 5), -3, (
        Desk("violins1", "", 0, -0.5), Desk("violins2", "", -1.5, -0.15, 0.012, 1), Desk("violins3", "", -5, -0.35, 0.006)),
        (Desk("violins1.short", "", 0, -0.5), Desk("violins2.short", "", -1, -0.1, 0.008),
         Desk("violins3.short", "", -4, -0.3, 0.004)), floor=170, **STRINGS),
    "violins.trem": Player((-6, 5), -4, (Desk("violins1.trem", "", 0, -0.5), Desk("violins2.trem", "", -1, -0.05, 0.01)),
                           floor=170, **STRINGS),
    "violas": Player((1.5, 6), 0, (Desk("violas", "", 0, 0.12), Desk("violas3", "", -4, 0.25, 0.008)),
                     (Desk("violas.short", "", 0, 0.12), Desk("violas3.short", "", -3, 0.25, 0.006)), floor=110, **STRINGS),
    "violas.trem": Player((1.5, 6), -5, (Desk("violas.trem", "", 0, 0.12),), floor=110, **STRINGS),
    "celli": Player((5, 5), 3, (Desk("celli", "", 0, 0.4), Desk("celli3", "", -4, 0.3, 0.008)),
                    (Desk("celli.short", "", 0, 0.4), Desk("celli3.short", "", -2, 0.3, 0.006)), floor=55, **STRINGS),
    "celli.trem": Player((5, 5), -4, (Desk("celli.trem", "", 0, 0.4),), floor=55, **STRINGS),
    "basses": Player((8, 7), 2, (Desk("basses", "", 0, 0.45),),
                     (Desk("basses.short", "", 0, 0.45), Desk("bass3.short", "", -4, 0.4, 0.004)), floor=30, **STRINGS),
    "basses.trem": Player((8, 7), -4, (Desk("basses.trem", "", 0, 0.45),), floor=30, **STRINGS),
    "cello": Player((2, 3), -3, (Desk("cello", "", 0, 0.1),), floor=60, release=0.35, wet=0.36),
    # Those who step forward and play alone.
    "fiddle": Player((-2, 3), -1, (Desk("fiddle", "", 0, -0.12),), (Desk("fiddle.short", "", 0, -0.12),), floor=170,
                     release=0.3, wet=0.36),
    "flute": Player((-1.5, 6), -3, (Desk("flute", "", 0, -0.12),), floor=200, release=0.22, wet=0.4),
    "cor-anglais": Player((1.5, 6), -3, (Desk("cor-anglais", "", 0, 0.1),), floor=140, release=0.22, wet=0.38),
    "bass-clarinet": Player((1, 5), -1, (Desk("bass-clarinet", "", 0, 0.08),), floor=55, release=0.2, wet=0.32),
    "contrabassoon": Player((3, 9), -4, (Desk("contrabassoon", "", 0, 0.25),), floor=28, release=0.2, wet=0.28),
    "celeste": Player((-6, 8), -6, (), (Desk("celeste", "", 0, -0.4),), wet=0.36, floor=200),
    "crotales": Player((6, 11), -12, (), (Desk("crotales", "", 0, 0.45),), wet=0.42, floor=500),
    "glock": Player((-5, 12), -10, (), (Desk("glock", "", 0, -0.35),), wet=0.36, floor=400),
    # The same strings, played in other ways: plucked, at half their string, and with the wood of the bow.
    "violins.pizz": Player((-6, 5), -3, (), (Desk("violins1.pizz", "", 0, -0.45),), wet=0.32, floor=170),
    "violas.pizz": Player((1.5, 6), -1, (), (Desk("violas.pizz", "", 0, 0.12),), wet=0.32, floor=110),
    "celli.pizz": Player((5, 5), 1, (), (Desk("celli.pizz", "", 0, 0.4),), wet=0.3, floor=55),
    "basses.pizz": Player((8, 7), 2, (), (Desk("basses.pizz", "", 0, 0.45),), wet=0.28, floor=32),
    "violins.harm": Player((-6, 5), -8, (Desk("violins1.harm", "", 0, -0.45),), floor=400, release=0.4, wet=0.45),
    "violas.harm": Player((1.5, 6), -8, (Desk("violas.harm", "", 0, 0.15),), floor=300, release=0.4, wet=0.45),
    "celli.harm": Player((5, 5), -8, (Desk("celli.harm", "", 0, 0.45),), floor=200, release=0.4, wet=0.45),
    "violas.wood": Player((-3, 6), 0, (), (Desk("violas.wood", "", 0, -0.35),), wet=0.3, floor=110),
    "celli.wood": Player((5, 5), 1, (), (Desk("celli.wood", "", 0, 0.4), Desk("basses.wood", "", -4, 0.45)), wet=0.28,
                         floor=60),
    "frame": Player((-2, 8), 5, (), (Desk("frame", "", 0, -0.2), Desk("frame.high", "", -7, 0.25, 0.004)), wet=0.24,
                    floor=45),
    "log": Player((3, 11), 2, (), (Desk("log", "", 0, 0.3), Desk("log.high", "", -5, -0.1, 0.004)), wet=0.3, floor=60),
    "block": Player((-4, 12), -7, (), (Desk("block", "", 0, -0.35),), wet=0.34, floor=200),
    "ratchet": Player((7, 13), -8, (), (Desk("ratchet", "", 0, 0.5),), wet=0.4, floor=90),
    "triangle": Player((-5, 14), -14, (), (Desk("triangle", "", 0, -0.35),), wet=0.36, floor=800),
    "men": Player((3.5, 17), -10, (Desk("men", "", 0, 0.3), Desk("men", "", -2, -0.1, 0.02, 1)), floor=85,
                  release=0.45, wet=0.46, width=1),
    "women": Player((-3.5, 17), -6, (Desk("women", "", 0, -0.3), Desk("women", "", -2, 0.1, 0.02, 1)), floor=180,
                    release=0.45, wet=0.46, width=1),
    "organ": Player((0, 24), -10, (Desk("organ", "", 0, 0),), floor=30, release=0.3, wet=0.5, width=1),
    "bassoons": Player((1.5, 9), -6, (Desk("bassoons", "", 0, 0.1),), floor=55, release=0.2, wet=0.3),
    "clarinets": Player((-1.5, 9), -6, (Desk("clarinets", "", 0, -0.1),), floor=130, release=0.2, wet=0.3),
    "oboes": Player((1, 8), -7, (Desk("oboes", "", 0, 0.05),), floor=200, release=0.2, wet=0.3),
    "flutes": Player((-1, 8), -7, (Desk("flutes", "", 0, -0.05),), floor=220, release=0.2, wet=0.3),
    "harp": Player((-8, 7), -4, (), (Desk("harp", "", 0, -0.5),), wet=0.35, floor=60),
    "timpani": Player((-1.5, 14), 8, (), (Desk("timpani.mf", "timpani.f", 0, -0.1),), wet=0.24, floor=45),
    "timpani.roll": Player((-1.5, 14), -2, (), (Desk("timpani.roll", "", 0, -0.1),), wet=0.3, floor=45),
    "timpani.cresc": Player((-1.5, 14), -1, (), (Desk("timpani.cresc", "", 0, -0.1),), wet=0.3, floor=45),
    "gran": Player((4, 15), 9, (), (Desk("gran", "", 0, 0.1), Desk("gran2", "", -3, 0.05)), wet=0.2, floor=26),
    "war": Player((-4, 15), 6.5, (), (Desk("war", "", 0, -0.35), Desk("tenor", "", -3, 0.3, 0.004)), wet=0.26, floor=45),
    "sticks": Player((0, 15), 6, (), (Desk("tenor", "", 0, 0.45), Desk("war.sticks", "", -2, -0.45, 0.003)), wet=0.28,
                     floor=70),
    "snare": Player((2, 14), -9, (), (Desk("snare", "", 0, 0.2),), wet=0.34, floor=120),
    "gong": Player((6, 16), 4, (), (Desk("gong", "", 0, 0.4),), wet=0.25, floor=35),
    "clash": Player((2.5, 16), 3, (), (Desk("clash", "", 0, 0.15),), wet=0.25, floor=180),
    "swell": Player((-2, 16), -2, (), (Desk("cymbal.swell", "", 0, -0.2),), wet=0.25, floor=180),
    "anvil": Player((8, 13), 0, (), (Desk("anvil", "", 0, 0.6),), wet=0.34, floor=250),
    "bells": Player((-8, 15), 1, (), (Desk("bells", "", 0, -0.55),), wet=0.36, floor=90),
}
