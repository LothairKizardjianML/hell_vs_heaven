"""The recorded notes: finds them, reads them, and measures each one once.

    python3 tools/orchestra/library.py

Nobody trims thousands of files by hand, so every note is measured: when it speaks, how loud it is, and
how far it is from the pitch that its name promises. The answers are kept in `samples/index.json`.
"""

import json
import re
import struct
import subprocess
import sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2] / "samples"
INDEX = ROOT / "index.json"
STEPS = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
NAMED = re.compile(r"(?:^|[-_])([a-gA-G])(#?)(-?\d)(?=[-_.])")

V = "vsco/"
P = "vcsl/"
DRUM = V + "VSCO 1 Percussion/drums/"
STRUCK = P + "Membranophones/Struck Membranophones/"
METAL = P + "Idiophones/Struck Idiophones/"
# Name of a set: folder, what the file is called, and whether it is held, short or struck.
SETS = {
    "horns.mp": ("sso/Horns", r"-sus-mp-", "held"),
    "horns.ff": ("sso/Horns", r"-sus-ff-", "held"),
    "horns.short": ("sso/Horns", r"-stc-", "short"),
    "horn": ("sso/Horn", r"", "held"),
    "horn2.p": (V + "Brass/F Horn/sus", r"_v1_", "held"),
    "horn2.mf": (V + "Brass/F Horn/sus", r"_v2_", "held"),
    "horn2.ff": (V + "Brass/F Horn/sus", r"_v[34]_", "held"),
    "horn2.short": (V + "Brass/F Horn/stac", r"_v[23]_", "short"),
    "trombones": ("sso/Trombones", r"-sus-", "held"),
    "trombones.short": ("sso/Trombones", r"-stc-", "short"),
    "trombone2.mf": (V + "Brass/Tenor Trombone/sus", r"_v2_", "held"),
    "trombone2.ff": (V + "Brass/Tenor Trombone/sus", r"_v3_", "held"),
    "trombone2.short": (V + "Brass/Tenor Trombone/stac", r"_v[23]_", "short"),
    "bass-trombone": ("sso/Bass Trombone", r"", "held"),
    "tuba": ("sso/Tuba", r"-sus-", "held"),
    "tuba.short": ("sso/Tuba", r"-stc-", "short"),
    "trumpets": ("sso/Trumpets", r"-sus-", "held"),
    "trumpets.short": ("sso/Trumpets", r"-stc-", "short"),
    "violins1": ("sso/1st Violins", r"-sus-", "held"),
    "violins1.short": ("sso/1st Violins", r"-stc-", "short"),
    "violins1.trem": ("sso/1st Violins", r"-trm-", "held"),
    "violins2": ("sso/2nd Violins", r"-sus-", "held"),
    "violins2.short": ("sso/2nd Violins", r"-stc-", "short"),
    "violins2.trem": ("sso/2nd Violins", r"-trm-", "held"),
    "violas": ("sso/Violas", r"-sus-", "held"),
    "violas.short": ("sso/Violas", r"-stc-", "short"),
    "violas.trem": ("sso/Violas", r"-trm-", "held"),
    "celli": ("sso/Celli", r"-sus-", "held"),
    "celli.short": ("sso/Celli", r"-stc-", "short"),
    "celli.trem": ("sso/Celli", r"-trm-", "held"),
    "basses": ("sso/Basses", r"-sus-", "held"),
    "basses.short": ("sso/Basses", r"-stc-", "short"),
    "basses.trem": ("sso/Basses", r"-trm-", "held"),
    "violins3": (V + "Strings/Violin Section/susVib", r"", "held"),
    "violins3.short": (V + "Strings/Violin Section/Spic", r"_v2_", "short"),
    "violas3": (V + "Strings/Viola Section/susvib", r"", "held"),
    "violas3.short": (V + "Strings/Viola Section/spic", r"_v2_", "short"),
    "celli3": (V + "Strings/Cello Section/susvib", r"_v3_", "held"),
    "celli3.short": (V + "Strings/Cello Section/spic", r"_v2_", "short"),
    "bass3.short": (V + "Strings/Solo Contrabass/Spic", r"_v[23]_", "short"),
    "violins1.pizz": ("sso/1st Violins", r"-piz-", "struck"),
    "violins1.harm": ("sso/1st Violins", r"-hrm-", "held"),
    "violas.pizz": ("sso/Violas", r"-piz-", "struck"),
    "violas.harm": ("sso/Violas", r"-hrm-", "held"),
    "violas.wood": ("sso/Violas", r"-col-", "struck"),
    "celli.pizz": ("sso/Celli", r"-piz-", "struck"),
    "celli.harm": ("sso/Celli", r"-hrm-", "held"),
    "celli.wood": ("sso/Celli", r"-col-", "struck"),
    "basses.pizz": ("sso/Basses", r"-piz-", "struck"),
    "basses.wood": ("sso/Basses", r"-col-", "struck"),
    "fiddle": ("sso/Violin", r"^violin-[a-g]#?\d\.wav", "held"),
    "fiddle.short": ("sso/Violin", r"-spiccato-", "short"),
    "flute": ("sso/Flute", r"", "held"),
    "cor-anglais": ("sso/Cor Anglais", r"", "held"),
    "bass-clarinet": ("sso/Bass Clarinet", r"", "held"),
    "contrabassoon": ("sso/Contrabassoon", r"", "held"),
    "celeste": ("sso/Celeste", r"-hard", "struck"),
    "crotales": ("sso/Crotales", r"-ff", "struck"),
    "glock": ("sso/Percussion", r"glockenspiel-", "struck"),
    "cello": ("sso/Cello", r"-sus-|cello-[a-g]", "held"),
    "men": ("sso/Chorus", r"-male-", "held"),
    "women": ("sso/Chorus", r"-female-", "held"),
    "harp": ("sso/Harp", r"", "struck"),
    "flutes": ("sso/Flutes", r"-sus-|flutes-[a-g]", "held"),
    "oboes": ("sso/Oboes", r"", "held"),
    "clarinets": ("sso/Clarinets", r"", "held"),
    "bassoons": ("sso/Bassoons", r"", "held"),
    "timpani.f": (STRUCK + "Timpani 2/Hit", r"_v5_", "struck"),
    "timpani.mf": (STRUCK + "Timpani 2/Hit", r"_v3_", "struck"),
    "timpani.roll": ("sso/Percussion", r"timpani-roll-(?!crsc)", "struck"),
    "timpani.cresc": ("sso/Percussion", r"timpani-roll-crsc", "struck"),
    "timpani.sso": ("sso/Percussion", r"timpani-f-", "struck"),
    "frame": (STRUCK + "Frame Drum", r"HDrumL_(Hit|HitMuted)_v3", "struck"),
    "frame.high": (STRUCK + "Frame Drum", r"HDrumS_(Hit|HitMuted)_v3", "struck"),
    "log": (V + "VSCO 1 Percussion/varWood/log_drum", r"slitdrum[01]_ff", "struck"),
    "log.high": (V + "VSCO 1 Percussion/varWood/log_drum", r"slitdrum[23]_ff", "struck"),
    "block": (METAL + "Woodblock", r"_ff?(_|\.)|_vl2", "struck"),
    "ratchet": ("sso/Percussion", r"ratchet", "struck"),
    "triangle": ("sso/Percussion", r"triangle-opn", "struck"),
    "gran": (DRUM + "bass", r"bdrum3?_fff_", "struck"),
    "gran.mf": (DRUM + "bass", r"bdrum_(f|mp)_", "struck"),
    "gran2": (STRUCK + "Bass Drum 2", r"hit_ff?\.", "struck"),
    "gran.roll": (STRUCK + "Bass Drum 2", r"roll_ff\.", "struck"),
    "gran.cresc": (STRUCK + "Bass Drum 2", r"cresc_med", "struck"),
    "war": (DRUM + "other/ethnic/giant/mallet", r"hit_ff?_", "struck"),
    "war.sticks": (DRUM + "other/ethnic/giant/sticks", r"hit_f+_", "struck"),
    "tenor": (DRUM + "tenor/tenor_lower", r"_fff?_", "struck"),
    "tenor.mf": (DRUM + "tenor/tenor_lower", r"_mf_", "struck"),
    "clash": (V + "VSCO 1 Percussion/varMetal/Cymbals/clash", r"_ff+_loose", "struck"),
    "cymbal.swell": (V + "VSCO 1 Percussion/varMetal/Cymbals/susp", r"roll2_cresc|roll_cresc", "struck"),
    "gong": (METAL + "Gong 1", r"^gong_(2_f|f|fff)\.", "struck"),
    "gong.mf": (METAL + "Gong 1", r"^gong_(2_mp|mf)\.", "struck"),
    "tamtam": ("sso/Percussion", r"tamtam-", "struck"),
    "anvil": (METAL + "Anvil", r"_v[23]_", "struck"),
    "bells": (METAL + "Tubular Bells 1", r"_f+_", "struck"),
    "snare": ("sso/Percussion", r"snare-[lr]h-ff", "struck"),
    "organ": (P + "Aerophones/Edge-blown Aerophones/Pipe Organ/Loud", r"", "held"),
}
# Struck metal and skin have no plain overtones to tell their octave by.
OCTAVES = {"bells": 1, "timpani.sso": 1, "timpani.roll": 1, "timpani.cresc": 1, "harp": 0,
           "celeste": 0, "crotales": 0, "glock": 2}
