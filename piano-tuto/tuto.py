#!/usr/bin/env python3
"""Un son en entrée, une vidéo de tuto piano en sortie.

    python tuto.py son.mp3 --titre "Nom du son"
"""
import argparse
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

ICI = Path(__file__).parent
sys.path.insert(0, str(ICI))
try:
    import arranger
    import son as piano
    import transcrire as T
except ImportError as e:
    sys.exit(f"Il manque une bibliothèque ({e.name}). Lance : pip install -r {ICI / 'requirements.txt'}")

SANS = str.maketrans("éèê", "eee")
DEGRES = {"do": 0, "re": 2, "mi": 4, "fa": 5, "sol": 7, "la": 9, "si": 11}


def lire_nom(s):
    m = re.fullmatch(r"(do|re|mi|fa|sol|la|si)(#|♯|b|♭)?(-?\d)?(m)?", s.lower().translate(SANS))
    if not m: sys.exit(f"Note ou accord incompris : « {s} » (exemples : Do4, Sib4, Fa#4 ; accords : Do, Lam, Sib)")
    h = DEGRES[m[1]] + (1 if m[2] in ("#", "♯") else -1 if m[2] else 0)
    return h, m[3], m[4] or ""


def ecrire_notes(f, titre, bpm, pas, temps, ton, mel, accs):
    """Fichier texte que l'on peut corriger à la main, puis relancer avec --notes."""
    noms = [n.replace("♯", "#").replace("♭", "b") for n in arranger.noms_pour(ton)]
    cases, i, nb = [], 0, round(temps / pas)
    deb = {m[0]: m for m in mel}
    while i < nb:
        if i in deb: a, b, p = deb[i]; b = min(b, nb); cases.append(f"{noms[p % 12]}{p // 12 - 1}" + (f":{b - a}" if b - a > 1 else "")); i = max(b, i + 1)
        else: cases.append("-"); i += 1
    lignes, l, c = [], [], 0
    for x in cases:
        l.append(x); c += int(x.split(":")[1]) if ":" in x else 1
        if c >= round(4 / pas): lignes.append(l); l, c = [], 0
    if l: lignes.append(l)
    f.write_text("\n".join([
        "# Corrige ce fichier puis relance : python tuto.py --notes " + f.name,
        "# droite : une note par case, « Do5:2 » dure 2 cases, « - » est un silence. gauche : un accord tous les 2 temps (m = mineur).",
        f"titre: {titre}", f"tempo: {bpm:g}", f"case: {pas:g}", f"tonalite: {noms[ton[0]]}{ton[1]}",
        *("droite: " + " ".join(x) for x in lignes),
        *("gauche: " + " ".join(noms[r] + q for r, q in accs[k:k + 8]) for k in range(0, len(accs), 8))]) + "\n", "utf-8")


def lire_notes(f):
    d = {"droite": [], "gauche": []}
    for l in Path(f).read_text("utf-8").splitlines():
        if not l.strip() or l.startswith("#"): continue
        k, v = l.split(":", 1); k = k.strip().lower()
        if k in ("droite", "gauche"): d[k] += v.split()
        else: d[k] = v.strip()
    pas, mel, i = float(d["case"]), [], 0
    for x in d["droite"]:
        n, _, l = x.partition(":"); l = int(l or 1)
        if n != "-": h, o, _ = lire_nom(n); mel.append([i, i + l, h + 12 * (int(o or 4) + 1)])
        i += l
    accs = [(lambda h, _, q: (h % 12, q))(*lire_nom(x)) for x in d["gauche"]]
    h, _, q = lire_nom(d["tonalite"])
    return d["titre"], float(d["tempo"]), pas, 2 * len(accs), (h % 12, q), mel, accs


