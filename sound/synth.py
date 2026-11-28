"""
Original sound design and score for BUILD THE IMPOSSIBLE, synthesized from
scratch (no samples, no licensed music). Every brick that lands in the picture
gets its own click here: timings come from sound/events.json, which is written
from the same schedule the animation uses.

    python3 sound/synth.py  ->  public/audio/score.wav (48 kHz stereo, -14 LUFS)
"""
import json
import os

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(os.path.join(HERE, "events.json")))
T = data["T"]
EVENTS = data["events"]
DUR = 13.5
N = int(DUR * SR)
rng = np.random.default_rng(7)

L = np.zeros(N)
R = np.zeros(N)
# separate busses so the mix can be balanced
bus = {k: np.zeros((2, N)) for k in ["fx", "clicks", "music", "amb"]}


def t_(n):
    return np.arange(n) / SR


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def place(b, sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N:
        return
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[: N - i]
    a = np.clip(pan, -1, 1)
    gl = np.cos((a + 1) * np.pi / 4)
    gr = np.sin((a + 1) * np.pi / 4)
    bus[b][0, i : i + len(sig)] += sig * gain * gl
    bus[b][1, i : i + len(sig)] += sig * gain * gr


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


# ------------------------------------------------------------- instruments

def click(pitch=1.0, weight=1.0):
    """Plastic snap: a sharp broadband tick, two resonant modes and a body thock."""
    n = int(0.09 * SR)
    t = t_(n)
    tick = rng.standard_normal(n) * np.exp(-t * 900)
    tick = bp(tick, 1800 * pitch, 9000)
    modes = (np.sin(2 * np.pi * 3100 * pitch * t) * 0.5 + np.sin(2 * np.pi * 5200 * pitch * t) * 0.25) * np.exp(-t * 160)
    body = np.sin(2 * np.pi * 210 * pitch * t) * np.exp(-t * 55) * 0.6 * weight
    # the second, quieter "seat" tick 6-12 ms later
    d = int(rng.uniform(0.006, 0.012) * SR)
    s = tick * 1.0 + modes + body
    s[d:] += 0.45 * tick[: n - d]
    return s


def thump(f0=90, dur=0.45):
    n = int(dur * SR)
    t = t_(n)
    f = f0 * (1 + 1.5 * np.exp(-t * 30))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    s += lp(rng.standard_normal(n), 600) * np.exp(-t * 40) * 0.4
    return s


def whoosh(dur, f0, f1, curve=2.0):
    n = int(dur * SR)
    t = t_(n) / dur
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    # sweep a band through the noise in short blocks
    blk = 1024
    for i in range(0, n, blk):
        u = (i + blk / 2) / n
        fc = f0 + (f1 - f0) * u**curve
        seg = noise[max(0, i - 2048) : i + blk]
        y = bp(seg, max(40, fc * 0.6), min(SR / 2 - 100, fc * 1.6))
        out[i : i + blk] = y[-len(out[i : i + blk]) :]
    env = np.sin(np.pi * np.clip(t, 0, 1)) ** 1.5
    return out * env


def riser(dur, f0, f1):
    n = int(dur * SR)
    t = t_(n)
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.5 * np.sin(2 * ph + 0.3) + 0.25 * np.sin(3 * ph)
    env = (t / dur) ** 2.2
    return s * env


def mallet(freq, dur=0.6, bright=1.0):
    n = int(dur * SR)
    t = t_(n)
    s = np.sin(2 * np.pi * freq * t) * np.exp(-t * 6)
    s += 0.35 * bright * np.sin(2 * np.pi * freq * 4.0 * t) * np.exp(-t * 22)
    s += 0.12 * bright * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t * 45)
    atk = np.minimum(1, t / 0.002)
    return s * atk


def pluck(freq, dur=0.35):
    n = int(dur * SR)
    t = t_(n)
    ph = 2 * np.pi * freq * t
    s = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.33 * np.sin(3 * ph) + 0.2 * np.sin(4 * ph)) * np.exp(-t * 11)
    return lp(s, 4200) * np.minimum(1, t / 0.003)


def bell(freq, dur=3.0):
    n = int(dur * SR)
    t = t_(n)
    parts = [(1, 1, 1.6), (2.76, 0.45, 2.6), (5.40, 0.25, 4), (8.93, 0.12, 6), (0.5, 0.3, 1.2)]
    s = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * d) for m, a, d in parts)
    return s * np.minimum(1, t / 0.001)


def pad(freqs, dur, attack=0.6, release=1.2, cutoff=2400):
    n = int(dur * SR)
    t = t_(n)
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.006, 0.0, 0.0065):
            ph = 2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28)
            # band-limited-ish saw from 8 harmonics
            s += sum(np.sin(k * ph) / k for k in range(1, 9))
    s = lp(s, cutoff)
    env = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release)
    return s * np.clip(env, 0, 1) / (len(freqs) * 3)


