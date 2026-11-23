import os
import hashlib

extensions = (".jpg", ".jpeg", ".png")
base_original = "datasets/emotions_clean/Test/sad"
base_final = "datasets/emotions_final"

def empreinte(chemin):
    h = hashlib.sha256()
    with open(chemin, "rb") as f:
        for bloc in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloc)
    return h.hexdigest()

deja_presentes = set()
for split in ("Train", "Test"):
    for racine, _, fichiers in os.walk(os.path.join(base_final, split)):
        for nom in fichiers:
            if nom.lower().endswith(extensions):
                deja_presentes.add(empreinte(os.path.join(racine, nom)))

candidates = []
doublons = 0

for nom in os.listdir(base_original):
    chemin = os.path.join(base_original, nom)
    if os.path.isfile(chemin) and nom.lower().endswith(extensions):
        h = empreinte(chemin)
        if h in deja_presentes:
            doublons += 1
        else:
            candidates.append(chemin)

print("Images sad originales :", len(candidates) + doublons)
print("Déjà présentes dans le dataset final :", doublons)
print("Images sad candidates à examiner :", len(candidates))
