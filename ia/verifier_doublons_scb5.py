
import os
import hashlib
from collections import defaultdict

BASE = "datasets/SCB5-clean/images"
groupes = defaultdict(list)

for split in ("train", "val"):
    dossier = os.path.join(BASE, split)

    for racine, _, fichiers in os.walk(dossier):
        for fichier in fichiers:
            if fichier.lower().endswith((".jpg", ".jpeg", ".png")):
                chemin = os.path.join(racine, fichier)

                with open(chemin, "rb") as f:
                    empreinte = hashlib.sha256(f.read()).hexdigest()

                groupes[empreinte].append(
                    (split, os.path.relpath(chemin, BASE))
                )

doublons = [
    fichiers for fichiers in groupes.values()
    if len({split for split, _ in fichiers}) > 1
]

print("Images uniques Train :", sum(
    1 for fichiers in groupes.values()
    if any(s == "train" for s, _ in fichiers)
))
print("Images uniques Val :", sum(
    1 for fichiers in groupes.values()
    if any(s == "val" for s, _ in fichiers)
))
print("Groupes de doublons entre Train et Val :", len(doublons))

for groupe in doublons[:10]:
    print(groupe)
