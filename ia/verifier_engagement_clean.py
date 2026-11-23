import os
import hashlib
from collections import defaultdict

BASE = "datasets/Student-engagement-clean"
groupes = defaultdict(list)

for racine, _, fichiers in os.walk(BASE):
    for nom in fichiers:
        if nom.lower().endswith(".jpg"):
            chemin = os.path.join(racine, nom)
            relatif = os.path.relpath(chemin, BASE)
            classe = os.path.basename(os.path.dirname(chemin))

            with open(chemin, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()

            groupes[h].append((classe, relatif))

doublons = [g for g in groupes.values() if len(g) > 1]
conflits = [g for g in doublons if len({x[0] for x in g}) > 1]

print("Images examinées :", sum(len(g) for g in groupes.values()))
print("Groupes de doublons exacts :", len(doublons))
print("Groupes avec catégories différentes :", len(conflits))

for g in conflits[:10]:
    print("CONFLIT RESTANT :", g)