# The overtones of metal plates stand anywhere: only their first tone counts.
PLATES = {"celeste", "crotales", "glock"}
# Kettledrums are not named after their pitch. This is the strongest tone of each that has a clear one.
KETTLES = {"7G": 39.92, "7E": 41.23, "7D": 41.72, "2A": 43.16, "7B": 43.6, "6J": 44.25, "7A": 44.62,
           "6I": 45.5, "3A": 45.94, "6H": 46.39, "6G": 47.32, "3B": 47.93, "6F": 48.88, "6E": 49.0,
           "6D": 50.23, "8B": 51.66, "2B": 52.08, "6B": 52.26}
# Drums whose names carry no pitch.
UNPITCHED = {"gran", "gran.mf", "gran2", "gran.roll", "gran.cresc", "war", "war.sticks", "tenor",
             "tenor.mf", "frame", "frame.high", "log", "log.high", "block", "ratchet", "triangle", "clash", "cymbal.swell", "gong", "gong.mf", "tamtam", "anvil", "snare"}


def read(path):
    """Samples from -1 to 1 in two channels, their rate, and the round that the file asks for."""
    path = Path(path)
    if path.suffix == ".flac":
        plain = ROOT / "plain" / (path.stem + ".wav")
        if not plain.exists():
            plain.parent.mkdir(exist_ok=True)
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI24", str(path), str(plain)], check=True)
        path = plain
    raw = path.read_bytes()
    assert raw[:4] == b"RIFF" and raw[8:12] == b"WAVE", path
    at, data, loop = 12, None, None
    while at + 8 <= len(raw):
        name, size = raw[at : at + 4], struct.unpack("<I", raw[at + 4 : at + 8])[0]
        body = raw[at + 8 : at + 8 + size]
        if name == b"fmt ":
            kind, channels, rate, _, _, bits = struct.unpack("<HHIIHH", body[:16])
            if kind == 0xFFFE:
                kind = struct.unpack("<H", body[24:26])[0]
        elif name == b"data":
            data = body
        elif name == b"smpl" and size >= 60 and struct.unpack("<I", body[28:32])[0]:
            loop = struct.unpack("<II", body[44:52])
        at += 8 + size + (size & 1)
    if kind == 3:
        x = np.frombuffer(data, "<f4" if bits == 32 else "<f8").astype(np.float32)
    elif bits == 16:
        x = np.frombuffer(data[: len(data) // 2 * 2], "<i2").astype(np.float32) / 32768
    elif bits == 24:
        b = np.frombuffer(data[: len(data) // 3 * 3], np.uint8).reshape(-1, 3)
        whole = np.zeros((len(b), 4), np.uint8)
        whole[:, 1:] = b
        x = (whole.view("<i4")[:, 0] / 2**31).astype(np.float32)
    else:
        raise ValueError(f"{path}: {bits} bits")
    x = x[: len(x) // channels * channels].reshape(-1, channels)
    return (np.repeat(x, 2, 1) if channels == 1 else x[:, :2]), rate, loop


def envelope(m, rate, wide=0.005):
    n = max(1, int(wide * rate))
    m = m[: len(m) // n * n].reshape(-1, n)
    return np.sqrt((m**2).mean(1) + 1e-14), n / rate


def octave_of(m, rate, midi):
    """How many octaves away from `midi` the note really is, and how sure that is."""
    m = m - m.mean()
    n = 1 << int(np.ceil(np.log2(2 * len(m))))
    ac = np.fft.irfft(np.abs(np.fft.rfft(m, n)) ** 2)[: len(m)]
    ac /= np.maximum(1e-12, ac[0]) * (1 - np.arange(len(m)) / len(m)).clip(0.2)
    best = []
    for octave in (-1, 0, 1, 2):
        lag = rate / (440 * 2 ** ((midi + 12 * octave - 69 + np.arange(-70, 71, 2) / 100) / 12))
        if lag.max() < len(ac) - 2:
            best.append((octave, np.interp(lag, np.arange(len(ac)), ac).max()))
    top = max(b[1] for b in best)
    # A low note also repeats after two periods: the highest octave that is nearly as good is right.
    return max((b for b in best if b[1] > top - 0.12), key=lambda b: b[0])


def cents_of(m, rate, midi, most=65, overtones=8):
    """How many cents sharp it is, by where its overtones stand."""
    n = 1 << 19
    a = np.abs(np.fft.rfft(m * np.hanning(len(m)), n))
    cents = np.arange(-most, most + 1, 1.0)
    f = 440 * 2 ** ((midi - 69 + cents / 100) / 12)
    total = np.zeros(len(cents))
    for h in range(1, overtones + 1):
        if f[-1] * h < min(9000, rate / 2.2):
            row = np.interp(f * h, np.arange(len(a)) * rate / n, a)
            total += row / (a.max() + 1e-9) * min(1, 0.4 + 0.2 * h)
    # Players are rarely far off: the far ends need better proof.
    total *= 1 - 0.25 * (np.abs(cents) / most) ** 2
    return float(cents[total.argmax()])


def measure(job):
    name, file, kind = job
    x, rate, loop = read(ROOT / file)
    m = x.mean(1)
    env, step = envelope(m, rate)
    first = env[: int(2 / step)]
    peak = first.max()
    on = int(np.argmax(env > peak * (0.05 if kind == "held" else 0.12)))
    out = {"file": file, "on": round(max(0, on * step - 0.004), 4), "sec": round(len(m) / rate, 3)}
    if loop and loop[1] > loop[0]:
        out["loop"] = [int(loop[0]), int(loop[1])]
    if kind == "held":
        body = env[on + int(0.35 / step) : on + int(1.8 / step)]
        level = np.sqrt((body**2).mean()) if len(body) else peak
        # Where it has come to life: this is what falls on the beat.
        out["up"] = round(float(np.argmax(env[on:] > level * 0.6) * step), 4)
    else:
        w = max(1, int(0.08 / step))
        level = np.sqrt(np.convolve(env[: int(3 / step)] ** 2, np.ones(w) / w, "same").max())
        out["up"] = round(float(np.argmax(env[on:] > peak * 0.7) * step), 4)
    out["db"] = round(float(20 * np.log10(level + 1e-9)), 2)
    if name not in UNPITCHED:
        found = NAMED.search(Path(file).name)
        kettle = re.search(r"Timpani(\d[A-Z])", file)
        if kettle:
            if kettle[1] in KETTLES:
                whole = round(KETTLES[kettle[1]])
                out.update(midi=whole, octave=0, cents=round(100 * (KETTLES[kettle[1]] - whole)))
            return name, out
        midi = STEPS[found[1].lower()] + (found[2] == "#") + 12 * (int(found[3]) + 1)
        brief = kind == "short" or len(m) / rate - on * step < 0.8
        a = int((on * step + (0.03 if brief else 0.3)) * rate)
        part = m[a : a + int((0.25 if brief else 0.7) * rate)]
        octave, sure = (OCTAVES[name], 1) if name in PLATES else octave_of(part, rate, midi)
        out.update(midi=midi, octave=octave, cents=cents_of(part, rate, midi + 12 * octave, 135 if brief or "-piz-" in file else 65,
                                                            1 if name in PLATES else 8),
                   sure=round(float(sure), 2))
    return name, out


@lru_cache
def index():
    return json.loads(INDEX.read_text())


def main():
    jobs = []
    for name, (folder, called, kind) in SETS.items():
        files = [f for f in sorted((ROOT / folder).iterdir())
                 if f.suffix in (".wav", ".flac") and re.search(called, f.name)]
        assert files, name
        jobs += [(name, str(f.relative_to(ROOT)), kind) for f in files]
    known = {}
    with Pool(3) as pool:
        for name, out in pool.imap(measure, jobs, chunksize=8):
            known.setdefault(name, []).append(out)
    for name, notes in known.items():
        # One library counts octaves one way: what most of its notes say is true for all of them.
        said = [n.pop("octave") for n in notes if "octave" in n]
        if said:
            shift = OCTAVES.get(name, max(set(said), key=said.count))
            for n in notes:
                if "midi" in n:
                    n["midi"] += 12 * shift
    INDEX.write_text(json.dumps(known, indent=1))
    for name, notes in known.items():
        ns = [n for n in notes if "midi" in n]
        print(f"{name:16s} {len(notes):3d}", end=" ")
        if ns:
            print(f"midi {min(n['midi'] for n in ns)}-{max(n['midi'] for n in ns)}",
                  "cents", " ".join(f"{n['cents']:+.0f}{'?' if n.get('sure', 1) < 0.5 else ''}" for n in ns[:16]), end=" ")
        db = [n["db"] for n in notes]
        print(f"| dB {min(db):.0f}..{max(db):.0f} | up {np.median([n['up'] for n in notes]) * 1000:.0f} ms"
              f" | on {np.median([n['on'] for n in notes]) * 1000:.0f} ms | {np.median([n['sec'] for n in notes]):.1f} s")


if __name__ == "__main__":
    sys.exit(main())