def kick():
    n = int(0.42 * SR)
    t = t_(n)
    f = 46 + 110 * np.exp(-t * 28)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    s += bp(rng.standard_normal(n), 2000, 6000) * np.exp(-t * 300) * 0.25
    return s


def hat(open_=False):
    n = int((0.18 if open_ else 0.05) * SR)
    t = t_(n)
    return hp(rng.standard_normal(n), 7000) * np.exp(-t * (18 if open_ else 90))


# --------------------------------------------------------------- ambience

amb = lp(np.cumsum(rng.standard_normal(N)) * 0.02, 900) + hp(rng.standard_normal(N), 4000) * 0.004
amb = hp(amb, 40)
amb /= np.abs(amb).max()
env = np.ones(N)
env[-SR:] = np.linspace(1, 0.3, SR)
bus["amb"][0] += amb * env * 0.05
bus["amb"][1] += np.roll(amb, 9000) * env * 0.05

def sweep(b, sig, at, gain, pan0, pan1):
    """place a sound whose stereo position travels with the camera move"""
    i = int(at * SR)
    sig = sig[: max(0, N - i)]
    a = np.linspace(pan0, pan1, len(sig))
    bus[b][0, i : i + len(sig)] += sig * gain * np.cos((a + 1) * np.pi / 4)
    bus[b][1, i : i + len(sig)] += sig * gain * np.sin((a + 1) * np.pi / 4)


BEAT = 0.5  # 120 bpm
D = 62  # D4
scale = [0, 2, 4, 7, 9]  # major pentatonic


