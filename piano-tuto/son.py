"""Joue la leçon avec un vrai piano échantillonné (Salamander Grand Piano) et exporte le MIDI."""
import struct
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, resample_poly

SR = 48000
DOS = Path(__file__).parent / "node_modules/@audio-samples/piano-velocity8/audio"
_cache = {}


def note(p):
    if p in _cache: return _cache[p]
    ref = min(range(21, 109, 3), key=lambda q: abs(q - p))
    nom = f"{ {0: 'C', 3: 'D#', 6: 'F#', 9: 'A'}[ref % 12] }{ref // 12 - 1}v8.ogg"
    x, sr = sf.read(DOS / nom, dtype="float32", always_2d=True)
    x = x[: sr * 8]; x = x if x.shape[1] == 2 else np.repeat(x, 2, 1)
    if sr != SR: x = resample_poly(x, SR, sr, axis=0)
    r = 2 ** ((p - ref) / 12); i = np.arange(0, len(x) - 1, r)
    x = np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    fort = np.abs(x).max(1) > 0.01 * np.abs(x).max(); x = x[max(0, int(fort.argmax()) - 60):]  # retire le blanc avant l'attaque
    _cache[p] = x / (np.sqrt((x[: SR // 2] ** 2).mean()) + 1e-6) * 0.1
    return _cache[p]


def jouer(P, sortie):
    out = np.zeros((int((P["duree"] + 1) * SR), 2), np.float32)
    for n in P["notes"]:
        x, pedale = note(n["p"]), 0.10 if n["h"] == "D" else 0.06
        d = int((n["d"] + pedale) * SR); q = int(0.22 * SR); y = x[: d + q].copy()
        k = min(q, max(0, len(y) - d))
        if k: y[-k:] *= np.exp(-np.linspace(0, 6, k))[:, None]
        g = 1.0 if n["h"] == "D" else 0.50
        i = int(n["t"] * SR); y = y[: len(out) - i]; out[i:i + len(y)] += g * y
    # Petite pièce : réverbération courte
    al = np.random.default_rng(1); N = int(1.1 * SR); env = np.exp(-np.linspace(0, 7, N))[:, None]
    ir = al.normal(size=(N, 2)) * env; ir[: int(0.012 * SR)] = 0; ir = np.stack([np.convolve(ir[:, c], np.ones(12) / 12, "same") for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
    out += 0.16 * np.stack([fftconvolve(out[:, c], ir[:, c])[: len(out)] for c in (0, 1)], 1)
    out = np.tanh(out / (np.abs(out).max() + 1e-6) * 1.15) * 0.86
    sf.write(sortie, out[: int(P["duree"] * SR)], SR)


def midi(P, bpm, sortie):
    """Dernière section de la leçon (vitesse réelle), une piste par main."""
    s, tpq = P["sections"][-1], 480; tic = lambda t: max(0, round((t - s["t0"]) * bpm / 60 * tpq))
    def var(n):
        o = [n & 127]
        while n := n >> 7: o.append(n & 127 | 128)
        return bytes(o[::-1])
    pistes = [b"\x00\xff\x51\x03" + struct.pack(">I", round(6e7 / bpm))[1:]]
    for c, h in enumerate("DG"):
        ev = sorted((tic(t), o, n["p"]) for n in P["notes"] if n["h"] == h and n["t"] >= s["t0"] - 1e-6 for t, o in ((n["t"], 1), (n["t"] + n["d"], 0)))
        b, av = b"", 0
        for t, o, p in ev: b += var(t - av) + bytes([(0x90 if o else 0x80) + c, p, 80 if o else 0]); av = t
        pistes.append(b)
    blocs = b"".join(b"MTrk" + struct.pack(">I", len(b) + 4) + b + b"\x00\xff\x2f\x00" for b in pistes)
    Path(sortie).write_bytes(b"MThd" + struct.pack(">IHHH", 6, 1, len(pistes), tpq) + blocs)
