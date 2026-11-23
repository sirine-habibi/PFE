import os
import hashlib
from collections import defaultdict

BASE = "datasets/Student-engagement-dataset"
groupes = defaultdict(list)

for racine, _, fichiers in os.walk(BASE):
    for nom in fichiers:
        if nom.lower().endswith(".jpg"):
            chemin = os.path.join(racine, nom)
            with open(chemin, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()
            groupes[h].append(chemin)

doublons = [g for g in groupes.values() if len(g) > 1]
print("Images examinées :", sum(len(g) for g in groupes.values()))
print("Groupes de doublons exacts :", len(doublons))

for groupe in doublons[:10]:
    print("DOUBLON :", groupe)
