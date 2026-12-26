"""The hall: tall, made of stone, and the same for everybody, heard from a good seat."""

from functools import lru_cache

import numpy as np
from scipy.fft import irfft, next_fast_len, rfft
from scipy.signal import butter, sosfilt

RATE = 48000
# Metres: left to right, front to back, floor to vault.
SIZE = np.array([27.0, 46.0, 18.0])
EAR = np.array([13.5, 14.0, 4.0])
# Seconds until each band has died away by 60 dB.
TAIL = [(90, 2.7), (180, 2.7), (360, 2.5), (720, 2.35), (1400, 2.15), (2800, 1.7), (5600, 1.15), (11000, 0.7)]


def early(seat, last=0.095):
    """What the walls send back first. This is what tells near from far, and left from right."""
    n = int(last * RATE)
    out = np.zeros((n + 400, 2))
    place = np.array([EAR[0] + seat[0], EAR[1] + seat[1], 1.6])
    direct = np.linalg.norm(place - EAR)
    for ix in range(-2, 3):
        for iy in range(-2, 3):
            for iz in range(-1, 2):
                if not (ix or iy or iz):
                    continue
                turns = np.array([ix, iy, iz])
                image = np.where(turns % 2 == 0, place + turns * SIZE, (turns + 1) * SIZE - place)
                way = image - EAR
                far = np.linalg.norm(way)
                late = (far - direct) / 343
                hits = np.abs(turns).sum()
                if late >= last or late <= 0:
                    continue
                loud = 0.78**hits * direct / far
                side = np.clip(way[0] / far, -1, 1)
                for ear in (0, 1):
                    sign = -1 if ear == 0 else 1
                    at = late + 0.0003 * (1 - sign * side)
                    i = int(at * RATE)
                    # Stone scatters: every return is a small brush, not a click.
                    brush = np.hanning(9 + 22 * hits)
                    out[i : i + len(brush), ear] += loud * (0.72 + 0.28 * sign * side) * brush / brush.sum()
    return out


def late(seed=3, sec=3.4):
    """Everything after that, dense, even, and darker as it dies."""
    rng = np.random.default_rng(seed)
    n = int(sec * RATE)
    t = np.arange(n) / RATE
    noise = rng.standard_normal((n, 2))
    # Below 200 Hz both ears hear nearly the same.
    both = noise.mean(1, keepdims=True) * 1.4
    out = np.zeros((n, 2))
    for f, sec60 in TAIL:
        lo, hi = f / 1.42, min(f * 1.42, 21000)
        sos = butter(2, [lo, hi], "band", fs=RATE, output="sos")
        x = sosfilt(sos, both * 0.8 + noise * 0.2 if f < 200 else noise, axis=0)
        x /= np.sqrt((x**2).mean())
        tilt = 10 ** (-0.1 * max(0, np.log2(f / 700)) * 1.6) * (0.62 if f < 130 else 0.8 if f < 260 else 1)
        out += x * (tilt * np.exp(-6.91 * t / sec60))[:, None]
    rise = np.clip((t - 0.018) / 0.05, 0, 1) ** 1.5
    out *= rise[:, None]
    return out / np.sqrt((out**2).sum(0).mean())


@lru_cache
def tail():
    # Bass that lingers is mud.
    return sosfilt(butter(2, 150, "high", fs=RATE, output="sos"), late(), axis=0).astype(np.float32)


def place(x, seat, wet):
    """`x` as it is heard in the hall by somebody who sits in the audience."""
    back = tail() * wet
    near = early(seat) * 0.55
    back[: len(near)] += near
    n = next_fast_len(len(x) + len(back), real=True)
    out = np.zeros((n, 2), np.float32)
    out[: len(x)] = x
    mono = x.mean(1)
    for ear in (0, 1):
        own = 0.6 * mono + 0.4 * x[:, ear]
        out[:, ear] += irfft(rfft(own, n) * rfft(back[:, ear], n), n)
    return out[: len(x) + len(back)]
