import os
import hashlib
import csv
from collections import defaultdict

BASE = "datasets/Student-engagement-dataset"
RAPPORT = "datasets/conflits_engagement_a_exclure.csv"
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

lignes = []
for groupe in groupes.values():
    classes = {classe for classe, _ in groupe}
    if len(groupe) > 1 and len(classes) > 1:
        for classe, relatif in groupe:
            lignes.append([relatif, classe])

with open(RAPPORT, "w", newline="", encoding="utf-8-sig") as f:
    writer = csv.writer(f)
    writer.writerow(["chemin_relatif", "classe"])
    writer.writerows(sorted(lignes))

print("Fichier rapport :", RAPPORT)
print("Nombre de fichiers concernés :", len(lignes))
