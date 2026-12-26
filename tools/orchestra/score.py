"""How the music is written down, as in `src/audio/music/score.ts`, for people who have real hands.

`D4:1.5` is held for one and a half beats, `_` is a rest, `'` is a breath, `mf` a strength. `D4:4<` grows,
`D4:4>` lets go, `D4:.5.` is short, `D4:2^` is struck. Chords read `Cm:4 Ab/C:2`, rhythms `X..x..o.`.
"""

import re
from dataclasses import dataclass, field, replace

import numpy as np

STEPS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
FORCE = dict(ppp=0.12, pp=0.22, p=0.34, mp=0.46, mf=0.6, f=0.76, ff=0.9, fff=1.0)
QUALITY = {"": (0, 4, 7), "m": (0, 3, 7), "5": (0, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "m6": (0, 3, 7, 9),
           "maj7": (0, 4, 7, 11), "sus4": (0, 5, 7), "sus2": (0, 2, 7), "dim": (0, 3, 6), "m7b5": (0, 3, 6, 10),
           "dim7": (0, 3, 6, 9), "aug": (0, 4, 8), "add9": (0, 4, 7, 14), "madd9": (0, 3, 7, 14)}
HITS = {"X": 1.0, "x": 0.72, "o": 0.48, ",": 0.3}


@dataclass
class Note:
    beat: float
    len: float
    midi: int
    force: float
    how: str = "held"
    tied: bool = False
    # Strength along its length, as pairs of moment and factor.
    shape: tuple = ()
    db: float = 0


@dataclass
class Part:
    who: str
    notes: list
    # How far behind the others it stands: 0 is its seat, 1 is another room.
    far: float = 0


@dataclass
class Score:
    bpm: float
    meter: int
    parts: list = field(default_factory=list)
    # Beats at which time gives way, and by how much: (from, to, factor).
    holds: list = field(default_factory=list)
    loop: tuple = (0, 0)
    now: float = 0
    # The hand on the dial: from each beat on, how many dB the whole orchestra is turned up.
    dial: list = field(default_factory=list)
    # Who has the tune, and when: (from, to, lowest note, highest note, (who, far)).
    leads: list = field(default_factory=list)

    def add(self, who, notes, at=None, db=0.0, far=0.0, shift=0, up=0, lead=False):
        """`shift` is in octaves, `up` in half steps. A lead is told apart so that its balance can be checked.
        Without `at` it begins where the section that is being written begins: at the beat `now`."""
        at = self.now if at is None else at
        moved = [Note(n.beat + at, n.len, n.midi + 12 * shift + up, n.force, n.how, n.tied, n.shape, db) for n in notes]
        if lead:
            pitches = [n.midi for n in moved]
            self.leads.append((moved[0].beat, moved[-1].beat + moved[-1].len, min(pitches), max(pitches), (who, far)))
        for p in self.parts:
            if (p.who, p.far) == (who, far):
                p.notes += moved
                return
        self.parts.append(Part(who, moved, far))

    def ring(self, first, last):
        """It goes round from the bar `last` to the bar `first`: what is heard after the end is what is heard there."""
        self.loop = (first, last)
        a, away, size = first * self.meter, (last - first) * self.meter, np.ceil(2.2 * self.bpm / 60)
        for p in self.parts:
            p.notes += [replace(n, beat=n.beat + away) for n in p.notes if a <= n.beat < a + size]

    def seconds(self, beat):
        """When a beat falls. A hold stretches the beats inside it, slowly in and slowly out."""
        fine = np.arange(0, max(np.max(beat), 1) + 1, 1 / 32)
        pace = np.ones(len(fine))
        for a, b, much in self.holds:
            inside = (fine >= a) & (fine < b)
            pace[inside] *= 1 + (much - 1) * np.sin(np.pi * (fine[inside] - a) / (b - a) / 2) ** 2
        clock = np.concatenate([[0], np.cumsum(pace) / 32 * 60 / self.bpm])[:-1]
        return np.interp(beat, fine, clock)


def midi_of(name):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    if not m:
        raise ValueError(f"Not a note: {name}")
    return STEPS[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


def words(text):
    return [t for t in re.split(r"[\s|]+", text) if t]


def line(text, legato=True):
    """A melody. The notes between two breaths belong together and lean towards the highest."""
    out, phrase, beat, force = [], [], 0.0, FORCE["mf"]

    def breathe():
        nonlocal phrase
        if phrase:
            top = max(phrase, key=lambda n: (n.midi, n.len))
            first, end = phrase[0].beat, phrase[-1].beat + phrase[-1].len
            for n in phrase:
                k = ((n.beat - first) / max(1, top.beat - first) if n.beat <= top.beat
                     else 1 - (n.beat - top.beat) / max(1, end - top.beat))
                n.force = min(1, n.force * (0.9 + 0.13 * k))
                n.tied = legato and n is not phrase[0] and n.how == "held"
            phrase[-1].len -= min(0.3, phrase[-1].len * 0.12)
            out.extend(phrase)
        phrase = []

    for t in words(text):
        if t == "'":
            breathe()
        elif t in FORCE:
            force = FORCE[t]
        else:
            m = re.fullmatch(r"([A-G][#b]?-?\d|_)(?::(\d*\.?\d+))?(?:(<>|<|>)|([.^]))*", t)
            if not m:
                raise ValueError(f"Not a note: {t}")
            size = float(m[2] or 1)
            if m[1] == "_":
                breathe()
            else:
                shape = {"<": ((0, 0.62), (1, 1.12)), ">": ((0, 1.08), (0.25, 0.9), (1, 0.55)),
                         "<>": ((0, 0.7), (0.55, 1.1), (1, 0.6))}.get(m[3], ())
                how = {".": "short", "^": "struck"}.get(m[4], "held")
                phrase.append(Note(beat, size, midi_of(m[1]), force, how, False, shape))
            beat += size
    breathe()
    return out


@dataclass
class Chord:
    at: float
    len: float
    bass: int
    tones: tuple


def chords(text, meter=4):
    at, out = 0.0, []
    for t in words(text):
        m = re.fullmatch(r"([A-G][#b]?)([a-z0-9]*?)(?:/([A-G][#b]?))?(?::(\d*\.?\d+))?", t)
        root = midi_of(m[1] + "0") % 12
        bass = midi_of(m[3] + "0") % 12 if m[3] else root
        c = Chord(at, float(m[4] or meter), bass, tuple((root + s) % 12 for s in QUALITY[m[2]]))
        out.append(c)
        at += c.len
    return out


def lift(cs, up):
    return [Chord(c.at, c.len, (c.bass + up) % 12, tuple((t + up) % 12 for t in c.tones)) for c in cs]


def near(tone, to):
    d = (tone - to) % 12
    return to + (d - 12 if d > 6 else d)


def pad(cs, level, voices=3, around=60, wide=5, shape=(), how="held", join=True):
    """Holds chords, each voice moving as little as it can, and no two of them on one note."""
    spots = [around + (i - (voices - 1) / 2) * wide for i in range(voices)]
    last, out, held = list(spots), [], [None] * voices
    for c in cs:
        free, now = list(c.tones), []
        for i in range(voices):
            to = last[i] + (spots[i] - last[i]) * 0.2
            pool = free or list(c.tones)
            tone = min(pool, key=lambda t: abs(near(t, round(to)) - to))
            if free:
                free.remove(tone)
            m = near(tone, round(to))
            if m in now:
                m = min((q for q in range(int(spots[i]) - 11, int(spots[i]) + 12) if q % 12 in c.tones and q not in now),
                        key=lambda q: abs(q - spots[i]))
            now.append(m)
        now.sort()
        for i, m in enumerate(now):
            old = held[i]
            if join and old and not shape and old.midi == m and old.len < 9:
                old.len += c.len
            else:
                held[i] = Note(c.at, c.len, m, FORCE[level], how, False, shape)
                out.append(held[i])
        last = now
    return out


def bass(cs, level, low, how="held", shape=()):
    """The lowest note of every chord, on the lowest octave from `low` on."""
    return [Note(c.at, c.len, low + (c.bass - low) % 12, FORCE[level], how, False, shape) for c in cs]


def chord_at(cs, beat):
    return [c for c in cs if c.at <= beat + 1e-6][-1]


def figure(cs, text, level, low=36, meter=4, how="short", size=0.25, tail=1.0, stress=1):
    """A pattern that never stops, on the notes of the chord. `0` is the bass, `3` the next octave up or so.
    Whatever falls on a multiple of `stress` beats is leaned on."""
    out, bars, end = [], words(text), cs[-1].at + cs[-1].len
    b = 0
    while b * meter < end - 1e-6:
        row = bars[b % len(bars)]
        step = meter / len(row)
        for i, ch in enumerate(row):
            if ch not in "0123456789":
                continue
            beat = b * meter + i * step
            c = chord_at(cs, beat)
            # `low` is the lowest that they can play.
            floor = low + (c.bass - low) % 12
            ladder = sorted({(t - floor) % 12 for t in c.tones})
            n = int(ch)
            m = floor + ladder[n % len(ladder)] + 12 * (n // len(ladder))
            weight = 1.0 if i == 0 else 0.93 if (beat - b * meter) % stress < 1e-6 else 0.78
            out.append(Note(beat, max(size, step) * tail, m, FORCE[level] * weight, how))
        b += 1
    return out


def drums(text, beats, meter=4, level=1.0, midi=0):
    out, bars = [], words(text)
    for b in range(int(np.ceil(beats / meter))):
        row = bars[b % len(bars)]
        for i, ch in enumerate(row):
            if ch in HITS:
                out.append(Note(b * meter + i * meter / len(row), 1, midi, min(1, HITS[ch] * level), "struck"))
    return out
