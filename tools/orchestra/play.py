"""Plays a score on recorded instruments and writes it down.

    python3 tools/orchestra/play.py <piece>[:<kind>] <out.wav> [--from bar] [--to bar] [--only horns,men]

A fight has two kinds, `calm` and `hot`, and a boss has a `second` half. Every note is a person who was recorded on that note, or at most a few half steps from it.
"""

import argparse
import importlib
import json
import sys
import wave
import zlib
from dataclasses import replace
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from scipy.fft import irfft, next_fast_len, rfft
from scipy.ndimage import map_coordinates, spline_filter1d
from scipy.signal import butter, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hall import RATE, place  # noqa: E402
from library import ROOT, index, read  # noqa: E402
from players import PLAYERS  # noqa: E402

# Loudness of one desk that plays with all it has, in dB below full scale.
FULL = -20.0
# Decibels between the softest and the loudest note.
RANGE = 24.0


@lru_cache(maxsize=8)
def source(file):
    x, rate, loop = read(ROOT / file)
    return spline_filter1d(x.astype(np.float64), order=3, axis=0).astype(np.float32), rate, loop


DARK = butter(1, 1500, "low", fs=RATE, output="sos")


@lru_cache(maxsize=110)
def sound(file, cents, on, sec):
    """One recording from its first moment, at another pitch, for `sec` seconds: as it is, and in the dark."""
    x, rate, loop = source(file)
    ratio = 2 ** (cents / 1200)
    whole = (len(x) / rate - on) / ratio - 0.02
    y = held(x, rate, loop, ratio, on, sec) if sec else grab(x, on * rate + np.arange(int(whole * RATE)) * rate / RATE * ratio)
    return y, sosfilt(DARK, y, axis=0).astype(np.float32)


def pick(name, midi, other, turn):
    """The recording that is nearest to a note. `other` takes the next one, `turn` goes round equal ones."""
    notes = index()[name]
    if "midi" not in notes[0] and not any("midi" in n for n in notes):
        return notes[turn % len(notes)], 0.0
    notes = [n for n in notes if "midi" in n]
    away = lambda n: midi - n["midi"] - n["cents"] / 100
    ranked = sorted({n["midi"] for n in notes}, key=lambda m: abs(midi - m) + (0.1 if m < midi else 0))
    pitch = ranked[min(other, len(ranked) - 1)]
    same = [n for n in notes if n["midi"] == pitch]
    n = same[turn % len(same)]
    return n, away(n)


def held(x, rate, loop, ratio, on, need):
    """`need` seconds of a held note, going round in its steady middle if it has to."""
    step = rate / RATE * ratio
    count = int(need * RATE)
    last = len(x) - 4
    if loop and loop[1] - loop[0] > 0.2 * rate:
        a, b = loop[0], min(loop[1], last)
    else:
        a, b = on * rate + 0.42 * (last - on * rate), on * rate + 0.8 * (last - on * rate)
    at = on * rate + np.arange(count) * step
    if at[-1] <= b:
        return grab(x, at)
    span = b - a
    blend = min(0.3 * rate, span * 0.4)
    lap = span - blend
    out = np.zeros((count, 2), np.float32)
    # Each lap fades into the next while both are heard.
    k = 0
    while True:
        lead = at - k * lap
        inside = (lead >= (0 if k == 0 else a)) & (lead < b)
        if not inside.any():
            break
        pos = lead[inside]
        g = np.ones(len(pos))
        if k:
            g *= np.sin(np.clip((pos - a) / blend, 0, 1) * np.pi / 2)
        g *= np.cos(np.clip((pos - (b - blend)) / blend, 0, 1) * np.pi / 2)
        out[inside] += grab(x, pos) * g[:, None]
        k += 1
    return out


def grab(x, at):
    at = np.asarray(at)
    ok = at < len(x) - 2
    out = np.zeros((len(at), 2), np.float32)
    lo = int(max(0, at[0] - 4))
    hi = int(min(len(x), at[ok][-1] + 5)) if ok.any() else lo
    for ch in (0, 1):
        out[ok, ch] = map_coordinates(x[lo:hi, ch], [at[ok] - lo], order=3, prefilter=False, mode="nearest")
    return out


def seated(x, pan, width):
    """Narrows what was recorded across the whole stage and puts it on its chair."""
    mid, side = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * width
    angle = (pan + 1) * np.pi / 4
    left, right = np.cos(angle) * np.sqrt(2), np.sin(angle) * np.sqrt(2)
    return np.stack([(mid + side) * left, (mid - side) * right], 1)


