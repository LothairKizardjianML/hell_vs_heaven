"""Makes the file that the game plays from what the orchestra recorded.

    python3 tools/master.py <recorded.wav> <from> <to> <out.m4a> [<rest.wav> <at> <back>]

It cuts the recording a little after the end of its round, brings it to one loudness, holds back the
highest peaks, and packs it as AAC with the encoder of macOS. It also tells how well the end of the
round fits its start. A second recording takes over at the second `at`, up to the end of the round, where
the first goes on from its own second `back`.
"""

import subprocess
import sys
import tempfile
import wave

import numpy as np

# As in `src/audio/player.ts`: for this long after the end of a round, both its ends are heard.
TRAIL = 1.3
# Seconds in which one recording fades into another.
JOIN = 0.8
LOUD = -17.0
RATE = 48000


def read(path):
    with wave.open(path) as w:
        assert w.getsampwidth() == 2 and w.getframerate() == RATE
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        return x.reshape(-1, w.getnchannels()).astype(np.float64) / 32768


def loudness(x):
    """Mean level in dB of the louder half of all moments of 0.4 s. Pauses do not count."""
    n = int(0.4 * RATE)
    m = np.array([np.mean(x[i : i + n] ** 2) for i in range(0, len(x) - n, n)])
    return 10 * np.log10(np.mean(np.sort(m)[len(m) // 2 :]) + 1e-12)


def even(x, much=0.3, most=6.0):
    """Lifts what is quiet by a part of what it lacks. An empty hall is no place for a laptop."""
    hop, wide = RATE // 4, 3 * RATE
    at = np.arange(0, len(x) + hop, hop)
    power = np.concatenate([[0], np.cumsum(np.mean(x**2, axis=1))])
    lo, hi = np.clip(at - wide // 2, 0, len(x) - 1), np.clip(at + wide // 2, 1, len(x))
    level = 10 * np.log10((power[hi] - power[lo]) / (hi - lo) + 1e-9)
    lift = np.clip((LOUD - level) * much, 0, most)
    # Slowly, so that nobody hears a hand on the dial.
    k = np.hanning(17)
    lift = np.convolve(np.pad(lift, 8, mode="edge"), k / k.sum(), mode="valid")
    return x * 10 ** (np.interp(np.arange(len(x)), at, lift)[:, None] / 20)


def limit(x, top=0.89):
    """Turns down for a moment what would go over the top."""
    hop = 240
    peaks = np.abs(x).max(1)
    peaks = np.pad(peaks, (0, -len(peaks) % hop)).reshape(-1, hop).max(1)
    need = np.minimum(1, top / np.maximum(peaks, 1e-9))
    # It begins 25 ms before the peak and lets go slowly.
    ahead = np.array([need[max(0, i - 1) : i + 6].min() for i in range(len(need))])
    g = ahead.copy()
    for i in range(1, len(g)):
        g[i] = min(ahead[i], g[i - 1] + (1 - g[i - 1]) * 0.02)
    at = np.arange(len(x)) / hop
    return np.clip(x * np.interp(at, np.arange(len(g)) + 0.5, g)[:, None], -top, top)


def pitches(x):
    """How strong each of the twelve notes is."""
    m = x.mean(1)
    f = np.fft.rfftfreq(len(m), 1 / RATE)
    a = np.abs(np.fft.rfft(m * np.hanning(len(m))))
    ok = (f > 80) & (f < 1500)
    p = np.round(12 * np.log2(f[ok] / 440)).astype(int) % 12
    c = np.bincount(p, a[ok], 12)
    return c / np.linalg.norm(c)


def join(a, b, at):
    """Goes from one recording to another, while both of them play the same."""
    i, n = int(at * RATE), int(JOIN * RATE)
    k = np.linspace(0, np.pi / 2, n)[:, None]
    return np.concatenate([a[:i], a[i : i + n] * np.cos(k) + b[:n] * np.sin(k), b[n:]])


def main():
    source, out = sys.argv[1], sys.argv[4]
    start, end = float(sys.argv[2]), float(sys.argv[3])
    x = read(source)
    if len(sys.argv) > 6:
        rest, at, back = read(sys.argv[5]), float(sys.argv[6]), float(sys.argv[7])
        i, n = int(at * RATE), 12 * RATE
        rest *= 10 ** ((loudness(x[i : i + n]) - loudness(rest[:n])) / 20)
        # Back before the end, or the next bar of the second would still be heard.
        x = join(join(x, rest, at), x[int((back - JOIN) * RATE) :], end - JOIN)
    stop = int((end + TRAIL + 0.3) * RATE)
    assert stop <= len(x), "The recording is too short for its round."
    x = even(x[:stop] * 10 ** ((LOUD - loudness(x[:stop])) / 20))
    over = np.mean(np.abs(x) > 0.89) * 100
    x = limit(x)
    a, b = [x[int(t * RATE) :][: int(TRAIL * RATE)] for t in (start, end)]
    fit = float(pitches(a) @ pitches(b))
    step = loudness(b) - loudness(a)
    fade = int(0.25 * RATE)
    x[-fade:] *= np.linspace(1, 0, fade)[:, None]
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        with wave.open(t.name, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes((x * 32767).astype(np.int16).tobytes())
        subprocess.run(
            ["afconvert", "-f", "m4af", "-d", "aac", "-b", "112000", "-q", "127", "-s", "2", t.name, out],
            check=True,
        )
    print(f"{out}: {len(x) / RATE:.1f} s, held back {over:.2f} %, seam fits {fit:.2f}, steps {step:+.1f} dB")


main()
