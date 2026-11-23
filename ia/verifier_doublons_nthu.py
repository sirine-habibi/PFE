import os
import hashlib
from collections import defaultdict

BASE = "datasets/NTHU-DDD"
groupes = defaultdict(list)

for classe in ("drowsy", "notdrowsy"):
    dossier = os.path.join(BASE, classe)

    for racine, _, fichiers in os.walk(dossier):
        for nom in fichiers:
            if nom.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
                chemin = os.path.join(racine, nom)

                with open(chemin, "rb") as f:
                    h = hashlib.sha256(f.read()).hexdigest()

                groupes[h].append((classe, chemin))

doublons = [g for g in groupes.values() if len(g) > 1]
conflits = [g for g in doublons if len({c for c, _ in g}) > 1]

print("Images examinées :", sum(len(g) for g in groupes.values()))
print("Groupes de doublons exacts :", len(doublons))
print("Groupes avec classes contradictoires :", len(conflits))

for g in conflits[:10]:
    print("CONFLIT :", g)