KEPT = ROOT / "heard"
# Whatever changes how a part sounds changes the name under which it is kept.
CODE = b"".join((Path(__file__).parent / f).read_bytes() for f in ("play.py", "hall.py", "library.py"))


def kept(job, piece):
    """Where the recording of a part is kept, so that only those who play something new play again."""
    part, starts, ends, total = job
    p = PLAYERS[part.who]
    said = repr((part, starts.round(5).tolist(), ends.round(5).tolist(), total, replace(p, db=0)))
    name = f"{part.who}{'~' if part.far else ''}"
    return KEPT / piece / f"{name}-{zlib.crc32(CODE + said.encode()):08x}.npy"


def out_of_reach(part):
    """Notes for which nobody was recorded near enough. They would be missing without a word."""
    p, lost = PLAYERS[part.who], set()
    for n in part.notes:
        desks = p.held if p.held and n.how != "short" else p.short or p.held
        near = [abs(pick(d.soft, n.midi, 0, 0)[1]) for d in desks]
        if min(near) > (4.6 if p.held else 6.5):
            lost.add(n.midi)
    return lost


def perform(task):
    """One part, alone, in the hall."""
    job, file = task
    part, starts, ends, total = job
    p = PLAYERS[part.who]
    if file.exists():
        return part.who, part.far, file
    rng = np.random.default_rng(zlib.crc32(part.who.encode()) + len(part.notes))
    out = np.zeros((int(total * RATE), 2), np.float32)
    turns = {}
    order = np.argsort(starts, kind="stable")
    for i in order:
        n, t, end = part.notes[i], starts[i], ends[i]
        sec = end - t
        force = float(np.clip(n.force * rng.normal(1, 0.035), 0.03, 1.0))
        plucked = not p.held
        short = plucked or n.how == "short" or (n.how == "held" and sec < 0.24)
        jobs = []
        if short:
            jobs.append((p.short or p.held, True, 0.0))
        else:
            jobs.append((p.held, False, 0.0))
            # Struck notes get a real attack on top of a real tone.
            if n.how == "struck" and p.short:
                jobs.append((p.short, True, -3.0))
        for desks, brief, extra in jobs:
            for d, desk in enumerate(desks):
                # A note is loud or soft in its tone as much as in its level.
                k = float(np.clip((force - 0.42) / 0.4, 0, 1))
                layers = [(desk.soft, np.cos(k * np.pi / 2)), (desk.loud, np.sin(k * np.pi / 2))] if desk.loud else [(desk.soft, 1)]
                stray = rng.normal(0, 0.004 if plucked else 0.007 if brief else 0.011)
                for name, share in layers:
                    if share < 0.05:
                        continue
                    key = (name, n.midi)
                    turns[key] = turns.get(key, rng.integers(0, 4)) + 1
                    rec, away = pick(name, n.midi, desk.other, turns[key])
                    if abs(away) > (6.5 if plucked else 4.6):
                        continue
                    # Every desk has an ear of its own.
                    cents = round(away * 100 + (0, 3, -3, 2)[d % 4])
                    ratio = 2 ** (cents / 1200)
                    # What the ear takes for the start comes a little after half the strength is there.
                    up = rec["up"] if plucked else min(rec["up"] + (0.02 if brief else 0.045), 0.2)
                    up = min(up, 0.02) if plucked else up / ratio
                    level = FULL + n.db + desk.db + extra - rec["db"] - RANGE * (1 - force) ** 1.15
                    skip = 0
                    if brief:
                        y, dark = sound(rec["file"], cents, rec["on"], 0)
                        at = t - up
                        if part.who.endswith("cresc") or part.who == "swell":
                            # What grows has to arrive on its beat: it starts wherever that leaves it.
                            skip = max(0, int((rec["up"] / ratio - sec) * RATE))
                            at = t + max(0, sec - rec["up"] / ratio)
                        keep = len(y) - skip if plucked else int((max(sec, 0.12) + 0.28) * RATE)
                        y, dark = y[skip : skip + keep], dark[skip : skip + keep]
                        g = np.ones(len(y), np.float32)
                        if not plucked:
                            g = np.minimum(1, np.arange(len(y), 0, -1) / (0.2 * RATE))
                    else:
                        # In one breath, the next note has no start of its own: the one before flows into it.
                        skip = min(0.12, rec["up"] * 0.9 + 0.03) if n.tied else 0
                        rise = 0.07 if n.tied else 0.006
                        at = t - (0.05 if n.tied else up)
                        need = end - at + p.release * 1.6
                        size = next(q for q in (2.5, 5, 9, 16, 30, 60) if q >= need + skip)
                        y, dark = sound(rec["file"], cents, rec["on"], size)
                        i0, count = int(skip * RATE), int(need * RATE)
                        y, dark = y[i0 : i0 + count], dark[i0 : i0 + count]
                        clock = np.arange(len(y)) / RATE
                        g = np.minimum(1, clock / rise) ** 0.7
                        off = end - at
                        g *= np.where(clock < off, 1, np.exp(-(clock - off) / p.release * 3.2))
                        if n.shape:
                            where = np.array([a for a, _ in n.shape]) * off
                            g *= np.interp(clock, where, [b for _, b in n.shape]) ** 1.5
                        elif sec > 1.4:
                            # Nobody holds a long note like a machine.
                            g *= np.interp(clock, [0, off * 0.45, off], [0.93, 1.05, 0.9])
                    # A few milliseconds of fade against clicks.
                    m = min(48, len(y))
                    g[:m] = g[:m] * np.linspace(0, 1, m)
                    m = min(480, len(y))
                    g[-m:] = g[-m:] * np.linspace(1, 0, m)
                    # One recording is all there is of some, but soft players have fewer overtones.
                    bright = 1 if desk.loud else float(np.clip(0.32 + 0.78 * force, 0, 1))
                    if bright < 0.98:
                        y = y * bright + dark * (1 - bright)
                    y = y * g[:, None]
                    y = seated(y, desk.pan, p.width) * (10 ** (level / 20) * share)
                    i0 = int((at + desk.late + stray) * RATE)
                    if i0 < 0:
                        y, i0 = y[-i0:], 0
                    y = y[: len(out) - i0]
                    out[i0 : i0 + len(y)] += y.astype(np.float32)
    out = sosfilt(butter(2, p.floor, "high", fs=RATE, output="sos"), out, axis=0)
    if part.far:
        out = sosfilt(butter(1, 2600, "low", fs=RATE, output="sos"), out, axis=0) * (1 - 0.35 * part.far)
        seat = (p.seat[0] * 1.6, p.seat[1] + 14 * part.far)
        done = place(out, seat, p.wet * (1 + 1.6 * part.far))
        done[: len(out)] -= out * 0.72 * part.far
    else:
        done = place(out, p.seat, p.wet)
    file.parent.mkdir(parents=True, exist_ok=True)
    np.save(file, done[: int(total * RATE)].astype(np.float32))
    return part.who, part.far, file


