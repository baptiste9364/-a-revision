"""Écoute un son et en tire : le tempo, les accords et la mélodie."""
import subprocess
from pathlib import Path

import numpy as np
import onnxruntime as ort

SR, HOP, FEN = 22050, 256, 22050 * 2 - 256
IPS = SR / HOP  # images d'analyse par seconde
MODELE = Path(__file__).parent / "modeles" / "basic-pitch.onnx"
MIDI0 = 21


def lire_audio(chemin, debut=0.0, duree=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(debut)] + (["-t", str(duree)] if duree else [])
    cmd += ["-i", str(chemin), "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    r = subprocess.run(cmd, capture_output=True)
    if r.returncode or not r.stdout:
        raise SystemExit(f"Impossible de lire le son « {chemin} ».\n{r.stderr.decode()[-300:]}")
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2)


def analyser(x):
    """Probabilités de notes, d'attaques et de hauteur fine (modèle Basic Pitch de Spotify)."""
    opts = ort.SessionOptions(); opts.log_severity_level = 3
    s = ort.InferenceSession(str(MODELE), opts, providers=["CPUExecutionProvider"])
    rec, pas = 30 * HOP, FEN - 30 * HOP
    y = np.concatenate([np.zeros(rec // 2, np.float32), x])
    fens = [np.pad(y[i:i + FEN], (0, max(0, FEN - len(y[i:i + FEN])))) for i in range(0, len(y), pas)]
    noms, sorties = [o.name for o in s.get_outputs()], []
    for i in range(0, len(fens), 8):
        lot = np.stack(fens[i:i + 8])[..., None].astype(np.float32)
        sorties.append(dict(zip(noms, s.run(None, {s.get_inputs()[0].name: lot}))))
    # Le pas entre deux fenêtres (141,27 images) n'est pas entier : on relit chaque instant dans la bonne fenêtre, sans dérive.
    m = np.arange(int(len(x) / HOP)); i = np.minimum((m * HOP) // pas, len(fens) - 1)
    j = np.clip(np.round(m + 15 - i * pas / HOP).astype(int), 0, 171)
    coller = lambda k: np.concatenate([o[k] for o in sorties])[i, j]
    cont, notes, att = (coller(f"StatefulPartitionedCall:{i}") for i in range(3))
    return notes, att, cont


def analyser_accorde(x):
    """Comme analyser, mais remet d'abord le son au diapason : les versions accélérées tombent souvent entre deux touches.
    Renvoie aussi le facteur de vitesse appliqué."""
    r = analyser(x)
    e = np.maximum(r[2] - 0.15, 0).mean(0); z = (e * np.exp(2j * np.pi * (np.arange(len(e)) % 3) / 3)).sum()
    ecart = (np.angle(z) / (2 * np.pi) - 1 / 3 + 0.5) % 1 - 0.5  # en demi-tons
    if abs(ecart) < 0.12 or abs(z) < 0.2 * e.sum(): return *r, 1.0
    v = 2 ** (-ecart / 12)
    return *analyser(np.interp(np.arange(0, len(x) - 1, v), np.arange(len(x)), x).astype(np.float32)), v


def grille(att, notes, bpm=None):
    """Tempo constant et position du premier temps, trouvés en calant une grille sur les attaques."""
    f = att.sum(1) + 0.5 * np.maximum(0, np.diff(notes.sum(1), prepend=0))
    f = np.maximum(0, f - np.convolve(f, np.ones(41) / 41, "same"))
    t = np.arange(len(f)) / IPS
    F = lambda per: np.abs(np.sum(f * np.exp(-2j * np.pi * t / per)))
    cands = [bpm] if bpm else np.arange(70, 175, 0.1)
    def note(b):
        p = 60 / b
        return (F(p) + 0.8 * F(p / 2) + 0.5 * F(p / 4)) * np.exp(-0.5 * (np.log2(b / 112) / 0.55) ** 2)
    b = max(cands, key=note)
    if not bpm and note(round(b)) > 0.97 * note(b): b = round(b)  # les sons produits en studio ont presque toujours un tempo entier
    p = 60 / b
    # Phase : maximise l'énergie sur les temps et les demi-temps
    ph = np.linspace(0, p, 64, endpoint=False)
    def gain(o):
        c = np.arange(o, t[-1], p); lit = lambda u: np.interp(u, t, f).sum()
        return lit(c) + 0.5 * lit(c + p / 2) + 0.2 * (lit(c + p / 4) + lit(c + 3 * p / 4))
    return float(b), float(max(ph, key=gain))


ACC = {"": [0, 4, 7], "m": [0, 3, 7]}
GAMMES = {"": [0, 2, 4, 5, 7, 9, 11], "m": [0, 2, 3, 5, 7, 8, 10]}


def tonalite(notes, accs):
    """Gamme qui contient le mieux les accords et les notes entendus : (fondamentale, "" ou "m")."""
    v = np.bincount((np.arange(88) + MIDI0) % 12, np.maximum(notes.mean(0), 0), 12); v /= v.sum()
    def score(k):
        g = dans_gamme(k); dedans = np.mean([all((r + i) % 12 in g for i in ACC[q]) for r, q in accs])
        return dedans + sum(v[i] for i in g) + 0.5 * np.mean([a == k for a in accs])
    return max(((r, q) for q in ACC for r in range(12)), key=score)


def dans_gamme(ton):
    return {(ton[0] + i) % 12 for i in GAMMES[ton[1]]}


def accords(notes, p, o, nb_temps, ton=None, decalage=None):
    """Un accord majeur ou mineur tous les 2 temps, lissé (Viterbi). Trouve aussi sur quel temps les accords changent."""
    nt, noms = len(notes), [(r, q) for q in ACC for r in range(12)]
    gab = np.zeros((24, 12))
    for i, (r, q) in enumerate(noms):
        gab[i, [(r + k) % 12 for k in ACC[q]]] = [1.0, 0.8, 0.9]
    gab = gab - gab.mean(1, keepdims=True); gab /= np.linalg.norm(gab, axis=1, keepdims=True)
    cl = (np.arange(88) + MIDI0) % 12; grave = np.arange(88) + MIDI0 < 53
    plis = lambda v: np.bincount(cl, v, 12)
    registre = np.where(grave, 1.5, np.where(np.arange(88) + MIDI0 < 57, 1.0, 0.4))  # la voix compte moins que l'accompagnement
    # Les notes présentes tout le morceau servent peu à distinguer les accords.
    tonal = plis(notes.mean(0)); tonal /= np.linalg.norm(tonal)
    gamme = dans_gamme(ton) if ton else set(range(12))
    hors = np.array([sum((r + i) % 12 not in gamme for i in ACC[q]) for r, q in noms])
    meilleur = None
    for dec in ((0, 1) if decalage is None else (decalage % 2,)):
        obs, bords = [], np.arange(dec, nb_temps - 1, 2)
        for k in bords:
            a, m, b = (int((o + (k + d) * p) * IPS) for d in (0, 1, 2))
            seg = notes[max(0, a):max(1, min(nt, b))]
            if not len(seg): obs.append(np.zeros(24)); continue
            ch = plis(np.sqrt(np.maximum(seg.mean(0), 0)) * registre); ch = ch / (np.linalg.norm(ch) + 1e-6) - 0.15 * tonal
            ch -= ch.mean(); ch /= np.linalg.norm(ch) + 1e-6
            # La basse jouée au début de l'accord donne la fondamentale.
            tete = notes[max(0, a - 2):max(1, a + int(0.9 * p * IPS))]
            ba = plis(tete.mean(0) * grave) + 0.4 * plis(seg.mean(0) * grave); ba = ba / (ba.max() + 0.05)
            obs.append(gab @ ch + 0.75 * np.array([ba[r] + 0.25 * ba[(r + 7) % 12] for r, _ in noms]) - 0.22 * hors)
        obs = np.array(obs); n = len(obs)
        # Beaucoup de sons bouclent sur 4 ou 8 accords : on fait la moyenne des tours quand la boucle est nette.
        for tour in (4, 8):
            if n >= 2 * tour and np.mean([np.corrcoef(obs[i], obs[i + tour])[0, 1] for i in range(n - tour)]) > 0.55:
                obs = np.array([0.3 * obs[i] + 0.7 * obs[i % tour::tour].mean(0) for i in range(n)]); break
        T = np.full((24, 24), -0.14); np.fill_diagonal(T, 0)
        s, prec = obs[0].copy(), np.zeros((n, 24), int)
        for i in range(1, n):
            c = s[:, None] + T; prec[i] = c.argmax(0); s = c.max(0) + obs[i]
        ch = [int(s.argmax())]
        for i in range(n - 1, 0, -1): ch.append(int(prec[i][ch[-1]]))
        note = s.max() / n
        if meilleur is None or note > meilleur[0]: meilleur = (note, dec, [noms[i] for i in ch[::-1]])
    return meilleur[1], meilleur[2]


def harmonie(notes, p, o, nb_temps, decalage=None):
    """Accords sans a priori, puis tonalité, puis accords corrigés par la tonalité."""
    _, a = accords(notes, p, o, nb_temps, None, decalage); ton = tonalite(notes, a)
    return ton, *accords(notes, p, o, nb_temps, ton, decalage)


def melodie(notes, att, cont, p, o, nb_temps, ton, bas=55, haut=86):
    """Ligne chantée : le chemin le plus présent et le plus continu, puis calage au quart de temps."""
    N = notes[:, bas - MIDI0:haut - MIDI0 + 1]
    c = cont[:, 3 * (bas - MIDI0):3 * (haut - MIDI0 + 1)].reshape(len(cont), -1, 3).max(2)
    aigu = np.linspace(-0.05, 0.10, N.shape[1])
    # Une harmonique supérieure ne doit pas passer pour la mélodie.
    pen = np.zeros_like(N)
    for h, w in ((12, 0.45), (19, 0.35)): pen[:, h:] += w * N[:, :-h]
    e = 0.65 * N + 0.45 * c + aigu - np.minimum(pen, 0.3) * (N < 0.55)
    A = att[:, bas - MIDI0:haut - MIDI0 + 1]
    gamme = dans_gamme(ton)
    e = e + 0.25 * A - 0.12 * np.array([(bas + i) % 12 not in gamme for i in range(N.shape[1])])
    n, k = e.shape; sil = 0.30
    E = np.hstack([e, np.full((n, 1), sil)])
    d = np.abs(np.subtract.outer(np.arange(k), np.arange(k)))
    T = np.full((k + 1, k + 1), -0.9); T[:k, :k] = -0.7 - 0.05 * d; np.fill_diagonal(T, 0)
    s, prec = E[0].copy(), np.zeros((n, k + 1), np.int16)
    for i in range(1, n):
        q = s[:, None] + T; prec[i] = q.argmax(0); s = q.max(0) + E[i]
    ch = np.zeros(n, int); ch[-1] = s.argmax()
    for i in range(n - 1, 0, -1): ch[i - 1] = prec[i][ch[i]]
    # Rythme lisible : une case par croche (double croche si le morceau est lent), au plus une attaque par case.
    q = p / 2 if 60 / p >= 96 else p / 4
    flux = np.maximum(0, np.diff(c, axis=0, prepend=c[:1])).sum(1); flux /= np.percentile(flux, 98) + 1e-6
    bouge = np.array([i for i in range(1, n) if ch[i] != ch[i - 1] and ch[i] < k])
    impulsion = np.array([A[i, ch[i]] if ch[i] < k else 0 for i in range(n)]) + 0.35 * np.minimum(flux, 1)
    if len(bouge): impulsion[bouge] += 0.4
    # La voix est souvent un peu en retard ou en avance sur la grille.
    tps = np.arange(n) / IPS
    lit = lambda d: np.interp(np.arange(o + d, tps[-1], q), tps, np.convolve(impulsion, [0.25, 0.5, 1, 0.5, 0.25], "same")).sum()
    dec = max(np.linspace(-0.35, 0.35, 29) * q, key=lambda d: lit(d) * (1 - 0.25 * abs(d) / q))
    out, nb = [], int(nb_temps * p / q)
    for g in range(nb):
        a, b = (int((o + dec + (g + d) * q) * IPS) for d in (0, 1)); a = max(0, a); b = min(n, b)
        if b - a < 4: continue
        r = min(3, a); v = ch[a + 1:b - 1]; poids = np.bincount(v, minlength=k + 1).astype(float); h = int(poids.argmax())
        if h == k or poids[h] < 0.35 * len(v): continue
        fort = impulsion[a - r:a + max(4, (b - a) // 2)].max(); lie = out and out[-1][1] == g and out[-1][2] == h + bas
        if lie and fort < 0.42: out[-1][1] = g + 1
        else: out.append([g, g + 1, h + bas])
    # Une note isolée très loin de ses deux voisines vient presque toujours de l'accompagnement.
    for i in range(1, len(out) - 1):
        a, b, c_ = out[i - 1][2], out[i][2], out[i + 1][2]
        if min(abs(b - a), abs(b - c_)) >= 7 and abs(a - c_) <= 5: out[i][2] = a
    return q, out
