import os
import hashlib
from collections import defaultdict

DOSSIER = "datasets/SCB5-clean/images/val"
groupes = defaultdict(list)

for racine, _, fichiers in os.walk(DOSSIER):
    for fichier in fichiers:
        if fichier.lower().endswith((".jpg", ".jpeg", ".png")):
            chemin = os.path.join(racine, fichier)
            with open(chemin, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()
            groupes[h].append(chemin)

for chemins in groupes.values():
    if len(chemins) > 1:
        print("Doublon exact :")
        for chemin in chemins:
            print(" ", chemin)
