import os
import hashlib
from collections import defaultdict, Counter

BASE = "datasets/Student-engagement-dataset"
groupes = defaultdict(list)

for racine, _, fichiers in os.walk(BASE):
    for nom in fichiers:
        if nom.lower().endswith(".jpg"):
            chemin = os.path.join(racine, nom)
            relatif = os.path.relpath(chemin, BASE)
            parties = relatif.split(os.sep)

            # La catégorie est le dossier parent immédiat de l'image
            classe = parties[-2]

            with open(chemin, "rb") as f:
                h = hashlib.sha256(f.read()).hexdigest()

            groupes[h].append((classe, relatif))

doublons = [g for g in groupes.values() if len(g) > 1]
conflits = [g for g in doublons if len({x[0] for x in g}) > 1]

print("Groupes de doublons exacts :", len(doublons))
print("Groupes avec catégories différentes :", len(conflits))
print("Groupes avec même catégorie :", len(doublons) - len(conflits))

compteur = Counter()
for groupe in conflits:
    for classe, _ in groupe:
        compteur[classe] += 1

print("Images concernées par catégorie :", dict(compteur))
for groupe in conflits[:15]:
    print("CONFLIT :", groupe)
