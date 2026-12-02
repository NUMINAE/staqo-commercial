"""
Sound for the short cuts, made from the film's own score and synth parts.

    python3 sound/cuts_audio.py  ->  public/audio/bumper.wav  (6.0 s)
                                     public/audio/sting.wav   (3.5 s, loops)

bumper: the score is cut at exactly the same film times as the picture
        (src/cuts/edits.ts), with 8 ms fades at each joint, so every brick
        click still lands on its brick.
sting:  three plastic snaps as the three bars of the mark land, the first
        notes of the hook as the wordmark rises, a soft lift-off at the end.
        Silent at both ends, so it loops without a click.
"""
import json
import os
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "audio")
rng = np.random.default_rng(11)


def t_(n):
    return np.arange(n) / SR


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def read_wav(path):
    with wave.open(path, "rb") as w:
        assert w.getframerate() == SR and w.getnchannels() == 2
        a = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64) / 32767
    return a.reshape(-1, 2).T


def write_wav(path, x):
    pcm = (np.clip(x.T, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def loudness(x, target=-14.0):
    try:
        import pyloudnorm as pyln

        lufs = pyln.Meter(SR).integrated_loudness(x.T)
        x = x * 10 ** ((target - lufs) / 20)
        print(f"  loudness {lufs:.1f} -> {target} LUFS")
    except Exception as e:  # pragma: no cover
        print("  pyloudnorm unavailable", e)
    peak = np.abs(x).max()
    if peak > 0.89:
        x = x * 0.89 / peak
    print(f"  peak {20 * np.log10(np.abs(x).max()):.2f} dBFS")
    return x


# ------------------------------------------------------------------ bumper
edits = json.load(open(os.path.join(HERE, "..", "src", "cuts", "edits.json")))
score = read_wav(os.path.join(OUT, "score.wav"))
fade = int(0.008 * SR)
parts = []
for a, b in edits["bumper"]:
    seg = score[:, int(round(a * SR)) : int(round(b * SR))].copy()
    ramp = np.linspace(0, 1, fade)
    seg[:, :fade] *= ramp
    seg[:, -fade:] *= ramp[::-1]
    parts.append(seg)
bumper = np.concatenate(parts, axis=1)
tail = int(0.25 * SR)
bumper[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
print("bumper", f"{bumper.shape[1] / SR:.3f}s")
write_wav(os.path.join(OUT, "bumper.wav"), loudness(bumper))

# ------------------------------------------------------------------- sting
DUR = 3.5
N = int(DUR * SR)
mix = np.zeros((2, N))


def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    sig = sig[: N - i]
    a = np.clip(pan, -1, 1)
    mix[0, i : i + len(sig)] += sig * gain * np.cos((a + 1) * np.pi / 4)
    mix[1, i : i + len(sig)] += sig * gain * np.sin((a + 1) * np.pi / 4)


def click(pitch=1.0, weight=1.0):
    n = int(0.09 * SR)
    t = t_(n)
    tick = bp(rng.standard_normal(n) * np.exp(-t * 900), 1800 * pitch, 9000)
    modes = (np.sin(2 * np.pi * 3100 * pitch * t) * 0.5 + np.sin(2 * np.pi * 5200 * pitch * t) * 0.25) * np.exp(-t * 160)
    body = np.sin(2 * np.pi * 210 * pitch * t) * np.exp(-t * 55) * 0.6 * weight
    d = int(0.009 * SR)
    s = tick + modes + body
    s[d:] += 0.45 * tick[: n - d]
    return s


def mallet(freq, dur=0.6, bright=1.0):
    n = int(dur * SR)
    t = t_(n)
    s = np.sin(2 * np.pi * freq * t) * np.exp(-t * 6)
    s += 0.35 * bright * np.sin(2 * np.pi * freq * 4.0 * t) * np.exp(-t * 22)
    s += 0.12 * bright * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t * 45)
    return s * np.minimum(1, t / 0.002)


def bell(freq, dur=1.6):
    n = int(dur * SR)
    t = t_(n)
    parts_ = [(1, 1, 1.6), (2.76, 0.45, 2.6), (5.40, 0.25, 4), (8.93, 0.12, 6)]
    return sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * d) for m, a, d in parts_) * np.minimum(1, t / 0.001)


def whoosh(dur, f0, f1):
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    blk = 1024
    for i in range(0, n, blk):
        fc = f0 + (f1 - f0) * ((i + blk / 2) / n) ** 2
        seg = noise[max(0, i - 2048) : i + blk]
        y = bp(seg, max(40, fc * 0.6), min(SR / 2 - 100, fc * 1.6))
        out[i : i + blk] = y[-len(out[i : i + blk]) :]
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


# the bars land 0.23 s after each drop starts (src/sting/Sting.tsx: inT + 0.72 * 0.32)
for i, at in enumerate([0.25 + i * 0.22 + 0.23 for i in range(3)]):
    place(click(1.0 + 0.08 * i, 1.2), at, 0.8, (i - 1) * 0.35)
    place(whoosh(0.22, 2400, 600), at - 0.2, 0.05, (i - 1) * 0.35)
# the hook (D F# A) as the wordmark rises, then the "click" of the whole mark
for i, (note, off) in enumerate([(74, 0.0), (78, 0.12), (81, 0.24)]):
    place(mallet(midi(note), 0.9, 0.8), 0.95 + off, 0.16, -0.3 + 0.3 * i)
place(bell(midi(86), 1.6), 1.05, 0.06)
place(click(0.8, 1.6), 1.05, 0.5)
# lift-off: a short rising air sound, gone before the loop point
place(whoosh(0.5, 500, 3200), 2.85, 0.12)
m = np.stack([hp(c, 30) for c in mix])
end = int(0.12 * SR)
m[:, -end:] *= np.linspace(1, 0, end)  # last 120 ms silent-going, so the loop joins cleanly
m[:, : int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))
print("sting", f"{m.shape[1] / SR:.3f}s")
write_wav(os.path.join(OUT, "sting.wav"), loudness(m, -16.0))