def deg(i, octv=0):
    return midi(D + scale[i % 5] + 12 * (i // 5) + 12 * octv)


# THE HOOK: D - F# - A - B~~ - A   ("ev-ery-thing STARTS - ...")
HOOK = [(0, 0.0, 0.25), (2, 0.25, 0.25), (3, 0.5, 0.25), (4, 0.75, 0.75), (3, 1.5, 0.5)]


def play_hook(at, inst, octv=1, gain=0.15, notes=5, spread=0.0):
    for i, (dg, off, ln) in enumerate(HOOK[:notes]):
        place("music", inst(deg(dg, octv), max(0.5, ln * 2.2)), at + off, gain * (1.25 if i == 3 else 1.0), spread * (i - 2) / 2)


# ----------------------------------------------------- scene 1: first brick
place("fx", pad([midi(50), midi(57)], 2.3, attack=1.2, release=0.6, cutoff=900), 0.0, 0.5)
place("fx", click(1.0, 1.4), T["seat"], 0.9)
place("fx", whoosh(0.8, 300, 2600, 1.6), T["riseStart"], 0.16)
# the hook is first heard as a whisper while the brick rises
for i, (dg, off, ln) in enumerate(HOOK[:3]):
    place("music", bell(deg(dg, 1), 1.4), T["riseStart"] + 0.12 + off * 0.9, 0.035)
place("fx", click(1.15, 0.8), T["riseEnd"] - 0.02, 0.6)
place("fx", riser(0.75, 180, 1400), T["split"] - 0.75, 0.10)
place("fx", whoosh(0.7, 400, 7000, 2.4), T["split"] - 0.65, 0.32)

# ------------------------------------------------- scene 2: the burst + bullet time
place("fx", thump(62, 1.4), T["split"], 0.95)
for i in range(8):
    place("clicks", click(rng.uniform(0.9, 1.3), 0.7), T["split"] + i * 0.008, 0.55, rng.uniform(-0.8, 0.8))
# slow-motion: the world drops an octave, a long low swell and a muffled heartbeat
n = int(0.85 * SR)
tt = t_(n)
slow = lp(rng.standard_normal(n), 380) * np.sin(np.pi * tt / 0.85) ** 2
place("fx", slow, T["split"] + 0.05, 0.5)
place("fx", lp(thump(48, 0.6), 300), T["split"] + 0.42, 0.45)
place("music", pad([midi(D - 24), midi(D - 17)], 0.95, attack=0.05, release=0.5, cutoff=500), T["split"], 0.6)
# camera pulls back through the hanging pieces (center -> right)
sweep("fx", whoosh(1.0, 220, 1800, 1.2), 1.97, 0.3, 0.0, 0.75)
# time snaps back: rush of the streams
sweep("fx", whoosh(0.9, 400, 6000, 2.2), 2.72, 0.38, -0.6, 0.6)
sweep("fx", riser(0.9, 220, 1760) * 0.5, 2.95, 0.12, 0.3, -0.3)
# rising to the top-down shot
sweep("fx", whoosh(0.85, 300, 3800, 1.4), 3.0, 0.3, 0.5, -0.2)
for k, (at, d, pan) in enumerate([(3.15, 0.9, -0.7), (3.45, 0.8, 0.7), (3.7, 0.8, -0.4)]):
    place("fx", whoosh(d, 300, 3600, 1.3), at, 0.18, pan)

# ---------------------------------------- scene 3: every brick snaps in
times = np.array([e["t"] for e in EVENTS])
for e in EVENTS:
    t0 = e["t"]
    if t0 < 3.9 or t0 > 8.3:
        continue
    k = e["k"]
    dens = np.count_nonzero(np.abs(times - t0) < 0.05)
    g = 0.5 / np.sqrt(max(1, dens))
    if k.startswith("base"):
        place("fx", thump(85, 0.6), t0, 0.7)
        place("clicks", click(0.7, 1.6), t0, 0.6)
        continue
    pitch = {"brick": 1.0, "plate": 1.25, "tile": 1.35, "round": 1.15, "cone": 1.3, "slope": 0.95, "bar": 1.5, "wheel": 0.85, "hub": 1.6, "board": 0.8}.get(k.split(":")[0], 1.0)
    pitch *= rng.uniform(0.9, 1.12)
    place("clicks", click(pitch, 0.8), t0 + rng.uniform(0, 0.004), g, rng.uniform(-0.65, 0.65))

# camera moves in the build
sweep("fx", whoosh(0.85, 4200, 300, 0.8), 4.85, 0.36, -0.2, 0.5)  # the dive (falling filter)
for at, pan in [(5.75, -0.8), (6.0, 0.8), (6.25, -0.7), (6.45, 0.7)]:  # buildings passing the lens
    place("fx", whoosh(0.32, 600, 3200, 1.0), at, 0.2, pan)
sweep("fx", whoosh(0.7, 300, 3000, 1.6), 6.6, 0.28, 0.6, -0.3)  # climb out
sweep("fx", whoosh(0.85, 500, 2500, 1.2), 7.25, 0.18, -0.3, 0.4)
# the train joins the city
place("fx", lp(whoosh(1.2, 200, 900, 1.0), 1200), 7.2, 0.12, 0.4)

# ------------------------------------------------------------------ score
# catch-up arpeggio, accelerating into the 4.0 s downbeat
ats = 2.75 + 1.25 * (1 - (1 - np.linspace(0, 1, 14)) ** 1.6)
for i, at in enumerate(ats[:-1]):
    place("music", pluck(deg([0, 2, 3, 4, 5, 7][i % 6], 0), 0.28), at, 0.1 + i * 0.008, -0.4 + 0.8 * (i % 2))
# groove while the city builds
for bt in range(8):
    at = 4.0 + bt * BEAT
    place("music", kick(), at, 0.55)
    if bt % 2 == 1:
        place("music", hat(True), at, 0.05, 0.3)
    for s16 in (1, 3):
        place("music", hat(), at + s16 * BEAT / 4, 0.045, -0.3)
    bassn = [D - 24, D - 24, D - 17, D - 17, D - 22, D - 22, D - 15, D - 19][bt]
    place("music", lp(pluck(midi(bassn), 0.45), 900), at, 0.45)
# the hook on mallets, then again an octave up with an answer
play_hook(4.0, mallet, 0, 0.2, spread=0.5)
play_hook(6.0, mallet, 1, 0.17, spread=-0.5)
for i, dg in enumerate([5, 4, 3, 2]):
    place("music", pluck(deg(dg, 1), 0.3), 7.0 + i * BEAT / 2, 0.08, 0.4)
for i in range(8):
    place("music", hat(), 7.5 + i * BEAT / 8, 0.03 + i * 0.008, 0.2)
place("music", riser(0.6, 300, 2400), 7.55, 0.05)

# ------------------------------------- scene 4: the last piece + the sunset
place("fx", click(0.9, 2.0), T["final"], 1.1)
place("fx", thump(60, 1.2), T["final"], 0.6)
play_hook(T["final"], bell, 1, 0.09, spread=0.6)  # full statement of the hook
place("music", pad([midi(D - 12), midi(D - 5), midi(D + 4), midi(D + 9)], 2.6, attack=0.08, release=1.4, cutoff=3200), T["final"], 0.55)
place("music", kick(), T["final"], 0.6)
sweep("fx", whoosh(1.9, 900, 180, 0.7) * 0.8, 8.1, 0.2, 0.2, -0.2)  # wide airy pull-back
# each wave of windows switching on rings one note higher
for i, tw in enumerate(T["windows"]):
    place("music", bell(deg(i + 2, 1), 1.4), tw, 0.035, -0.7 + 0.2 * i)
place("music", pad([midi(D - 10), midi(D - 3), midi(D + 2), midi(D + 7)], 2.4, attack=0.6, release=1.0, cutoff=2000), 9.0, 0.36)

# --------------------------------------------------- scene 5: brand ending
# the three bars play the first three notes of the hook
for i, tb in enumerate(T["bars"]):
    place("fx", click(1.0 + 0.12 * i, 1.0), tb, 0.85, [-0.3, 0, 0.3][i])
    place("music", mallet(deg(HOOK[i][0], 1), 0.9, 0.9), tb, 0.16)
# the wordmark lands on the long note
place("fx", whoosh(0.5, 800, 5000, 1.0), T["word"] - 0.1, 0.08)
place("music", mallet(deg(HOOK[3][0], 1), 1.4, 1.0), T["word"] + 0.12, 0.2)
place("music", bell(deg(HOOK[3][0], 2), 1.6), T["word"] + 0.12, 0.05)
for i in range(6):
    place("clicks", click(1.5, 0.3), T["tagline"] + i * 0.085, 0.12, -0.5 + 0.2 * i)
place("music", mallet(deg(HOOK[4][0], 1), 1.0, 0.8), T["tagline"] + 0.35, 0.13)
# the final connection resolves home
place("fx", click(0.85, 2.2), T["finalClick"], 1.0)
place("fx", thump(75, 0.8), T["finalClick"], 0.35)
end_chord = [midi(D - 12), midi(D - 5), midi(D), midi(D + 4), midi(D + 7), midi(D + 14)]
place("music", pad(end_chord, DUR - T["finalClick"], attack=0.03, release=0.8, cutoff=3600), T["finalClick"], 0.7)
place("music", mallet(deg(0, 2), 1.4, 1.0), T["finalClick"], 0.14)
place("music", bell(deg(0, 2), 1.0), T["finalClick"] + 0.02, 0.06)
place("music", kick(), T["finalClick"], 0.45)

# ------------------------------------------------------------ space + mix
def reverb(x, length=1.6, decay=3.2, mix=0.22):
    n = int(length * SR)
    t = t_(n)
    ir = rng.standard_normal(n) * np.exp(-t * decay)
    ir = lp(ir, 6000)
    ir /= np.sqrt((ir**2).sum())
    wet = fftconvolve(x, ir)[: len(x)]
    return x * (1 - mix) + wet * mix * 1.8


mixdown = np.zeros((2, N))
gains = {"amb": 1.0, "fx": 1.0, "clicks": 1.0, "music": 0.9}
verb = {"amb": 0.0, "fx": 0.18, "clicks": 0.16, "music": 0.3}
for k, b in bus.items():
    for ch in range(2):
        y = b[ch]
        if verb[k] > 0:
            y = reverb(y, mix=verb[k])
        mixdown[ch] += y * gains[k]

# gentle glue compression (RMS envelope follower)
def compress(x, thr=0.35, ratio=3.0):
    env = np.sqrt(lp(np.maximum(x[0] ** 2, x[1] ** 2), 12))
    g = np.ones_like(env)
    over = env > thr
    g[over] = (thr + (env[over] - thr) / ratio) / env[over]
    return x * g


mixdown = compress(mixdown)
mixdown = np.stack([hp(c, 25) for c in mixdown])
fade = np.ones(N)
fade[-int(0.35 * SR):] = np.linspace(1, 0, int(0.35 * SR)) ** 1.5
mixdown *= fade

try:
    import pyloudnorm as pyln

    meter = pyln.Meter(SR)
    lufs = meter.integrated_loudness(mixdown.T)
    mixdown *= 10 ** ((-14.0 - lufs) / 20)
    print(f"loudness {lufs:.1f} LUFS -> -14 LUFS")
except Exception as e:  # pragma: no cover
    print("pyloudnorm unavailable", e)
peak = np.abs(mixdown).max()
if peak > 0.7:  # soft-knee ceiling: transparent below -3 dBFS, never above -0.4 dBFS
    a = np.abs(mixdown)
    knee = 0.7 + 0.255 * np.tanh((a - 0.7) / 0.255)
    mixdown = np.where(a > 0.7, np.sign(mixdown) * knee, mixdown)
print(f"peak {20 * np.log10(np.abs(mixdown).max()):.2f} dBFS")

out = os.path.join(HERE, "..", "public", "audio")
os.makedirs(out, exist_ok=True)
pcm = (np.clip(mixdown.T, -1, 1) * 32767).astype("<i2")
import wave

with wave.open(os.path.join(out, "score.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("wrote public/audio/score.wav", f"{DUR}s")
