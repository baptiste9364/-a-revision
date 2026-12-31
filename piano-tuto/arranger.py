"""Transforme mélodie + accords en un morceau facile à deux mains, avec les doigtés, puis en leçon minutée."""
from transcrire import ACC, dans_gamme

NOMS_D = "Do Do♯ Ré Ré♯ Mi Fa Fa♯ Sol Sol♯ La La♯ Si".split()
NOMS_B = "Do Ré♭ Ré Mi♭ Mi Fa Sol♭ Sol La♭ La Si♭ Si".split()
RANG = [0, .5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6]
NOIRES = {1, 3, 6, 8, 10}
rang = lambda p: p // 12 * 7 + RANG[p % 12]
noire = lambda p: p % 12 in NOIRES


def noms_pour(ton):
    maj = ton[0] if ton[1] == "" else (ton[0] + 3) % 12
    return NOMS_B if maj in (5, 10, 3, 8, 1) else NOMS_D


def blanches(ton):
    """Décalage qui ramène le morceau sur un maximum de touches blanches."""
    maj = ton[0] if ton[1] == "" else (ton[0] + 3) % 12
    return -maj if maj <= 6 else 12 - maj


def registre(mel):
    """Place la mélodie à droite du Do central, sur l'octave la plus proche."""
    h = sorted(m[2] for m in mel); med = h[len(h) // 2]
    k = min(range(-3, 4), key=lambda k: abs(med + 12 * k - 71) + 4 * sum(x + 12 * k < 60 for x in h) / len(h))
    mel = [[a, b, p + 12 * k] for a, b, p in mel]
    return [[a, b, p + 12 if p < 60 else p] for a, b, p in mel]


def positions(suite, plafond=60):
    """Accords proches les uns des autres, pour que la main gauche bouge peu."""
    def choix(r, q):
        out = []
        for inv in range(3):
            iv = ACC[q][inv:] + [i + 12 for i in ACC[q][:inv]]
            for o in (36, 48):
                n = [o + r + i for i in iv]
                if n[0] >= 45 and n[-1] <= max(59, plafond - 3): out.append((n, 0.8 * (inv > 0) + 0.12 * max(0, plafond - 5 - n[-1])))
        return out or [([48 + (r + i) % 12 for i in ACC[q]], 0)]
    opts = [choix(*a) for a in suite]
    cout = [[c for _, c in opts[0]]]; prec = [[0] * len(opts[0])]
    for i in range(1, len(opts)):
        L = [min((cout[-1][j] + abs(sum(n) - sum(m)) / 5, j) for j, (m, _) in enumerate(opts[i - 1])) for n, _ in opts[i]]
        cout.append([a + c for (a, _), (_, c) in zip(L, opts[i])]); prec.append([j for _, j in L])
    j = min(range(len(cout[-1])), key=lambda j: cout[-1][j]); ch = []
    for i in range(len(opts) - 1, -1, -1): ch.append(sorted(opts[i][j][0])); j = prec[i][j]
    return ch[::-1]


def doigter_droite(notes):
    """Viterbi : un doigt par note, en déplaçant la main le moins possible. Renvoie [(doigt, centre de la main)]."""
    fixe = lambda p, f: 0.12 * (f == 5) + 0.08 * (f == 4) + 0.9 * (f == 1 and noire(p)) + 0.05 * (f == 1)
    def passe(p, f, q, g):
        d = abs((rang(p) - f) - (rang(q) - g))
        if p == q: return 0 if f == g else 1.5
        croise = 0.8 if (q > p) != (g > f) and f != g else 0
        return (0 if d < 0.6 else 0.7 + 0.35 * d) + croise + (1.2 if f == g else 0)
    c, pr = [fixe(notes[0], f) for f in range(1, 6)], []
    for a, b in zip(notes, notes[1:]):
        L = [min((c[f - 1] + passe(a, f, b, g), f) for f in range(1, 6)) for g in range(1, 6)]
        pr.append([f for _, f in L]); c = [v + fixe(b, g) for (v, _), g in zip(L, range(1, 6))]
    f = c.index(min(c)) + 1; ch = [f]
    for p in reversed(pr): f = p[f - 1]; ch.append(f)
    ch = ch[::-1]; out = []
    for p, f in zip(notes, ch):
        k = rang(p) - (f - 3)
        if out and abs(out[-1][1] - k) < 0.6: k = out[-1][1]
        out.append((f, k))
    return out


def centre_gauche(ns, fs):
    return sum(rang(p) + (f - 3) for p, f in zip(ns, fs)) / len(ns)


def choisir_duree(sec, boucle, vise):
    """Vitesse lente et part de main gauche qui approchent la durée visée, sans passer sous 65 s (TikTok paie à partir d'une minute)."""
    essais = []
    for d in ((1, 0.5) if boucle else (1,)):
        for v in (0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8):
            t = sec * (2 + (2 + d) / v) + 11.4
            essais.append((d, v, abs(t - vise) + 12 * abs(v - 0.6) + (100 if t < 65 else 0) + 2 * (d < 1)))
    return min(essais, key=lambda e: e[2])


def lecon(mel, accs, bpm, pas, temps, niveau, titre, ton, vise=74, peau=None, fond=None, decor="disco"):
    """mel : [début, fin, note] en « pas » (fractions de temps). accs : un accord tous les 2 temps."""
    noms = noms_pour(ton); p = 60 / bpm; total = temps
    mel = registre([m for m in mel if m[0] * pas < total])
    dg = doigter_droite([m[2] for m in mel]); pos = positions(accs, min(min(m[2] for m in mel), 67))
    droite = [dict(a=a * pas, b=min(b * pas, total), n=[(q, f)], c=c) for (a, b, q), (f, c) in zip(mel, dg)]
    gauche = []
    for i, ns in enumerate(pos):
        fs = (5, 2, 1) if ns[1] - ns[0] >= 5 else (5, 3, 1); c = centre_gauche(ns, fs); t = 2 * i
        nom = noms[accs[i][0]] + (" mineur" if accs[i][1] else " majeur")
        coups = [(0, 2, ns, fs)] if niveau == "facile" else [(k / 2, (k + 1) / 2, *((ns[:1], fs[:1]) if k % 2 == 0 else (ns[1:], fs[1:]))) for k in range(4)]
        for a, b, m, f in coups: gauche.append(dict(a=t + a, b=t + b, n=list(zip(m, f)), c=c, nom=nom))
    # Si les accords bouclent, la main gauche seule peut n'être montrée qu'une fois.
    boucle = len(accs) % 2 == 0 and accs[:len(accs) // 2] == accs[len(accs) // 2:]
    demi, vit, _ = choisir_duree(total * p, boucle, vise); demi *= total
    nb_n, nb_a = len({m[2] % 12 for m in mel}), len(set(accs))
    plan = [("DG", 1, total, f"{nb_n} notes, {nb_a} accord{'s' * (nb_a > 1)} : écoute d'abord"), ("D", vit, total, "Étape 1 : main droite, la mélodie"),
            ("G", vit, demi, "Étape 2 : main gauche"), ("DG", vit, total, "Étape 3 : les deux mains, lentement"), ("DG", 1, total, "À toi, à vitesse réelle")]
    P = dict(ips=30, bpm=bpm, decor=decor, titre=titre, notes=[], gestes=dict(D=[], G=[]), sections=[], peau=peau, fond=fond); t0 = 1.0
    for mains, v, long, texte in plan:
        e = p / v; s = dict(t0=t0, t1=t0 + long * e, avance=1.0, mains=mains, texte=texte, vitesse=v, accords=[]); P["sections"].append(s)
        for h, src in (("D", droite), ("G", gauche)):
            if h not in mains: continue
            for ev in src:
                if ev["a"] >= long: continue
                a, b = t0 + ev["a"] * e, t0 + min(ev["b"], long) * e; b -= min(0.07, 0.22 * (b - a))
                P["gestes"][h].append(dict(t=a, fin=b, c=ev["c"], notes=[dict(p=q, f=f, t=a, fin=b) for q, f in ev["n"]]))
                P["notes"] += [dict(t=a, d=b - a, p=q, f=f, h=h, nom=noms[q % 12]) for q, f in ev["n"]]
                if h == "G": s["accords"].append(dict(t=a, nom=ev["nom"]))
        t0 = s["t1"] + 2.0
    fin = P["sections"][-1]["t1"]; P["appel"] = dict(t=fin + 0.15, texte="Commente le prochain son"); P["duree"] = round(fin + 2.4, 2)
    for k in P["gestes"].values(): k.sort(key=lambda g: g["t"])
    P["notes"].sort(key=lambda n: n["t"])
    q = [n["p"] for n in P["notes"]]; lo, hi = min(q) - 2, max(q) + 2
    while (rang(hi) - rang(lo)) < 15: lo -= 1; hi += 1
    P["etendue"] = [lo, hi]
    return P