def glue(x):
    """Holds the whole orchestra together by a hand on the dial that nobody hears."""
    hop = 480
    m = np.sqrt((x**2).mean(1))
    m = np.sqrt((m[: len(m) // hop * hop].reshape(-1, hop) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(m)
    over = np.maximum(0, db + 21)
    want = -over * 0.33
    g, now = np.zeros(len(want)), 0.0
    for i, w in enumerate(want):
        now += (w - now) * (0.18 if w < now else 0.018)
        g[i] = now
    return x * 10 ** (np.interp(np.arange(len(x)), np.arange(len(g)) * hop, g)[:, None] / 20)


def tone(x):
    """Takes away what piles up between the instruments, and opens the top a little."""
    n = next_fast_len(len(x), real=True)
    f = np.fft.rfftfreq(n, 1 / RATE)
    f[0] = 1
    octave = np.log2(f)
    bell = lambda hz, db, wide: db * np.exp(-0.5 * ((octave - np.log2(hz)) / wide) ** 2)
    db = bell(300, -2.5, 0.6) + bell(70, 1.5, 0.5) + bell(3200, 2.0, 0.8) + 2.5 / (1 + (9000 / f) ** 2)
    db += np.where(f < 28, -40 * np.log2(28 / f).clip(0, 3), 0)
    k = 10 ** (db / 20)
    return np.stack([irfft(rfft(x[:, c], n) * k, n)[: len(x)] for c in (0, 1)], 1)


def save(path, x):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(RATE)
        noise = np.random.default_rng(1).triangular(-1, 0, 1, x.shape)
        w.writeframes(np.clip(x * 32767 + noise, -32768, 32767).astype("<i2").tobytes())


def main():
    a = argparse.ArgumentParser()
    a.add_argument("piece")
    a.add_argument("out")
    a.add_argument("--from", dest="first", type=float, default=0)
    a.add_argument("--to", dest="last", type=float)
    a.add_argument("--only")
    o = a.parse_args()
    piece, _, kind = o.piece.partition(":")
    s = importlib.import_module(f"pieces.{piece}").write(kind or "calm")
    lo = o.first * s.meter
    hi = o.last * s.meter if o.last else max(n.beat + n.len for p in s.parts for n in p.notes)
    zero = s.seconds(np.array([lo]))[0]
    total = s.seconds(np.array([hi]))[0] - zero + 4.0
    jobs = []
    for p in s.parts:
        if o.only and p.who not in o.only.split(","):
            continue
        p.notes = [n for n in p.notes if lo <= n.beat < hi]
        if p.notes:
            # Everybody gets a moment before the first beat.
            starts = s.seconds(np.array([n.beat for n in p.notes])) - zero + 0.25
            ends = s.seconds(np.array([n.beat + n.len for n in p.notes])) - zero + 0.25
            jobs.append((p, starts, ends, total))
    jobs.sort(key=lambda j: -len(j[0].notes))
    n = int(total * RATE)
    mix = np.zeros((n, 2), np.float32)
    for part, *_ in jobs:
        if lost := out_of_reach(part):
            print(f"  {part.who} cannot play {sorted(lost)}")
    tasks = [(j, kept(j, piece)) for j in jobs]
    tunes = {}
    for a, b, low, high, who in s.leads:
        if lo <= a < hi:
            tune = tunes.setdefault(a, dict(end=b, low=low, high=high, who=set()))
            tune.update(end=max(b, tune["end"]), low=min(low, tune["low"]), high=max(high, tune["high"]))
            tune["who"].add(who)
    for a, tune in tunes.items():
        tune["from"], tune["to"] = [int((t - zero + 0.25) * RATE) for t in s.seconds(np.array([a, tune["end"]]))]
        tune["sound"] = 0
    with Pool(4) as pool:
        for who, far, file in pool.imap_unordered(perform, tasks, chunksize=1):
            x = np.load(file) * 10 ** (PLAYERS[who].db / 20)
            mix += x
            for tune in tunes.values():
                if (who, far) in tune["who"]:
                    tune["sound"] = tune["sound"] + x[tune["from"] : tune["to"]].mean(1)
            w = RATE // 2
            level = 10 * np.log10((x[: n // w * w] ** 2).mean(1).reshape(-1, w).mean(1) + 1e-12)
            on = level[level > level.max() - 30]
            print(f"  {who + ('~' if far else ''):14s} most {level.max():6.1f} dB, usually {np.median(on):6.1f}")
    for a, tune in sorted(tunes.items()):
        # The tune against everybody else, where its notes and their first overtones are.
        ours = tune["sound"]
        rest = mix[tune["from"] : tune["to"]].mean(1)[: len(ours)] - ours
        f = np.fft.rfftfreq(len(ours), 1 / RATE)
        low, high = [440 * 2 ** ((m - 69) / 12) for m in (tune["low"], tune["high"])]
        band = (f > low * 0.95) & (f < min(high * 4, 6000))
        over = [10 * np.log10((np.abs(np.fft.rfft(y)[band]) ** 2).sum() + 1e-9) for y in (ours, rest)]
        print(f"  bar {a / s.meter:5.1f}: the tune stands {over[0] - over[1]:+5.1f} dB over the rest ({', '.join(sorted(w for w, _ in tune['who']))})")
    (KEPT / f"{piece}-{kind or 'calm'}.json").write_text(json.dumps([[j[0].who, j[0].far, str(f)] for j, f in tasks]))
    print(f"together: peak {np.abs(mix).max():.2f}")
    if s.dial:
        # It turns within the last second before the beat.
        when = s.seconds(np.array([b for b, _ in s.dial], float)) - zero + 0.25
        db = [d for _, d in s.dial]
        at = [t for w in when[1:] for t in (w - 1, w)]
        mix *= 10 ** (np.interp(np.arange(len(mix)) / RATE, at, [d for d in db for _ in (0, 1)][1:-1])[:, None] / 20)
    mix = glue(tone(mix * 0.5))
    mix *= 0.8 / np.abs(mix).max()
    save(o.out, mix)
    if s.loop[1]:
        a, b = s.seconds(np.array(s.loop, float) * s.meter) - zero + 0.25
        print(f"goes round from {a:.3f} to {b:.3f}")


if __name__ == "__main__":
    main()
