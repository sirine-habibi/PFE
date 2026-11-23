import os
from collections import Counter
from PIL import Image

BASE = "datasets/NTHU-DDD"
formats = Counter()
dimensions = Counter()
erreurs = []

for classe in ("drowsy", "notdrowsy"):
    dossier = os.path.join(BASE, classe)

    for racine, _, fichiers in os.walk(dossier):
        for nom in fichiers:
            if nom.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
                chemin = os.path.join(racine, nom)
                try:
                    with Image.open(chemin) as im:
                        im.verify()
                    with Image.open(chemin) as im:
                        formats[im.format] += 1
                        dimensions[im.size] += 1
                except Exception as e:
                    erreurs.append((chemin, str(e)))

print("Formats :", dict(formats))
print("Dimensions les plus fréquentes :", dimensions.most_common(10))
print("Images illisibles :", len(erreurs))
for e in erreurs[:10]:
    print("ERREUR :", e)