def ecouter(a):
    x = T.lire_audio(a.son, a.debut or 0, 60)
    if len(x) < 5 * T.SR: sys.exit("Le son est trop court : il faut au moins 5 secondes.")
    notes, att, cont, vit = T.analyser_accorde(x.mean(1))
    bpm, o = T.grille(att, notes, a.tempo and a.tempo / vit); p = 60 / bpm; nb = int((len(notes) / T.IPS - o) / p)
    ton, dec, accs = T.harmonie(notes, p, o, nb, a.decalage)
    q, mel = T.melodie(notes, att, cont, p, o + dec * p, int(nb - dec), ton); pas = q / p
    # Extrait de 8, 16 ou 32 temps selon la durée visée, là où la mélodie est la plus présente (la plus tôt à égalité).
    dispo = 2 * len(accs); n = min((k for k in (8, 16, 32) if k <= dispo), key=lambda k: arranger.choisir_duree(k * p / vit, False, a.duree)[2], default=dispo)
    plein = lambda d: sum(min(b * pas, d + n) - a_ * pas for a_, b, _ in mel if d <= a_ * pas < d + n)
    dep = [0] if a.debut is not None else range(0, dispo - n + 1, 2); top = max(map(plein, dep)); d = next(k for k in dep if plein(k) >= 0.88 * top)
    mel = [[round(x_ - d / pas), round(y - d / pas), h] for x_, y, h in mel if d <= x_ * pas < d + n]; accs = accs[d // 2:(d + n) // 2]
    if not mel: sys.exit("Je n'ai pas trouvé de mélodie. Essaie un passage plus clair avec --debut.")
    bpm = a.tempo or bpm * vit
    return round(bpm, 1), pas, n, ton, arranger.registre(mel), accs


def main():
    ap = argparse.ArgumentParser(description="Transforme un son en vidéo de tuto piano (1080×1920) avec des mains 3D.")
    ap.add_argument("son", nargs="?", help="fichier audio ou vidéo : mp3, wav, m4a, mp4, mov…")
    ap.add_argument("--titre", help="titre affiché dans la vidéo")
    ap.add_argument("--debut", type=float, help="seconde où commence le passage connu (sinon : choisi tout seul)")
    ap.add_argument("--niveau", choices=["facile", "rythme"], default="facile", help="main gauche : accords tenus, ou accompagnement qui rebondit")
    ap.add_argument("--touches-blanches", action="store_true", help="transpose pour éviter les touches noires")
    ap.add_argument("--tempo", type=float, help="tempo en BPM, si tu le connais")
    ap.add_argument("--decalage", type=float, help="si les accords tombent à côté du premier temps : 0, 0.5, 1 ou 1.5")
    ap.add_argument("--duree", type=float, default=74, help="durée visée en secondes (74 par défaut)")
    ap.add_argument("--decor", choices=["disco", "bleu"], default="disco", help="ambiance : nuit disco rose et or, ou scène bleue sans boule")
    ap.add_argument("--fond", help="image de fond"); ap.add_argument("--peau", help="couleur des mains, par exemple #8d5a3c")
    ap.add_argument("--notes", help="repartir d'un fichier de notes corrigé, sans réécouter le son")
    ap.add_argument("--sortie", default="sorties", help="dossier de sortie"); ap.add_argument("--apercu", action="store_true", help="une seule image, pour vérifier vite")
    a = ap.parse_args()
    if a.fond and not Path(a.fond).exists(): sys.exit(f"Image de fond introuvable : {a.fond}")
    if a.notes:
        titre, bpm, pas, temps, ton, mel, accs = lire_notes(a.notes); titre = a.titre or titre
    elif a.son:
        print("1/3 J'écoute le son…"); titre = a.titre or Path(a.son).stem; bpm, pas, temps, ton, mel, accs = ecouter(a)
    else: ap.error("donne un son, ou --notes")
    if a.touches_blanches:
        k = arranger.blanches(ton); ton = ((ton[0] + k) % 12, ton[1]); mel = [[x, y, h + k] for x, y, h in mel]; accs = [((r + k) % 12, q) for r, q in accs]
    P = arranger.lecon(mel, accs, bpm, pas, temps, a.niveau, titre, ton, a.duree, a.peau, a.fond and str(Path(a.fond).resolve()), a.decor)
    dos = Path(a.sortie); dos.mkdir(parents=True, exist_ok=True)
    base = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", titre.lower()).encode("ascii", "ignore").decode()).strip("-") or "tuto"
    if not a.notes: ecrire_notes(dos / f"{base}.notes.txt", titre, bpm, pas, temps, ton, mel, accs)
    piano.midi(P, bpm, dos / f"{base}.mid")
    noms = arranger.noms_pour(ton)
    print(f"    tempo {bpm:g}, tonalité {noms[ton[0]]} {'mineur' if ton[1] else 'majeur'}, accords : {' '.join(noms[r] + q for r, q in accs)}")
    print(f"    vidéo de {P['duree']:.0f} s, notes modifiables dans {a.notes or dos / (base + '.notes.txt')}")
    with tempfile.TemporaryDirectory() as tmp:
        pj = Path(tmp) / "projet.json"; pj.write_text(json.dumps(P)); node = ["node", str(ICI / "rendu/rendu.mjs"), str(pj)]
        if a.apercu:
            s = P["sections"][3]; f = dos / f"{base}.jpg"
            subprocess.run(node + [str(f), "--image", str(round(s["t0"] + 2.2, 2))], check=True); print(f"Aperçu : {f}"); return
        print("2/3 Je joue le morceau…"); piano.jouer(P, Path(tmp) / "son.wav")
        print("3/3 Je filme les mains (quelques minutes)…"); subprocess.run(node + [f"{tmp}/muet.mp4"], check=True)
        f = dos / f"{base}.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{tmp}/muet.mp4", "-i", f"{tmp}/son.wav", "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(f)], check=True)
    print(f"Terminé : {f}")


if __name__ == "__main__":
    main()
