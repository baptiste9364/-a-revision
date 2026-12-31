# Tuto piano automatique

Tu donnes un son, tu récupères une vidéo verticale (1080×1920) prête pour TikTok : notes qui tombent avec leur nom, piano 3D et deux mains modélisées qui jouent les bonnes touches.

```bash
python tuto.py son.mp3 --titre "Nom du son"
```

Le son peut être un mp3, un wav, un m4a ou une vidéo (mp4, mov, enregistrement d'écran). La vidéo arrive dans `sorties/`.

## Ce que fait la vidéo

1. Le résultat à vitesse réelle
2. La main droite, lentement
3. La main gauche, avec le nom des accords
4. Les deux mains, lentement
5. Les deux mains à vitesse réelle, puis « Commente le prochain son »

Elle dure toujours plus de 65 secondes, parce que TikTok ne rémunère que les vidéos d'au moins une minute. Le piano est entièrement rejoué : la musique d'origine n'est pas dans la vidéo.

## Installation (une seule fois)

Il faut Python 3.10+, Node.js 20.11+ et ffmpeg.

```bash
pip install -r requirements.txt
npm install
npm install --no-save playwright && npx playwright install chromium
```

## Réglages utiles

| Option | Effet |
|---|---|
| `--apercu` | Une seule image en quelques secondes, pour vérifier avant de lancer la vidéo |
| `--debut 12` | Commence à la 12e seconde du son |
| `--niveau rythme` | Main gauche qui rebondit, au lieu d'accords tenus |
| `--touches-blanches` | Transpose pour éviter les touches noires (plus facile, mais plus dans le ton du son original) |
| `--decor bleu` | Scène bleue et orange, sans boule à facettes (par défaut : `disco`, rose et or) |
| `--fond image.jpg` | Ton image derrière les notes |
| `--peau "#8d5a3c"` | Couleur des mains |
| `--tempo 139` | Impose le tempo si celui trouvé est faux |
| `--decalage 0` | Si les accords tombent à côté : essaie 0, 0.5, 1 ou 1.5 |

## Corriger une fausse note

La transcription automatique se trompe parfois. **Écoute toujours le résultat à côté du vrai son avant de publier.** À chaque son, le script écrit aussi un fichier `sorties/….notes.txt` :

```
droite: Do5 La4 La4 La4 Do5:2 - La4
gauche: Sib Lam Lam Rém
```

Une note par case, `:2` pour la tenir deux cases, `-` pour un silence. À gauche, un accord tous les deux temps (`m` = mineur). Corrige, puis relance :

```bash
python tuto.py --notes sorties/nom-du-son.notes.txt
```

Un fichier MIDI est aussi créé, à ouvrir dans n'importe quel logiciel de musique.

## Éléments utilisés

| Élément | Origine | Licence |
|---|---|---|
| Transcription | Basic Pitch (Spotify) | Apache 2.0 |
| Mains 3D | WebXR Input Profiles (Amazon) | MIT |
| Rendu 3D | three.js | MIT |
| Son du piano | Salamander Grand Piano (Alexander Holm), paquet `@audio-samples/piano-velocity8` | CC BY 3.0 : usage commercial permis, **crédit obligatoire** |

Pour le crédit, mets par exemple dans ta bio ou ta description : « Piano : Salamander Grand Piano, Alexander Holm, CC BY 3.0 ».

Les droits sur la **chanson** elle-même restent à ses auteurs, même rejouée au piano.
